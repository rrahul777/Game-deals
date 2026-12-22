/**
 * @file src/controllers/use-chip-scroller.controller.js
 * @description Horizontal chip scroller hook managing dynamic fade edges, scroll snap centering for active chips, and rAF-throttled scroll checks.
 * @layer Controller
 * @usedBy BrandPillsView and NewArrivalsSection.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Evaluates whether left/right scroll fade masks should be visible for a horizontal scroller.
 * @param {object} params - Scroll container dimensions.
 * @param {number} params.scrollLeft - Current horizontal scroll offset.
 * @param {number} params.scrollWidth - Total scrollable content width.
 * @param {number} params.clientWidth - Visible viewport width of container.
 * @param {number} [params.threshold=6] - Edge tolerance in pixels.
 * @returns {{ canScrollLeft: boolean, canScrollRight: boolean }} Fade edge flags.
 */
export function evaluateScrollEdges({ scrollLeft, scrollWidth, clientWidth, threshold = 6 }) {
  if (scrollWidth <= clientWidth + threshold) {
    return { canScrollLeft: false, canScrollRight: false };
  }
  return {
    canScrollLeft: scrollLeft > threshold,
    canScrollRight: scrollLeft + clientWidth < scrollWidth - threshold,
  };
}

/**
 * Computes target scrollLeft to horizontally center a selected chip inside its container.
 * @param {object} params - Chip and container geometry.
 * @param {number} params.chipLeft - Selected chip offsetLeft inside container.
 * @param {number} params.chipWidth - Selected chip offsetWidth.
 * @param {number} params.containerWidth - Visible container clientWidth.
 * @param {number} params.scrollWidth - Total scrollable width.
 * @returns {number} Clamped target scrollLeft offset.
 */
export function computeChipCenterScrollLeft({
  chipLeft,
  chipWidth,
  containerWidth,
  scrollWidth,
}) {
  const maxScroll = Math.max(0, scrollWidth - containerWidth);
  const ideal = chipLeft - containerWidth / 2 + chipWidth / 2;
  return Math.max(0, Math.min(maxScroll, Math.round(ideal)));
}

/**
 * Tracks horizontal scroll edges and auto-centers the selected chip smoothly.
 * @param {string|number} activeKey - Key of the currently selected chip.
 * @param {{ externalRef?: import('react').MutableRefObject<HTMLElement|null> }} [options={}] - Optional shared container ref.
 * @returns {{
 *   scrollerRef: import('react').MutableRefObject<HTMLElement|null>,
 *   registerChip: (key: string|number) => (el: HTMLElement|null) => void,
 *   canScrollLeft: boolean,
 *   canScrollRight: boolean
 * }} Scroller ref, chip registrar, and edge flags.
 */
export function useChipScroller(activeKey, { externalRef = null } = {}) {
  const internalRef = useRef(null);
  const scrollerRef = externalRef || internalRef;
  const chipMapRef = useRef(new Map());
  const rafRef = useRef(null);
  const [edges, setEdges] = useState({ canScrollLeft: false, canScrollRight: false });

  const registerChip = useCallback(
    (key) => (el) => {
      if (el) {
        chipMapRef.current.set(key, el);
      } else {
        chipMapRef.current.delete(key);
      }
    },
    []
  );

  const syncEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const next = evaluateScrollEdges({
      scrollLeft: el.scrollLeft,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    });
    setEdges((prev) =>
      prev.canScrollLeft === next.canScrollLeft && prev.canScrollRight === next.canScrollRight
        ? prev
        : next
    );
  }, [scrollerRef]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;

    syncEdges();

    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        syncEdges();
      });
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', syncEdges, { passive: true });

    let observer = null;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => syncEdges());
      observer.observe(el);
    }

    return () => {
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', syncEdges);
      observer?.disconnect();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scrollerRef, syncEdges]);

  useEffect(() => {
    const el = scrollerRef.current;
    const chipEl = chipMapRef.current.get(activeKey);
    if (!el || !chipEl || typeof el.scrollTo !== 'function') return;
    if (el.scrollWidth <= el.clientWidth) return;

    const targetLeft = computeChipCenterScrollLeft({
      chipLeft: chipEl.offsetLeft,
      chipWidth: chipEl.offsetWidth,
      containerWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
    });

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    el.scrollTo({ left: targetLeft, behavior: reduced ? 'auto' : 'smooth' });
  }, [activeKey, scrollerRef]);

  return {
    scrollerRef,
    registerChip,
    canScrollLeft: edges.canScrollLeft,
    canScrollRight: edges.canScrollRight,
  };
}
