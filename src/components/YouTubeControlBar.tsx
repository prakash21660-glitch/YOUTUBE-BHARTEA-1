import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Settings,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';

export type YouTubeQualityCode =
  | 'tiny'
  | 'small'
  | 'medium'
  | 'large'
  | 'hd720'
  | 'hd1080'
  | 'default';

export interface YouTubeQualityOption {
  code: YouTubeQualityCode;
  label: string;
  hint?: string;
}

export const YOUTUBE_QUALITY_OPTIONS: YouTubeQualityOption[] = [
  { code: 'tiny', label: '144p', hint: 'Lowest data' },
  { code: 'small', label: '240p', hint: 'Very low data' },
  { code: 'medium', label: '360p', hint: 'Default · Data Saver' },
  { code: 'large', label: '480p', hint: 'Standard' },
  { code: 'hd720', label: '720p', hint: 'HD' },
  { code: 'hd1080', label: '1080p', hint: 'Full HD' },
  { code: 'default', label: 'Auto', hint: 'Network speed' },
];

export const YOUTUBE_SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

const QUALITY_STORAGE_KEY = 'bhartea_video_quality_v1';
const SPEED_STORAGE_KEY = 'bhartea_video_speed_v1';

const VALID_QUALITIES = new Set<string>(YOUTUBE_QUALITY_OPTIONS.map((q) => q.code));

export function loadPreferredVideoQuality(): YouTubeQualityCode {
  try {
    const saved = localStorage.getItem(QUALITY_STORAGE_KEY);
    if (saved && VALID_QUALITIES.has(saved)) {
      return saved as YouTubeQualityCode;
    }
  } catch {
    // ignore storage errors
  }
  // Always start at 360p (medium) on first play to save student data
  return 'medium';
}

export function savePreferredVideoQuality(quality: YouTubeQualityCode): void {
  try {
    localStorage.setItem(QUALITY_STORAGE_KEY, quality);
  } catch {
    // ignore storage errors
  }
}

