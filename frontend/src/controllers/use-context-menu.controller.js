/**
 * @file src/controllers/use-context-menu.controller.js
 * @description Global singleton context-menu state, viewport-clamped pointer positioning, and 500ms touch long-press gesture handler for ProductCard.
 * @layer Controller
 * @usedBy ProductCardView and ProductContextMenuView.
 */

import { useCallback, useEffect, useRef } from 'react';
import { create } from 'zustand';

const LONG_PRESS_MS = 500;
const MOVE_CANCEL_PX = 10;

/**
 * Computes viewport-clamped menu coordinates and pointer-relative transform-origin offsets.
 * @param {object} params - Positioning geometry.
 * @param {number} params.pointerX - Client X coordinate of pointer event.
 * @param {number} params.pointerY - Client Y coordinate of pointer event.
 * @param {number} [params.menuWidth=200] - Menu width in pixels.
 * @param {number} [params.menuHeight=180] - Menu height in pixels.
 * @param {number} [params.viewportWidth=1024] - Window innerWidth in pixels.
 * @param {number} [params.viewportHeight=768] - Window innerHeight in pixels.
 * @param {number} [params.margin=12] - Minimum viewport edge padding in pixels.
 * @returns {{ left: number, top: number, originX: number, originY: number }} Clamped coordinates and transform origin.
 */
export function computeContextMenuPosition({
  pointerX,
  pointerY,
  menuWidth = 200,
  menuHeight = 180,
  viewportWidth = 1024,
  viewportHeight = 768,
  margin = 12,
}) {
  const safeW = Math.max(120, Number(viewportWidth) || 1024);
  const safeH = Math.max(120, Number(viewportHeight) || 768);
  const maxLeft = Math.max(margin, safeW - menuWidth - margin);
  const maxTop = Math.max(margin, safeH - menuHeight - margin);

  const preferredLeft = pointerX + menuWidth + margin <= safeW ? pointerX : pointerX - menuWidth;
  const preferredTop = pointerY + menuHeight + margin <= safeH ? pointerY : pointerY - menuHeight;

  const left = Math.round(Math.max(margin, Math.min(maxLeft, preferredLeft)));
  const top = Math.round(Math.max(margin, Math.min(maxTop, preferredTop)));
  const originX = Math.round(Math.max(0, Math.min(menuWidth, pointerX - left)));
  const originY = Math.round(Math.max(0, Math.min(menuHeight, pointerY - top)));

  return { left, top, originX, originY };
}

export const useContextMenuStore = create((set) => ({
  activeMenuId: null,
  pointerX: 0,
  pointerY: 0,

  /**
   * Opens the context menu for a given card ID at pointer coordinates.
   * @param {string} menuId - Unique card menu identifier.
   * @param {number} pointerX - Client X coordinate.
   * @param {number} pointerY - Client Y coordinate.
   * @returns {void}
   */
  openMenu: (menuId, pointerX, pointerY) => set({ activeMenuId: menuId, pointerX, pointerY }),

  /**
   * Closes any active product context menu.
   * @returns {void}
   */
  closeMenu: () => set({ activeMenuId: null }),
}));

/**
 * Attaches desktop right-click and mobile 500ms touch long-press listeners to a ProductCard.
 * @param {string} menuId - Unique menu identifier for this card.
 * @returns {{
 *   isOpen: boolean,
 *   pointerX: number,
 *   pointerY: number,
 *   closeMenu: () => void,
 *   cardTriggerHandlers: object
 * }} Menu state and card event handlers.
 */
export function useLongPressContextMenu(menuId) {
  const activeMenuId = useContextMenuStore((s) => s.activeMenuId);
  const pointerX = useContextMenuStore((s) => s.pointerX);
  const pointerY = useContextMenuStore((s) => s.pointerY);
  const openMenu = useContextMenuStore((s) => s.openMenu);
  const closeMenu = useContextMenuStore((s) => s.closeMenu);

  const isOpen = activeMenuId === menuId;
  const timerRef = useRef(null);
  const startPointRef = useRef(null);
  const suppressClickRef = useRef(false);
  const suppressResetTimerRef = useRef(null);

  const clearLongPressTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearLongPressTimer();
      if (suppressResetTimerRef.current) clearTimeout(suppressResetTimerRef.current);
    };
  }, [clearLongPressTimer]);

  const handleContextMenu = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      openMenu(menuId, event.clientX, event.clientY);
    },
    [menuId, openMenu]
  );

  const handlePointerDown = useCallback(
    (event) => {
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      if (event.target instanceof Element && event.target.closest('button')) return;

      clearLongPressTimer();
      const x = event.clientX;
      const y = event.clientY;
      startPointRef.current = { x, y };

      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        suppressClickRef.current = true;
        if (suppressResetTimerRef.current) clearTimeout(suppressResetTimerRef.current);
        suppressResetTimerRef.current = setTimeout(() => {
          suppressClickRef.current = false;
        }, 650);
        openMenu(menuId, x, y);
      }, LONG_PRESS_MS);
    },
    [clearLongPressTimer, menuId, openMenu]
  );

  const handlePointerMove = useCallback(
    (event) => {
      if (!timerRef.current || !startPointRef.current) return;
      const dx = event.clientX - startPointRef.current.x;
      const dy = event.clientY - startPointRef.current.y;
      if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
        clearLongPressTimer();
      }
    },
    [clearLongPressTimer]
  );

  const handlePointerCancelOrUp = useCallback(() => {
    clearLongPressTimer();
    startPointRef.current = null;
  }, [clearLongPressTimer]);

  const handleClickCapture = useCallback((event) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  return {
    isOpen,
    pointerX,
    pointerY,
    closeMenu,
    cardTriggerHandlers: {
      onContextMenu: handleContextMenu,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerCancelOrUp,
      onPointerCancel: handlePointerCancelOrUp,
      onClickCapture: handleClickCapture,
    },
  };
}
