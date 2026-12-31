let memoryAdminToken: string | null = null;

export function getAdminSessionToken(): string | null {
  return memoryAdminToken;
}

export function setAdminSessionToken(token: string | null): void {
  memoryAdminToken = token;
}

export interface AdminStatusResponse {
  configured: boolean;
  source: 'env' | 'claimed' | 'unset';
}

function isJsonResponse(resp: Response): boolean {
  const ct = resp.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

export async function fetchAdminStatus(): Promise<AdminStatusResponse> {
  const resp = await fetch('/api/admin/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok || !isJsonResponse(resp)) {
    throw new Error(
      'Server API is not active on this host yet. Sync latest code to GitHub and redeploy Cloudflare Pages.'
    );
  }
  return (await resp.json()) as AdminStatusResponse;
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
    throw new Error(
      'Server API is not active on this host yet. Sync latest code to GitHub and redeploy Cloudflare Pages.'
    );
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
    throw new Error(
      'Server API is not active on this host yet. Sync latest code to GitHub and redeploy Cloudflare Pages.'
    );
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
