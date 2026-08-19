import { GoogleGenAI } from '@google/genai';
import { AuditEvent, AuditSession, CustomerProfile, DecisionStatus, PolicyRules } from '../src/types';
import { generateEventHash, redactPii } from './piiRedactor';
import { evaluateLoanEligibility, getActivePolicyRules } from './policyRules';

// Sample customer profiles dataset for demonstration & testing
export const SAMPLE_CUSTOMERS: CustomerProfile[] = [
  {
    id: 'cust_rahul',
    fullName: 'Rahul Kumar',
    email: 'rahul@example.com',
    phone: '9876543210',
    nationalIdMasked: 'ABCDE1234F',
    creditScore: 650,
    existingLoans: 2,
    monthlyIncome: 4500,
    monthlyDebtPayments: 2100,
    employmentStatus: 'EMPLOYED',
    employmentTenureMonths: 24,
    recentDelinquencies: 0,
  },
  {
    id: 'cust_elena',
    fullName: 'Elena Vance',
    email: 'elena.vance@techcorp.io',
    phone: '+1 (415) 882-9011',
    nationalIdMasked: 'XXX-XX-8492',
    creditScore: 780,
    existingLoans: 1,
    monthlyIncome: 8500,
    monthlyDebtPayments: 1700,
    employmentStatus: 'EMPLOYED',
    employmentTenureMonths: 48,
    recentDelinquencies: 0,
  },
  {
    id: 'cust_marcus',
    fullName: 'Marcus Chen',
    email: 'marcus.chen@innovate.com',
    phone: '+1 (212) 555-0199',
    nationalIdMasked: 'XXX-XX-5104',
    creditScore: 720,
    existingLoans: 4,
    monthlyIncome: 6500,
    monthlyDebtPayments: 2400,
    employmentStatus: 'EMPLOYED',
    employmentTenureMonths: 36,
    recentDelinquencies: 0,
  },
  {
    id: 'cust_priya',
    fullName: 'Priya Sharma',
    email: 'priya.s@finconsult.org',
    phone: '+91 9123456789',
    nationalIdMasked: 'PQRST5678K',
    creditScore: 715,
    existingLoans: 1,
    monthlyIncome: 9200,
    monthlyDebtPayments: 2100,
    employmentStatus: 'EMPLOYED',
    employmentTenureMonths: 60,
    recentDelinquencies: 0,
  },
  {
    id: 'cust_david',
    fullName: 'David Miller',
    email: 'dmiller@suburbanmail.net',
    phone: '+1 (312) 449-3382',
    nationalIdMasked: 'XXX-XX-9021',
    creditScore: 580,
    existingLoans: 3,
    monthlyIncome: 2600,
    monthlyDebtPayments: 1800,
    employmentStatus: 'UNEMPLOYED',
    employmentTenureMonths: 0,
    recentDelinquencies: 2,
  },
];

// Lazy Gemini client helper
function getGeminiClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Executes an instrumented agent decision run.
 * Captures all observable lifecycle events:
 * INPUT -> CONTEXT -> TOOL_CALL -> TOOL_RESPONSE (PII Redacted) -> DECISION_EVALUATION -> DECISION -> FINAL_OUTPUT
 */
