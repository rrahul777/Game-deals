/**
 * @file src/views/components/checkout/address-step.view.jsx
 * @description Step 3 of guest checkout with recipient details, all 77 Nepal districts, mock coupon toggle, Cash on Delivery, and Review Order / Instagram enquiry.
 * @layer View
 * @usedBy CheckoutPage.
 */

import { ChevronDown, CreditCard, Instagram, Tag } from 'lucide-react';
import { useState } from 'react';
import { STORE_INFO } from '../../../constants/app-config.constant.js';
import {
  DELIVERY_RULES,
  PAYMENT_SETUP_OPTIONS,
} from '../../../constants/delivery-rules.constant.js';
import { useMagnetic } from '../../../controllers/use-magnetic.controller.js';
import { AccordionPanel } from '../common/accordion-panel.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders shipping address, 77-district selector, coupon toggle, COD notice, and review submit button.
 * @param {object} props - Address step props.
 * @param {string} props.recipientName - Recipient name.
 * @param {string} props.street - Street / landmark.
 * @param {string} props.city - City / municipality.
 * @param {string} props.district - Selected district.
 * @param {string} props.notes - Delivery notes.
 * @param {string} [props.paymentMethod] - Selected payment method label/id.
 * @param {string[]} props.districts - List of all 77 Nepal districts.
 * @param {string} props.couponInput - Current coupon field value.
 * @param {object|null} props.appliedCoupon - Applied coupon summary.
 * @param {string} props.couponMessage - Coupon feedback text.
 * @param {Record<string, string>} props.errors - Validation error map.
 * @param {number} [props.errorShakeKey=0] - Increments on submit failure to shake validation messages once.
 * @param {boolean} props.isSubmitting - Loading state during mock order creation.
 * @param {(field: string, value: string) => void} props.onChangeField - Field change callback.
 * @param {() => void} props.onApplyCoupon - Applies coupon code.
 * @param {() => void} props.onRemoveCoupon - Clears applied coupon.
 * @param {() => void} props.onReviewOrder - Validates and submits/reviews order.
 * @returns {JSX.Element} Address details form card.
 */
