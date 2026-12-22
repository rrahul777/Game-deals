/**
 * @file src/controllers/use-swipe-tabs.controller.js
 * @description Touch-swipe, keyboard-arrow, and directional slide animation controller for HardwareTesterPage and ProductDetailPage tabs.
 * @layer Controller
 * @usedBy HardwareTesterPage and ProductDetailPage.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

const MIN_SWIPE_DISTANCE_PX = 48;
const QUICK_SWIPE_DISTANCE_PX = 24;
const QUICK_SWIPE_VELOCITY = 0.35;

/**
 * Computes directional slide orientation when switching from one tab to another.
 * @param {{ tabs: Array<{ id: string }>, fromId: string, toId: string }} params - Tab descriptors and IDs.
 * @returns {'next'|'prev'} Slide animation direction.
 */
export function getTabDirection({ tabs, fromId, toId }) {
  const fromIdx = tabs.findIndex((t) => t.id === fromId);
  const toIdx = tabs.findIndex((t) => t.id === toId);
  if (fromIdx === -1 || toIdx === -1) return 'next';
  return toIdx >= fromIdx ? 'next' : 'prev';
}

/**
 * Evaluates a touch swipe delta and returns the next/prev tab when swipe intent is horizontal.
 * @param {object} params - Swipe evaluation inputs.
 * @param {Array<{ id: string }>} params.tabs - Ordered tabs list.
 * @param {string} params.activeId - Currently active tab ID.
 * @param {number} params.deltaX - Horizontal touch delta (`endX - startX`).
 * @param {number} params.deltaY - Vertical touch delta (`endY - startY`).
 * @param {number} [params.elapsedMs=200] - Touch gesture duration in ms.
 * @param {number} [params.minDistancePx=48] - Minimum horizontal distance for slow swipes.
 * @returns {{ nextTabId: string, direction: 'next'|'prev' }|null} Target tab change or null.
 */
export function resolveSwipeTabChange({
  tabs,
  activeId,
  deltaX,
  deltaY,
  elapsedMs = 200,
  minDistancePx = MIN_SWIPE_DISTANCE_PX,
}) {
  if (!Array.isArray(tabs) || tabs.length < 2) return null;
  const currentIdx = tabs.findIndex((t) => t.id === activeId);
  if (currentIdx === -1) return null;

  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX <= absY * 1.25) return null;

  const velocity = absX / Math.max(1, elapsedMs);
  const isSwipe =
    absX >= minDistancePx || (absX >= QUICK_SWIPE_DISTANCE_PX && velocity >= QUICK_SWIPE_VELOCITY);
  if (!isSwipe) return null;

  // Swiping left (deltaX < 0) advances to next tab; swiping right (deltaX > 0) goes back
  if (deltaX < 0 && currentIdx < tabs.length - 1) {
    return { nextTabId: tabs[currentIdx + 1].id, direction: 'next' };
  }
  if (deltaX > 0 && currentIdx > 0) {
    return { nextTabId: tabs[currentIdx - 1].id, direction: 'prev' };
  }
  return null;
}

/**
 * Provides mobile touch-swipe handlers, desktop arrow-key tab navigation, and WAAPI slide transitions without remounting panels.
 * @param {object} params - Hook parameters.
 * @param {Array<{ id: string }>} params.tabs - Ordered tabs array.
 * @param {string} params.activeTab - Active tab ID.
 * @param {(tabId: string) => void} params.onChangeTab - Tab switcher callback.
 * @param {'horizontal'|'vertical'} [params.orientation='horizontal'] - Desktop arrow navigation axis.
 * @returns {{
 *   panelRef: import('react').MutableRefObject<HTMLElement|null>,
 *   slideDir: 'next'|'prev',
 *   selectTab: (tabId: string) => void,
 *   registerTabButton: (tabId: string) => (el: HTMLElement|null) => void,
 *   handleTabKeyDown: (event: KeyboardEvent, currentIndex: number) => void,
 *   swipeHandlers: { onTouchStart: (e: TouchEvent) => void, onTouchEnd: (e: TouchEvent) => void }
 * }} Panel ref, slide direction, tab selection, keyboard handler, and touch swipe handlers.
 */
export function useSwipeTabs({ tabs, activeTab, onChangeTab, orientation = 'horizontal' }) {
  const [slideDir, setSlideDir] = useState('next');
  const panelRef = useRef(null);
  const prevTabRef = useRef(activeTab);
  const touchStartRef = useRef(null);
  const tabButtonRefs = useRef(new Map());

  const registerTabButton = useCallback(
    (tabId) => (el) => {
      if (el) tabButtonRefs.current.set(tabId, el);
      else tabButtonRefs.current.delete(tabId);
    },
    []
  );

  const selectTab = useCallback(
    (nextId) => {
      if (!nextId || nextId === activeTab) return;
      setSlideDir(getTabDirection({ tabs, fromId: activeTab, toId: nextId }));
      onChangeTab(nextId);
    },
    [tabs, activeTab, onChangeTab]
  );

  useEffect(() => {
    const prevTab = prevTabRef.current;
    if (prevTab === activeTab) return;

    const dir = getTabDirection({ tabs, fromId: prevTab, toId: activeTab });
    prevTabRef.current = activeTab;
    setSlideDir(dir);

    const panelEl = panelRef.current;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    if (!panelEl || reduced || typeof panelEl.animate !== 'function') return;

    const startX = dir === 'next' ? 24 : -24;
    panelEl.animate(
      [
        { opacity: 0.4, transform: `translate3d(${startX}px, 0, 0)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ],
      {
        duration: 240,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }
    );
  }, [activeTab, tabs]);

  const handleTabKeyDown = useCallback(
    (event, currentIndex) => {
      if (!tabs.length) return;
      const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight';
      const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft';

      let targetIdx = null;
      if (event.key === nextKey || (orientation === 'vertical' && event.key === 'ArrowRight')) {
        targetIdx = (currentIndex + 1) % tabs.length;
      } else if (event.key === prevKey || (orientation === 'vertical' && event.key === 'ArrowLeft')) {
        targetIdx = (currentIndex - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        targetIdx = 0;
      } else if (event.key === 'End') {
        targetIdx = tabs.length - 1;
      }

      if (targetIdx === null) return;
      event.preventDefault();
      const targetTab = tabs[targetIdx];
      if (!targetTab) return;
      selectTab(targetTab.id);
      const btn = tabButtonRefs.current.get(targetTab.id);
      btn?.focus?.();
    },
    [tabs, orientation, selectTab]
  );

  const onTouchStart = useCallback((event) => {
    const touch = event.touches?.[0];
    if (!touch) return;
    if (
      event.target instanceof Element &&
      event.target.closest('canvas, input, textarea, select, [data-no-tab-swipe]')
    ) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: performance.now(),
    };
  }, []);

  const onTouchEnd = useCallback(
    (event) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      const touch = event.changedTouches?.[0];
      if (!start || !touch) return;

      const resolved = resolveSwipeTabChange({
        tabs,
        activeId: activeTab,
        deltaX: touch.clientX - start.x,
        deltaY: touch.clientY - start.y,
        elapsedMs: performance.now() - start.time,
      });

      if (resolved) {
        setSlideDir(resolved.direction);
        onChangeTab(resolved.nextTabId);
      }
    },
    [tabs, activeTab, onChangeTab]
  );

  return {
    panelRef,
    slideDir,
    selectTab,
    registerTabButton,
    handleTabKeyDown,
    swipeHandlers: {
      onTouchStart,
      onTouchEnd,
    },
  };
}
