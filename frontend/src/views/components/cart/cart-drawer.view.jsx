/**
 * @file src/views/components/cart/cart-drawer.view.jsx
 * @description Always-mounted slide-out shopping cart drawer with focus trap, inert closed state, milestone progress bar, free game gifts, staggered items, and magnetic Checkout CTA.
 * @layer View
 * @usedBy MainLayout.
 */

import { ArrowRight, Gift, ShoppingCart, X } from 'lucide-react';
import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useCartController, useFreeGamesPromotion } from '../../../controllers/cart.controller.js';
import { useDialogA11y } from '../../../controllers/use-dialog-a11y.controller.js';
import { useMagnetic } from '../../../controllers/use-magnetic.controller.js';
import { calculateCartTotals } from '../../../models/cart.model.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { FreeGamesMilestoneBar } from '../promo/free-games-milestone-bar.view.jsx';
import { CartItem } from './cart-item.view.jsx';
import { FreeGiftCartItem } from './free-gift-cart-item.view.jsx';
import { WhatsAppCheckoutButton } from './whatsapp-checkout-button.view.jsx';

/**
 * Renders the always-mounted right-side slide-out shopping cart drawer.
 * @returns {JSX.Element} Cart drawer overlay.
 */
export function CartDrawer() {
  const navigate = useNavigate();
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const { ref: checkoutBtnRef, magneticHandlers: checkoutMagneticHandlers } = useMagnetic({
    maxOffset: 8,
  });

  const isDrawerOpen = useCartController((s) => s.isDrawerOpen);
  const isFreeGameModalOpen = useCartController((s) => s.isFreeGameModalOpen);
  const isLineupIntroOpen = useCartController((s) => s.isLineupIntroOpen);
  const closeDrawer = useCartController((s) => s.closeDrawer);
  const items = useCartController((s) => s.items);
  const updateQuantity = useCartController((s) => s.updateQuantity);
  const removeItem = useCartController((s) => s.removeItem);
  const openFreeGameModal = useCartController((s) => s.openFreeGameModal);
  const removeFreeGame = useCartController((s) => s.removeFreeGame);

  const { selectedFreeGames, freeGamesValue, freeGameNotice } = useFreeGamesPromotion();
  const { itemCount, paidSubtotal } = calculateCartTotals(items);

  useDialogA11y({
    isOpen: isDrawerOpen,
    overlayRef,
    panelRef,
    onClose: closeDrawer,
    isPaused: isFreeGameModalOpen || isLineupIntroOpen,
  });

  const handleGoToCheckout = () => {
    closeDrawer();
    navigate(ROUTE_PATHS.CHECKOUT);
  };

  const handleBrowseGear = () => {
    closeDrawer();
    navigate(ROUTE_PATHS.PRODUCTS);
  };

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-50 flex justify-end bg-black/75 ${
        isDrawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      style={{
        visibility: isDrawerOpen ? 'visible' : 'hidden',
        transition: isDrawerOpen
          ? 'opacity var(--dur-medium) var(--ease-out), visibility 0s linear 0s'
          : 'opacity 250ms var(--ease-in), visibility 0s linear 250ms',
      }}
      role="dialog"
      aria-modal={isDrawerOpen ? 'true' : undefined}
      aria-hidden={!isDrawerOpen}
      aria-label="Your Shopping Cart"
      onClick={closeDrawer}
    >
      <aside
        ref={panelRef}
        tabIndex={-1}
        className={`flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl ${
          isDrawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{
          transition: isDrawerOpen
            ? 'transform var(--dur-medium) var(--ease-out)'
            : 'transform 250ms var(--ease-in)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Icon icon={ShoppingCart} size="default" className="text-primary" />
            <h2 className="font-heading text-lg font-bold text-text">
              Your Shopping Cart ({itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close cart drawer"
            className="flex h-10 w-10 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
          >
            <Icon icon={X} size="default" />
          </button>
        </div>

        <div className="dt-thin-scroll flex-1 space-y-4 overflow-y-auto p-5">
          {(items.length > 0 || selectedFreeGames.length > 0 || Boolean(freeGameNotice)) && (
            <FreeGamesMilestoneBar compact />
          )}

          {items.length === 0 ? (
            <div className="space-y-4">
              {selectedFreeGames.length > 0 && (
                <div className="space-y-2 rounded-card border border-success/35 bg-success/5 p-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-success-text">
                      <Icon icon={Gift} size="dense" />
                      Claimed Free Game ({selectedFreeGames.length})
                    </span>
                    <span className="font-mono text-xs font-semibold text-success-text">NPR 0</span>
                  </div>
                  <ul className="space-y-2" aria-label="Claimed free games">
                    {selectedFreeGames.map((game) => (
                      <FreeGiftCartItem
                        key={game.id}
                        game={game}
                        onChange={(gameId) => openFreeGameModal(gameId)}
                        onRemove={removeFreeGame}
                      />
                    ))}
                  </ul>
                  <p className="text-[11px] text-text-muted">
                    Add any gaming gear below to check out with your free game.
                  </p>
                </div>
              )}

              <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-2 text-text-muted">
                  <Icon icon={ShoppingCart} size="tab" />
                </div>
                <div className="space-y-1">
                  <p className="font-heading text-lg font-semibold text-text">Your cart is empty</p>
                  <p className="text-sm text-text-muted">
                    Explore keyboards, mice, monitors, and desk essentials — spend NPR 2,500+ to
                    unlock free digital games!
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={handleBrowseGear}>Browse All Gear</Button>
                  <Button variant="secondary" onClick={() => openFreeGameModal(null, 'all')}>
                    <Icon icon={Gift} size="dense" className="text-signal-text" />
                    Free Game Vault
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <ul className="space-y-3" aria-label="Cart items">
                {items.map((item, idx) => (
                  <CartItem
                    key={item.key}
                    item={item}
                    staggerIndex={idx}
                    isDrawerOpen={isDrawerOpen}
                    onUpdateQuantity={updateQuantity}
                    onRemove={removeItem}
                    onNavigate={closeDrawer}
                  />
                ))}
              </ul>

              {selectedFreeGames.length > 0 && (
                <div className="space-y-2 border-t border-border pt-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-success-text">
                      <Icon icon={Gift} size="dense" />
                      Unlocked Free Games ({selectedFreeGames.length})
                    </span>
                    <span className="font-mono text-xs font-semibold text-success-text">NPR 0</span>
                  </div>
                  <ul className="space-y-2.5" aria-label="Claimed free games">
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
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-border bg-surface-2/40 p-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm text-text-muted">Gear Subtotal</span>
                <span className="font-mono text-lg font-bold text-text">
                  {formatPrice(paidSubtotal)}
                </span>
              </div>
              {selectedFreeGames.length > 0 && (
                <div className="flex items-center justify-between text-xs text-success-text">
                  <span>
                    Free Games ({selectedFreeGames.length}) · Worth {formatPrice(freeGamesValue)}
                  </span>
                  <span className="font-mono font-bold">NPR 0</span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
              <span>Delivery calculated at checkout.</span>
              <Link
                to={ROUTE_PATHS.CART}
                onClick={closeDrawer}
                className="inline-flex items-center gap-1 font-semibold text-primary-text hover:underline"
              >
                View Full Cart
                <Icon icon={ArrowRight} size="dense" />
              </Link>
            </div>
            <div className="space-y-2 pt-1">
              <Button
                ref={checkoutBtnRef}
                {...checkoutMagneticHandlers}
                fullWidth
                onClick={handleGoToCheckout}
              >
                CHECKOUT
              </Button>
              <WhatsAppCheckoutButton
                items={items}
                freeGames={selectedFreeGames}
                subtotal={paidSubtotal}
              />
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
