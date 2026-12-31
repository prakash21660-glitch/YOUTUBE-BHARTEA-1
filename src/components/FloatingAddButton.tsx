import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripVertical, Plus } from 'lucide-react';
import type { BharteaCategory } from '../utils/bharteaStore';

interface Pos {
  x: number;
  y: number;
}

const STORAGE_PREFIX = 'bhartea_fab_pos_v1_';
const EDGE_MARGIN = 10;
const DRAG_THRESHOLD_PX = 6;

function getTopSafe(): number {
  return typeof window !== 'undefined' && window.innerWidth >= 640 ? 60 : 52;
}

function getBottomSafe(): number {
  if (typeof window === 'undefined') return 60;
  if (window.innerWidth >= 1024) return 68;
  if (window.innerWidth >= 640) return 62;
  return 58;
}

const CATEGORY_META: Record<
  BharteaCategory,
  { label: string; className: string; approxWidth: number }
> = {
  post: {
    label: 'ADD POST',
    approxWidth: 138,
    className:
      'border-sky-400/50 bg-sky-600/95 text-white shadow-[0_8px_24px_rgba(2,132,199,0.45)] hover:bg-sky-500 active:bg-sky-700',
  },
  animation: {
    label: 'ADD ANIMATION',
    approxWidth: 174,
    className:
      'border-violet-400/50 bg-violet-600/95 text-white shadow-[0_8px_24px_rgba(124,58,237,0.45)] hover:bg-violet-500 active:bg-violet-700',
  },
  video: {
    label: 'ADD VIDEO',
    approxWidth: 144,
    className:
      'border-rose-400/50 bg-rose-600/95 text-white shadow-[0_8px_24px_rgba(225,29,72,0.45)] hover:bg-rose-500 active:bg-rose-700',
  },
};

function clampPos(pos: Pos, width: number, height: number): Pos {
  if (typeof window === 'undefined') return pos;
  const topSafe = getTopSafe();
  const bottomSafe = getBottomSafe();
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - width - EDGE_MARGIN);
  const maxY = Math.max(topSafe, window.innerHeight - height - bottomSafe);
  return {
    x: Math.max(EDGE_MARGIN, Math.min(maxX, pos.x)),
    y: Math.max(topSafe, Math.min(maxY, pos.y)),
  };
}

function getDefaultPos(category: BharteaCategory): Pos {
  const approxW = CATEGORY_META[category].approxWidth;
  const approxH = typeof window !== 'undefined' && window.innerWidth >= 640 ? 40 : 36;
  const bottomSafe = getBottomSafe();
  if (typeof window === 'undefined') return { x: 16, y: 120 };
  return clampPos(
    {
      x: window.innerWidth - approxW - 12,
      y: window.innerHeight - approxH - bottomSafe - 6,
    },
    approxW,
    approxH
  );
}

function loadSavedPos(category: BharteaCategory): Pos {
  const fallback = getDefaultPos(category);
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${category}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Pos>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return clampPos(
        { x: parsed.x, y: parsed.y },
        CATEGORY_META[category].approxWidth,
        44
      );
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

interface FloatingAddButtonProps {
  category: BharteaCategory;
  onClick: (category: BharteaCategory) => void;
}

export const FloatingAddButton: React.FC<FloatingAddButtonProps> = ({
  category,
  onClick,
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<Pos>(() => loadSavedPos(category));
  const [isDragging, setIsDragging] = useState(false);
  const posRef = useRef<Pos>(pos);
  posRef.current = pos;

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);

  // Sync saved position when switching between POST, ANIMATION, and VIDEO screens
  useEffect(() => {
    const next = loadSavedPos(category);
    const el = btnRef.current;
    if (el) {
      setPos(clampPos(next, el.offsetWidth || CATEGORY_META[category].approxWidth, el.offsetHeight || 44));
    } else {
      setPos(next);
    }
  }, [category]);

  // Keep button inside viewport on resize/orientation change
  useEffect(() => {
    const onResize = () => {
      const el = btnRef.current;
      const w = el?.offsetWidth ?? CATEGORY_META[category].approxWidth;
      const h = el?.offsetHeight ?? 44;
      setPos((prev) => clampPos(prev, w, h));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [category]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      moved: false,
    };
    el.setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (!drag.moved && dist < DRAG_THRESHOLD_PX) return;
    if (!drag.moved) {
      drag.moved = true;
      setIsDragging(true);
    }
    e.preventDefault();
    const el = btnRef.current;
    const w = el?.offsetWidth ?? CATEGORY_META[category].approxWidth;
    const h = el?.offsetHeight ?? 44;
    const next = clampPos(
      { x: e.clientX - drag.offsetX, y: e.clientY - drag.offsetY },
      w,
      h
    );
    setPos(next);
  }, [category]);

  const finishPointer = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const wasDragged = drag.moved;
      dragRef.current = null;
      setIsDragging(false);

      if (wasDragged) {
        try {
          localStorage.setItem(
            `${STORAGE_PREFIX}${category}`,
            JSON.stringify(posRef.current)
          );
        } catch {
          // ignore storage errors
        }
      } else if (!cancelled) {
        onClick(category);
      }
    },
    [category, onClick]
  );

  const meta = CATEGORY_META[category];

  return (
    <button
      ref={btnRef}
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(category);
        }
      }}
      aria-label={`+ ${meta.label} (drag to move)`}
      title="Tap to open Admin, drag to move anywhere"
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
      }}
      className={`fixed z-30 inline-flex h-9 select-none touch-none items-center gap-1 rounded-full border pl-2 pr-3 text-[11px] font-extrabold tracking-wide whitespace-nowrap backdrop-blur-md transition-colors sm:h-10 sm:gap-1.5 sm:pl-2.5 sm:pr-4 sm:text-xs lg:h-11 lg:px-4 ${
        isDragging ? 'scale-105 cursor-grabbing opacity-95' : 'cursor-grab'
      } ${meta.className}`}
    >
      <GripVertical className="h-3 w-3 shrink-0 opacity-75 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
      <Plus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" strokeWidth={2.75} aria-hidden="true" />
      <span>{meta.label}</span>
    </button>
  );
};
