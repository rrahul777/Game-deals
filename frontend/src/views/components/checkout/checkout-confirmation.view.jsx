/**
 * @file src/views/components/checkout/checkout-confirmation.view.jsx
 * @description Order confirmation screen displaying generated mock order number, delivery zone details, and item breakdown.
 * @layer View
 * @usedBy CheckoutPage.
 */

import { Gamepad2, Gift } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { DELIVERY_ZONES } from '../../../constants/delivery-rules.constant.js';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { launchHexConfetti } from '../../../utils/hex-confetti.util.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { GameDealsLogo } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the post-checkout confirmation summary for a placed mock order.
 * @param {{ order: import('../../../models/order.model.js').Order, onStartNewOrder: () => void }} props - Confirmation props.
 * @returns {JSX.Element} Order confirmation card.
 */
export function CheckoutConfirmation({ order, onStartNewOrder }) {
  const isOutside = order.deliveryZone === DELIVERY_ZONES.OUTSIDE_VALLEY;
  const badgeRef = useRef(null);
  const freeGamesList = Array.isArray(order.freeGames) ? order.freeGames : [];

  useEffect(() => {
    const timer = setTimeout(() => {
      launchHexConfetti(badgeRef.current);
    }, 380);
    return () => clearTimeout(timer);
  }, [order.orderNumber]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="dt-card dt-confirm-card space-y-4 border-success/40 p-6 sm:p-8">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <GameDealsLogo variant="full" size="sm" />
          <span className="font-mono text-xs text-text-muted">Official Order Receipt</span>
        </div>
        <div className="flex items-center gap-3">
          <span
            ref={badgeRef}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success"
          >
            <svg viewBox="0 0 48 48" className="h-8 w-8" fill="none" aria-hidden="true">
              <circle
                cx="24"
                cy="24"
                r="20"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                pathLength="100"
                className="dt-checkmark-circle"
              />
              <path
                d="M15 24.5 L21.5 31 L33.5 18"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength="100"
                className="dt-checkmark-path"
              />
            </svg>
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-success">
              {order.payment?.status === 'paid'
                ? 'Order Confirmed · Payment Completed'
                : 'Order Confirmed'}
            </p>
            <h1 className="font-heading text-2xl font-bold text-text sm:text-3xl">
              Thank you, {order.address.recipientName}!
            </h1>
          </div>
        </div>

        <div className="grid gap-3 rounded-control border border-border bg-surface-2/60 p-4 text-sm sm:grid-cols-2">
          <div>
            <span className="block text-xs text-text-muted">Order Number</span>
            <span className="font-mono text-base font-bold text-signal-text">
              {order.orderNumber}
            </span>
          </div>
          <div>
            <span className="block text-xs text-text-muted">Order &amp; Payment Status</span>
            <span className="inline-flex flex-wrap items-center gap-2 font-medium text-text">
              {order.status}
              {order.payment?.status === 'paid' && (
                <Badge tone="success" className="text-[10px] font-bold">
                  Payment Done ({order.paymentMethod})
                </Badge>
              )}
            </span>
          </div>
          <div>
            <span className="block text-xs text-text-muted">Contact</span>
            <span className="font-mono text-xs text-text">
              +977 {order.phone} · {order.email}
            </span>
          </div>
          <div>
            <span className="block text-xs text-text-muted">Shipping Destination</span>
            <span className="text-xs text-text">
              {order.address.street}, {order.address.city}, {order.address.district}
            </span>
          </div>
        </div>

        {isOutside && order.payment?.status !== 'paid' && (
          <div className="rounded-control border border-warning/40 bg-warning/10 p-3.5 text-xs text-warning">
            Outside Kathmandu Valley selected: our team will contact you to confirm courier charge
            and the 10% product advance ({formatPrice(order.pricing.advanceRequired)}) before
            dispatch.
          </div>
        )}
        {isOutside && order.payment?.status === 'paid' && (
          <div className="rounded-control border border-success/40 bg-success/10 p-3.5 text-xs text-success-text">
            Outside Kathmandu Valley delivery confirmed — our dispatch team has received your paid
            order and will contact you shortly with courier tracking details.
          </div>
        )}

        <div className="space-y-2 border-t border-border pt-4 text-sm">
          {order.items.map((item) => (
            <div key={item.key} className="flex justify-between">
              <span className="text-text-muted">
                {item.name} ({item.variantLabel}) × {item.quantity}
              </span>
              <span className="font-mono text-text">
                {formatPrice(item.price * item.quantity)}
              </span>
            </div>
          ))}
          {freeGamesList.map((game) => (
              <div key={game.id} className="flex items-center justify-between gap-2">
                <span className="inline-flex flex-wrap items-center gap-2 text-text">
                  <Badge tone="success" className="text-[10px] font-bold">
                    FREE GIFT
                  </Badge>
                  <span>
                    {game.title} ({game.platform})
                  </span>
                </span>
                <span className="shrink-0 font-mono text-xs">
                  <span className="mr-2 text-text-muted line-through">
                    {formatPrice(game.regularPrice)}
                  </span>
                  <span className="font-bold text-success-text">NPR 0</span>
                </span>
              </div>
            ))}
          <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-text">
            <span>Total</span>
            <span className="font-mono text-signal-text">{formatPrice(order.pricing.total)}</span>
          </div>
        </div>

        {freeGamesList.length > 0 && (
          <div className="rounded-card border border-success/50 bg-success/10 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon icon={Gift} size="dense" className="text-success-text" />
                <span className="font-heading text-sm font-bold text-text">
                  Free Digital Games Included!
                </span>
              </div>
              <Badge tone="success">
                <Icon icon={Gamepad2} size={12} />
                {freeGamesList.length} Free Game{freeGamesList.length > 1 ? 's' : ''} at NPR 0
              </Badge>
            </div>
            <p className="text-xs text-text-muted">
              Your unlocked digital game {freeGamesList.length > 1 ? 'keys are' : 'key is'} attached
              to this order at NPR 0 — once our store owner sends your key via email/WhatsApp, enter
              it on our <strong className="text-text">/play</strong> portal to unlock &amp; play in
              your browser!
            </p>
            <div className="pt-1">
              <Link to={ROUTE_PATHS.PLAY_GAME} onClick={onStartNewOrder}>
                <Button size="sm" variant="secondary">
                  <Icon icon={Gamepad2} size={14} />
                  Open Play Portal (/play)
                </Button>
              </Link>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <Link to={ROUTE_PATHS.ACCOUNT_ORDERS} onClick={onStartNewOrder}>
            <Button>View Order History</Button>
          </Link>
          <Link to={ROUTE_PATHS.PRODUCTS} onClick={onStartNewOrder}>
            <Button variant="secondary">Continue Shopping</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