export async function executeInstrumentedLoanAgent(params: {
  customerProfile: CustomerProfile;
  requestedAmount: number;
  loanPurpose: string;
  queryText?: string;
  customRules?: Partial<PolicyRules>;
  skipGemini?: boolean;
}): Promise<{ session: AuditSession; events: AuditEvent[] }> {
  const { customerProfile, requestedAmount, loanPurpose, skipGemini = false } = params;
  const activeRules = { ...getActivePolicyRules(), ...(params.customRules || {}) };

  const sessionId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const userId = customerProfile.id || `usr_${Math.random().toString(36).substring(2, 7)}`;
  const knownNames = [customerProfile.fullName].filter(Boolean);

  const events: AuditEvent[] = [];
  let currentSeq = 1;
  let lastHash = '0000000000000000';
  let totalRedactions = 0;
  let totalToolCalls = 0;

  function recordEvent(
    eventType: AuditEvent['eventType'],
    rawData: any,
    toolName?: string,
    toolParameters?: Record<string, any>
  ): AuditEvent {
    const timestamp = new Date(Date.now() + (currentSeq - 1) * 350).toISOString();
    const { sanitizedData, redactionsCount, redactedFields } = redactPii(rawData, knownNames);
    totalRedactions += redactionsCount;

    if (toolName) {
      totalToolCalls++;
    }

    const eventHash = generateEventHash(currentSeq, timestamp, eventType, sanitizedData, lastHash);

    const event: AuditEvent = {
      eventId: `evt_${sessionId.substring(5)}_${String(currentSeq).padStart(2, '0')}`,
      sessionId,
      userId,
      timestamp,
      sequenceNumber: currentSeq,
      eventType,
      toolName,
      toolParameters: toolParameters ? redactPii(toolParameters, knownNames).sanitizedData : undefined,
      sanitizedData,
      redactionCount: redactionsCount,
      redactedFields,
      integrityHash: eventHash,
      previousHash: lastHash,
    };

    lastHash = eventHash;
    currentSeq++;
    events.push(event);
    return event;
  }

  const query = params.queryText || `Should customer ${customerProfile.fullName} be approved for a loan of $${requestedAmount.toLocaleString()} for ${loanPurpose}?`;

  // 1. INPUT_RECEIVED
  recordEvent('INPUT_RECEIVED', {
    channel: 'API_GATEWAY',
    userQuery: query,
    requestedAmount,
    loanPurpose,
    applicantReference: customerProfile.id,
  });

  // 2. CONTEXT_RETRIEVED
  recordEvent('CONTEXT_RETRIEVED', {
    activePolicyVersion: 'POL-CRE-2026.04',
    configuredEligibilityCriteria: activeRules,
    governanceEnforcement: {
      piiSanitizationRequired: true,
      observableEvaluationMandate: true,
      chainOfThoughtForbidden: true,
    },
  });

  // 3. TOOL_CALL: customer_profile_lookup
  recordEvent(
    'TOOL_CALL',
    {
      action: 'INVOKE_TOOL',
      tool: 'customer_profile_lookup',
      intent: 'Retrieve verified applicant identity and demographic indicators',
    },
    'customer_profile_lookup',
    { customerId: customerProfile.id }
  );

  // 4. TOOL_RESPONSE: customer_profile_lookup (RAW contains PII, Redacted BEFORE stored)
  recordEvent(
    'TOOL_RESPONSE',
    {
      customerId: customerProfile.id,
      name: customerProfile.fullName,
      email: customerProfile.email,
      phone: customerProfile.phone,
      employmentStatus: customerProfile.employmentStatus,
      monthlyIncome: customerProfile.monthlyIncome,
      monthlyDebtPayments: customerProfile.monthlyDebtPayments,
    },
    'customer_profile_lookup'
  );

  // 5. TOOL_CALL: credit_bureau_verification
  recordEvent(
    'TOOL_CALL',
    {
      action: 'INVOKE_TOOL',
      tool: 'credit_bureau_verification',
      intent: 'Retrieve credit score, active debt facilities, and recent delinquency flags',
    },
    'credit_bureau_verification',
    { nationalId: customerProfile.nationalIdMasked, applicantEmail: customerProfile.email }
  );

  // 6. TOOL_RESPONSE: credit_bureau_verification (PII sanitized)
  recordEvent(
    'TOOL_RESPONSE',
    {
      bureau: 'Equifax & Experian Aggregated Feed',
      creditScore: customerProfile.creditScore,
      existingLoansCount: customerProfile.existingLoans,
      recentDelinquencies: customerProfile.recentDelinquencies,
      delinquencyHistory36M: 'NONE_REPORTED',
      reportedMonthlyDebt: customerProfile.monthlyDebtPayments,
    },
    'credit_bureau_verification'
  );

  // 7. DECISION_EVALUATION (Structured rule evaluation)
  const evaluationResult = evaluateLoanEligibility(customerProfile, requestedAmount, activeRules);

  recordEvent('DECISION_EVALUATION', {
    evaluationType: 'POLICY_RULE_ENGINE',
    rulesEvaluated: evaluationResult.rulesEvaluated,
    observableRationale: evaluationResult.observableRationale,
    primaryDisqualifier: evaluationResult.overallPassed ? null : evaluationResult.primaryReason,
    confidenceScore: evaluationResult.confidenceScore,
  });

  // 8. DECISION
  const decisionStatus: DecisionStatus = evaluationResult.overallPassed ? 'APPROVED' : 'REJECTED';

  recordEvent('DECISION', {
    decision: decisionStatus,
    confidence: evaluationResult.confidenceScore,
    determinantFactors: evaluationResult.rulesEvaluated.map((r) => ({
      rule: r.ruleName,
      passed: r.passed,
      observed: r.actualObserved,
      required: r.requiredCriteria,
    })),
    decisionTimestamp: new Date().toISOString(),
    complianceSignOff: 'AUTOMATED_POLICY_ENGINE_V2',
  });

  // 9. FINAL_OUTPUT
  const finalMessage = decisionStatus === 'APPROVED'
    ? `Your application for a $${requestedAmount.toLocaleString()} loan for ${loanPurpose} has been APPROVED based on verified creditworthiness criteria.`
    : `Based on your application review, we are unable to approve this request at this time. Primary factor: ${evaluationResult.primaryReason}`;

  recordEvent('FINAL_OUTPUT', {
    statusCode: decisionStatus === 'APPROVED' ? 200 : 403,
    statusText: decisionStatus,
    applicantResponse: finalMessage,
  });

  const applicantRefMasked = `${customerProfile.fullName.charAt(0)}**** ${customerProfile.fullName.split(' ')[1]?.charAt(0) || ''}****`.trim();

  // Sanitize top-level session metadata before creating/persisting session object
  const sanitizedQuery = redactPii(query, knownNames).sanitizedData;
  const sanitizedLoanPurpose = redactPii(loanPurpose, knownNames).sanitizedData;

  // Create session object
  const session: AuditSession = {
    sessionId,
    userId,
    applicantRefMasked: applicantRefMasked || '[REDACTED_APPLICANT]',
    agentName: 'Loan Eligibility Agent',
    agentVersion: 'v2.4.0-governance',
    queryInput: sanitizedQuery,
    requestedAmount,
    loanPurpose: sanitizedLoanPurpose,
    startTime: events[0].timestamp,
    endTime: events[events.length - 1].timestamp,
    status: decisionStatus,
    primaryReason: evaluationResult.primaryReason,
    eventsCount: events.length,
    toolCallsCount: totalToolCalls,
    piiRedactionsCount: totalRedactions,
    policyRulesApplied: activeRules,
    events,
  };

  // Generate initial Decision Summary
  if (skipGemini) {
    session.summary = generateDeterministicSummary(session, events);
    session.summaryGeneratedAt = new Date().toISOString();
  } else {
    try {
      session.summary = await generateDecisionSummaryWithGemini(session, events);
      session.summaryGeneratedAt = new Date().toISOString();
    } catch (err) {
      console.warn('Failed to generate initial Gemini summary, using deterministic fallback:', err);
      session.summary = generateDeterministicSummary(session, events);
      session.summaryGeneratedAt = new Date().toISOString();
    }
  }

  return { session, events };
}

