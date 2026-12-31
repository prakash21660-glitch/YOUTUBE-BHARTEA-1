import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BadgeCheck,
  Bell,
  BellOff,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  MessageSquareText,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import {
  DEFAULT_POPUP_HEADER_TITLE,
  DEFAULT_POPUP_TEXT,
  DEFAULT_SPONSOR_BADGE,
  POPUP_ACCENT_OPTIONS,
  POPUP_FREQUENCY_OPTIONS,
  POPUP_PRIORITY_OPTIONS,
  WEEKDAY_OPTIONS,
  createDefaultBrandPopup,
  createPopupId,
  deletePopupImageBlob,
  evaluatePopupAutoDelivery,
  evaluateSinglePopupStatus,
  formatCooldownLabel,
  formatDelayLabel,
  formatTime12h,
  getLocalDateKey,
  getPopupCategory,
  getPopupDisplayLabel,
  getPopupImageBlob,
  getPopupTimingRuleSentence,
  hasVisiblePopupContent,
  optimizePopupImageBlob,
  resolveEffectiveAccentTone,
  savePopupImageBlob,
  type BrandPopupMessage,
  type PopupAccentTone,
  type PopupCategory,
  type PopupDeliverySettings,
  type PopupFrequency,
  type PopupPriorityMode,
  type PopupRuntimeState,
} from '../utils/brandPopupStore';
import { POPUP_ACCENT_STYLES } from './BrandPopupModal';

interface PopupAdminManagerProps {
  messages: BrandPopupMessage[];
  popupState: PopupRuntimeState;
  deliverySettings: PopupDeliverySettings;
  onUpdateMessages: (next: BrandPopupMessage[]) => void;
  onUpdateDeliverySettings: (next: PopupDeliverySettings) => void;
  onResetRuntimeCounters: () => void;
  onPreviewPopup: (msg: BrandPopupMessage, previewImageUrl?: string | null) => void;
  onEditorPageChange?: (isOpen: boolean) => void;
}

type CategoryTab = 'all' | PopupCategory;

interface DraftState {
  editingId: string | null;
  category: PopupCategory;
  label: string;
  enabled: boolean;
  autoSend: boolean;
  text: string;
  hasExistingImage: boolean;
  removeExistingImage: boolean;
  pendingBlob: Blob | null;
  imageFileName?: string;
  imagePreviewUrl: string | null;
  headerTitle: string;
  sponsorName: string;
  sponsorBadge: string;
  highlightText: string;
  couponCode: string;
  buttonText: string;
  hideFooterButton: boolean;
  footerNote: string;
  accentTone: PopupAccentTone;
  openDelayInput: string; // '' = use global delay
  autoCloseSeconds: number;
  frequency: PopupFrequency;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  daysOfWeek: number[];
}

function makeEmptyDraft(category: PopupCategory): DraftState {
  return {
    editingId: null,
    category,
    label: '',
    enabled: true,
    autoSend: true,
    text: '',
    hasExistingImage: false,
    removeExistingImage: false,
    pendingBlob: null,
    imageFileName: undefined,
    imagePreviewUrl: null,
    headerTitle: '',
    sponsorName: '',
    sponsorBadge: '',
    highlightText: '',
    couponCode: '',
    buttonText: '',
    hideFooterButton: false,
    footerNote: '',
    accentTone: 'auto',
    openDelayInput: '',
    autoCloseSeconds: category === 'sponsor' ? 0 : 5,
    frequency: 'always',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
    daysOfWeek: [],
  };
}

function makeDraftFromMessage(msg: BrandPopupMessage): DraftState {
  return {
    editingId: msg.id,
    category: getPopupCategory(msg),
    label: msg.label ?? '',
    enabled: msg.enabled,
    autoSend: msg.autoSend,
    text: msg.text ?? '',
    hasExistingImage: Boolean(msg.hasImage),
    removeExistingImage: false,
    pendingBlob: null,
    imageFileName: msg.imageFileName,
    imagePreviewUrl: null,
    headerTitle: msg.headerTitle ?? '',
    sponsorName: msg.sponsorName ?? '',
    sponsorBadge: msg.sponsorBadge ?? '',
    highlightText: msg.highlightText ?? '',
    couponCode: msg.couponCode ?? '',
    buttonText: msg.buttonText ?? '',
    hideFooterButton: Boolean(msg.hideFooterButton),
    footerNote: msg.footerNote ?? '',
    accentTone: msg.accentTone ?? 'auto',
    openDelayInput:
      typeof msg.openDelaySeconds === 'number' ? String(msg.openDelaySeconds) : '',
    autoCloseSeconds:
      typeof msg.autoCloseSeconds === 'number' ? msg.autoCloseSeconds : 0,
    frequency: msg.frequency ?? 'always',
    startDate: msg.startDate ?? '',
    endDate: msg.endDate ?? '',
    startTime: msg.startTime ?? '',
    endTime: msg.endTime ?? '',
    daysOfWeek: msg.daysOfWeek.slice(),
  };
}

function buildPopupFromDraft(
  draft: DraftState,
  id: string,
  order: number
): BrandPopupMessage {
  const willHaveImage = Boolean(
    draft.pendingBlob || (draft.hasExistingImage && !draft.removeExistingImage)
  );
  const parsedDelay = draft.openDelayInput.trim() === '' ? null : Number(draft.openDelayInput);
  const openDelaySeconds =
    parsedDelay !== null && Number.isFinite(parsedDelay)
      ? Math.min(60, Math.max(0, Math.floor(parsedDelay)))
      : null;

  return {
    id,
    category: draft.category,
    isSponsored: draft.category === 'sponsor',
    label: draft.label.trim(),
    enabled: draft.enabled,
    autoSend: draft.autoSend,
    text: draft.text,
    hasImage: willHaveImage,
    imageFileName: willHaveImage ? draft.imageFileName : undefined,
    headerTitle: draft.headerTitle.trim() || undefined,
    sponsorName: draft.sponsorName.trim() || undefined,
    sponsorBadge: draft.sponsorBadge.trim() || undefined,
    highlightText: draft.highlightText.trim() || undefined,
    couponCode: draft.couponCode.trim() || undefined,
    buttonText: draft.buttonText.trim() || undefined,
    hideFooterButton: draft.hideFooterButton,
    footerNote: draft.footerNote.trim() || undefined,
    accentTone: draft.accentTone,
    openDelaySeconds,
    autoCloseSeconds: Math.min(120, Math.max(0, Math.floor(draft.autoCloseSeconds || 0))),
    frequency: draft.frequency,
    startDate: draft.startDate,
    endDate: draft.endDate,
    startTime: draft.startTime,
    endTime: draft.endTime,
    daysOfWeek: draft.daysOfWeek.slice().sort((a, b) => a - b),
    order,
  };
}

