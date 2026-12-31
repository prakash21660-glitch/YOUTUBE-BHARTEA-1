import type { BharteaItem } from './bharteaStore';

const MEDIA_DB_NAME = 'bhartea_offline_media_v1';
const MEDIA_DB_VERSION = 1;
const MEDIA_STORE = 'media';
const MEDIA_MANIFEST_KEY = 'bhartea_offline_media_urls_v1';

interface CachedMediaRecord {
  url: string;
  blob: Blob;
  mimeType: string;
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;
const memoryUrlMap = new Map<string, string>();
const inFlightMap = new Map<string, Promise<string | null>>();

const cachedUrlSet: Set<string> = (() => {
  try {
    const raw = localStorage.getItem(MEDIA_MANIFEST_KEY);
    if (!raw) return new Set<string>();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set<string>(parsed.filter((u): u is string => typeof u === 'string'));
    }
  } catch {
    // ignore storage errors
  }
  return new Set<string>();
})();

function persistManifest(): void {
  try {
    localStorage.setItem(MEDIA_MANIFEST_KEY, JSON.stringify(Array.from(cachedUrlSet)));
  } catch {
    // ignore quota/storage errors
  }
}

function openMediaDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        db.createObjectStore(MEDIA_STORE, { keyPath: 'url' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Could not open offline media database.'));
    };
  });
  return dbPromise;
}

export function isCacheableOfflineMediaUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Never try to cache streaming video page embeds (YouTube, Vimeo, Dailymotion)
    if (
      host.includes('youtube.com') ||
      host.includes('youtu.be') ||
      host.includes('youtube-nocookie.com') ||
      host.includes('vimeo.com') ||
      host.includes('dailymotion.com') ||
      host.includes('dai.ly')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Synchronous check used by the card grid so cached POST & ANIMATION items
 * open instantaneously without internet on every repeat visit.
 */
export function isMediaUrlCachedOffline(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return memoryUrlMap.has(trimmed) || cachedUrlSet.has(trimmed);
}

export async function getCachedMediaObjectUrl(url: string): Promise<string | null> {
  if (!isCacheableOfflineMediaUrl(url)) return null;
  const trimmed = url.trim();
  const mem = memoryUrlMap.get(trimmed);
  if (mem) return mem;

  try {
    const db = await openMediaDb();
    const record = await new Promise<CachedMediaRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readonly');
      const req = tx.objectStore(MEDIA_STORE).get(trimmed);
      req.onsuccess = () => resolve(req.result as CachedMediaRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!record || !(record.blob instanceof Blob) || record.blob.size === 0) {
      if (cachedUrlSet.delete(trimmed)) persistManifest();
      return null;
    }
    const existing = memoryUrlMap.get(trimmed);
    if (existing) return existing;
    const objectUrl = URL.createObjectURL(record.blob);
    memoryUrlMap.set(trimmed, objectUrl);
    if (!cachedUrlSet.has(trimmed)) {
      cachedUrlSet.add(trimmed);
      persistManifest();
    }
    return objectUrl;
  } catch {
    return null;
  }
}

const MAX_OPEN_MEDIA_BYTES = 80 * 1024 * 1024; // 80 MB safety cap when user actively opens a file

let persistRequested = false;

/**
 * Asks the browser to protect saved POSTs, ANIMATIONs, and thumbnails from automatic eviction.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (persistRequested) return false;
  persistRequested = true;
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/**
 * Downloads remote POST/ANIMATION media once and saves it permanently on device.
 * Subsequent views load directly from IndexedDB with zero internet required.
 */
export async function downloadAndCacheMedia(
  url: string,
  options?: { maxBytes?: number }
): Promise<string | null> {
  if (!isCacheableOfflineMediaUrl(url)) return null;
  const trimmed = url.trim();
  const maxBytes = options?.maxBytes ?? MAX_OPEN_MEDIA_BYTES;

  const mem = memoryUrlMap.get(trimmed);
  if (mem) return mem;

  const existing = await getCachedMediaObjectUrl(trimmed);
  if (existing) return existing;

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  const inflight = inFlightMap.get(trimmed);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    try {
      const response = await fetch(trimmed, {
        mode: 'cors',
        credentials: 'omit',
        cache: 'force-cache',
      });
      if (!response.ok) return null;

      const contentLengthHeader = response.headers.get('content-length');
      if (contentLengthHeader) {
        const declaredSize = Number(contentLengthHeader);
        if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
          return null;
        }
      }

      const blob = await response.blob();
      if (blob.size === 0 || blob.size > maxBytes) return null;
      // Avoid caching HTML error pages instead of actual media
      if (blob.type.startsWith('text/html')) return null;

      try {
        const db = await openMediaDb();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(MEDIA_STORE, 'readwrite');
          tx.objectStore(MEDIA_STORE).put({
            url: trimmed,
            blob,
            mimeType: blob.type || '',
            savedAt: Date.now(),
          } satisfies CachedMediaRecord);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        cachedUrlSet.add(trimmed);
        persistManifest();
      } catch {
        // Ignore IDB quota errors while still returning an in-memory object URL
      }

      const memNow = memoryUrlMap.get(trimmed);
      if (memNow) return memNow;
      const objectUrl = URL.createObjectURL(blob);
      memoryUrlMap.set(trimmed, objectUrl);
      return objectUrl;
    } catch {
      return null;
    } finally {
      inFlightMap.delete(trimmed);
    }
  })();

  inFlightMap.set(trimmed, task);
  return task;
}

function isSaveDataOrSlowNet(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g';
}

/**
 * Automatically pre-saves lightweight remote POST & ANIMATION images, PDFs,
 * dropdown attachments, and thumbnails once in the background when not on Data Saver.
 * External videos are cached strictly on-demand when the user actually opens them
 * so mobile data is never wasted upfront.
 */
export async function prefetchBharteaPostAndAnimMedia(items: BharteaItem[]): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (isSaveDataOrSlowNet()) return;
  if (!Array.isArray(items) || items.length === 0) return;

  const fastUrls: string[] = [];
  const seen = new Set<string>();

  const push = (u: string | null | undefined) => {
    const trimmed = u?.trim();
    if (!trimmed || !isCacheableOfflineMediaUrl(trimmed) || seen.has(trimmed)) return;
    if (cachedUrlSet.has(trimmed) || memoryUrlMap.has(trimmed)) return;
    seen.add(trimmed);
    fastUrls.push(trimmed);
  };

  for (const item of items) {
    if (item.hidden) continue;
    if (item.category !== 'post' && item.category !== 'animation') continue;
    if (item.sourceType === 'url' && (item.kind === 'image' || item.kind === 'pdf')) {
      push(item.url);
    }
    if (item.thumbnailUrl) {
      push(item.thumbnailUrl);
    }
    const dd = item.dropdownContent;
    if (dd && dd.sourceType === 'url' && (dd.kind === 'image' || dd.kind === 'pdf')) {
      push(dd.url);
    }
  }

  // Save lightweight images & PDFs in tiny batches of 2
  const BATCH = 2;
  for (let i = 0; i < fastUrls.length; i += BATCH) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    await Promise.all(fastUrls.slice(i, i + BATCH).map((u) => downloadAndCacheMedia(u)));
  }
}
