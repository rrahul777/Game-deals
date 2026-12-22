/**
 * @file src/views/pages/checkout.page.jsx
 * @description Complete Nepal Checkout flow (/checkout) with scaleX step progress, directional step focus/slide, validation shake, and confirmation.
 * @layer View
 * @usedBy AppRoutes.
 */

import { ChevronLeft, ChevronRight, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../constants/route-paths.constant.js';
import { useCartController, useFreeGamesPromotion } from '../../controllers/cart.controller.js';
import { useCheckoutController } from '../../controllers/checkout.controller.js';
import { useToastController } from '../../controllers/toast.controller.js';
import { calculateCartTotals } from '../../models/cart.model.js';
import { AddressStep } from '../components/checkout/address-step.view.jsx';
import { CheckoutConfirmation } from '../components/checkout/checkout-confirmation.view.jsx';
import { CheckoutEntryStep } from '../components/checkout/checkout-entry-step.view.jsx';
import { ContactStep } from '../components/checkout/contact-step.view.jsx';
import { DeliveryLocationStep } from '../components/checkout/delivery-location-step.view.jsx';
import { OrderSummary } from '../components/checkout/order-summary.view.jsx';
import { Button } from '../components/common/button.view.jsx';
import { GameDealsLogo } from '../components/common/gamedeals-logo.view.jsx';
import { Icon } from '../components/common/icon.view.jsx';
import { FreeGamesMilestoneBar } from '../components/promo/free-games-milestone-bar.view.jsx';

const CHECKOUT_STEPS = [
  { id: 1, label: 'Customer', targetId: 'step-customer' },
  { id: 2, label: 'Delivery', targetId: 'step-delivery' },
  { id: 3, label: 'Contact', targetId: 'step-contact' },
  { id: 4, label: 'Address', targetId: 'step-address' },
];

/**
 * Renders the 4-part Nepal checkout page with scaleX progress bar and post-order confirmation.
 * @returns {JSX.Element} Checkout page view.
 */
export function CheckoutPage() {
  const [activeStep, setActiveStep] = useState(1);
  const [slideDir, setSlideDir] = useState('next');
  const [errorShakeKey, setErrorShakeKey] = useState(0);

  const items = useCartController((s) => s.items);
  const clearCart = useCartController((s) => s.clearCart);
  const openFreeGameModal = useCartController((s) => s.openFreeGameModal);
  const removeFreeGame = useCartController((s) => s.removeFreeGame);
  const showToast = useToastController((s) => s.showToast);
  const { selectedFreeGames, remainingPicks, remainingBudget, freeGamesValue } =
    useFreeGamesPromotion();

  const entryMode = useCheckoutController((s) => s.entryMode);
  const deliveryZone = useCheckoutController((s) => s.deliveryZone);
  const email = useCheckoutController((s) => s.email);
  const phone = useCheckoutController((s) => s.phone);
  const recipientName = useCheckoutController((s) => s.recipientName);
  const street = useCheckoutController((s) => s.street);
  const city = useCheckoutController((s) => s.city);
  const district = useCheckoutController((s) => s.district);
  const notes = useCheckoutController((s) => s.notes);
  const paymentMethod = useCheckoutController((s) => s.paymentMethod);
  const districts = useCheckoutController((s) => s.districts);
  const couponInput = useCheckoutController((s) => s.couponInput);
  const appliedCoupon = useCheckoutController((s) => s.appliedCoupon);
  const couponMessage = useCheckoutController((s) => s.couponMessage);
  const errors = useCheckoutController((s) => s.errors);
  const isSubmitting = useCheckoutController((s) => s.isSubmitting);
  const confirmedOrder = useCheckoutController((s) => s.confirmedOrder);

  const setEntryMode = useCheckoutController((s) => s.setEntryMode);
  const setDeliveryZone = useCheckoutController((s) => s.setDeliveryZone);
  const setField = useCheckoutController((s) => s.setField);
  const prefillFromUser = useCheckoutController((s) => s.prefillFromUser);
  const applyCoupon = useCheckoutController((s) => s.applyCoupon);
  const removeCoupon = useCheckoutController((s) => s.removeCoupon);
  const getPricing = useCheckoutController((s) => s.getPricing);
  const submitOrder = useCheckoutController((s) => s.submitOrder);
  const resetCheckout = useCheckoutController((s) => s.resetCheckout);

  const { paidSubtotal: subtotal } = calculateCartTotals(items);
  const pricing = getPricing(subtotal);

  const goToStep = (nextStep) => {
    const clamped = Math.max(1, Math.min(4, nextStep));
    setSlideDir(clamped >= activeStep ? 'next' : 'prev');
    setActiveStep(clamped);
  };

  if (confirmedOrder) {
    return (
      <div className="dt-container dt-slide-next py-10 md:py-14">
        <CheckoutConfirmation
          order={confirmedOrder}
          onStartNewOrder={() => {
            setActiveStep(1);
            resetCheckout();
          }}
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="dt-container py-16 text-center">
        <div className="mx-auto max-w-md space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-surface-2 text-primary">
            <Icon icon={ShoppingCart} size="tab" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-text">Your cart is empty</h1>
          <p className="text-sm text-text-muted">
            Add peripherals to your cart before proceeding to checkout.
          </p>
          <Link to={ROUTE_PATHS.PRODUCTS} className="inline-block">
            <Button>Browse All Gear</Button>
          </Link>
        </div>
      </div>
    );
  }

  const handleReviewAndPlaceOrder = async () => {
    const order = await submitOrder(items, subtotal, selectedFreeGames);
    if (!order) {
      setErrorShakeKey((prev) => prev + 1);
      showToast({
        message: 'Please fix the highlighted delivery and contact fields.',
        type: 'error',
      });
      return;
    }
    clearCart();
    showToast({
      message: `Order ${order.orderNumber} confirmed!`,
      type: 'success',
    });
  };

  const stepProgress = activeStep / CHECKOUT_STEPS.length;

  return (
    <div className="dt-container py-8 md:py-12">
      <div className="mb-8 space-y-4 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-heading text-3xl font-bold text-text md:text-4xl">Checkout</h1>
            <p className="text-sm text-text-muted">
              Confirm your Nepal delivery location, contact details, and review your order.
            </p>
          </div>
          <GameDealsLogo variant="full" size="sm" />
        </div>

        {/* Step Progress Track & Controls */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {CHECKOUT_STEPS.map((step) => {
                const isCurrent = activeStep === step.id;
                const isReached = step.id <= activeStep;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => goToStep(step.id)}
                    className={`rounded-pill border px-3 py-1 text-xs font-semibold transition-colors ${
                      isCurrent
                        ? 'border-primary bg-primary text-white shadow-violet-glow'
                        : isReached
                          ? 'border-primary/40 bg-primary/10 text-primary-text'
                          : 'border-border bg-surface text-text-muted hover:text-text'
                    }`}
                  >
                    {step.id}. {step.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => goToStep(activeStep - 1)}
                disabled={activeStep <= 1}
                aria-label="Previous checkout step"
                className="flex h-8 w-8 items-center justify-center rounded-control border border-border bg-surface text-text hover:border-primary/60 disabled:opacity-40"
              >
                <Icon icon={ChevronLeft} size="dense" />
              </button>
              <button
                type="button"
                onClick={() => goToStep(activeStep + 1)}
                disabled={activeStep >= CHECKOUT_STEPS.length}
                aria-label="Next checkout step"
                className="flex h-8 w-8 items-center justify-center rounded-control border border-border bg-surface text-text hover:border-primary/60 disabled:opacity-40"
              >
                <Icon icon={ChevronRight} size="dense" />
              </button>
            </div>
          </div>

          <div className="h-1 w-full overflow-hidden rounded-pill bg-surface-2">
            <div
              className="h-full w-full origin-left dt-brand-gradient transition-transform duration-300 ease-[var(--ease-out)]"
              style={{ transform: `scaleX(${stepProgress.toFixed(2)})` }}
            />
          </div>
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div
          key={`checkout-step-${activeStep}`}
          className={`min-w-0 space-y-6 lg:col-span-7 ${
            slideDir === 'prev' ? 'dt-slide-prev' : 'dt-slide-next'
          }`}
        >
          <div
            onFocus={() => setActiveStep(1)}
            className={activeStep === 1 ? 'rounded-card ring-1 ring-primary/40' : ''}
          >
            <CheckoutEntryStep
              entryMode={entryMode}
              onSelectMode={(mode) => {
                setEntryMode(mode);
                goToStep(1);
              }}
              onLoginSuccess={(user) => {
                prefillFromUser(user);
                goToStep(2);
              }}
            />
          </div>

          <div
            onFocus={() => setActiveStep(2)}
            className={activeStep === 2 ? 'rounded-card ring-1 ring-primary/40' : ''}
          >
            <DeliveryLocationStep
              deliveryZone={deliveryZone}
              onSelectZone={(zone) => {
                setDeliveryZone(zone);
                goToStep(2);
              }}
            />
          </div>

          <div
            onFocus={() => setActiveStep(3)}
            className={activeStep === 3 ? 'rounded-card ring-1 ring-primary/40' : ''}
          >
            <ContactStep
              email={email}
              phone={phone}
              errors={errors}
              errorShakeKey={errorShakeKey}
              onChangeField={setField}
            />
          </div>

          <div
            onFocus={() => setActiveStep(4)}
            className={activeStep === 4 ? 'rounded-card ring-1 ring-primary/40' : ''}
          >
            <AddressStep
              recipientName={recipientName}
              street={street}
              city={city}
              district={district}
              notes={notes}
              paymentMethod={paymentMethod}
              districts={districts}
              couponInput={couponInput}
              appliedCoupon={appliedCoupon}
              couponMessage={couponMessage}
              errors={errors}
              errorShakeKey={errorShakeKey}
              isSubmitting={isSubmitting}
              onChangeField={setField}
              onApplyCoupon={() => applyCoupon(subtotal)}
              onRemoveCoupon={removeCoupon}
              onReviewOrder={handleReviewAndPlaceOrder}
            />
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <FreeGamesMilestoneBar compact />
          <OrderSummary
            items={items}
            freeGames={selectedFreeGames}
            remainingFreePicks={remainingPicks}
            remainingFreeBudget={remainingBudget}
            freeGamesValue={freeGamesValue}
            pricing={pricing}
            deliveryZone={deliveryZone}
            recipientName={recipientName}
            district={district}
            phone={phone}
            onSelectFreeGames={() => openFreeGameModal(null, 'all')}
            onChangeFreeGame={(gameId) => openFreeGameModal(gameId)}
            onRemoveFreeGame={removeFreeGame}
          />
        </div>
      </div>
    </div>
  );
}
