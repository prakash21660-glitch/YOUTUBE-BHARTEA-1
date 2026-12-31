import React, { useEffect, useRef } from 'react';
import type { BharteaCategory } from '../utils/bharteaStore';

interface BharteaCategoryBarProps {
  section: BharteaCategory;
  categories: readonly string[];
  activeCategory: string;
  onSelectCategory: (cat: string) => void;
}

export const BharteaCategoryBar: React.FC<BharteaCategoryBarProps> = ({
  section,
  categories,
  activeCategory,
  onSelectCategory,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const pointerDragRef = useRef<{
    startX: number;
    startScrollLeft: number;
    moved: boolean;
    active: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  // Smoothly center the active category pill whenever it changes
  useEffect(() => {
    const container = scrollRef.current;
    const chip = chipRefs.current.get(activeCategory);
    if (!container || !chip) return;

    const targetLeft =
      chip.offsetLeft - container.clientWidth / 2 + chip.clientWidth / 2;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    const clamped = Math.min(maxScroll, Math.max(0, targetLeft));

    container.scrollTo({
      left: clamped,
      behavior: 'smooth',
    });
  }, [activeCategory, section]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (idx + 1) % categories.length;
      const nextCat = categories[next];
      onSelectCategory(nextCat);
      chipRefs.current.get(nextCat)?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (idx - 1 + categories.length) % categories.length;
      const prevCat = categories[prev];
      onSelectCategory(prevCat);
      chipRefs.current.get(prevCat)?.focus();
    }
  };

  // Allow mouse drag-to-scroll horizontally on desktop
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;
    pointerDragRef.current = {
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
      active: true,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = pointerDragRef.current;
    const el = scrollRef.current;
    if (!drag || !drag.active || !el) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 5) {
      drag.moved = true;
      el.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const handlePointerEnd = () => {
    const drag = pointerDragRef.current;
    if (!drag) return;
    if (drag.moved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 220);
    }
    pointerDragRef.current = null;
  };

  return (
    <div
      // Prevent horizontal scrolling inside the category chip strip from triggering parent home screen swipe
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onTouchCancel={(e) => e.stopPropagation()}
      onClickCapture={(e) => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      className="relative z-10 shrink-0 bg-[#f2f3f5] dark:bg-[#141414]"
    >
      <div
        ref={scrollRef}
        role="tablist"
        aria-label={`${section.toUpperCase()} categories`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="flex items-center gap-2 overflow-x-auto px-3 py-2.5 scroll-smooth touch-pan-x select-none sm:gap-2.5 sm:px-4 md:px-5 lg:px-6 xl:px-8"
      >
        {categories.map((cat, idx) => {
          const isActive = cat === activeCategory;
          return (
            <button
              key={cat}
              ref={(node) => {
                if (node) chipRefs.current.set(cat, node);
                else chipRefs.current.delete(cat);
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelectCategory(cat)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`relative inline-flex h-8 w-fit shrink-0 items-center justify-center rounded-full bg-transparent px-4 text-xs whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 sm:h-8.5 sm:px-4.5 cursor-pointer ${
                isActive
                  ? 'border border-transparent font-bold text-neutral-950 dark:text-white'
                  : 'border border-black/15 font-medium text-neutral-700 hover:border-black/35 hover:text-neutral-950 dark:border-white/20 dark:text-neutral-200 dark:hover:border-white/45 dark:hover:text-white'
              }`}
            >
              {isActive && (
                <>
                  <span aria-hidden="true" className="cat-pill-orbit-glow">
                    <span className="cat-pill-orbit-gradient" />
                  </span>
                  <span aria-hidden="true" className="cat-pill-orbit-wrap">
                    <span className="cat-pill-orbit-gradient" />
                  </span>
                  <span aria-hidden="true" className="cat-pill-orbit-cutout" />
                </>
              )}
              <span className="relative z-10">{cat}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
