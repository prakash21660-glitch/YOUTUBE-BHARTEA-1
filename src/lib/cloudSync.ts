import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  FIREBASE_PROJECT_ID,
  handleFirestoreError,
  isQuotaExceededError,
  logFirestoreError,
  OperationType,
} from './firebase';
import { getAdminSessionToken, isAuthorizedGoogleAdminUser } from './adminAuth';
import type {
  BharteaAnimationPreset,
  BharteaCategory,
  BharteaDropdownContent,
  BharteaItem,
  BharteaMediaKind,
  BharteaSourceType,
  BharteaSubCategoryMap,
} from '../utils/bharteaStore';
import {
  getPopupCategory,
  type BrandPopupMessage,
  type PopupAccentTone,
  type PopupDeliverySettings,
  type PopupFrequency,
  type PopupPriorityMode,
} from '../utils/brandPopupStore';

const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
const DATE_PATTERN = /^$|^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^$|^\d{2}:\d{2}$/;
const STRICT_TIME_PATTERN = /^\d{2}:\d{2}$/;

const VALID_CATEGORIES = new Set<BharteaCategory>(['animation', 'post', 'video']);
const VALID_KINDS = new Set<BharteaMediaKind>(['video', 'image', 'pdf', 'youtube', 'link', 'article']);
const VALID_SOURCES = new Set<BharteaSourceType>(['upload', 'url']);
const VALID_ANIM_PRESETS = new Set<BharteaAnimationPreset>([
  'focus-loop',
  'distraction-shield',
  'summit-dawn',
  'habit-stairs',
  'hourglass-flow',
  'tunnel-vision',
  'rain-to-sun',
  'constellation',
  'ember-forge',
  'compass-path',
  'lotus-calm',
  'wave-momentum',
  'lightning-break',
  'orbit-mastery',
  'domino-chain',
]);
const VALID_ACCENTS = new Set<PopupAccentTone>(['auto', 'amber', 'emerald', 'sky', 'rose', 'neutral']);
const VALID_FREQUENCIES = new Set<PopupFrequency>(['always', 'once-per-day', 'once-ever']);
const VALID_PRIORITY_MODES = new Set<PopupPriorityMode>([
  'rotate-all',
  'sponsor-first',
  'simple-first',
  'only-sponsor',
  'only-simple',
]);

export const CONTENT_ITEMS_COLLECTION = 'contentItems';
export const POPUPS_COLLECTION = 'popups';
export const CONFIG_COLLECTION = 'config';

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_PATTERN.test(id);
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  return Math.floor(clampNumber(val, min, max, fallback));
}

function isRemoteOrShortPath(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2000) return false;
  if (/^(data|blob):/i.test(trimmed)) return false;
  return true;
}

export interface ContentCloudPayload {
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
  dropdownContent?: Omit<BharteaDropdownContent, 'hasBlob'>;
  hidden: boolean;
  deleted: boolean;
  publishAt?: number;
  createdAt: number;
  order: number;
  updatedBy: string;
}