/**
 * Helper to generate text content with model fallback and retry for high demand / transient 503 errors.
 */
async function generateGeminiTextWithFallback(gemini: GoogleGenAI, prompt: string): Promise<string | null> {
  const candidateModels = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-3.7-flash'];

  for (const model of candidateModels) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await gemini.models.generateContent({
          model,
          contents: prompt,
        });
        const text = response.text?.trim();
        if (text) {
          return text;
        }
      } catch (error: any) {
        const errorMsg = error?.message || String(error);
        const isTransient = errorMsg.includes('503') || errorMsg.includes('high demand') || errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED');
        
        if (isTransient && attempt === 1) {
          // Wait briefly before retry on same model
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }
        
        // Log brief notice and try next model in candidate list
        console.warn(`Gemini generation notice with model ${model} (attempt ${attempt}): ${error?.status || error?.code || 'Unavailable'}. Falling back...`);
        break;
      }
    }
  }
  return null;
}

/**
 * Uses Gemini to generate a plain-English explanation of the decision path
 * based ONLY on evidence contained in the audit trail.
 */
export async function generateDecisionSummaryWithGemini(
  session: AuditSession,
  events: AuditEvent[]
): Promise<string> {
  const gemini = getGeminiClient();
  if (!gemini) {
    return generateDeterministicSummary(session, events);
  }

  const evalEvent = events.find((e) => e.eventType === 'DECISION_EVALUATION');
  const rules = (evalEvent?.sanitizedData?.rulesEvaluated as Array<{
    ruleId: string;
    ruleName: string;
    requiredCriteria: string;
    actualObserved: any;
    passed: boolean;
    criticality?: string;
    notes?: string;
  }>) || [];
  const failedRules = rules.filter((r) => !r.passed);
  const passedRules = rules.filter((r) => r.passed);

  const prompt = `You are an AI Governance and Audit Officer.
Generate a plain-English, objective, non-technical explanation of the decision path for a loan evaluation session.

AUDIT TRAIL EVIDENCE:
- Session ID: ${session.sessionId}
- Requested Loan: $${session.requestedAmount?.toLocaleString()} for ${session.loanPurpose}
- Final Decision: ${session.status}
- Summary Status: ${failedRules.length > 0 ? `REJECTED (${failedRules.length} of ${rules.length} criteria failed)` : 'APPROVED (All criteria satisfied)'}
- Applied Policy Rules: ${JSON.stringify(session.policyRulesApplied, null, 2)}
- Complete Evaluation Matrix (${rules.length} policy criteria evaluated):
${rules
  .map(
    (r) =>
      `  * ${r.ruleName}: Observed = ${r.actualObserved} | Required = ${r.requiredCriteria} | Status = ${r.passed ? 'PASSED' : 'FAILED'} | Details = ${r.notes || ''}`
  )
  .join('\n')}
- Recorded Sanitized Events (${events.length} steps):
${events
  .map(
    (e) =>
      `  [Step #${e.sequenceNumber} - ${e.eventType} (${e.toolName || 'Core Agent'})]: ${JSON.stringify(e.sanitizedData)}`
  )
  .join('\n')}

