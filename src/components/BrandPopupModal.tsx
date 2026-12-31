import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BadgeCheck, Check, Copy, Tag, X } from 'lucide-react';
import {
  getPopupCategory,
  getPopupImageBlob,
  resolveEffectiveAccentTone,
  type BrandPopupMessage,
  type PopupAccentTone,
} from '../utils/brandPopupStore';

const BRAND_POPUP_ENTER_MS = 460;
const BRAND_POPUP_EXIT_MS = 480;

export interface AccentStyleSet {
  strip: string;
  badge: string;
  highlight: string;
  couponBorder: string;
  button: string;
  progress: string;
  sponsorText: string;
}

export const POPUP_ACCENT_STYLES: Record<Exclude<PopupAccentTone, 'auto'>, AccentStyleSet> = {
  amber: {
    strip:
      'border-amber-500/25 bg-gradient-to-r from-amber-500/18 via-amber-400/10 to-transparent dark:border-amber-400/25 dark:from-amber-500/25 dark:via-amber-400/10',
    badge:
      'bg-amber-500/20 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200',
    highlight: 'text-amber-700 dark:text-amber-300',
    couponBorder:
      'border-amber-500/45 bg-amber-500/10 text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/12 dark:text-amber-200',
    button:
      'bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-neutral-950 dark:hover:bg-amber-400',
    progress: 'bg-amber-500',
    sponsorText: 'text-amber-700 dark:text-amber-300',
  },
  sky: {
    strip:
      'border-sky-500/25 bg-gradient-to-r from-sky-500/18 via-sky-400/10 to-transparent dark:border-sky-400/25 dark:from-sky-500/25 dark:via-sky-400/10',
    badge: 'bg-sky-500/20 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200',
    highlight: 'text-sky-700 dark:text-sky-300',
    couponBorder:
      'border-sky-500/45 bg-sky-500/10 text-sky-900 dark:border-sky-400/40 dark:bg-sky-500/12 dark:text-sky-200',
    button:
      'bg-sky-600 text-white hover:bg-sky-700 dark:bg-sky-500 dark:text-neutral-950 dark:hover:bg-sky-400',
    progress: 'bg-sky-500',
    sponsorText: 'text-sky-700 dark:text-sky-300',
  },
  emerald: {
    strip:
      'border-emerald-500/25 bg-gradient-to-r from-emerald-500/18 via-emerald-400/10 to-transparent dark:border-emerald-400/25 dark:from-emerald-500/25 dark:via-emerald-400/10',
    badge:
      'bg-emerald-500/20 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200',
    highlight: 'text-emerald-700 dark:text-emerald-300',
    couponBorder:
      'border-emerald-500/45 bg-emerald-500/10 text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-500/12 dark:text-emerald-200',
    button:
      'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-neutral-950 dark:hover:bg-emerald-400',
    progress: 'bg-emerald-500',
    sponsorText: 'text-emerald-700 dark:text-emerald-300',
  },
  rose: {
    strip:
      'border-rose-500/25 bg-gradient-to-r from-rose-500/18 via-rose-400/10 to-transparent dark:border-rose-400/25 dark:from-rose-500/25 dark:via-rose-400/10',
    badge: 'bg-rose-500/20 text-rose-800 dark:bg-rose-400/20 dark:text-rose-200',
    highlight: 'text-rose-700 dark:text-rose-300',
    couponBorder:
      'border-rose-500/45 bg-rose-500/10 text-rose-900 dark:border-rose-400/40 dark:bg-rose-500/12 dark:text-rose-200',
    button:
      'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500 dark:text-neutral-950 dark:hover:bg-rose-400',
    progress: 'bg-rose-500',
    sponsorText: 'text-rose-700 dark:text-rose-300',
  },
  neutral: {
    strip:
      'border-black/10 bg-neutral-100/80 dark:border-white/10 dark:bg-white/5',
    badge:
      'bg-neutral-900/10 text-neutral-800 dark:bg-white/15 dark:text-neutral-100',
    highlight: 'text-neutral-900 dark:text-white',
    couponBorder:
      'border-neutral-400/60 bg-neutral-100 text-neutral-900 dark:border-white/25 dark:bg-white/10 dark:text-white',
    button:
      'bg-[#3c3c3c] text-white hover:bg-[#2a2a2a] dark:bg-[#f0f0f0] dark:text-[#141414] dark:hover:bg-white',
    progress: 'bg-neutral-500 dark:bg-neutral-300',
    sponsorText: 'text-neutral-600 dark:text-neutral-300',
  },
};

