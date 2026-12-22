/**
 * @file src/views/components/checkout/order-summary.view.jsx
 * @description Live checkout summary displaying cart items, claimed free games (FREE GIFT, NPR 0, Change/Remove), NPR pricing breakdown, outside-valley 10% advance note, and active WhatsApp checkout.
 * @layer View
 * @usedBy CheckoutPage.
 */

import { Gamepad2, Gift } from 'lucide-react';
import { DELIVERY_ZONES } from '../../../constants/delivery-rules.constant.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { FreeGiftCartItem } from '../cart/free-gift-cart-item.view.jsx';
import { WhatsAppCheckoutButton } from '../cart/whatsapp-checkout-button.view.jsx';
import { AccordionPanel } from '../common/accordion-panel.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { ProductVisual } from '../common/product-visual.view.jsx';

/**
 * Renders the sticky checkout order summary panel.
 * @param {object} props - Order summary props.
 * @param {Array<import('../../../models/cart.model.js').CartItem>} props.items - Cart items.
 * @param {Array<import('../../../models/free-game.model.js').FreeGame>} [props.freeGames=[]] - Claimed free gift games.
 * @param {number} [props.remainingFreePicks=0] - Unclaimed free game picks or remaining-budget indicator.
 * @param {number} [props.remainingFreeBudget=0] - Remaining NPR value budget for multi-game tiers.
 * @param {number} [props.freeGamesValue=0] - Combined retail value of claimed free games in NPR.
 * @param {import('../../../models/order.model.js').OrderPricing} props.pricing - Calculated NPR totals.
 * @param {string} props.deliveryZone - Active delivery zone.
 * @param {string} props.recipientName - Customer name for WhatsApp message.
 * @param {string} props.district - Selected district for WhatsApp message.
 * @param {string} props.phone - Customer phone for WhatsApp message.
 * @param {() => void} [props.onSelectFreeGames] - Opens Free Game Selection modal.
 * @param {(gameId: string) => void} [props.onChangeFreeGame] - Opens modal targeted to swap a game.
 * @param {(gameId: string) => void} [props.onRemoveFreeGame] - Removes a claimed free game.
 * @returns {JSX.Element} Order summary card.
 */
export function OrderSummary({
  items,
  freeGames = [],
  remainingFreePicks = 0,
  remainingFreeBudget = 0,
  freeGamesValue = 0,
  pricing,
  deliveryZone,
  recipientName,
  district,
  phone,
  onSelectFreeGames,
  onChangeFreeGame,
  onRemoveFreeGame,
}) {
  const isOutsideValley = deliveryZone === DELIVERY_ZONES.OUTSIDE_VALLEY;

  return (
    <aside className="dt-card sticky top-24 space-y-5 p-5">
      <h2 className="font-heading text-lg font-bold text-text">Order Summary</h2>

      <ul
        data-lenis-prevent
        className="dt-thin-scroll max-h-60 space-y-3 overflow-y-auto pr-1"
        aria-label="Paid order items"
      >
        {items.map((item) => (
          <li key={item.key} className="flex items-center justify-between gap-3 text-sm">
            <div className="flex min-w-0 items-center gap-2.5">
              <ProductVisual
                visualTheme={item.visualTheme}
                categorySlug={item.categorySlug}
                brand={item.brand}
                image={item.image}
                alt={item.name}
                showLabels={false}
                className="h-11 w-11 shrink-0 rounded-lg border border-border"
              />
              <div className="min-w-0">
                <p className="truncate font-medium text-text">{item.name}</p>
                <p className="text-xs text-text-muted">
                  {item.variantLabel} · Qty {item.quantity}
                </p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold text-text">
              {formatPrice(item.price * item.quantity)}
            </span>
          </li>
        ))}
      </ul>

      {/* Claimed Free Games & Unclaimed Picks Prompt */}
      {(freeGames.length > 0 || remainingFreePicks > 0) && (
        <div className="space-y-2.5 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-success-text">
              <Icon icon={Gift} size={14} />
              Free Digital Games ({freeGames.length})
            </span>
            {remainingFreePicks > 0 && onSelectFreeGames && (
              <button
                type="button"
                onClick={onSelectFreeGames}
                className="text-xs font-semibold text-signal-text hover:underline"
              >
                {freeGames.length > 0 && remainingFreeBudget > 0
                  ? `+ Add More (${formatPrice(remainingFreeBudget)} left)`
                  : '+ Select Free Game'}
              </button>
            )}
          </div>

          {freeGames.length > 0 && (
            <ul className="space-y-2" aria-label="Claimed free games in order summary">
              {freeGames.map((game) => (
                <FreeGiftCartItem
                  key={game.id}
                  game={game}
                  compact
                  onChange={onChangeFreeGame}
                  onRemove={onRemoveFreeGame}
                />
              ))}
            </ul>
          )}

          {remainingFreePicks > 0 && freeGames.length === 0 && onSelectFreeGames && (
            <div className="rounded-control border border-success/40 bg-success/10 p-3">
              <p className="text-xs font-semibold text-text">
                You have {remainingFreePicks} unclaimed free game
                {remainingFreePicks > 1 ? 's' : ''} unlocked!
              </p>
              <Button
                variant="primary"
                size="sm"
                fullWidth
                onClick={onSelectFreeGames}
                className="mt-2"
              >
                <Icon icon={Gamepad2} size={14} />
                Select Free Game
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2 border-t border-border pt-4 text-sm">
        <div className="flex justify-between text-text-muted">
          <span>Subtotal</span>
          <span className="font-mono text-text">{formatPrice(pricing.subtotal)}</span>
        </div>

        {freeGames.length > 0 && (
          <div className="flex justify-between text-success-text">
            <span>
              Free Gifts ({freeGames.length}) · Worth {formatPrice(freeGamesValue)}
            </span>
            <span className="font-mono font-semibold">NPR 0</span>
          </div>
        )}

        {pricing.discount > 0 && (
          <div className="flex justify-between text-success">
            <span>Coupon discount</span>
            <span className="font-mono">-{formatPrice(pricing.discount)}</span>
          </div>
        )}

        <div className="flex justify-between text-text-muted">
          <span>Delivery fee</span>
          <span className="font-mono text-text">
            {pricing.deliveryFee !== null ? formatPrice(pricing.deliveryFee) : 'Confirmed by store'}
          </span>
        </div>

        <AccordionPanel id="checkout-outside-valley-alert" isOpen={isOutsideValley}>
          <div className="rounded-control border border-warning/40 bg-warning/10 p-3 text-xs text-warning-text">
            Outside Valley requires a 10% product advance (
            <strong className="font-mono">{formatPrice(pricing.advanceRequired)}</strong>) before
            courier dispatch.
          </div>
        </AccordionPanel>

        <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-text">
          <span>Total</span>
          <span className="font-mono text-lg text-signal-text">{formatPrice(pricing.total)}</span>
        </div>
      </div>

      <div className="space-y-2">
        <WhatsAppCheckoutButton
          items={items}
          freeGames={freeGames}
          subtotal={pricing.subtotal}
          deliveryZone={deliveryZone}
          customerName={recipientName}
          district={district}
          phone={phone}
          disabled={!isOutsideValley}
          label={
            isOutsideValley
              ? 'Checkout with WhatsApp'
              : 'WhatsApp Checkout (Active for Outside Valley)'
          }
        />
        <p className="text-center text-[11px] text-text-muted">
          {isOutsideValley
            ? 'Send your order directly to our team to confirm courier fee & 10% advance.'
            : 'Select Outside Valley to arrange custom courier quotes via WhatsApp.'}
        </p>
      </div>
    </aside>
  );
}
