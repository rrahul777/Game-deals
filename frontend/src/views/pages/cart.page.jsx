/**
 * @file src/views/pages/cart.page.jsx
 * @description Full-page Shopping Cart view (/cart) showcasing the Milestone Progress Bar, paid items, claimed Free Games with Change/Remove controls, and checkout summary.
 * @layer View
 * @usedBy AppRoutes (`/cart`).
 */

import { ArrowRight, ChevronRight, Gamepad2, Gift, ShoppingCart } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '../../constants/route-paths.constant.js';
import { useCartController, useFreeGamesPromotion } from '../../controllers/cart.controller.js';
import { calculateCartTotals } from '../../models/cart.model.js';
import { formatPrice } from '../../utils/format-price.util.js';
import { CartItem } from '../components/cart/cart-item.view.jsx';
import { FreeGiftCartItem } from '../components/cart/free-gift-cart-item.view.jsx';
import { WhatsAppCheckoutButton } from '../components/cart/whatsapp-checkout-button.view.jsx';
import { Button } from '../components/common/button.view.jsx';
import { Icon } from '../components/common/icon.view.jsx';
import { FreeGamesMilestoneBar } from '../components/promo/free-games-milestone-bar.view.jsx';

/**
 * Renders the dedicated full-page Shopping Cart & Free Game Rewards view.
 * @returns {JSX.Element} Cart page view.
 */
