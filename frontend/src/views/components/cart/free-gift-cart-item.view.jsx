/**
 * @file src/views/components/cart/free-gift-cart-item.view.jsx
 * @description Renders a claimed free digital game line item with FREE GIFT badge, NPR 0 pricing, crossed-out value, and Change/Remove actions.
 * @layer View
 * @usedBy CartDrawerView, CartPage, OrderSummaryView, CheckoutConfirmationView, and OrdersListView.
 */

import { Gift, RefreshCw, Trash2 } from 'lucide-react';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { GameCoverArt } from '../promo/game-cover-art.view.jsx';

/**
 * Renders a claimed free digital game row across Cart Drawer, Cart Page, and Checkout Order Summary.
 * @param {object} props - Component props.
 * @param {import('../../../models/free-game.model.js').FreeGame} props.game - Claimed free game entity.
 * @param {(gameId: string) => void} [props.onChange] - Opens modal targeted to swap this game.
 * @param {(gameId: string) => void} [props.onRemove] - Removes this claimed free game.
 * @param {boolean} [props.compact=false] - Compact layout for Checkout OrderSummary.
 * @param {boolean} [props.readOnly=false] - Hides Change/Remove buttons on order confirmation/history.
 * @returns {JSX.Element} Free gift line-item row.
 */
export function FreeGiftCartItem({ game, onChange, onRemove, compact = false, readOnly = false }) {
  return (
    <li
      className={`flex gap-3 rounded-card border border-success/35 bg-success/5 ${
        compact ? 'p-2.5' : 'p-3'
      }`}
    >
      <GameCoverArt
        game={game}
        compact
        className={`shrink-0 rounded-xl border border-success/30 ${
          compact ? 'h-14 w-16' : 'h-20 w-20'
        }`}
      />

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="success" className="text-[10px] font-bold uppercase tracking-wider">
                <Icon icon={Gift} size="dense" />
                FREE GIFT
              </Badge>
              <span className="font-mono text-[10px] text-text-muted">Tier {game.tier}</span>
            </div>
            <p className="truncate text-sm font-semibold text-text">{game.title}</p>
            <p className="truncate text-xs text-text-muted">
              {game.platform} · {game.genre}
            </p>
          </div>

          <div className="shrink-0 text-right">
            <p className="font-mono text-sm font-bold text-success-text">NPR 0</p>
            <p className="font-mono text-[11px] text-text-muted line-through">
              {formatPrice(game.regularPrice)}
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {onChange && (
              <button
                type="button"
                onClick={() => onChange(game.id)}
                aria-label={`Change free game ${game.title}`}
                className="inline-flex items-center gap-1 rounded-control border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-signal-text transition-colors hover:border-signal/60 hover:bg-signal/10"
              >
                <Icon icon={RefreshCw} size="dense" />
                Change
              </button>
            )}
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(game.id)}
                aria-label={`Remove free game ${game.title}`}
                className="inline-flex items-center gap-1 rounded-control border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-danger/50 hover:bg-danger/10 hover:text-danger-text"
              >
                <Icon icon={Trash2} size="dense" />
                Remove
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