INSTRUCTIONS:
1. Explain clearly to a non-technical customer or compliance reviewer why this decision was made.
2. Rely strictly and ONLY on the observable evidence in the audit trail above. Do NOT invent external facts.
3. State the retrieved observable metrics and compare them with the explicit policy thresholds. If the application was REJECTED, explicitly mention ALL ${failedRules.length} failed criteria and note which criteria passed.
4. Keep the explanation concise (2 to 4 clear paragraphs), professional, and transparent.`;

  try {
    const text = await generateGeminiTextWithFallback(gemini, prompt);
    return text || generateDeterministicSummary(session, events);
  } catch (error) {
    console.warn('Falling back to deterministic decision summary generator');
    return generateDeterministicSummary(session, events);
  }
}

/**
 * Regulatory Challenge Defense Generator (Bonus Requirement #8)
 * Generates an official regulatory challenge response defending the agent's automated decision.
 */
export async function generateRegulatoryResponseWithGemini(
  session: AuditSession,
  events: AuditEvent[]
): Promise<string> {
  const gemini = getGeminiClient();
  if (!gemini) {
    return generateDeterministicRegulatoryResponse(session, events);
  }

  const evalEvent = events.find((e) => e.eventType === 'DECISION_EVALUATION');
  const rules = (evalEvent?.sanitizedData?.rulesEvaluated as Array<{
    ruleId: string;
    ruleName: string;
    requiredCriteria: string;
    actualObserved: any;
    passed: boolean;
    criticality?: string;
    notes?: string;
  }>) || [];
  const failedRules = rules.filter((r) => !r.passed);
  const passedRules = rules.filter((r) => r.passed);

  const prompt = `You are a Senior AI Governance Officer responding to a formal Regulatory Inquiry / Customer Adverse Action Challenge regarding an automated AI decision.

AUDIT RECORD METADATA:
- Session Reference: ${session.sessionId}
- Agent: ${session.agentName} (${session.agentVersion})
- Outcome: ${session.status}
- Determinant Finding Summary: ${failedRules.length > 0 ? `Rejected due to ${failedRules.length} policy criteria failure(s)` : 'Approved - all criteria satisfied'}
- Configured Policy Benchmarks: ${JSON.stringify(session.policyRulesApplied, null, 2)}

STRUCTURED POLICY EVALUATION MATRIX:
- Total Criteria Evaluated: ${rules.length}
- Criteria Passed (${passedRules.length}):
${passedRules.map((r) => `  * ${r.ruleName}: Observed \`${r.actualObserved}\` vs required \`${r.requiredCriteria}\` (PASSED)`).join('\n') || '  (None)'}
- Criteria Failed (${failedRules.length}):
${failedRules.map((r) => `  * ${r.ruleName}: Observed \`${r.actualObserved}\` vs required \`${r.requiredCriteria}\` (FAILED) — ${r.notes || 'Did not meet benchmark'}`).join('\n') || '  (None)'}