export function loadPreferredVideoSpeed(): number {
  try {
    const saved = Number(localStorage.getItem(SPEED_STORAGE_KEY));
    if (
      Number.isFinite(saved) &&
      (YOUTUBE_SPEED_OPTIONS as readonly number[]).includes(saved)
    ) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 1;
}

export function savePreferredVideoSpeed(speed: number): void {
  try {
    localStorage.setItem(SPEED_STORAGE_KEY, String(speed));
  } catch {
    // ignore storage errors
  }
}

export function getQualityShortLabel(code: YouTubeQualityCode): string {
  const match = YOUTUBE_QUALITY_OPTIONS.find((q) => q.code === code);
  return match ? match.label : '360p';
}

export function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface YouTubePlayerStateSnapshot {
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  quality: YouTubeQualityCode;
  speed: number;
  loop: boolean;
  captionsOn: boolean;
  isFullscreen: boolean;
}

interface YouTubeControlBarProps {
  state: YouTubePlayerStateSnapshot;
  isLive: boolean;
  youtubeUrl: string;
  onTogglePlay: () => void;
  onSeekBy: (deltaSeconds: number) => void;
  onToggleMute: () => void;
  onChangeQuality: (quality: YouTubeQualityCode) => void;
  onChangeSpeed: (speed: number) => void;
  onToggleLoop: () => void;
  onToggleCaptions: () => void;
  onToggleFullscreen: () => void;
}

type SettingsView = 'main' | 'quality' | 'speed';

export const YouTubeControlBar: React.FC<YouTubeControlBarProps> = ({
  state,
  isLive,
  youtubeUrl,
  onTogglePlay,
  onSeekBy,
  onToggleMute,
  onChangeQuality,
  onChangeSpeed,
  onToggleLoop,
  onToggleCaptions,
  onToggleFullscreen,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuView, setMenuView] = useState<SettingsView>('main');
  const menuContainerRef = useRef<HTMLDivElement>(null);

  // Close settings menu when tapping outside or pressing Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handlePointer = (e: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointer);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointer);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [menuOpen]);

  const toggleMenu = () => {
    setMenuOpen((prev) => {
      if (!prev) setMenuView('main');
      return !prev;
    });
  };

  const qualityLabel = getQualityShortLabel(state.quality);
  const speedLabel = state.speed === 1 ? '1×' : `${state.speed}×`;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="relative z-20 flex w-full shrink-0 items-center justify-between gap-1 border-b border-black/10 bg-white px-2 py-1.5 text-neutral-900 dark:border-white/10 dark:bg-[#1c1c1e] dark:text-white sm:gap-2 sm:px-3"
    >
      {/* Left group: Play/Pause, -10s/+10s, Mute, Time/Live */}
      <div className="flex min-w-0 items-center gap-0.5 sm:gap-1">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={state.isPlaying ? 'Pause video' : 'Play video'}
          title={state.isPlaying ? 'Pause' : 'Play'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/8 active:scale-95 dark:hover:bg-white/12 cursor-pointer"
        >
          {state.isPlaying ? (
            <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4 translate-x-[1px] fill-current" aria-hidden="true" />
          )}
        </button>

        {!isLive && (
          <>
            <button
              type="button"
              onClick={() => onSeekBy(-10)}
              aria-label="Back 10 seconds"
              title="Back 10s"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/8 active:scale-95 dark:hover:bg-white/12 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSeekBy(10)}
              aria-label="Forward 10 seconds"
              title="Forward 10s"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/8 active:scale-95 dark:hover:bg-white/12 cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={state.isMuted ? 'Unmute video' : 'Mute video'}
          title={state.isMuted ? 'Unmute' : 'Mute'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/8 active:scale-95 dark:hover:bg-white/12 cursor-pointer"
        >
          {state.isMuted ? (
            <VolumeX className="h-4 w-4 text-rose-500" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        {isLive ? (
          <span className="ml-1 inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
            LIVE
          </span>
        ) : (
          <span className="ml-1 truncate text-[11px] font-semibold tabular-nums text-neutral-600 dark:text-neutral-300">
            {formatVideoTime(state.currentTime)}
            {state.duration > 0 ? ` / ${formatVideoTime(state.duration)}` : ''}
          </span>
        )}
      </div>

      {/* Right group: Captions, Loop, Settings (Quality + Speed), Fullscreen */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <button
          type="button"
          onClick={onToggleCaptions}
          aria-label={state.captionsOn ? 'Turn off captions' : 'Turn on captions'}
          aria-pressed={state.captionsOn}
          title="Captions (CC)"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg active:scale-95 cursor-pointer ${
            state.captionsOn
              ? 'bg-red-600/15 text-red-600 dark:bg-red-500/20 dark:text-red-400'
              : 'hover:bg-black/8 dark:hover:bg-white/12'
          }`}
        >
          <Subtitles className="h-4 w-4" aria-hidden="true" />
        </button>

        {!isLive && (
          <button
            type="button"
            onClick={onToggleLoop}
            aria-label={state.loop ? 'Disable loop' : 'Enable loop'}
            aria-pressed={state.loop}
            title="Loop video"
            className={`hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg active:scale-95 sm:flex cursor-pointer ${
              state.loop
                ? 'bg-red-600/15 text-red-600 dark:bg-red-500/20 dark:text-red-400'
                : 'hover:bg-black/8 dark:hover:bg-white/12'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <div ref={menuContainerRef} className="relative">
          <button
            type="button"
            onClick={toggleMenu}
            aria-label="Video settings"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            title="Quality & Speed Settings"
            className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-bold active:scale-95 cursor-pointer ${
              menuOpen
                ? 'bg-black/10 text-red-600 dark:bg-white/15 dark:text-red-400'
                : 'hover:bg-black/8 dark:hover:bg-white/12'
            }`}
          >
            <Settings
              className={`h-4 w-4 transition-transform duration-200 ${
                menuOpen ? 'rotate-45' : ''
              }`}
              aria-hidden="true"
            />
            <span className="tabular-nums">{qualityLabel}</span>
            {state.speed !== 1 && (
              <span className="text-[10px] text-neutral-500 dark:text-neutral-300">
                {speedLabel}
              </span>
            )}
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Video settings menu"
              className="absolute right-0 top-full z-50 mt-1.5 w-60 overflow-hidden rounded-xl border border-black/15 bg-white text-neutral-900 shadow-2xl dark:border-white/15 dark:bg-[#232327] dark:text-white"
            >
              {menuView === 'main' && (
                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => setMenuView('quality')}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <span>Quality</span>
                    <span className="inline-flex items-center gap-1 text-neutral-500 dark:text-neutral-300">
                      <span className="font-bold text-red-600 dark:text-red-400">
                        {qualityLabel}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => setMenuView('speed')}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <span>Playback speed</span>
                    <span className="inline-flex items-center gap-1 text-neutral-500 dark:text-neutral-300">
                      <span className="font-bold">{speedLabel}</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleCaptions();
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <span>Captions (CC)</span>
                    <span
                      className={`text-[11px] font-bold ${
                        state.captionsOn
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {state.captionsOn ? 'On' : 'Off'}
                    </span>
                  </button>

                  {!isLive && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onToggleLoop();
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <span>Loop video</span>
                      <span
                        className={`text-[11px] font-bold ${
                          state.loop
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-neutral-500 dark:text-neutral-400'
                        }`}
                      >
                        {state.loop ? 'On' : 'Off'}
                      </span>
                    </button>
                  )}

                  <div className="my-1 border-t border-black/10 dark:border-white/10" />

                  <a
                    href={youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                  >
                    <span>Open on YouTube</span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                  </a>
                </div>
              )}

              {menuView === 'quality' && (
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => setMenuView('main')}
                    className="flex w-full items-center gap-1.5 border-b border-black/10 px-3 py-2 text-xs font-bold hover:bg-black/6 dark:border-white/10 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Video Quality</span>
                  </button>
                  <div className="max-h-64 overflow-y-auto py-1">
                    {YOUTUBE_QUALITY_OPTIONS.map((opt) => {
                      const active = state.quality === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            onChangeQuality(opt.code);
                            setMenuOpen(false);
                          }}
                          className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <span className="flex flex-col">
                            <span className={active ? 'font-bold text-red-600 dark:text-red-400' : 'font-semibold'}>
                              {opt.label}
                            </span>
                            {opt.hint && (
                              <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                {opt.hint}
                              </span>
                            )}
                          </span>
                          {active && (
                            <Check className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {menuView === 'speed' && (
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => setMenuView('main')}
                    className="flex w-full items-center gap-1.5 border-b border-black/10 px-3 py-2 text-xs font-bold hover:bg-black/6 dark:border-white/10 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Playback Speed</span>
                  </button>
                  <div className="max-h-64 overflow-y-auto py-1">
                    {YOUTUBE_SPEED_OPTIONS.map((rate) => {
                      const active = state.speed === rate;
                      return (
                        <button
                          key={rate}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            onChangeSpeed(rate);
                            setMenuOpen(false);
                          }}
                          className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-black/6 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <span className={active ? 'font-bold text-red-600 dark:text-red-400' : 'font-semibold'}>
                            {rate === 1 ? 'Normal (1×)' : `${rate}×`}
                          </span>
                          {active && (
                            <Check className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={state.isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          title={state.isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/8 active:scale-95 dark:hover:bg-white/12 cursor-pointer"
        >
          {state.isFullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
};
