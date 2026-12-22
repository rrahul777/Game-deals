/**
 * @file src/controllers/use-sliding-indicator.controller.js
 * @description Measures active nav/tab item bounds to drive a GPU-only translate3d + scaleX/scaleY sliding pill or vertical rail marker.
 * @layer Controller
 * @usedBy SiteHeaderView, MobileTabBar, HardwareTesterPage, AdminPage, ProductDetailPage, and ComparePage.
 */

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const INDICATOR_BASE_SIZE = 100;

/**
 * Tracks active item DOM measurements inside a relative container and updates indicator `transform` + `opacity`.
 * Supports horizontal pills (`translate3d(x, 0, 0) scaleX`) and vertical side-rail markers (`translate3d(0, y, 0) scaleY`).
 * @param {string|number|null} activeKey - Currently active key matching an item ref.
 * @param {{ orientation?: 'horizontal'|'vertical' }} [options={}] - Sliding axis orientation.
 * @returns {{
 *   containerRef: import('react').MutableRefObject<HTMLElement|null>,
 *   indicatorRef: import('react').MutableRefObject<HTMLElement|null>,
 *   registerItem: (key: string|number) => (el: HTMLElement|null) => void,
 *   syncPosition: () => void
 * }} Container ref, indicator ref, item ref registrar, and manual resync helper.
 */
export function useSlidingIndicator(activeKey, { orientation = 'horizontal' } = {}) {
  const containerRef = useRef(null);
  const indicatorRef = useRef(null);
  const itemsMapRef = useRef(new Map());

  const registerItem = useCallback(
    (key) => (el) => {
      if (el) {
        itemsMapRef.current.set(key, el);
      } else {
        itemsMapRef.current.delete(key);
      }
    },
    []
  );

  const syncPosition = useCallback(() => {
    const indicatorEl = indicatorRef.current;
    const containerEl = containerRef.current;
    const activeEl = activeKey != null ? itemsMapRef.current.get(activeKey) : null;

    if (!indicatorEl || !containerEl || !activeEl) {
      if (indicatorEl) indicatorEl.style.opacity = '0';
      return;
    }

    if (orientation === 'vertical') {
      const top = activeEl.offsetTop;
      const height = activeEl.offsetHeight;
      if (height <= 0) {
        indicatorEl.style.opacity = '0';
        return;
      }
      const scaleY = height / INDICATOR_BASE_SIZE;
      indicatorEl.style.opacity = '1';
      indicatorEl.style.transform = `translate3d(0, ${top}px, 0) scaleY(${scaleY.toFixed(4)})`;
      return;
    }

    const left = activeEl.offsetLeft;
    const width = activeEl.offsetWidth;
    if (width <= 0) {
      indicatorEl.style.opacity = '0';
      return;
    }

    const scaleX = width / INDICATOR_BASE_SIZE;
    indicatorEl.style.opacity = '1';
    indicatorEl.style.transform = `translate3d(${left}px, 0, 0) scaleX(${scaleX.toFixed(4)})`;
  }, [activeKey, orientation]);

  useLayoutEffect(() => {
    syncPosition();
  }, [syncPosition]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.addEventListener('resize', syncPosition, { passive: true });

    let observer = null;
    if (typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(() => syncPosition());
      if (containerRef.current) observer.observe(containerRef.current);
      const activeEl = activeKey != null ? itemsMapRef.current.get(activeKey) : null;
      if (activeEl) observer.observe(activeEl);
    }

    return () => {
      window.removeEventListener('resize', syncPosition);
      observer?.disconnect();
    };
  }, [activeKey, syncPosition]);

  return { containerRef, indicatorRef, registerItem, syncPosition };
}
