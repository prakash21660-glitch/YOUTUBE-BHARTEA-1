import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Pause,
  Play,
  Quote,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getBuiltInDefaultThumb } from '../utils/bharteaDefaults';
import {
  ALL_SUBCATEGORY_ID,
  getBharteaBlob,
  getBharteaDropdownBlob,
  isBharteaItemPublished,
  matchesBharteaSubCategory,
  sanitizeSafeUrl,
  type BharteaAnimationPreset,
  type BharteaCategory,
  type BharteaItem,
} from '../utils/bharteaStore';
import { PrivacyAssuranceDropdown } from './PrivacyAssuranceDropdown';
import { TracklessPdfViewer } from './TracklessPdfViewer';
import { BharteaThumbImage } from './BharteaThumbImage';
import { BharteaCategoryBar } from './BharteaCategoryBar';
import { VideoYouTubeBar } from './VideoYouTubeBar';
import { isUnsafeBharteaItem, SAFETY_BLOCK_MESSAGE } from '../utils/contentSafety';
import {
  downloadAndCacheMedia,
  getCachedMediaObjectUrl,
  isCacheableOfflineMediaUrl,
  isMediaUrlCachedOffline,
} from '../utils/mediaOfflineCache';
import {
  getCachedThumbnailUrl,
  isThumbUrlCachedOffline,
} from '../utils/thumbnailCache';
import {
  YouTubeControlBar,
  loadPreferredVideoQuality,
  loadPreferredVideoSpeed,
  savePreferredVideoQuality,
  savePreferredVideoSpeed,
  type YouTubePlayerStateSnapshot,
  type YouTubeQualityCode,
} from './YouTubeControlBar';
import {
  formatAnimationDuration,
  getAnimationSpecById,
  type AnimationPalette,
} from '../utils/animationPack';
import {
  createAnimationParticles,
  drawProceduralAnimationFrame,
} from '../utils/animationRenderer';
import { getPostPackSpecById } from '../utils/postPack';
import { PostStudyPages } from './PostStudyPages';
import { AnimationStudyPages } from './AnimationStudyPages';

function resolveThumbSrc(item: BharteaItem): string | undefined {
  const builtIn = getBuiltInDefaultThumb(item.id);
  const stored = item.thumbnailUrl?.trim();
  if (builtIn && (!stored || !/^(https?:|data:|blob:)/i.test(stored))) {
    return builtIn;
  }
  return stored || builtIn;
}

export { BharteaThumbImage };

interface BharteaFeedProps {
  category: BharteaCategory;
  items: BharteaItem[];
  subCategories?: string[];
  isOnline?: boolean;
  onRequireInternet?: () => void;
  onDetailOpenChange?: (category: BharteaCategory, isOpen: boolean) => void;
  autoOpenFirstKey?: number;
}

interface YouTubePlayerInstance {
  getCurrentTime: () => number;
  getDuration: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getPlayerState: () => number;
  playVideo?: () => void;
  pauseVideo?: () => void;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  setVolume?: (volume: number) => void;
  setPlaybackRate?: (suggestedRate: number) => void;
  getPlaybackRate?: () => number;
  setPlaybackQuality?: (suggestedQuality: string) => void;
  setPlaybackQualityRange?: (min: string, max: string) => void;
  loadModule?: (module: string) => void;
  unloadModule?: (module: string) => void;
  setOption?: (module: string, option: string, value: unknown) => void;
  destroy: () => void;
}

interface YouTubePlayerOptions {
  host?: string;
  videoId?: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number | undefined>;
  events?: {
    onReady?: (event: { target: YouTubePlayerInstance }) => void;
    onStateChange?: (event: { data: number; target: YouTubePlayerInstance }) => void;
    onPlaybackRateChange?: (event: { data: number; target: YouTubePlayerInstance }) => void;
    onError?: (event: { data?: number; target: YouTubePlayerInstance }) => void;
  };
}

interface YouTubeNamespace {
  Player: new (element: HTMLElement, options: YouTubePlayerOptions) => YouTubePlayerInstance;
  PlayerState?: {
    ENDED?: number;
    PLAYING?: number;
    PAUSED?: number;
    BUFFERING?: number;
  };
}

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YouTubeNamespace | null> | null = null;

function loadYouTubeIframeApi(): Promise<YouTubeNamespace | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YouTubeNamespace | null>((resolve) => {
    let settled = false;
    const finish = (ns: YouTubeNamespace | null) => {
      if (settled) return;
      settled = true;
      resolve(ns);
    };

    const timer = window.setTimeout(() => {
      if (window.YT && typeof window.YT.Player === 'function') {
        finish(window.YT);
      } else {
        ytApiPromise = null;
        finish(null);
      }
    }, 2400);

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer);
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {
          // ignore previous listener error
        }
      }
      finish(window.YT && typeof window.YT.Player === 'function' ? window.YT : null);
    };

    const existing = document.querySelector('script[data-bhartea-yt-api="1"]');
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.dataset.bharteaYtApi = '1';
      script.onerror = () => {
        window.clearTimeout(timer);
        ytApiPromise = null;
        finish(null);
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

interface AnimStageHandle {
  seekTo: (fraction: number) => void;
  togglePlay?: () => void;
  seekBy?: (deltaSeconds: number) => void;
  toggleMute?: () => void;
  setQuality?: (quality: YouTubeQualityCode) => void;
  setSpeed?: (speed: number) => void;
  toggleLoop?: () => void;
  toggleCaptions?: () => void;
  toggleFullscreen?: () => void;
}

function createInitialYtState(): YouTubePlayerStateSnapshot {
  return {
    isPlaying: false,
    isMuted: false,
    currentTime: 0,
    duration: 0,
    quality: loadPreferredVideoQuality(),
    speed: loadPreferredVideoSpeed(),
    loop: false,
    captionsOn: false,
    isFullscreen: false,
  };
}

const DEFAULT_ANIM_PALETTE: AnimationPalette = {
  bgTop: '#3a2210',
  bgBottom: '#09090b',
  primary: '#fbbf24',
  secondary: '#f97316',
  accent: '#fef3c7',
};

const SHIELD_ANIM_PALETTE: AnimationPalette = {
  bgTop: '#102d3a',
  bgBottom: '#07090e',
  primary: '#38bdf8',
  secondary: '#818cf8',
  accent: '#e0f2fe',
};

/**
 * Smooth 60fps 16:9 procedural motion video for offline animations (20–40s each).
 * Supports 15 distinct scene engines, 4-chapter kinetic captions, and full drag-seek.
 */
const ProceduralAnimationCanvas: React.FC<{
  item: BharteaItem;
  preset: BharteaAnimationPreset;
  thumbSrc?: string;
  stageRef?: React.MutableRefObject<AnimStageHandle | null>;
  onProgress?: (fraction: number) => void;
  chromeHidden?: boolean;
  onRevealChrome?: () => void;
}> = ({ item, preset, thumbSrc, stageRef, onProgress, chromeHidden, onRevealChrome }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const drawFrameRef = useRef<((t: number) => void) | null>(null);
  const loopControlRef = useRef<{ start: () => void; stop: () => void } | null>(null);
  const onProgressRef = useRef(onProgress);
  const timeLabelRef = useRef<HTMLSpanElement | null>(null);
  const [playing, setPlaying] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [controlsVisible, setControlsVisible] = useState(false);
  const playingRef = useRef(playing);
  const elapsedRef = useRef(0);
  const hideTimerRef = useRef<number | null>(null);

  const spec = useMemo(() => getAnimationSpecById(item.id), [item.id]);
  const durationSeconds = useMemo(() => {
    const raw = spec?.durationSeconds ?? item.durationSeconds ?? 28;
    return Math.min(40, Math.max(20, Math.round(raw)));
  }, [spec, item.durationSeconds]);

  const effectivePreset: BharteaAnimationPreset = spec?.preset ?? preset ?? 'focus-loop';
  const palette: AnimationPalette =
    spec?.palette ?? (effectivePreset === 'distraction-shield' ? SHIELD_ANIM_PALETTE : DEFAULT_ANIM_PALETTE);
  const categoryLabel = spec?.subCategory ?? item.subCategory ?? 'Animation';
  const shortTitle = spec?.shortTitle ?? item.title.split('—')[0].trim().slice(0, 28);
  const subtitle = spec?.subtitle ?? item.subtitle ?? '';
  const scene0 = spec?.scenes[0] ?? shortTitle;
  const scene1 = spec?.scenes[1] ?? item.highlights?.[0] ?? 'Stay consistent every day';
  const scene2 = spec?.scenes[2] ?? item.highlights?.[1] ?? 'Protect your deep study hours';
  const scene3 = spec?.scenes[3] ?? 'Keep Moving Forward';
  const scenes = useMemo<[string, string, string, string]>(
    () => [scene0, scene1, scene2, scene3],
    [scene0, scene1, scene2, scene3],
  );
  const quote = spec?.quote ?? item.quote ?? 'Small daily effort creates extraordinary results.';

  playingRef.current = playing;
  onProgressRef.current = onProgress;

  useEffect(() => {
    elapsedRef.current = 0;
  }, [item.id]);

  useEffect(() => {
    if (!thumbSrc || thumbSrc.startsWith('data:image/svg+xml')) {
      bgImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = thumbSrc;
    img.onload = () => {
      bgImgRef.current = img;
    };
  }, [thumbSrc]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createAnimationParticles(36);
    const totalLabel = formatAnimationDuration(durationSeconds);
    let lastSecShown = -1;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(180, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        drawFrame(elapsedRef.current);
      }
    };

    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (t: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const safeElapsed = ((t % durationSeconds) + durationSeconds) % durationSeconds;
      const cycle = safeElapsed / durationSeconds;

      drawProceduralAnimationFrame({
        ctx,
        w,
        h,
        t,
        duration: durationSeconds,
        preset: effectivePreset,
        palette,
        particles,
        categoryLabel,
        shortTitle,
        subtitle,
        scenes,
        quote,
        bgImg: bgImgRef.current,
      });

      const curSec = Math.floor(safeElapsed);
      if (curSec !== lastSecShown && timeLabelRef.current) {
        lastSecShown = curSec;
        timeLabelRef.current.textContent = `${formatAnimationDuration(curSec)} / ${totalLabel}`;
      }

      onProgressRef.current?.(cycle);
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!playingRef.current || document.hidden) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsedRef.current += dt;
      drawFrame(elapsedRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || !playingRef.current || document.hidden) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    loopControlRef.current = { start: startLoop, stop: stopLoop };

    drawFrameRef.current = (t: number) => {
      drawFrame(t);
      if (playingRef.current) startLoop();
      else stopLoop();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else if (playingRef.current) startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (stageRef) {
      stageRef.current = {
        seekTo: (fraction: number) => {
          const clamped = Math.min(0.999, Math.max(0, fraction));
          elapsedRef.current = clamped * durationSeconds;
          drawFrame(elapsedRef.current);
        },
      };
    }

    drawFrame(elapsedRef.current);
    startLoop();

    return () => {
      stopLoop();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      drawFrameRef.current = null;
      loopControlRef.current = null;
      if (stageRef) stageRef.current = null;
    };
  }, [
    item.id,
    effectivePreset,
    durationSeconds,
    palette,
    categoryLabel,
    shortTitle,
    subtitle,
    scenes,
    quote,
    stageRef,
  ]);

  useEffect(() => {
    playingRef.current = playing;
    if (playing) loopControlRef.current?.start();
    else loopControlRef.current?.stop();
  }, [playing]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  const handleToggle = () => {
    if (chromeHidden && onRevealChrome) {
      onRevealChrome();
      return;
    }
    setPlaying((p) => !p);
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 1400);
  };

  const showOverlay = !chromeHidden && (!playing || controlsVisible);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={playing ? 'Pause animation video' : 'Play animation video'}
      onClick={handleToggle}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          handleToggle();
        }
      }}
      className="group relative h-full w-full cursor-pointer select-none overflow-hidden bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Play/Pause icon overlay */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${
          showOverlay ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs ring-1 ring-white/25">
          {playing ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="h-5 w-5 translate-x-0.5 fill-current" />
          )}
        </span>
      </span>

      {/* Subtle duration badge (shows on pause, hover, or brief tap) */}
      <span
        ref={timeLabelRef}
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 font-mono text-[11px] font-bold text-white/95 backdrop-blur-xs ring-1 ring-white/15 transition-opacity duration-200 ${
          showOverlay ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        0:00 / {formatAnimationDuration(durationSeconds)}
      </span>
    </div>
  );
};

/**
 * Interactive flowing all-color timeline slider rendered slightly below the animation video.
 * Users can tap or drag with finger/mouse to seek forward and backward at 60fps.
 */
