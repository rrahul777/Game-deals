/**
 * @file src/controllers/checkout.controller.js
 * @description Zustand store managing multi-step guest/returning checkout, Nepal district & phone validation, delivery fee rules, and order placement.
 * @layer Controller
 * @usedBy CheckoutPage, CheckoutEntryStepView, DeliveryLocationStepView, ContactStepView, AddressStepView, OrderSummaryView, and CheckoutConfirmationView.
 */

import { create } from 'zustand';
import { DELIVERY_RULES, DELIVERY_ZONES } from '../constants/delivery-rules.constant.js';
import { calculateOrderPricing, evaluateCoupon } from '../models/order.model.js';
import { createMockOrder } from '../services/order.service.js';
import { getDistrictsSync } from '../services/product.service.js';
import { validateNepalPhone } from '../utils/nepal-phone-validator.util.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL_FORM_STATE = {
  entryMode: 'guest',
  deliveryZone: DELIVERY_ZONES.INSIDE_VALLEY,
  email: '',
  phone: '',
  recipientName: '',
  street: '',
  city: '',
  district: 'Kathmandu',
  notes: '',
  couponInput: '',
  appliedCoupon: null,
  couponMessage: '',
  paymentMethod: DELIVERY_RULES.PAYMENT_METHOD_COD,
};

/**
 * Validates all checkout contact and address fields cleanly.
 * @param {typeof INITIAL_FORM_STATE} state - Current checkout form fields.
 * @returns {{ valid: boolean, errors: Record<string, string>, normalizedPhone: string }} Validation summary.
 */
export function validateCheckoutFields(state) {
  const errors = {};

  if (!EMAIL_REGEX.test(String(state.email ?? '').trim())) {
    errors.email = 'Enter a valid email address for order updates.';
  }

  const phoneCheck = validateNepalPhone(state.phone);
  if (!phoneCheck.valid) {
    errors.phone = phoneCheck.error;
  }

  if (String(state.recipientName ?? '').trim().length < 2) {
    errors.recipientName = 'Recipient full name is required.';
  }

  if (String(state.street ?? '').trim().length < 4) {
    errors.street = 'Street address or nearby landmark is required.';
  }

  if (String(state.city ?? '').trim().length < 2) {
    errors.city = 'City or municipality is required.';
  }

  if (!String(state.district ?? '').trim()) {
    errors.district = 'Please select a district.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedPhone: phoneCheck.normalized,
  };
}