export function CartPage() {
  const navigate = useNavigate();

  const items = useCartController((s) => s.items);
  const updateQuantity = useCartController((s) => s.updateQuantity);
  const removeItem = useCartController((s) => s.removeItem);
  const clearCart = useCartController((s) => s.clearCart);
  const openFreeGameModal = useCartController((s) => s.openFreeGameModal);
  const removeFreeGame = useCartController((s) => s.removeFreeGame);

  const { tierStatus, selectedFreeGames, remainingPicks, canPickMore, freeGamesValue } =
    useFreeGamesPromotion();
  const { itemCount, paidSubtotal } = calculateCartTotals(items);
  const rewardProgressLabel =
    tierStatus.maxPicks !== null
      ? `${selectedFreeGames.length}/${tierStatus.maxPicks}`
      : `${selectedFreeGames.length} · ${formatPrice(freeGamesValue)}/${formatPrice(tierStatus.maxRewardValue)}`;

  return (
    <div className="dt-container py-8 md:py-12">
      {/* Header & Breadcrumb */}
      <div className="mb-8 space-y-3 border-b border-border pb-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs">
          <Link
            to={ROUTE_PATHS.HOME}
            className="dt-link-pill -ml-3 px-3 py-1 text-xs text-text-muted"
          >
            Home
          </Link>
          <Icon icon={ChevronRight} size={14} className="text-text-muted" />
          <span className="rounded-pill border border-border bg-surface-2 px-3 py-1 font-medium text-text">
            Shopping Cart
          </span>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-3xl font-bold text-text md:text-4xl">
              Your Shopping Cart ({itemCount})
            </h1>
            <p className="text-sm text-text-muted">
              Review your gear, unlock tiered free digital games, and proceed to Nepal checkout.
            </p>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-semibold text-text-muted underline hover:text-danger-text"
            >
              Clear Cart
            </button>
          )}
        </div>
      </div>

      {/* Milestone Progress Bar (always accessible on Cart Page) */}
      <div className="mb-8">
        <FreeGamesMilestoneBar />
      </div>

      {items.length === 0 ? (
        <div className="space-y-6">
          {selectedFreeGames.length > 0 && (
            <div className="mx-auto max-w-2xl space-y-3">
              <h2 className="inline-flex items-center gap-2 font-heading text-lg font-bold text-text">
                <Icon icon={Gift} size="default" className="text-success-text" />
                Claimed Free Game Rewards ({rewardProgressLabel})
              </h2>
              <ul className="space-y-3" aria-label="Claimed free gift games">
                {selectedFreeGames.map((game) => (
                  <FreeGiftCartItem
                    key={game.id}
                    game={game}
                    onChange={(gameId) => openFreeGameModal(gameId)}
                    onRemove={removeFreeGame}
                  />
                ))}
              </ul>
            </div>
          )}

          <div className="dt-card mx-auto max-w-lg space-y-4 p-10 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-surface-2 text-primary">
              <Icon icon={ShoppingCart} size="tab" />
            </div>
            <h2 className="font-heading text-2xl font-bold text-text">
              {selectedFreeGames.length > 0
                ? 'Add gaming gear to complete your order'
                : 'Your cart is empty'}
            </h2>
            <p className="text-sm text-text-muted">
              Add mechanical keyboards, mice, monitors, or controllers worth NPR 2,500+ to unlock
              free digital games automatically.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link to={ROUTE_PATHS.PRODUCTS}>
                <Button>Browse All Gear</Button>
              </Link>
              <Button variant="secondary" onClick={() => openFreeGameModal(null, 'all')}>
                <Icon icon={Gamepad2} size="dense" className="text-signal-text" />
                Preview Free Games
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Left: Paid Gear + Claimed Free Games */}
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-3">
              <h2 className="font-heading text-lg font-bold text-text">Gaming Gear Items</h2>
              <ul className="space-y-3" aria-label="Paid cart items">
                {items.map((item, idx) => (
                  <CartItem
                    key={item.key}
                    item={item}
                    staggerIndex={idx}
                    isDrawerOpen={false}
                    onUpdateQuantity={updateQuantity}
                    onRemove={removeItem}
                    onNavigate={() => {}}
                  />
                ))}
              </ul>
            </div>

            {/* Claimed Free Games Section */}
            <div className="space-y-3 border-t border-border pt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-heading text-lg font-bold text-text">
                  <Icon icon={Gift} size="default" className="text-success-text" />
                  Unlocked Free Game Rewards ({rewardProgressLabel})
                </h2>
                {tierStatus.activeTier > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openFreeGameModal(null, 'all')}
                  >
                    <Icon icon={Gamepad2} size="dense" />
                    {canPickMore ? 'Select Free Game' : 'Manage Free Picks'}
                  </Button>
                )}
              </div>

              {selectedFreeGames.length > 0 ? (
                <ul className="space-y-3" aria-label="Claimed free gift games">
                  {selectedFreeGames.map((game) => (
                    <FreeGiftCartItem
                      key={game.id}
                      game={game}
                      onChange={(gameId) => openFreeGameModal(gameId)}
                      onRemove={removeFreeGame}
                    />
                  ))}
                </ul>
              ) : tierStatus.activeTier > 0 ? (
                <div className="dt-card flex flex-col items-start justify-between gap-3 border-success/40 bg-success/5 p-4 sm:flex-row sm:items-center">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-text">
                      {tierStatus.maxPicks === 1
                        ? `Tier ${tierStatus.activeTier} Unlocked! You have ${remainingPicks} unclaimed free game.`
                        : `Tier ${tierStatus.activeTier} Unlocked! Choose free games up to ${formatPrice(tierStatus.maxRewardValue)}.`}
                    </p>
                    <p className="text-xs text-text-muted">
                      Choose your digital game key at NPR 0 before checking out.
                    </p>
                  </div>
                  <Button size="sm" onClick={() => openFreeGameModal(null, 'all')}>
                    Select Free Game
                  </Button>
                </div>
              ) : (
                <div className="dt-card p-4 text-xs text-text-muted">
                  Spend <strong className="font-mono text-text">NPR 2,500+</strong> on gear to
                  unlock your first free digital game.
                </div>
              )}
            </div>
          </div>

          {/* Right: Summary Card */}
          <aside className="dt-card sticky top-24 space-y-5 p-6 lg:col-span-5">
            <h2 className="font-heading text-xl font-bold text-text">Cart Summary</h2>

            <div className="space-y-2.5 border-b border-border pb-4 text-sm">
              <div className="flex justify-between text-text-muted">
                <span>Gear Subtotal ({itemCount} items)</span>
                <span className="font-mono font-semibold text-text">
                  {formatPrice(paidSubtotal)}
                </span>
              </div>

              <div className="flex justify-between text-text-muted">
                <span>Free Games ({selectedFreeGames.length})</span>
                <span className="font-mono font-semibold text-success-text">
                  {selectedFreeGames.length > 0 ? 'NPR 0' : '—'}
                </span>
              </div>

              {freeGamesValue > 0 && (
                <div className="flex justify-between text-xs text-success-text">
                  <span>Bonus Game Value Saved</span>
                  <span className="font-mono font-semibold">-{formatPrice(freeGamesValue)}</span>
                </div>
              )}

              <div className="flex justify-between text-text-muted">
                <span>Delivery Fee</span>
                <span className="text-xs">Calculated at checkout</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-base font-bold text-text">
              <span>Estimated Gear Total</span>
              <span className="font-mono text-xl text-signal-text">
                {formatPrice(paidSubtotal)}
              </span>
            </div>

            <div className="space-y-2.5">
              <Button fullWidth size="lg" onClick={() => navigate(ROUTE_PATHS.CHECKOUT)}>
                Proceed to Checkout
                <Icon icon={ArrowRight} size="dense" />
              </Button>
              <WhatsAppCheckoutButton
                items={items}
                freeGames={selectedFreeGames}
                subtotal={paidSubtotal}
              />
              <Link to={ROUTE_PATHS.PRODUCTS} className="block">
                <Button variant="ghost" fullWidth size="sm">
                  Continue Shopping
                </Button>
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
