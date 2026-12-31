import React, { Suspense, lazy, useCallback, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Film,
  Newspaper,
  Type,
  Video,
} from 'lucide-react';
import type {
  BharteaCategory,
  BharteaItem,
  BharteaSubCategoryMap,
} from '../utils/bharteaStore';
import { FloatingAddButton } from './FloatingAddButton';
import { VideoYouTubeBar } from './VideoYouTubeBar';
import { isUnsafeBharteaItem } from '../utils/contentSafety';

const loadBharteaFeed = () => import('./BharteaFeed');

let bharteaPrefetched = false;
export function preloadBharteaSection(): void {
  if (bharteaPrefetched) return;
  bharteaPrefetched = true;
  void loadBharteaFeed();
}

const BharteaFeed = lazy(() =>
  loadBharteaFeed().then((m) => ({ default: m.BharteaFeed }))
);
const BharteaYouTubePlayerModal = lazy(() =>
  loadBharteaFeed().then((m) => ({ default: m.BharteaYouTubePlayerModal }))
);

export type BharteaTab = 'bhartea' | 'post' | 'animation' | 'video' | 'abc';

interface HomeScreenProps {
  isOnline: boolean;
  isCheckingNet?: boolean;
  retryNotice?: string | null;
  onRetryConnection?: () => void;
  bharteaTab: BharteaTab;
  onChangeBharteaTab: (tab: BharteaTab) => void;
  bharteaItems: BharteaItem[];
  bharteaSubCategories?: BharteaSubCategoryMap;
  onOpenCategoryAdmin: (category: BharteaCategory) => void;
  showAddButton?: boolean;
  isDetailOpen?: boolean;
  onRequireInternet?: () => void;
  onBharteaDetailOpenChange?: (category: BharteaCategory, isOpen: boolean) => void;
  autoOpenFirstAnimKey?: number;
}

const BharteaHubIcon: React.FC<{
  className?: string;
  strokeWidth?: number;
  isActive?: boolean;
}> = ({ className, strokeWidth = 2, isActive = false }) => {
  const ringGradId = isActive ? 'bhartea-swag-ring-active' : 'bhartea-swag-ring-idle';
  const coreGradId = isActive ? 'bhartea-swag-core-active' : 'bhartea-swag-core-idle';
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${className ?? ''} bhartea-swag-color-cycle ${
        isActive ? 'bhartea-swag-color-active' : 'bhartea-swag-color-idle'
      }`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={ringGradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff3b30" />
          <stop offset="22%" stopColor="#ff9500" />
          <stop offset="44%" stopColor="#ffd60a" />
          <stop offset="64%" stopColor="#22c55e" />
          <stop offset="82%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
        <linearGradient id={coreGradId} x1="20" y1="4" x2="4" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff2d55" />
          <stop offset="32%" stopColor="#ff9500" />
          <stop offset="60%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#c084fc" />
        </linearGradient>
      </defs>

      {/* Outer tilted orbital halo with glowing comet dot */}
      <g className="bhartea-swag-ring-cw">
        <ellipse
          cx="12"
          cy="12"
          rx="9.8"
          ry="4.4"
          transform="rotate(-32 12 12)"
          stroke={`url(#${ringGradId})`}
          strokeWidth={Math.max(1.5, strokeWidth * 0.78)}
          strokeOpacity={isActive ? 1 : 0.9}
        />
        <circle
          cx="20.3"
          cy="6.8"
          r="1.55"
          fill="#ffd60a"
        />
      </g>

      {/* Counter-rotating second orbital ring with secondary satellite */}
      <g className="bhartea-swag-ring-ccw">
        <ellipse
          cx="12"
          cy="12"
          rx="9.8"
          ry="4.4"
          transform="rotate(32 12 12)"
          stroke={`url(#${coreGradId})`}
          strokeWidth={Math.max(1.45, strokeWidth * 0.74)}
          strokeOpacity={isActive ? 0.95 : 0.82}
        />
        <circle
          cx="3.7"
          cy="6.8"
          r="1.35"
          fill="#38bdf8"
        />
      </g>

      {/* Center pulsing 4-point Swag Spark Star */}
      <g className="bhartea-swag-core">
        <path
          d="M12 6.2L13.55 10.45L17.8 12L13.55 13.55L12 17.8L10.45 13.55L6.2 12L10.45 10.45L12 6.2Z"
          fill={`url(#${ringGradId})`}
          fillOpacity={isActive ? 1 : 0.95}
          stroke={`url(#${coreGradId})`}
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
        <circle
          cx="12"
          cy="12"
          r="1.1"
          fill="#ffffff"
          fillOpacity={isActive ? 0.95 : 0.85}
        />
      </g>
    </svg>
  );
};

