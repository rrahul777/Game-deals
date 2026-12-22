/**
 * @file src/controllers/use-worm-pagination.controller.js
 * @description Scroll-synced worm pagination controller computing page counts, continuous progress, and GPU translate3d+scaleX worm transforms with rAF throttling.
 * @layer Controller
 * @usedBy WormPaginationView, ProductCarouselView, NewArrivalsSection, OffersSection, and TopGearSection.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

const DOT_SIZE_PX = 8;
const DOT_GAP_PX = 10;
const RESTING_OVERHANG_PX = 4;
const MAX_DOTS_DEFAULT = 8;

/**
 * Computes active dot index, total dot count, and continuous scroll progress (0..totalDots-1).
 * @param {object} params - Scroll container and item parameters.
 * @param {number} params.scrollLeft - Current horizontal scrollLeft in pixels.
 * @param {number} params.scrollWidth - Total scrollable track width in pixels.
 * @param {number} params.clientWidth - Visible track viewport width in pixels.
 * @param {number} params.itemCount - Number of items inside the horizontal track.
 * @param {number} [params.fallbackPageSize=3] - Fallback cards per page before DOM layout measurement.
 * @param {number} [params.maxDots=8] - Maximum number of pagination dots to display.
 * @returns {{ totalDots: number, activeIndex: number, progress: number }} Pagination state.
 */
export function computeWormPaginationState({
  scrollLeft,
  scrollWidth,
  clientWidth,
  itemCount,
  fallbackPageSize = 3,
  maxDots = MAX_DOTS_DEFAULT,
}) {
  const safeCount = Math.max(0, Number(itemCount) || 0);
  if (safeCount <= 1) {
    return { totalDots: 1, activeIndex: 0, progress: 0 };
  }

  if (clientWidth > 0 && scrollWidth > clientWidth + 4) {
    const rawPages = Math.max(2, Math.round(scrollWidth / clientWidth));
    const totalDots = Math.min(maxDots, safeCount, rawPages);
    const maxScroll = Math.max(1, scrollWidth - clientWidth);
    const ratio = Math.max(0, Math.min(1, scrollLeft / maxScroll));
    const progress = ratio * (totalDots - 1);
    const activeIndex = Math.round(progress);
    return { totalDots, activeIndex, progress };
  }

  if (clientWidth > 0 && scrollWidth > 0 && scrollWidth <= clientWidth + 4) {
    return { totalDots: 1, activeIndex: 0, progress: 0 };
  }

  const totalDots = Math.min(maxDots, Math.max(1, Math.ceil(safeCount / Math.max(1, fallbackPageSize))));
  return { totalDots, activeIndex: 0, progress: 0 };
}

/**
 * Computes GPU-only translateX + scaleX values for the stretching worm indicator pill.
 * @param {object} params - Progress and geometry config.
 * @param {number} params.progress - Continuous progress in [0, totalDots - 1].
 * @param {number} params.totalDots - Total visible dots.
 * @param {number} [params.dotSize=8] - Base dot diameter in pixels.
 * @param {number} [params.dotGap=10] - Gap between dots in pixels.
 * @returns {{ translateX: number, scaleX: number }} GPU transform values.
 */
export function computeWormTransform({
  progress,
  totalDots,
  dotSize = DOT_SIZE_PX,
  dotGap = DOT_GAP_PX,
}) {
  const safeTotal = Math.max(1, totalDots);
  const clamped = Math.max(0, Math.min(safeTotal - 1, Number(progress) || 0));
  const step = dotSize + dotGap;
  const baseIdx = Math.min(safeTotal - 1, Math.floor(clamped));
  const frac = clamped - baseIdx;

  let startX;
  let endX;

  if (frac <= 0.5) {
    const stretch = frac * 2;
    startX = baseIdx * step - RESTING_OVERHANG_PX;
    endX = baseIdx * step + dotSize + RESTING_OVERHANG_PX + stretch * step;
  } else {
    const catchUp = (frac - 0.5) * 2;
    startX = baseIdx * step - RESTING_OVERHANG_PX + catchUp * step;
    endX = (baseIdx + 1) * step + dotSize + RESTING_OVERHANG_PX;
  }

  const widthPx = Math.max(dotSize, endX - startX);
  return {
    translateX: Number(startX.toFixed(2)),
    scaleX: Number((widthPx / dotSize).toFixed(4)),
  };
}

/**
 * Synchronizes a horizontal shelf ref with worm dot indicators via rAF-throttled scroll listeners.
 * @param {{
 *   trackRef: import('react').MutableRefObject<HTMLElement|null>,
 *   itemCount: number,
 *   fallbackPageSize?: number
 * }} params - Hook config.
 * @returns {{
 *   activeIndex: number,
 *   totalDots: number,
 *   wormPillRef: import('react').MutableRefObject<HTMLElement|null>,
 *   scrollToDot: (dotIndex: number) => void
 * }} Pagination state, pill ref, and click-to-scroll handler.
 */
export function useWormPagination({ trackRef, itemCount, fallbackPageSize = 3 }) {
  const wormPillRef = useRef(null);
  const rafRef = useRef(null);
  const [state, setState] = useState(() =>
    computeWormPaginationState({
      scrollLeft: 0,
      scrollWidth: 0,
      clientWidth: 0,
      itemCount,
      fallbackPageSize,
    })
  );

  const syncFromTrack = useCallback(() => {
    const el = trackRef.current;
    const next = computeWormPaginationState({
      scrollLeft: el?.scrollLeft || 0,
      scrollWidth: el?.scrollWidth || 0,
      clientWidth: el?.clientWidth || 0,
      itemCount,
      fallbackPageSize,
    });

    const pillEl = wormPillRef.current;
    if (pillEl && next.totalDots > 1) {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      const effectiveProgress = reduced ? next.activeIndex : next.progress;
      const { translateX, scaleX } = computeWormTransform({
        progress: effectiveProgress,
        totalDots: next.totalDots,
      });
      pillEl.style.transform = `translate3d(${translateX}px, 0, 0) scaleX(${scaleX})`;
      pillEl.style.opacity = '1';
    } else if (pillEl) {
      pillEl.style.opacity = '0';
    }

    setState((prev) =>
      prev.activeIndex === next.activeIndex && prev.totalDots === next.totalDots
        ? prev
        : next
    );
  }, [trackRef, itemCount, fallbackPageSize]);

  useEffect(() => {
    syncFromTrack();
    const el = trackRef.current;
    if (!el) return undefined;

    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        syncFromTrack();
      });
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', syncFromTrack, { passive: true });

    let observer = null;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => syncFromTrack());
      observer.observe(el);
    }

    return () => {
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', syncFromTrack);
      observer?.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [trackRef, syncFromTrack]);

  const scrollToDot = useCallback(
    (dotIndex) => {
      const el = trackRef.current;
      if (!el || state.totalDots <= 1 || typeof el.scrollTo !== 'function') return;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      const clampedIdx = Math.max(0, Math.min(state.totalDots - 1, dotIndex));
      const targetLeft = Math.round((clampedIdx / (state.totalDots - 1)) * maxScroll);
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      el.scrollTo({ left: targetLeft, behavior: reduced ? 'auto' : 'smooth' });
    },
    [trackRef, state.totalDots]
  );

  return {
    activeIndex: state.activeIndex,
    totalDots: state.totalDots,
    wormPillRef,
    scrollToDot,
  };
}