const InteractiveSpectrumTimeline: React.FC<{
  fillRef: React.MutableRefObject<HTMLDivElement | null>;
  thumbRef: React.MutableRefObject<HTMLDivElement | null>;
  onSeek: (fraction: number) => void;
}> = ({ fillRef, thumbRef, onSeek }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const computeFraction = (clientX: number): number => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture is unsupported
    }
    onSeek(computeFraction(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!draggingRef.current) return;
    onSeek(computeFraction(e.clientX));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="w-full px-4 pt-3 pb-1"
      onClick={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Animation timeline"
        aria-valuemin={0}
        aria-valuemax={100}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            e.stopPropagation();
            const currentPct = parseFloat(fillRef.current?.style.width || '0') / 100;
            onSeek(Math.min(1, currentPct + 0.08));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            e.stopPropagation();
            const currentPct = parseFloat(fillRef.current?.style.width || '0') / 100;
            onSeek(Math.max(0, currentPct - 0.08));
          }
        }}
        className="relative flex h-7 w-full cursor-pointer touch-none items-center select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 focus-visible:rounded-full"
      >
        {/* Background rail */}
        <div className="relative h-[6px] w-full overflow-hidden rounded-full bg-black/12 dark:bg-white/15">
          {/* Flowing auto-changing all-color progress bar */}
          <div
            ref={fillRef}
            className="anim-timeline-fill h-full rounded-full"
            style={{ width: '0%' }}
          />
        </div>

        {/* Glowing draggable round thumb */}
        <div
          ref={thumbRef}
          aria-hidden="true"
          className="anim-thumb-glow pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-neutral-900/10 bg-white dark:border-white/40"
          style={{ left: '0%' }}
        />
      </div>
    </div>
  );
};

/**
 * YouTube video & live stream player backed by standard youtube.com embed + official
 * free YouTube IFrame JS API (no API key). Opens ready-to-play without forced autoplay
 * in VIDEO mode and leaves every native YouTube icon + control bar 100% clickable.
 */