const BOTTOM_NAV_ITEMS: ReadonlyArray<{
  id: BharteaTab;
  label: string;
  icon: React.ComponentType<{
    className?: string;
    strokeWidth?: number;
    isActive?: boolean;
  }>;
}> = [
  { id: 'bhartea', label: 'BHARTEA', icon: BharteaHubIcon },
  { id: 'post', label: 'POST', icon: Newspaper },
  { id: 'animation', label: 'ANIMATION', icon: Film },
  { id: 'video', label: 'VIDEO', icon: Video },
  { id: 'abc', label: 'ABC', icon: Type },
];

const TAB_ORDER: readonly BharteaTab[] = ['bhartea', 'post', 'animation', 'video', 'abc'];

function isCategoryTab(tab: BharteaTab): tab is BharteaCategory {
  return tab === 'post' || tab === 'animation' || tab === 'video';
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  isOnline,
  bharteaTab,
  onChangeBharteaTab,
  bharteaItems,
  bharteaSubCategories,
  onOpenCategoryAdmin,
  showAddButton = false,
  isDetailOpen = false,
  onRequireInternet,
  onBharteaDetailOpenChange,
  autoOpenFirstAnimKey,
}) => {
  const isFeedTab = isCategoryTab(bharteaTab);
  const tabIndex = Math.max(0, TAB_ORDER.indexOf(bharteaTab));
  const [bharteaDragOffset, setBharteaDragOffset] = useState(0);
  const [hubVideo, setHubVideo] = useState<BharteaItem | null>(null);
  const [hubSearchActive, setHubSearchActive] = useState(false);
  const isAnyDetailOpen = isDetailOpen || Boolean(hubVideo);
  const bharteaSwipeRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    axis: 'x' | 'y' | null;
  } | null>(null);
  const suppressClickAfterSwipeRef = useRef(false);

  const handleBharteaTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (isAnyDetailOpen || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, select, [role="slider"]')) return;
      const t = e.touches[0];
      bharteaSwipeRef.current = {
        startX: t.clientX,
        startY: t.clientY,
        startTime: performance.now(),
        axis: null,
      };
    },
    [isAnyDetailOpen]
  );

  const handleBharteaTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const s = bharteaSwipeRef.current;
      if (!s || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - s.startX;
      const dy = t.clientY - s.startY;
      if (s.axis === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        s.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
      }
      if (s.axis !== 'x') return;
      const atStartEdge = tabIndex === 0 && dx > 0;
      const atEndEdge = tabIndex === TAB_ORDER.length - 1 && dx < 0;
      setBharteaDragOffset(atStartEdge || atEndEdge ? dx * 0.25 : dx);
    },
    [tabIndex]
  );

  const handleBharteaTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const s = bharteaSwipeRef.current;
      bharteaSwipeRef.current = null;
      if (!s || s.axis !== 'x') {
        setBharteaDragOffset(0);
        return;
      }
      const endX = e.changedTouches[0]?.clientX ?? s.startX;
      const dx = endX - s.startX;
      const dt = performance.now() - s.startTime;
      const passedThreshold = Math.abs(dx) > 55 || (Math.abs(dx) > 30 && dt < 220);
      setBharteaDragOffset(0);
      if (!passedThreshold) return;
      suppressClickAfterSwipeRef.current = true;
      window.setTimeout(() => {
        suppressClickAfterSwipeRef.current = false;
      }, 320);
      if (dx < 0 && tabIndex < TAB_ORDER.length - 1) {
        onChangeBharteaTab(TAB_ORDER[tabIndex + 1]);
      } else if (dx > 0 && tabIndex > 0) {
        onChangeBharteaTab(TAB_ORDER[tabIndex - 1]);
      }
    },
    [tabIndex, onChangeBharteaTab]
  );

  const handleCarouselClickCapture = useCallback((e: React.MouseEvent) => {
    if (suppressClickAfterSwipeRef.current) {
      suppressClickAfterSwipeRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  return (
    <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
      {/* Horizontal swipeable track covering all 5 home screens: BHARTEA <-> POST <-> ANIMATION <-> VIDEO <-> ABC */}
      <div
        onTouchStart={handleBharteaTouchStart}
        onTouchMove={handleBharteaTouchMove}
        onTouchEnd={handleBharteaTouchEnd}
        onTouchCancel={handleBharteaTouchEnd}
        onClickCapture={handleCarouselClickCapture}
        className="relative flex min-h-0 flex-1 overflow-hidden touch-pan-y"
      >
        <motion.div
          initial={false}
          animate={{ x: `calc(-${tabIndex * 100}% + ${bharteaDragOffset}px)` }}
          transition={
            bharteaDragOffset !== 0
              ? { duration: 0 }
              : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
          }
          className="flex h-full min-h-0 w-full will-change-transform"
        >
          {TAB_ORDER.map((tab) => (
            <div
              key={tab}
              aria-hidden={bharteaTab !== tab}
              inert={bharteaTab !== tab ? true : undefined}
              className="flex h-full min-h-0 w-full shrink-0 flex-col overflow-hidden"
            >
              {tab === 'bhartea' ? (
                <main
                  aria-label="BHARTEA"
                  className="flex min-h-0 w-full flex-1 flex-col overflow-hidden"
                >
                  <VideoYouTubeBar
                    isOnline={isOnline}
                    onRequireInternet={onRequireInternet}
                    onPlayItem={(item) => {
                      if (isUnsafeBharteaItem(item)) return;
                      preloadBharteaSection();
                      setHubVideo(item);
                    }}
                    onSearchActiveChange={setHubSearchActive}
                  />
                  {!hubSearchActive && (
                    <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto" />
                  )}
                </main>
              ) : tab === 'abc' ? (
                <main className="flex flex-1 min-h-0 items-center justify-center overflow-y-auto px-4 py-10">
                  <div className="w-full max-w-sm rounded-3xl border border-black/10 bg-white p-7 text-center shadow-xs dark:border-white/12 dark:bg-[#1c1c1e]">
                    <h1 className="font-display text-2xl font-extrabold tracking-wide text-neutral-900 dark:text-white">
                      ABC
                    </h1>
                  </div>
                </main>
              ) : (
                <Suspense
                  fallback={
                    <div className="grid grid-cols-2 gap-2.5 p-2 sm:gap-3.5 sm:p-4 md:grid-cols-3 lg:grid-cols-4 lg:p-6 xl:grid-cols-5">
                      <div className="aspect-video animate-pulse rounded-xl bg-black/10 dark:bg-white/10" />
                      <div className="aspect-video animate-pulse rounded-xl bg-black/10 dark:bg-white/10" />
                      <div className="hidden aspect-video animate-pulse rounded-xl bg-black/10 dark:bg-white/10 md:block" />
                      <div className="hidden aspect-video animate-pulse rounded-xl bg-black/10 dark:bg-white/10 lg:block" />
                    </div>
                  }
                >
                  <BharteaFeed
                    category={tab}
                    items={bharteaItems}
                    subCategories={bharteaSubCategories?.[tab] ?? []}
                    isOnline={isOnline}
                    onRequireInternet={onRequireInternet}
                    onDetailOpenChange={onBharteaDetailOpenChange}
                    autoOpenFirstKey={tab === 'animation' ? autoOpenFirstAnimKey : undefined}
                  />
                </Suspense>
              )}
            </div>
          ))}
        </motion.div>
      </div>

      {/* Draggable Floating Add Button — only visible when unlocked & enabled in Admin Access */}
      {showAddButton && isFeedTab && !isAnyDetailOpen && (
        <FloatingAddButton
          category={bharteaTab}
          onClick={onOpenCategoryAdmin}
        />
      )}

      {hubVideo && (
        <Suspense fallback={null}>
          <BharteaYouTubePlayerModal
            video={hubVideo}
            isOpen={Boolean(hubVideo)}
            onClose={() => setHubVideo(null)}
          />
        </Suspense>
      )}

      {/* Compact Responsive 5-Icon Bottom Navigation Bar: BHARTEA, POST, ANIMATION, VIDEO, ABC */}
      <nav
        aria-label="Bottom navigation"
        className="relative z-20 shrink-0 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:bg-[#1a1a1a]/95"
      >
        <div className="mx-auto grid h-[50px] w-full max-w-screen-md grid-cols-5 items-stretch gap-1 px-1.5 sm:h-[54px] sm:gap-2 sm:px-5 lg:h-[58px] lg:max-w-screen-lg lg:gap-4 lg:px-10">
          {BOTTOM_NAV_ITEMS.map(({ id, label, icon: NavIcon }) => {
            const isActive = bharteaTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeBharteaTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 transition-colors sm:gap-1 sm:px-2 cursor-pointer ${
                  isActive
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-neutral-500 hover:bg-black/[0.04] hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-white'
                }`}
              >
                {id === 'bhartea' ? (
                  <BharteaHubIcon
                    className="h-[20px] w-[20px] shrink-0 sm:h-[22px] sm:w-[22px] lg:h-[24px] lg:w-[24px]"
                    strokeWidth={isActive ? 2.35 : 1.9}
                    isActive={isActive}
                  />
                ) : (
                  <NavIcon
                    className="h-[17px] w-[17px] shrink-0 sm:h-[19px] sm:w-[19px] lg:h-[21px] lg:w-[21px]"
                    strokeWidth={isActive ? 2.35 : 1.9}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`max-w-full truncate text-[8.5px] leading-none tracking-tight min-[390px]:text-[9.5px] sm:text-[10.5px] lg:text-xs ${
                    isActive ? 'font-extrabold' : 'font-semibold'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
