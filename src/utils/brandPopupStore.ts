export const WEEKDAY_OPTIONS: ReadonlyArray<{ value: number; short: string }> = [
  { value: 0, short: 'Sun' },
  { value: 1, short: 'Mon' },
  { value: 2, short: 'Tue' },
  { value: 3, short: 'Wed' },
  { value: 4, short: 'Thu' },
  { value: 5, short: 'Fri' },
  { value: 6, short: 'Sat' },
];

export type PopupCategory = 'simple' | 'sponsor';
export type PopupAccentTone = 'auto' | 'amber' | 'emerald' | 'sky' | 'rose' | 'neutral';
export type PopupFrequency = 'always' | 'once-per-day' | 'once-ever';
export type PopupPriorityMode =
  | 'rotate-all'
  | 'sponsor-first'
  | 'simple-first'
  | 'only-sponsor'
  | 'only-simple';

export interface BrandPopupMessage {
  id: string;
  category: PopupCategory;
  label: string;
  enabled: boolean;
  autoSend: boolean;
  // All visual/content fields are optional — fill only what you need
  text: string;
  hasImage?: boolean;
  imageFileName?: string;
  isSponsored?: boolean;
  headerTitle?: string;
  sponsorName?: string;
  sponsorBadge?: string;
  highlightText?: string;
  couponCode?: string;
  buttonText?: string;
  hideFooterButton?: boolean;
  footerNote?: string;
  accentTone?: PopupAccentTone;
  // All timing/schedule fields are optional — admin controls when it opens & closes
  openDelaySeconds?: number | null;
  autoCloseSeconds?: number;
  frequency?: PopupFrequency;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
  order: number;
}

export interface PopupDeliverySettings {
  autoSendEnabled: boolean;
  openDelaySeconds: number;
  /** 0 = Unlimited (open on every eligible launch); 1–99 = daily cap */
  maxDailyAutoShows: number;
  /** 0 = No cooldown gap; 1–1440 = minimum minutes between auto-opens */
  cooldownMinutes: number;
  quietHoursEnabled: boolean;
  allowedStartTime: string;
  allowedEndTime: string;
  /** Empty array = allowed every day */
  allowedDays: number[];
  priorityMode: PopupPriorityMode;
}

export interface PopupRuntimeState {
  lastShownPopupId: string | null;
  dailyPopupDate: string;
  dailyPopupCount: number;
  lastAutoShownAt: number | null;
  shownTodayDate: string;
  shownTodayIds: string[];
  shownEverIds: string[];
}

export interface DeliveryCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface AutoDeliveryEvaluation {
  willOpen: boolean;
  headline: string;
  reason: string;
  selectedPopup: BrandPopupMessage | null;
  effectiveDelaySeconds: number;
  cooldownRemainingMinutes: number;
  checks: DeliveryCheckItem[];
}

export interface SinglePopupStatus {
  state: 'next' | 'eligible' | 'manual' | 'hidden' | 'empty' | 'blocked';
  label: string;
  detail: string;
}

export const BRAND_POPUP_LIST_KEY = 'bhartea_tools_brand_popups_v2';
export const LEGACY_BRAND_POPUP_KEY = 'bhartea_tools_brand_popup_v1';
export const POPUP_DELIVERY_KEY = 'bhartea_tools_popup_delivery_v2';
export const POPUP_STATE_KEY = 'bhartea_tools_popup_state_v1';
const LEGACY_USAGE_KEY = 'bhartea_tools_student_usage_v1';

// Kept only for optional placeholder suggestions — never forced onto saved popups
export const DEFAULT_POPUP_TEXT = 'एक छोटा प्रयास आपके कामों को आसान करने का';
export const DEFAULT_POPUP_HEADER_TITLE = 'BHARTEA';
export const DEFAULT_SPONSOR_BADGE = 'Sponsored';

export const POPUP_PRIORITY_OPTIONS: ReadonlyArray<{
  value: PopupPriorityMode;
  label: string;
  hint: string;
}> = [
  { value: 'rotate-all', label: 'Rotate All', hint: 'Mixes Simple & Sponsor in order' },
  { value: 'sponsor-first', label: 'Sponsor First', hint: 'Prefers Sponsor, then Simple' },
  { value: 'simple-first', label: 'Simple First', hint: 'Prefers Simple, then Sponsor' },
  { value: 'only-sponsor', label: 'Sponsor Only', hint: 'Auto-opens only Sponsor popups' },
  { value: 'only-simple', label: 'Simple Only', hint: 'Auto-opens only Simple popups' },
];

export const POPUP_FREQUENCY_OPTIONS: ReadonlyArray<{
  value: PopupFrequency;
  label: string;
  hint: string;
}> = [
  { value: 'always', label: 'Every Open', hint: 'Can open whenever rules allow' },
  { value: 'once-per-day', label: 'Once / Day', hint: 'Shows max once per day' },
  { value: 'once-ever', label: 'Once Ever', hint: 'Shows only one time on device' },
];