const DELAY_PRESETS = [
  { label: 'Instant', value: 0 },
  { label: '1s', value: 1 },
  { label: '2s', value: 2 },
  { label: '3s', value: 3 },
  { label: '5s', value: 5 },
] as const;

const DAILY_LIMIT_PRESETS = [
  { label: 'Unlimited', value: 0 },
  { label: '1x', value: 1 },
  { label: '2x', value: 2 },
  { label: '3x', value: 3 },
  { label: '5x', value: 5 },
] as const;

const COOLDOWN_PRESETS = [
  { label: 'No gap', value: 0 },
  { label: '15m', value: 15 },
  { label: '30m', value: 30 },
  { label: '1h', value: 60 },
  { label: '6h', value: 360 },
  { label: '24h', value: 1440 },
] as const;

const AUTOCLOSE_PRESETS = [
  { label: 'Stay Open', value: 0 },
  { label: '3s', value: 3 },
  { label: '5s', value: 5 },
  { label: '8s', value: 8 },
  { label: '12s', value: 12 },
] as const;

const SavedPopupThumbnail: React.FC<{ msg: BrandPopupMessage }> = ({ msg }) => {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!msg.hasImage) {
      setThumbUrl(null);
      return;
    }
    let cancelled = false;
    let url: string | null = null;
    void getPopupImageBlob(msg.id).then((blob) => {
      if (cancelled || !blob) return;
      url = URL.createObjectURL(blob);
      setThumbUrl(url);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [msg.id, msg.hasImage, msg.imageFileName]);

  if (!msg.hasImage || !thumbUrl) return null;

  return (
    <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/40">
      <img
        src={thumbUrl}
        alt={getPopupDisplayLabel(msg)}
        className="h-full w-full object-cover"
      />
    </div>
  );
};

