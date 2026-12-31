import { createDefaultBharteaItems } from './bharteaDefaults';
import {
  ANIMATION_PACK_CATEGORIES,
  LEGACY_DEFAULT_ANIM_IDS,
  createAnimationPackItems,
} from './animationPack';
import {
  LEGACY_DEFAULT_POST_IDS,
  POST_PACK_CATEGORIES,
  createPostPackItems,
} from './postPack';
import {
  LEGACY_DEFAULT_VIDEO_IDS,
  LEGACY_ENGLISH_VIDEO_CATEGORIES,
  VIDEO_PACK_CATEGORIES,
  createVideoPackItems,
} from './videoPack';

export type BharteaCategory = 'animation' | 'post' | 'video';
export type BharteaMediaKind = 'video' | 'image' | 'pdf' | 'youtube' | 'link' | 'article';
export type BharteaSourceType = 'upload' | 'url';
export type BharteaAnimationPreset =
  | 'focus-loop'
  | 'distraction-shield'
  | 'summit-dawn'
  | 'habit-stairs'
  | 'hourglass-flow'
  | 'tunnel-vision'
  | 'rain-to-sun'
  | 'constellation'
  | 'ember-forge'
  | 'compass-path'
  | 'lotus-calm'
  | 'wave-momentum'
  | 'lightning-break'
  | 'orbit-mastery'
  | 'domino-chain';

export interface BharteaDropdownContent {
  kind: 'pdf' | 'image';
  sourceType: BharteaSourceType;
  url?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  hasBlob?: boolean;
}

export interface BharteaItem {
  id: string;
  category: BharteaCategory;
  subCategory?: string;
  kind: BharteaMediaKind;
  sourceType: BharteaSourceType;
  title: string;
  subtitle?: string;
  body?: string;
  highlights?: string[];
  quote?: string;
  animationPreset?: BharteaAnimationPreset;
  durationSeconds?: number;
  url?: string;
  youtubeId?: string;
  isLive?: boolean;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  thumbnailUrl?: string;
  dropdownContent?: BharteaDropdownContent;
  hidden: boolean;
  publishAt?: number;
  createdAt: number;
  order: number;
  hasBlob?: boolean;
}

export const ALL_SUBCATEGORY_ID = 'All';

export type BharteaSubCategoryMap = Record<BharteaCategory, string[]>;

const CUSTOM_SUBCATEGORIES_KEY = 'bhartea_custom_subcategories_v3';
const DEFAULT_SUBCATS_SEEDED_KEY = 'bhartea_default_subcats_seeded_v3';
const ANIM_50_SUBCATS_SEEDED_KEY = 'bhartea_anim_50_cats_v1';
const ANIM_50_PACK_SEEDED_KEY = 'bhartea_anim_50_pack_v1';
const POST_50_SUBCATS_SEEDED_KEY = 'bhartea_post_50_cats_v1';
const POST_50_PACK_SEEDED_KEY = 'bhartea_post_50_pack_v1';
const VIDEO_50_SUBCATS_SEEDED_KEY = 'bhartea_video_50_cats_v2';
const VIDEO_50_PACK_SEEDED_KEY = 'bhartea_video_50_pack_v2';

export function createInitialSubCategoryMap(): BharteaSubCategoryMap {
  return {
    post: [...POST_PACK_CATEGORIES],
    animation: [...ANIMATION_PACK_CATEGORIES],
    video: [...VIDEO_PACK_CATEGORIES],
  };
}

