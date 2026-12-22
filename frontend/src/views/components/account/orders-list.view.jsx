/**
 * @file src/views/components/account/orders-list.view.jsx
 * @description Renders persisted mock order history cards with status badges, delivery info, and NPR totals.
 * @layer View
 * @usedBy AccountOrdersPage.
 */

import { Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the list of mock customer orders.
 * @param {{ orders: Array<import('../../../models/order.model.js').Order> }} props - Orders array.
 * @returns {JSX.Element} Orders list view.
 */
export function OrdersList({ orders = [] }) {
  if (orders.length === 0) {
    return (
      <div className="dt-card flex flex-col items-center justify-center gap-4 p-12 text-center">
        <Icon icon={Package} size={40} className="text-text-muted" />
        <div className="space-y-1">
          <h2 className="font-heading text-lg font-semibold text-text">No orders yet</h2>
          <p className="text-sm text-text-muted">
            Completed checkouts appear here automatically in your browser.
          </p>
        </div>
        <Link to={ROUTE_PATHS.PRODUCTS}>
          <Button>Browse All Gear</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <article key={order.orderNumber} className="dt-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="font-mono text-base font-bold text-signal-text">{order.orderNumber}</p>
              <p className="text-xs text-text-muted">
                Placed on {new Date(order.createdAt).toLocaleDateString()} ·{' '}
                {order.address.district}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {order.payment?.status === 'paid' && (
                <Badge tone="success">Payment Done</Badge>
              )}
              <Badge tone={order.status.includes('Delivered') ? 'success' : 'primary'}>
                {order.status}
              </Badge>
            </div>
          </div>

          <ul className="space-y-2 text-sm">
            {order.items.map((item) => (
              <li key={item.key} className="flex justify-between gap-2">
                <span className="text-text-muted">
                  {item.name} ({item.variantLabel}) × {item.quantity}
                </span>
                <span className="font-mono text-text">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </li>
            ))}
            {Array.isArray(order.freeGames) &&
              order.freeGames.map((game) => (
                <li key={game.id} className="flex items-center justify-between gap-2">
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
                </li>
              ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
            <span className="text-xs text-text-muted">
              {order.address.recipientName} · +977 {order.phone}
            </span>
            <span className="font-mono text-base font-bold text-text">
              Total: {formatPrice(order.pricing.total)}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}