export const PopupAdminManager: React.FC<PopupAdminManagerProps> = ({
  messages,
  popupState,
  deliverySettings,
  onUpdateMessages,
  onUpdateDeliverySettings,
  onResetRuntimeCounters,
  onPreviewPopup,
  onEditorPageChange,
}) => {
  const [activeTab, setActiveTab] = useState<CategoryTab>('all');
  const [showTimingPanel, setShowTimingPanel] = useState(true);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [showScheduleInDraft, setShowScheduleInDraft] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const draftPreviewUrlRef = useRef<string | null>(null);
  const formRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  draftPreviewUrlRef.current = draft?.imagePreviewUrl ?? null;

  const isPopupEditorOpen = Boolean(draft);
  useEffect(() => {
    onEditorPageChange?.(isPopupEditorOpen);
    rootRef.current?.closest('.overflow-y-auto')?.scrollTo({ top: 0 });
  }, [isPopupEditorOpen, onEditorPageChange]);

  useEffect(() => {
    return () => {
      onEditorPageChange?.(false);
    };
  }, [onEditorPageChange]);

  useEffect(() => {
    return () => {
      if (draftPreviewUrlRef.current) {
        URL.revokeObjectURL(draftPreviewUrlRef.current);
      }
    };
  }, []);

  const revokeDraftPreviewUrl = (url: string | null) => {
    if (url) URL.revokeObjectURL(url);
  };

  // Load existing offline image blob when editing
  useEffect(() => {
    if (
      !draft ||
      !draft.editingId ||
      !draft.hasExistingImage ||
      draft.removeExistingImage ||
      draft.pendingBlob ||
      draft.imagePreviewUrl
    ) {
      return;
    }
    const targetId = draft.editingId;
    let cancelled = false;
    void getPopupImageBlob(targetId).then((blob) => {
      if (cancelled || !blob) return;
      const objUrl = URL.createObjectURL(blob);
      setDraft((curr) => {
        if (!curr || curr.editingId !== targetId || curr.removeExistingImage || curr.pendingBlob) {
          URL.revokeObjectURL(objUrl);
          return curr;
        }
        return { ...curr, imagePreviewUrl: objUrl };
      });
    });
    return () => {
      cancelled = true;
    };
  }, [draft]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  // Re-evaluate timing status cleanly on mount and every 30s
  const [, setClockTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const evaluation = useMemo(
    () => evaluatePopupAutoDelivery(messages, popupState, deliverySettings),
    [messages, popupState, deliverySettings]
  );

  const stats = useMemo(() => {
    const simpleCount = messages.filter((m) => getPopupCategory(m) === 'simple').length;
    const sponsorCount = messages.filter((m) => getPopupCategory(m) === 'sponsor').length;
    const activeAutoCount = messages.filter((m) => m.enabled && m.autoSend).length;
    const visibleCount = messages.filter((m) => m.enabled).length;
    return { total: messages.length, simpleCount, sponsorCount, visibleCount, activeAutoCount };
  }, [messages]);

  const filteredRows = useMemo(() => {
    return messages
      .map((msg, globalIndex) => ({ msg, globalIndex }))
      .filter(({ msg }) => {
        if (activeTab === 'all') return true;
        return getPopupCategory(msg) === activeTab;
      });
  }, [messages, activeTab]);

  const todayKey = getLocalDateKey();
  const todayShows = popupState.dailyPopupDate === todayKey ? popupState.dailyPopupCount : 0;
  const hasRuntimeHistory =
    todayShows > 0 ||
    popupState.lastAutoShownAt !== null ||
    popupState.shownTodayIds.length > 0 ||
    popupState.shownEverIds.length > 0;

  const openNewDraft = (category: PopupCategory) => {
    if (draft?.imagePreviewUrl) revokeDraftPreviewUrl(draft.imagePreviewUrl);
    setFormError(null);
    setShowMoreOptions(false);
    setShowScheduleInDraft(false);
    setDraft(makeEmptyDraft(category));
  };

  const openEditDraft = (msg: BrandPopupMessage) => {
    revokeDraftPreviewUrl(draft?.imagePreviewUrl ?? null);
    setFormError(null);
    setShowMoreOptions(
      Boolean(
        msg.buttonText ||
          msg.hideFooterButton ||
          msg.footerNote ||
          msg.label ||
          (msg.accentTone && msg.accentTone !== 'auto')
      )
    );
    setShowScheduleInDraft(
      Boolean(
        msg.startDate ||
          msg.endDate ||
          msg.startTime ||
          msg.endTime ||
          msg.daysOfWeek.length > 0 ||
          typeof msg.openDelaySeconds === 'number' ||
          (msg.frequency && msg.frequency !== 'always')
      )
    );
    setDraft(makeDraftFromMessage(msg));
  };

  const handleImageFileSelect = async (file: File) => {
    if (!draft) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please select an image file (JPG, PNG, WebP, GIF).');
      return;
    }
    setFormError(null);
    setIsProcessingImage(true);
    try {
      const optimized = await optimizePopupImageBlob(file);
      const nextPreviewUrl = URL.createObjectURL(optimized);
      setDraft((curr) => {
        if (!curr) {
          URL.revokeObjectURL(nextPreviewUrl);
          return null;
        }
        revokeDraftPreviewUrl(curr.imagePreviewUrl);
        return {
          ...curr,
          pendingBlob: optimized,
          removeExistingImage: false,
          imageFileName: file.name,
          imagePreviewUrl: nextPreviewUrl,
        };
      });
    } catch {
      setFormError('Could not load the selected image.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleRemoveDraftImage = () => {
    if (!draft) return;
    revokeDraftPreviewUrl(draft.imagePreviewUrl);
    setDraft({
      ...draft,
      pendingBlob: null,
      removeExistingImage: true,
      imageFileName: undefined,
      imagePreviewUrl: null,
    });
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    setFormError(null);

    const candidate = buildPopupFromDraft(
      draft,
      draft.editingId ?? 'temp',
      messages.length
    );

    if (!hasVisiblePopupContent(candidate)) {
      setFormError('Add at least one detail (text, title, image, offer, code, or tag).');
      return;
    }
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }

    const id = draft.editingId ?? createPopupId();
    try {
      if (draft.pendingBlob) {
        await savePopupImageBlob(id, draft.pendingBlob);
      } else if (draft.removeExistingImage && draft.editingId) {
        await deletePopupImageBlob(id);
      }
    } catch {
      setFormError('Could not save offline image on device storage.');
      return;
    }

    const existingOrder =
      draft.editingId !== null
        ? messages.find((m) => m.id === draft.editingId)?.order ?? messages.length
        : messages.length;
    const nextItem = buildPopupFromDraft(draft, id, existingOrder);

    revokeDraftPreviewUrl(draft.imagePreviewUrl);

    if (draft.editingId) {
      onUpdateMessages(messages.map((m) => (m.id === draft.editingId ? nextItem : m)));
      flashNotice(
        nextItem.category === 'sponsor' ? 'Sponsor popup updated.' : 'Simple popup updated.'
      );
    } else {
      onUpdateMessages([...messages, nextItem]);
      if (activeTab !== 'all' && activeTab !== nextItem.category) {
        setActiveTab(nextItem.category);
      }
      flashNotice(
        nextItem.category === 'sponsor' ? 'Sponsor popup added.' : 'Simple popup added.'
      );
    }
    setDraft(null);
  };

  const handleToggleEnabled = (id: string) => {
    onUpdateMessages(
      messages.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
    );
  };

  const handleToggleAutoSend = (id: string) => {
    onUpdateMessages(
      messages.map((m) => (m.id === id ? { ...m, autoSend: !m.autoSend } : m))
    );
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= messages.length) return;
    const next = messages.slice();
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onUpdateMessages(next.map((m, i) => ({ ...m, order: i })));
  };

  const handleDelete = (id: string) => {
    const next = messages.filter((m) => m.id !== id).map((m, i) => ({ ...m, order: i }));
    onUpdateMessages(next);
    void deletePopupImageBlob(id);
    setConfirmDeleteId(null);
    if (draft?.editingId === id) {
      revokeDraftPreviewUrl(draft.imagePreviewUrl);
      setDraft(null);
    }
    flashNotice('Popup deleted.');
  };

  const handleRestoreDefault = () => {
    onUpdateMessages([createDefaultBrandPopup()]);
    flashNotice('Default welcome popup restored.');
  };

  const toggleDraftWeekday = (dayVal: number) => {
    if (!draft) return;
    const exists = draft.daysOfWeek.includes(dayVal);
    setDraft({
      ...draft,
      daysOfWeek: exists
        ? draft.daysOfWeek.filter((d) => d !== dayVal)
        : [...draft.daysOfWeek, dayVal].sort((a, b) => a - b),
    });
  };

  const toggleGlobalWeekday = (dayVal: number) => {
    const exists = deliverySettings.allowedDays.includes(dayVal);
    onUpdateDeliverySettings({
      ...deliverySettings,
      allowedDays: exists
        ? deliverySettings.allowedDays.filter((d) => d !== dayVal)
        : [...deliverySettings.allowedDays, dayVal].sort((a, b) => a - b),
    });
  };

  const draftPreviewMsg = draft
    ? buildPopupFromDraft(draft, draft.editingId ?? 'draft-preview', 0)
    : null;
  const draftAccentKey = draftPreviewMsg
    ? resolveEffectiveAccentTone(draftPreviewMsg)
    : 'sky';
  const draftAccent = POPUP_ACCENT_STYLES[draftAccentKey];
  const draftHasImage = Boolean(
    draft && (draft.pendingBlob || (draft.hasExistingImage && !draft.removeExistingImage))
  );
  const draftIsSponsor = draft?.category === 'sponsor';

  const closeDraftPage = () => {
    if (draft) revokeDraftPreviewUrl(draft.imagePreviewUrl);
    setDraft(null);
    setFormError(null);
  };

  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImageFileSelect(f);
          e.target.value = '';
        }}
      />

      {!draft && (
        <>
      {/* 1. Header + Dual Category Create Buttons */}
      <section className="rounded-2xl border border-white/12 bg-[rgba(66,66,66,0.6)] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-400/35">
              <MessageSquareText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-extrabold tracking-tight text-white sm:text-lg">
                  Offline Popups Manager
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  100% Offline
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-neutral-300">
                Create Simple or Sponsor popups with only the details you want — nothing is required or fixed.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openNewDraft('simple')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-sky-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Simple Popup
            </button>
            <button
              type="button"
              onClick={() => openNewDraft('sponsor')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-amber-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Sponsor Popup
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-4 grid grid-cols-2 divide-y divide-white/10 rounded-xl border border-white/12 bg-black/20 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-neutral-400">Simple Popups</div>
            <div className="mt-0.5 font-mono-nums text-sm font-bold text-sky-300">
              {stats.simpleCount}
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-neutral-400">Sponsor Popups</div>
            <div className="mt-0.5 font-mono-nums text-sm font-bold text-amber-300">
              {stats.sponsorCount}
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-neutral-400">Active / Auto</div>
            <div className="mt-0.5 font-mono-nums text-sm font-bold text-white">
              {stats.visibleCount} / {stats.activeAutoCount}
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-neutral-400">Shown Today</div>
            <div className="mt-0.5 font-mono-nums text-sm font-bold text-emerald-300">
              {todayShows} / {deliverySettings.maxDailyAutoShows === 0 ? '∞' : deliverySettings.maxDailyAutoShows}
            </div>
          </div>
        </div>

        {/* Live "Will Open / Won't Open" Decision Banner */}
        <div
          className={`mt-4 rounded-xl border p-3.5 ${
            evaluation.willOpen
              ? 'border-emerald-400/40 bg-emerald-500/10'
              : 'border-amber-400/35 bg-amber-500/10'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide ${
                    evaluation.willOpen
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : 'bg-amber-500/25 text-amber-200'
                  }`}
                >
                  {evaluation.willOpen ? 'Will Open Now' : evaluation.headline}
                </span>
                <span className="text-[11px] font-semibold text-neutral-300">
                  Fresh App Open status (100% offline &amp; online)
                </span>
              </div>
              <p className="mt-1.5 text-xs font-medium text-white">
                {evaluation.reason}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {evaluation.selectedPopup && (
                <button
                  type="button"
                  onClick={() => onPreviewPopup(evaluation.selectedPopup!)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-white px-3 text-[11px] font-bold text-black hover:bg-neutral-200 cursor-pointer"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  Preview Next
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowTimingPanel((v) => !v)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/20 bg-black/30 px-3 text-[11px] font-semibold text-white hover:bg-black/50 cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                {showTimingPanel ? 'Hide Timing' : 'Edit Timing'}
                {showTimingPanel ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* 4-point transparent check strip */}
          <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {evaluation.checks.map((chk) => (
              <div
                key={chk.id}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/25 px-2.5 py-1.5 text-[11px]"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    chk.passed
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'bg-red-500/25 text-red-300'
                  }`}
                >
                  {chk.passed ? <Check className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />}
                </span>
                <div className="min-w-0 truncate">
                  <span className="font-semibold text-neutral-300">{chk.label}: </span>
                  <span className={chk.passed ? 'text-white' : 'text-amber-200'}>
                    {chk.detail}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* App-Open & Global Timing Controls */}
        {showTimingPanel && (
          <div className="mt-3 space-y-3.5 rounded-xl border border-white/12 bg-black/25 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDeliverySettings({
                      ...deliverySettings,
                      autoSendEnabled: !deliverySettings.autoSendEnabled,
                    })
                  }
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer ${
                    deliverySettings.autoSendEnabled
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-white/15 bg-black/30 text-neutral-200'
                  }`}
                >
                  {deliverySettings.autoSendEnabled ? (
                    <>
                      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                      Auto-Open on Launch: ON
                    </>
                  ) : (
                    <>
                      <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Auto-Open on Launch: OFF
                    </>
                  )}
                </button>

                {hasRuntimeHistory && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetRuntimeCounters();
                      flashNotice('Today’s count, cooldown & seen history reset.');
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 text-[11px] font-semibold text-neutral-200 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset Limits
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2 text-[11px] font-semibold text-neutral-300">
                <span>Which popup first</span>
                <select
                  value={deliverySettings.priorityMode}
                  onChange={(e) =>
                    onUpdateDeliverySettings({
                      ...deliverySettings,
                      priorityMode: e.target.value as PopupPriorityMode,
                    })
                  }
                  className="min-h-[34px] rounded-lg border border-white/15 bg-neutral-900 px-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  {POPUP_PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-neutral-900 text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 md:grid-cols-3">
              {/* Open Delay after BHARTEA Home Screen loads */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-200">
                  <span>Open Delay (after App opens)</span>
                  <span className="font-mono-nums text-emerald-300">
                    {formatDelayLabel(deliverySettings.openDelaySeconds)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {DELAY_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() =>
                        onUpdateDeliverySettings({
                          ...deliverySettings,
                          openDelaySeconds: p.value,
                        })
                      }
                      className={`min-h-[30px] rounded-lg border px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                        deliverySettings.openDelaySeconds === p.value
                          ? 'border-emerald-400 bg-emerald-600 text-white'
                          : 'border-white/12 bg-black/30 text-neutral-300 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={deliverySettings.openDelaySeconds}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      onUpdateDeliverySettings({
                        ...deliverySettings,
                        openDelaySeconds: Number.isFinite(n)
                          ? Math.min(60, Math.max(0, Math.floor(n)))
                          : 0,
                      });
                    }}
                    aria-label="Custom delay seconds"
                    className="min-h-[30px] w-14 rounded-lg border border-white/15 bg-black/40 px-2 text-center font-mono-nums text-xs font-bold text-white"
                  />
                </div>
              </div>

              {/* Daily Limit (0 = Unlimited) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-200">
                  <span>Per Day Limit (Ek din mein kitni baar)</span>
                  <span className="font-mono-nums text-sky-300">
                    {deliverySettings.maxDailyAutoShows === 0
                      ? 'Unlimited'
                      : `${deliverySettings.maxDailyAutoShows}x / day`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {DAILY_LIMIT_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() =>
                        onUpdateDeliverySettings({
                          ...deliverySettings,
                          maxDailyAutoShows: p.value,
                        })
                      }
                      className={`min-h-[30px] rounded-lg border px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                        deliverySettings.maxDailyAutoShows === p.value
                          ? 'border-sky-400 bg-sky-600 text-white'
                          : 'border-white/12 bg-black/30 text-neutral-300 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={deliverySettings.maxDailyAutoShows}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      onUpdateDeliverySettings({
                        ...deliverySettings,
                        maxDailyAutoShows: Number.isFinite(n)
                          ? Math.min(99, Math.max(0, Math.floor(n)))
                          : 0,
                      });
                    }}
                    aria-label="Custom daily limit (0 means unlimited)"
                    className="min-h-[30px] w-14 rounded-lg border border-white/15 bg-black/40 px-2 text-center font-mono-nums text-xs font-bold text-white"
                  />
                </div>
              </div>

              {/* Cooldown Gap */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-200">
                  <span>Gap Between Opens</span>
                  <span className="font-mono-nums text-amber-300">
                    {formatCooldownLabel(deliverySettings.cooldownMinutes)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {COOLDOWN_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() =>
                        onUpdateDeliverySettings({
                          ...deliverySettings,
                          cooldownMinutes: p.value,
                        })
                      }
                      className={`min-h-[30px] rounded-lg border px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                        deliverySettings.cooldownMinutes === p.value
                          ? 'border-amber-400 bg-amber-600 text-white'
                          : 'border-white/12 bg-black/30 text-neutral-300 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={1440}
                    value={deliverySettings.cooldownMinutes}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      onUpdateDeliverySettings({
                        ...deliverySettings,
                        cooldownMinutes: Number.isFinite(n)
                          ? Math.min(1440, Math.max(0, Math.floor(n)))
                          : 0,
                      });
                    }}
                    aria-label="Custom cooldown minutes"
                    className="min-h-[30px] w-14 rounded-lg border border-white/15 bg-black/40 px-2 text-center font-mono-nums text-xs font-bold text-white"
                  />
                </div>
              </div>
            </div>

            {/* Optional Global Allowed Time Window & Weekdays */}
            <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex min-h-[32px] items-center gap-2 text-xs font-semibold text-neutral-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deliverySettings.quietHoursEnabled}
                    onChange={(e) =>
                      onUpdateDeliverySettings({
                        ...deliverySettings,
                        quietHoursEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-amber-500"
                  />
                  <span>Only open during specific hours (optional)</span>
                </label>

                {deliverySettings.quietHoursEnabled && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                    <input
                      type="time"
                      value={deliverySettings.allowedStartTime}
                      onChange={(e) =>
                        onUpdateDeliverySettings({
                          ...deliverySettings,
                          allowedStartTime: e.target.value,
                        })
                      }
                      className="min-h-[32px] rounded-lg border border-white/15 bg-black/40 px-2 font-mono-nums text-xs font-semibold text-white"
                    />
                    <span className="text-[11px] text-neutral-400">to</span>
                    <input
                      type="time"
                      value={deliverySettings.allowedEndTime}
                      onChange={(e) =>
                        onUpdateDeliverySettings({
                          ...deliverySettings,
                          allowedEndTime: e.target.value,
                        })
                      }
                      className="min-h-[32px] rounded-lg border border-white/15 bg-black/40 px-2 font-mono-nums text-xs font-semibold text-white"
                    />
                    <span className="text-[10px] text-neutral-400">
                      ({formatTime12h(deliverySettings.allowedStartTime)} – {formatTime12h(deliverySettings.allowedEndTime)})
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-semibold text-neutral-300">
                  Allowed Days:
                </span>
                {WEEKDAY_OPTIONS.map((w) => {
                  const selected = deliverySettings.allowedDays.includes(w.value);
                  return (
                    <button
                      key={w.value}
                      type="button"
                      onClick={() => toggleGlobalWeekday(w.value)}
                      className={`min-h-[28px] rounded-lg border px-2 text-[10px] font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'border-amber-400 bg-amber-600 text-white'
                          : 'border-white/12 bg-black/30 text-neutral-300 hover:text-white'
                      }`}
                    >
                      {w.short}
                    </button>
                  );
                })}
                {deliverySettings.allowedDays.length === 0 ? (
                  <span className="ml-1 text-[10px] text-neutral-400">(Every day)</span>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDeliverySettings({ ...deliverySettings, allowedDays: [] })
                    }
                    className="ml-1 text-[10px] font-bold text-amber-300 underline cursor-pointer"
                  >
                    Every day
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {notice && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-200">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
      </section>
        </>
      )}

      {/* 2. Dedicated Full-Page Create / Edit Screen (Admin Only) */}
      {draft && draftPreviewMsg && (
        <section
          ref={formRef}
          aria-label={draft.editingId ? 'Edit Popup Page' : 'Create Popup Page'}
          className="flex flex-col gap-4 pb-8"
        >
          {/* Sticky Top Back/Save Page Header */}
          <header
            className={`sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border bg-[#1f1f1f]/95 px-3.5 py-3 shadow-lg backdrop-blur-md sm:px-4 ${
              draftIsSponsor ? 'border-amber-400/45' : 'border-sky-400/45'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={closeDraftPage}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-bold text-white transition-colors hover:bg-white/10 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Popups</span>
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-display text-sm font-extrabold text-white sm:text-base">
                    {draft.editingId
                      ? 'Edit Popup Message'
                      : draftIsSponsor
                        ? 'New Sponsor Popup'
                        : 'New Simple Popup'}
                  </span>
                  <span className="hidden rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-amber-300 sm:inline">
                    Admin Only
                  </span>
                </div>
                <p className="truncate text-[10px] text-neutral-400">
                  Users cannot see this page — all fields are optional
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleSaveDraft()}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition-colors cursor-pointer ${
                draftIsSponsor
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-sky-600 hover:bg-sky-700'
              }`}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{draft.editingId ? 'Save Changes' : 'Save Popup'}</span>
            </button>
          </header>

          <div
            className={`rounded-2xl border bg-[rgba(66,66,66,0.6)] p-4 sm:p-5 ${
              draftIsSponsor ? 'border-amber-400/40' : 'border-sky-400/40'
            }`}
          >
          {/* Category Switcher Header */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-white/15 bg-black/35 p-1">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, category: 'simple' })}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                    !draftIsSponsor ? 'bg-sky-600 text-white' : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                  Simple Popup
                </button>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, category: 'sponsor' })}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                    draftIsSponsor ? 'bg-amber-600 text-white' : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Sponsor Popup
                </button>
              </div>
              <span className="text-[11px] text-neutral-300">
                All fields are optional — fill only what you need.
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                revokeDraftPreviewUrl(draft.imagePreviewUrl);
                setDraft(null);
                setFormError(null);
              }}
              aria-label="Close form"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-black/30 text-neutral-200 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Minimal Optional Inputs */}
            <div className="space-y-3 lg:col-span-7">
              {draftIsSponsor ? (
                <div className="space-y-3 rounded-xl border border-amber-400/25 bg-amber-500/8 p-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-200">
                        Sponsor / Brand Name <span className="font-normal text-neutral-400">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={draft.sponsorName}
                        onChange={(e) => setDraft({ ...draft, sponsorName: e.target.value })}
                        placeholder="e.g. Acme Academy"
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs font-medium text-white placeholder:text-neutral-400 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-200">
                        Top Tag / Badge <span className="font-normal text-neutral-400">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={draft.sponsorBadge}
                        onChange={(e) => setDraft({ ...draft, sponsorBadge: e.target.value })}
                        placeholder={`e.g. ${DEFAULT_SPONSOR_BADGE}, Cash Voucher, Offer`}
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs font-medium text-white placeholder:text-neutral-400 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-200">
                        Offer Highlight <span className="font-normal text-neutral-400">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={draft.highlightText}
                        onChange={(e) => setDraft({ ...draft, highlightText: e.target.value })}
                        placeholder="e.g. Flat 25% OFF Today"
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs font-medium text-white placeholder:text-neutral-400 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-200">
                        Promo / Coupon Code <span className="font-normal text-neutral-400">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={draft.couponCode}
                        onChange={(e) => setDraft({ ...draft, couponCode: e.target.value })}
                        placeholder="e.g. SAVE25"
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 font-mono text-xs font-bold uppercase text-white placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-neutral-400 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-200">
                      Headline Title <span className="font-normal text-neutral-400">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={draft.headerTitle}
                      onChange={(e) => setDraft({ ...draft, headerTitle: e.target.value })}
                      placeholder="Leave blank for clean minimal card"
                      className="mt-1 min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs font-medium text-white placeholder:text-neutral-400 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-sky-400/25 bg-sky-500/8 p-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-200">
                        Heading / Title <span className="font-normal text-neutral-400">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={draft.headerTitle}
                        onChange={(e) => setDraft({ ...draft, headerTitle: e.target.value })}
                        placeholder={`e.g. ${DEFAULT_POPUP_HEADER_TITLE} or Notice`}
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs font-medium text-white placeholder:text-neutral-400 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-200">
                        Top Tag / Label <span className="font-normal text-neutral-400">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={draft.sponsorBadge}
                        onChange={(e) => setDraft({ ...draft, sponsorBadge: e.target.value })}
                        placeholder="e.g. Update, Tip, Reminder"
                        className="mt-1 min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs font-medium text-white placeholder:text-neutral-400 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Message Text (Optional) */}
              <div>
                <label className="block text-[11px] font-semibold text-neutral-200">
                  Message Text <span className="font-normal text-neutral-400">(optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={draft.text}
                  onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                  placeholder={
                    draftIsSponsor
                      ? 'Short offer details or description (leave blank if image-only)...'
                      : `e.g. ${DEFAULT_POPUP_TEXT}`
                  }
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-xs font-medium leading-relaxed text-white placeholder:text-neutral-400 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Offline Image Upload (Optional) */}
              <div className="rounded-xl border border-white/12 bg-black/25 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ImagePlus className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-bold text-white">
                        Offline Image <span className="font-normal text-neutral-400">(optional)</span>
                      </div>
                      <div className="text-[10px] text-neutral-400">
                        Saved locally on device — works with zero internet.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isProcessingImage}
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      {isProcessingImage
                        ? 'Saving...'
                        : draftHasImage
                          ? 'Change'
                          : 'Upload'}
                    </button>
                    {draftHasImage && (
                      <button
                        type="button"
                        onClick={handleRemoveDraftImage}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-400/35 bg-red-500/15 px-2.5 text-[11px] font-semibold text-red-300 hover:bg-red-500/25 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {draft.imageFileName && draftHasImage && (
                  <p className="mt-2 truncate text-[10px] font-medium text-emerald-300">
                    Saved offline: {draft.imageFileName}
                  </p>
                )}
              </div>

              {/* Optional Styling, Button & Notes Accordion */}
              <div className="rounded-xl border border-white/12 bg-black/25">
                <button
                  type="button"
                  onClick={() => setShowMoreOptions((v) => !v)}
                  className="flex min-h-[40px] w-full items-center justify-between gap-2 px-3 text-left text-xs font-bold text-white cursor-pointer"
                >
                  <span>More Optional Details (Button, Note, Color)</span>
                  {showMoreOptions ? (
                    <ChevronUp className="h-4 w-4 text-neutral-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-neutral-400" />
                  )}
                </button>

                {showMoreOptions && (
                  <div className="space-y-3 border-t border-white/10 p-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-neutral-300">
                          Admin Internal Name (optional)
                        </label>
                        <input
                          type="text"
                          value={draft.label}
                          onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                          placeholder="Auto-named if blank"
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-neutral-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-neutral-300">
                          Button Text (optional)
                        </label>
                        <input
                          type="text"
                          disabled={draft.hideFooterButton}
                          value={draft.buttonText}
                          onChange={(e) => setDraft({ ...draft, buttonText: e.target.value })}
                          placeholder="Default: Close"
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-neutral-500 disabled:opacity-45"
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-[11px] font-medium text-neutral-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.hideFooterButton}
                        onChange={(e) =>
                          setDraft({ ...draft, hideFooterButton: e.target.checked })
                        }
                        className="h-3.5 w-3.5 accent-amber-500"
                      />
                      <span>Hide bottom button (close via top X or tap outside)</span>
                    </label>

                    <div>
                      <label className="block text-[10px] font-semibold text-neutral-300">
                        Small Footer Note / Terms (optional)
                      </label>
                      <input
                        type="text"
                        value={draft.footerNote}
                        onChange={(e) => setDraft({ ...draft, footerNote: e.target.value })}
                        placeholder="e.g. Valid till Sunday · Offline info"
                        className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-neutral-500"
                      />
                    </div>

                    {!draftIsSponsor && (
                      <div>
                        <label className="block text-[10px] font-semibold text-neutral-300">
                          Highlight Line (optional)
                        </label>
                        <input
                          type="text"
                          value={draft.highlightText}
                          onChange={(e) => setDraft({ ...draft, highlightText: e.target.value })}
                          placeholder="Short bold line above message"
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2.5 text-xs text-white placeholder:text-neutral-500"
                        />
                      </div>
                    )}

                    <div>
                      <span className="block text-[10px] font-semibold text-neutral-300">
                        Color Theme
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {POPUP_ACCENT_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setDraft({ ...draft, accentTone: opt.value })}
                            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                              draft.accentTone === opt.value
                                ? 'border-white bg-white/15 text-white'
                                : 'border-white/12 bg-black/30 text-neutral-300 hover:text-white'
                            }`}
                          >
                            <span className={`h-2.5 w-2.5 rounded-full ${opt.swatchClass}`} />
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Per-Popup Timing & Schedule (All Optional) */}
              <div className="rounded-xl border border-white/12 bg-black/25">
                <button
                  type="button"
                  onClick={() => setShowScheduleInDraft((v) => !v)}
                  className="flex min-h-[40px] w-full items-center justify-between gap-2 px-3 text-left text-xs font-bold text-white cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    When to Open &amp; Close (Optional)
                  </span>
                  {showScheduleInDraft ? (
                    <ChevronUp className="h-4 w-4 text-neutral-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-neutral-400" />
                  )}
                </button>

                {showScheduleInDraft && (
                  <div className="space-y-3 border-t border-white/10 p-3">
                    {/* Auto-Close Timer (Presets + Custom) */}
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-semibold text-neutral-300">
                        <span>Auto-Close After</span>
                        <span className="text-white">
                          {draft.autoCloseSeconds === 0
                            ? 'Stay open (manual close)'
                            : `${draft.autoCloseSeconds} seconds`}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {AUTOCLOSE_PRESETS.map((p) => (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => setDraft({ ...draft, autoCloseSeconds: p.value })}
                            className={`min-h-[30px] rounded-lg border px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                              draft.autoCloseSeconds === p.value
                                ? 'border-amber-400 bg-amber-600 text-white'
                                : 'border-white/12 bg-black/35 text-neutral-300 hover:text-white'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={0}
                          max={120}
                          value={draft.autoCloseSeconds}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            setDraft({
                              ...draft,
                              autoCloseSeconds: Number.isFinite(n)
                                ? Math.min(120, Math.max(0, Math.floor(n)))
                                : 0,
                            });
                          }}
                          aria-label="Custom auto close seconds"
                          className="min-h-[30px] w-14 rounded-lg border border-white/15 bg-black/40 px-2 text-center font-mono-nums text-xs font-bold text-white"
                        />
                      </div>
                    </div>

                    {/* Home Open Delay Override + Frequency */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-neutral-300">
                          Delay Override (sec, blank = global {deliverySettings.openDelaySeconds}s)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={draft.openDelayInput}
                          onChange={(e) => setDraft({ ...draft, openDelayInput: e.target.value })}
                          placeholder={`Global (${deliverySettings.openDelaySeconds}s)`}
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2.5 font-mono-nums text-xs text-white placeholder:font-sans placeholder:text-neutral-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-neutral-300">
                          Repeat Rule
                        </label>
                        <select
                          value={draft.frequency}
                          onChange={(e) =>
                            setDraft({ ...draft, frequency: e.target.value as PopupFrequency })
                          }
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-neutral-900 px-2.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          {POPUP_FREQUENCY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-neutral-900">
                              {opt.label} — {opt.hint}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-[10px] font-semibold text-neutral-300">
                        Start Date
                        <input
                          type="date"
                          value={draft.startDate}
                          onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2 text-xs text-white"
                        />
                      </label>
                      <label className="block text-[10px] font-semibold text-neutral-300">
                        End Date
                        <input
                          type="date"
                          value={draft.endDate}
                          onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2 text-xs text-white"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-[10px] font-semibold text-neutral-300">
                        Start Time
                        <input
                          type="time"
                          value={draft.startTime}
                          onChange={(e) => setDraft({ ...draft, startTime: e.target.value })}
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2 text-xs text-white"
                        />
                      </label>
                      <label className="block text-[10px] font-semibold text-neutral-300">
                        End Time
                        <input
                          type="time"
                          value={draft.endTime}
                          onChange={(e) => setDraft({ ...draft, endTime: e.target.value })}
                          className="mt-1 min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-2 text-xs text-white"
                        />
                      </label>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold text-neutral-300">
                        <span>Weekdays (blank = every day)</span>
                        {(draft.startDate ||
                          draft.endDate ||
                          draft.startTime ||
                          draft.endTime ||
                          draft.daysOfWeek.length > 0 ||
                          draft.openDelayInput !== '' ||
                          draft.frequency !== 'always') && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                openDelayInput: '',
                                frequency: 'always',
                                startDate: '',
                                endDate: '',
                                startTime: '',
                                endTime: '',
                                daysOfWeek: [],
                              })
                            }
                            className="font-bold text-amber-300 underline cursor-pointer"
                          >
                            Clear Schedule
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {WEEKDAY_OPTIONS.map((w) => {
                          const selected = draft.daysOfWeek.includes(w.value);
                          return (
                            <button
                              key={w.value}
                              type="button"
                              onClick={() => toggleDraftWeekday(w.value)}
                              className={`min-h-[28px] rounded-lg border px-2 text-[10px] font-bold transition-colors cursor-pointer ${
                                selected
                                  ? 'border-amber-400 bg-amber-600 text-white'
                                  : 'border-white/12 bg-black/35 text-neutral-300 hover:text-white'
                              }`}
                            >
                              {w.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                <div className="border-t border-white/10 px-3 py-2 text-[11px] text-neutral-300">
                  {getPopupTimingRuleSentence(draftPreviewMsg, deliverySettings)}
                </div>
              </div>
            </div>

            {/* Right: Accurate Live Card Preview & Save */}
            <div className="flex flex-col gap-3 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-neutral-200">
                    Live Popup Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => onPreviewPopup(draftPreviewMsg, draft.imagePreviewUrl)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:underline cursor-pointer"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    Full Preview
                  </button>
                </div>

                {/* Mirrors BrandPopupModal exact optional-only layout */}
                <div className="relative mt-1.5 overflow-hidden rounded-2xl border border-white/15 bg-[#1e1e1e] shadow-lg">
                  {draftPreviewMsg.sponsorBadge && (
                    <div
                      className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 ${draftAccent.strip}`}
                    >
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${draftAccent.badge}`}
                      >
                        {draftIsSponsor ? (
                          <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                        )}
                        {draftPreviewMsg.sponsorBadge}
                      </span>
                      <X className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                    </div>
                  )}

                  {(draftPreviewMsg.headerTitle || draftPreviewMsg.sponsorName) && (
                    <div className="flex items-start justify-between gap-2 border-b border-white/10 px-4 py-3">
                      <div className="min-w-0">
                        {draftPreviewMsg.sponsorName && (
                          <div
                            className={`truncate text-[10px] font-bold uppercase tracking-wider ${draftAccent.sponsorText}`}
                          >
                            {draftPreviewMsg.sponsorName}
                          </div>
                        )}
                        {draftPreviewMsg.headerTitle && (
                          <div className="truncate font-display text-sm font-extrabold text-white">
                            {draftPreviewMsg.headerTitle}
                          </div>
                        )}
                      </div>
                      {!draftPreviewMsg.sponsorBadge && (
                        <X className="h-3.5 w-3.5 shrink-0 text-neutral-400" aria-hidden="true" />
                      )}
                    </div>
                  )}

                  <div className="flex min-h-[120px] flex-col items-center justify-center gap-2.5 px-4 py-4 text-center">
                    {!hasVisiblePopupContent(draftPreviewMsg) ? (
                      <p className="text-[11px] text-neutral-400">
                        Start typing any field or upload an image to preview your popup.
                      </p>
                    ) : (
                      <>
                        {draft.imagePreviewUrl && (
                          <img
                            src={draft.imagePreviewUrl}
                            alt="Preview"
                            className="max-h-[150px] w-full rounded-xl bg-black/35 object-contain"
                          />
                        )}
                        {draftPreviewMsg.highlightText && (
                          <p
                            className={`font-display text-base font-extrabold leading-tight ${draftAccent.highlight}`}
                          >
                            {draftPreviewMsg.highlightText}
                          </p>
                        )}
                        {draftPreviewMsg.couponCode && (
                          <div
                            className={`inline-flex items-center gap-2 rounded-lg border border-dashed px-3 py-1.5 ${draftAccent.couponBorder}`}
                          >
                            <span className="font-mono text-xs font-extrabold uppercase tracking-widest">
                              {draftPreviewMsg.couponCode}
                            </span>
                            <Copy className="h-3 w-3 opacity-80" aria-hidden="true" />
                          </div>
                        )}
                        {draftPreviewMsg.text.trim() && (
                          <p className="whitespace-pre-line font-display text-xs font-medium leading-relaxed text-neutral-100">
                            {draftPreviewMsg.text.trim()}
                          </p>
                        )}
                        {draftPreviewMsg.footerNote && (
                          <p className="text-[10px] text-neutral-400">
                            {draftPreviewMsg.footerNote}
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  {!draftPreviewMsg.hideFooterButton && (
                    <div className="border-t border-white/10 px-4 py-2.5">
                      <div
                        className={`flex min-h-[34px] w-full items-center justify-center rounded-xl text-[11px] font-bold ${
                          draftIsSponsor || draft.accentTone !== 'auto'
                            ? draftAccent.button
                            : 'bg-[#f0f0f0] text-[#141414]'
                        }`}
                      >
                        {draftPreviewMsg.buttonText || 'Close'}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-black/25 px-3 py-2 text-xs font-semibold text-neutral-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                  className="h-4 w-4 accent-emerald-500"
                />
                <span>Active (Visible to Users)</span>
              </label>

              <label className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-black/25 px-3 py-2 text-xs font-semibold text-neutral-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.autoSend}
                  onChange={(e) => setDraft({ ...draft, autoSend: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
                <span>Auto-Open on BHARTEA Home</span>
              </label>

              {formError && (
                <p className="rounded-lg border border-red-400/40 bg-red-950/50 px-3 py-2 text-[11px] font-semibold text-red-300">
                  {formError}
                </p>
              )}

              <div className="mt-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveDraft()}
                  className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition-colors cursor-pointer ${
                    draftIsSponsor
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-sky-600 hover:bg-sky-700'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {draft.editingId
                    ? 'Save Changes'
                    : draftIsSponsor
                      ? 'Save Sponsor Popup'
                      : 'Save Simple Popup'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    revokeDraftPreviewUrl(draft.imagePreviewUrl);
                    setDraft(null);
                    setFormError(null);
                  }}
                  className="min-h-[42px] rounded-xl border border-white/15 bg-black/30 px-3.5 text-xs font-semibold text-neutral-200 hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
          </div>
        </section>
      )}

      {!draft && (
        <>
      {/* 3. Categorized Tabs & List */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Popup categories"
          className="inline-flex rounded-xl border border-white/12 bg-[rgba(66,66,66,0.6)] p-1"
        >
          {(
            [
              { id: 'all', label: `All (${stats.total})` },
              { id: 'simple', label: `Simple (${stats.simpleCount})` },
              { id: 'sponsor', label: `Sponsor (${stats.sponsorCount})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? tab.id === 'sponsor'
                      ? 'bg-amber-600 text-white'
                      : tab.id === 'simple'
                        ? 'bg-sky-600 text-white'
                        : 'bg-white text-black'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {filteredRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/20 bg-[rgba(66,66,66,0.6)] px-6 py-10 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-amber-400/80" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-white">
            {activeTab === 'sponsor'
              ? 'No sponsor popups yet'
              : activeTab === 'simple'
                ? 'No simple popups yet'
                : 'No offline popups yet'}
          </p>
          <p className="mt-1 text-xs text-neutral-300">
            Create one with just a single line, an image, or a full offer — every field is optional.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {activeTab !== 'sponsor' && (
              <button
                type="button"
                onClick={() => openNewDraft('simple')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Simple Popup
              </button>
            )}
            {activeTab !== 'simple' && (
              <button
                type="button"
                onClick={() => openNewDraft('sponsor')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Sponsor Popup
              </button>
            )}
            {messages.length === 0 && (
              <button
                type="button"
                onClick={handleRestoreDefault}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Restore Welcome
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredRows.map(({ msg, globalIndex }) => {
            const category = getPopupCategory(msg);
            const isSponsor = category === 'sponsor';
            const status = evaluateSinglePopupStatus(
              msg,
              popupState,
              deliverySettings,
              evaluation.selectedPopup?.id ?? null
            );

            return (
              <div
                key={msg.id}
                className={`rounded-2xl border bg-[rgba(66,66,66,0.6)] p-3.5 transition-colors sm:p-4 ${
                  status.state === 'next'
                    ? 'border-emerald-400/60'
                    : msg.enabled
                      ? isSponsor
                        ? 'border-amber-400/25'
                        : 'border-white/12'
                      : 'border-white/10 opacity-70'
                }`}
              >
                <div className="flex items-start gap-3">
                  <SavedPopupThumbnail msg={msg} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          isSponsor
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {isSponsor ? 'Sponsor' : 'Simple'}
                      </span>
                      <h3 className="truncate font-display text-sm font-extrabold text-white">
                        {getPopupDisplayLabel(msg)}
                      </h3>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          status.state === 'next'
                            ? 'bg-emerald-600 text-white'
                            : status.state === 'eligible'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : status.state === 'manual'
                                ? 'bg-white/10 text-neutral-200'
                                : 'bg-orange-500/20 text-orange-300'
                        }`}
                      >
                        {status.label}
                      </span>
                      {msg.hasImage && (
                        <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-200">
                          Image
                        </span>
                      )}
                      {msg.couponCode && (
                        <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-200">
                          {msg.couponCode}
                        </span>
                      )}
                    </div>

                    {msg.highlightText && (
                      <div className="mt-1 text-xs font-bold text-amber-200">
                        {msg.highlightText}
                      </div>
                    )}

                    {msg.text.trim() && (
                      <p className="mt-1 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-neutral-200">
                        {msg.text}
                      </p>
                    )}

                    <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-medium text-neutral-300">
                      <CalendarDays className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{getPopupTimingRuleSentence(msg, deliverySettings)}</span>
                    </div>
                  </div>
                </div>

                {/* Card Controls */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPreviewPopup(msg)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/15 bg-black/25 px-2.5 text-[11px] font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditDraft(msg)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/15 bg-black/25 px-2.5 text-[11px] font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAutoSend(msg.id)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/15 bg-black/25 px-2.5 text-[11px] font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    {msg.autoSend ? (
                      <>
                        <BellOff className="h-3 w-3" aria-hidden="true" />
                        Auto Off
                      </>
                    ) : (
                      <>
                        <Bell className="h-3 w-3" aria-hidden="true" />
                        Auto On
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleEnabled(msg.id)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-white/15 bg-black/25 px-2.5 text-[11px] font-semibold text-white hover:bg-white/10 cursor-pointer"
                  >
                    {msg.enabled ? (
                      <>
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                        Hide
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" aria-hidden="true" />
                        Show
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={globalIndex <= 0}
                    onClick={() => handleMove(globalIndex, -1)}
                    aria-label="Move up"
                    className="flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-white/15 bg-black/25 text-white hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={globalIndex >= messages.length - 1}
                    onClick={() => handleMove(globalIndex, 1)}
                    aria-label="Move down"
                    className="flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-white/15 bg-black/25 text-white hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  {confirmDeleteId === msg.id ? (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(msg.id)}
                        className="min-h-[30px] rounded-lg bg-red-600 px-2.5 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[30px] rounded-lg border border-white/15 bg-black/30 px-2 text-[11px] font-semibold text-neutral-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(msg.id)}
                      aria-label="Delete popup"
                      className="ml-auto flex h-[30px] w-[30px] items-center justify-center rounded-lg border border-red-400/35 bg-black/25 text-red-400 hover:bg-red-950/50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
};