function normalizeCategoryList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim().replace(/\s+/g, ' ');
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (key === 'all' || seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function loadBharteaSubCategories(): BharteaSubCategoryMap {
  let base: BharteaSubCategoryMap;
  try {
    const raw = localStorage.getItem(CUSTOM_SUBCATEGORIES_KEY);
    if (raw === null) {
      base = createInitialSubCategoryMap();
    } else {
      const parsed = JSON.parse(raw) as Partial<Record<BharteaCategory, unknown>> | null;
      if (!parsed || typeof parsed !== 'object') {
        base = createInitialSubCategoryMap();
      } else {
        base = {
          post: normalizeCategoryList(parsed.post),
          animation: normalizeCategoryList(parsed.animation),
          video: normalizeCategoryList(parsed.video),
        };
      }
    }
  } catch {
    base = createInitialSubCategoryMap();
  }

  // One-time merge of the 5 animation pack categories (keeps video untouched as All-only)
  try {
    if (localStorage.getItem(ANIM_50_SUBCATS_SEEDED_KEY) !== '1') {
      base = {
        ...base,
        animation: normalizeCategoryList([...base.animation, ...ANIMATION_PACK_CATEGORIES]),
      };
      saveBharteaSubCategories(base);
      localStorage.setItem(ANIM_50_SUBCATS_SEEDED_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }

  // One-time merge of the 5 Hindi motivational POST categories
  try {
    if (localStorage.getItem(POST_50_SUBCATS_SEEDED_KEY) !== '1') {
      base = {
        ...base,
        post: normalizeCategoryList([...base.post, ...POST_PACK_CATEGORIES]),
      };
      saveBharteaSubCategories(base);
      localStorage.setItem(POST_50_SUBCATS_SEEDED_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }

  // One-time migration to the 5 Hindi Indian YouTube VIDEO categories
  try {
    if (localStorage.getItem(VIDEO_50_SUBCATS_SEEDED_KEY) !== '1') {
      const legacyCatSet = new Set(LEGACY_ENGLISH_VIDEO_CATEGORIES.map((c) => c.toLowerCase()));
      const keptCustom = base.video.filter((c) => !legacyCatSet.has(c.trim().toLowerCase()));
      base = {
        ...base,
        video: normalizeCategoryList([...VIDEO_PACK_CATEGORIES, ...keptCustom]),
      };
      saveBharteaSubCategories(base);
      localStorage.setItem(VIDEO_50_SUBCATS_SEEDED_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }

  return base;
}

export function saveBharteaSubCategories(map: BharteaSubCategoryMap): void {
  try {
    localStorage.setItem(
      CUSTOM_SUBCATEGORIES_KEY,
      JSON.stringify({
        post: normalizeCategoryList(map.post),
        animation: normalizeCategoryList(map.animation),
        video: normalizeCategoryList(map.video),
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function matchesBharteaSubCategory(item: BharteaItem, activeSubCategory: string): boolean {
  const target = activeSubCategory.trim().toLowerCase();
  if (!target || target === 'all') return true;
  const explicit = item.subCategory?.trim().toLowerCase();
  if (!explicit) return false;
  return explicit === target;
}

const DEFAULT_FEED_SEEDED_KEY = 'bhartea_default_feed_seeded_v1';
const DB_NAME = 'bhartea_tools_media_db_v1';
const DB_VERSION = 1;
const STORE_ITEMS = 'items';
const STORE_FILES = 'files';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Could not open local media database.'));
    };
  });
  return dbPromise;
}

export async function loadBharteaItems(): Promise<BharteaItem[]> {
  try {
    const db = await openDb();
    const list = await new Promise<BharteaItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_ITEMS, 'readonly');
      const req = tx.objectStore(STORE_ITEMS).getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as BharteaItem[]) : [];
        items.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to load items.'));
    });

    const legacyAnimSet = new Set<string>(LEGACY_DEFAULT_ANIM_IDS);
    const legacyPostSet = new Set<string>(LEGACY_DEFAULT_POST_IDS);
    const legacyVideoSet = new Set<string>(LEGACY_DEFAULT_VIDEO_IDS);
    const defaults = createDefaultBharteaItems().filter(
      (d) => !legacyAnimSet.has(d.id) && !legacyPostSet.has(d.id) && !legacyVideoSet.has(d.id)
    );

    let alreadySeeded = false;
    try {
      alreadySeeded = localStorage.getItem(DEFAULT_FEED_SEEDED_KEY) === '1';
    } catch {
      alreadySeeded = false;
    }

    if (!alreadySeeded) {
      const existingIds = new Set(list.map((it) => it.id));
      const missingDefaults = defaults.filter((d) => !existingIds.has(d.id));
      if (missingDefaults.length > 0) {
        await saveBharteaItemsBatch(missingDefaults);
        list.push(...missingDefaults);
        list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
      }
      try {
        localStorage.setItem(DEFAULT_FEED_SEEDED_KEY, '1');
      } catch {
        // ignore storage errors
      }
    } else {
      // Refresh stale local/hashed asset URLs for built-in default cards without overwriting custom admin uploads.
      let subCatsSeeded = false;
      try {
        subCatsSeeded = localStorage.getItem(DEFAULT_SUBCATS_SEEDED_KEY) === '1';
      } catch {
        subCatsSeeded = true;
      }

      const defaultById = new Map(defaults.map((d) => [d.id, d]));
      const toRefresh: BharteaItem[] = [];
      for (let i = 0; i < list.length; i++) {
        const cur = list[i];
        const def = defaultById.get(cur.id);
        if (!def) continue;
        let next = cur;
        let changed = false;
        if (!subCatsSeeded && !cur.subCategory && def.subCategory) {
          next = { ...next, subCategory: def.subCategory };
          changed = true;
        }
        if (!cur.hasBlob && cur.sourceType === 'url') {
          const storedThumb = (cur.thumbnailUrl ?? '').trim();
          const isBundledDefaultThumb =
            !storedThumb ||
            (!/^https?:\/\//i.test(storedThumb) && !storedThumb.startsWith('data:'));
          if (isBundledDefaultThumb && def.thumbnailUrl && storedThumb !== def.thumbnailUrl) {
            next = { ...next, thumbnailUrl: def.thumbnailUrl };
            changed = true;
          }
        }
        if (changed) {
          list[i] = next;
          toRefresh.push(next);
        }
      }
      if (toRefresh.length > 0) {
        await saveBharteaItemsBatch(toRefresh);
      }
      if (!subCatsSeeded) {
        try {
          localStorage.setItem(DEFAULT_SUBCATS_SEEDED_KEY, '1');
        } catch {
          // ignore storage errors
        }
      }
    }

    // One-time migration: replace the 2 legacy animation placeholders with the 50-video offline animation pack
    let workingList = list;
    let animPackSeeded = false;
    try {
      animPackSeeded = localStorage.getItem(ANIM_50_PACK_SEEDED_KEY) === '1';
    } catch {
      animPackSeeded = false;
    }

    if (!animPackSeeded) {
      const legacyToRemove = workingList.filter((it) => legacyAnimSet.has(it.id));
      for (const oldItem of legacyToRemove) {
        await deleteBharteaItem(oldItem.id);
      }
      workingList = workingList.filter((it) => !legacyAnimSet.has(it.id));
      const existingIds = new Set(workingList.map((it) => it.id));
      const packItems = createAnimationPackItems().filter((it) => !existingIds.has(it.id));
      if (packItems.length > 0) {
        await saveBharteaItemsBatch(packItems);
        workingList.push(...packItems);
      }
      workingList.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
      try {
        localStorage.setItem(ANIM_50_PACK_SEEDED_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }

    // One-time migration: replace the 2 legacy post placeholders with the 50-post Hindi motivational pack
    let postPackSeeded = false;
    try {
      postPackSeeded = localStorage.getItem(POST_50_PACK_SEEDED_KEY) === '1';
    } catch {
      postPackSeeded = false;
    }

    if (!postPackSeeded) {
      const legacyPostsToRemove = workingList.filter((it) => legacyPostSet.has(it.id));
      for (const oldItem of legacyPostsToRemove) {
        await deleteBharteaItem(oldItem.id);
      }
      workingList = workingList.filter((it) => !legacyPostSet.has(it.id));
      const existingIds = new Set(workingList.map((it) => it.id));
      const postItems = createPostPackItems().filter((it) => !existingIds.has(it.id));
      if (postItems.length > 0) {
        await saveBharteaItemsBatch(postItems);
        workingList.push(...postItems);
      }
      workingList.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
      try {
        localStorage.setItem(POST_50_PACK_SEEDED_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }

    // One-time migration: replace the 2 legacy video placeholders with the 50 curated YouTube videos
    let videoPackSeeded = false;
    try {
      videoPackSeeded = localStorage.getItem(VIDEO_50_PACK_SEEDED_KEY) === '1';
    } catch {
      videoPackSeeded = false;
    }

    if (!videoPackSeeded) {
      const legacyVideosToRemove = workingList.filter((it) => legacyVideoSet.has(it.id));
      for (const oldItem of legacyVideosToRemove) {
        await deleteBharteaItem(oldItem.id);
      }
      workingList = workingList.filter((it) => !legacyVideoSet.has(it.id));
      const existingIds = new Set(workingList.map((it) => it.id));
      const videoItems = createVideoPackItems().filter((it) => !existingIds.has(it.id));
      if (videoItems.length > 0) {
        await saveBharteaItemsBatch(videoItems);
        workingList.push(...videoItems);
      }
      workingList.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
      try {
        localStorage.setItem(VIDEO_50_PACK_SEEDED_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }

    return workingList;
  } catch {
    try {
      const legacyAnimSet = new Set<string>(LEGACY_DEFAULT_ANIM_IDS);
      const legacyPostSet = new Set<string>(LEGACY_DEFAULT_POST_IDS);
      const legacyVideoSet = new Set<string>(LEGACY_DEFAULT_VIDEO_IDS);
      return [
        ...createAnimationPackItems(),
        ...createPostPackItems(),
        ...createVideoPackItems(),
        ...createDefaultBharteaItems().filter(
          (d) => !legacyAnimSet.has(d.id) && !legacyPostSet.has(d.id) && !legacyVideoSet.has(d.id)
        ),
      ];
    } catch {
      return [];
    }
  }
}

export function getBharteaDropdownBlobKey(itemId: string): string {
  return `${itemId}__dropdown`;
}

export async function saveBharteaItem(
  item: BharteaItem,
  blob?: Blob,
  dropdownBlob?: Blob | null
): Promise<void> {
  const db = await openDb();
  const touchesFiles = Boolean(blob) || dropdownBlob !== undefined;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(touchesFiles ? [STORE_ITEMS, STORE_FILES] : [STORE_ITEMS], 'readwrite');
    tx.objectStore(STORE_ITEMS).put(item);
    if (touchesFiles) {
      const filesStore = tx.objectStore(STORE_FILES);
      if (blob) {
        filesStore.put(blob, item.id);
      }
      if (dropdownBlob instanceof Blob) {
        filesStore.put(dropdownBlob, getBharteaDropdownBlobKey(item.id));
      } else if (dropdownBlob === null) {
        filesStore.delete(getBharteaDropdownBlobKey(item.id));
      }
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save item.'));
  });
}

export async function saveBharteaItemsBatch(items: BharteaItem[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_ITEMS, 'readwrite');
    const store = tx.objectStore(STORE_ITEMS);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to update items.'));
  });
}

export async function deleteBharteaItem(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_ITEMS, STORE_FILES], 'readwrite');
    tx.objectStore(STORE_ITEMS).delete(id);
    const filesStore = tx.objectStore(STORE_FILES);
    filesStore.delete(id);
    filesStore.delete(getBharteaDropdownBlobKey(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete item.'));
  });
}

export async function getBharteaBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const req = tx.objectStore(STORE_FILES).get(id);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read file.'));
    });
  } catch {
    return null;
  }
}

export async function getBharteaDropdownBlob(id: string): Promise<Blob | null> {
  return getBharteaBlob(getBharteaDropdownBlobKey(id));
}

export function sanitizeSafeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export type ParsedVideoLink =
  | {
      type: 'youtube-video';
      videoId: string;
      isLive: boolean;
      canonicalUrl: string;
      thumbUrl: string;
    }
  | {
      type: 'youtube-live-channel';
      channelId: string;
      canonicalUrl: string;
      embedUrl: string;
    }
  | {
      type: 'youtube-playlist';
      playlistId: string;
      canonicalUrl: string;
      embedUrl: string;
    }
  | {
      type: 'direct-video';
      url: string;
      isLive: boolean;
    }
  | {
      type: 'external-embed';
      canonicalUrl: string;
      embedUrl: string;
      provider: string;
      isLive: boolean;
    };

export function extractYouTubeId(input: string): string | null {
  const parsed = parseVideoLink(input);
  return parsed?.type === 'youtube-video' ? parsed.videoId : null;
}

export function parseVideoLink(input: string): ParsedVideoLink | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return {
      type: 'youtube-video',
      videoId: trimmed,
      isLive: false,
      canonicalUrl: `https://www.youtube.com/watch?v=${trimmed}`,
      thumbUrl: getYouTubeThumbUrls(trimmed).primary,
    };
  }

  const embeddedUrlMatch = trimmed.match(
    /https?:\/\/[^\s<>"']+|(?:www\.|m\.|music\.|studio\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\/[^\s<>"']+/i
  );
  const candidate = (embeddedUrlMatch ? embeddedUrlMatch[0] : trimmed).replace(/[),.;]+$/, '');
  const withProto = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;

  let u: URL;
  try {
    u = new URL(withProto);
  } catch {
    return null;
  }

  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;

  const host = u.hostname.replace(/^(www\.|m\.|music\.|studio\.)/i, '').toLowerCase();
  const parts = u.pathname.split('/').filter(Boolean);
  const lowerPath = u.pathname.toLowerCase();

  if (host === 'youtu.be') {
    const id = parts[0] ?? '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
      const isLive = u.searchParams.get('live') === '1' || u.searchParams.has('livestream');
      return {
        type: 'youtube-video',
        videoId: id,
        isLive,
        canonicalUrl: isLive ? `https://www.youtube.com/live/${id}` : `https://www.youtube.com/watch?v=${id}`,
        thumbUrl: getYouTubeThumbUrls(id).primary,
      };
    }
    return null;
  }

  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    // Live channel embed URL: /embed/live_stream?channel=UC...
    const channelParam = u.searchParams.get('channel');
    if (channelParam && /^UC[a-zA-Z0-9_-]{20,}$/.test(channelParam)) {
      return {
        type: 'youtube-live-channel',
        channelId: channelParam,
        canonicalUrl: `https://www.youtube.com/channel/${channelParam}/live`,
        embedUrl: `https://www.youtube-nocookie.com/embed/live_stream?channel=${channelParam}&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`,
      };
    }

    // Channel live URL: /channel/UC.../live
    const chIdx = parts.indexOf('channel');
    if (chIdx !== -1 && parts[chIdx + 1] && /^UC[a-zA-Z0-9_-]{20,}$/.test(parts[chIdx + 1])) {
      const chId = parts[chIdx + 1];
      if (parts[chIdx + 2]?.toLowerCase() === 'live') {
        return {
          type: 'youtube-live-channel',
          channelId: chId,
          canonicalUrl: `https://www.youtube.com/channel/${chId}/live`,
          embedUrl: `https://www.youtube-nocookie.com/embed/live_stream?channel=${chId}&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`,
        };
      }
    }

    // Standard watch?v=...
    const v = u.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) {
      const isLive = u.searchParams.get('live') === '1' || lowerPath.includes('livestreaming');
      return {
        type: 'youtube-video',
        videoId: v,
        isLive,
        canonicalUrl: isLive ? `https://www.youtube.com/live/${v}` : `https://www.youtube.com/watch?v=${v}`,
        thumbUrl: getYouTubeThumbUrls(v).primary,
      };
    }

    // /live/ID, /shorts/ID, /embed/ID, /v/ID, studio.youtube.com/video/ID/livestreaming
    const markerIdx = parts.findIndex((p) => {
      const lp = p.toLowerCase();
      return lp === 'shorts' || lp === 'embed' || lp === 'live' || lp === 'v' || lp === 'video';
    });
    if (markerIdx !== -1 && parts[markerIdx + 1]) {
      const marker = parts[markerIdx].toLowerCase();
      const id = parts[markerIdx + 1];
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
        const isLive = marker === 'live' || lowerPath.includes('livestreaming') || u.searchParams.get('live') === '1';
        return {
          type: 'youtube-video',
          videoId: id,
          isLive,
          canonicalUrl: isLive ? `https://www.youtube.com/live/${id}` : `https://www.youtube.com/watch?v=${id}`,
          thumbUrl: getYouTubeThumbUrls(id).primary,
        };
      }
    }

    // Playlist URL: /playlist?list=PL...
    const listId = u.searchParams.get('list');
    if (listId && /^[a-zA-Z0-9_-]{10,}$/.test(listId)) {
      return {
        type: 'youtube-playlist',
        playlistId: listId,
        canonicalUrl: `https://www.youtube.com/playlist?list=${listId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${listId}&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`,
      };
    }
  }

  // Support YouTube attribution_link?u=...
  if (host === 'youtube.com' && lowerPath === '/attribution_link') {
    const inner = u.searchParams.get('u');
    if (inner) {
      return parseVideoLink(`https://www.youtube.com${inner.startsWith('/') ? inner : `/${inner}`}`);
    }
  }

  // Vimeo: vimeo.com/<id> or player.vimeo.com/video/<id>
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const vimeoMatch = u.pathname.match(/(?:video\/|^\/)(\d{6,12})(?:\/|$)/);
    if (vimeoMatch) {
      const id = vimeoMatch[1];
      return {
        type: 'external-embed',
        canonicalUrl: `https://vimeo.com/${id}`,
        embedUrl: `https://player.vimeo.com/video/${id}?autoplay=1&muted=0`,
        provider: 'Vimeo',
        isLive: false,
      };
    }
  }

  // Dailymotion: dailymotion.com/video/<id> or dai.ly/<id>
  if (host === 'dailymotion.com' || host === 'dai.ly') {
    const dmId =
      host === 'dai.ly'
        ? parts[0]
        : parts[0]?.toLowerCase() === 'video'
          ? parts[1]
          : undefined;
    if (dmId && /^[a-zA-Z0-9]+$/.test(dmId)) {
      return {
        type: 'external-embed',
        canonicalUrl: `https://www.dailymotion.com/video/${dmId}`,
        embedUrl: `https://www.dailymotion.com/embed/video/${dmId}?autoplay=1&mute=0`,
        provider: 'Dailymotion',
        isLive: false,
      };
    }
  }

  // Google Drive video preview: drive.google.com/file/d/<id>/...
  if (host === 'drive.google.com') {
    const driveMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (driveMatch) {
      const id = driveMatch[1];
      return {
        type: 'external-embed',
        canonicalUrl: u.href,
        embedUrl: `https://drive.google.com/file/d/${id}/preview`,
        provider: 'Google Drive',
        isLive: false,
      };
    }
  }

  // Facebook video links
  if (host === 'facebook.com' || host === 'fb.watch') {
    const isFbVideo =
      host === 'fb.watch' ||
      /\/(videos?|watch|reel|share\/v)\//i.test(u.pathname) ||
      u.searchParams.has('v');
    if (isFbVideo) {
      return {
        type: 'external-embed',
        canonicalUrl: u.href,
        embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.href)}&show_text=false&autoplay=1`,
        provider: 'Facebook Video',
        isLive: /live/i.test(u.pathname),
      };
    }
  }

  // Direct video / live stream URLs (.mp4, .webm, .m4v, .mov, .ogv, .ogg, .m3u8, .mpd)
  const cleanPath = u.pathname.toLowerCase();
  if (/\.(mp4|webm|m4v|mov|ogv|ogg|m3u8|mpd)$/i.test(cleanPath)) {
    return {
      type: 'direct-video',
      url: u.href,
      isLive: /\.(m3u8|mpd)$/i.test(cleanPath),
    };
  }

  // Any other pasted http(s) link — play/open as embed link (never restrict pasted links by category)
  if (embeddedUrlMatch || /^https?:\/\//i.test(trimmed)) {
    return {
      type: 'external-embed',
      canonicalUrl: u.href,
      embedUrl: u.href,
      provider: host || 'Video Link',
      isLive: /\blive\b/i.test(u.pathname + u.search),
    };
  }

  return null;
}

export function getYouTubeThumbUrls(videoId: string): { primary: string; fallback: string } {
  return {
    primary: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    fallback: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

export function detectKindFromUrl(url: string, category: BharteaCategory): BharteaMediaKind {
  if (category === 'video') return 'youtube';
  if (extractYouTubeId(url)) return 'youtube';
  const clean = url.split(/[?#]/)[0].toLowerCase();
  if (/\.pdf$/.test(clean)) return 'pdf';
  if (/\.(mp4|webm|mov|m4v|ogv|ogg)$/.test(clean)) return 'video';
  if (/\.(png|jpe?g|gif|webp|avif|svg|bmp)$/.test(clean)) return 'image';
  return category === 'post' ? 'link' : 'link';
}

export function detectKindFromFile(file: File, category: BharteaCategory): BharteaMediaKind {
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (mime.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/.test(name)) return 'video';
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/.test(name)) {
    return 'image';
  }
  return category === 'post' ? 'pdf' : 'video';
}

function fileNameToTitle(fileName: string): string {
  const stripped = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return stripped || 'Untitled';
}

export function defaultTitleForFile(file: File): string {
  return fileNameToTitle(file.name);
}

export async function captureImageThumbnail(file: File, maxWidth = 640): Promise<string | undefined> {
  // Keep animated GIFs as direct data URL when reasonably small so animation shows cleanly
  if (file.type === 'image/gif' && file.size <= 1_800_000) {
    return await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(file);
    });
  }

  return await new Promise<string | undefined>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(1, img.naturalWidth));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(undefined);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(undefined);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(undefined);
    };
    img.src = objectUrl;
  });
}

export async function captureVideoThumbnail(
  source: File | string,
  maxWidth = 640
): Promise<string | undefined> {
  return await new Promise<string | undefined>((resolve) => {
    const isFile = typeof source !== 'string';
    const srcUrl = isFile ? URL.createObjectURL(source) : source;
    const video = document.createElement('video');
    let settled = false;

    const finish = (result?: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.pause();
      video.removeAttribute('src');
      video.load();
      if (isFile) URL.revokeObjectURL(srcUrl);
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(undefined), 5500);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    if (!isFile) video.crossOrigin = 'anonymous';

    video.onloadedmetadata = () => {
      const target = Number.isFinite(video.duration) && video.duration > 0.6
        ? Math.min(0.6, video.duration * 0.15)
        : 0;
      try {
        video.currentTime = target;
      } catch {
        finish(undefined);
      }
    };

    video.onseeked = () => {
      try {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 360;
        const scale = Math.min(1, maxWidth / Math.max(1, vw));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vw * scale));
        canvas.height = Math.max(1, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(undefined);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        finish(canvas.toDataURL('image/jpeg', 0.82));
      } catch {
        finish(undefined);
      }
    };

    video.onerror = () => finish(undefined);
    video.src = srcUrl;
  });
}

export async function capturePdfThumbnail(file: File, maxWidth = 640): Promise<string | undefined> {
  let task: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
  try {
    const [pdfjsLib, workerMod] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const loadingTask = pdfjsLib.getDocument({ data: bytes });
    task = loadingTask;
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(2, maxWidth / Math.max(1, baseViewport.width));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL('image/jpeg', 0.84);
  } catch {
    return undefined;
  } finally {
    if (task) {
      try {
        await task.destroy();
      } catch {
        // ignore cleanup error
      }
    }
  }
}

export function createBharteaId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bh-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function isBharteaItemPublished(
  item: Pick<BharteaItem, 'publishAt'>,
  now: number = Date.now()
): boolean {
  return typeof item.publishAt !== 'number' || !Number.isFinite(item.publishAt) || item.publishAt <= now;
}

export function toLocalDateInputValue(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toLocalTimeInputValue(timestamp: number): string {
  const d = new Date(timestamp);
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${mins}`;
}

export function parseLocalDateAndTime(dateStr: string, timeStr: string): number | undefined {
  const dMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const tMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!dMatch || !tMatch) return undefined;
  const year = Number(dMatch[1]);
  const month = Number(dMatch[2]) - 1;
  const day = Number(dMatch[3]);
  const hours = Number(tMatch[1]);
  const mins = Number(tMatch[2]);
  const d = new Date(year, month, day, hours, mins, 0, 0);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month ||
    d.getDate() !== day
  ) {
    return undefined;
  }
  return d.getTime();
}

export function formatPublishSchedule(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

export function formatPublishCountdown(timestamp: number, now: number = Date.now()): string {
  const diffMs = timestamp - now;
  if (diffMs <= 0) return 'Now';
  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 1) return 'in <1m';
  if (totalMinutes < 60) return `in ${totalMinutes}m`;
  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    return remMinutes > 0 ? `in ${totalHours}h ${remMinutes}m` : `in ${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `in ${days}d ${remHours}h` : `in ${days}d`;
}