export function AddressStep({
  recipientName,
  street,
  city,
  district,
  notes,
  paymentMethod = DELIVERY_RULES.PAYMENT_METHOD_COD,
  districts,
  couponInput,
  appliedCoupon,
  couponMessage,
  errors,
  errorShakeKey = 0,
  isSubmitting,
  onChangeField,
  onApplyCoupon,
  onRemoveCoupon,
  onReviewOrder,
}) {
  const [couponOpen, setCouponOpen] = useState(false);
  const { ref: reviewBtnRef, magneticHandlers: reviewMagneticHandlers } = useMagnetic({
    maxOffset: 8,
  });

  return (
    <div className="dt-card space-y-5 p-5">
      <h2 className="font-heading text-lg font-bold text-text">4. Address & Payment</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="checkout-name" className="block text-xs font-medium text-text-muted">
            Recipient full name *
          </label>
          <input
            id="checkout-name"
            type="text"
            value={recipientName}
            onChange={(e) => onChangeField('recipientName', e.target.value)}
            placeholder="e.g., Aarav Shrestha"
            className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-text-muted"
          />
          {errors.recipientName && (
            <p
              key={`name-err-${errorShakeKey}`}
              className="dt-error-shake text-xs text-danger-text"
            >
              {errors.recipientName}
            </p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="checkout-street" className="block text-xs font-medium text-text-muted">
            Street / Tole / Landmark *
          </label>
          <input
            id="checkout-street"
            type="text"
            value={street}
            onChange={(e) => onChangeField('street', e.target.value)}
            placeholder="e.g., Jhamsikhel Road, near Big Mart"
            className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-text-muted"
          />
          {errors.street && (
            <p
              key={`street-err-${errorShakeKey}`}
              className="dt-error-shake text-xs text-danger-text"
            >
              {errors.street}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="checkout-city" className="block text-xs font-medium text-text-muted">
            City / Municipality *
          </label>
          <input
            id="checkout-city"
            type="text"
            value={city}
            onChange={(e) => onChangeField('city', e.target.value)}
            placeholder="e.g., Lalitpur"
            className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-text-muted"
          />
          {errors.city && (
            <p
              key={`city-err-${errorShakeKey}`}
              className="dt-error-shake text-xs text-danger-text"
            >
              {errors.city}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="checkout-district" className="block text-xs font-medium text-text-muted">
            District (77 districts) *
          </label>
          <select
            id="checkout-district"
            value={district}
            onChange={(e) => onChangeField('district', e.target.value)}
            className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text"
          >
            {districts.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
          {errors.district && (
            <p
              key={`district-err-${errorShakeKey}`}
              className="dt-error-shake text-xs text-danger-text"
            >
              {errors.district}
            </p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="checkout-notes" className="block text-xs font-medium text-text-muted">
            Delivery notes (optional)
          </label>
          <textarea
            id="checkout-notes"
            rows={2}
            value={notes}
            onChange={(e) => onChangeField('notes', e.target.value)}
            placeholder="Preferred drop-off time, gate instructions, or switch note..."
            className="w-full rounded-control border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted"
          />
        </div>
      </div>

      {/* Collapsible Mock Coupon Code */}
      <div className="rounded-control border border-border bg-surface-2/40">
        <button
          type="button"
          onClick={() => setCouponOpen((prev) => !prev)}
          aria-expanded={couponOpen}
          aria-controls="checkout-coupon-panel"
          className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-text"
        >
          <span className="inline-flex items-center gap-2">
            <Icon icon={Tag} size="dense" className="text-accent-text" />
            Have a promo coupon? (Try HEX10 or GG500)
          </span>
          <Icon
            icon={ChevronDown}
            size="dense"
            className={`text-text-muted transition-transform duration-[var(--dur-medium)] ${
              couponOpen ? 'rotate-180' : ''
            }`}
            style={{ transitionTimingFunction: 'var(--ease-in-out)' }}
          />
        </button>

        <AccordionPanel id="checkout-coupon-panel" isOpen={couponOpen}>
          <div className="space-y-2 border-t border-border p-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => onChangeField('couponInput', e.target.value)}
                placeholder="Enter coupon code"
                aria-label="Coupon code"
                className="min-h-[42px] flex-1 rounded-control border border-border bg-surface px-3 font-mono text-sm uppercase text-text placeholder:text-text-muted"
              />
              {appliedCoupon ? (
                <Button variant="secondary" size="sm" onClick={onRemoveCoupon}>
                  Remove
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={onApplyCoupon}>
                  Apply
                </Button>
              )}
            </div>
            {couponMessage && (
              <p className={`text-xs ${appliedCoupon ? 'text-success-text' : 'text-warning-text'}`}>
                {couponMessage}
              </p>
            )}
          </div>
        </AccordionPanel>
      </div>

      {/* Payment Method (Setup-Ready Selector) */}
      <div className="space-y-3 rounded-control border border-primary/40 bg-primary/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-text">
            <Icon icon={CreditCard} size="dense" className="text-primary-text" />
            Payment Method
          </p>
          <span className="rounded-pill border border-success/40 bg-success/10 px-2.5 py-0.5 text-[11px] font-semibold text-success-text">
            Auto-Confirm Active
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {PAYMENT_SETUP_OPTIONS.map((option) => {
            const normalizedSelected = String(paymentMethod || '').toLowerCase();
            const isSelected =
              paymentMethod === option.label ||
              paymentMethod === option.id ||
              (option.id !== 'bank_transfer'
                ? normalizedSelected.includes(option.id)
                : normalizedSelected.includes('bank')) ||
              (option.id === 'cod' && paymentMethod === DELIVERY_RULES.PAYMENT_METHOD_COD);
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChangeField('paymentMethod', option.label)}
                className={`rounded-control border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary/15 shadow-sm'
                    : 'border-border bg-surface-2/60 hover:border-primary/45'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold text-text">{option.label}</span>
                  <span className="rounded-pill bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success-text">
                    {option.badge}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-text-muted">
                  {option.description}
                </p>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-text-muted">
          Choose your preferred payment method. When you click <strong>REVIEW ORDER</strong>, your
          payment is automatically marked as completed and the confirmed order is sent directly to
          the store owner&apos;s dashboard and email.
        </p>
      </div>

      {/* Submit + Instagram Enquiry */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          ref={reviewBtnRef}
          {...reviewMagneticHandlers}
          size="lg"
          isLoading={isSubmitting}
          onClick={onReviewOrder}
        >
          REVIEW ORDER
        </Button>

        <a
          href={STORE_INFO.INSTAGRAM_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-border bg-surface-2 px-4 text-xs font-semibold text-text hover:border-primary/50"
        >
          <Icon icon={Instagram} size="dense" className="text-signal-text" />
          Enquire on Instagram
        </a>
      </div>
    </div>
  );
}