export function sanitizeContentItemForCloud(
  item: BharteaItem,
  uid: string,
  deleted = false
): { payload: ContentCloudPayload; skippedLocalMedia: boolean } | null {
  if (!isValidFirestoreId(item.id) || !uid) return null;

  let skippedLocalMedia = Boolean(item.hasBlob);
  const title = clampString(item.title?.trim() || (deleted ? 'Deleted item' : 'Untitled'), 200);

  const payload: ContentCloudPayload = {
    id: item.id,
    category: VALID_CATEGORIES.has(item.category) ? item.category : 'post',
    kind: VALID_KINDS.has(item.kind) ? item.kind : 'link',
    sourceType: VALID_SOURCES.has(item.sourceType) ? item.sourceType : 'url',
    title,
    hidden: Boolean(item.hidden),
    deleted: Boolean(deleted),
    createdAt: clampNumber(item.createdAt, 0, 9_999_999_999_999, Date.now()),
    order: clampNumber(item.order, -100_000, 100_000, 0),
    updatedBy: uid.slice(0, 128),
  };

  if (item.subCategory?.trim()) {
    payload.subCategory = clampString(item.subCategory.trim(), 80);
  }
  if (item.subtitle?.trim()) {
    payload.subtitle = clampString(item.subtitle.trim(), 300);
  }
  if (item.body?.trim()) {
    payload.body = clampString(item.body, 20_000);
  }
  if (Array.isArray(item.highlights) && item.highlights.length > 0) {
    const cleanHighlights = item.highlights
      .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
      .slice(0, 20)
      .map((h) => clampString(h.trim(), 400));
    if (cleanHighlights.length > 0) {
      payload.highlights = cleanHighlights;
    }
  }
  if (item.quote?.trim()) {
    payload.quote = clampString(item.quote.trim(), 1000);
  }
  if (item.animationPreset && VALID_ANIM_PRESETS.has(item.animationPreset)) {
    payload.animationPreset = item.animationPreset;
  }
  if (typeof item.durationSeconds === 'number' && Number.isFinite(item.durationSeconds)) {
    payload.durationSeconds = clampNumber(item.durationSeconds, 0, 86_400, 0);
  }
  if (item.url) {
    if (isRemoteOrShortPath(item.url)) {
      payload.url = clampString(item.url.trim(), 2000);
    } else if (/^(data|blob):/i.test(item.url.trim())) {
      skippedLocalMedia = true;
    }
  }
  if (item.youtubeId?.trim()) {
    payload.youtubeId = clampString(item.youtubeId.trim(), 32);
  }
  if (typeof item.isLive === 'boolean') {
    payload.isLive = item.isLive;
  }
  if (item.fileName?.trim()) {
    payload.fileName = clampString(item.fileName.trim(), 200);
  }
  if (item.mimeType?.trim()) {
    payload.mimeType = clampString(item.mimeType.trim(), 120);
  }
  if (typeof item.fileSize === 'number' && Number.isFinite(item.fileSize) && item.fileSize >= 0) {
    payload.fileSize = clampNumber(item.fileSize, 0, 500_000_000, 0);
  }
  if (item.thumbnailUrl) {
    if (isRemoteOrShortPath(item.thumbnailUrl)) {
      payload.thumbnailUrl = clampString(item.thumbnailUrl.trim(), 2000);
    } else if (/^(data|blob):/i.test(item.thumbnailUrl.trim())) {
      skippedLocalMedia = true;
    }
  }
  if (item.dropdownContent) {
    const dc: Omit<BharteaDropdownContent, 'hasBlob'> = {
      kind: item.dropdownContent.kind === 'image' ? 'image' : 'pdf',
      sourceType: item.dropdownContent.sourceType === 'upload' ? 'upload' : 'url',
    };
    if (item.dropdownContent.url) {
      if (isRemoteOrShortPath(item.dropdownContent.url)) {
        dc.url = clampString(item.dropdownContent.url.trim(), 2000);
      } else {
        skippedLocalMedia = true;
      }
    }
    if (item.dropdownContent.hasBlob) skippedLocalMedia = true;
    if (item.dropdownContent.fileName?.trim()) {
      dc.fileName = clampString(item.dropdownContent.fileName.trim(), 200);
    }
    if (item.dropdownContent.mimeType?.trim()) {
      dc.mimeType = clampString(item.dropdownContent.mimeType.trim(), 120);
    }
    if (
      typeof item.dropdownContent.fileSize === 'number' &&
      Number.isFinite(item.dropdownContent.fileSize)
    ) {
      dc.fileSize = clampNumber(item.dropdownContent.fileSize, 0, 500_000_000, 0);
    }
    payload.dropdownContent = dc;
  }
  if (typeof item.publishAt === 'number' && Number.isFinite(item.publishAt) && item.publishAt >= 0) {
    payload.publishAt = clampNumber(item.publishAt, 0, 9_999_999_999_999, 0);
  }

  return { payload, skippedLocalMedia };
}

