import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Bell,
  MessageSquareText,
  Minus,
  Palette,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type {
  BharteaEditorBarActions,
  BharteaEditorBarState,
} from './BharteaAdminManager';
import type {
  BharteaCategory,
  BharteaItem,
  BharteaSubCategoryMap,
} from '../utils/bharteaStore';
import type {
  BrandPopupMessage,
  PopupDeliverySettings,
  PopupRuntimeState,
} from '../utils/brandPopupStore';

const loadBharteaAdminManager = () =>
  import('./BharteaAdminManager').then((m) => ({ default: m.BharteaAdminManager }));
const loadPopupAdminManager = () =>
  import('./PopupAdminManager').then((m) => ({ default: m.PopupAdminManager }));

const BharteaAdminManager = lazy(loadBharteaAdminManager);
const PopupAdminManager = lazy(loadPopupAdminManager);

export type AdminSection = 'bhartea' | 'popups' | 'appearance';

export function preloadAdminSection(targetSection: AdminSection): void {
  if (targetSection === 'bhartea') void loadBharteaAdminManager();
  else if (targetSection === 'popups') void loadPopupAdminManager();
}

const AdminSectionSkeleton: React.FC = () => (
  <div
    aria-busy="true"
    aria-label="Loading section"
    className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#141414] p-4 sm:p-5"
  >
    <div className="h-5 w-44 animate-pulse rounded-lg bg-white/10" />
    <div className="h-3.5 w-64 max-w-full animate-pulse rounded bg-white/5" />
    <div className="mt-2 grid grid-cols-3 gap-2">
      <div className="h-16 animate-pulse rounded-xl bg-white/8" />
      <div className="h-16 animate-pulse rounded-xl bg-white/8" />
      <div className="h-16 animate-pulse rounded-xl bg-white/8" />
    </div>
    <div className="mt-2 h-28 animate-pulse rounded-xl bg-white/6" />
  </div>
);

interface AdminPanelProps {
  topBarIntensity: number;
  onChangeTopBarIntensity: (value: number) => void;
  brandPopups: BrandPopupMessage[];
  popupState: PopupRuntimeState;
  popupDeliverySettings: PopupDeliverySettings;
  onUpdateBrandPopups: (next: BrandPopupMessage[]) => void;
  onUpdatePopupDeliverySettings: (next: PopupDeliverySettings) => void;
  onResetPopupRuntimeCounters: () => void;
  onPreviewBrandPopup: (msg: BrandPopupMessage, previewImageUrl?: string | null) => void;
  bharteaItems: BharteaItem[];
  bharteaSubCategories?: BharteaSubCategoryMap;
  onUpdateBharteaSubCategories?: (category: BharteaCategory, nextList: string[]) => void;
  onRenameBharteaSubCategory?: (
    category: BharteaCategory,
    oldName: string,
    newName: string
  ) => Promise<void>;
  onDeleteBharteaSubCategory?: (category: BharteaCategory, targetName: string) => Promise<void>;
  onSaveBharteaItem: (item: BharteaItem, blob?: Blob, dropdownBlob?: Blob | null) => Promise<void>;
  onDeleteBharteaItem: (id: string) => Promise<void>;
  onReorderBharteaItems: (nextOrdered: BharteaItem[]) => Promise<void>;
  onClearBharteaCategory: (category: BharteaCategory) => Promise<void>;
  onOpenHome: () => void;
  isOnline: boolean;
  activeSection?: AdminSection;
  onChangeSection?: (next: AdminSection) => void;
  focusedCategory?: BharteaCategory | null;
  onBharteaEditorBarStateChange?: (state: BharteaEditorBarState | null) => void;
  bharteaEditorActionsRef?: React.MutableRefObject<BharteaEditorBarActions | null>;
  cloudSyncBanner?: React.ReactNode;
}

interface AdminSectionMeta {
  id: AdminSection;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  activeTab: string;
  inactiveIcon: string;
}

const ADMIN_SECTIONS: ReadonlyArray<AdminSectionMeta> = [
  {
    id: 'popups',
    label: 'Popups',
    icon: MessageSquareText,
    activeTab: 'bg-amber-600 text-white shadow-sm ring-1 ring-amber-400/40',
    inactiveIcon: 'text-amber-400',
  },
  {
    id: 'appearance',
    label: 'Top Bar',
    icon: Palette,
    activeTab: 'bg-rose-600 text-white shadow-sm ring-1 ring-rose-400/40',
    inactiveIcon: 'text-rose-400',
  },
];

const INTENSITY_PRESETS = [
  { label: 'Off', value: 0 },
  { label: 'Soft', value: 25 },
  { label: 'Balanced', value: 45 },
  { label: 'Vivid', value: 75 },
  { label: 'Max', value: 100 },
] as const;

const INTENSITY_TICKS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

