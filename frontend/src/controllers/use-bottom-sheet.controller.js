/**
 * @file src/controllers/use-bottom-sheet.controller.js
 * @description Gesture and snap-point controller for mobile bottom sheets supporting half/full snap states, spring settle, and drag-down dismissal.
 * @layer Controller
 * @usedBy MobileFilterSheetView and SortDropdownView.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_HALF_OFFSET_RATIO = 0.42;
const DISMISS_DISTANCE_RATIO = 0.3;
const FLICK_VELOCITY_PX_PER_MS = 0.55;

/**
 * Resolves the target snap state or dismissal action from pointer drag metrics.
 * @param {object} params - Drag gesture metrics.
 * @param {number} params.deltaY - Signed vertical drag distance in pixels (positive = downward).
 * @param {number} params.velocityY - Signed vertical release velocity in px/ms.
 * @param {'half'|'full'} [params.currentSnap='half'] - Starting snap point before drag.
 * @param {number} [params.sheetHeight=600] - Measured sheet height in pixels.
 * @param {boolean} [params.hasSnapPoints=true] - Whether the sheet supports half/full snap points.
 * @returns {{ action: 'close'|'snap', snap: 'half'|'full' }} Resolution action and target snap.
 */
export function resolveBottomSheetSnap({
  deltaY,
  velocityY,
  currentSnap = 'half',
  sheetHeight = 600,
  hasSnapPoints = true,
}) {
  const safeHeight = Math.max(200, Number(sheetHeight) || 600);

  if (!hasSnapPoints) {
    const shouldClose =
      deltaY > safeHeight * DISMISS_DISTANCE_RATIO ||
      (velocityY > FLICK_VELOCITY_PX_PER_MS && deltaY > 28);
    return { action: shouldClose ? 'close' : 'snap', snap: 'full' };
  }

  const halfOffset = Math.round(safeHeight * DEFAULT_HALF_OFFSET_RATIO);
  const startOffset = currentSnap === 'half' ? halfOffset : 0;
  const nextOffset = startOffset + deltaY;

  if (
    (velocityY > FLICK_VELOCITY_PX_PER_MS && deltaY > 36) ||
    nextOffset > halfOffset + safeHeight * 0.22
  ) {
    return { action: 'close', snap: 'half' };
  }

  if (velocityY < -FLICK_VELOCITY_PX_PER_MS && deltaY < -24) {
    return { action: 'snap', snap: 'full' };
  }

  if (nextOffset < halfOffset * 0.55) {
    return { action: 'snap', snap: 'full' };
  }

  return { action: 'snap', snap: 'half' };
}

/**
 * Computes the GPU translateY pixel offset for a given snap point.
 * @param {'half'|'full'} snap - Active snap state.
 * @param {number} sheetHeight - Measured sheet height in pixels.
 * @param {boolean} hasSnapPoints - Whether half/full snap is enabled.
 * @returns {number} Vertical translation in pixels.
 */
export function getSnapOffsetPx(snap, sheetHeight, hasSnapPoints) {
  if (!hasSnapPoints || snap === 'full') return 0;
  return Math.round(Math.max(200, sheetHeight) * DEFAULT_HALF_OFFSET_RATIO);
}

/**
 * Provides pointer drag-to-snap/dismiss handlers and spring settle transforms for bottom sheets.
 * Keeps sticky bottom action bars pinned inside the viewport when snapped to `half`.
 * @param {object} params - Hook parameters.
 * @param {boolean} params.isOpen - Whether the sheet is open.
 * @param {() => void} params.onClose - Callback invoked on dismiss.
 * @param {'half'|'full'} [params.initialSnap='half'] - Initial snap state upon opening.
 * @param {boolean} [params.hasSnapPoints=true] - Enables half/full snap transitions.
 * @returns {{
 *   sheetRef: import('react').MutableRefObject<HTMLElement|null>,
 *   footerRef: import('react').MutableRefObject<HTMLElement|null>,
 *   snap: 'half'|'full',
 *   toggleSnap: () => void,
 *   setSnap: (next: 'half'|'full') => void,
 *   dragHandlers: object
 * }} Bottom sheet refs, snap state, and pointer event handlers.
 */
