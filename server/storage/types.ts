import { AuditEvent, AuditSession, AuditStats, SearchFilters } from '../../src/types';

export interface AuditStorageAdapter {
  readonly modeName: 'local' | 'firestore';
  initialize(): Promise<void>;
  getAllSessions(): Promise<AuditSession[]>;
  searchSessions(filters: SearchFilters): Promise<AuditSession[]>;
  getSessionWithEvents(sessionId: string): Promise<{ session: AuditSession; events: AuditEvent[] } | null>;
  saveSessionAndEvents(session: AuditSession, events: AuditEvent[]): Promise<void>;
  updateSessionSummary(sessionId: string, summary: string): Promise<void>;
  updateSessionRegulatoryResponse(sessionId: string, regulatoryResponse: string): Promise<void>;
  getAuditStats(): Promise<AuditStats>;
  verifySessionIntegrity(sessionId: string): Promise<{
    valid: boolean;
    totalEvents: number;
    brokenLinkIndex?: number;
    details: string;
  }>;
}
