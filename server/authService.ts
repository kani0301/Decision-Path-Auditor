import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { PortalUser } from '../src/types';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  role: 'AUDITOR' | 'COMPLIANCE_OFFICER' | 'ADMIN';
  createdAt: string;
}

interface UserSession {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface AuthDataStore {
  users: StoredUser[];
  sessions: UserSession[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const USERS_FILE = path.join(DATA_DIR, 'portal_users.json');

// In-memory cache for fast lookup
let inMemoryStore: AuthDataStore = {
  users: [],
  sessions: [],
};

let isInitialized = false;

// Password hashing using Scrypt with salt
function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const computed = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(hash, 'hex'));
}

// Generate secure random token
function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

// Ensure directory exists
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Persist users and sessions to disk atomically
async function persistStore(): Promise<void> {
  try {
    ensureDataDir();
    const tempFile = `${USERS_FILE}.tmp.${Date.now()}`;
    await fs.promises.writeFile(tempFile, JSON.stringify(inMemoryStore, null, 2), 'utf-8');
    await fs.promises.rename(tempFile, USERS_FILE);
  } catch (err) {
    console.error('[Auth] Failed to persist user store to disk:', err);
  }
}

// Initialize Auth Store (loads existing or seeds default auditor)
export async function initializeAuthService(): Promise<void> {
  if (isInitialized) return;

  try {
    ensureDataDir();
    if (fs.existsSync(USERS_FILE)) {
      const raw = await fs.promises.readFile(USERS_FILE, 'utf-8');
      inMemoryStore = JSON.parse(raw);
    }
  } catch (err) {
    console.warn('[Auth] Could not read existing portal_users.json, initializing fresh store:', err);
    inMemoryStore = { users: [], sessions: [] };
  }

  // Seed default auditor account if no users exist
  if (!inMemoryStore.users || inMemoryStore.users.length === 0) {
    const salt = crypto.randomBytes(16).toString('hex');
    const defaultAuditor: StoredUser = {
      id: `usr_${Date.now()}_seed`,
      name: 'Senior Compliance Auditor',
      email: 'auditor@decisionpath.internal',
      passwordHash: hashPassword('AuditorPass2026!', salt),
      salt,
      role: 'AUDITOR',
      createdAt: new Date().toISOString(),
    };

    inMemoryStore.users = [defaultAuditor];
    inMemoryStore.sessions = [];
    await persistStore();
    console.log('[Auth] Initialized auth service with standard compliance auditor profile.');
  }

  isInitialized = true;
}

// Strip passwordHash and salt before returning user
function sanitizeUser(user: StoredUser): PortalUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

// Register a new portal user
export async function registerPortalUser(params: {
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
  role?: 'AUDITOR' | 'COMPLIANCE_OFFICER' | 'ADMIN';
}): Promise<{ user: PortalUser; token: string }> {
  await initializeAuthService();

  const name = params.name?.trim();
  const email = params.email?.trim().toLowerCase();
  const password = params.password;

  if (!name || name.length < 2) {
    throw new Error('Full name is required (minimum 2 characters)');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    throw new Error('A valid business email address is required');
  }

  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters long');
  }

  if (params.confirmPassword && params.confirmPassword !== password) {
    throw new Error('Passwords do not match');
  }

  // Check if email already registered
  const existing = inMemoryStore.users.find((u) => u.email.toLowerCase() === email);
  if (existing) {
    throw new Error('An account with this email address already exists');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);

  const newUser: StoredUser = {
    id: `usr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    name,
    email,
    passwordHash,
    salt,
    role: params.role || 'AUDITOR',
    createdAt: new Date().toISOString(),
  };

  inMemoryStore.users.push(newUser);

  // Generate session token valid for 7 days
  const token = generateSecureToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  inMemoryStore.sessions.push({
    token,
    userId: newUser.id,
    createdAt: new Date().toISOString(),
    expiresAt,
  });

  await persistStore();

  return {
    user: sanitizeUser(newUser),
    token,
  };
}

// Log in an existing portal user
export async function loginPortalUser(params: {
  email: string;
  password: string;
}): Promise<{ user: PortalUser; token: string }> {
  await initializeAuthService();

  const email = params.email?.trim().toLowerCase();
  const password = params.password;

  if (!email || !password) {
    throw new Error('Email and password are required');
  }

  const user = inMemoryStore.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    throw new Error('Invalid email or password');
  }

  const isValid = verifyPassword(password, user.passwordHash, user.salt);
  if (!isValid) {
    throw new Error('Invalid email or password');
  }

  // Issue new session token (7 days expiry)
  const token = generateSecureToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  inMemoryStore.sessions.push({
    token,
    userId: user.id,
    createdAt: new Date().toISOString(),
    expiresAt,
  });

  // Clean expired sessions
  const now = new Date().toISOString();
  inMemoryStore.sessions = inMemoryStore.sessions.filter((s) => s.expiresAt > now);

  await persistStore();

  return {
    user: sanitizeUser(user),
    token,
  };
}

// Validate session token
export async function validateSessionToken(token: string): Promise<PortalUser | null> {
  if (!token) return null;
  await initializeAuthService();

  const now = new Date().toISOString();
  const session = inMemoryStore.sessions.find((s) => s.token === token && s.expiresAt > now);

  if (!session) return null;

  const user = inMemoryStore.users.find((u) => u.id === session.userId);
  if (!user) return null;

  return sanitizeUser(user);
}

// Invalidate session (logout)
export async function logoutPortalUser(token: string): Promise<boolean> {
  if (!token) return true;
  await initializeAuthService();

  inMemoryStore.sessions = inMemoryStore.sessions.filter((s) => s.token !== token);
  await persistStore();
  return true;
}