export const POPUP_ACCENT_OPTIONS: ReadonlyArray<{
  value: PopupAccentTone;
  label: string;
  swatchClass: string;
}> = [
  { value: 'auto', label: 'Auto', swatchClass: 'bg-gradient-to-br from-sky-400 to-amber-400' },
  { value: 'amber', label: 'Amber', swatchClass: 'bg-amber-500' },
  { value: 'sky', label: 'Sky', swatchClass: 'bg-sky-500' },
  { value: 'emerald', label: 'Emerald', swatchClass: 'bg-emerald-500' },
  { value: 'rose', label: 'Rose', swatchClass: 'bg-rose-500' },
  { value: 'neutral', label: 'Clean', swatchClass: 'bg-neutral-400' },
];

const POPUP_MEDIA_DB_NAME = 'bhartea_tools_popup_media_db_v1';
const POPUP_MEDIA_DB_VERSION = 1;
const POPUP_MEDIA_STORE = 'images';

let popupMediaDbPromise: Promise<IDBDatabase> | null = null;

function openPopupMediaDb(): Promise<IDBDatabase> {
  if (popupMediaDbPromise) return popupMediaDbPromise;
  popupMediaDbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(POPUP_MEDIA_DB_NAME, POPUP_MEDIA_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(POPUP_MEDIA_STORE)) {
        db.createObjectStore(POPUP_MEDIA_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      popupMediaDbPromise = null;
      reject(req.error ?? new Error('Could not open offline popup image storage.'));
    };
  });
  return popupMediaDbPromise;
}

export async function savePopupImageBlob(popupId: string, blob: Blob): Promise<void> {
  const db = await openPopupMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(POPUP_MEDIA_STORE, 'readwrite');
    tx.objectStore(POPUP_MEDIA_STORE).put(blob, popupId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save offline popup image.'));
  });
}

export async function getPopupImageBlob(popupId: string): Promise<Blob | null> {
  try {
    const db = await openPopupMediaDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(POPUP_MEDIA_STORE, 'readonly');
      const req = tx.objectStore(POPUP_MEDIA_STORE).get(popupId);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read offline popup image.'));
    });
  } catch {
    return null;
  }
}

export async function deletePopupImageBlob(popupId: string): Promise<void> {
  try {
    const db = await openPopupMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(POPUP_MEDIA_STORE, 'readwrite');
      tx.objectStore(POPUP_MEDIA_STORE).delete(popupId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete offline popup image.'));
    });
  } catch {
    // ignore cleanup errors
  }
}

/**
 * Optimizes an uploaded image locally on-device so it stores cleanly in IndexedDB
 * and renders instantaneously 100% offline with zero internet required.
 */
export async function optimizePopupImageBlob(file: File, maxDimension = 1080): Promise<Blob> {
  if (file.type === 'image/gif' && file.size <= 2_500_000) {
    return file;
  }
  return await new Promise<Blob>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(1, img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const outType =
          file.type === 'image/png' || file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            resolve(blob && blob.size > 0 && blob.size < file.size ? blob : file);
          },
          outType,
          0.86
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export const DEFAULT_POPUP_DELIVERY_SETTINGS: PopupDeliverySettings = {
  autoSendEnabled: false,
  openDelaySeconds: 0,
  maxDailyAutoShows: 0, // 0 = Unlimited by default; admin can cap anytime
  cooldownMinutes: 0, // 0 = No gap by default; admin can choose anytime
  quietHoursEnabled: false,
  allowedStartTime: '06:00',
  allowedEndTime: '22:00',
  allowedDays: [],
  priorityMode: 'rotate-all',
};

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTimeKey(date: Date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatTime12h(hhmm: string): string {
  if (!isValidTimeKey(hhmm)) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function formatDelayLabel(seconds: number): string {
  if (seconds <= 0) return 'Instant (0s)';
  return `${seconds}s after App opens`;
}

export function formatCooldownLabel(minutes: number): string {
  if (minutes <= 0) return 'No gap';
  if (minutes < 60) return `${minutes} min`;
  const hrs = minutes / 60;
  if (Number.isInteger(hrs)) return `${hrs} hr`;
  return `${minutes} min`;
}

export function isTimeInWindow(currentHHMM: string, startHHMM: string, endHHMM: string): boolean {
  if (!startHHMM && !endHHMM) return true;
  if (startHHMM && !endHHMM) return currentHHMM >= startHHMM;
  if (!startHHMM && endHHMM) return currentHHMM <= endHHMM;
  if (startHHMM <= endHHMM) {
    return currentHHMM >= startHHMM && currentHHMM <= endHHMM;
  }
  // Overnight window (e.g. 22:00 to 06:00)
  return currentHHMM >= startHHMM || currentHHMM <= endHHMM;
}

function isValidTimeKey(val: unknown): val is string {
  return typeof val === 'string' && /^\d{2}:\d{2}$/.test(val);
}

function isValidDateKey(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function sanitizeWeekdays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw.filter(
        (d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6
      )
    )
  ).sort((a, b) => a - b);
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((s): s is string => typeof s === 'string' && s.length > 0)));
}

