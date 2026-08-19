import { AuditEvent, AuditSession, AuditStats, SearchFilters } from '../src/types';
import { FirestoreStorageAdapter } from './storage/firestoreStorageAdapter';
import { LocalStorageAdapter } from './storage/localStorageAdapter';
import { AuditStorageAdapter } from './storage/types';

export * from './storage/types';
export { LocalStorageAdapter } from './storage/localStorageAdapter';
export { FirestoreStorageAdapter } from './storage/firestoreStorageAdapter';

let activeAdapter: AuditStorageAdapter | null = null;
let fallbackEngaged = false;

export function getStorageMode(): 'local' | 'firestore' {
  if (fallbackEngaged) return 'local';
  return process.env.STORAGE_MODE === 'firestore' ? 'firestore' : 'local';
}

export function getStorageAdapter(): AuditStorageAdapter {
  const mode = getStorageMode();
  if (!activeAdapter || activeAdapter.modeName !== mode) {
    if (mode === 'firestore') {
      activeAdapter = new FirestoreStorageAdapter();
    } else {
      activeAdapter = new LocalStorageAdapter();
    }
  }
  return activeAdapter;
}

export function setStorageAdapter(adapter: AuditStorageAdapter): void {
  activeAdapter = adapter;
}

export async function initializeStorage(): Promise<void> {
  const adapter = getStorageAdapter();
  try {
    await adapter.initialize();
  } catch (err: any) {
    if (adapter.modeName === 'firestore') {
      console.warn(`[Storage] Cloud Firestore connection not established (${err?.message || 'Access denied / API disabled'}).`);
      console.warn('[Storage] Gracefully engaging LocalStorageAdapter fallback so the service starts and serves requests reliably.');
      fallbackEngaged = true;
      activeAdapter = new LocalStorageAdapter();
      await activeAdapter.initialize();
    } else {
      throw err;
    }
  }
}

export async function getAllSessions(): Promise<AuditSession[]> {
  const adapter = getStorageAdapter();
  return adapter.getAllSessions();
}

export async function searchSessions(filters: SearchFilters): Promise<AuditSession[]> {
  const adapter = getStorageAdapter();
  return adapter.searchSessions(filters);
}

export async function getSessionWithEvents(sessionId: string): Promise<{ session: AuditSession; events: AuditEvent[] } | null> {
  const adapter = getStorageAdapter();
  return adapter.getSessionWithEvents(sessionId);
}

export async function saveSessionAndEvents(session: AuditSession, events: AuditEvent[]): Promise<void> {
  const adapter = getStorageAdapter();
  await adapter.saveSessionAndEvents(session, events);
}

export async function updateSessionSummary(sessionId: string, summary: string): Promise<void> {
  const adapter = getStorageAdapter();
  await adapter.updateSessionSummary(sessionId, summary);
}

export async function updateSessionRegulatoryResponse(sessionId: string, regulatoryResponse: string): Promise<void> {
  const adapter = getStorageAdapter();
  await adapter.updateSessionRegulatoryResponse(sessionId, regulatoryResponse);
}

export async function getAuditStats(): Promise<AuditStats> {
  const adapter = getStorageAdapter();
  return adapter.getAuditStats();
}

export async function verifySessionIntegrity(sessionId: string): Promise<{
  valid: boolean;
  totalEvents: number;
  brokenLinkIndex?: number;
  details: string;
}> {
  const adapter = getStorageAdapter();
  return adapter.verifySessionIntegrity(sessionId);
}
