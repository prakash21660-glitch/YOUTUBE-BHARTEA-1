import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { createServer as createViteServer } from 'vite';
import {
  isUnsafeText,
  isUnsafeUrl,
  SAFETY_BLOCK_MESSAGE,
} from './src/utils/contentSafety.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

interface EduVideoResult {
  id: string;
  title: string;
  channel: string;
  duration: string;
  isLive: boolean;
  thumbUrl: string;
  url: string;
}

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

async function searchViaYouTubePublic(
  query: string,
  liveOnly: boolean
): Promise<EduVideoResult[]> {
  const effectiveQuery = EDU_QUERY_HINT_RE.test(query)
    ? query
    : `${query} education lecture`;
  // sp=EgJAAQ%3D%3D -> Live videos, sp=EgIQAQ%3D%3D -> Videos only
  const sp = liveOnly ? 'EgJAAQ%3D%3D' : 'EgIQAQ%3D%3D';
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(effectiveQuery)}&sp=${sp}&safe=active`;

  const resp = await fetch(searchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
      // Force YouTube Restricted Mode (SafeSearch) on all search requests
      Cookie: 'PREF=f2=8000000',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!resp.ok) {
    throw new Error(`YouTube search status ${resp.status}`);
  }

  const html = await resp.text();
  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!match) {
    return [];
  }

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
                    thumbnail?: { thumbnails?: Array<{ url?: string }> };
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

  const results: EduVideoResult[] = [];
  const seen = new Set<string>();

  for (const sec of sections) {
    const items = sec.itemSectionRenderer?.contents ?? [];
    for (const entry of items) {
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
      const duration = isLive ? 'LIVE' : (v.lengthText?.simpleText ?? '');

      seen.add(id);
      results.push({
        id,
        title,
        channel: channel || 'YouTube Education',
        duration,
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

const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ADMIN_MAX_ATTEMPTS = 8;
const ADMIN_WINDOW_MS = 10 * 60 * 1000;
const MIN_ADMIN_PASSWORD_LEN = 6;
const MAX_ADMIN_PASSWORD_LEN = 64;

interface StoredPasswordHash {
  salt: string;
  hash: string;
}

let claimedAdminPasswordHash: StoredPasswordHash | null = null;
const adminSessions = new Map<string, number>();
const adminUnlockAttempts = new Map<string, { count: number; resetAt: number }>();

function hashPasswordScrypt(password: string, salt?: string): StoredPasswordHash {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function verifyPasswordScrypt(password: string, stored: StoredPasswordHash): boolean {
  const candidate = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function verifyEnvPassword(password: string, envPass: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPass).digest();
  return crypto.timingSafeEqual(a, b);
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function getActiveAdminSource(): 'env' | 'claimed' | 'unset' {
  if (getEnvAdminPassword().length > 0) return 'env';
  if (claimedAdminPasswordHash) return 'claimed';
  return 'unset';
}

function createAdminSession(): string {
  const now = Date.now();
  for (const [tok, exp] of adminSessions.entries()) {
    if (exp <= now) adminSessions.delete(tok);
  }
  const token = crypto.randomBytes(32).toString('base64url');
  adminSessions.set(token, now + ADMIN_SESSION_TTL_MS);
  return token;
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const tok = header.slice(7).trim();
  return tok.length > 0 ? tok : null;
}

function isValidAdminSession(req: express.Request): boolean {
  const token = extractBearerToken(req);
  if (!token) return false;
  const exp = adminSessions.get(token);
  if (!exp) return false;
  if (exp <= Date.now()) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

function checkUnlockRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = adminUnlockAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    adminUnlockAttempts.set(ip, { count: 1, resetAt: now + ADMIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= ADMIN_MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const adminJson = express.json({ limit: '4kb' });

  app.get('/api/admin/status', (_req, res) => {
    const source = getActiveAdminSource();
    res.json({ configured: source !== 'unset', source, setupSupported: true });
  });

  app.post('/api/admin/setup', adminJson, (req, res) => {
    if (getActiveAdminSource() !== 'unset') {
      res.status(409).json({ error: 'Admin password is already configured.' });
      return;
    }
    const raw = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (raw.length < MIN_ADMIN_PASSWORD_LEN || raw.length > MAX_ADMIN_PASSWORD_LEN) {
      res.status(400).json({
        error: `Password must be between ${MIN_ADMIN_PASSWORD_LEN} and ${MAX_ADMIN_PASSWORD_LEN} characters.`,
      });
      return;
    }
    claimedAdminPasswordHash = hashPasswordScrypt(raw);
    const token = createAdminSession();
    res.json({ token, source: 'claimed' });
  });

  app.post('/api/admin/unlock', adminJson, (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkUnlockRateLimit(ip)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    const source = getActiveAdminSource();
    if (source === 'unset') {
      res.status(400).json({ error: 'No admin password set yet.' });
      return;
    }
    const raw = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!raw || raw.length > MAX_ADMIN_PASSWORD_LEN) {
      res.status(401).json({ error: 'Incorrect password. Please try again.' });
      return;
    }
    const envPass = getEnvAdminPassword();
    const ok =
      source === 'env'
        ? verifyEnvPassword(raw, envPass)
        : claimedAdminPasswordHash
          ? verifyPasswordScrypt(raw, claimedAdminPasswordHash)
          : false;
    if (!ok) {
      res.status(401).json({ error: 'Incorrect password. Please try again.' });
      return;
    }
    adminUnlockAttempts.delete(ip);
    const token = createAdminSession();
    res.json({ token, source });
  });

  app.post('/api/admin/verify', (req, res) => {
    if (!isValidAdminSession(req)) {
      res.status(401).json({ ok: false });
      return;
    }
    res.json({ ok: true, source: getActiveAdminSource() });
  });

  app.post('/api/admin/change-password', adminJson, (req, res) => {
    if (!isValidAdminSession(req)) {
      res.status(401).json({ error: 'Unauthorized. Unlock Admin Panel first.' });
      return;
    }
    if (getActiveAdminSource() === 'env') {
      res.status(400).json({
        error: 'Update ADMIN_PASSWORD in Settings → Secrets to change the password.',
      });
      return;
    }
    const raw = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
    if (raw.length < MIN_ADMIN_PASSWORD_LEN || raw.length > MAX_ADMIN_PASSWORD_LEN) {
      res.status(400).json({
        error: `Password must be between ${MIN_ADMIN_PASSWORD_LEN} and ${MAX_ADMIN_PASSWORD_LEN} characters.`,
      });
      return;
    }
    claimedAdminPasswordHash = hashPasswordScrypt(raw);
    res.json({ ok: true });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  // ---------- Free Password-Protected Firestore REST Sync (No Blaze Billing Required) ----------
  interface ServiceAccountCreds {
    project_id: string;
    client_email: string;
    private_key: string;
  }

  let cachedSaToken: { accessToken: string; expiresAt: number } | null = null;

  interface FirebaseAppletConfigFile {
    projectId?: string;
    firestoreDatabaseId?: string;
  }

  function loadFirebaseAppletConfig(): FirebaseAppletConfigFile {
    try {
      const raw = fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf8');
      const parsed = JSON.parse(raw) as FirebaseAppletConfigFile;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  const appletFirebaseConfig = loadFirebaseAppletConfig();

  function loadServiceAccount(): ServiceAccountCreds | null {
    let raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
    if (!raw) return null;
    if (!raw.startsWith('{')) {
      try {
        const decoded = Buffer.from(raw, 'base64').toString('utf8').trim();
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

  function base64UrlEncode(input: string | Buffer): string {
    return Buffer.from(input)
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  }

  async function getServiceAccountAccessToken(sa: ServiceAccountCreds): Promise<string> {
    const nowSec = Math.floor(Date.now() / 1000);
    if (cachedSaToken && cachedSaToken.expiresAt > nowSec + 120) {
      return cachedSaToken.accessToken;
    }
    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = base64UrlEncode(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      })
    );
    const unsigned = `${header}.${claims}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    const signature = base64UrlEncode(signer.sign(sa.private_key));
    const assertion = `${unsigned}.${signature}`;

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
      const text = await resp.text().catch(() => '');
      throw new Error(`OAuth token exchange failed (${resp.status}): ${text.slice(0, 120)}`);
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

  const ALLOWED_CLOUD_COLLECTIONS = new Set(['contentItems', 'popups', 'config']);
  const ALLOWED_CONFIG_DOCS = new Set(['subCategories', 'appearance', 'popupDelivery']);
  const CLOUD_ID_RE = /^[a-zA-Z0-9_\-]+$/;
  const cloudJson = express.json({ limit: '512kb' });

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

  function getFrontendProjectId(): string {
    return (
      (process.env.VITE_FIREBASE_PROJECT_ID || '').trim() ||
      (appletFirebaseConfig.projectId || '').trim() ||
      'gen-lang-client-0670846095'
    );
  }

  function getFirestoreDatabaseId(frontendProjectId: string): string {
    const envDb = (process.env.VITE_FIREBASE_DATABASE_ID || '').trim();
    if (envDb) return envDb;
    if (frontendProjectId === (appletFirebaseConfig.projectId || '').trim()) {
      return (appletFirebaseConfig.firestoreDatabaseId || '').trim() || '(default)';
    }
    return '(default)';
  }

  app.get('/api/admin/cloud/status', (req, res) => {
    if (!isValidAdminSession(req)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const sa = loadServiceAccount();
    const frontendProjectId = getFrontendProjectId();
    res.json({
      configured: Boolean(sa),
      projectId: sa?.project_id || frontendProjectId,
      frontendProjectId,
      projectMismatch: Boolean(sa && sa.project_id !== frontendProjectId),
    });
  });

  app.post('/api/admin/cloud/commit', cloudJson, async (req, res) => {
    if (!isValidAdminSession(req)) {
      res.status(401).json({ error: 'Unauthorized. Unlock Admin Panel with password first.' });
      return;
    }
    const sa = loadServiceAccount();
    if (!sa) {
      res.status(503).json({
        configured: false,
        error:
          'FIREBASE_SERVICE_ACCOUNT is not configured yet. Add it in Settings → Secrets to sync updates to all users for free.',
      });
      return;
    }
    const frontendProjectId = getFrontendProjectId();
    if (sa.project_id !== frontendProjectId) {
      res.status(400).json({
        error: `Service Account belongs to "${sa.project_id}", but app uses "${frontendProjectId}". Use matching FIREBASE_SERVICE_ACCOUNT or update VITE_FIREBASE_* Secrets.`,
      });
      return;
    }
    const rawWrites = Array.isArray(req.body?.writes) ? req.body.writes : [];
    if (rawWrites.length === 0) {
      res.json({ ok: true, count: 0 });
      return;
    }
    if (rawWrites.length > 350) {
      res.status(400).json({ error: 'Batch too large (max 350 items).' });
      return;
    }

    const dbId = getFirestoreDatabaseId(frontendProjectId);
    const writes: Array<Record<string, unknown>> = [];
    for (const entry of rawWrites) {
      const col = typeof entry?.collection === 'string' ? entry.collection : '';
      const id = typeof entry?.id === 'string' ? entry.id : '';
      const data = entry?.data;
      if (!isValidCloudTarget(col, id) || !data || typeof data !== 'object' || Array.isArray(data)) {
        res.status(400).json({ error: 'Invalid write target or payload.' });
        return;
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
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        sa.project_id
      )}/databases/${encodeURIComponent(dbId)}/documents:commit`;
      const resp = await fetch(url, {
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
          res.status(429).json({ error: 'Quota exceeded. Free daily quota resets at midnight Pacific.' });
          return;
        }
        res.status(502).json({ error: `Firestore write failed (${resp.status}).` });
        return;
      }
      res.json({ ok: true, count: writes.length });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Cloud sync error.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/youtube-edu-search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q : '';
    const query = rawQ.trim().replace(/\s+/g, ' ').slice(0, 120);
    const liveOnly = req.query.live === '1' || req.query.live === 'true';

    if (!query) {
      res.status(400).json({ error: 'Please enter an education topic to search.', results: [] });
      return;
    }

    if (isUnsafeText(query)) {
      res.json({
        results: [],
        blocked: true,
        message: SAFETY_BLOCK_MESSAGE,
      });
      return;
    }

    if (NON_EDU_QUERY_RE.test(query)) {
      res.json({
        results: [],
        blocked: true,
        message: 'Only Education category videos can be searched here.',
      });
      return;
    }

    try {
      const results = await searchViaYouTubePublic(query, liveOnly);
      res.json({ results, category: 'Education' });
    } catch {
      res.status(502).json({
        error: 'Could not reach YouTube right now. Please try again.',
        results: [],
      });
    }
  });

  app.get('/api/check-video-safety', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.json({ safe: false, message: 'Invalid video URL.' });
      return;
    }
    if (isUnsafeUrl(rawUrl)) {
      res.json({ safe: false, message: SAFETY_BLOCK_MESSAGE });
      return;
    }
    const videoId = extractYouTubeIdSafe(rawUrl);
    if (!videoId) {
      res.json({ safe: true });
      return;
    }
    try {
      const target = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;
      const resp = await fetch(target, { signal: AbortSignal.timeout(4000) });
      if (!resp.ok) {
        res.json({ safe: true });
        return;
      }
      const data = (await resp.json()) as { title?: string; author_name?: string };
      const title = typeof data.title === 'string' ? data.title : '';
      const author = typeof data.author_name === 'string' ? data.author_name : '';
      if (isUnsafeText(`${title} ${author}`)) {
        res.json({ safe: false, message: SAFETY_BLOCK_MESSAGE });
        return;
      }
      res.json({ safe: true, title, author });
    } catch {
      res.json({ safe: true });
    }
  });

  app.get('/api/youtube-oembed', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (isUnsafeUrl(rawUrl)) {
      res.status(403).json({ error: SAFETY_BLOCK_MESSAGE, unsafe: true });
      return;
    }
    const videoId = extractYouTubeIdSafe(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: 'Invalid YouTube URL' });
      return;
    }
    try {
      const target = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;
      const resp = await fetch(target, { signal: AbortSignal.timeout(5000) });
      if (!resp.ok) {
        res.status(404).json({ error: 'Metadata unavailable' });
        return;
      }
      const data = (await resp.json()) as { title?: string; author_name?: string };
      const title = typeof data.title === 'string' ? data.title : '';
      const author = typeof data.author_name === 'string' ? data.author_name : '';
      if (isUnsafeText(`${title} ${author}`)) {
        res.status(403).json({ error: SAFETY_BLOCK_MESSAGE, unsafe: true });
        return;
      }
      res.json({ title, author });
    } catch {
      res.status(502).json({ error: 'Metadata unavailable' });
    }
  });

  // Ensure Web App Manifest and brand icons always serve fresh with proper MIME types in dev & prod
  const ICON_REVALIDATE_RE =
    /^\/(?:manifest\.webmanifest|icon\.svg|favicon\.ico|favicon-\d+x\d+\.png|apple-touch-icon\.png|pwa-(?:maskable-)?\d+x\d+\.png|og-image\.png)$/;
  app.use((req, res, next) => {
    if (req.method === 'GET' && ICON_REVALIDATE_RE.test(req.path)) {
      if (req.path === '/manifest.webmanifest') {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        const manifestPath = isProduction
          ? path.resolve(__dirname, 'dist', 'manifest.webmanifest')
          : path.resolve(__dirname, 'public', 'manifest.webmanifest');
        res.sendFile(manifestPath, (err) => {
          if (err && !res.headersSent) next();
        });
        return;
      }
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    }
    next();
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    const gzipMimeTypes: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.wasm': 'application/wasm',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
    };

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const acceptEncoding = req.headers['accept-encoding'] || '';
      if (!String(acceptEncoding).includes('gzip') || req.path.startsWith('/api/')) {
        next();
        return;
      }
      const reqPath = req.path === '/' ? '/index.html' : req.path;
      const ext = path.extname(reqPath).toLowerCase();
      const mime = gzipMimeTypes[ext];
      if (!mime) {
        next();
        return;
      }
      const filePath = path.resolve(distDir, `.${reqPath}`);
      if (!filePath.startsWith(distDir + path.sep)) {
        next();
        return;
      }
      fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile() || stat.size < 512) {
          next();
          return;
        }
        res.setHeader('Content-Type', mime);
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(filePath)
          .on('error', () => {
            if (!res.headersSent) next();
          })
          .pipe(zlib.createGzip({ level: 6 }))
          .pipe(res);
      });
    });

    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void startServer();