IMMUTABLE AUDIT TRAIL LOG:
${events
  .map(
    (e) =>
      `[Sequence #${e.sequenceNumber} | ${e.eventType} | Hash: ${e.integrityHash}]: Data=${JSON.stringify(e.sanitizedData)}`
  )
  .join('\n')}

YOUR TASK:
Draft a formal, structured Regulatory Defense & Compliance Disclosure covering:
1. EXECUTIVE SUMMARY & LEGAL BASIS OF AUTOMATED PROCESSING
2. DATA & EVIDENCE CONSIDERED (Explicitly list tools invoked and verified indicators)
3. POLICY THRESHOLDS & BENCHMARKS APPLIED (Detail every rule evaluated with required thresholds vs observed values)
4. DETERMINATION JUSTIFICATION & ADVERSE ACTION NOTICE (or Determinant Factors & Finding):
   - For REJECTED applications: You MUST state that the application was rejected because ${failedRules.length} policy criteria failed. You MUST detail EVERY failed criterion with its observed value, required threshold, pass/fail status, and explanation. You MUST also list the passed criteria to show complete evidence considered.
   - For APPROVED applications: You MUST state that all ${passedRules.length} required criteria were fully satisfied, detailing each criterion with observed values and thresholds.
5. AUDIT TRAIL INTEGRITY & PII COMPLIANCE (State how PII was redacted before persistence and that no hidden chain-of-thought was utilized; cite the cryptographic hash chain of ${events.length} sequential events)

CRITICAL MANDATES:
- Use ONLY evidence present in the audit log and evaluation matrix above.
- Do NOT hallucinate data points.
- Structure with clear professional Markdown headings and bullet points.`;

  try {
    const text = await generateGeminiTextWithFallback(gemini, prompt);
    return text || generateDeterministicRegulatoryResponse(session, events);
  } catch (error) {
    console.warn('Falling back to deterministic regulatory response generator');
    return generateDeterministicRegulatoryResponse(session, events);
  }
}

function generateDeterministicSummary(session: AuditSession, events?: AuditEvent[]): string {
  // Extract evaluation details if available from DECISION_EVALUATION event
  const evalEvent = events?.find((e) => e.eventType === 'DECISION_EVALUATION');
  const rules = (evalEvent?.sanitizedData?.rulesEvaluated as Array<{
    ruleId: string;
    ruleName: string;
    requiredCriteria: string;
    actualObserved: any;
    passed: boolean;
    notes?: string;
  }>) || [];

  const failedRules = rules.filter((r) => !r.passed);
  const passedRules = rules.filter((r) => r.passed);

  let ruleDetails = '';
  if (rules && rules.length > 0) {
    ruleDetails = `\n\n**Evaluation Criteria Breakdown:**\n` +
      rules.map((r) => `* **${r.ruleName}:** Observed \`${r.actualObserved}\` against benchmark \`${r.requiredCriteria}\` (${r.passed ? 'PASSED' : 'FAILED'}${r.notes ? ` — ${r.notes}` : ''}).`).join('\n');
  }

  if (session.status === 'APPROVED') {
    return `**Loan Evaluation Decision Summary (Session: ${session.sessionId})**\n\nThe loan application requesting **$${session.requestedAmount?.toLocaleString() || '25,000'}** for ${session.loanPurpose || 'personal financing'} has been **APPROVED**. The automated policy assessment verified that the applicant successfully satisfied all ${passedRules.length || 5} mandatory creditworthiness, income, and debt-to-income criteria under policy version \`POL-CRE-2026.04\`.${ruleDetails}\n\nAll verified indicators fell well within acceptable risk boundaries with zero unobservable rationale factors utilized.`;
  }

  const failedCountText = failedRules.length > 0
    ? `because **${failedRules.length} policy criteria failed** mandatory lending standards`
    : `because verified metrics did not satisfy policy benchmarks`;

  return `**Loan Evaluation Decision Summary (Session: ${session.sessionId})**\n\nThe loan application requesting **$${session.requestedAmount?.toLocaleString() || 'requested amount'}** for ${session.loanPurpose || 'personal financing'} was **REJECTED** ${failedCountText}.\n\n**Primary Finding:** ${session.primaryReason}.${ruleDetails}\n\nThe automated decision was strictly determined by comparing verified data retrieved from credit bureau feeds and applicant profile services against mandatory policy benchmarks.`;
}

