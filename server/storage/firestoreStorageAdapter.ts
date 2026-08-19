import { Firestore, Query } from '@google-cloud/firestore';
import { AuditEvent, AuditSession, AuditStats, SearchFilters } from '../../src/types';
import { SAMPLE_CUSTOMERS, executeInstrumentedLoanAgent } from '../agentRunner';
import { generateEventHash } from '../piiRedactor';
import { AuditStorageAdapter } from './types';

export class FirestoreStorageAdapter implements AuditStorageAdapter {
  readonly modeName = 'firestore' as const;
  private db: Firestore | null = null;
  private readonly SESSIONS_COLLECTION = 'audit_sessions';
  private readonly EVENTS_SUBCOLLECTION = 'events';

  private getFirestore(): Firestore {
    if (!this.db) {
      const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCP_PROJECT;
      const databaseId = process.env.FIRESTORE_DATABASE_ID || '(default)';

      this.db = new Firestore({
        ...(projectId ? { projectId } : {}),
        databaseId,
        ignoreUndefinedProperties: true,
      });

      console.log(`[FirestoreStorage] Initialized Firestore client (Project: ${projectId || 'default-adc'}, Database: ${databaseId})`);
    }
    return this.db;
  }

  async initialize(): Promise<void> {
    try {
      const db = this.getFirestore();
      const snapshot = await db.collection(this.SESSIONS_COLLECTION).limit(1).get();

      if (snapshot.empty) {
        console.log('[FirestoreStorage] No existing sessions found in Firestore. Seeding initial historical decision paths...');
        await this.seedHistoricalSessions();
      } else {
        console.log('[FirestoreStorage] Connected to existing Firestore audit repository.');
      }
    } catch (err: any) {
      console.error('[FirestoreStorage] Error during Firestore initialization:', err?.message || err);
      throw new Error(`Firestore initialization failed: ${err?.message || 'Check Google Cloud project credentials'}`);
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

        await this.saveSessionAndEvents(session, events);
      } catch (err: any) {
        console.error('[FirestoreStorage] Failed to seed scenario into Firestore:', err?.message || err);
      }
    }
  }

  async getAllSessions(): Promise<AuditSession[]> {
    const db = this.getFirestore();
    const snapshot = await db
      .collection(this.SESSIONS_COLLECTION)
      .orderBy('startTime', 'desc')
      .get();

    const sessions: AuditSession[] = [];
    snapshot.forEach((doc) => {
      sessions.push(doc.data() as AuditSession);
    });
    return sessions;
  }

  async searchSessions(filters: SearchFilters): Promise<AuditSession[]> {
    const db = this.getFirestore();
    let query: Query = db.collection(this.SESSIONS_COLLECTION);

    // Exact status filter
    if (filters.status && filters.status !== 'ALL') {
      query = query.where('status', '==', filters.status);
    }

    // Time range bounds
    if (filters.startDate) {
      query = query.where('startTime', '>=', filters.startDate);
    }
    if (filters.endDate) {
      query = query.where('startTime', '<=', filters.endDate);
    }

    query = query.orderBy('startTime', 'desc');

    const snapshot = await query.get();
    let sessions: AuditSession[] = [];
    snapshot.forEach((doc) => {
      sessions.push(doc.data() as AuditSession);
    });

    // In-memory filter for substring text searches (userId, sessionId, searchTerm)
    if (filters.sessionId) {
      const q = filters.sessionId.toLowerCase().trim();
      sessions = sessions.filter((s) => s.sessionId.toLowerCase().includes(q));
    }

    if (filters.userId) {
      const q = filters.userId.toLowerCase().trim();
      sessions = sessions.filter(
        (s) =>
          (s.userId && s.userId.toLowerCase().includes(q)) ||
          (s.applicantRefMasked && s.applicantRefMasked.toLowerCase().includes(q))
      );
    }

    if (filters.searchTerm) {
      const term = filters.searchTerm.toLowerCase().trim();
      sessions = sessions.filter(
        (s) =>
          (s.sessionId && s.sessionId.toLowerCase().includes(term)) ||
          (s.userId && s.userId.toLowerCase().includes(term)) ||
          (s.loanPurpose && s.loanPurpose.toLowerCase().includes(term)) ||
          (s.primaryReason && s.primaryReason.toLowerCase().includes(term)) ||
          (s.applicantRefMasked && s.applicantRefMasked.toLowerCase().includes(term))
      );
    }

    return sessions;
  }

  async getSessionWithEvents(sessionId: string): Promise<{ session: AuditSession; events: AuditEvent[] } | null> {
    const db = this.getFirestore();
    const sessionDocRef = db.collection(this.SESSIONS_COLLECTION).doc(sessionId);
    const sessionSnap = await sessionDocRef.get();

    if (!sessionSnap.exists) {
      return null;
    }

    const session = sessionSnap.data() as AuditSession;

    // Fetch ordered events from subcollection
    const eventsSnap = await sessionDocRef
      .collection(this.EVENTS_SUBCOLLECTION)
      .orderBy('sequenceNumber', 'asc')
      .get();

    const events: AuditEvent[] = [];
    eventsSnap.forEach((doc) => {
      events.push(doc.data() as AuditEvent);
    });

    return {
      session: { ...session, events },
      events,
    };
  }

  async saveSessionAndEvents(session: AuditSession, events: AuditEvent[]): Promise<void> {
    const db = this.getFirestore();
    const batch = db.batch();

    // 1. Session Document
    const sessionDocRef = db.collection(this.SESSIONS_COLLECTION).doc(session.sessionId);
    // Exclude full events array from top-level session document to avoid 1MB document limit
    const { events: _ignoredEvents, ...sessionData } = session;
    batch.set(sessionDocRef, sessionData, { merge: true });

    // 2. Events Subcollection Documents
    const eventsCollectionRef = sessionDocRef.collection(this.EVENTS_SUBCOLLECTION);
    for (const evt of events) {
      const eventDocId = `evt_${evt.sequenceNumber.toString().padStart(4, '0')}`;
      const eventDocRef = eventsCollectionRef.doc(eventDocId);
      batch.set(eventDocRef, evt);
    }

    await batch.commit();
  }

  async updateSessionSummary(sessionId: string, summary: string): Promise<void> {
    const db = this.getFirestore();
    const sessionDocRef = db.collection(this.SESSIONS_COLLECTION).doc(sessionId);
    await sessionDocRef.set(
      {
        summary,
        summaryGeneratedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  }

  async updateSessionRegulatoryResponse(sessionId: string, regulatoryResponse: string): Promise<void> {
    const db = this.getFirestore();
    const sessionDocRef = db.collection(this.SESSIONS_COLLECTION).doc(sessionId);
    await sessionDocRef.set(
      {
        regulatoryResponse,
        regulatoryGeneratedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  }

  async getAuditStats(): Promise<AuditStats> {
    const sessions = await this.getAllSessions();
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
    const sessionWithEvents = await this.getSessionWithEvents(sessionId);
    if (!sessionWithEvents || sessionWithEvents.events.length === 0) {
      return { valid: false, totalEvents: 0, details: 'No events found for session in Firestore' };
    }

    const events = sessionWithEvents.events;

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
      details: `All ${events.length} sequential event hashes verified intact with zero tampering detected in Firestore.`,
    };
  }
}
