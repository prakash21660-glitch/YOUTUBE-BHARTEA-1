import firebaseAppletConfig from './firebase-applet-config.json';
import {
  isUnsafeText,
  isUnsafeUrl,
  SAFETY_BLOCK_MESSAGE,
} from './src/utils/contentSafety.ts';

interface CloudflareEnv {
  ADMIN_PASSWORD?: string;
  FIREBASE_SERVICE_ACCOUNT?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
}

interface PagesContext {
  request: Request;
  env: CloudflareEnv;
}

interface ServiceAccountCreds {
  project_id: string;
  client_email: string;
  private_key: string;
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_UNLOCK_ATTEMPTS = 8;
const UNLOCK_WINDOW_MS = 10 * 60 * 1000;
const MAX_PASSWORD_LEN = 64;

const unlockAttempts = new Map<string, { count: number; resetAt: number }>();
let cachedSaToken: { accessToken: string; expiresAt: number } | null = null;

const ALLOWED_CLOUD_COLLECTIONS = new Set(['contentItems', 'popups', 'config']);
const ALLOWED_CONFIG_DOCS = new Set(['subCategories', 'appearance', 'popupDelivery']);
const CLOUD_ID_RE = /^[a-zA-Z0-9_\-]+$/;

const NON_EDU_QUERY_RE =
  /\b(bollywood\s*song|hindi\s*song|punjabi\s*song|new\s*song|latest\s*song|sad\s*song|love\s*song|music\s*video|official\s*video|full\s*movie|new\s*movie|south\s*movie|hollywood\s*movie|trailer|teaser|web\s*series|comedy\s*video|stand\s*up\s*comedy|prank|roast|vlog|gaming|free\s*fire|pubg|bgmi|minecraft|gta\s*5|tiktok|insta\s*reels|dance\s*video|item\s*song|bhojpuri|dj\s*remix|status\s*video|whatsapp\s*status|cartoon\s*movie|ipl\s*highlights|cricket\s*highlights|football\s*highlights|wwe|big\s*boss|bigg\s*boss)\b/i;

const NON_EDU_RESULT_RE =
  /\b(official\s*music\s*video|official\s*video|lyrical\s*video|full\s*movie|full\s*hd\s*movie|official\s*trailer|official\s*teaser|dj\s*remix|bhojpuri|item\s*song|prank|roast|comedy\s*nights|kapil\s*sharma|free\s*fire|bgmi|pubg\s*mobile|gta\s*v|minecraft\s*gameplay|wwe\s*raw|bigg\s*boss|status\s*video|whatsapp\s*status|reaction\s*video)\b/i;

const EDU_QUERY_HINT_RE =
  /\b(education|educational|study|lecture|class|chapter|lesson|tutorial|course|learn|learning|physics|chemistry|maths?|mathematics|biology|science|history|geography|polity|economics|english|hindi\s*grammar|sanskrit|computer|coding|programming|python|java|javascript|react|html|css|sql|dsa|jee|neet|upsc|ssc|gate|cbse|icse|ncert|board|exam|test|quiz|syllabus|formula|notes|revision|solution|mcq|pw|physics\s*wallah|khan\s*academy|unacademy|allen|vedantu|byjus|ncert\s*wallah|one\s*shot|live\s*class)\b/i;

const ALLOWED_OEMBED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const textEncoder = new TextEncoder();

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function sha256Equal(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', toArrayBuffer(textEncoder.encode(a))),
    crypto.subtle.digest('SHA-256', toArrayBuffer(textEncoder.encode(b))),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

async function importSessionHmacKey(adminPassword: string): Promise<CryptoKey> {
  const secretMaterial = await crypto.subtle.digest(
    'SHA-256',
    toArrayBuffer(textEncoder.encode(`bhartea-admin-session-v1:${adminPassword}`))
  );
  return crypto.subtle.importKey(
    'raw',
    secretMaterial,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function createStatelessSessionToken(adminPassword: string): Promise<string> {
  const now = Date.now();
  const payloadBytes = textEncoder.encode(
    JSON.stringify({ iat: now, exp: now + SESSION_TTL_MS, v: 1 })
  );
  const payloadB64 = bytesToBase64Url(payloadBytes);
  const key = await importSessionHmacKey(adminPassword);
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    toArrayBuffer(textEncoder.encode(payloadB64))
  );
  return `${payloadB64}.${bytesToBase64Url(new Uint8Array(sig))}`;
}

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('Authorization');
  if (!header || !header.startsWith('Bearer ')) return null;
  const tok = header.slice(7).trim();
  return tok.length > 0 ? tok : null;
}

async function verifySessionRequest(request: Request, env: CloudflareEnv): Promise<boolean> {
  const adminPassword = (env.ADMIN_PASSWORD || '').trim();
  if (!adminPassword) return false;
  const token = extractBearerToken(request);
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;
  try {
    const key = await importSessionHmacKey(adminPassword);
    const sigBytes = base64UrlToBytes(sigB64);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      toArrayBuffer(sigBytes),
      toArrayBuffer(textEncoder.encode(payloadB64))
    );
    if (!valid) return false;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64))) as {
      exp?: number;
    };
    return typeof payload.exp === 'number' && payload.exp > Date.now();
  } catch {
    return false;
  }
}

function checkUnlockRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = unlockAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    unlockAttempts.set(ip, { count: 1, resetAt: now + UNLOCK_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_UNLOCK_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function loadServiceAccount(env: CloudflareEnv): ServiceAccountCreds | null {
  let raw = (env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) return null;
  if (!raw.startsWith('{')) {
    try {
      const decoded = atob(raw).trim();
      if (decoded.startsWith('{')) raw = decoded;
    } catch {
      // ignore base64 decode failure
    }
  }
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccountCreds>;
    if (
      typeof parsed.project_id === 'string' &&
      typeof parsed.client_email === 'string' &&
      typeof parsed.private_key === 'string'
    ) {
      return {
        project_id: parsed.project_id,
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, '\n'),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function pemToPkcs8Bytes(pem: string): Uint8Array {
  const stripped = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(stripped);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getServiceAccountAccessToken(sa: ServiceAccountCreds): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedSaToken && cachedSaToken.expiresAt > nowSec + 120) {
    return cachedSaToken.accessToken;
  }
  const header = bytesToBase64Url(textEncoder.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claims = bytesToBase64Url(
    textEncoder.encode(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    )
  );
  const unsigned = `${header}.${claims}`;
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    toArrayBuffer(pemToPkcs8Bytes(sa.private_key)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBuf = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    cryptoKey,
    toArrayBuffer(textEncoder.encode(unsigned))
  );
  const assertion = `${unsigned}.${bytesToBase64Url(new Uint8Array(signatureBuf))}`;

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) {
    throw new Error(`OAuth token exchange failed (${resp.status}).`);
  }
  const json = (await resp.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) {
    throw new Error('Missing access_token from Google OAuth.');
  }
  cachedSaToken = {
    accessToken: json.access_token,
    expiresAt: nowSec + (typeof json.expires_in === 'number' ? json.expires_in : 3600),
  };
  return cachedSaToken.accessToken;
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { integerValue: '0' };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v === undefined) continue;
      fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function isValidCloudTarget(col: string, id: string): boolean {
  if (!ALLOWED_CLOUD_COLLECTIONS.has(col)) return false;
  if (!id || id.length > 128 || !CLOUD_ID_RE.test(id)) return false;
  if (col === 'config' && !ALLOWED_CONFIG_DOCS.has(id)) return false;
  return true;
}

function buildFirestoreFields(data: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || k === 'updatedAt' || k === 'updatedBy') continue;
    fields[k] = toFirestoreValue(v);
  }
  fields.updatedAt = { timestampValue: new Date().toISOString() };
  fields.updatedBy = { stringValue: 'admin-password' };
  return fields;
}

function extractYouTubeIdSafe(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!ALLOWED_OEMBED_HOSTS.has(u.hostname.toLowerCase())) return null;
    const v = u.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const parts = u.pathname.split('/').filter(Boolean);
    if (u.hostname.toLowerCase() === 'youtu.be' && parts[0] && /^[a-zA-Z0-9_-]{11}$/.test(parts[0])) {
      return parts[0];
    }
    const idx = parts.findIndex((p) => p === 'live' || p === 'shorts' || p === 'embed');
    if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
      return parts[idx + 1];
    }
    return null;
  } catch {
    return null;
  }
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