export const useCheckoutController = create((set, get) => ({
  ...INITIAL_FORM_STATE,
  errors: {},
  isSubmitting: false,
  confirmedOrder: null,
  districts: getDistrictsSync(),

  /**
   * Switches between guest checkout and returning customer login prompt.
   * @param {'guest'|'returning'} mode - Entry mode.
   * @returns {void}
   */
  setEntryMode: (mode) => set({ entryMode: mode }),

  /**
   * Updates delivery zone ('inside-valley' | 'outside-valley') and aligns default district if helpful.
   * @param {'inside-valley'|'outside-valley'} zone - Delivery zone identifier.
   * @returns {void}
   */
  setDeliveryZone: (zone) => {
    const currentDistrict = get().district;
    const isCurrentValley = DELIVERY_RULES.INSIDE_VALLEY_DISTRICTS.includes(currentDistrict);
    let nextDistrict = currentDistrict;

    if (zone === DELIVERY_ZONES.INSIDE_VALLEY && !isCurrentValley) {
      nextDistrict = 'Kathmandu';
    } else if (zone === DELIVERY_ZONES.OUTSIDE_VALLEY && isCurrentValley) {
      nextDistrict = 'Kaski';
    }

    set({ deliveryZone: zone, district: nextDistrict });
  },

  /**
   * Updates any single text field in the checkout form and clears its validation error.
   * @param {string} field - Field key.
   * @param {string} value - Updated field value.
   * @returns {void}
   */
  setField: (field, value) =>
    set((state) => {
      const nextErrors = { ...state.errors };
      delete nextErrors[field];

      // Automatically sync delivery zone when user picks a valley vs non-valley district
      let nextZone = state.deliveryZone;
      if (field === 'district') {
        nextZone = DELIVERY_RULES.INSIDE_VALLEY_DISTRICTS.includes(value)
          ? DELIVERY_ZONES.INSIDE_VALLEY
          : DELIVERY_ZONES.OUTSIDE_VALLEY;
      }

      return {
        [field]: value,
        deliveryZone: nextZone,
        errors: nextErrors,
      };
    }),

  /**
   * Pre-fills contact info when a user logs in as a returning customer.
   * @param {{ email?: string, name?: string }} user - Logged-in user profile.
   * @returns {void}
   */
  prefillFromUser: (user) =>
    set((state) => ({
      entryMode: 'guest',
      email: state.email || user?.email || '',
      recipientName: state.recipientName || user?.name || '',
    })),

  /**
   * Evaluates and applies a mock promo coupon against current subtotal.
   * @param {number} subtotal - Cart subtotal in NPR.
   * @returns {boolean} True when coupon is valid.
   */
  applyCoupon: (subtotal) => {
    const result = evaluateCoupon(get().couponInput, subtotal);
    if (!result.valid) {
      set({
        appliedCoupon: null,
        couponMessage: result.label || 'Coupon not recognized. Try HEX10 or GG500.',
      });
      return false;
    }
    set({
      appliedCoupon: result,
      couponMessage: `Applied ${result.code}: ${result.label}`,
    });
    return true;
  },

  /**
   * Removes any currently applied coupon code.
   * @returns {void}
   */
  removeCoupon: () => set({ appliedCoupon: null, couponInput: '', couponMessage: '' }),

  /**
   * Computes live OrderPricing for the active cart subtotal, coupon, and delivery zone.
   * @param {number} subtotal - Cart subtotal in NPR.
   * @returns {import('../models/order.model.js').OrderPricing} Pricing breakdown.
   */
  getPricing: (subtotal) => {
    const coupon = get().appliedCoupon;
    const discount = coupon ? evaluateCoupon(coupon.code, subtotal).discount : 0;
    return calculateOrderPricing({
      subtotal,
      discount,
      deliveryZone: get().deliveryZone,
    });
  },

  /**
   * Validates checkout form and submits a mock order to OrderService.
   * @param {Array<import('../models/cart.model.js').CartItem>} cartItems - Snapshot of items in cart.
   * @param {number} subtotal - Paid cart subtotal in NPR.
   * @param {Array<import('../models/free-game.model.js').FreeGame>} [freeGames=[]] - Snapshot of claimed free gift games.
   * @returns {Promise<import('../models/order.model.js').Order|null>} Created order or null if invalid.
   */
  submitOrder: async (cartItems, subtotal, freeGames = []) => {
    const state = get();
    const validation = validateCheckoutFields(state);

    if (!validation.valid) {
      set({ errors: validation.errors });
      return null;
    }

    if (!cartItems.length) {
      return null;
    }

    const pricing = state.getPricing(subtotal);
    set({ isSubmitting: true, errors: {} });

    try {
      const order = await createMockOrder({
        deliveryZone: state.deliveryZone,
        email: state.email.trim(),
        phone: validation.normalizedPhone,
        address: {
          recipientName: state.recipientName.trim(),
          street: state.street.trim(),
          city: state.city.trim(),
          district: state.district,
          notes: state.notes.trim(),
        },
        paymentMethod: state.paymentMethod,
        couponCode: state.appliedCoupon?.code || null,
        items: cartItems,
        freeGames: Array.isArray(freeGames) ? freeGames : [],
        pricing,
      });

      set({ isSubmitting: false, confirmedOrder: order });
      return order;
    } catch {
      set({ isSubmitting: false });
      return null;
    }
  },

  /**
   * Resets checkout confirmation and form state for a new order.
   * @returns {void}
   */
  resetCheckout: () =>
    set({
      ...INITIAL_FORM_STATE,
      errors: {},
      isSubmitting: false,
      confirmedOrder: null,
    }),
}));
