import { getYouTubeThumbUrls, type BharteaItem } from './bharteaStore';

const THUMB_DB_NAME = 'bhartea_thumbnail_cache_v1';
const THUMB_DB_VERSION = 1;
const THUMB_STORE = 'thumbnails';

interface CachedThumbRecord {
  url: string;
  blob: Blob;
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;
const memoryUrlMap = new Map<string, string>();
const inFlightMap = new Map<string, Promise<string | null>>();

function openThumbDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(THUMB_DB_NAME, THUMB_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(THUMB_STORE)) {
        db.createObjectStore(THUMB_STORE, { keyPath: 'url' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Could not open thumbnail cache database.'));
    };
  });
  return dbPromise;
}

export function isCacheableExternalThumbUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    if (typeof window !== 'undefined') {
      const parsed = new URL(trimmed);
      if (parsed.origin === window.location.origin) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function getMemoryCachedThumbnail(url: string): string | null {
  return memoryUrlMap.get(url) ?? null;
}

export async function getCachedThumbnailUrl(url: string): Promise<string | null> {
  if (!isCacheableExternalThumbUrl(url)) return null;
  const mem = memoryUrlMap.get(url);
  if (mem) return mem;

  try {
    const db = await openThumbDb();
    const record = await new Promise<CachedThumbRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(THUMB_STORE, 'readonly');
      const req = tx.objectStore(THUMB_STORE).get(url);
      req.onsuccess = () => resolve(req.result as CachedThumbRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!record || !(record.blob instanceof Blob) || record.blob.size === 0) {
      return null;
    }
    const existing = memoryUrlMap.get(url);
    if (existing) return existing;
    const objectUrl = URL.createObjectURL(record.blob);
    memoryUrlMap.set(url, objectUrl);
    return objectUrl;
  } catch {
    return null;
  }
}

async function isRealImageBlob(url: string, blob: Blob): Promise<boolean> {
  if (blob.size === 0) return false;
  if (!blob.type.startsWith('image/') && blob.type !== '') return false;
  if (/img\.youtube\.com|i\.ytimg\.com/i.test(url)) {
    // Missing YouTube thumbnails return a ~1.1KB 120x90 grey placeholder
    if (blob.size < 1400) return false;
    if (/maxresdefault\.jpg/i.test(url)) {
      if (blob.size < 2500) return false;
      if (typeof createImageBitmap === 'function') {
        try {
          const bitmap = await createImageBitmap(blob);
          const valid = bitmap.width > 120;
          bitmap.close();
          return valid;
        } catch {
          return true;
        }
      }
    }
  }
  return true;
}

export async function downloadAndCacheThumbnail(url: string): Promise<string | null> {
  if (!isCacheableExternalThumbUrl(url)) return null;

  const existing = memoryUrlMap.get(url);
  if (existing) return existing;

  const cached = await getCachedThumbnailUrl(url);
  if (cached) return cached;

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  const inflight = inFlightMap.get(url);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    try {
      const response = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        cache: 'force-cache',
      });
      if (!response.ok) return null;
      const blob = await response.blob();
      const valid = await isRealImageBlob(url, blob);
      if (!valid) return null;

      try {
        const db = await openThumbDb();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(THUMB_STORE, 'readwrite');
          tx.objectStore(THUMB_STORE).put({
            url,
            blob,
            savedAt: Date.now(),
          } satisfies CachedThumbRecord);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } catch {
        // Ignore IDB quota/availability errors; still keep in-memory copy
      }

      const memNow = memoryUrlMap.get(url);
      if (memNow) return memNow;
      const objectUrl = URL.createObjectURL(blob);
      memoryUrlMap.set(url, objectUrl);
      return objectUrl;
    } catch {
      return null;
    } finally {
      inFlightMap.delete(url);
    }
  })();

  inFlightMap.set(url, task);
  return task;
}

/**
 * Background downloader strictly for BHARTEA post, animation, and video THUMBNAILS.
 * Never downloads videos, iframes, PDFs, or full linked media.
 */
export async function prefetchBharteaThumbnails(items: BharteaItem[]): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (!Array.isArray(items) || items.length === 0) return;

  const candidates: Array<{ primary: string; fallback?: string }> = [];
  const seen = new Set<string>();

  for (const item of items) {
    if (item.hidden) continue;
    const ytThumbs = item.youtubeId ? getYouTubeThumbUrls(item.youtubeId) : null;
    const primary =
      item.thumbnailUrl ||
      ytThumbs?.primary ||
      (item.kind === 'image' && item.url ? item.url : '');
    if (!primary || !isCacheableExternalThumbUrl(primary) || seen.has(primary)) continue;
    seen.add(primary);
    candidates.push({
      primary,
      fallback: ytThumbs && primary === ytThumbs.primary ? ytThumbs.fallback : undefined,
    });
  }

  // Download gently in small batches of 3 so UI stays instant
  const BATCH = 3;
  for (let i = 0; i < candidates.length; i += BATCH) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    const slice = candidates.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async ({ primary, fallback }) => {
        const res = await downloadAndCacheThumbnail(primary);
        if (!res && fallback && isCacheableExternalThumbUrl(fallback)) {
          await downloadAndCacheThumbnail(fallback);
        }
      })
    );
  }
}