function hydrateContentItemFromCloud(raw: Record<string, unknown>, docId: string): BharteaItem | null {
  const id = typeof raw.id === 'string' && raw.id ? raw.id : docId;
  const category = raw.category as BharteaCategory;
  const kind = raw.kind as BharteaMediaKind;
  const sourceType = raw.sourceType as BharteaSourceType;
  if (!VALID_CATEGORIES.has(category) || !VALID_KINDS.has(kind) || !VALID_SOURCES.has(sourceType)) {
    return null;
  }
  if (typeof raw.title !== 'string') return null;

  const item: BharteaItem = {
    id,
    category,
    kind,
    sourceType,
    title: raw.title,
    hidden: Boolean(raw.hidden),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    order: typeof raw.order === 'number' ? raw.order : 0,
    hasBlob: false,
  };
  if (typeof raw.subCategory === 'string') item.subCategory = raw.subCategory;
  if (typeof raw.subtitle === 'string') item.subtitle = raw.subtitle;
  if (typeof raw.body === 'string') item.body = raw.body;
  if (Array.isArray(raw.highlights)) {
    item.highlights = raw.highlights.filter((h): h is string => typeof h === 'string');
  }
  if (typeof raw.quote === 'string') item.quote = raw.quote;
  if (
    typeof raw.animationPreset === 'string' &&
    VALID_ANIM_PRESETS.has(raw.animationPreset as BharteaAnimationPreset)
  ) {
    item.animationPreset = raw.animationPreset as BharteaAnimationPreset;
  }
  if (typeof raw.durationSeconds === 'number') item.durationSeconds = raw.durationSeconds;
  if (typeof raw.url === 'string') item.url = raw.url;
  if (typeof raw.youtubeId === 'string') item.youtubeId = raw.youtubeId;
  if (typeof raw.isLive === 'boolean') item.isLive = raw.isLive;
  if (typeof raw.fileName === 'string') item.fileName = raw.fileName;
  if (typeof raw.mimeType === 'string') item.mimeType = raw.mimeType;
  if (typeof raw.fileSize === 'number') item.fileSize = raw.fileSize;
  if (typeof raw.thumbnailUrl === 'string') item.thumbnailUrl = raw.thumbnailUrl;
  if (raw.dropdownContent && typeof raw.dropdownContent === 'object') {
    const dc = raw.dropdownContent as Record<string, unknown>;
    item.dropdownContent = {
      kind: dc.kind === 'image' ? 'image' : 'pdf',
      sourceType: dc.sourceType === 'upload' ? 'upload' : 'url',
      ...(typeof dc.url === 'string' ? { url: dc.url } : {}),
      ...(typeof dc.fileName === 'string' ? { fileName: dc.fileName } : {}),
      ...(typeof dc.mimeType === 'string' ? { mimeType: dc.mimeType } : {}),
      ...(typeof dc.fileSize === 'number' ? { fileSize: dc.fileSize } : {}),
      hasBlob: false,
    };
  }
  if (typeof raw.publishAt === 'number') item.publishAt = raw.publishAt;

  return item;
}