const YouTubeVideoStage: React.FC<{
  youtubeId: string;
  title: string;
  thumbnailUrl?: string;
  isLive?: boolean;
  autoPlay?: boolean;
  stageRef?: React.MutableRefObject<AnimStageHandle | null>;
  onProgress?: (fraction: number) => void;
  onLiveChange?: (isLive: boolean) => void;
  onPlaying?: () => void;
  onStateChange?: (snapshot: YouTubePlayerStateSnapshot) => void;
}> = ({
  youtubeId,
  title,
  thumbnailUrl,
  isLive = false,
  autoPlay = false,
  stageRef,
  onProgress,
  onLiveChange,
  onPlaying,
  onStateChange,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const playerSlotRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const onProgressRef = useRef(onProgress);
  const onLiveChangeRef = useRef(onLiveChange);
  const onPlayingRef = useRef(onPlaying);
  const onStateChangeRef = useRef(onStateChange);
  const durationRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(0);
  const startedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const isMutedRef = useRef(false);
  const qualityRef = useRef<YouTubeQualityCode>(loadPreferredVideoQuality());
  const speedRef = useRef<number>(loadPreferredVideoSpeed());
  const loopRef = useRef(false);
  const captionsRef = useRef(false);
  const isFullscreenRef = useRef(false);

  const [hostMode, setHostMode] = useState<'primary' | 'nocookie-fallback' | 'blocked'>('primary');
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [reloadConfig, setReloadConfig] = useState<{
    nonce: number;
    startSec: number;
    autoPlay: boolean;
    quality: YouTubeQualityCode;
  }>(() => ({
    nonce: 0,
    startSec: 0,
    autoPlay,
    quality: loadPreferredVideoQuality(),
  }));

  onProgressRef.current = onProgress;
  onLiveChangeRef.current = onLiveChange;
  onPlayingRef.current = onPlaying;
  onStateChangeRef.current = onStateChange;

  const emitState = useCallback(() => {
    onStateChangeRef.current?.({
      isPlaying: isPlayingRef.current,
      isMuted: isMutedRef.current,
      currentTime: currentTimeRef.current,
      duration: durationRef.current,
      quality: qualityRef.current,
      speed: speedRef.current,
      loop: loopRef.current,
      captionsOn: captionsRef.current,
      isFullscreen: isFullscreenRef.current,
    });
  }, []);

  const posterItem = useMemo<BharteaItem>(
    () => ({
      id: `yt-poster-${youtubeId}`,
      category: 'video',
      kind: 'youtube',
      sourceType: 'url',
      title,
      youtubeId,
      isLive,
      thumbnailUrl,
      hidden: false,
      createdAt: 0,
      order: 0,
    }),
    [youtubeId, title, thumbnailUrl, isLive]
  );

  const sendCommand = useCallback(
    (func: string, args: unknown[] = []) => {
      const p = playerRef.current as Record<string, unknown> | null;
      if (p && typeof p[func] === 'function') {
        try {
          (p[func] as (...a: unknown[]) => unknown)(...args);
          return;
        } catch {
          // fall through to postMessage
        }
      }
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      try {
        win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
      } catch {
        // ignore cross-origin postMessage errors
      }
    },
    []
  );

  // Reset cleanly when switching to a different video
  useEffect(() => {
    const prefQ = loadPreferredVideoQuality();
    const prefSpeed = loadPreferredVideoSpeed();
    setHostMode('primary');
    setFrameLoaded(false);
    durationRef.current = 0;
    currentTimeRef.current = 0;
    startedRef.current = false;
    isPlayingRef.current = false;
    isMutedRef.current = false;
    captionsRef.current = false;
    qualityRef.current = prefQ;
    speedRef.current = prefSpeed;
    setReloadConfig({
      nonce: 0,
      startSec: 0,
      autoPlay,
      quality: prefQ,
    });
    emitState();
  }, [youtubeId, isLive, autoPlay, emitState]);

  // Mount iframe directly inside a React-isolated container & bind free official YT.Player API
  useEffect(() => {
    if (hostMode === 'blocked') return;
    const slot = playerSlotRef.current;
    if (!slot) return;

    let disposed = false;
    let playerBindingStarted = false;
    let pollTimer: number | null = null;
    let fadeTimer: number | null = null;

    const embedHost =
      hostMode === 'nocookie-fallback' && !isLive
        ? 'https://www.youtube-nocookie.com'
        : 'https://www.youtube.com';

    const params = new URLSearchParams({
      autoplay: reloadConfig.autoPlay ? '1' : '0',
      playsinline: '1',
      rel: '0',
      iv_load_policy: '3',
      fs: '1',
      controls: '1',
      enablejsapi: '1',
    });

    if (typeof window !== 'undefined' && /^https?:/i.test(window.location.origin)) {
      params.set('origin', window.location.origin);
    }
    if (reloadConfig.quality !== 'default') {
      params.set('vq', reloadConfig.quality);
    }
    if (reloadConfig.startSec > 0 && !isLive) {
      params.set('start', String(Math.floor(reloadConfig.startSec)));
    }

    const src = `${embedHost}/embed/${youtubeId}?${params.toString()}`;

    slot.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.id = `bhartea-yt-${youtubeId}-${reloadConfig.nonce}-${Date.now()}`;
    iframe.src = src;
    iframe.title = title;
    iframe.setAttribute('scrolling', 'no');
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allow =
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
    iframe.allowFullscreen = true;
    iframe.className = 'h-full w-full border-0 bg-black';
    slot.appendChild(iframe);
    iframeRef.current = iframe;

    // Never leave the poster overlay up longer than 750ms
    fadeTimer = window.setTimeout(() => {
      if (!disposed) setFrameLoaded(true);
    }, 750);

    const syncFromPlayer = (p: YouTubePlayerInstance | null) => {
      if (!p || disposed) return;
      try {
        const dur = p.getDuration();
        const cur = p.getCurrentTime();
        const st = p.getPlayerState();
        const muted = typeof p.isMuted === 'function' ? p.isMuted() : isMutedRef.current;

        if (typeof dur === 'number') {
          if (dur === 0 && st === 1) {
            onLiveChangeRef.current?.(true);
          } else if (Number.isFinite(dur) && dur > 0) {
            durationRef.current = dur;
          }
        }
        if (typeof cur === 'number' && Number.isFinite(cur)) {
          currentTimeRef.current = cur;
          if (durationRef.current > 0) {
            onProgressRef.current?.(Math.min(1, Math.max(0, cur / durationRef.current)));
          }
        }
        isMutedRef.current = muted;
        isPlayingRef.current = st === 1 || st === 3;
        emitState();
      } catch {
        // ignore transient player read errors
      }
    };

    const startPolling = (p: YouTubePlayerInstance) => {
      if (pollTimer !== null) window.clearInterval(pollTimer);
      pollTimer = window.setInterval(() => syncFromPlayer(p), 300);
    };

    const attachYtPlayer = () => {
      if (disposed || playerBindingStarted || playerRef.current) return;
      playerBindingStarted = true;
      void loadYouTubeIframeApi().then((YT) => {
        if (disposed || !YT || iframeRef.current !== iframe) {
          playerBindingStarted = false;
          return;
        }
        try {
          const instance = new YT.Player(iframe, {
            events: {
              onReady: ({ target }) => {
                if (disposed) return;
                playerRef.current = target;
                setFrameLoaded(true);
                try {
                  if (speedRef.current !== 1 && typeof target.setPlaybackRate === 'function') {
                    target.setPlaybackRate(speedRef.current);
                  }
                  if (
                    qualityRef.current !== 'default' &&
                    typeof target.setPlaybackQualityRange === 'function'
                  ) {
                    target.setPlaybackQualityRange(qualityRef.current, qualityRef.current);
                  }
                } catch {
                  // ignore unsupported methods
                }
                syncFromPlayer(target);
              },
              onStateChange: ({ data, target }) => {
                if (disposed) return;
                playerRef.current = target;
                setFrameLoaded(true);

                if (data === 1 || data === 3) {
                  if (data === 1) {
                    isPlayingRef.current = true;
                    if (!startedRef.current) {
                      startedRef.current = true;
                      onPlayingRef.current?.();
                    }
                    try {
                      if (speedRef.current !== 1 && typeof target.setPlaybackRate === 'function') {
                        target.setPlaybackRate(speedRef.current);
                      }
                    } catch {
                      // ignore
                    }
                    startPolling(target);
                  }
                  syncFromPlayer(target);
                } else if (data === 2) {
                  isPlayingRef.current = false;
                  if (pollTimer !== null) {
                    window.clearInterval(pollTimer);
                    pollTimer = null;
                  }
                  syncFromPlayer(target);
                } else if (data === 0) {
                  if (pollTimer !== null) {
                    window.clearInterval(pollTimer);
                    pollTimer = null;
                  }
                  if (loopRef.current && !isLive) {
                    currentTimeRef.current = 0;
                    target.seekTo(0, true);
                    target.playVideo?.();
                    onProgressRef.current?.(0);
                  } else {
                    isPlayingRef.current = false;
                    onProgressRef.current?.(1);
                    emitState();
                  }
                }
              },
              onPlaybackRateChange: ({ data }) => {
                if (disposed) return;
                if (typeof data === 'number' && Number.isFinite(data)) {
                  speedRef.current = data;
                  savePreferredVideoSpeed(data);
                  emitState();
                }
              },
              onError: (evt) => {
                if (disposed) return;
                const code = evt?.data;
                // Only fall back on real embed/network errors (2, 5, 100, 101, 150, 153)
                if (typeof code === 'number') {
                  setHostMode((prev) => {
                    if (prev === 'primary' && !isLive && code !== 100) return 'nocookie-fallback';
                    return 'blocked';
                  });
                }
              },
            },
          });
          playerRef.current = instance;
        } catch {
          playerBindingStarted = false;
        }
      });
    };

    iframe.addEventListener('load', () => {
      if (disposed) return;
      setFrameLoaded(true);
      attachYtPlayer();
    });
    iframe.addEventListener('error', () => {
      if (disposed) return;
      setHostMode((prev) => (prev === 'primary' && !isLive ? 'nocookie-fallback' : 'blocked'));
    });

    // Attach once immediately in case iframe load finishes before listener or API is already ready
    attachYtPlayer();

    return () => {
      disposed = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
      const prevPlayer = playerRef.current;
      playerRef.current = null;
      iframeRef.current = null;
      if (prevPlayer) {
        try {
          prevPlayer.destroy();
        } catch {
          // ignore cleanup error
        }
      }
      slot.innerHTML = '';
    };
  }, [youtubeId, title, isLive, hostMode, reloadConfig, emitState]);

  useEffect(() => {
    const handleFsChange = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement ||
        null;
      isFullscreenRef.current = Boolean(
        fsEl && (fsEl === wrapperRef.current || wrapperRef.current?.contains(fsEl))
      );
      emitState();
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, [emitState]);

  useEffect(() => {
    if (stageRef) {
      stageRef.current = {
        seekTo: (fraction: number) => {
          const dur = durationRef.current || playerRef.current?.getDuration() || 0;
          if (Number.isFinite(dur) && dur > 0) {
            durationRef.current = dur;
            const clamped = Math.min(1, Math.max(0, fraction));
            const nextSec = clamped * dur;
            currentTimeRef.current = nextSec;
            sendCommand('seekTo', [nextSec, true]);
            onProgressRef.current?.(clamped);
            emitState();
          }
        },
        togglePlay: () => {
          const p = playerRef.current;
          const currentlyPlaying =
            p && typeof p.getPlayerState === 'function'
              ? p.getPlayerState() === 1
              : isPlayingRef.current;
          if (currentlyPlaying) {
            sendCommand('pauseVideo');
            isPlayingRef.current = false;
          } else {
            sendCommand('playVideo');
            isPlayingRef.current = true;
          }
          emitState();
        },
        seekBy: (deltaSeconds: number) => {
          const p = playerRef.current;
          const cur =
            p && typeof p.getCurrentTime === 'function'
              ? p.getCurrentTime()
              : currentTimeRef.current;
          const dur =
            p && typeof p.getDuration === 'function' ? p.getDuration() : durationRef.current;
          if (Number.isFinite(dur) && dur > 0) durationRef.current = dur;
          const rawNext = Math.max(0, (Number.isFinite(cur) ? cur : 0) + deltaSeconds);
          const nextSec = dur > 0 ? Math.min(dur, rawNext) : rawNext;
          currentTimeRef.current = nextSec;
          sendCommand('seekTo', [nextSec, true]);
          if (dur > 0) {
            onProgressRef.current?.(Math.min(1, Math.max(0, nextSec / dur)));
          }
          emitState();
        },
        toggleMute: () => {
          const p = playerRef.current;
          const mutedNow =
            p && typeof p.isMuted === 'function' ? p.isMuted() : isMutedRef.current;
          if (mutedNow) {
            sendCommand('unMute');
            sendCommand('setVolume', [100]);
            isMutedRef.current = false;
          } else {
            sendCommand('mute');
            isMutedRef.current = true;
          }
          emitState();
        },
        setQuality: (quality: YouTubeQualityCode) => {
          qualityRef.current = quality;
          savePreferredVideoQuality(quality);
          if (quality !== 'default') {
            sendCommand('setPlaybackQualityRange', [quality, quality]);
            sendCommand('setPlaybackQuality', [quality]);
          } else {
            sendCommand('setPlaybackQuality', ['default']);
          }
          const resumeSec =
            playerRef.current && typeof playerRef.current.getCurrentTime === 'function'
              ? playerRef.current.getCurrentTime()
              : currentTimeRef.current;
          const wasPlaying = isPlayingRef.current;
          setReloadConfig((prev) => ({
            nonce: prev.nonce + 1,
            startSec: Number.isFinite(resumeSec) ? resumeSec : 0,
            autoPlay: wasPlaying,
            quality,
          }));
          emitState();
        },
        setSpeed: (speed: number) => {
          speedRef.current = speed;
          savePreferredVideoSpeed(speed);
          sendCommand('setPlaybackRate', [speed]);
          emitState();
        },
        toggleLoop: () => {
          loopRef.current = !loopRef.current;
          emitState();
        },
        toggleCaptions: () => {
          const next = !captionsRef.current;
          captionsRef.current = next;
          if (next) {
            sendCommand('loadModule', ['captions']);
            sendCommand('setOption', ['captions', 'track', {}]);
          } else {
            sendCommand('unloadModule', ['captions']);
          }
          emitState();
        },
        toggleFullscreen: () => {
          const el = wrapperRef.current as
            | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
            | null;
          const doc = document as Document & {
            webkitExitFullscreen?: () => Promise<void> | void;
            webkitFullscreenElement?: Element | null;
          };
          const activeFs = doc.fullscreenElement || doc.webkitFullscreenElement;
          if (activeFs) {
            if (typeof doc.exitFullscreen === 'function') {
              void doc.exitFullscreen().catch(() => {});
            } else if (typeof doc.webkitExitFullscreen === 'function') {
              void doc.webkitExitFullscreen();
            }
          } else if (el) {
            if (typeof el.requestFullscreen === 'function') {
              void el.requestFullscreen().catch(() => {});
            } else if (typeof el.webkitRequestFullscreen === 'function') {
              void el.webkitRequestFullscreen();
            }
          }
        },
      };
    }
    return () => {
      if (stageRef) stageRef.current = null;
    };
  }, [stageRef, sendCommand, emitState]);

  if (hostMode === 'blocked') {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden bg-black p-4 text-center text-white">
        <div className="pointer-events-none absolute inset-0 opacity-45">
          <BharteaThumbImage item={posterItem} className="h-full w-full object-cover" />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/60" />
        <p className="relative z-10 max-w-xs text-xs font-semibold text-neutral-100 sm:text-sm">
          {title}
        </p>
        <a
          href={
            isLive
              ? `https://www.youtube.com/live/${youtubeId}`
              : `https://www.youtube.com/watch?v=${youtubeId}`
          }
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-10 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-red-600 px-5 text-xs font-bold text-white shadow-lg hover:bg-red-700"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          <span>Watch on YouTube</span>
        </a>
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="relative h-full w-full overflow-hidden bg-black">
      {!frameLoaded && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black"
        >
          <BharteaThumbImage item={posterItem} className="h-full w-full object-cover opacity-85" />
          <span className="absolute flex h-12 w-12 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/30">
            <Play className="h-5 w-5 translate-x-0.5 fill-current" />
          </span>
        </div>
      )}
      <div ref={playerSlotRef} className="h-full w-full bg-black" />
    </div>
  );
};

/**
 * Pure 16:9 Animation Video Stage — handles uploaded videos, linked videos,
 * YouTube embeds, animated GIFs/images, and built-in offline motion canvases.
 */
const AnimationVideoStage: React.FC<{
  item: BharteaItem;
  mediaSrc?: string;
  loading?: boolean;
  stageRef?: React.MutableRefObject<AnimStageHandle | null>;
  onProgress?: (fraction: number) => void;
  chromeHidden?: boolean;
  onRevealChrome?: () => void;
  onPlaying?: () => void;
}> = ({ item, mediaSrc, loading, stageRef, onProgress, chromeHidden, onRevealChrome, onPlaying }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onProgressRef = useRef(onProgress);
  const onPlayingRef = useRef(onPlaying);
  const [muted, setMuted] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoHudVisible, setVideoHudVisible] = useState(false);
  const hudTimerRef = useRef<number | null>(null);

  onProgressRef.current = onProgress;
  onPlayingRef.current = onPlaying;

  useEffect(() => {
    if (item.kind !== 'video' || !mediaSrc) return;
    const video = videoRef.current;
    if (!video) return;

    if (stageRef) {
      stageRef.current = {
        seekTo: (fraction: number) => {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            const clamped = Math.min(1, Math.max(0, fraction));
            video.currentTime = clamped * video.duration;
            onProgressRef.current?.(clamped);
          }
        },
      };
    }

    let rafId = 0;
    const syncProgress = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        onProgressRef.current?.(video.currentTime / video.duration);
      }
      if (!video.paused && !video.ended) {
        rafId = window.requestAnimationFrame(syncProgress);
      }
    };

    const onPlay = () => {
      setVideoPlaying(true);
      onPlayingRef.current?.();
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(syncProgress);
    };
    const onPause = () => {
      setVideoPlaying(false);
      window.cancelAnimationFrame(rafId);
    };
    const onTimeUpdate = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        onProgressRef.current?.(video.currentTime / video.duration);
      }
    };

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('seeked', onTimeUpdate);
    if (!video.paused) rafId = window.requestAnimationFrame(syncProgress);

    return () => {
      window.cancelAnimationFrame(rafId);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('seeked', onTimeUpdate);
      if (stageRef) stageRef.current = null;
    };
  }, [item.kind, mediaSrc, stageRef]);

  useEffect(() => {
    return () => {
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-black" aria-hidden="true" />
    );
  }

  if (item.kind === 'video' && mediaSrc) {
    const toggleVideoPlay = () => {
      if (chromeHidden && onRevealChrome) {
        onRevealChrome();
        return;
      }
      const v = videoRef.current;
      if (!v) return;
      if (v.paused) {
        void v.play().catch(() => {});
      } else {
        v.pause();
      }
      setVideoHudVisible(true);
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = window.setTimeout(() => setVideoHudVisible(false), 1100);
    };

    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={videoPlaying ? 'Pause video' : 'Play video'}
        onClick={toggleVideoPlay}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            toggleVideoPlay();
          }
        }}
        className="group relative h-full w-full cursor-pointer select-none bg-black"
      >
        <video
          ref={videoRef}
          src={mediaSrc}
          poster={resolveThumbSrc(item)}
          preload="metadata"
          autoPlay
          loop
          muted={muted}
          playsInline
          className="h-full w-full object-contain bg-black"
        />

        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${
            !chromeHidden && (!videoPlaying || videoHudVisible)
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs ring-1 ring-white/25">
            {videoPlaying ? (
              <Pause className="h-5 w-5 fill-current" />
            ) : (
              <Play className="h-5 w-5 translate-x-0.5 fill-current" />
            )}
          </span>
        </span>

        {!chromeHidden && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
            }}
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/20 hover:bg-black/75 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        )}
      </div>
    );
  }

  if (item.kind === 'video' && !mediaSrc) {
    return (
      <div className="relative h-full w-full bg-black">
        <BharteaThumbImage item={item} className="h-full w-full object-cover opacity-55" />
        <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4 text-center">
          <p className="text-xs font-semibold text-white">
            Video file is unavailable on this device.
          </p>
        </div>
      </div>
    );
  }

  if (item.kind === 'youtube' && item.youtubeId) {
    return (
      <YouTubeVideoStage
        youtubeId={item.youtubeId}
        title={item.title}
        isLive={item.isLive}
        autoPlay
        thumbnailUrl={resolveThumbSrc(item)}
        stageRef={stageRef}
        onProgress={onProgress}
      />
    );
  }

  if (item.kind === 'image') {
    const imgItem = mediaSrc ? { ...item, thumbnailUrl: mediaSrc } : item;
    return (
      <div
        onClick={() => {
          if (chromeHidden && onRevealChrome) onRevealChrome();
        }}
        className="h-full w-full bg-black"
      >
        <BharteaThumbImage
          item={imgItem}
          className="h-full w-full select-none bg-black object-contain"
        />
      </div>
    );
  }

  return (
    <ProceduralAnimationCanvas
      item={item}
      preset={item.animationPreset ?? 'focus-loop'}
      thumbSrc={resolveThumbSrc(item)}
      stageRef={stageRef}
      onProgress={onProgress}
      chromeHidden={chromeHidden}
      onRevealChrome={onRevealChrome}
    />
  );
};