function sanitizeOptionalText(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function sanitizeAccentTone(val: unknown): PopupAccentTone {
  if (
    val === 'auto' ||
    val === 'amber' ||
    val === 'emerald' ||
    val === 'sky' ||
    val === 'rose' ||
    val === 'neutral'
  ) {
    return val;
  }
  return 'auto';
}

function sanitizeFrequency(val: unknown): PopupFrequency {
  if (val === 'always' || val === 'once-per-day' || val === 'once-ever') {
    return val;
  }
  return 'always';
}

function sanitizePriorityMode(val: unknown): PopupPriorityMode {
  if (
    val === 'rotate-all' ||
    val === 'sponsor-first' ||
    val === 'simple-first' ||
    val === 'only-sponsor' ||
    val === 'only-simple'
  ) {
    return val;
  }
  return 'rotate-all';
}

export function getPopupCategory(msg: Pick<BrandPopupMessage, 'category' | 'isSponsored'>): PopupCategory {
  if (msg.category === 'sponsor' || msg.category === 'simple') return msg.category;
  return msg.isSponsored ? 'sponsor' : 'simple';
}

export function resolveEffectiveAccentTone(
  msg: Pick<BrandPopupMessage, 'category' | 'isSponsored' | 'accentTone'>
): Exclude<PopupAccentTone, 'auto'> {
  if (msg.accentTone && msg.accentTone !== 'auto') return msg.accentTone;
  return getPopupCategory(msg) === 'sponsor' ? 'amber' : 'sky';
}

export function getPopupDisplayLabel(msg: BrandPopupMessage): string {
  if (msg.label && msg.label.trim()) return msg.label.trim();
  if (msg.headerTitle && msg.headerTitle.trim()) return msg.headerTitle.trim();
  if (msg.highlightText && msg.highlightText.trim()) return msg.highlightText.trim();
  if (msg.sponsorName && msg.sponsorName.trim()) return msg.sponsorName.trim();
  if (msg.text && msg.text.trim()) {
    const line = msg.text.trim().split('\n')[0];
    return line.length > 36 ? `${line.slice(0, 36)}…` : line;
  }
  if (msg.couponCode && msg.couponCode.trim()) return `Code: ${msg.couponCode.trim()}`;
  if (msg.sponsorBadge && msg.sponsorBadge.trim()) return msg.sponsorBadge.trim();
  if (msg.hasImage) return msg.imageFileName || 'Image Popup';
  return getPopupCategory(msg) === 'sponsor' ? 'Sponsor Popup' : 'Simple Popup';
}

export function createPopupId(): string {
  return `popup_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultBrandPopup(): BrandPopupMessage {
  return {
    id: 'default-welcome',
    category: 'simple',
    label: 'Welcome Message',
    enabled: true,
    autoSend: true,
    text: DEFAULT_POPUP_TEXT,
    hasImage: false,
    isSponsored: false,
    headerTitle: DEFAULT_POPUP_HEADER_TITLE,
    accentTone: 'auto',
    openDelaySeconds: null,
    autoCloseSeconds: 3,
    frequency: 'always',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
    daysOfWeek: [],
    order: 0,
  };
}

function sanitizePopupMessage(raw: unknown, fallbackOrder: number): BrandPopupMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const category: PopupCategory =
    obj.category === 'sponsor' || obj.category === 'simple'
      ? obj.category
      : Boolean(obj.isSponsored)
        ? 'sponsor'
        : 'simple';
  const order =
    typeof obj.order === 'number' && Number.isFinite(obj.order)
      ? Math.floor(obj.order)
      : fallbackOrder;
  const text = typeof obj.text === 'string' ? obj.text : '';
  const hasImage = Boolean(obj.hasImage);

  const autoCloseSeconds =
    typeof obj.autoCloseSeconds === 'number' && Number.isFinite(obj.autoCloseSeconds)
      ? Math.min(120, Math.max(0, Math.floor(obj.autoCloseSeconds)))
      : 0;

  const openDelaySeconds =
    typeof obj.openDelaySeconds === 'number' && Number.isFinite(obj.openDelaySeconds)
      ? Math.min(60, Math.max(0, Math.floor(obj.openDelaySeconds)))
      : null;

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : createPopupId(),
    category,
    label: typeof obj.label === 'string' ? obj.label.trim() : '',
    enabled: obj.enabled !== false,
    autoSend: obj.autoSend !== false,
    text,
    hasImage,
    imageFileName: typeof obj.imageFileName === 'string' ? obj.imageFileName : undefined,
    isSponsored: category === 'sponsor',
    headerTitle: sanitizeOptionalText(obj.headerTitle),
    sponsorName: sanitizeOptionalText(obj.sponsorName),
    sponsorBadge: sanitizeOptionalText(obj.sponsorBadge),
    highlightText: sanitizeOptionalText(obj.highlightText),
    couponCode: sanitizeOptionalText(obj.couponCode),
    buttonText: sanitizeOptionalText(obj.buttonText),
    hideFooterButton: Boolean(obj.hideFooterButton),
    footerNote: sanitizeOptionalText(obj.footerNote),
    accentTone: sanitizeAccentTone(obj.accentTone),
    openDelaySeconds,
    autoCloseSeconds,
    frequency: sanitizeFrequency(obj.frequency),
    startDate: isValidDateKey(obj.startDate) ? obj.startDate : '',
    endDate: isValidDateKey(obj.endDate) ? obj.endDate : '',
    startTime: isValidTimeKey(obj.startTime) ? obj.startTime : '',
    endTime: isValidTimeKey(obj.endTime) ? obj.endTime : '',
    daysOfWeek: sanitizeWeekdays(obj.daysOfWeek),
    order,
  };
}

export function loadBrandPopupMessages(): BrandPopupMessage[] {
  try {
    const raw = localStorage.getItem(BRAND_POPUP_LIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .map((item, idx) => sanitizePopupMessage(item, idx))
          .filter((item): item is BrandPopupMessage => item !== null)
          .sort((a, b) => a.order - b.order);
      }
    }

    const legacyRaw = localStorage.getItem(LEGACY_BRAND_POPUP_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<{ text: string }>;
      const migrated: BrandPopupMessage = {
        ...createDefaultBrandPopup(),
        text:
          typeof legacy.text === 'string' && legacy.text.trim() ? legacy.text : DEFAULT_POPUP_TEXT,
      };
      return [migrated];
    }
  } catch {
    // ignore storage errors
  }
  return [createDefaultBrandPopup()];
}

export function saveBrandPopupMessages(messages: BrandPopupMessage[]): void {
  try {
    const normalized = messages.map((msg, idx) => {
      const category = getPopupCategory(msg);
      return {
        ...msg,
        category,
        isSponsored: category === 'sponsor',
        order: idx,
      };
    });
    localStorage.setItem(BRAND_POPUP_LIST_KEY, JSON.stringify(normalized));
  } catch {
    // ignore quota/privacy errors
  }
}

export function loadPopupDeliverySettings(): PopupDeliverySettings {
  try {
    const raw = localStorage.getItem(POPUP_DELIVERY_KEY);
    if (!raw) return DEFAULT_POPUP_DELIVERY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PopupDeliverySettings>;
    return {
      autoSendEnabled: Boolean(parsed.autoSendEnabled),
      openDelaySeconds:
        typeof parsed.openDelaySeconds === 'number' && Number.isFinite(parsed.openDelaySeconds)
          ? Math.min(60, Math.max(0, Math.floor(parsed.openDelaySeconds)))
          : DEFAULT_POPUP_DELIVERY_SETTINGS.openDelaySeconds,
      maxDailyAutoShows:
        typeof parsed.maxDailyAutoShows === 'number' && Number.isFinite(parsed.maxDailyAutoShows)
          ? Math.min(99, Math.max(0, Math.floor(parsed.maxDailyAutoShows)))
          : DEFAULT_POPUP_DELIVERY_SETTINGS.maxDailyAutoShows,
      cooldownMinutes:
        typeof parsed.cooldownMinutes === 'number' && Number.isFinite(parsed.cooldownMinutes)
          ? Math.min(1440, Math.max(0, Math.floor(parsed.cooldownMinutes)))
          : DEFAULT_POPUP_DELIVERY_SETTINGS.cooldownMinutes,
      quietHoursEnabled: Boolean(parsed.quietHoursEnabled),
      allowedStartTime: isValidTimeKey(parsed.allowedStartTime)
        ? parsed.allowedStartTime
        : DEFAULT_POPUP_DELIVERY_SETTINGS.allowedStartTime,
      allowedEndTime: isValidTimeKey(parsed.allowedEndTime)
        ? parsed.allowedEndTime
        : DEFAULT_POPUP_DELIVERY_SETTINGS.allowedEndTime,
      allowedDays: sanitizeWeekdays(parsed.allowedDays),
      priorityMode: sanitizePriorityMode(parsed.priorityMode),
    };
  } catch {
    return DEFAULT_POPUP_DELIVERY_SETTINGS;
  }
}

export function savePopupDeliverySettings(settings: PopupDeliverySettings): void {
  try {
    localStorage.setItem(POPUP_DELIVERY_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function createInitialPopupState(today: string = getLocalDateKey()): PopupRuntimeState {
  return {
    lastShownPopupId: null,
    dailyPopupDate: today,
    dailyPopupCount: 0,
    lastAutoShownAt: null,
    shownTodayDate: today,
    shownTodayIds: [],
    shownEverIds: [],
  };
}

export function loadPopupState(): PopupRuntimeState {
  const today = getLocalDateKey();
  try {
    localStorage.removeItem(LEGACY_USAGE_KEY);

    const raw = localStorage.getItem(POPUP_STATE_KEY);
    if (!raw) return createInitialPopupState(today);
    const parsed = JSON.parse(raw) as Partial<PopupRuntimeState>;
    const dailyPopupDate =
      typeof parsed.dailyPopupDate === 'string' && isValidDateKey(parsed.dailyPopupDate)
        ? parsed.dailyPopupDate
        : today;
    const shownTodayDate =
      typeof parsed.shownTodayDate === 'string' && isValidDateKey(parsed.shownTodayDate)
        ? parsed.shownTodayDate
        : today;
    return {
      lastShownPopupId:
        typeof parsed.lastShownPopupId === 'string' ? parsed.lastShownPopupId : null,
      dailyPopupDate,
      dailyPopupCount:
        typeof parsed.dailyPopupCount === 'number' && Number.isFinite(parsed.dailyPopupCount)
          ? Math.max(0, Math.floor(parsed.dailyPopupCount))
          : 0,
      lastAutoShownAt:
        typeof parsed.lastAutoShownAt === 'number' && Number.isFinite(parsed.lastAutoShownAt)
          ? parsed.lastAutoShownAt
          : null,
      shownTodayDate,
      shownTodayIds: shownTodayDate === today ? sanitizeStringArray(parsed.shownTodayIds) : [],
      shownEverIds: sanitizeStringArray(parsed.shownEverIds),
    };
  } catch {
    return createInitialPopupState(today);
  }
}

export function savePopupState(state: PopupRuntimeState): void {
  try {
    localStorage.setItem(POPUP_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function resetPopupRuntimeCounters(prev: PopupRuntimeState): PopupRuntimeState {
  const today = getLocalDateKey();
  const next: PopupRuntimeState = {
    lastShownPopupId: prev.lastShownPopupId,
    dailyPopupDate: today,
    dailyPopupCount: 0,
    lastAutoShownAt: null,
    shownTodayDate: today,
    shownTodayIds: [],
    shownEverIds: [],
  };
  savePopupState(next);
  return next;
}

export function hasVisiblePopupContent(msg: BrandPopupMessage): boolean {
  return Boolean(
    msg.text.trim() ||
      msg.hasImage ||
      msg.headerTitle?.trim() ||
      msg.sponsorName?.trim() ||
      msg.sponsorBadge?.trim() ||
      msg.highlightText?.trim() ||
      msg.couponCode?.trim() ||
      msg.footerNote?.trim()
  );
}

export function isGlobalTimeWindowAllowed(
  settings: PopupDeliverySettings,
  now: Date = new Date()
): boolean {
  if (settings.allowedDays.length > 0 && !settings.allowedDays.includes(now.getDay())) {
    return false;
  }
  if (settings.quietHoursEnabled) {
    return isTimeInWindow(
      getLocalTimeKey(now),
      settings.allowedStartTime,
      settings.allowedEndTime
    );
  }
  return true;
}

export function isPopupWithinSchedule(
  msg: BrandPopupMessage,
  now: Date = new Date()
): boolean {
  const todayKey = getLocalDateKey(now);
  if (msg.startDate && todayKey < msg.startDate) return false;
  if (msg.endDate && todayKey > msg.endDate) return false;
  if (msg.daysOfWeek.length > 0 && !msg.daysOfWeek.includes(now.getDay())) return false;
  if (msg.startTime || msg.endTime) {
    if (!isTimeInWindow(getLocalTimeKey(now), msg.startTime, msg.endTime)) return false;
  }
  return true;
}

function getPopupScheduleBlockReason(
  msg: BrandPopupMessage,
  now: Date = new Date()
): string | null {
  const todayKey = getLocalDateKey(now);
  if (msg.startDate && todayKey < msg.startDate) return `Starts ${msg.startDate}`;
  if (msg.endDate && todayKey > msg.endDate) return `Ended ${msg.endDate}`;
  if (msg.daysOfWeek.length > 0 && !msg.daysOfWeek.includes(now.getDay())) {
    const names = msg.daysOfWeek
      .map((d) => WEEKDAY_OPTIONS.find((w) => w.value === d)?.short ?? '')
      .filter(Boolean)
      .join(', ');
    return `Only ${names}`;
  }
  if (msg.startTime || msg.endTime) {
    if (!isTimeInWindow(getLocalTimeKey(now), msg.startTime, msg.endTime)) {
      if (msg.startTime && msg.endTime) {
        return `Time ${formatTime12h(msg.startTime)}–${formatTime12h(msg.endTime)}`;
      }
      if (msg.startTime) return `After ${formatTime12h(msg.startTime)}`;
      return `Before ${formatTime12h(msg.endTime)}`;
    }
  }
  return null;
}

export function getPopupFrequencyBlockReason(
  msg: BrandPopupMessage,
  state: PopupRuntimeState,
  now: Date = new Date()
): string | null {
  const freq = msg.frequency ?? 'always';
  if (freq === 'always') return null;
  if (freq === 'once-ever' && state.shownEverIds.includes(msg.id)) {
    return 'Already shown once';
  }
  if (freq === 'once-per-day') {
    const today = getLocalDateKey(now);
    const shownToday = state.shownTodayDate === today ? state.shownTodayIds : [];
    if (shownToday.includes(msg.id)) {
      return 'Already shown today';
    }
  }
  return null;
}

export function getScheduleSummary(msg: BrandPopupMessage): string {
  const parts: string[] = [];
  if (msg.startDate && msg.endDate) parts.push(`${msg.startDate} → ${msg.endDate}`);
  else if (msg.startDate) parts.push(`From ${msg.startDate}`);
  else if (msg.endDate) parts.push(`Until ${msg.endDate}`);

  if (msg.daysOfWeek.length > 0 && msg.daysOfWeek.length < 7) {
    parts.push(
      msg.daysOfWeek
        .map((d) => WEEKDAY_OPTIONS.find((w) => w.value === d)?.short ?? '')
        .filter(Boolean)
        .join(', ')
    );
  }
  if (msg.startTime && msg.endTime) {
    parts.push(`${formatTime12h(msg.startTime)}–${formatTime12h(msg.endTime)}`);
  } else if (msg.startTime) {
    parts.push(`After ${formatTime12h(msg.startTime)}`);
  } else if (msg.endTime) {
    parts.push(`Before ${formatTime12h(msg.endTime)}`);
  }

  return parts.length > 0 ? parts.join(' · ') : 'Every day, all time';
}

export function getEffectiveDelaySeconds(
  msg: BrandPopupMessage | null,
  settings: PopupDeliverySettings
): number {
  if (msg && typeof msg.openDelaySeconds === 'number' && Number.isFinite(msg.openDelaySeconds)) {
    return Math.min(60, Math.max(0, Math.floor(msg.openDelaySeconds)));
  }
  return Math.min(60, Math.max(0, Math.floor(settings.openDelaySeconds)));
}

export function getPopupTimingRuleSentence(
  msg: BrandPopupMessage,
  settings: PopupDeliverySettings
): string {
  const delaySec =
    typeof msg.openDelaySeconds === 'number'
      ? `${msg.openDelaySeconds}s delay`
      : `${settings.openDelaySeconds}s global delay`;
  const sched = getScheduleSummary(msg);
  const freq =
    msg.frequency === 'once-per-day'
      ? 'once/day'
      : msg.frequency === 'once-ever'
        ? 'once ever'
        : 'every open';
  const close =
    (msg.autoCloseSeconds ?? 0) > 0
      ? `closes in ${msg.autoCloseSeconds}s`
      : 'stays open till Close';
  return `App Open (${delaySec}) · ${sched} · ${freq} · ${close}`;
}

export function getCooldownRemainingMinutes(
  state: PopupRuntimeState,
  settings: PopupDeliverySettings,
  now: Date = new Date()
): number {
  if (settings.cooldownMinutes <= 0 || !state.lastAutoShownAt) return 0;
  const elapsedMs = now.getTime() - state.lastAutoShownAt;
  const requiredMs = settings.cooldownMinutes * 60_000;
  if (elapsedMs >= requiredMs) return 0;
  return Math.max(1, Math.ceil((requiredMs - elapsedMs) / 60_000));
}

function getSortedEligibleAutoCandidates(
  messages: BrandPopupMessage[],
  state: PopupRuntimeState,
  settings: PopupDeliverySettings,
  now: Date
): BrandPopupMessage[] {
  const base = messages
    .filter(
      (msg) =>
        msg.enabled &&
        msg.autoSend &&
        hasVisiblePopupContent(msg) &&
        isPopupWithinSchedule(msg, now) &&
        getPopupFrequencyBlockReason(msg, state, now) === null
    )
    .sort((a, b) => a.order - b.order);

  const mode = settings.priorityMode;
  if (mode === 'only-sponsor') {
    return base.filter((m) => getPopupCategory(m) === 'sponsor');
  }
  if (mode === 'only-simple') {
    return base.filter((m) => getPopupCategory(m) === 'simple');
  }
  if (mode === 'sponsor-first') {
    return [
      ...base.filter((m) => getPopupCategory(m) === 'sponsor'),
      ...base.filter((m) => getPopupCategory(m) === 'simple'),
    ];
  }
  if (mode === 'simple-first') {
    return [
      ...base.filter((m) => getPopupCategory(m) === 'simple'),
      ...base.filter((m) => getPopupCategory(m) === 'sponsor'),
    ];
  }
  return base;
}

function pickNextRotating(
  candidates: BrandPopupMessage[],
  lastShownId: string | null
): BrandPopupMessage | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  if (lastShownId) {
    const lastIdx = candidates.findIndex((msg) => msg.id === lastShownId);
    if (lastIdx !== -1) {
      return candidates[(lastIdx + 1) % candidates.length];
    }
  }
  return candidates[0];
}

/**
 * Full transparent explanation of WHETHER a popup will auto-open right now
 * on Home launch — and the exact reason if blocked.
 */
export function evaluatePopupAutoDelivery(
  messages: BrandPopupMessage[],
  state: PopupRuntimeState,
  settings: PopupDeliverySettings,
  now: Date = new Date()
): AutoDeliveryEvaluation {
  const today = getLocalDateKey(now);
  const dailyShows = state.dailyPopupDate === today ? state.dailyPopupCount : 0;
  const masterOk = settings.autoSendEnabled;
  const daysOk =
    settings.allowedDays.length === 0 || settings.allowedDays.includes(now.getDay());
  const windowOk =
    !settings.quietHoursEnabled ||
    isTimeInWindow(getLocalTimeKey(now), settings.allowedStartTime, settings.allowedEndTime);
  const timeDaysOk = daysOk && windowOk;
  const dailyLimitOk =
    settings.maxDailyAutoShows === 0 || dailyShows < settings.maxDailyAutoShows;
  const cooldownRemaining = getCooldownRemainingMinutes(state, settings, now);
  const cooldownOk = cooldownRemaining === 0;
  const candidates = getSortedEligibleAutoCandidates(messages, state, settings, now);
  const selectedPopup = pickNextRotating(candidates, state.lastShownPopupId);
  const effectiveDelaySeconds = getEffectiveDelaySeconds(selectedPopup, settings);

  const checks: DeliveryCheckItem[] = [
    {
      id: 'master',
      label: 'Auto-Open Switch',
      passed: masterOk,
      detail: masterOk ? 'ON' : 'Turned OFF',
    },
    {
      id: 'window',
      label: 'Global Time & Days',
      passed: timeDaysOk,
      detail: !daysOk
        ? 'Today is disabled'
        : !windowOk
          ? `Allowed ${formatTime12h(settings.allowedStartTime)}–${formatTime12h(settings.allowedEndTime)}`
          : settings.quietHoursEnabled
            ? `Open (${formatTime12h(settings.allowedStartTime)}–${formatTime12h(settings.allowedEndTime)})`
            : 'Any time, every day',
    },
    {
      id: 'limits',
      label: 'Limit & Cooldown',
      passed: dailyLimitOk && cooldownOk,
      detail: !dailyLimitOk
        ? `Daily limit reached (${dailyShows}/${settings.maxDailyAutoShows})`
        : !cooldownOk
          ? `Cooldown: ${cooldownRemaining} min left`
          : settings.maxDailyAutoShows === 0
            ? settings.cooldownMinutes > 0
              ? `Unlimited · Gap ${formatCooldownLabel(settings.cooldownMinutes)}`
              : 'Unlimited · Every open'
            : `${dailyShows}/${settings.maxDailyAutoShows} today`,
    },
    {
      id: 'popup',
      label: 'Matching Popup',
      passed: Boolean(selectedPopup),
      detail: selectedPopup
        ? getPopupDisplayLabel(selectedPopup)
        : 'No eligible auto-popup right now',
    },
  ];

  if (!masterOk) {
    return {
      willOpen: false,
      headline: 'Won’t Open Now',
      reason: 'Auto-Open switch is OFF. Manual tap on BHARTEA still works offline.',
      selectedPopup: null,
      effectiveDelaySeconds,
      cooldownRemainingMinutes: cooldownRemaining,
      checks,
    };
  }

  if (!daysOk) {
    const names = settings.allowedDays
      .map((d) => WEEKDAY_OPTIONS.find((w) => w.value === d)?.short ?? '')
      .filter(Boolean)
      .join(', ');
    return {
      willOpen: false,
      headline: 'Won’t Open Today',
      reason: `Allowed only on ${names}.`,
      selectedPopup: null,
      effectiveDelaySeconds,
      cooldownRemainingMinutes: cooldownRemaining,
      checks,
    };
  }

  if (!windowOk) {
    return {
      willOpen: false,
      headline: 'Outside Time Window',
      reason: `Opens only between ${formatTime12h(settings.allowedStartTime)} and ${formatTime12h(settings.allowedEndTime)}.`,
      selectedPopup: null,
      effectiveDelaySeconds,
      cooldownRemainingMinutes: cooldownRemaining,
      checks,
    };
  }

  if (!dailyLimitOk) {
    return {
      willOpen: false,
      headline: 'Daily Limit Reached',
      reason: `Already opened ${dailyShows} of ${settings.maxDailyAutoShows} times today.`,
      selectedPopup: null,
      effectiveDelaySeconds,
      cooldownRemainingMinutes: cooldownRemaining,
      checks,
    };
  }

  if (!cooldownOk) {
    return {
      willOpen: false,
      headline: 'Cooldown Active',
      reason: `Waiting ${cooldownRemaining} more min before next auto-open.`,
      selectedPopup: null,
      effectiveDelaySeconds,
      cooldownRemainingMinutes: cooldownRemaining,
      checks,
    };
  }

  if (!selectedPopup) {
    return {
      willOpen: false,
      headline: 'No Popup Ready',
      reason: 'Enable at least one popup with Auto-Open matching the current filter and schedule.',
      selectedPopup: null,
      effectiveDelaySeconds,
      cooldownRemainingMinutes: cooldownRemaining,
      checks,
    };
  }

  const delayMsg =
    effectiveDelaySeconds === 0
      ? 'immediately when app opens (offline & online)'
      : `${effectiveDelaySeconds}s after app opens`;
  return {
    willOpen: true,
    headline: 'Will Open on Launch',
    reason: `"${getPopupDisplayLabel(selectedPopup)}" opens ${delayMsg}.`,
    selectedPopup,
    effectiveDelaySeconds,
    cooldownRemainingMinutes: cooldownRemaining,
    checks,
  };
}

export function evaluateSinglePopupStatus(
  msg: BrandPopupMessage,
  state: PopupRuntimeState,
  settings: PopupDeliverySettings,
  nextWinnerId: string | null,
  now: Date = new Date()
): SinglePopupStatus {
  if (!msg.enabled) {
    return { state: 'hidden', label: 'Hidden', detail: 'Turned off for users' };
  }
  if (!hasVisiblePopupContent(msg)) {
    return { state: 'empty', label: 'Empty', detail: 'Add any text, title, image, or badge' };
  }
  const schedReason = getPopupScheduleBlockReason(msg, now);
  if (schedReason) {
    return { state: 'blocked', label: schedReason, detail: 'Outside popup schedule' };
  }
  if (!msg.autoSend) {
    return { state: 'manual', label: 'Manual Only', detail: 'Opens only on header tap' };
  }
  const category = getPopupCategory(msg);
  if (settings.priorityMode === 'only-sponsor' && category !== 'sponsor') {
    return { state: 'blocked', label: 'Paused by filter', detail: 'Mode set to Sponsor Only' };
  }
  if (settings.priorityMode === 'only-simple' && category !== 'simple') {
    return { state: 'blocked', label: 'Paused by filter', detail: 'Mode set to Simple Only' };
  }
  const freqReason = getPopupFrequencyBlockReason(msg, state, now);
  if (freqReason) {
    return { state: 'blocked', label: freqReason, detail: 'Frequency cap reached' };
  }
  if (nextWinnerId === msg.id) {
    const delay = getEffectiveDelaySeconds(msg, settings);
    return {
      state: 'next',
      label: delay === 0 ? 'Next on App Open' : `Next (+${delay}s)`,
      detail: 'Will open once on fresh app launch (100% offline & online)',
    };
  }
  return {
    state: 'eligible',
    label: 'Ready',
    detail: 'In active rotation queue',
  };
}

/**
 * Only records counters when a popup ACTUALLY opens automatically.
 */
export function recordPopupAutoShown(
  prev: PopupRuntimeState,
  popupId: string,
  now: Date = new Date()
): PopupRuntimeState {
  const today = getLocalDateKey(now);
  const currentDailyCount = prev.dailyPopupDate === today ? prev.dailyPopupCount : 0;
  const currentShownToday = prev.shownTodayDate === today ? prev.shownTodayIds : [];
  const next: PopupRuntimeState = {
    lastShownPopupId: popupId,
    dailyPopupDate: today,
    dailyPopupCount: currentDailyCount + 1,
    lastAutoShownAt: now.getTime(),
    shownTodayDate: today,
    shownTodayIds: currentShownToday.includes(popupId)
      ? currentShownToday
      : [...currentShownToday, popupId],
    shownEverIds: prev.shownEverIds.includes(popupId)
      ? prev.shownEverIds
      : [...prev.shownEverIds, popupId],
  };
  savePopupState(next);
  return next;
}

export function markPopupShown(state: PopupRuntimeState, popupId: string): PopupRuntimeState {
  const next: PopupRuntimeState = { ...state, lastShownPopupId: popupId };
  savePopupState(next);
  return next;
}

/**
 * Returns all visible offline messages currently within schedule (for manual header tap).
 */
export function getActivePopups(
  messages: BrandPopupMessage[],
  now: Date = new Date()
): BrandPopupMessage[] {
  return messages
    .filter(
      (msg) => msg.enabled && hasVisiblePopupContent(msg) && isPopupWithinSchedule(msg, now)
    )
    .sort((a, b) => a.order - b.order);
}

/**
 * Picks the next active offline message when clicking BHARTEA in the top bar.
 */
export function selectManualPopup(
  messages: BrandPopupMessage[],
  state: PopupRuntimeState,
  now: Date = new Date()
): BrandPopupMessage | null {
  const candidates = getActivePopups(messages, now);
  return pickNextRotating(candidates, state.lastShownPopupId);
}
