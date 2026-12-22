/**
 * @file src/controllers/use-radial-menu.controller.js
 * @description Quarter-circle coordinate geometry and outside-tap/Escape dismissal controller for the mobile quick-actions radial FAB.
 * @layer Controller
 * @usedBy RadialMenuView.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Computes evenly spaced quarter-circle offsets radiating up and left from the bottom-right FAB.
 * @param {{ count?: number, radius?: number, startAngleDeg?: number, endAngleDeg?: number }} [params={}] - Arc parameters.
 * @returns {Array<{ index: number, x: number, y: number }>} Pixel offsets relative to FAB center.
 */
export function computeRadialPositions({
  count = 4,
  radius = 108,
  startAngleDeg = -90,
  endAngleDeg = -180,
} = {}) {
  const safeCount = Math.max(1, count);
  return Array.from({ length: safeCount }).map((_, index) => {
    const ratio = safeCount === 1 ? 0 : index / (safeCount - 1);
    const angleDeg = startAngleDeg + (endAngleDeg - startAngleDeg) * ratio;
    const rad = (angleDeg * Math.PI) / 180;
    return {
      index,
      x: Math.round(Math.cos(rad) * radius),
      y: Math.round(Math.sin(rad) * radius),
    };
  });
}

/**
 * Manages open/close state, Escape key handling, outside tap dismissal, and route reset for the radial FAB.
 * @param {{ hidden?: boolean, routeKey?: string }} [options={}] - Visibility and route tracking flags.
 * @returns {{
 *   isOpen: boolean,
 *   toggle: () => void,
 *   close: () => void,
 *   containerRef: import('react').MutableRefObject<HTMLElement|null>
 * }} Radial menu state and container ref.
 */
export function useRadialMenu({ hidden = false, routeKey = '' } = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  useEffect(() => {
    setIsOpen(false);
  }, [hidden, routeKey]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return { isOpen, toggle, close, containerRef };
}