async function searchViaYouTubePublic(query: string, liveOnly: boolean) {
  const effectiveQuery = EDU_QUERY_HINT_RE.test(query) ? query : `${query} education lecture`;
  const sp = liveOnly ? 'EgJAAQ%3D%3D' : 'EgIQAQ%3D%3D';
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    effectiveQuery
  )}&sp=${sp}&safe=active`;

  const resp = await fetch(searchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
      Cookie: 'PREF=f2=8000000',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) throw new Error(`YouTube search status ${resp.status}`);
  const html = await resp.text();
  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!match) return [];

  const parsed = JSON.parse(match[1]) as {
    contents?: {
      twoColumnSearchResultsRenderer?: {
        primaryContents?: {
          sectionListRenderer?: {
            contents?: Array<{
              itemSectionRenderer?: {
                contents?: Array<{
                  videoRenderer?: {
                    videoId?: string;
                    title?: { runs?: Array<{ text?: string }> };
                    ownerText?: { runs?: Array<{ text?: string }> };
                    lengthText?: { simpleText?: string };
                    badges?: Array<{ metadataBadgeRenderer?: { label?: string; style?: string } }>;
                  };
                }>;
              };
            }>;
          };
        };
      };
    };
  };

  const sections =
    parsed.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
      ?.contents ?? [];

  const results: Array<{
    id: string;
    title: string;
    channel: string;
    duration: string;
    isLive: boolean;
    thumbUrl: string;
    url: string;
  }> = [];
  const seen = new Set<string>();

  for (const sec of sections) {
    for (const entry of sec.itemSectionRenderer?.contents ?? []) {
      const v = entry.videoRenderer;
      const id = v?.videoId;
      if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id) || seen.has(id)) continue;
      const title = (v.title?.runs ?? []).map((r) => r.text ?? '').join('').trim();
      const channel = (v.ownerText?.runs ?? []).map((r) => r.text ?? '').join('').trim();
      if (!title) continue;
      if (isUnsafeText(`${title} ${channel}`)) continue;
      if (NON_EDU_RESULT_RE.test(`${title} ${channel}`)) continue;
      const isLive = Boolean(
        v.badges?.some(
          (b) =>
            /live/i.test(b.metadataBadgeRenderer?.label ?? '') ||
            b.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW'
        )
      );
      seen.add(id);
      results.push({
        id,
        title,
        channel: channel || 'YouTube Education',
        duration: isLive ? 'LIVE' : (v.lengthText?.simpleText ?? ''),
        isLive,
        thumbUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        url: isLive
          ? `https://www.youtube.com/live/${id}`
          : `https://www.youtube.com/watch?v=${id}`,
      });
      if (results.length >= 20) return results;
    }
  }
  return results;
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();
  const adminPassword = (env.ADMIN_PASSWORD || '').trim();

  if (pathname === '/api/admin/status' && method === 'GET') {
    return jsonResponse({
      configured: adminPassword.length > 0,
      source: adminPassword.length > 0 ? 'env' : 'unset',
      setupSupported: false,
    });
  }

  if (pathname === '/api/admin/setup' && method === 'POST') {
    return jsonResponse(
      {
        error:
          'Set ADMIN_PASSWORD in Cloudflare → Settings → Variables and Secrets to unlock Admin Panel.',
      },
      400
    );
  }

  if (pathname === '/api/admin/unlock' && method === 'POST') {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkUnlockRateLimit(ip)) {
      return jsonResponse({ error: 'Too many attempts. Please wait a few minutes.' }, 429);
    }
    if (!adminPassword) {
      return jsonResponse(
        {
          error:
            'ADMIN_PASSWORD is not set in Cloudflare Variables and Secrets yet.',
        },
        400
      );
    }
    const body = await readJsonBody(request);
    const raw = typeof body.password === 'string' ? body.password.trim() : '';
    if (!raw || raw.length > MAX_PASSWORD_LEN) {
      return jsonResponse({ error: 'Incorrect password. Please try again.' }, 401);
    }
    const ok = await sha256Equal(raw, adminPassword);
    if (!ok) {
      return jsonResponse({ error: 'Incorrect password. Please try again.' }, 401);
    }
    unlockAttempts.delete(ip);
    const token = await createStatelessSessionToken(adminPassword);
    return jsonResponse({ token, source: 'env' });
  }

  if (pathname === '/api/admin/verify' && method === 'POST') {
    const ok = await verifySessionRequest(request, env);
    if (!ok) return jsonResponse({ ok: false }, 401);
    return jsonResponse({ ok: true, source: 'env' });
  }

  if (pathname === '/api/admin/change-password' && method === 'POST') {
    const ok = await verifySessionRequest(request, env);
    if (!ok) return jsonResponse({ error: 'Unauthorized. Unlock Admin Panel first.' }, 401);
    return jsonResponse(
      { error: 'Update ADMIN_PASSWORD in Cloudflare → Settings → Variables and Secrets.' },
      400
    );
  }

  if (pathname === '/api/admin/logout' && method === 'POST') {
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/admin/cloud/status' && method === 'GET') {
    const ok = await verifySessionRequest(request, env);
    if (!ok) return jsonResponse({ error: 'Unauthorized' }, 401);
    const sa = loadServiceAccount(env);
    const frontendProjectId =
      (env.VITE_FIREBASE_PROJECT_ID || '').trim() ||
      (firebaseAppletConfig.projectId || '').trim() ||
      'gen-lang-client-0670846095';
    return jsonResponse({
      configured: Boolean(sa),
      projectId: sa?.project_id || frontendProjectId,
      frontendProjectId,
      projectMismatch: Boolean(sa && sa.project_id !== frontendProjectId),
    });
  }

  if (pathname === '/api/admin/cloud/commit' && method === 'POST') {
    const ok = await verifySessionRequest(request, env);
    if (!ok) {
      return jsonResponse({ error: 'Unauthorized. Unlock Admin Panel with password first.' }, 401);
    }
    const sa = loadServiceAccount(env);
    if (!sa) {
      return jsonResponse(
        {
          configured: false,
          error:
            'FIREBASE_SERVICE_ACCOUNT is not configured in Cloudflare Secrets yet.',
        },
        503
      );
    }
    const frontendProjectId =
      (env.VITE_FIREBASE_PROJECT_ID || '').trim() ||
      (firebaseAppletConfig.projectId || '').trim() ||
      'gen-lang-client-0670846095';
    if (sa.project_id !== frontendProjectId) {
      return jsonResponse(
        {
          error: `Service Account belongs to "${sa.project_id}", but app uses "${frontendProjectId}".`,
        },
        400
      );
    }
    const body = await readJsonBody(request);
    const rawWrites = Array.isArray(body.writes) ? body.writes : [];
    if (rawWrites.length === 0) return jsonResponse({ ok: true, count: 0 });
    if (rawWrites.length > 350) {
      return jsonResponse({ error: 'Batch too large (max 350 items).' }, 400);
    }

    const dbId =
      (env.VITE_FIREBASE_DATABASE_ID || '').trim() ||
      (frontendProjectId === (firebaseAppletConfig.projectId || '').trim()
        ? (firebaseAppletConfig.firestoreDatabaseId || '').trim()
        : '') ||
      '(default)';
    const writes: Array<Record<string, unknown>> = [];
    for (const entry of rawWrites) {
      const e = entry as Record<string, unknown> | null;
      const col = typeof e?.collection === 'string' ? e.collection : '';
      const id = typeof e?.id === 'string' ? e.id : '';
      const data = e?.data;
      if (!isValidCloudTarget(col, id) || !data || typeof data !== 'object' || Array.isArray(data)) {
        return jsonResponse({ error: 'Invalid write target or payload.' }, 400);
      }
      writes.push({
        update: {
          name: `projects/${sa.project_id}/databases/${dbId}/documents/${col}/${id}`,
          fields: buildFirestoreFields(data as Record<string, unknown>),
        },
      });
    }

    try {
      const accessToken = await getServiceAccountAccessToken(sa);
      const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        sa.project_id
      )}/databases/${encodeURIComponent(dbId)}/documents:commit`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ writes }),
        signal: AbortSignal.timeout(15000),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        if (/quota|resource_exhausted/i.test(text)) {
          return jsonResponse(
            { error: 'Quota exceeded. Free daily quota resets at midnight Pacific.' },
            429
          );
        }
        return jsonResponse({ error: `Firestore write failed (${resp.status}).` }, 502);
      }
      return jsonResponse({ ok: true, count: writes.length });
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Cloud sync error.' },
        502
      );
    }
  }

  if (pathname === '/api/youtube-edu-search' && method === 'GET') {
    const rawQ = url.searchParams.get('q') || '';
    const query = rawQ.trim().replace(/\s+/g, ' ').slice(0, 120);
    const liveOnly = url.searchParams.get('live') === '1' || url.searchParams.get('live') === 'true';
    if (!query) {
      return jsonResponse({ error: 'Please enter an education topic to search.', results: [] }, 400);
    }
    if (isUnsafeText(query)) {
      return jsonResponse({ results: [], blocked: true, message: SAFETY_BLOCK_MESSAGE });
    }
    if (NON_EDU_QUERY_RE.test(query)) {
      return jsonResponse({
        results: [],
        blocked: true,
        message: 'Only Education category videos can be searched here.',
      });
    }
    try {
      const results = await searchViaYouTubePublic(query, liveOnly);
      return jsonResponse({ results, category: 'Education' });
    } catch {
      return jsonResponse(
        { error: 'Could not reach YouTube right now. Please try again.', results: [] },
        502
      );
    }
  }

  if (pathname === '/api/check-video-safety' && method === 'GET') {
    const rawUrl = (url.searchParams.get('url') || '').trim();
    if (!rawUrl) return jsonResponse({ safe: false, message: 'Invalid video URL.' });
    if (isUnsafeUrl(rawUrl)) return jsonResponse({ safe: false, message: SAFETY_BLOCK_MESSAGE });
    const videoId = extractYouTubeIdSafe(rawUrl);
    if (!videoId) return jsonResponse({ safe: true });
    try {
      const target = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;
      const resp = await fetch(target, { signal: AbortSignal.timeout(4000) });
      if (!resp.ok) return jsonResponse({ safe: true });
      const data = (await resp.json()) as { title?: string; author_name?: string };
      const title = typeof data.title === 'string' ? data.title : '';
      const author = typeof data.author_name === 'string' ? data.author_name : '';
      if (isUnsafeText(`${title} ${author}`)) {
        return jsonResponse({ safe: false, message: SAFETY_BLOCK_MESSAGE });
      }
      return jsonResponse({ safe: true, title, author });
    } catch {
      return jsonResponse({ safe: true });
    }
  }

  if (pathname === '/api/youtube-oembed' && method === 'GET') {
    const rawUrl = (url.searchParams.get('url') || '').trim();
    if (isUnsafeUrl(rawUrl)) {
      return jsonResponse({ error: SAFETY_BLOCK_MESSAGE, unsafe: true }, 403);
    }
    const videoId = extractYouTubeIdSafe(rawUrl);
    if (!videoId) return jsonResponse({ error: 'Invalid YouTube URL' }, 400);
    try {
      const target = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;
      const resp = await fetch(target, { signal: AbortSignal.timeout(5000) });
      if (!resp.ok) return jsonResponse({ error: 'Metadata unavailable' }, 404);
      const data = (await resp.json()) as { title?: string; author_name?: string };
      const title = typeof data.title === 'string' ? data.title : '';
      const author = typeof data.author_name === 'string' ? data.author_name : '';
      if (isUnsafeText(`${title} ${author}`)) {
        return jsonResponse({ error: SAFETY_BLOCK_MESSAGE, unsafe: true }, 403);
      }
      return jsonResponse({ title, author });
    } catch {
      return jsonResponse({ error: 'Metadata unavailable' }, 502);
    }
  }

  return jsonResponse({ error: 'API route not found.' }, 404);
}