export function sanitizePopupForCloud(
  msg: BrandPopupMessage,
  uid: string,
  deleted = false
): Record<string, unknown> | null {
  if (!isValidFirestoreId(msg.id) || !uid) return null;
  const category = getPopupCategory(msg);
  const daysOfWeek = Array.isArray(msg.daysOfWeek)
    ? Array.from(
        new Set(
          msg.daysOfWeek.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      )
        .sort((a, b) => a - b)
        .slice(0, 7)
    : [];

  const startDate = typeof msg.startDate === 'string' && DATE_PATTERN.test(msg.startDate) ? msg.startDate : '';
  const endDate = typeof msg.endDate === 'string' && DATE_PATTERN.test(msg.endDate) ? msg.endDate : '';
  const startTime = typeof msg.startTime === 'string' && TIME_PATTERN.test(msg.startTime) ? msg.startTime : '';
  const endTime = typeof msg.endTime === 'string' && TIME_PATTERN.test(msg.endTime) ? msg.endTime : '';

  const payload: Record<string, unknown> = {
    id: msg.id,
    category,
    label: clampString(msg.label ?? '', 120),
    enabled: Boolean(msg.enabled),
    autoSend: Boolean(msg.autoSend),
    text: clampString(msg.text ?? '', 3000),
    isSponsored: category === 'sponsor',
    hasImage: Boolean(msg.hasImage),
    startDate,
    endDate,
    startTime,
    endTime,
    daysOfWeek,
    order: clampInt(msg.order, -1000, 1000, 0),
    deleted: Boolean(deleted),
    updatedBy: uid.slice(0, 128),
  };

  if (msg.imageFileName?.trim()) payload.imageFileName = clampString(msg.imageFileName.trim(), 200);
  if (msg.headerTitle?.trim()) payload.headerTitle = clampString(msg.headerTitle.trim(), 120);
  if (msg.sponsorName?.trim()) payload.sponsorName = clampString(msg.sponsorName.trim(), 120);
  if (msg.sponsorBadge?.trim()) payload.sponsorBadge = clampString(msg.sponsorBadge.trim(), 60);
  if (msg.highlightText?.trim()) payload.highlightText = clampString(msg.highlightText.trim(), 300);
  if (msg.couponCode?.trim()) payload.couponCode = clampString(msg.couponCode.trim(), 60);
  if (msg.buttonText?.trim()) payload.buttonText = clampString(msg.buttonText.trim(), 60);
  if (typeof msg.hideFooterButton === 'boolean') payload.hideFooterButton = msg.hideFooterButton;
  if (msg.footerNote?.trim()) payload.footerNote = clampString(msg.footerNote.trim(), 300);
  if (msg.accentTone && VALID_ACCENTS.has(msg.accentTone)) payload.accentTone = msg.accentTone;
  if (msg.openDelaySeconds === null) {
    payload.openDelaySeconds = null;
  } else if (typeof msg.openDelaySeconds === 'number' && Number.isFinite(msg.openDelaySeconds)) {
    payload.openDelaySeconds = clampInt(msg.openDelaySeconds, 0, 60, 0);
  }
  if (typeof msg.autoCloseSeconds === 'number' && Number.isFinite(msg.autoCloseSeconds)) {
    payload.autoCloseSeconds = clampInt(msg.autoCloseSeconds, 0, 120, 0);
  }
  if (msg.frequency && VALID_FREQUENCIES.has(msg.frequency)) payload.frequency = msg.frequency;

  return payload;
}

function hydratePopupFromCloud(raw: Record<string, unknown>, docId: string): BrandPopupMessage | null {
  const id = typeof raw.id === 'string' && raw.id ? raw.id : docId;
  const category = raw.category === 'sponsor' ? 'sponsor' : 'simple';
  return {
    id,
    category,
    label: typeof raw.label === 'string' ? raw.label : '',
    enabled: raw.enabled !== false,
    autoSend: raw.autoSend !== false,
    text: typeof raw.text === 'string' ? raw.text : '',
    hasImage: Boolean(raw.hasImage),
    imageFileName: typeof raw.imageFileName === 'string' ? raw.imageFileName : undefined,
    isSponsored: category === 'sponsor',
    headerTitle: typeof raw.headerTitle === 'string' ? raw.headerTitle : undefined,
    sponsorName: typeof raw.sponsorName === 'string' ? raw.sponsorName : undefined,
    sponsorBadge: typeof raw.sponsorBadge === 'string' ? raw.sponsorBadge : undefined,
    highlightText: typeof raw.highlightText === 'string' ? raw.highlightText : undefined,
    couponCode: typeof raw.couponCode === 'string' ? raw.couponCode : undefined,
    buttonText: typeof raw.buttonText === 'string' ? raw.buttonText : undefined,
    hideFooterButton: Boolean(raw.hideFooterButton),
    footerNote: typeof raw.footerNote === 'string' ? raw.footerNote : undefined,
    accentTone: VALID_ACCENTS.has(raw.accentTone as PopupAccentTone)
      ? (raw.accentTone as PopupAccentTone)
      : 'auto',
    openDelaySeconds:
      typeof raw.openDelaySeconds === 'number' && Number.isFinite(raw.openDelaySeconds)
        ? Math.min(60, Math.max(0, Math.floor(raw.openDelaySeconds)))
        : null,
    autoCloseSeconds:
      typeof raw.autoCloseSeconds === 'number' && Number.isFinite(raw.autoCloseSeconds)
        ? Math.min(120, Math.max(0, Math.floor(raw.autoCloseSeconds)))
        : 0,
    frequency: VALID_FREQUENCIES.has(raw.frequency as PopupFrequency)
      ? (raw.frequency as PopupFrequency)
      : 'always',
    startDate: typeof raw.startDate === 'string' ? raw.startDate : '',
    endDate: typeof raw.endDate === 'string' ? raw.endDate : '',
    startTime: typeof raw.startTime === 'string' ? raw.startTime : '',
    endTime: typeof raw.endTime === 'string' ? raw.endTime : '',
    daysOfWeek: Array.isArray(raw.daysOfWeek)
      ? raw.daysOfWeek.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
      : [],
    order: typeof raw.order === 'number' ? raw.order : 0,
  };
}

function normalizeCatList(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const trimmed = raw.trim().replace(/\s+/g, ' ');
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (key === 'all' || seen.has(key)) continue;
    seen.add(key);
    out.push(clampString(trimmed, 80));
    if (out.length >= 60) break;
  }
  return out;
}

