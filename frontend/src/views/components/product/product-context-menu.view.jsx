/**
 * @file src/views/components/product/product-context-menu.view.jsx
 * @description Viewport-clamped context menu for ProductCard (Add to Cart, Compare, View details, Copy link) animating from pointer origin and closing on Esc/outside click.
 * @layer View
 * @usedBy ProductCardView.
 */

import { Copy, ExternalLink, GitCompareArrows, ShoppingCart } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { computeContextMenuPosition } from '../../../controllers/use-context-menu.controller.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the portaled product context menu positioned inside the viewport from pointer origin.
 * @param {object} props - Menu props.
 * @param {boolean} props.isOpen - Whether the menu is visible.
 * @param {number} props.pointerX - Client X coordinate of right-click or long-press.
 * @param {number} props.pointerY - Client Y coordinate of right-click or long-press.
 * @param {string} props.productName - Product label for accessibility.
 * @param {boolean} props.inStock - Whether quick add is available.
 * @param {() => void} props.onClose - Close callback.
 * @param {() => void} props.onAddToCart - Add to cart callback.
 * @param {() => void} props.onCompare - Compare callback.
 * @param {() => void} props.onViewDetails - View details callback.
 * @param {() => void} props.onCopyLink - Copy link callback.
 * @returns {JSX.Element|null} Portaled context menu or null.
 */
export function ProductContextMenu({
  isOpen,
  pointerX,
  pointerY,
  productName,
  inStock,
  onClose,
  onAddToCart,
  onCompare,
  onViewDetails,
  onCopyLink,
}) {
  const menuRef = useRef(null);
  const [position, setPosition] = useState(() =>
    computeContextMenuPosition({
      pointerX,
      pointerY,
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1024,
      viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 768,
    })
  );

  useLayoutEffect(() => {
    if (!isOpen) return;
    const menuEl = menuRef.current;
    const rect = menuEl?.getBoundingClientRect();
    setPosition(
      computeContextMenuPosition({
        pointerX,
        pointerY,
        menuWidth: rect?.width || 204,
        menuHeight: rect?.height || 184,
        viewportWidth: window.innerWidth || 1024,
        viewportHeight: window.innerHeight || 768,
      })
    );
  }, [isOpen, pointerX, pointerY]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const firstItem = menuRef.current?.querySelector('[role="menuitem"]:not([disabled])');
    const raf = requestAnimationFrame(() => firstItem?.focus?.());

    const handlePointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        onClose();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      const items = Array.from(
        menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') || []
      );
      if (!items.length) return;
      const idx = items.indexOf(document.activeElement);

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        items[(idx + 1) % items.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      }
    };

    const handleScroll = () => onClose();

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const actions = [
    {
      id: 'add',
      label: inStock ? 'Add to Cart' : 'Sold out',
      icon: ShoppingCart,
      disabled: !inStock,
      onClick: () => {
        onClose();
        onAddToCart();
      },
    },
    {
      id: 'compare',
      label: 'Compare',
      icon: GitCompareArrows,
      disabled: false,
      onClick: () => {
        onClose();
        onCompare();
      },
    },
    {
      id: 'details',
      label: 'View details',
      icon: ExternalLink,
      disabled: false,
      onClick: () => {
        onClose();
        onViewDetails();
      },
    },
    {
      id: 'copy',
      label: 'Copy link',
      icon: Copy,
      disabled: false,
      onClick: () => {
        onClose();
        onCopyLink();
      },
    },
  ];

  const menuNode = (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Quick actions for ${productName}`}
      className="dt-card dt-popover-pop fixed z-[75] w-[204px] space-y-0.5 p-1.5 shadow-2xl"
      style={{
        left: `${position.left}px`,
        top: `${position.top}px`,
        transformOrigin: `${position.originX}px ${position.originY}px`,
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          role="menuitem"
          disabled={action.disabled}
          onClick={action.onClick}
          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-control px-2.5 text-left text-xs font-medium text-text transition-colors hover:bg-primary/15 hover:text-primary-text focus:bg-primary/15 focus:text-primary-text focus:outline-none disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Icon icon={action.icon} size="dense" className="text-text-muted" />
          <span>{action.label}</span>
        </button>
      ))}
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(menuNode, document.body);
  }
  return menuNode;
}