function getIntensityLabel(value: number): string {
  if (value === 0) return 'Off';
  if (value <= 25) return 'Subtle';
  if (value <= 55) return 'Balanced';
  if (value <= 80) return 'Vivid';
  return 'Maximum';
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  topBarIntensity,
  onChangeTopBarIntensity,
  brandPopups,
  popupState,
  popupDeliverySettings,
  onUpdateBrandPopups,
  onUpdatePopupDeliverySettings,
  onResetPopupRuntimeCounters,
  onPreviewBrandPopup,
  bharteaItems,
  bharteaSubCategories,
  onUpdateBharteaSubCategories,
  onRenameBharteaSubCategory,
  onDeleteBharteaSubCategory,
  onSaveBharteaItem,
  onDeleteBharteaItem,
  onReorderBharteaItems,
  onClearBharteaCategory,
  isOnline,
  activeSection,
  onChangeSection,
  focusedCategory = null,
  onBharteaEditorBarStateChange,
  bharteaEditorActionsRef,
  cloudSyncBanner,
}) => {
  const [internalSection, setInternalSection] = useState<AdminSection>('popups');
  const [isSubPageOpen, setIsSubPageOpen] = useState(false);

  const rawSection = activeSection ?? internalSection;
  const section: AdminSection =
    !focusedCategory && rawSection === 'bhartea' ? 'popups' : rawSection;
  const setSection = (next: AdminSection) => {
    setIsSubPageOpen(false);
    setInternalSection(next);
    onChangeSection?.(next);
  };

  // Reset sub-page state whenever parent route switches active section
  useEffect(() => {
    setIsSubPageOpen(false);
  }, [activeSection]);

  // Warm up inactive Admin section chunks quietly after first paint so tab switching is instant
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetchOthers = () => {
      if (focusedCategory) void loadBharteaAdminManager();
      if (section !== 'popups') void loadPopupAdminManager();
    };
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(prefetchOthers, { timeout: 900 });
      return () => win.cancelIdleCallback?.(idleId);
    }
    const timerId = window.setTimeout(prefetchOthers, 350);
    return () => window.clearTimeout(timerId);
  }, [section, focusedCategory]);

  return (
    <div className="flex w-full flex-1 flex-col min-h-0 overflow-y-auto bg-[#0b0b0c] text-white">
      <main
        aria-label="Admin Panel"
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3.5 px-3 py-3.5 pb-14 sm:gap-4 sm:px-5 sm:py-5"
      >
        {!isSubPageOpen && cloudSyncBanner}

        {/* Clean Section Switcher — hidden when inside a dedicated single-section Admin page */}
        {!isSubPageOpen && !focusedCategory && (
          <nav
            aria-label="Admin sections"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-[#151517] p-1.5"
          >
            {ADMIN_SECTIONS.map((item) => {
              const TabIcon = item.icon;
              const isActive = section === item.id;
              const count = item.id === 'popups' ? brandPopups.length : null;

              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => preloadAdminSection(item.id)}
                  onFocus={() => preloadAdminSection(item.id)}
                  onTouchStart={() => preloadAdminSection(item.id)}
                  onClick={() => setSection(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-2.5 text-xs font-bold tracking-wide whitespace-nowrap transition-all duration-150 cursor-pointer ${
                    isActive
                      ? item.activeTab
                      : 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <TabIcon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : item.inactiveIcon}`}
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                  {count !== null && (
                    <span
                      className={`hidden font-mono-nums text-[11px] sm:inline ${
                        isActive ? 'text-white/85' : 'text-neutral-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {focusedCategory ? (
          <Suspense fallback={<AdminSectionSkeleton />}>
            <BharteaAdminManager
              items={bharteaItems}
              subCategoriesMap={bharteaSubCategories}
              onUpdateSubCategories={onUpdateBharteaSubCategories}
              onRenameSubCategory={onRenameBharteaSubCategory}
              onDeleteSubCategory={onDeleteBharteaSubCategory}
              isOnline={isOnline}
              focusedCategory={focusedCategory}
              onSaveItem={onSaveBharteaItem}
              onDeleteItem={onDeleteBharteaItem}
              onReorderItems={onReorderBharteaItems}
              onClearCategory={onClearBharteaCategory}
              onEditorPageChange={setIsSubPageOpen}
              onEditorBarStateChange={onBharteaEditorBarStateChange}
              editorActionsRef={bharteaEditorActionsRef}
            />
          </Suspense>
        ) : section === 'appearance' ? (
          <section
            aria-label="Top Navigation Bar Color Intensity"
            className="rounded-2xl border border-white/10 bg-[#151517] p-4 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/12 text-rose-400">
                  <Palette className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-sm font-extrabold tracking-tight text-white sm:text-base">
                    Top Bar Appearance
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    Adjust the animated color intensity of the BHARTEA top navigation bar.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-neutral-200">
                  {getIntensityLabel(topBarIntensity)}
                </span>
                <span className="min-w-[54px] rounded-lg bg-white px-2.5 py-1 text-center font-mono-nums text-xs font-bold text-black">
                  {topBarIntensity}%
                </span>
              </div>
            </div>

            {/* Live Animated Mini Top Bar Preview */}
            <div className="relative mt-5 flex h-12 items-center justify-between overflow-hidden rounded-xl border border-white/12 bg-[#1c1c1e] px-3.5 shadow-inner">
              <div
                aria-hidden="true"
                className="topbar-spectrum-layer pointer-events-none absolute inset-0"
                style={{ opacity: topBarIntensity / 100 }}
              />
              <div className="relative z-10 flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center bg-transparent">
                  <span className="flex w-3.5 flex-col gap-[2.5px]">
                    <span className="h-[1.5px] w-full rounded bg-white" />
                    <span className="h-[1.5px] w-full rounded bg-white" />
                    <span className="h-[1.5px] w-full rounded bg-white" />
                  </span>
                </span>
                <span
                  className={`font-display text-sm font-extrabold tracking-tight text-white ${
                    topBarIntensity >= 55 ? 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]' : ''
                  }`}
                >
                  BHARTEA
                </span>
              </div>
              <span className="relative z-10 flex h-7 w-7 items-center justify-center bg-transparent text-white">
                <Bell className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            {/* Precision Intensity Scale Slider */}
            <div className="mt-5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onChangeTopBarIntensity(Math.max(0, topBarIntensity - 5))}
                  disabled={topBarIntensity === 0}
                  aria-label="Decrease color intensity by 5 percent"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-white transition-colors hover:bg-white/12 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>

                <div className="relative flex-1 pt-1">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={topBarIntensity}
                    aria-label="Top navigation bar color intensity scale"
                    onChange={(e) => onChangeTopBarIntensity(Number(e.target.value))}
                    className="intensity-slider"
                    style={{
                      background: `linear-gradient(90deg, rgba(163,163,163,0.45) 0%, #ff3b30 ${Math.max(
                        12,
                        topBarIntensity * 0.25
                      )}%, #ffcc00 ${Math.max(25, topBarIntensity * 0.48)}%, #34c759 ${Math.max(
                        42,
                        topBarIntensity * 0.65
                      )}%, #007aff ${Math.max(60, topBarIntensity * 0.82)}%, #af52de 100%)`,
                    }}
                  />

                  <div
                    aria-hidden="true"
                    className="mt-1.5 flex items-start justify-between px-[11px]"
                  >
                    {INTENSITY_TICKS.map((tick) => {
                      const isMajor = tick === 0 || tick === 50 || tick === 100;
                      const isHalf = tick === 50;
                      const showNum =
                        tick === 0 ||
                        tick === 20 ||
                        tick === 40 ||
                        tick === 50 ||
                        tick === 60 ||
                        tick === 80 ||
                        tick === 100;
                      return (
                        <div key={tick} className="flex w-0 flex-col items-center">
                          <span
                            className={`w-px rounded-full ${
                              isHalf
                                ? 'h-3 bg-neutral-200'
                                : isMajor || tick % 20 === 0
                                  ? 'h-2.5 bg-neutral-500'
                                  : 'h-1.5 bg-neutral-600'
                            }`}
                          />
                          {showNum && (
                            <span
                              className={`mt-1 font-mono-nums text-[10px] leading-none whitespace-nowrap ${
                                tick === 50 ? 'font-bold text-white' : 'text-neutral-400'
                              }`}
                            >
                              {tick}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onChangeTopBarIntensity(Math.min(100, topBarIntensity + 5))}
                  disabled={topBarIntensity === 100}
                  aria-label="Increase color intensity by 5 percent"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-white transition-colors hover:bg-white/12 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {INTENSITY_PRESETS.map((preset) => {
                    const isActive = topBarIntensity === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => onChangeTopBarIntensity(preset.value)}
                        className={`min-h-[34px] rounded-lg border px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? 'border-white bg-white text-black'
                            : 'border-white/12 bg-white/[0.04] text-neutral-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {preset.label}{' '}
                        <span className="font-mono-nums opacity-70">{preset.value}%</span>
                      </button>
                    );
                  })}
                </div>

                {topBarIntensity !== 45 && (
                  <button
                    type="button"
                    onClick={() => onChangeTopBarIntensity(45)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <Suspense fallback={<AdminSectionSkeleton />}>
            <PopupAdminManager
              messages={brandPopups}
              popupState={popupState}
              deliverySettings={popupDeliverySettings}
              onUpdateMessages={onUpdateBrandPopups}
              onUpdateDeliverySettings={onUpdatePopupDeliverySettings}
              onResetRuntimeCounters={onResetPopupRuntimeCounters}
              onPreviewPopup={onPreviewBrandPopup}
              onEditorPageChange={setIsSubPageOpen}
            />
          </Suspense>
        )}
      </main>
    </div>
  );
};