// ---------- Real-Time Subscriptions (Public Reads) ----------

export interface CloudContentSnapshot {
  upserts: BharteaItem[];
  deletedIds: Set<string>;
}

export function subscribeCloudContentItems(
  onData: (snap: CloudContentSnapshot) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = CONTENT_ITEMS_COLLECTION;
  const q = query(
    collection(db, path),
    where('deleted', 'in', [false, true]),
    limit(400)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const upserts: BharteaItem[] = [];
      const deletedIds = new Set<string>();
      for (const d of snapshot.docs) {
        const data = d.data() as Record<string, unknown>;
        if (data.deleted === true) {
          deletedIds.add(d.id);
          continue;
        }
        const hydrated = hydrateContentItemFromCloud(data, d.id);
        if (hydrated) upserts.push(hydrated);
      }
      onData({ upserts, deletedIds });
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export interface CloudPopupsSnapshot {
  hasRemotePopups: boolean;
  upserts: BrandPopupMessage[];
  deletedIds: Set<string>;
}

export function subscribeCloudPopups(
  onData: (snap: CloudPopupsSnapshot) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = POPUPS_COLLECTION;
  const q = query(
    collection(db, path),
    where('deleted', 'in', [false, true]),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const upserts: BrandPopupMessage[] = [];
      const deletedIds = new Set<string>();
      for (const d of snapshot.docs) {
        const data = d.data() as Record<string, unknown>;
        if (data.deleted === true) {
          deletedIds.add(d.id);
          continue;
        }
        const hydrated = hydratePopupFromCloud(data, d.id);
        if (hydrated) upserts.push(hydrated);
      }
      upserts.sort((a, b) => a.order - b.order);
      onData({
        hasRemotePopups: snapshot.size > 0,
        upserts,
        deletedIds,
      });
    },
    (error) => {
      logFirestoreError(error, OperationType.LIST, path);
      onError?.(error);
    }
  );
}

export interface CloudConfigHandlers {
  onSubCategories?: (map: BharteaSubCategoryMap) => void;
  onAppearance?: (topBarIntensity: number) => void;
  onPopupDelivery?: (settings: PopupDeliverySettings) => void;
  onError?: (err: unknown) => void;
}

export function subscribeCloudConfig(handlers: CloudConfigHandlers): () => void {
  const unsubSubs = onSnapshot(
    doc(db, CONFIG_COLLECTION, 'subCategories'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      if (!Array.isArray(data.post) || !Array.isArray(data.animation) || !Array.isArray(data.video)) {
        return;
      }
      handlers.onSubCategories?.({
        post: normalizeCatList(data.post.filter((x): x is string => typeof x === 'string')),
        animation: normalizeCatList(data.animation.filter((x): x is string => typeof x === 'string')),
        video: normalizeCatList(data.video.filter((x): x is string => typeof x === 'string')),
      });
    },
    (error) => {
      logFirestoreError(error, OperationType.GET, `${CONFIG_COLLECTION}/subCategories`);
      handlers.onError?.(error);
    }
  );

  const unsubAppearance = onSnapshot(
    doc(db, CONFIG_COLLECTION, 'appearance'),
    (snap) => {
      if (!snap.exists()) return;
      const val = snap.data()?.topBarIntensity;
      if (typeof val === 'number' && Number.isFinite(val)) {
        handlers.onAppearance?.(Math.min(100, Math.max(0, Math.round(val))));
      }
    },
    (error) => {
      logFirestoreError(error, OperationType.GET, `${CONFIG_COLLECTION}/appearance`);
      handlers.onError?.(error);
    }
  );

  const unsubDelivery = onSnapshot(
    doc(db, CONFIG_COLLECTION, 'popupDelivery'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Record<string, unknown>;
      const priorityMode = VALID_PRIORITY_MODES.has(d.priorityMode as PopupPriorityMode)
        ? (d.priorityMode as PopupPriorityMode)
        : 'rotate-all';
      handlers.onPopupDelivery?.({
        autoSendEnabled: Boolean(d.autoSendEnabled),
        openDelaySeconds: clampInt(d.openDelaySeconds, 0, 60, 0),
        maxDailyAutoShows: clampInt(d.maxDailyAutoShows, 0, 99, 0),
        cooldownMinutes: clampInt(d.cooldownMinutes, 0, 1440, 0),
        quietHoursEnabled: Boolean(d.quietHoursEnabled),
        allowedStartTime:
          typeof d.allowedStartTime === 'string' && STRICT_TIME_PATTERN.test(d.allowedStartTime)
            ? d.allowedStartTime
            : '06:00',
        allowedEndTime:
          typeof d.allowedEndTime === 'string' && STRICT_TIME_PATTERN.test(d.allowedEndTime)
            ? d.allowedEndTime
            : '22:00',
        allowedDays: Array.isArray(d.allowedDays)
          ? d.allowedDays.filter((x): x is number => Number.isInteger(x) && x >= 0 && x <= 6)
          : [],
        priorityMode,
      });
    },
    (error) => {
      logFirestoreError(error, OperationType.GET, `${CONFIG_COLLECTION}/popupDelivery`);
      handlers.onError?.(error);
    }
  );

  return () => {
    unsubSubs();
    unsubAppearance();
    unsubDelivery();
  };
}

// ---------- Password-Protected Server Cloud Writes (Free Spark Plan) ----------

export interface CloudWriteEntry {
  collection: typeof CONTENT_ITEMS_COLLECTION | typeof POPUPS_COLLECTION | typeof CONFIG_COLLECTION;
  id: string;
  data: Record<string, unknown>;
}

export interface CloudSyncStatus {
  configured: boolean;
  projectId: string;
  frontendProjectId?: string;
  projectMismatch?: boolean;
}

export class CloudSyncError extends Error {
  status: number;
  configured?: boolean;

  constructor(message: string, status: number, configured?: boolean) {
    super(message);
    this.name = 'CloudSyncError';
    this.status = status;
    this.configured = configured;
  }
}

export async function fetchCloudSyncStatus(): Promise<CloudSyncStatus | null> {
  const token = getAdminSessionToken();
  if (!token) return null;
  try {
    const resp = await fetch('/api/admin/cloud/status', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as Partial<CloudSyncStatus>;
    return {
      configured: Boolean(data.configured),
      projectId: typeof data.projectId === 'string' ? data.projectId : FIREBASE_PROJECT_ID,
      frontendProjectId:
        typeof data.frontendProjectId === 'string' ? data.frontendProjectId : FIREBASE_PROJECT_ID,
      projectMismatch: Boolean(data.projectMismatch),
    };
  } catch {
    return null;
  }
}

async function commitCloudWrites(writes: CloudWriteEntry[]): Promise<void> {
  if (writes.length === 0) return;
  const CHUNK_SIZE = 350;

  const currentUser = auth.currentUser;
  if (isAuthorizedGoogleAdminUser(currentUser)) {
    for (let i = 0; i < writes.length; i += CHUNK_SIZE) {
      const chunk = writes.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const entry of chunk) {
        if (!isValidFirestoreId(entry.id)) continue;
        const docRef = doc(db, entry.collection, entry.id);
        batch.set(docRef, {
          ...entry.data,
          updatedBy: currentUser.uid,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        if (isQuotaExceededError(err)) {
          throw new CloudSyncError(
            'Daily Firebase free quota exceeded. It resets at midnight Pacific time.',
            429
          );
        }
        const firstPath = chunk[0] ? `${chunk[0].collection}/${chunk[0].id}` : null;
        handleFirestoreError(err, OperationType.WRITE, firstPath);
      }
    }
    return;
  }

  const token = getAdminSessionToken();
  if (!token) {
    throw new CloudSyncError('Cloud sync session unavailable. Changes are saved locally.', 401);
  }
  for (let i = 0; i < writes.length; i += CHUNK_SIZE) {
    const chunk = writes.slice(i, i + CHUNK_SIZE);
    const resp = await fetch('/api/admin/cloud/commit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ writes: chunk }),
    });
    if (!resp.ok) {
      const errBody = (await resp.json().catch(() => ({}))) as {
        error?: string;
        configured?: boolean;
      };
      throw new CloudSyncError(
        errBody.error || `Could not sync update (${resp.status}).`,
        resp.status,
        errBody.configured
      );
    }
  }
}

export async function pushContentItemToCloud(
  item: BharteaItem,
  uid: string
): Promise<{ skippedLocalMedia: boolean }> {
  const sanitized = sanitizeContentItemForCloud(item, uid, false);
  if (!sanitized) return { skippedLocalMedia: false };
  await commitCloudWrites([
    {
      collection: CONTENT_ITEMS_COLLECTION,
      id: item.id,
      data: sanitized.payload as unknown as Record<string, unknown>,
    },
  ]);
  return { skippedLocalMedia: sanitized.skippedLocalMedia };
}

export async function pushContentItemsBatchToCloud(
  items: BharteaItem[],
  uid: string,
  deleted = false
): Promise<void> {
  if (items.length === 0 || !uid) return;
  const writes: CloudWriteEntry[] = [];
  for (const item of items) {
    const sanitized = sanitizeContentItemForCloud(item, uid, deleted);
    if (!sanitized) continue;
    writes.push({
      collection: CONTENT_ITEMS_COLLECTION,
      id: item.id,
      data: sanitized.payload as unknown as Record<string, unknown>,
    });
  }
  await commitCloudWrites(writes);
}

export async function pushContentItemTombstoneToCloud(
  item: BharteaItem,
  uid: string
): Promise<void> {
  const sanitized = sanitizeContentItemForCloud({ ...item, hidden: true }, uid, true);
  if (!sanitized) return;
  await commitCloudWrites([
    {
      collection: CONTENT_ITEMS_COLLECTION,
      id: item.id,
      data: sanitized.payload as unknown as Record<string, unknown>,
    },
  ]);
}

function buildSubCategoriesPayload(map: BharteaSubCategoryMap, uid: string): Record<string, unknown> {
  return {
    post: normalizeCatList(map.post),
    animation: normalizeCatList(map.animation),
    video: normalizeCatList(map.video),
    updatedBy: uid.slice(0, 128),
  };
}

function buildAppearancePayload(topBarIntensity: number, uid: string): Record<string, unknown> {
  return {
    topBarIntensity: clampInt(topBarIntensity, 0, 100, 45),
    updatedBy: uid.slice(0, 128),
  };
}

function buildPopupDeliveryPayload(
  settings: PopupDeliverySettings,
  uid: string
): Record<string, unknown> {
  return {
    autoSendEnabled: Boolean(settings.autoSendEnabled),
    openDelaySeconds: clampInt(settings.openDelaySeconds, 0, 60, 0),
    maxDailyAutoShows: clampInt(settings.maxDailyAutoShows, 0, 99, 0),
    cooldownMinutes: clampInt(settings.cooldownMinutes, 0, 1440, 0),
    quietHoursEnabled: Boolean(settings.quietHoursEnabled),
    allowedStartTime: STRICT_TIME_PATTERN.test(settings.allowedStartTime)
      ? settings.allowedStartTime
      : '06:00',
    allowedEndTime: STRICT_TIME_PATTERN.test(settings.allowedEndTime)
      ? settings.allowedEndTime
      : '22:00',
    allowedDays: Array.isArray(settings.allowedDays)
      ? Array.from(
          new Set(settings.allowedDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
        )
          .sort((a, b) => a - b)
          .slice(0, 7)
      : [],
    priorityMode: VALID_PRIORITY_MODES.has(settings.priorityMode)
      ? settings.priorityMode
      : 'rotate-all',
    updatedBy: uid.slice(0, 128),
  };
}

function buildPopupDiffWrites(
  prevList: BrandPopupMessage[],
  nextList: BrandPopupMessage[],
  uid: string
): CloudWriteEntry[] {
  const prevById = new Map(prevList.map((p, idx) => [p.id, { ...p, order: idx }]));
  const nextById = new Map(nextList.map((p, idx) => [p.id, { ...p, order: idx }]));
  const writes: CloudWriteEntry[] = [];

  for (const [id, nextMsg] of nextById.entries()) {
    const prevMsg = prevById.get(id);
    if (prevMsg && JSON.stringify(prevMsg) === JSON.stringify(nextMsg)) continue;
    const payload = sanitizePopupForCloud(nextMsg, uid, false);
    if (!payload) continue;
    writes.push({ collection: POPUPS_COLLECTION, id, data: payload });
  }

  for (const [id, prevMsg] of prevById.entries()) {
    if (nextById.has(id)) continue;
    const payload = sanitizePopupForCloud({ ...prevMsg, enabled: false }, uid, true);
    if (!payload) continue;
    writes.push({ collection: POPUPS_COLLECTION, id, data: payload });
  }

  return writes;
}

export async function pushSubCategoriesToCloud(
  map: BharteaSubCategoryMap,
  uid: string
): Promise<void> {
  await commitCloudWrites([
    {
      collection: CONFIG_COLLECTION,
      id: 'subCategories',
      data: buildSubCategoriesPayload(map, uid),
    },
  ]);
}

export async function pushAppearanceToCloud(
  topBarIntensity: number,
  uid: string
): Promise<void> {
  await commitCloudWrites([
    {
      collection: CONFIG_COLLECTION,
      id: 'appearance',
      data: buildAppearancePayload(topBarIntensity, uid),
    },
  ]);
}

export async function pushPopupDeliveryToCloud(
  settings: PopupDeliverySettings,
  uid: string
): Promise<void> {
  await commitCloudWrites([
    {
      collection: CONFIG_COLLECTION,
      id: 'popupDelivery',
      data: buildPopupDeliveryPayload(settings, uid),
    },
  ]);
}

export async function pushPopupsDiffToCloud(
  prevList: BrandPopupMessage[],
  nextList: BrandPopupMessage[],
  uid: string
): Promise<void> {
  if (!uid) return;
  const writes = buildPopupDiffWrites(prevList, nextList, uid);
  await commitCloudWrites(writes);
}

export async function pushAllSettingsAndPopupsToCloud(params: {
  uid: string;
  items?: BharteaItem[];
  popups: BrandPopupMessage[];
  popupDeliverySettings: PopupDeliverySettings;
  subCategories: BharteaSubCategoryMap;
  topBarIntensity: number;
}): Promise<{ syncedItemsCount: number; skippedLocalMediaCount: number }> {
  const itemWrites: CloudWriteEntry[] = [];
  let skippedLocalMediaCount = 0;

  for (const item of params.items ?? []) {
    const sanitized = sanitizeContentItemForCloud(item, params.uid, false);
    if (!sanitized) continue;
    if (sanitized.skippedLocalMedia) {
      skippedLocalMediaCount += 1;
    }
    itemWrites.push({
      collection: CONTENT_ITEMS_COLLECTION,
      id: item.id,
      data: sanitized.payload as unknown as Record<string, unknown>,
    });
  }

  const writes: CloudWriteEntry[] = [
    ...itemWrites,
    {
      collection: CONFIG_COLLECTION,
      id: 'subCategories',
      data: buildSubCategoriesPayload(params.subCategories, params.uid),
    },
    {
      collection: CONFIG_COLLECTION,
      id: 'appearance',
      data: buildAppearancePayload(params.topBarIntensity, params.uid),
    },
    {
      collection: CONFIG_COLLECTION,
      id: 'popupDelivery',
      data: buildPopupDeliveryPayload(params.popupDeliverySettings, params.uid),
    },
    ...buildPopupDiffWrites([], params.popups, params.uid),
  ];
  await commitCloudWrites(writes);
  return { syncedItemsCount: itemWrites.length, skippedLocalMediaCount };
}
