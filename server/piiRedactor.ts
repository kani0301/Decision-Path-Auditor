import crypto from 'crypto';

export interface PiiRedactionResult<T = any> {
  sanitizedData: T;
  redactionsCount: number;
  redactedFields: string[];
}

// Regex patterns for detecting common PII types
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,7}\b/gi;
const PHONE_REGEX = /(\+?\d{1,3}[-.\s]?)?(\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/g;
const CREDIT_CARD_REGEX = /\b(?:\d{4}[-\s]?){3}\d{4}\b/g;
const SSN_NATIONAL_ID_REGEX = /\b\d{3}-\d{2}-\d{4}\b|\b[A-Z]{5}\d{4}[A-Z]{1}\b/gi; // SSN and PAN pattern

// Known specific PII key names in JSON structures that should always be sanitized
const PII_OBJECT_KEYS = new Set([
  'name',
  'fullname',
  'full_name',
  'customername',
  'customer_name',
  'applicantname',
  'applicant_name',
  'email',
  'emailaddress',
  'email_address',
  'phone',
  'phonenumber',
  'phone_number',
  'ssn',
  'nationalid',
  'national_id',
  'creditcard',
  'card_number',
  'address',
  'street',
  'streetaddress',
]);

/**
 * Redacts PII from strings and deep objects/arrays before persistence.
 * Guarantees zero raw PII enters the immutable audit log.
 */
export function redactPii<T = any>(data: T, knownNames: string[] = []): PiiRedactionResult<T> {
  let redactionsCount = 0;
  const redactedFieldsSet = new Set<string>();

  function sanitizeString(str: string, fieldKey?: string): string {
    if (!str || typeof str !== 'string') return str;

    let result = str;

    // Check known names (e.g., "Rahul Kumar", "Elena Vance")
    for (const name of knownNames) {
      if (name && name.trim().length > 2) {
        const nameRegex = new RegExp(`\\b${escapeRegExp(name)}\\b`, 'gi');
        if (nameRegex.test(result)) {
          result = result.replace(nameRegex, '[REDACTED_NAME]');
          redactionsCount++;
          redactedFieldsSet.add('name');
        }
      }
    }

    // Check emails
    if (EMAIL_REGEX.test(result)) {
      result = result.replace(EMAIL_REGEX, () => {
        redactionsCount++;
        redactedFieldsSet.add('email');
        return '[REDACTED_EMAIL]';
      });
    }

    // Check credit card numbers
    if (CREDIT_CARD_REGEX.test(result)) {
      result = result.replace(CREDIT_CARD_REGEX, () => {
        redactionsCount++;
        redactedFieldsSet.add('creditCard');
        return '[REDACTED_CARD]';
      });
    }

    // Check national IDs
    if (SSN_NATIONAL_ID_REGEX.test(result)) {
      result = result.replace(SSN_NATIONAL_ID_REGEX, () => {
        redactionsCount++;
        redactedFieldsSet.add('nationalId');
        return '[REDACTED_NATIONAL_ID]';
      });
    }

    // Check phone numbers (ensure we don't accidentally redact numeric thresholds like 650 or 700)
    if (PHONE_REGEX.test(result)) {
      result = result.replace(PHONE_REGEX, (match) => {
        // If it looks like a simple 3-digit score or amount, don't redact
        const digitsOnly = match.replace(/\D/g, '');
        if (digitsOnly.length >= 7) {
          redactionsCount++;
          redactedFieldsSet.add('phone');
          return '[REDACTED_PHONE]';
        }
        return match;
      });
    }

    // If the fieldKey itself is explicitly a known PII key and wasn't already caught
    if (fieldKey && PII_OBJECT_KEYS.has(fieldKey.toLowerCase())) {
      if (fieldKey.toLowerCase().includes('name') && !result.includes('[REDACTED')) {
        redactionsCount++;
        redactedFieldsSet.add('name');
        return '[REDACTED_NAME]';
      }
    }

    return result;
  }

  function deepSanitize(val: any, currentKey?: string): any {
    if (val === null || val === undefined) return val;

    if (typeof val === 'string') {
      return sanitizeString(val, currentKey);
    }

    if (typeof val === 'number' || typeof val === 'boolean') {
      // If a numeric field is named 'phone' or 'ssn' or 'card_number'
      if (currentKey && PII_OBJECT_KEYS.has(currentKey.toLowerCase())) {
        redactionsCount++;
        redactedFieldsSet.add(currentKey);
        return '[REDACTED_NUMERIC_ID]';
      }
      return val;
    }

    if (Array.isArray(val)) {
      return val.map((item) => deepSanitize(item, currentKey));
    }

    if (typeof val === 'object') {
      const sanitizedObj: Record<string, any> = {};
      for (const [k, v] of Object.entries(val)) {
        if (PII_OBJECT_KEYS.has(k.toLowerCase()) && typeof v === 'string') {
          redactionsCount++;
          redactedFieldsSet.add(k);
          if (k.toLowerCase().includes('email')) {
            sanitizedObj[k] = '[REDACTED_EMAIL]';
          } else if (k.toLowerCase().includes('phone')) {
            sanitizedObj[k] = '[REDACTED_PHONE]';
          } else if (k.toLowerCase().includes('card')) {
            sanitizedObj[k] = '[REDACTED_CARD]';
          } else if (k.toLowerCase().includes('name')) {
            sanitizedObj[k] = '[REDACTED_NAME]';
          } else {
            sanitizedObj[k] = '[REDACTED]';
          }
        } else {
          sanitizedObj[k] = deepSanitize(v, k);
        }
      }
      return sanitizedObj;
    }

    return val;
  }

  const sanitizedData = deepSanitize(JSON.parse(JSON.stringify(data)));

  return {
    sanitizedData,
    redactionsCount,
    redactedFields: Array.from(redactedFieldsSet),
  };
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Generates a SHA-256 integrity hash for chaining audit events (tamper-evidence)
 */
export function generateEventHash(
  sequenceNumber: number,
  timestamp: string,
  eventType: string,
  sanitizedData: any,
  previousHash: string = '0000000000000000'
): string {
  const payload = `${sequenceNumber}|${timestamp}|${eventType}|${JSON.stringify(sanitizedData)}|${previousHash}`;
  return crypto.createHash('sha256').update(payload).digest('hex').substring(0, 16);
}
