import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

export const ADMIN_GOOGLE_EMAIL = 'prakash21660@gmail.com';

let memoryAdminToken: string | null = null;

const LOCAL_PASSCODE_KEY = 'bhartea_local_admin_auth_v1';

interface StoredLocalPasscode {
  salt: string;
  hash: string;
}

export type AdminPasswordSource = 'google' | 'env' | 'claimed' | 'local' | 'unset';

export function isAuthorizedGoogleAdminUser(user: User | null | undefined): user is User {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_GOOGLE_EMAIL;
}

export async function signInAdminWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    login_hint: ADMIN_GOOGLE_EMAIL,
    prompt: 'select_account',
  });
  const credential = await signInWithPopup(auth, provider);
  const signedEmail = credential.user.email || 'this account';
  if (!isAuthorizedGoogleAdminUser(credential.user)) {
    await signOut(auth).catch(() => {});
    throw new Error(
      `Access denied for ${signedEmail}. Please sign in with verified admin account ${ADMIN_GOOGLE_EMAIL}.`
    );
  }
  return credential.user;
}

export async function signOutAdminGoogle(): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await signOut(auth);
  } catch {
    // ignore sign-out error
  }
}

export function subscribeAdminGoogleAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    callback(isAuthorizedGoogleAdminUser(user) ? user : null);
  });
}

export function getAdminSessionToken(): string | null {
  return memoryAdminToken;
}

export function setAdminSessionToken(token: string | null): void {
  memoryAdminToken = token;
}

export interface AdminStatusResponse {
  configured: boolean;
  source: AdminPasswordSource;
  serverAvailable: boolean;
  setupSupported: boolean;
}

function isJsonResponse(resp: Response): boolean {
  const ct = resp.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

function readLocalPasscode(): StoredLocalPasscode | null {
  try {
    const raw = localStorage.getItem(LOCAL_PASSCODE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocalPasscode>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return { salt: parsed.salt, hash: parsed.hash };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasLocalAdminPasscode(): boolean {
  return readLocalPasscode() !== null;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function setupLocalAdminPasscode(passcode: string): Promise<void> {
  const salt = generateSaltHex();
  const hash = await sha256Hex(`${salt}:${passcode}`);
  try {
    localStorage.setItem(LOCAL_PASSCODE_KEY, JSON.stringify({ salt, hash }));
  } catch {
    // ignore storage errors
  }
}

export async function verifyLocalAdminPasscode(passcode: string): Promise<boolean> {
  const stored = readLocalPasscode();
  if (!stored) return false;
  const candidate = await sha256Hex(`${stored.salt}:${passcode}`);
  if (candidate.length !== stored.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) {
    diff |= candidate.charCodeAt(i) ^ stored.hash.charCodeAt(i);
  }
  return diff === 0;
}

export async function changeLocalAdminPasscode(newPasscode: string): Promise<void> {
  await setupLocalAdminPasscode(newPasscode);
}

export async function fetchAdminStatus(): Promise<AdminStatusResponse> {
  try {
    const resp = await fetch('/api/admin/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (resp.ok && isJsonResponse(resp)) {
      const data = (await resp.json()) as {
        configured?: boolean;
        source?: 'env' | 'claimed' | 'unset';
        setupSupported?: boolean;
      };
      const setupSupported = data.setupSupported !== false;
      if (data.configured && data.source && data.source !== 'unset') {
        return {
          configured: true,
          source: data.source,
          serverAvailable: true,
          setupSupported,
        };
      }
      return {
        configured: false,
        source: 'unset',
        serverAvailable: true,
        setupSupported,
      };
    }
  } catch {
    // Offline or static host without /api — fall back to local passcode
  }

  const localSet = hasLocalAdminPasscode();
  return {
    configured: localSet,
    source: localSet ? 'local' : 'unset',
    serverAvailable: false,
    setupSupported: false,
  };
}

export async function setupAdminPassword(
  password: string
): Promise<{ token: string; source: 'claimed' }> {
  const resp = await fetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!isJsonResponse(resp)) {
    throw new Error('Could not reach server setup.');
  }
  const data = (await resp.json().catch(() => ({}))) as {
    token?: string;
    error?: string;
    source?: 'claimed';
  };
  if (!resp.ok || !data.token) {
    throw new Error(data.error || 'Could not set admin password.');
  }
  setAdminSessionToken(data.token);
  return { token: data.token, source: data.source ?? 'claimed' };
}

export async function unlockAdminWithPassword(
  password: string
): Promise<{ token: string; source: 'env' | 'claimed' }> {
  const resp = await fetch('/api/admin/unlock', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!isJsonResponse(resp)) {
    throw new Error('Server API is not active on this host.');
  }
  const data = (await resp.json().catch(() => ({}))) as {
    token?: string;
    error?: string;
    source?: 'env' | 'claimed';
  };
  if (!resp.ok || !data.token) {
    throw new Error(data.error || 'Incorrect password.');
  }
  setAdminSessionToken(data.token);
  return { token: data.token, source: data.source ?? 'env' };
}

export async function verifyAdminSession(): Promise<boolean> {
  const token = getAdminSessionToken();
  if (!token) return false;
  try {
    const resp = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) {
      setAdminSessionToken(null);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function changeAdminPassword(newPassword: string): Promise<void> {
  const token = getAdminSessionToken();
  if (!token) {
    throw new Error('Admin session expired. Unlock again first.');
  }
  const resp = await fetch('/api/admin/change-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ newPassword }),
  });
  const data = (await resp.json().catch(() => ({}))) as { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || 'Could not update password.');
  }
}

export async function logoutAdminSession(): Promise<void> {
  const token = getAdminSessionToken();
  setAdminSessionToken(null);
  if (!token) return;
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // ignore network error during logout
  }
}