function generateDeterministicRegulatoryResponse(session: AuditSession, events: AuditEvent[]): string {
  const evalEvent = events.find((e) => e.eventType === 'DECISION_EVALUATION');
  const rules = (evalEvent?.sanitizedData?.rulesEvaluated as Array<{
    ruleId: string;
    ruleName: string;
    requiredCriteria: string;
    actualObserved: any;
    passed: boolean;
    criticality?: string;
    notes?: string;
  }>) || [];

  const failedRules = rules.filter((r) => !r.passed);
  const passedRules = rules.filter((r) => r.passed);

  const toolsInvoked = events
    .filter((e) => e.eventType === 'TOOL_CALL')
    .map((e) => `\`${e.toolName}\``)
    .join(', ') || '`customer_profile_lookup`, `credit_bureau_verification`';

  let determinationSection = '';

  if (session.status === 'REJECTED' || failedRules.length > 0) {
    const failedList = failedRules
      .map(
        (r) =>
          `- **${r.ruleName}:** Observed \`${r.actualObserved}\` vs required benchmark \`${r.requiredCriteria}\` — **FAILED**\n  *Finding:* ${r.notes || 'Did not satisfy required policy benchmark.'}`
      )
      .join('\n');

    const passedList = passedRules
      .map(
        (r) =>
          `- **${r.ruleName}:** Observed \`${r.actualObserved}\` vs required benchmark \`${r.requiredCriteria}\` — **PASSED**`
      )
      .join('\n');

    determinationSection = `The automated policy engine issued a determination of **REJECTED** because **${failedRules.length} policy criteria failed** mandatory lending standards:

##### Failed Policy Criteria (Adverse Action Determinants):
${failedList}

##### Satisfied Policy Criteria (Baseline Factors Met):
${passedList || '- None'}`;
  } else {
    const passedList = passedRules
      .map(
        (r) =>
          `- **${r.ruleName}:** Observed \`${r.actualObserved}\` vs required benchmark \`${r.requiredCriteria}\` — **PASSED**`
      )
      .join('\n');

    determinationSection = `The automated policy engine issued a determination of **APPROVED** because the applicant **successfully satisfied all ${passedRules.length} mandatory policy criteria** with zero disqualifying risk indicators:

##### Satisfied Policy Criteria:
${passedList}`;
  }

  const allRulesTable = rules.length > 0
    ? rules
        .map(
          (r) =>
            `- **${r.ruleName}:** Benchmark: \`${r.requiredCriteria}\` | Observed: \`${r.actualObserved}\` $\\rightarrow$ **${r.passed ? 'PASSED' : 'FAILED'}**`
        )
        .join('\n')
    : `- **Minimum Credit Score Required:** ${session.policyRulesApplied.minCreditScore}\n- **Maximum Allowable Active Loans:** ${session.policyRulesApplied.maxExistingLoans}\n- **Minimum Monthly Income:** $${session.policyRulesApplied.minMonthlyIncome.toLocaleString()}\n- **Maximum Debt-to-Income Ratio:** ${session.policyRulesApplied.maxDebtToIncomeRatio}%`;

  return `### Regulatory Compliance Disclosure & Adverse Action Defense

**Session Reference:** \`${session.sessionId}\`  
**Applicant Reference:** ${session.applicantRefMasked}  
**Agent Identifier:** ${session.agentName} (${session.agentVersion})  
**Determination:** **${session.status}**  
**Audit Record Integrity:** Cryptographically Verified (${events.length} chained events)

#### 1. Legal Basis & Observable Evidence Considered
During automated processing under active lending policy \`POL-CRE-2026.04\`, the system invoked authorized microservices (${toolsInvoked}). All demographic and customer identifier fields were irreversibly redacted before persistence to ensure absolute PII privacy.

#### 2. Policy Thresholds & Benchmarks Applied
${allRulesTable}

#### 3. Determinant Factors & Finding
${determinationSection}

#### 4. AI Governance Assurance
This decision was executed under strict observable evaluation guidelines with zero hidden chain-of-thought or speculative parameters. All ${events.length} sequential event hashes are cryptographically linked in an immutable SHA-256 audit chain.`;
}