export const BharteaFeed: React.FC<BharteaFeedProps> = ({
  category,
  items,
  subCategories: customSubCategories = [],
  isOnline = true,
  onRequireInternet,
  onDetailOpenChange,
  autoOpenFirstKey = 0,
}) => {
  const [selected, setSelected] = useState<BharteaItem | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadingBlob, setLoadingBlob] = useState(false);
  const [dropdownBlobUrl, setDropdownBlobUrl] = useState<string | null>(null);
  const [loadingDropdownBlob, setLoadingDropdownBlob] = useState(false);
  const [isAnimInfoOpen, setIsAnimInfoOpen] = useState(false);
  const [isAnimChromeHidden, setIsAnimChromeHidden] = useState(false);
  const [isVideoSearchActive, setIsVideoSearchActive] = useState(false);
  const [ytState, setYtState] = useState<YouTubePlayerStateSnapshot>(createInitialYtState);
  const [swipeDir, setSwipeDir] = useState<1 | -1>(1);
  const [dragX, setDragX] = useState(0);
  const [viewerBodyEl, setViewerBodyEl] = useState<HTMLDivElement | null>(null);
  const animStageRef = useRef<AnimStageHandle | null>(null);
  const animScrollRef = useRef<HTMLDivElement | null>(null);
  const timelineFillRef = useRef<HTMLDivElement | null>(null);
  const timelineThumbRef = useRef<HTMLDivElement | null>(null);
  const swipeStateRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    startTime: number;
    axis: 'x' | 'y' | null;
    source: 'touch' | 'pointer';
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const lastScrollAtRef = useRef(0);
  const programmaticResetAtRef = useRef(0);
  const suppressTapRevealRef = useRef(false);
  const lastDownAtRef = useRef(0);
  const tapDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const scrollTopMapRef = useRef<WeakMap<EventTarget, number>>(new WeakMap());

  const assignViewerBodyRef = useCallback((el: HTMLDivElement | null) => {
    animScrollRef.current = el;
    setViewerBodyEl(el);
  }, []);

  useEffect(() => {
    return () => {
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const clearSelectedOnExit = () => {
      setSelected(null);
    };
    window.addEventListener('pagehide', clearSelectedOnExit);
    window.addEventListener('beforeunload', clearSelectedOnExit);
    return () => {
      window.removeEventListener('pagehide', clearSelectedOnExit);
      window.removeEventListener('beforeunload', clearSelectedOnExit);
    };
  }, []);

  const handleAnimProgress = useCallback((fraction: number) => {
    const pct = `${(Math.min(1, Math.max(0, fraction)) * 100).toFixed(2)}%`;
    if (timelineFillRef.current) timelineFillRef.current.style.width = pct;
    if (timelineThumbRef.current) timelineThumbRef.current.style.left = pct;
  }, []);

  const handleAnimSeek = useCallback(
    (fraction: number) => {
      const clamped = Math.min(1, Math.max(0, fraction));
      handleAnimProgress(clamped);
      animStageRef.current?.seekTo(clamped);
    },
    [handleAnimProgress]
  );

  const [nowMs, setNowMs] = useState(() => Date.now());

  // Automatically reveal scheduled items the moment their publish date/time arrives
  useEffect(() => {
    const syncNow = () => setNowMs(Date.now());

    let nextPublishAt = Infinity;
    for (const it of items) {
      if (
        it.category === category &&
        !it.hidden &&
        typeof it.publishAt === 'number' &&
        it.publishAt > nowMs &&
        it.publishAt < nextPublishAt
      ) {
        nextPublishAt = it.publishAt;
      }
    }

    let timer: number | undefined;
    if (Number.isFinite(nextPublishAt)) {
      const waitMs = Math.min(Math.max(1000, nextPublishAt - nowMs + 250), 24 * 60 * 60 * 1000);
      timer = window.setTimeout(syncNow, waitMs);
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') syncNow();
    };
    window.addEventListener('focus', syncNow);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('focus', syncNow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [items, category, nowMs]);

  const subCategories = useMemo(
    () => [ALL_SUBCATEGORY_ID, ...customSubCategories],
    [customSubCategories]
  );
  const [activeSubCategory, setActiveSubCategory] = useState<string>(ALL_SUBCATEGORY_ID);
  const [subSwipeDir, setSubSwipeDir] = useState<1 | -1>(1);
  const subFeedScrollRef = useRef<HTMLDivElement>(null);

  // Ensure active sub-category resets to All if removed or renamed
  useEffect(() => {
    if (
      activeSubCategory !== ALL_SUBCATEGORY_ID &&
      !customSubCategories.includes(activeSubCategory)
    ) {
      setActiveSubCategory(ALL_SUBCATEGORY_ID);
    }
  }, [customSubCategories, activeSubCategory]);

  const activeSubIndex = Math.max(0, subCategories.indexOf(activeSubCategory));

  const selectSubCategory = useCallback(
    (nextCat: string) => {
      const nextIdx = subCategories.indexOf(nextCat);
      if (nextIdx === -1 || nextCat === activeSubCategory) return;
      setSubSwipeDir(nextIdx > activeSubIndex ? 1 : -1);
      setActiveSubCategory(nextCat);
      subFeedScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    },
    [subCategories, activeSubCategory, activeSubIndex]
  );

  const allSectionItems = useMemo(
    () =>
      items
        .filter(
          (it) =>
            it.category === category &&
            !it.hidden &&
            isBharteaItemPublished(it, nowMs)
        )
        .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt),
    [items, category, nowMs]
  );

  const visibleItems = useMemo(
    () =>
      activeSubCategory === ALL_SUBCATEGORY_ID
        ? allSectionItems
        : allSectionItems.filter((it) => matchesBharteaSubCategory(it, activeSubCategory)),
    [allSectionItems, activeSubCategory]
  );

  const selectedIndex = useMemo(
    () => (selected ? visibleItems.findIndex((it) => it.id === selected.id) : -1),
    [selected, visibleItems]
  );

  const goToRelativeItem = useCallback(
    (delta: 1 | -1) => {
      if (selectedIndex === -1 || visibleItems.length <= 1) return;
      const nextIdx = (selectedIndex + delta + visibleItems.length) % visibleItems.length;
      if (nextIdx === selectedIndex) return;
      setSwipeDir(delta);
      const nextItem = visibleItems[nextIdx];
      setSelected(nextItem);
      try {
        window.history.replaceState({ bharteaDetail: nextItem.id }, '');
      } catch {
        // ignore history errors inside restricted frames
      }
    },
    [selectedIndex, visibleItems]
  );

  const goToRelativeItemRef = useRef(goToRelativeItem);
  goToRelativeItemRef.current = goToRelativeItem;
  const canSwipeItemsRef = useRef(false);
  canSwipeItemsRef.current = selectedIndex !== -1 && visibleItems.length > 1;

  const isDetailOpen = Boolean(selected);
  const lastAutoOpenKeyRef = useRef(0);

  // Offline readiness: local uploads, articles, built-in animations, OR remote POST/ANIMATION media already saved once on-device
  const isBharteaItemOfflineReady = useCallback((item: BharteaItem): boolean => {
    if (
      Boolean(item.hasBlob) ||
      item.sourceType === 'upload' ||
      item.kind === 'article' ||
      Boolean(item.animationPreset)
    ) {
      return true;
    }
    if (item.category === 'post' || item.category === 'animation') {
      if (item.url && isMediaUrlCachedOffline(item.url)) return true;
      if (item.kind === 'image') {
        if (item.url && isThumbUrlCachedOffline(item.url)) return true;
        if (
          item.thumbnailUrl &&
          (isMediaUrlCachedOffline(item.thumbnailUrl) || isThumbUrlCachedOffline(item.thumbnailUrl))
        ) {
          return true;
        }
      }
    }
    return false;
  }, []);

  // Auto-open the first animation video when entered via double-clicking the Home animation
  useEffect(() => {
    if (
      category === 'animation' &&
      autoOpenFirstKey > 0 &&
      autoOpenFirstKey !== lastAutoOpenKeyRef.current &&
      visibleItems.length > 0
    ) {
      const firstItem = visibleItems[0];
      if (!isOnline && !isBharteaItemOfflineReady(firstItem)) return;
      lastAutoOpenKeyRef.current = autoOpenFirstKey;
      setSwipeDir(1);
      setIsAnimInfoOpen(false);
      setIsAnimChromeHidden(false);
      setSelected(firstItem);
    }
  }, [category, autoOpenFirstKey, isOnline, visibleItems, isBharteaItemOfflineReady]);

  // Only close online-only items if internet drops; keep saved offline POST & ANIMATION items open
  useEffect(() => {
    if (!isOnline && selected && !isBharteaItemOfflineReady(selected)) {
      setSelected(null);
    }
  }, [isOnline, selected, isBharteaItemOfflineReady]);

  useEffect(() => {
    onDetailOpenChange?.(category, isDetailOpen);
    return () => {
      onDetailOpenChange?.(category, false);
    };
  }, [category, isDetailOpen, onDetailOpenChange]);

  // Manage history entry and Escape / Back close cleanly
  // without tearing down history when swiping between items inside the viewer.
  useEffect(() => {
    if (!isDetailOpen) return;

    let closedViaPopstate = false;

    try {
      window.history.pushState({ bharteaDetail: true }, '');
    } catch {
      // ignore history errors inside restricted frames
    }

    const onPopState = () => {
      closedViaPopstate = true;
      setSelected(null);
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('popstate', onPopState);
      if (!closedViaPopstate && window.history.state?.bharteaDetail) {
        try {
          window.history.back();
        } catch {
          // ignore
        }
      }
    };
  }, [isDetailOpen]);

  // Keyboard shortcuts (Escape to close, Left/Right to move between items)
  useEffect(() => {
    if (!isDetailOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
      else if (e.key === 'ArrowRight') goToRelativeItem(1);
      else if (e.key === 'ArrowLeft') goToRelativeItem(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDetailOpen, goToRelativeItem]);

  // Always keep dropdown closed by default across POST, ANIMATION, and VIDEO
  useEffect(() => {
    setIsAnimInfoOpen(false);
    setIsAnimChromeHidden(false);
    setDragX(0);
    swipeStateRef.current = null;
    programmaticResetAtRef.current = performance.now();
    lastScrollAtRef.current = 0;
    suppressTapRevealRef.current = false;
    lastDownAtRef.current = 0;
    tapDownPosRef.current = null;
    scrollTopMapRef.current = new WeakMap();
    handleAnimProgress(0);
    animScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [selected?.id, selected?.category, selected?.kind, handleAnimProgress]);

  // Load uploaded blob OR automatically serve/save-once remote POST & ANIMATION media permanently offline
  useEffect(() => {
    if (!selected) {
      setBlobUrl(null);
      setLoadingBlob(false);
      return;
    }

    if (selected.sourceType === 'upload' && selected.hasBlob) {
      let active = true;
      let createdUrl: string | null = null;
      setBlobUrl(null);
      setLoadingBlob(true);
      void getBharteaBlob(selected.id).then((blob) => {
        if (!active) return;
        if (blob) {
          createdUrl = URL.createObjectURL(blob);
          setBlobUrl(createdUrl);
        } else {
          setBlobUrl(null);
        }
        setLoadingBlob(false);
      });

      return () => {
        active = false;
        if (createdUrl) URL.revokeObjectURL(createdUrl);
      };
    }

    const canCacheRemote =
      (selected.category === 'post' || selected.category === 'animation') &&
      selected.sourceType === 'url' &&
      (selected.kind === 'image' || selected.kind === 'pdf' || selected.kind === 'video');
    const safeUrl = selected.url ? sanitizeSafeUrl(selected.url) : null;

    if (!canCacheRemote || !safeUrl || !isCacheableOfflineMediaUrl(safeUrl)) {
      setBlobUrl(null);
      setLoadingBlob(false);
      return;
    }

    let active = true;
    setBlobUrl(null);
    setLoadingBlob(false);

    void getCachedMediaObjectUrl(safeUrl).then(async (cachedUrl) => {
      if (!active) return;
      if (cachedUrl) {
        setBlobUrl(cachedUrl);
        return;
      }
      if (selected.kind === 'image') {
        const thumbCached = await getCachedThumbnailUrl(safeUrl);
        if (!active) return;
        if (thumbCached) {
          setBlobUrl(thumbCached);
          return;
        }
      }
      // Save once in background while online so future offline visits need zero internet
      if (typeof navigator === 'undefined' || navigator.onLine) {
        void downloadAndCacheMedia(safeUrl).then((savedUrl) => {
          if (active && savedUrl) setBlobUrl(savedUrl);
        });
      }
    });

    return () => {
      active = false;
    };
  }, [selected]);

  // Load uploaded dropdown attachment OR cache-once remote POST/ANIMATION PDF/image permanently offline
  useEffect(() => {
    const dd = selected?.dropdownContent;
    if (!selected || !dd) {
      setDropdownBlobUrl(null);
      setLoadingDropdownBlob(false);
      return;
    }

    if (dd.sourceType === 'upload' && dd.hasBlob) {
      let active = true;
      let createdUrl: string | null = null;
      setDropdownBlobUrl(null);
      setLoadingDropdownBlob(true);
      void getBharteaDropdownBlob(selected.id).then((blob) => {
        if (!active) return;
        if (blob) {
          createdUrl = URL.createObjectURL(blob);
          setDropdownBlobUrl(createdUrl);
        } else {
          setDropdownBlobUrl(null);
        }
        setLoadingDropdownBlob(false);
      });

      return () => {
        active = false;
        if (createdUrl) URL.revokeObjectURL(createdUrl);
      };
    }

    const canCacheDd =
      (selected.category === 'post' || selected.category === 'animation') &&
      dd.sourceType === 'url' &&
      (dd.kind === 'image' || dd.kind === 'pdf');
    const ddSafeUrl = dd.url ? sanitizeSafeUrl(dd.url) : null;

    if (!canCacheDd || !ddSafeUrl || !isCacheableOfflineMediaUrl(ddSafeUrl)) {
      setDropdownBlobUrl(null);
      setLoadingDropdownBlob(false);
      return;
    }

    let active = true;
    setDropdownBlobUrl(null);
    setLoadingDropdownBlob(false);

    void getCachedMediaObjectUrl(ddSafeUrl).then((cachedUrl) => {
      if (!active) return;
      if (cachedUrl) {
        setDropdownBlobUrl(cachedUrl);
        return;
      }
      if (typeof navigator === 'undefined' || navigator.onLine) {
        void downloadAndCacheMedia(ddSafeUrl).then((savedUrl) => {
          if (active && savedUrl) setDropdownBlobUrl(savedUrl);
        });
      }
    });

    return () => {
      active = false;
    };
  }, [selected]);

  const triggerSuppressNextClick = useCallback(() => {
    suppressNextClickRef.current = true;
    if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressNextClickRef.current = false;
      suppressTimerRef.current = null;
    }, 320);
  }, []);

  const isInteractiveSwipeBlocker = useCallback((target: EventTarget | null) => {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        'button, a, input, textarea, select, iframe, [role="slider"], [data-yt-control-bar="1"]'
      )
    );
  }, []);

  // Native non-passive touch listeners so horizontal swipes lock cleanly without scroll hijacking or touchcancel
  useEffect(() => {
    if (!viewerBodyEl) return;

    const onTouchStart = (e: TouchEvent) => {
      if (!canSwipeItemsRef.current || e.touches.length !== 1) {
        if (swipeStateRef.current?.source === 'touch') {
          swipeStateRef.current = null;
          setDragX(0);
        }
        return;
      }
      if (isInteractiveSwipeBlocker(e.target)) return;
      const t = e.touches[0];
      swipeStateRef.current = {
        startX: t.clientX,
        startY: t.clientY,
        lastX: t.clientX,
        startTime: performance.now(),
        axis: null,
        source: 'touch',
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      const s = swipeStateRef.current;
      if (!s || s.source !== 'touch') return;
      if (e.touches.length !== 1) {
        swipeStateRef.current = null;
        setDragX(0);
        return;
      }
      const t = e.touches[0];
      const dx = t.clientX - s.startX;
      const dy = t.clientY - s.startY;
      s.lastX = t.clientX;
      if (s.axis === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        s.axis = Math.abs(dx) >= Math.abs(dy) * 1.05 ? 'x' : 'y';
      }
      if (s.axis !== 'x') return;
      if (e.cancelable) e.preventDefault();
      setDragX(dx);
    };

    const finishTouch = (e: TouchEvent) => {
      const s = swipeStateRef.current;
      if (!s || s.source !== 'touch') return;
      swipeStateRef.current = null;
      if (s.axis !== 'x') {
        setDragX(0);
        return;
      }
      const endX = e.changedTouches[0]?.clientX ?? s.lastX;
      const dx = endX - s.startX;
      const dt = Math.max(1, performance.now() - s.startTime);
      const passedThreshold = Math.abs(dx) > 42 || (Math.abs(dx) > 20 && dt < 280);
      setDragX(0);
      if (!passedThreshold) return;
      triggerSuppressNextClick();
      if (dx < 0) goToRelativeItemRef.current(1);
      else goToRelativeItemRef.current(-1);
    };

    // Capture scroll events from both viewerBodyEl and nested scroll containers (e.g., PDF viewer)
    const onAnyScroll = (e: Event) => {
      const now = performance.now();
      const target = e.target;
      const nextTop =
        target instanceof Element
          ? target.scrollTop
          : target === document
            ? document.documentElement.scrollTop
            : 0;
      const prevTop = target ? scrollTopMapRef.current.get(target) : undefined;
      if (target) {
        scrollTopMapRef.current.set(target, nextTop);
      }

      if (now - programmaticResetAtRef.current < 180) return;

      const moved =
        prevTop !== undefined ? Math.abs(nextTop - prevTop) >= 3 : nextTop >= 3;
      if (!moved) return;

      lastScrollAtRef.current = now;
      if (tapDownPosRef.current !== null) {
        suppressTapRevealRef.current = true;
      }
      setIsAnimChromeHidden(true);
    };

    const recordGestureDown = (x: number, y: number) => {
      const now = performance.now();
      const isNewGesture = now - lastDownAtRef.current > 80;
      lastDownAtRef.current = now;
      tapDownPosRef.current = { x, y };
      const wasScrolling =
        lastScrollAtRef.current > 0 && now - lastScrollAtRef.current < 500;
      if (isNewGesture) {
        suppressTapRevealRef.current = wasScrolling;
      } else if (wasScrolling) {
        suppressTapRevealRef.current = true;
      }
    };

    const recordGestureMove = (x: number, y: number) => {
      const down = tapDownPosRef.current;
      if (!down) return;
      if (Math.hypot(x - down.x, y - down.y) > 8) {
        suppressTapRevealRef.current = true;
      }
    };

    const clearGestureDown = () => {
      tapDownPosRef.current = null;
    };

    const onCaptureTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      recordGestureDown(t.clientX, t.clientY);
    };

    const onCaptureTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      recordGestureMove(t.clientX, t.clientY);
    };

    const onCapturePointerDown = (e: PointerEvent) => {
      recordGestureDown(e.clientX, e.clientY);
    };

    const onCapturePointerMove = (e: PointerEvent) => {
      recordGestureMove(e.clientX, e.clientY);
    };

    viewerBodyEl.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
    viewerBodyEl.addEventListener('touchstart', onCaptureTouchStart, { capture: true, passive: true });
    viewerBodyEl.addEventListener('touchmove', onCaptureTouchMove, { capture: true, passive: true });
    viewerBodyEl.addEventListener('touchend', clearGestureDown, { capture: true, passive: true });
    viewerBodyEl.addEventListener('touchcancel', clearGestureDown, { capture: true, passive: true });
    viewerBodyEl.addEventListener('pointerdown', onCapturePointerDown, { capture: true, passive: true });
    viewerBodyEl.addEventListener('pointermove', onCapturePointerMove, { capture: true, passive: true });
    viewerBodyEl.addEventListener('pointerup', clearGestureDown, { capture: true, passive: true });
    viewerBodyEl.addEventListener('pointercancel', clearGestureDown, { capture: true, passive: true });

    viewerBodyEl.addEventListener('touchstart', onTouchStart, { passive: true });
    viewerBodyEl.addEventListener('touchmove', onTouchMove, { passive: false });
    viewerBodyEl.addEventListener('touchend', finishTouch, { passive: true });
    viewerBodyEl.addEventListener('touchcancel', finishTouch, { passive: true });

    return () => {
      viewerBodyEl.removeEventListener('scroll', onAnyScroll, true);
      viewerBodyEl.removeEventListener('touchstart', onCaptureTouchStart, true);
      viewerBodyEl.removeEventListener('touchmove', onCaptureTouchMove, true);
      viewerBodyEl.removeEventListener('touchend', clearGestureDown, true);
      viewerBodyEl.removeEventListener('touchcancel', clearGestureDown, true);
      viewerBodyEl.removeEventListener('pointerdown', onCapturePointerDown, true);
      viewerBodyEl.removeEventListener('pointermove', onCapturePointerMove, true);
      viewerBodyEl.removeEventListener('pointerup', clearGestureDown, true);
      viewerBodyEl.removeEventListener('pointercancel', clearGestureDown, true);

      viewerBodyEl.removeEventListener('touchstart', onTouchStart);
      viewerBodyEl.removeEventListener('touchmove', onTouchMove);
      viewerBodyEl.removeEventListener('touchend', finishTouch);
      viewerBodyEl.removeEventListener('touchcancel', finishTouch);
    };
  }, [viewerBodyEl, isInteractiveSwipeBlocker, triggerSuppressNextClick]);

  // Window-scoped pointer drag listeners for reliable mouse/pen swipe even if pointer leaves the container
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const s = swipeStateRef.current;
      if (!s || s.source !== 'pointer') return;
      const dx = e.clientX - s.startX;
      const dy = e.clientY - s.startY;
      s.lastX = e.clientX;
      if (s.axis === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        s.axis = Math.abs(dx) >= Math.abs(dy) * 1.05 ? 'x' : 'y';
      }
      if (s.axis !== 'x') return;
      e.preventDefault();
      setDragX(dx);
    };

    const finishPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const s = swipeStateRef.current;
      if (!s || s.source !== 'pointer') return;
      swipeStateRef.current = null;
      if (s.axis !== 'x') {
        setDragX(0);
        return;
      }
      const dx = (Number.isFinite(e.clientX) ? e.clientX : s.lastX) - s.startX;
      const dt = Math.max(1, performance.now() - s.startTime);
      const passedThreshold = Math.abs(dx) > 42 || (Math.abs(dx) > 20 && dt < 280);
      setDragX(0);
      if (!passedThreshold) return;
      triggerSuppressNextClick();
      if (dx < 0) goToRelativeItemRef.current(1);
      else goToRelativeItemRef.current(-1);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishPointer);
      window.removeEventListener('pointercancel', finishPointer);
    };
  }, [triggerSuppressNextClick]);

  const handleDetailPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (
        !canSwipeItemsRef.current ||
        e.pointerType === 'touch' ||
        e.button !== 0
      ) {
        return;
      }
      if (isInteractiveSwipeBlocker(e.target)) return;
      swipeStateRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        startTime: performance.now(),
        axis: null,
        source: 'pointer',
      };
    },
    [isInteractiveSwipeBlocker]
  );

  const handleViewerClickCapture = useCallback((e: React.MouseEvent) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = null;
      }
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  const handleGuardedRevealChrome = useCallback(() => {
    if (suppressTapRevealRef.current) {
      suppressTapRevealRef.current = false;
      return;
    }
    if (lastScrollAtRef.current > 0 && performance.now() - lastScrollAtRef.current < 450) {
      return;
    }
    setIsAnimChromeHidden(false);
  }, []);

  const handleBlankScreenClick = useCallback((e: React.MouseEvent) => {
    const target = e.target as Element | null;
    if (
      target &&
      target.closest('button, a, input, textarea, select, [role="slider"], [data-yt-control-bar="1"]')
    ) {
      return;
    }
    if (suppressTapRevealRef.current) {
      suppressTapRevealRef.current = false;
      return;
    }
    if (lastScrollAtRef.current > 0 && performance.now() - lastScrollAtRef.current < 450) {
      return;
    }
    setIsAnimChromeHidden((h) => !h);
  }, []);

  const canSwipeMultiple = visibleItems.length > 1;
  // Narrow middle-only swipe strips so YouTube's top-right Settings gear, Share, CC, and Fullscreen icons are 100% clickable
  const renderIframeSwipeEdges = () =>
    canSwipeMultiple ? (
      <>
        <div
          aria-hidden="true"
          data-swipe-edge="left"
          className="absolute left-0 top-14 bottom-16 z-10 w-3 touch-pan-y sm:w-4"
        />
        <div
          aria-hidden="true"
          data-swipe-edge="right"
          className="absolute right-0 top-14 bottom-16 z-10 w-3 touch-pan-y sm:w-4"
        />
      </>
    ) : null;

  const ariaLabel =
    category === 'animation' ? 'ANIMATION' : category === 'post' ? 'POST' : 'VIDEO';

  const safeSelectedUrl = selected?.url ? sanitizeSafeUrl(selected.url) : null;
  const activeMediaSrc = blobUrl || safeSelectedUrl || '';

  return (
    <>
      <main
        key={category}
        aria-label={ariaLabel}
        className="flex min-h-0 w-full flex-1 flex-col overflow-hidden"
      >
        {subCategories.length > 0 && (
          <BharteaCategoryBar
            section={category}
            categories={subCategories}
            activeCategory={activeSubCategory}
            onSelectCategory={selectSubCategory}
          />
        )}

        {category === 'video' && (
          <VideoYouTubeBar
            isOnline={isOnline}
            onRequireInternet={onRequireInternet}
            onPlayItem={(item) => {
              if (isUnsafeBharteaItem(item)) return;
              setSelected(item);
            }}
            onSearchActiveChange={setIsVideoSearchActive}
          />
        )}

        {!(category === 'video' && isVideoSearchActive) && (
        <div
          ref={subFeedScrollRef}
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-0 pt-1.5 pb-14 sm:pt-2.5 md:px-4 md:pt-3 lg:px-6 lg:pt-4 xl:px-8"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${category}-${activeSubCategory}`}
              initial={{ opacity: 0.4, x: subSwipeDir * 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0.35, x: -subSwipeDir * 36 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="w-full will-change-transform"
            >
              {visibleItems.length > 0 ? (
                <div
                  className={
                    category === 'video'
                      ? 'grid w-full grid-cols-2 gap-x-2 gap-y-2.5 sm:gap-x-3 sm:gap-y-3.5 lg:grid-cols-4 lg:gap-4'
                      : 'grid w-full grid-cols-2 gap-x-2 gap-y-2.5 sm:gap-x-3 sm:gap-y-3.5 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-4 xl:grid-cols-5 xl:gap-5'
                  }
                >
                  {visibleItems.map((item, idx) => {
                    const isLeft = idx % 2 === 0;
                    const isPlayable =
                      category === 'animation' ||
                      item.kind === 'video' ||
                      item.kind === 'youtube';
                    const thumbCornerClass = isLeft
                      ? 'rounded-l-none rounded-r-[6px] border-l-0 md:rounded-xl md:border-l'
                      : 'rounded-r-none rounded-l-[6px] border-r-0 md:rounded-xl md:border-r';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={item.title}
                        onClick={() => {
                          if (isUnsafeBharteaItem(item)) return;
                          const isOfflineReady = isBharteaItemOfflineReady(item);
                          const onlineNow =
                            isOnline && (typeof navigator === 'undefined' ? true : navigator.onLine);
                          if (!isOfflineReady && !onlineNow) {
                            onRequireInternet?.();
                            return;
                          }
                          setSelected(item);
                        }}
                        className="group block w-full min-w-0 bg-transparent p-0 focus-visible:outline-none cursor-pointer"
                      >
                        {/* Thumbnail-only 16:9 Grid Card */}
                        <div
                          className={`relative aspect-video w-full overflow-hidden border border-black/12 bg-neutral-100 shadow-xs transition-all group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-red-500 dark:border-white/15 dark:bg-black/35 ${thumbCornerClass}`}
                        >
                          <BharteaThumbImage item={item} />

                          {isPlayable && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 flex items-center justify-center"
                            >
                              <motion.span
                                animate={{
                                  color: [
                                    '#ff3b30',
                                    '#fbbf24',
                                    '#22c55e',
                                    '#06b6d4',
                                    '#3b82f6',
                                    '#a855f7',
                                    '#ec4899',
                                    '#ff3b30',
                                  ],
                                  scale: [1, 1.15, 1],
                                }}
                                transition={{
                                  color: {
                                    duration: 5.5,
                                    repeat: Infinity,
                                    ease: 'linear',
                                    delay: (idx % 4) * 0.4,
                                  },
                                  scale: {
                                    duration: 1.6,
                                    repeat: Infinity,
                                    ease: 'easeInOut',
                                    delay: (idx % 4) * 0.25,
                                  },
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] ring-1 ring-white/30 backdrop-blur-[1px] sm:h-10 sm:w-10 lg:h-11 lg:w-11"
                              >
                                <Play className="h-3.5 w-3.5 translate-x-0.5 fill-current stroke-white/85 stroke-[1.2] sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
                              </motion.span>
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : activeSubCategory !== ALL_SUBCATEGORY_ID ? (
                <div className="mx-3 my-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/15 bg-white/80 px-5 py-10 text-center dark:border-white/15 dark:bg-white/[0.04] md:mx-0">
                  <p className="text-sm font-bold text-neutral-800 dark:text-neutral-100">
                    No {ariaLabel.toLowerCase()} in &ldquo;{activeSubCategory}&rdquo; yet
                  </p>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    Tap another category above or view all items.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectSubCategory(ALL_SUBCATEGORY_ID)}
                    className="mt-4 inline-flex min-h-[36px] items-center justify-center rounded-lg bg-neutral-900 px-4 text-xs font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 cursor-pointer"
                  >
                    Show All
                  </button>
                </div>
              ) : (
                <div className="h-full w-full" />
              )}

              {category === 'video' ? (
                <PrivacyAssuranceDropdown
                  variant="full-bleed"
                  resetKey={`${category}-${activeSubCategory}`}
                  className="mt-6"
                />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>
        )}
      </main>

      {/* Dedicated Full-Screen Content Page rendered via Portal on document.body */}
      {selected &&
        typeof document !== 'undefined' &&
        createPortal(
          <motion.div
            key={`viewer-${selected.category}`}
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onDragStart={(e) => e.preventDefault()}
            className="fixed inset-0 z-[90] flex flex-col overscroll-x-none bg-[#f2f3f5] text-neutral-900 dark:bg-[#141414] dark:text-[#f5f5f5]"
          >
            {/* Dedicated Page Top Header — floating overlay (zero reserved space) above text, PDF, image & video */}
            <header
              aria-hidden={isAnimChromeHidden}
              className={`absolute inset-x-0 top-0 z-30 flex h-10 items-center justify-between gap-2 px-2.5 transition-opacity duration-200 sm:h-11 sm:px-5 lg:px-7 ${
                isAnimChromeHidden
                  ? 'pointer-events-none opacity-0'
                  : 'pointer-events-auto border-b border-black/10 bg-white/90 opacity-100 backdrop-blur-md dark:border-white/12 dark:bg-[#262626]/90'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Back"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-black/12 bg-white/90 px-2.5 text-xs font-bold text-neutral-800 hover:bg-neutral-100 dark:border-white/15 dark:bg-black/45 dark:text-white dark:hover:bg-black/65 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                {activeMediaSrc && selected.kind !== 'youtube' && selected.kind !== 'article' && (
                  <a
                    href={activeMediaSrc}
                    download={selected.sourceType === 'upload' ? selected.fileName || selected.title : undefined}
                    target={selected.sourceType === 'url' ? '_blank' : undefined}
                    rel={selected.sourceType === 'url' ? 'noopener noreferrer' : undefined}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/12 bg-white/90 px-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-white/15 dark:bg-black/45 dark:text-white dark:hover:bg-black/65"
                  >
                    {selected.sourceType === 'upload' ? (
                      <>
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Download</span>
                      </>
                    ) : (
                      <>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Open</span>
                      </>
                    )}
                  </a>
                )}
              </div>
            </header>

            {/* Transparent top tap strip when chrome is auto-hidden so 1 tap always brings back the Top Navigation Bar */}
            {isAnimChromeHidden && (
              <div
                aria-hidden="true"
                onClick={(e) => {
                  e.stopPropagation();
                  handleGuardedRevealChrome();
                }}
                className="absolute inset-x-0 top-0 z-20 h-10 cursor-pointer sm:h-11"
              />
            )}

            {/* Dedicated Animation Video Page: 100% full width 16:9 video, interactive all-color timeline below video, tap empty space to hide/show controls */}
            {selected.category === 'animation' ? (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div
                  ref={assignViewerBodyRef}
                  onPointerDown={handleDetailPointerDown}
                  onClickCapture={handleViewerClickCapture}
                  onClick={handleBlankScreenClick}
                  className="flex min-h-0 flex-1 flex-col items-stretch overflow-x-hidden overflow-y-auto overscroll-x-none pt-0 touch-pan-y select-none cursor-pointer"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={selected.id}
                      initial={{ opacity: 0.45, x: swipeDir * 64 }}
                      animate={{ opacity: 1, x: dragX }}
                      exit={{ opacity: 0.45, x: -swipeDir * 64 }}
                      transition={
                        dragX !== 0
                          ? { duration: 0 }
                          : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
                      }
                      onClick={(e) => {
                        if (selected.kind !== 'image') e.stopPropagation();
                      }}
                      className="relative aspect-video w-full max-h-[calc(100dvh-52px)] shrink-0 overflow-hidden bg-black will-change-transform cursor-default"
                    >
                      <AnimationVideoStage
                        item={selected}
                        mediaSrc={activeMediaSrc || undefined}
                        loading={loadingBlob}
                        stageRef={animStageRef}
                        onProgress={handleAnimProgress}
                        chromeHidden={isAnimChromeHidden}
                        onRevealChrome={handleGuardedRevealChrome}
                      />
                      {selected.kind === 'youtube' && selected.youtubeId && renderIframeSwipeEdges()}
                    </motion.div>
                  </AnimatePresence>

                  {/* Interactive multi-color timeline + transparent dropdown icon — opacity-only so nothing ever moves */}
                  <div
                    aria-hidden={isAnimChromeHidden}
                    className={`w-full shrink-0 transition-opacity duration-200 ${
                      isAnimChromeHidden ? 'pointer-events-none opacity-0' : 'opacity-100'
                    }`}
                  >
                    {selected.kind !== 'image' && (
                      <InteractiveSpectrumTimeline
                        fillRef={timelineFillRef}
                        thumbRef={timelineThumbRef}
                        onSeek={handleAnimSeek}
                      />
                    )}

                    {/* Transparent dropdown icon (no box/border) */}
                    <div className="flex w-full shrink-0 justify-center py-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsAnimInfoOpen((open) => !open);
                        }}
                        aria-expanded={isAnimInfoOpen}
                        aria-label={isAnimInfoOpen ? 'Hide video information' : 'Show video information'}
                        className="flex h-8 w-10 items-center justify-center bg-transparent p-0 text-neutral-600/80 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 dark:text-neutral-300/80 dark:hover:text-white cursor-pointer"
                      >
                        <ChevronDown
                          className="h-5 w-5"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>

                  {/* Full-width (100%) PDF-style information sheet — stays visible while scrolling full screen under overlay header */}
                  {isAnimInfoOpen && (
                    <section
                      key={`anim-info-${selected.id}`}
                      aria-label="Animation information"
                      className="w-full shrink-0 cursor-auto"
                    >
                        <article className="w-full border-y border-black/10 bg-white px-0 py-4 text-neutral-900 dark:border-white/12 dark:bg-[#1e1e1e] dark:text-[#f5f5f5] sm:py-5">
                          <div className="flex items-start gap-2.5 border-b border-black/10 px-3.5 pb-3.5 dark:border-white/12 sm:px-5">
                            <FileText
                              className="mt-0.5 h-5 w-5 shrink-0 text-neutral-500 dark:text-neutral-400"
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <h2 className="font-display text-base font-extrabold leading-snug text-neutral-900 dark:text-white sm:text-lg">
                                {selected.title}
                              </h2>
                              {selected.subtitle && (
                                <p className="mt-0.5 text-xs font-medium text-neutral-500 dark:text-neutral-400 sm:text-sm">
                                  {selected.subtitle}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 w-full space-y-3">
                            {selected.dropdownContent && (() => {
                              const dd = selected.dropdownContent;
                              const ddSafeUrl = dd.url ? sanitizeSafeUrl(dd.url) : null;
                              const ddSrc = dropdownBlobUrl || (dd.sourceType === 'url' ? ddSafeUrl : null);
                              return (
                                <div className="w-full overflow-hidden border-y border-black/10 bg-neutral-50 dark:border-white/12 dark:bg-black/40">
                                  {loadingDropdownBlob ? (
                                    <div className="flex h-40 items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
                                      Loading attachment...
                                    </div>
                                  ) : dd.kind === 'pdf' && ddSrc ? (
                                    <div className="h-[78dvh] min-h-[380px] w-full bg-black">
                                      <TracklessPdfViewer
                                        src={ddSrc}
                                        title={dd.fileName || `${selected.title} PDF`}
                                        className="h-full w-full"
                                      />
                                    </div>
                                  ) : dd.kind === 'image' && ddSrc ? (
                                    <img
                                      src={ddSrc}
                                      alt={dd.fileName || `${selected.title} attachment`}
                                      className="block max-h-[82dvh] w-full bg-black object-contain"
                                    />
                                  ) : (
                                    <div className="px-4 py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                                      {dd.kind === 'pdf' ? 'PDF' : 'Image'} attachment is unavailable on this device.
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {(() => {
                              const animSpec = getAnimationSpecById(selected.id);
                              if (animSpec) {
                                return <AnimationStudyPages spec={animSpec} />;
                              }
                              return (
                                <div className="space-y-4 px-3.5 sm:px-5">
                                  {selected.quote && (
                                    <blockquote className="flex items-start gap-2.5 rounded-lg border-l-4 border-amber-500 bg-neutral-50 px-3.5 py-2.5 text-xs font-semibold italic leading-relaxed text-neutral-800 dark:bg-black/30 dark:text-neutral-100 sm:text-sm">
                                      <Quote className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                                      <span>{selected.quote}</span>
                                    </blockquote>
                                  )}

                                  {selected.body ? (
                                    <div className="whitespace-pre-line text-sm leading-relaxed text-neutral-700 dark:text-neutral-200">
                                      {selected.body}
                                    </div>
                                  ) : !selected.dropdownContent && !selected.quote && !(selected.highlights && selected.highlights.length > 0) ? (
                                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                      No additional notes added for this animation yet.
                                    </p>
                                  ) : null}

                                  {selected.highlights && selected.highlights.length > 0 && (
                                    <div className="border-t border-black/10 pt-3.5 dark:border-white/12">
                                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                                        Key Points
                                      </h3>
                                      <ul className="mt-2.5 space-y-2">
                                        {selected.highlights.map((pt, i) => (
                                          <li
                                            key={i}
                                            className="flex items-start gap-2 text-sm leading-snug text-neutral-800 dark:text-neutral-200"
                                          >
                                            <CheckCircle2
                                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                              aria-hidden="true"
                                            />
                                            <span>{pt}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {selected.kind === 'link' && safeSelectedUrl && (
                              <div className="px-3.5 pt-1 sm:px-5">
                                <a
                                  href={safeSelectedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
                                >
                                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                                  Open Resource
                                </a>
                              </div>
                            )}
                          </div>

                          {/* Bottom Hide option to close expanded animation notes cleanly */}
                          <div className="mt-4 flex justify-center border-t border-black/10 px-3.5 pt-3.5 dark:border-white/12 sm:px-5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setIsAnimInfoOpen(false);
                                programmaticResetAtRef.current = performance.now();
                                animScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
                              }}
                              aria-label="Hide video information"
                              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-5 text-xs font-bold text-red-600 hover:bg-red-500/10 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 dark:text-red-400 dark:hover:bg-red-500/15 dark:hover:text-red-300 cursor-pointer"
                            >
                              <ChevronUp className="h-4 w-4" aria-hidden="true" />
                              <span>Hide</span>
                            </button>
                          </div>
                        </article>
                    </section>
                  )}
                </div>
              </div>
            ) : selected.category === 'post' ? (
              /* Dedicated Post Page: image directly below header, transparent dropdown icon, 100% full-width info sheet with red Hide option */
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div
                  ref={assignViewerBodyRef}
                  onPointerDown={handleDetailPointerDown}
                  onClickCapture={handleViewerClickCapture}
                  onClick={handleBlankScreenClick}
                  className="flex min-h-0 flex-1 flex-col items-stretch overflow-x-hidden overflow-y-auto overscroll-x-none pt-0 touch-pan-y select-none cursor-pointer"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={selected.id}
                      initial={{ opacity: 0.45, x: swipeDir * 64 }}
                      animate={{ opacity: 1, x: dragX }}
                      exit={{ opacity: 0.45, x: -swipeDir * 64 }}
                      transition={
                        dragX !== 0
                          ? { duration: 0 }
                          : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
                      }
                      onClick={(e) => {
                        if (selected.kind === 'video' || selected.kind === 'youtube') {
                          e.stopPropagation();
                        }
                      }}
                      className="flex w-full shrink-0 flex-col gap-0 will-change-transform cursor-default"
                    >
                      {loadingBlob ? (
                        <div className="flex aspect-video w-full items-center justify-center bg-black">
                          <p className="text-sm text-neutral-400">Loading media...</p>
                        </div>
                      ) : selected.kind === 'pdf' && activeMediaSrc ? (
                        <div className="relative h-dvh w-full">
                          <TracklessPdfViewer
                            src={activeMediaSrc}
                            title={selected.title}
                            className="h-full w-full"
                          />
                          {renderIframeSwipeEdges()}
                        </div>
                      ) : selected.kind === 'video' && activeMediaSrc ? (
                        <video
                          src={activeMediaSrc}
                          poster={resolveThumbSrc(selected)}
                          preload="metadata"
                          controls
                          autoPlay
                          playsInline
                          onCanPlay={(e) => {
                            const v = e.currentTarget;
                            if (v.paused) {
                              void v.play().catch(() => {});
                            }
                          }}
                          className="aspect-video w-full max-h-dvh bg-black object-contain"
                        />
                      ) : (selected.kind === 'pdf' || selected.kind === 'video') && !activeMediaSrc ? (
                        <div className="relative aspect-video w-full max-h-dvh overflow-hidden bg-black">
                          <BharteaThumbImage
                            item={selected}
                            className="h-full w-full select-none object-cover opacity-55"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4 text-center">
                            <p className="text-xs font-semibold text-white sm:text-sm">
                              Media file is unavailable on this device.
                            </p>
                          </div>
                        </div>
                      ) : selected.kind === 'youtube' && selected.youtubeId ? (
                        <div className="relative aspect-video w-full max-h-dvh overflow-hidden bg-black">
                          <YouTubeVideoStage
                            youtubeId={selected.youtubeId}
                            title={selected.title}
                            isLive={selected.isLive}
                            thumbnailUrl={resolveThumbSrc(selected)}
                            stageRef={animStageRef}
                            onProgress={handleAnimProgress}
                          />
                          {renderIframeSwipeEdges()}
                        </div>
                      ) : (
                        <div className="relative aspect-video w-full max-h-dvh shrink-0 overflow-hidden bg-neutral-900">
                          <BharteaThumbImage
                            item={
                              selected.kind === 'image' && activeMediaSrc
                                ? { ...selected, thumbnailUrl: activeMediaSrc }
                                : selected
                            }
                            className={`h-full w-full select-none ${
                              selected.kind === 'image' ? 'bg-black object-contain' : 'object-cover'
                            }`}
                          />
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>

                  {/* Transparent dropdown icon (no box/border, opacity-only so nothing ever moves) */}
                  <div
                    aria-hidden={isAnimChromeHidden}
                    className={`flex w-full shrink-0 justify-center py-1 transition-opacity duration-200 ${
                      isAnimChromeHidden ? 'pointer-events-none opacity-0' : 'opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsAnimInfoOpen((open) => !open);
                      }}
                      aria-expanded={isAnimInfoOpen}
                      aria-label={isAnimInfoOpen ? 'Hide post information' : 'Show post information'}
                      className="flex h-8 w-10 items-center justify-center bg-transparent p-0 text-neutral-600/80 transition-colors hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 dark:text-neutral-300/80 dark:hover:text-white cursor-pointer"
                    >
                      <ChevronDown
                        className="h-5 w-5"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {/* Full-width (100%) PDF-style Post information sheet — stays visible while scrolling full screen under overlay header */}
                  {isAnimInfoOpen && (
                    <section
                      key={`post-info-${selected.id}`}
                      aria-label="Post information"
                      className="w-full shrink-0 cursor-auto"
                    >
                      <article className="w-full border-y border-black/10 bg-white px-0 py-4 text-neutral-900 dark:border-white/12 dark:bg-[#1e1e1e] dark:text-[#f5f5f5] sm:py-5">
                        <div className="flex items-start gap-2.5 border-b border-black/10 px-3.5 pb-3.5 dark:border-white/12 sm:px-5">
                          <FileText
                            className="mt-0.5 h-5 w-5 shrink-0 text-neutral-500 dark:text-neutral-400"
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <h2 className="font-display text-base font-extrabold leading-snug text-neutral-900 dark:text-white sm:text-lg">
                              {selected.title}
                            </h2>
                            {selected.subtitle && (
                              <p className="mt-0.5 text-xs font-medium text-neutral-500 dark:text-neutral-400 sm:text-sm">
                                {selected.subtitle}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 w-full space-y-3">
                          {selected.dropdownContent && (() => {
                            const dd = selected.dropdownContent;
                            const ddSafeUrl = dd.url ? sanitizeSafeUrl(dd.url) : null;
                            const ddSrc = dropdownBlobUrl || (dd.sourceType === 'url' ? ddSafeUrl : null);
                            return (
                              <div className="w-full overflow-hidden border-y border-black/10 bg-neutral-50 dark:border-white/12 dark:bg-black/40">
                                {loadingDropdownBlob ? (
                                  <div className="flex h-40 items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
                                    Loading attachment...
                                  </div>
                                ) : dd.kind === 'pdf' && ddSrc ? (
                                  <div className="h-[78dvh] min-h-[380px] w-full bg-black">
                                    <TracklessPdfViewer
                                      src={ddSrc}
                                      title={dd.fileName || `${selected.title} PDF`}
                                      className="h-full w-full"
                                    />
                                  </div>
                                ) : dd.kind === 'image' && ddSrc ? (
                                  <img
                                    src={ddSrc}
                                    alt={dd.fileName || `${selected.title} attachment`}
                                    className="block max-h-[82dvh] w-full bg-black object-contain"
                                  />
                                ) : (
                                  <div className="px-4 py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                                    {dd.kind === 'pdf' ? 'PDF' : 'Image'} attachment is unavailable on this device.
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {(() => {
                            const postSpec = getPostPackSpecById(selected.id);
                            if (postSpec) {
                              return <PostStudyPages spec={postSpec} />;
                            }
                            return (
                              <div className="space-y-4 px-3.5 sm:px-5">
                                {selected.quote && (
                                  <blockquote className="flex items-start gap-2.5 rounded-lg border-l-4 border-red-600 bg-red-50/70 px-3.5 py-2.5 text-xs font-semibold italic leading-relaxed text-neutral-800 dark:bg-red-950/25 dark:text-neutral-100 sm:text-sm">
                                    <Quote className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                                    <span>{selected.quote}</span>
                                  </blockquote>
                                )}

                                {selected.body ? (
                                  <div className="whitespace-pre-line text-sm leading-relaxed text-neutral-700 dark:text-neutral-200">
                                    {selected.body}
                                  </div>
                                ) : !selected.dropdownContent && !selected.quote && !(selected.highlights && selected.highlights.length > 0) ? (
                                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                    No additional notes added for this post yet.
                                  </p>
                                ) : null}

                                {selected.highlights && selected.highlights.length > 0 && (
                                  <div className="border-t border-black/10 pt-3.5 dark:border-white/12">
                                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                                      Key Takeaways
                                    </h3>
                                    <ul className="mt-2.5 space-y-2">
                                      {selected.highlights.map((pt, i) => (
                                        <li
                                          key={i}
                                          className="flex items-start gap-2 text-sm leading-snug text-neutral-800 dark:text-neutral-200"
                                        >
                                          <CheckCircle2
                                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                                            aria-hidden="true"
                                          />
                                          <span>{pt}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {selected.kind === 'link' && safeSelectedUrl && (
                            <div className="px-3.5 pt-1 sm:px-5">
                              <a
                                href={safeSelectedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
                              >
                                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                                Open Resource
                              </a>
                            </div>
                          )}
                        </div>

                        {/* Bottom red Hide option to close expanded post notes cleanly */}
                        <div className="mt-4 flex justify-center border-t border-black/10 px-3.5 pt-3.5 dark:border-white/12 sm:px-5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsAnimInfoOpen(false);
                              programmaticResetAtRef.current = performance.now();
                              animScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
                            }}
                            aria-label="Hide post information"
                            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-5 text-xs font-bold text-red-600 hover:bg-red-500/10 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60 dark:text-red-400 dark:hover:bg-red-500/15 dark:hover:text-red-300 cursor-pointer"
                          >
                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                            <span>Hide</span>
                          </button>
                        </div>
                      </article>
                    </section>
                  )}
                </div>
              </div>
            ) : (
              /* Dedicated Video Page: full-width video, flowing all-color timeline below, tap blank screen to hide/show header + timeline, touch & mouse swipe to switch videos */
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div
                  ref={assignViewerBodyRef}
                  onPointerDown={handleDetailPointerDown}
                  onClickCapture={handleViewerClickCapture}
                  onClick={handleBlankScreenClick}
                  className="flex min-h-0 flex-1 flex-col items-stretch overflow-x-hidden overflow-y-auto overscroll-x-none px-0 pt-10 sm:pt-11 pb-safe touch-pan-y cursor-pointer select-none"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={selected.id}
                      initial={{ opacity: 0.45, x: swipeDir * 64 }}
                      animate={{ opacity: 1, x: dragX }}
                      exit={{ opacity: 0.45, x: -swipeDir * 64 }}
                      transition={
                        dragX !== 0
                          ? { duration: 0 }
                          : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
                      }
                      onClick={(e) => {
                        if (selected.kind === 'video' || selected.kind === 'youtube' || selected.kind === 'link') {
                          e.stopPropagation();
                        }
                      }}
                      className="flex w-full shrink-0 flex-col gap-0 cursor-default"
                    >
                    {isUnsafeBharteaItem(selected) ? (
                      <div className="flex aspect-video w-full max-h-[calc(100dvh-40px)] sm:max-h-[calc(100dvh-44px)] items-center justify-center bg-black px-6 text-center">
                        <p className="text-sm font-semibold text-rose-400">
                          {SAFETY_BLOCK_MESSAGE}
                        </p>
                      </div>
                    ) : loadingBlob ? (
                      <div
                        className="aspect-video w-full max-h-[calc(100dvh-40px)] sm:max-h-[calc(100dvh-44px)] bg-black"
                        aria-hidden="true"
                      />
                    ) : selected.kind === 'youtube' && selected.youtubeId ? (
                      <div className="relative aspect-video w-full max-h-[calc(100dvh-40px)] sm:max-h-[calc(100dvh-44px)] overflow-hidden bg-black">
                        <YouTubeVideoStage
                          youtubeId={selected.youtubeId}
                          title={selected.title}
                          isLive={selected.isLive}
                          autoPlay={false}
                          thumbnailUrl={resolveThumbSrc(selected)}
                          stageRef={animStageRef}
                          onProgress={handleAnimProgress}
                          onStateChange={setYtState}
                        />
                      </div>
                    ) : selected.kind === 'link' && safeSelectedUrl ? (
                      <div className="relative aspect-video w-full max-h-[calc(100dvh-40px)] sm:max-h-[calc(100dvh-44px)] overflow-hidden bg-black">
                        <iframe
                          src={
                            /youtube(?:-nocookie)?\.com\/embed\//i.test(safeSelectedUrl)
                              ? `${safeSelectedUrl.replace('www.youtube-nocookie.com', 'www.youtube.com')}${safeSelectedUrl.includes('?') ? '&' : '?'}autoplay=0&rel=0&playsinline=1&fs=1&controls=1&vq=medium&origin=${encodeURIComponent(window.location.origin)}`
                              : safeSelectedUrl
                          }
                          title={selected.title}
                          scrolling="no"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                          allowFullScreen
                          className="h-full w-full border-0 bg-black"
                        />
                      </div>
                    ) : selected.kind === 'video' && activeMediaSrc ? (
                      <div className="aspect-video w-full max-h-[calc(100dvh-40px)] sm:max-h-[calc(100dvh-44px)] overflow-hidden bg-black">
                        <video
                          src={activeMediaSrc}
                          poster={resolveThumbSrc(selected)}
                          preload="metadata"
                          controls
                          playsInline
                          className="h-full w-full bg-black object-contain"
                        />
                      </div>
                    ) : selected.kind === 'video' && !activeMediaSrc ? (
                      <div className="relative aspect-video w-full max-h-[calc(100dvh-52px)] overflow-hidden bg-black">
                        <BharteaThumbImage
                          item={selected}
                          className="h-full w-full select-none object-cover opacity-55"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4 text-center">
                          <p className="text-xs font-semibold text-white sm:text-sm">
                            Video file is unavailable on this device.
                          </p>
                        </div>
                      </div>
                    ) : selected.kind === 'image' && activeMediaSrc ? (
                      <BharteaThumbImage
                        item={{ ...selected, thumbnailUrl: activeMediaSrc }}
                        className="block aspect-video w-full select-none bg-black object-contain"
                      />
                    ) : selected.kind === 'pdf' && activeMediaSrc ? (
                      <div className="relative h-dvh w-full">
                        <TracklessPdfViewer
                          src={activeMediaSrc}
                          title={selected.title}
                          className="h-full w-full"
                        />
                        {renderIframeSwipeEdges()}
                      </div>
                    ) : (
                      <div className="w-full overflow-hidden bg-black">
                        <BharteaThumbImage
                          item={selected}
                          className="aspect-video w-full select-none object-cover"
                        />
                      </div>
                    )}
                    </motion.div>
                  </AnimatePresence>

                  {/* Interactive multi-color timeline & YouTube controls/settings bar below video — hides cleanly on blank-screen tap */}
                  {((selected.kind === 'youtube' && selected.youtubeId) ||
                    (selected.kind === 'video' && activeMediaSrc)) && (
                    <div
                      aria-hidden={isAnimChromeHidden}
                      className={`w-full shrink-0 transition-opacity duration-200 ${
                        isAnimChromeHidden ? 'pointer-events-none opacity-0' : 'opacity-100'
                      }`}
                    >
                      <InteractiveSpectrumTimeline
                        fillRef={timelineFillRef}
                        thumbRef={timelineThumbRef}
                        onSeek={handleAnimSeek}
                      />
                      {selected.kind === 'youtube' && selected.youtubeId && (
                        <YouTubeControlBar
                          state={ytState}
                          isLive={Boolean(selected.isLive)}
                          chromeHidden={isAnimChromeHidden}
                          youtubeUrl={
                            selected.isLive
                              ? `https://www.youtube.com/live/${selected.youtubeId}`
                              : `https://www.youtube.com/watch?v=${selected.youtubeId}`
                          }
                          onTogglePlay={() => animStageRef.current?.togglePlay?.()}
                          onSeekBy={(d) => animStageRef.current?.seekBy?.(d)}
                          onToggleMute={() => animStageRef.current?.toggleMute?.()}
                          onChangeQuality={(q) => animStageRef.current?.setQuality?.(q)}
                          onChangeSpeed={(s) => animStageRef.current?.setSpeed?.(s)}
                          onToggleLoop={() => animStageRef.current?.toggleLoop?.()}
                          onToggleCaptions={() => animStageRef.current?.toggleCaptions?.()}
                          onToggleFullscreen={() => animStageRef.current?.toggleFullscreen?.()}
                        />
                      )}
                    </div>
                  )}

                </div>
              </div>
            )}
          </motion.div>,
          document.body
        )}
    </>
  );
};

interface BharteaYouTubePlayerModalProps {
  video: BharteaItem | null;
  isOpen: boolean;
  onClose: () => void;
}

export const BharteaYouTubePlayerModal: React.FC<BharteaYouTubePlayerModalProps> = ({
  video,
  isOpen,
  onClose,
}) => {
  const [isChromeHidden, setIsChromeHidden] = useState(false);
  const [detectedLive, setDetectedLive] = useState(false);
  const [ytState, setYtState] = useState<YouTubePlayerStateSnapshot>(createInitialYtState);
  const stageRef = useRef<AnimStageHandle | null>(null);
  const timelineFillRef = useRef<HTMLDivElement | null>(null);
  const timelineThumbRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isLiveActive = Boolean(video?.isLive || detectedLive);

  const handleProgress = useCallback((fraction: number) => {
    const pct = `${(Math.min(1, Math.max(0, fraction)) * 100).toFixed(2)}%`;
    if (timelineFillRef.current) timelineFillRef.current.style.width = pct;
    if (timelineThumbRef.current) timelineThumbRef.current.style.left = pct;
  }, []);

  const handleSeek = useCallback(
    (fraction: number) => {
      const clamped = Math.min(1, Math.max(0, fraction));
      handleProgress(clamped);
      stageRef.current?.seekTo(clamped);
    },
    [handleProgress]
  );

  useEffect(() => {
    setIsChromeHidden(false);
    setDetectedLive(false);
    handleProgress(0);
  }, [video?.id, isOpen, handleProgress]);

  useEffect(() => {
    if (!isOpen || !video) return;

    let closedViaPopstate = false;

    try {
      window.history.pushState({ bharteaPastedDetail: true }, '');
    } catch {
      // ignore history errors inside restricted frames
    }

    const onPopState = () => {
      closedViaPopstate = true;
      onCloseRef.current();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
      if (!closedViaPopstate && window.history.state?.bharteaPastedDetail) {
        try {
          window.history.back();
        } catch {
          // ignore
        }
      }
    };
  }, [isOpen, video]);

  const hasPlayableVideo = Boolean(video?.youtubeId || video?.url);
  if (!isOpen || !video || !hasPlayableVideo || typeof document === 'undefined') {
    return null;
  }

  const isDirectVideo = video.kind === 'video' && Boolean(video.url);
  const isEmbedUrl = video.kind === 'link' && Boolean(video.url);
  const externalHref = video.youtubeId
    ? video.isLive
      ? `https://www.youtube.com/live/${video.youtubeId}`
      : `https://www.youtube.com/watch?v=${video.youtubeId}`
    : video.url || '';
  const embedIframeSrc = isEmbedUrl && video.url
    ? `${video.url.replace('www.youtube-nocookie.com', 'www.youtube.com')}${video.url.includes('?') ? '&' : '?'}autoplay=0&rel=0&playsinline=1&fs=1&controls=1&vq=medium&origin=${encodeURIComponent(window.location.origin)}`
    : '';

  return createPortal(
    <motion.div
      key={`pasted-viewer-${video.id}`}
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[90] flex flex-col bg-[#f2f3f5] text-neutral-900 dark:bg-[#141414] dark:text-[#f5f5f5]"
    >
      <header
        aria-hidden={isChromeHidden}
        onClick={() => {
          if (isChromeHidden) {
            setIsChromeHidden(false);
          }
        }}
        className={`absolute inset-x-0 top-0 z-30 flex h-10 items-center justify-between gap-2 px-2.5 transition-opacity duration-200 sm:h-11 sm:px-5 ${
          isChromeHidden
            ? 'pointer-events-none opacity-0'
            : 'pointer-events-auto border-b border-black/10 bg-white opacity-100 dark:border-white/10 dark:bg-[#262626]'
        }`}
      >
        <div
          className={`flex min-w-0 flex-1 items-center justify-between gap-2 transition-opacity duration-200 ${
            isChromeHidden ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-black/12 bg-neutral-50 px-2.5 text-xs font-bold text-neutral-800 hover:bg-neutral-100 dark:border-white/15 dark:bg-black/30 dark:text-white dark:hover:bg-black/50 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
            {isLiveActive && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                LIVE
              </span>
            )}
          </div>

          {externalHref && !video.youtubeId && !isEmbedUrl && (
            <a
              href={externalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/12 bg-neutral-50 px-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 dark:border-white/15 dark:bg-black/35 dark:text-white dark:hover:bg-black/50"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open</span>
            </a>
          )}
        </div>
      </header>

      {isChromeHidden && (
        <div
          aria-hidden="true"
          onClick={(e) => {
            e.stopPropagation();
            setIsChromeHidden(false);
          }}
          className="absolute inset-x-0 top-0 z-20 h-10 cursor-pointer sm:h-11"
        />
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div
          onClick={(e) => {
            const target = e.target as Element | null;
            if (target?.closest('[data-yt-control-bar="1"]')) return;
            setIsChromeHidden((h) => !h);
          }}
          className="flex min-h-0 flex-1 flex-col items-stretch overflow-x-hidden overflow-y-auto px-0 pt-10 sm:pt-11 pb-safe cursor-pointer select-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="aspect-video w-full max-h-[calc(100dvh-40px)] sm:max-h-[calc(100dvh-44px)] overflow-hidden bg-black cursor-default"
          >
            {isUnsafeBharteaItem(video) ? (
              <div className="flex h-full w-full items-center justify-center bg-black px-6 text-center">
                <p className="text-sm font-semibold text-rose-400">
                  {SAFETY_BLOCK_MESSAGE}
                </p>
              </div>
            ) : isDirectVideo && video.url ? (
              <video
                src={video.url}
                preload="metadata"
                controls
                playsInline
                className="h-full w-full bg-black object-contain"
              />
            ) : isEmbedUrl ? (
              <iframe
                src={embedIframeSrc}
                title={video.title}
                scrolling="no"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                allowFullScreen
                className="h-full w-full border-0 bg-black"
              />
            ) : video.youtubeId ? (
              <YouTubeVideoStage
                youtubeId={video.youtubeId}
                title={video.title}
                isLive={video.isLive}
                autoPlay={false}
                thumbnailUrl={resolveThumbSrc(video)}
                stageRef={stageRef}
                onProgress={handleProgress}
                onLiveChange={setDetectedLive}
                onStateChange={setYtState}
              />
            ) : null}
          </div>

          {!isDirectVideo && !isEmbedUrl && video.youtubeId && (
            <div
              aria-hidden={isChromeHidden}
              className={`w-full shrink-0 transition-opacity duration-200 ${
                isChromeHidden ? 'pointer-events-none opacity-0' : 'opacity-100'
              }`}
            >
              {!isLiveActive && (
                <InteractiveSpectrumTimeline
                  fillRef={timelineFillRef}
                  thumbRef={timelineThumbRef}
                  onSeek={handleSeek}
                />
              )}
              <YouTubeControlBar
                state={ytState}
                isLive={isLiveActive}
                chromeHidden={isChromeHidden}
                youtubeUrl={
                  isLiveActive
                    ? `https://www.youtube.com/live/${video.youtubeId}`
                    : `https://www.youtube.com/watch?v=${video.youtubeId}`
                }
                onTogglePlay={() => stageRef.current?.togglePlay?.()}
                onSeekBy={(d) => stageRef.current?.seekBy?.(d)}
                onToggleMute={() => stageRef.current?.toggleMute?.()}
                onChangeQuality={(q) => stageRef.current?.setQuality?.(q)}
                onChangeSpeed={(s) => stageRef.current?.setSpeed?.(s)}
                onToggleLoop={() => stageRef.current?.toggleLoop?.()}
                onToggleCaptions={() => stageRef.current?.toggleCaptions?.()}
                onToggleFullscreen={() => stageRef.current?.toggleFullscreen?.()}
              />
            </div>
          )}
        </div>
      </div>
    </motion.div>,
    document.body
  );
};
