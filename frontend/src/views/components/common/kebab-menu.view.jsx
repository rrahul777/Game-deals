/**
 * @file src/views/components/common/kebab-menu.view.jsx
 * @description Reusable accessible three-dot kebab popover menu portaled to document.body with scale+fade entrance from button, outside click, Escape, and arrow-key support.
 * @layer View
 * @usedBy AdminOrdersTabView and AdminProductsTabView.
 */

import { MoreVertical } from 'lucide-react';
import { useId, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  computeKebabPopoverPosition,
  useKebabMenu,
} from '../../../controllers/use-kebab-menu.controller.js';
import { Icon } from './icon.view.jsx';

/**
 * Renders a compact three-dot action button and animated popover list.
 * @param {object} props - Kebab menu props.
 * @param {Array<{ id: string, label: string, icon?: import('lucide-react').LucideIcon, disabled?: boolean, tone?: 'default'|'danger', onSelect: () => void }>} props.actions - Menu items.
 * @param {string} [props.ariaLabel='More actions'] - Accessible trigger button label.
 * @returns {JSX.Element|null} Kebab trigger and portaled popover menu.
 */
export function KebabMenu({ actions = [], ariaLabel = 'More actions' }) {
  const menuId = useId();
  const { isOpen, toggle, close, containerRef, buttonRef, menuRef, handleMenuKeyDown } =
    useKebabMenu();
  const [coords, setCoords] = useState({ left: 0, top: 0, originX: 192, originY: 0 });

  useLayoutEffect(() => {
    if (!isOpen || !buttonRef.current) return;
    const btnRect = buttonRef.current.getBoundingClientRect();
    const menuRect = menuRef.current?.getBoundingClientRect();
    setCoords(
      computeKebabPopoverPosition({
        buttonRect: btnRect,
        menuWidth: menuRect?.width || 192,
        menuHeight: menuRect?.height || 160,
        viewportWidth: window.innerWidth || 1024,
        viewportHeight: window.innerHeight || 768,
      })
    );
  }, [isOpen, buttonRef, menuRef]);

  if (!actions.length) return null;

  const menuNode = isOpen ? (
    <div
      id={menuId}
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        handleMenuKeyDown(e);
      }}
      style={{
        left: `${coords.left}px`,
        top: `${coords.top}px`,
        transformOrigin: `${coords.originX}px ${coords.originY}px`,
      }}
      className="dt-card dt-popover-pop fixed z-[75] w-48 space-y-0.5 p-1.5 shadow-2xl"
    >
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          role="menuitem"
          disabled={action.disabled}
          onClick={(event) => {
            event.stopPropagation();
            close();
            action.onSelect?.();
          }}
          className={`flex min-h-[36px] w-full items-center gap-2 rounded-control px-2.5 text-left text-xs font-medium transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-45 ${
            action.tone === 'danger'
              ? 'text-danger-text hover:bg-danger/15 focus:bg-danger/15'
              : 'text-text hover:bg-primary/15 hover:text-primary-text focus:bg-primary/15 focus:text-primary-text'
          }`}
        >
          {action.icon && <Icon icon={action.icon} size="dense" />}
          <span className="truncate">{action.label}</span>
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div
      ref={containerRef}
      className="relative inline-flex shrink-0"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-label={ariaLabel}
        className="flex h-8 w-8 items-center justify-center rounded-control border border-border bg-surface text-text-muted transition-colors hover:border-primary/40 hover:bg-surface-2 hover:text-text active:scale-95"
      >
        <Icon icon={MoreVertical} size="dense" />
      </button>

      {menuNode && (typeof document !== 'undefined' && document.body ? createPortal(menuNode, document.body) : menuNode)}
    </div>
  );
}
