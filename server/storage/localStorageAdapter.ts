import fs from 'fs';
import path from 'path';
import { AuditEvent, AuditSession, AuditStats, SearchFilters } from '../../src/types';
import { SAMPLE_CUSTOMERS, executeInstrumentedLoanAgent } from '../agentRunner';
import { generateEventHash } from '../piiRedactor';
import { AuditStorageAdapter } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'audit_store.json');

interface StorageData {
  sessions: Record<string, AuditSession>;
  events: Record<string, AuditEvent[]>;
  lastUpdated: string;
}

export class LocalStorageAdapter implements AuditStorageAdapter {
  readonly modeName = 'local' as const;
  private memoryStorage: StorageData = {
    sessions: {},
    events: {},
    lastUpdated: new Date().toISOString(),
  };

  private ensureDataDirectory() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
    } catch (err) {
      console.error('[LocalStorage] Failed to create data directory:', err);
    }
  }

  private loadFromDisk(): boolean {
    try {
      this.ensureDataDirectory();
      if (fs.existsSync(DATA_FILE)) {
        const content = fs.readFileSync(DATA_FILE, 'utf-8');
        this.memoryStorage = JSON.parse(content);
        return true;
      }
    } catch (err) {
      console.error('[LocalStorage] Error loading audit store from disk:', err);
    }
    return false;
  }

  private saveToDisk(): void {
    try {
      this.ensureDataDirectory();
      this.memoryStorage.lastUpdated = new Date().toISOString();
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.memoryStorage, null, 2), 'utf-8');
    } catch (err) {
      console.error('[LocalStorage] Error persisting audit store to disk:', err);
    }
  }

  async initialize(): Promise<void> {
    const loaded = this.loadFromDisk();
    if (!loaded || Object.keys(this.memoryStorage.sessions).length === 0) {
      console.log('[LocalStorage] Seeding initial audit database with historical agent decision paths...');
      await this.seedHistoricalSessions();
    }
  }

  private async seedHistoricalSessions(): Promise<void> {
    const seedScenarios = [
      {
        customer: SAMPLE_CUSTOMERS[0], // Rahul Kumar (Credit 650 -> REJECTED)
        amount: 15000,
        purpose: 'Home Renovation Loan',
        timeOffsetHours: 48,
      },
      {
        customer: SAMPLE_CUSTOMERS[1], // Elena Vance (Credit 780 -> APPROVED)
        amount: 45000,
        purpose: 'Electric Vehicle Financing',
        timeOffsetHours: 36,
      },
      {
        customer: SAMPLE_CUSTOMERS[2], // Marcus Chen (Loans 4 -> REJECTED)
        amount: 25000,
        purpose: 'Small Business Working Capital',
        timeOffsetHours: 24,
      },
      {
        customer: SAMPLE_CUSTOMERS[3], // Priya Sharma (Credit 715 -> APPROVED)
        amount: 30000,
        purpose: 'Education & Relocation Loan',
        timeOffsetHours: 12,
      },
      {
        customer: SAMPLE_CUSTOMERS[4], // David Miller (Unemployed / Delinquency -> REJECTED)
        amount: 8000,
        purpose: 'Emergency Medical Debt Consolidation',
        timeOffsetHours: 4,
      },
    ];

    for (const scenario of seedScenarios) {
      try {
        const { session, events } = await executeInstrumentedLoanAgent({
          customerProfile: scenario.customer,
          requestedAmount: scenario.amount,
          loanPurpose: scenario.purpose,
          skipGemini: true,
        });

        const historicalBase = new Date(Date.now() - scenario.timeOffsetHours * 3600 * 1000);
        events.forEach((evt, idx) => {
          evt.timestamp = new Date(historicalBase.getTime() + idx * 450).toISOString();
        });
        session.startTime = events[0].timestamp;
        session.endTime = events[events.length - 1].timestamp;

        this.memoryStorage.sessions[session.sessionId] = session;
        this.memoryStorage.events[session.sessionId] = events;
      } catch (err) {
        console.error('[LocalStorage] Failed to seed session:', err);
      }
    }

    this.saveToDisk();
  }

  async getAllSessions(): Promise<AuditSession[]> {
    return Object.values(this.memoryStorage.sessions).sort(
      (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
    );
  }

  async searchSessions(filters: SearchFilters): Promise<AuditSession[]> {
    let list = await this.getAllSessions();

    if (filters.sessionId) {
      const q = filters.sessionId.toLowerCase().trim();
      list = list.filter((s) => s.sessionId.toLowerCase().includes(q));
    }

    if (filters.userId) {
      const q = filters.userId.toLowerCase().trim();
      list = list.filter((s) => s.userId.toLowerCase().includes(q) || s.applicantRefMasked.toLowerCase().includes(q));
    }

    if (filters.status && filters.status !== 'ALL') {
      list = list.filter((s) => s.status === filters.status);
    }

    if (filters.searchTerm) {
      const term = filters.searchTerm.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.sessionId.toLowerCase().includes(term) ||
          s.userId.toLowerCase().includes(term) ||
          s.loanPurpose.toLowerCase().includes(term) ||
          s.primaryReason.toLowerCase().includes(term) ||
          s.applicantRefMasked.toLowerCase().includes(term)
      );
    }

    if (filters.startDate) {
      const start = new Date(filters.startDate).getTime();
      list = list.filter((s) => new Date(s.startTime).getTime() >= start);
    }

    if (filters.endDate) {
      const end = new Date(filters.endDate).getTime();
      list = list.filter((s) => new Date(s.startTime).getTime() <= end);
    }

    return list;
  }

  async getSessionWithEvents(sessionId: string): Promise<{ session: AuditSession; events: AuditEvent[] } | null> {
    const session = this.memoryStorage.sessions[sessionId];
    if (!session) return null;

    const events = this.memoryStorage.events[sessionId] || [];
    return {
      session: { ...session, events },
      events,
    };
  }

  async saveSessionAndEvents(session: AuditSession, events: AuditEvent[]): Promise<void> {
    this.memoryStorage.sessions[session.sessionId] = session;
    this.memoryStorage.events[session.sessionId] = events;
    this.saveToDisk();
  }

  async updateSessionSummary(sessionId: string, summary: string): Promise<void> {
    if (this.memoryStorage.sessions[sessionId]) {
      this.memoryStorage.sessions[sessionId].summary = summary;
      this.memoryStorage.sessions[sessionId].summaryGeneratedAt = new Date().toISOString();
      this.saveToDisk();
    }
  }

  async updateSessionRegulatoryResponse(sessionId: string, regulatoryResponse: string): Promise<void> {
    if (this.memoryStorage.sessions[sessionId]) {
      this.memoryStorage.sessions[sessionId].regulatoryResponse = regulatoryResponse;
      this.memoryStorage.sessions[sessionId].regulatoryGeneratedAt = new Date().toISOString();
      this.saveToDisk();
    }
  }

  async getAuditStats(): Promise<AuditStats> {
    const sessions = Object.values(this.memoryStorage.sessions);
    const totalSessions = sessions.length;
    const approvedCount = sessions.filter((s) => s.status === 'APPROVED').length;
    const rejectedCount = sessions.filter((s) => s.status === 'REJECTED').length;
    const flaggedCount = sessions.filter((s) => s.status === 'FLAGGED_FOR_MANUAL_REVIEW').length;

    let totalToolCalls = 0;
    let totalPiiRedactions = 0;

    for (const s of sessions) {
      totalToolCalls += s.toolCallsCount || 0;
      totalPiiRedactions += s.piiRedactionsCount || 0;
    }

    return {
      totalSessions,
      totalDecisions: totalSessions,
      approvedCount,
      rejectedCount,
      flaggedCount,
      totalToolCalls,
      totalPiiRedactions,
      complianceRate: 100,
    };
  }

  async verifySessionIntegrity(sessionId: string): Promise<{
    valid: boolean;
    totalEvents: number;
    brokenLinkIndex?: number;
    details: string;
  }> {
    const events = this.memoryStorage.events[sessionId] || [];
    if (events.length === 0) {
      return { valid: false, totalEvents: 0, details: 'No events found for session' };
    }

    for (let i = 0; i < events.length; i++) {
      const evt = events[i];
      if (i === 0) {
        if (evt.previousHash !== '0000000000000000') {
          return { valid: false, totalEvents: events.length, brokenLinkIndex: 0, details: 'Genesis block previous hash mismatch' };
        }
      } else {
        const prevEvt = events[i - 1];
        if (evt.previousHash !== prevEvt.integrityHash) {
          return {
            valid: false,
            totalEvents: events.length,
            brokenLinkIndex: i,
            details: `Event #${evt.sequenceNumber} previous hash (${evt.previousHash}) does not match predecessor hash (${prevEvt.integrityHash})`,
          };
        }
      }

      // Verify payload hash
      const computedHash = generateEventHash(
        evt.sequenceNumber,
        evt.timestamp,
        evt.eventType,
        evt.sanitizedData,
        evt.previousHash
      );
      if (evt.integrityHash !== computedHash) {
        return {
          valid: false,
          totalEvents: events.length,
          brokenLinkIndex: i,
          details: `Event #${evt.sequenceNumber} payload hash mismatch (${evt.integrityHash} vs computed ${computedHash})`,
        };
      }
    }

    return {
      valid: true,
      totalEvents: events.length,
      details: `All ${events.length} sequential event hashes verified intact with zero tampering detected.`,
    };
  }
}
