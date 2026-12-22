/**
 * @file src/controllers/use-kebab-menu.controller.js
 * @description Popover state, outside-click/Escape/scroll dismissal, and arrow-key navigation hook for Admin Kebab menus.
 * @layer Controller
 * @usedBy KebabMenuView.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Computes viewport-safe popover coordinates anchored to a three-dot trigger button rect.
 * @param {{ buttonRect: { right: number, bottom: number, top: number, left: number }, menuWidth?: number, menuHeight?: number, viewportWidth?: number, viewportHeight?: number, margin?: number }} params - Anchor and viewport geometry.
 * @returns {{ left: number, top: number, originX: number, originY: number }} Fixed coordinates and transform origin.
 */
export function computeKebabPopoverPosition({
  buttonRect,
  menuWidth = 192,
  menuHeight = 160,
  viewportWidth = 1024,
  viewportHeight = 768,
  margin = 12,
}) {
  const safeW = Math.max(200, viewportWidth);
  const safeH = Math.max(200, viewportHeight);
  const preferredLeft = buttonRect.right - menuWidth;
  const maxLeft = Math.max(margin, safeW - menuWidth - margin);
  const left = Math.round(Math.max(margin, Math.min(maxLeft, preferredLeft)));

  const spaceBelow = safeH - buttonRect.bottom - margin;
  const openAbove = spaceBelow < menuHeight && buttonRect.top - margin >= menuHeight;
  const top = Math.round(
    openAbove
      ? Math.max(margin, buttonRect.top - menuHeight - 6)
      : Math.min(safeH - menuHeight - margin, buttonRect.bottom + 6)
  );

  return {
    left,
    top,
    originX: menuWidth,
    originY: openAbove ? menuHeight : 0,
  };
}

/**
 * Manages open state, outside dismissal, Escape handling, and menu item focus navigation.
 * @returns {{
 *   isOpen: boolean,
 *   toggle: (event?: React.MouseEvent) => void,
 *   close: () => void,
 *   containerRef: import('react').MutableRefObject<HTMLElement|null>,
 *   buttonRef: import('react').MutableRefObject<HTMLButtonElement|null>,
 *   menuRef: import('react').MutableRefObject<HTMLElement|null>,
 *   handleMenuKeyDown: (event: React.KeyboardEvent) => void
 * }} Kebab menu controls and refs.
 */
export function useKebabMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback((event) => {
    event?.stopPropagation?.();
    setIsOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;

    const handlePointerDown = (event) => {
      const inTrigger = containerRef.current?.contains(event.target);
      const inMenu = menuRef.current?.contains(event.target);
      if (!inTrigger && !inMenu) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setIsOpen(false);
        buttonRef.current?.focus?.();
      }
    };

    const handleScroll = () => setIsOpen(false);

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const raf = requestAnimationFrame(() => {
      const firstItem = menuRef.current?.querySelector('[role="menuitem"]:not([disabled])');
      firstItem?.focus?.();
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  const handleMenuKeyDown = useCallback((event) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') || []
    );
    if (!items.length) return;
    const currentIdx = items.indexOf(document.activeElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIdx + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIdx - 1 + items.length) % items.length]?.focus();
    } else if (event.key === 'Tab') {
      setIsOpen(false);
    }
  }, []);

  return {
    isOpen,
    toggle,
    close,
    containerRef,
    buttonRef,
    menuRef,
    handleMenuKeyDown,
  };
}