export function useBottomSheet({
  isOpen,
  onClose,
  initialSnap = 'half',
  hasSnapPoints = true,
}) {
  const sheetRef = useRef(null);
  const footerRef = useRef(null);
  const [snap, setSnap] = useState(initialSnap);
  const dragRef = useRef({ active: false, startY: 0, startTime: 0, deltaY: 0, baseOffset: 0 });

  const applyOffset = useCallback((offsetPx, transitionValue) => {
    const sheetEl = sheetRef.current;
    const footerEl = footerRef.current;
    if (sheetEl) {
      if (transitionValue) sheetEl.style.transition = transitionValue;
      sheetEl.style.transform = `translate3d(0, ${Math.max(0, offsetPx)}px, 0)`;
    }
    if (footerEl) {
      if (transitionValue) footerEl.style.transition = transitionValue;
      footerEl.style.transform = `translate3d(0, -${Math.max(0, offsetPx)}px, 0)`;
    }
  }, []);

  const syncToSnap = useCallback(
    (targetSnap, withSpring = true) => {
      const sheetEl = sheetRef.current;
      if (!sheetEl) return;
      const height = sheetEl.getBoundingClientRect().height || 560;
      const offset = getSnapOffsetPx(targetSnap, height, hasSnapPoints);
      applyOffset(
        offset,
        withSpring ? 'transform var(--dur-medium) var(--ease-spring)' : 'transform var(--dur-medium) var(--ease-out)'
      );
    },
    [applyOffset, hasSnapPoints]
  );

  useEffect(() => {
    if (isOpen) {
      setSnap(initialSnap);
      const raf = requestAnimationFrame(() => syncToSnap(initialSnap, false));
      return () => cancelAnimationFrame(raf);
    }

    const sheetEl = sheetRef.current;
    const footerEl = footerRef.current;
    if (sheetEl) {
      sheetEl.style.transition = 'transform var(--dur-base) var(--ease-in)';
      sheetEl.style.transform = 'translate3d(0, 100%, 0)';
    }
    if (footerEl) {
      footerEl.style.transition = 'transform var(--dur-base) var(--ease-in)';
      footerEl.style.transform = 'translate3d(0, 0, 0)';
    }
    return undefined;
  }, [isOpen, initialSnap, syncToSnap]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined;
    const handleResize = () => syncToSnap(snap, false);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, [isOpen, snap, syncToSnap]);

  const toggleSnap = useCallback(() => {
    if (!hasSnapPoints) return;
    setSnap((prev) => {
      const next = prev === 'half' ? 'full' : 'half';
      syncToSnap(next, true);
      return next;
    });
  }, [hasSnapPoints, syncToSnap]);

  const handleDragStart = useCallback(
    (event) => {
      if (event.button && event.button !== 0) return;
      if (event.target instanceof HTMLElement && event.target.closest('button')) return;

      const sheetEl = sheetRef.current;
      const height = sheetEl?.getBoundingClientRect().height || 560;
      const baseOffset = getSnapOffsetPx(snap, height, hasSnapPoints);

      dragRef.current = {
        active: true,
        startY: event.clientY,
        startTime: performance.now(),
        deltaY: 0,
        baseOffset,
      };

      if (sheetEl) {
        sheetEl.style.transition = 'none';
        sheetEl.setPointerCapture?.(event.pointerId);
      }
      if (footerRef.current) {
        footerRef.current.style.transition = 'none';
      }
    },
    [snap, hasSnapPoints]
  );

  const handleDragMove = useCallback(
    (event) => {
      if (!dragRef.current.active || !sheetRef.current) return;
      const dy = event.clientY - dragRef.current.startY;
      dragRef.current.deltaY = dy;
      const previewOffset = Math.max(0, dragRef.current.baseOffset + dy);
      applyOffset(previewOffset);
    },
    [applyOffset]
  );

  const handleDragEnd = useCallback(
    (event) => {
      if (!dragRef.current.active) return;
      const { deltaY, startTime } = dragRef.current;
      dragRef.current.active = false;

      const sheetEl = sheetRef.current;
      if (!sheetEl) return;

      sheetEl.releasePointerCapture?.(event.pointerId);

      const elapsed = Math.max(1, performance.now() - startTime);
      const velocityY = deltaY / elapsed;
      const sheetHeight = sheetEl.getBoundingClientRect().height || 560;

      const resolution = resolveBottomSheetSnap({
        deltaY,
        velocityY,
        currentSnap: snap,
        sheetHeight,
        hasSnapPoints,
      });

      if (resolution.action === 'close') {
        sheetEl.style.transition = 'transform var(--dur-base) var(--ease-in)';
        sheetEl.style.transform = 'translate3d(0, 100%, 0)';
        onClose();
        return;
      }

      setSnap(resolution.snap);
      syncToSnap(resolution.snap, true);
    },
    [snap, hasSnapPoints, onClose, syncToSnap]
  );

  return {
    sheetRef,
    footerRef,
    snap,
    setSnap,
    toggleSnap,
    dragHandlers: {
      onPointerDown: handleDragStart,
      onPointerMove: handleDragMove,
      onPointerUp: handleDragEnd,
      onPointerCancel: handleDragEnd,
    },
  };
}