interface AnchorOffset {
  x: number;
  y: number;
}

function measureAnchorOffset(anchorEl: HTMLElement | null): AnchorOffset {
  if (typeof window === 'undefined') return { x: -110, y: -280 };
  if (!anchorEl) {
    return {
      x: Math.round(-window.innerWidth * 0.24),
      y: Math.round(-window.innerHeight * 0.44),
    };
  }
  const rect = anchorEl.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    return {
      x: Math.round(-window.innerWidth * 0.24),
      y: Math.round(-window.innerHeight * 0.44),
    };
  }
  const anchorCenterX = rect.left + rect.width / 2;
  const anchorCenterY = rect.top + rect.height / 2;
  return {
    x: Math.round(anchorCenterX - window.innerWidth / 2),
    y: Math.round(anchorCenterY - window.innerHeight / 2),
  };
}

interface BrandPopupModalProps {
  isOpen: boolean;
  isAutoShow?: boolean;
  anchorRef?: React.RefObject<HTMLElement | null>;
  popup: BrandPopupMessage | null;
  previewImageUrl?: string | null;
  onClose: () => void;
  onExitComplete?: () => void;
}

export const BrandPopupModal: React.FC<BrandPopupModalProps> = ({
  isOpen,
  isAutoShow = false,
  anchorRef,
  popup,
  previewImageUrl,
  onClose,
  onExitComplete,
}) => {
  const [, setResizeTick] = useState(0);
  const [loadedBlobUrl, setLoadedBlobUrl] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const latestOffsetRef = useRef<AnchorOffset>({ x: -110, y: -280 });
  const lastPopupRef = useRef<BrandPopupMessage | null>(popup);
  const onCloseRef = useRef(onClose);
  const copyTimerRef = useRef<number | null>(null);
  onCloseRef.current = onClose;

  if (popup) {
    lastPopupRef.current = popup;
  }

  const activePopup = popup ?? lastPopupRef.current;

  // Measure synchronously when open so frame 0 starts exactly from "BHARTEA"
  if (isOpen && anchorRef?.current) {
    latestOffsetRef.current = measureAnchorOffset(anchorRef.current);
  }

  // Load offline image blob from on-device IndexedDB whenever needed (100% offline, zero network)
  useEffect(() => {
    if (previewImageUrl !== undefined) {
      setLoadedBlobUrl(null);
      return;
    }
    if (!isOpen || !activePopup?.hasImage) {
      setLoadedBlobUrl(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    void getPopupImageBlob(activePopup.id).then((blob) => {
      if (cancelled || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setLoadedBlobUrl(objectUrl);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, activePopup?.id, activePopup?.hasImage, previewImageUrl]);

  useEffect(() => {
    setCopiedCode(false);
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [isOpen, activePopup?.id]);

  // Keep the return target accurate if viewport resizes/rotates while open
  useEffect(() => {
    if (!isOpen) return;
    const updateOffset = () => {
      latestOffsetRef.current = measureAnchorOffset(anchorRef?.current ?? null);
      setResizeTick((t) => t + 1);
    };
    window.addEventListener('resize', updateOffset);
    window.addEventListener('orientationchange', updateOffset);
    return () => {
      window.removeEventListener('resize', updateOffset);
      window.removeEventListener('orientationchange', updateOffset);
    };
  }, [isOpen, anchorRef]);

  // Escape key dismissal
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  // Auto-hide after configured seconds (auto-open mode only; 0 = wait for manual Close)
  const autoCloseSec =
    typeof activePopup?.autoCloseSeconds === 'number'
      ? activePopup.autoCloseSeconds
      : 0;

  useEffect(() => {
    if (!isOpen || !isAutoShow || autoCloseSec <= 0) return;
    const timer = window.setTimeout(() => {
      onCloseRef.current();
    }, BRAND_POPUP_ENTER_MS + autoCloseSec * 1000);
    return () => window.clearTimeout(timer);
  }, [isOpen, isAutoShow, autoCloseSec]);

  const handleCopyCoupon = (code: string) => {
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // ignore clipboard errors on restricted contexts
    }
    setCopiedCode(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const category = activePopup ? getPopupCategory(activePopup) : 'simple';
  const isSponsor = category === 'sponsor';
  const accentKey = activePopup ? resolveEffectiveAccentTone(activePopup) : 'sky';
  const accent = POPUP_ACCENT_STYLES[accentKey];

  const topBadge = activePopup?.sponsorBadge?.trim() ?? '';
  const sponsorName = activePopup?.sponsorName?.trim() ?? '';
  const headerTitle = activePopup?.headerTitle?.trim() ?? '';
  const highlightText = activePopup?.highlightText?.trim() ?? '';
  const couponCode = activePopup?.couponCode?.trim() ?? '';
  const displayText = activePopup?.text.trim() ?? '';
  const footerNote = activePopup?.footerNote?.trim() ?? '';
  const buttonLabel = activePopup?.buttonText?.trim() || 'Close';
  const showFooterButton = !activePopup?.hideFooterButton;
  const resolvedImageUrl =
    previewImageUrl !== undefined ? previewImageUrl : loadedBlobUrl;

  const hasTopStrip = Boolean(topBadge);
  const hasHeader = Boolean(headerTitle || sponsorName);
  const hasBody = Boolean(
    resolvedImageUrl || highlightText || couponCode || displayText || footerNote
  );
  const activeOffset = latestOffsetRef.current;

  return (
    <AnimatePresence custom={activeOffset} onExitComplete={onExitComplete}>
      {isOpen && activePopup && (
        <motion.div
          key="brand-popup-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={headerTitle || sponsorName || topBadge || 'Popup message'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.34, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[3px]"
        >
          <motion.div
            key="brand-popup-card"
            custom={activeOffset}
            variants={{
              hidden: (offset: AnchorOffset) => ({
                opacity: 0,
                x: offset.x,
                y: offset.y,
                scale: 0.08,
                borderRadius: '24px',
              }),
              visible: {
                opacity: 1,
                x: 0,
                y: 0,
                scale: 1,
                borderRadius: '20px',
                transition: {
                  duration: BRAND_POPUP_ENTER_MS / 1000,
                  ease: [0.22, 1, 0.36, 1],
                },
              },
              exit: (offset: AnchorOffset) => ({
                opacity: 0,
                x: offset.x,
                y: offset.y,
                scale: 0.06,
                borderRadius: '24px',
                transition: {
                  duration: BRAND_POPUP_EXIT_MS / 1000,
                  ease: [0.4, 0, 0.2, 1],
                },
              }),
            }}
            initial="hidden"
            animate="visible"
            exit="exit"
            style={{ transformOrigin: 'center center' }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-[20px] border border-black/12 bg-white shadow-2xl dark:border-white/15 dark:bg-[#1e1e1e]"
          >
            {/* Optional Top Tag / Badge Strip (only shown if admin typed one) */}
            {hasTopStrip && (
              <div
                className={`flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2 ${accent.strip}`}
              >
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${accent.badge}`}
                >
                  {isSponsor ? (
                    <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>{topBadge}</span>
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-black/10 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-white/15 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Optional Header (only shown if title or sponsor name exists) */}
            {hasHeader ? (
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-black/8 px-5 py-3.5 dark:border-white/10">
                <div className="min-w-0">
                  {sponsorName && (
                    <div
                      className={`truncate text-[11px] font-bold uppercase tracking-wider ${accent.sponsorText}`}
                    >
                      {sponsorName}
                    </div>
                  )}
                  {headerTitle && (
                    <h2 className="truncate font-display text-base font-extrabold tracking-tight text-neutral-900 sm:text-lg dark:text-white">
                      {headerTitle}
                    </h2>
                  )}
                </div>
                {!hasTopStrip && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              !hasTopStrip && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/65 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            )}

            {/* Body (renders only provided optional elements) */}
            {hasBody && (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-3.5 overflow-y-auto px-5 py-5 text-center">
                {resolvedImageUrl && (
                  <div className="w-full overflow-hidden rounded-xl border border-black/10 bg-neutral-100 dark:border-white/12 dark:bg-black/35">
                    <img
                      src={resolvedImageUrl}
                      alt={headerTitle || sponsorName || 'Popup image'}
                      className="max-h-[280px] w-full object-contain"
                    />
                  </div>
                )}

                {highlightText && (
                  <p
                    className={`font-display text-xl font-extrabold leading-tight tracking-tight sm:text-2xl ${accent.highlight}`}
                  >
                    {highlightText}
                  </p>
                )}

                {couponCode && (
                  <button
                    type="button"
                    onClick={() => handleCopyCoupon(couponCode)}
                    className={`inline-flex items-center gap-2.5 rounded-xl border border-dashed px-4 py-2 transition-colors cursor-pointer ${accent.couponBorder}`}
                    title="Tap to copy code"
                  >
                    <span className="font-mono text-sm font-extrabold tracking-widest uppercase">
                      {couponCode}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-black/10 px-2 py-0.5 text-[10px] font-bold dark:bg-white/15">
                      {copiedCode ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </span>
                  </button>
                )}

                {displayText && (
                  <p
                    className={`whitespace-pre-line font-display font-medium leading-relaxed text-neutral-800 dark:text-neutral-100 ${
                      resolvedImageUrl || highlightText
                        ? 'text-sm sm:text-[15px]'
                        : 'py-2 text-base font-semibold sm:text-lg'
                    }`}
                  >
                    {displayText}
                  </p>
                )}

                {footerNote && (
                  <p className="text-[11px] font-medium leading-relaxed text-neutral-500 dark:text-neutral-400">
                    {footerNote}
                  </p>
                )}
              </div>
            )}

            {/* Optional Footer Action Button */}
            {showFooterButton && (
              <div className="shrink-0 border-t border-black/8 px-5 py-3 dark:border-white/10">
                <button
                  type="button"
                  onClick={onClose}
                  className={`min-h-[42px] w-full rounded-xl text-xs font-bold tracking-wide transition-colors cursor-pointer ${
                    isSponsor || (activePopup.accentTone && activePopup.accentTone !== 'auto')
                      ? accent.button
                      : 'bg-[#3c3c3c] text-white hover:bg-[#2a2a2a] dark:bg-[#f0f0f0] dark:text-[#141414] dark:hover:bg-white'
                  }`}
                >
                  {buttonLabel}
                </button>
              </div>
            )}

            {/* Subtle Auto-Close Progress Line */}
            {isAutoShow && autoCloseSec > 0 && (
              <div className="h-1 w-full shrink-0 overflow-hidden bg-black/5 dark:bg-white/10">
                <motion.div
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{
                    duration: autoCloseSec,
                    delay: BRAND_POPUP_ENTER_MS / 1000,
                    ease: 'linear',
                  }}
                  style={{ transformOrigin: 'left center' }}
                  className={`h-full w-full ${accent.progress}`}
                />
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
