/**
 * @file src/views/components/cart/cart-item.view.jsx
 * @description Cart line-item row with stagger entrance, smooth grid-row collapse on removal, and stock-bounded stepper.
 * @layer View
 * @usedBy CartDrawerView.
 */

import { Minus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { buildProductRoute } from '../../../constants/route-paths.constant.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { ProductVisual } from '../common/product-visual.view.jsx';

const REMOVE_COLLAPSE_MS = 240;

/**
 * Renders an individual item row inside the Cart Drawer with collapse-out animation on removal.
 * @param {object} props - Component props.
 * @param {import('../../../models/cart.model.js').CartItem} props.item - Cart item entity.
 * @param {number} [props.staggerIndex=0] - Index for 40ms drawer item stagger.
 * @param {boolean} [props.isDrawerOpen=false] - Triggers stagger entrance when drawer opens.
 * @param {(key: string, qty: number) => void} props.onUpdateQuantity - Quantity update handler.
 * @param {(key: string) => void} props.onRemove - Remove item handler.
 * @param {() => void} props.onNavigate - Closes drawer upon navigating to product page.
 * @returns {JSX.Element} Cart line-item card.
 */
export function CartItem({
  item,
  staggerIndex = 0,
  isDrawerOpen = false,
  onUpdateQuantity,
  onRemove,
  onNavigate,
}) {
  const [isRemoving, setIsRemoving] = useState(false);
  const removeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (removeTimerRef.current) clearTimeout(removeTimerRef.current);
    };
  }, []);

  const triggerSmoothRemove = () => {
    if (isRemoving) return;
    setIsRemoving(true);
    removeTimerRef.current = setTimeout(() => {
      onRemove(item.key);
    }, REMOVE_COLLAPSE_MS);
  };

  const handleDecrease = () => {
    if (item.quantity <= 1) {
      triggerSmoothRemove();
      return;
    }
    onUpdateQuantity(item.key, item.quantity - 1);
  };

  return (
    <li
      className={`grid transition-[grid-template-rows,opacity] duration-[240ms] ${
        isDrawerOpen && !isRemoving ? 'dt-stagger-row' : ''
      }`}
      style={{
        '--item-index': staggerIndex,
        gridTemplateRows: isRemoving ? '0fr' : '1fr',
        opacity: isRemoving ? 0 : 1,
        transitionTimingFunction: 'var(--ease-in)',
      }}
    >
      <div className="overflow-hidden">
        <div className="flex gap-3.5 rounded-card border border-border bg-surface-2/50 p-3">
          {item.slug ? (
            <Link
              to={buildProductRoute(item.categorySlug, item.slug)}
              onClick={onNavigate}
              className="shrink-0"
            >
              <ProductVisual
                visualTheme={item.visualTheme}
                categorySlug={item.categorySlug}
                brand={item.brand}
                image={item.image}
                alt={item.name}
                className="h-20 w-20 rounded-xl border border-border"
              />
            </Link>
          ) : (
            <div className="shrink-0">
              <ProductVisual
                visualTheme={item.visualTheme}
                categorySlug={item.categorySlug}
                brand={item.brand}
                image={item.image}
                alt={item.name}
                className="h-20 w-20 rounded-xl border border-success/40"
              />
            </div>
          )}

          <div className="flex min-w-0 flex-1 flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {item.slug ? (
                  <Link
                    to={buildProductRoute(item.categorySlug, item.slug)}
                    onClick={onNavigate}
                    className="block truncate text-sm font-semibold text-text hover:text-primary-text"
                  >
                    {item.name}
                  </Link>
                ) : (
                  <p className="truncate text-sm font-semibold text-text">{item.name}</p>
                )}
                <p className="truncate text-xs text-text-muted">{item.variantLabel}</p>
              </div>
              <button
                type="button"
                onClick={triggerSmoothRemove}
                aria-label={`Remove ${item.name}`}
                className="rounded-control p-1.5 text-text-muted transition-colors hover:bg-danger/10 hover:text-danger-text"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-control border border-border bg-surface">
                <button
                  type="button"
                  onClick={handleDecrease}
                  aria-label={`Decrease quantity for ${item.name}`}
                  className="flex h-8 w-8 items-center justify-center text-text-muted hover:text-text"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="min-w-[28px] text-center font-mono text-xs font-semibold text-text">
                  <span key={item.quantity} className="dt-number-roll">
                    {item.quantity}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQuantity(item.key, item.quantity + 1)}
                  disabled={item.quantity >= item.maxStock}
                  aria-label={`Increase quantity for ${item.name}`}
                  className="flex h-8 w-8 items-center justify-center text-text-muted hover:text-text disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="text-right">
                <span className="font-mono text-sm font-semibold text-text">
                  {formatPrice(item.price * item.quantity)}
                </span>
                {Number(item.oldPrice) > 0 && (
                  <span className="block font-mono text-[11px] text-text-muted line-through">
                    {formatPrice(item.oldPrice)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}
