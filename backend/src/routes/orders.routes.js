/**
 * @file backend/src/routes/orders.routes.js
 * @description Order creation and customer order-history endpoints persisted in MongoDB Atlas.
 */

import { Router } from 'express';
import { env, getLiveSmtpConfig } from '../config/env.js';
import {
  attachOptionalUser,
  requireAuth,
  requireDatabase,
} from '../middleware/auth.middleware.js';
import { OrderModel } from '../models/order.model.js';
import { ProductModel } from '../models/product.model.js';
import { buildInitialOrderGameKeys } from '../utils/game-keys.util.js';
import {
  getSmtpStatusSummary,
  sendCustomerOrderCopyEmail,
  sendOrderNotificationEmail,
} from '../utils/mailer.util.js';
import { invalidateAdminBootstrapCache } from './admin.routes.js';

const ORDER_NUMBER_YEAR = () => new Date().getFullYear();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SERVER_COUPONS = Object.freeze({
  HEX10: { discountPercent: 10 },
  GG500: { discountFlatNpr: 500 },
});

/**
 * Recomputes authoritative server-side discount and NPR totals to prevent client-side price tampering.
 * @param {{ subtotal: number, couponCode?: string|null, deliveryZone: string }} params - Calculation inputs.
 * @returns {{ subtotal: number, discount: number, deliveryFee: number|null, total: number, advanceRequired: number, validCoupon: string|null }} Verified NPR breakdown.
 */
export function calculateServerOrderPricing({ subtotal, couponCode, deliveryZone }) {
  const safeSubtotal = Math.max(0, Math.round(Number(subtotal) || 0));
  const code = String(couponCode || '')
    .trim()
    .toUpperCase();
  const coupon = SERVER_COUPONS[code] || null;

  let discount = 0;
  if (coupon?.discountPercent) {
    discount = Math.round((safeSubtotal * coupon.discountPercent) / 100);
  } else if (coupon?.discountFlatNpr) {
    discount = Math.min(safeSubtotal, coupon.discountFlatNpr);
  }

  const netMerchandise = Math.max(0, safeSubtotal - discount);
  const isInsideValley = deliveryZone !== 'outside-valley';
  const deliveryFee = isInsideValley ? 100 : null;
  const advanceRequired = isInsideValley ? 0 : Math.round((netMerchandise * 10) / 100);

  return {
    subtotal: safeSubtotal,
    discount,
    deliveryFee,
    total: netMerchandise + (deliveryFee ?? 0),
    advanceRequired,
    validCoupon: coupon ? code : null,
  };
}

/**
 * Normalizes a payment method label/code into a canonical payment method code and initial status.
 * @param {string} rawMethod - Selected payment method label or code.
 * @param {string} deliveryZone - Delivery zone ('inside-valley' | 'outside-valley').
 * @param {number} advanceRequired - Required 10% advance amount in NPR.
 * @param {{ autoComplete?: boolean }} [options] - When true, marks checkout orders as automatically paid.
 * @returns {{ method: string, label: string, status: string, gateway: string, advanceAmount: number, note: string }} Payment setup snapshot.
 */
export function buildInitialPaymentSetup(
  rawMethod,
  deliveryZone,
  advanceRequired = 0,
  { autoComplete = false } = {}
) {
  const normalized = String(rawMethod || 'cod')
    .trim()
    .toLowerCase();

  const METHOD_TABLE = [
    {
      match: 'esewa',
      method: 'esewa',
      cleanLabel: 'eSewa Digital Wallet',
      setupLabel: 'eSewa Wallet (Setup Mode)',
      gateway: 'esewa',
    },
    {
      match: 'khalti',
      method: 'khalti',
      cleanLabel: 'Khalti Digital Wallet',
      setupLabel: 'Khalti Wallet (Setup Mode)',
      gateway: 'khalti',
    },
    {
      match: 'fonepay',
      method: 'fonepay',
      cleanLabel: 'Fonepay QR',
      setupLabel: 'Fonepay QR (Setup Mode)',
      gateway: 'fonepay',
    },
    {
      match: 'bank',
      method: 'bank_transfer',
      cleanLabel: 'Bank Transfer / ConnectIPS',
      setupLabel: 'Bank Transfer (Setup Mode)',
      gateway: 'bank_transfer',
    },
  ];

  const matched = METHOD_TABLE.find((entry) => normalized.includes(entry.match));
  const method = matched ? matched.method : 'cod';
  const gateway = matched ? matched.gateway : 'none';
  const label = matched
    ? autoComplete
      ? matched.cleanLabel
      : matched.setupLabel
    : 'Cash on Delivery';

  const isOutside = deliveryZone === 'outside-valley';
  const status = autoComplete
    ? 'paid'
    : method === 'cod'
      ? isOutside
        ? 'advance_pending'
        : 'cod_due'
      : 'setup_pending';

  return {
    method,
    label,
    status,
    gateway,
    advanceAmount: Math.max(0, Number(advanceRequired) || 0),
    note: autoComplete
      ? `Payment marked as Done automatically when the customer clicked Review Order (${label}).`
      : method === 'cod'
        ? 'Cash on Delivery selected. Payment gateway ready for future online settlement.'
        : `${label} initialized in setup mode — awaiting merchant gateway verification keys.`,
  };
}

export const ordersRouter = Router();

ordersRouter.use(requireDatabase);

ordersRouter.post('/', attachOptionalUser, async (req, res, next) => {
  try {
    const body = req.body || {};
    const email = String(body.email || '')
      .trim()
      .toLowerCase();
    const phone = String(body.phone || '').trim();
    const address = body.address || {};
    const items = Array.isArray(body.items) ? body.items : [];
    const freeGames = Array.isArray(body.freeGames) ? body.freeGames : [];
    const deliveryZone =
      body.deliveryZone === 'outside-valley' ? 'outside-valley' : 'inside-valley';
    const gameKeys = buildInitialOrderGameKeys(freeGames);

    if (
      !EMAIL_PATTERN.test(email) ||
      phone.length < 7 ||
      !address.recipientName ||
      !address.street ||
      !address.district
    ) {
      res.status(400).json({ error: 'Complete customer contact and shipping details are required.' });
      return;
    }

    if (items.length === 0) {
      res.status(400).json({ error: 'Order must contain at least one item.' });
      return;
    }

    // Validate stock & calculate authoritative NPR prices from MongoDB products
    let serverSubtotal = 0;
    const sanitizedItems = [];
    const trackedDocsToSave = [];

    for (const item of items) {
      const qty = Math.max(1, Math.min(99, Math.round(Number(item?.quantity) || 1)));
      if (!item?.productId) {
        const unit = Math.max(0, Number(item?.price) || 0);
        serverSubtotal += unit * qty;
        sanitizedItems.push({ ...item, quantity: qty, price: unit });
        continue;
      }

      const productDoc = await ProductModel.findOne({ id: item.productId });
      if (!productDoc) {
        const unit = Math.max(0, Number(item.price) || 0);
        serverSubtotal += unit * qty;
        sanitizedItems.push({ ...item, quantity: qty, price: unit });
        continue;
      }

      const hasVariants = Array.isArray(productDoc.variants) && productDoc.variants.length > 0;
      const variant = hasVariants && item.variantId
        ? productDoc.variants.find((v) => v.id === item.variantId)
        : null;
      const availableStock = variant ? Number(variant.stock || 0) : Number(productDoc.stock || 0);

      if (!productDoc.inStock || availableStock < qty) {
        res.status(409).json({
          error: `"${productDoc.name}" does not have enough stock available right now.`,
        });
        return;
      }

      const unitPrice = Math.max(
        0,
        Number(productDoc.price || 0) + (variant ? Number(variant.priceDelta) || 0 : 0)
      );
      serverSubtotal += unitPrice * qty;
      sanitizedItems.push({ ...item, quantity: qty, price: unitPrice });

      if (variant) {
        variant.stock = Math.max(0, Number(variant.stock || 0) - qty);
        productDoc.stock = productDoc.variants.reduce(
          (sum, v) => sum + Math.max(0, Number(v.stock) || 0),
          0
        );
      } else {
        productDoc.stock = Math.max(0, Number(productDoc.stock || 0) - qty);
      }
      productDoc.inStock = Number(productDoc.stock) > 0;
      trackedDocsToSave.push(productDoc);
    }

    await Promise.all(trackedDocsToSave.map((doc) => doc.save()));

    const verifiedPricing = calculateServerOrderPricing({
      subtotal: serverSubtotal,
      couponCode: body.couponCode,
      deliveryZone,
    });
    const autoCompleteCheckoutPayment = env.payment.mode !== 'live_gateway';
    const paymentSetup = buildInitialPaymentSetup(
      body.paymentMethod,
      deliveryZone,
      verifiedPricing.advanceRequired,
      { autoComplete: autoCompleteCheckoutPayment }
    );

    const orderNumber = `GD-${ORDER_NUMBER_YEAR()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const defaultStatus =
      paymentSetup.status === 'paid'
        ? 'Confirmed (Payment Done)'
        : deliveryZone === 'outside-valley'
          ? 'Pending 10% Advance Verification'
          : 'Confirmed (Preparing Dispatch)';

    const created = await OrderModel.create({
      orderNumber,
      userId: req.user?.id || null,
      createdAt: new Date().toISOString(),
      status: defaultStatus,
      deliveryZone,
      email,
      phone,
      address: {
        recipientName: String(address.recipientName).trim(),
        street: String(address.street).trim(),
        city: String(address.city || address.district).trim(),
        district: String(address.district).trim(),
        notes: String(address.notes || '').trim(),
      },
      paymentMethod: paymentSetup.label,
      payment: {
        method: paymentSetup.method,
        status: paymentSetup.status,
        gateway: paymentSetup.gateway,
        transactionRef: paymentSetup.status === 'paid' ? `PAID-${orderNumber}` : null,
        advanceAmount: paymentSetup.advanceAmount,
        note: paymentSetup.note,
      },
      couponCode: verifiedPricing.validCoupon,
      items: sanitizedItems,
      freeGames,
      gameKeys,
      pricing: {
        subtotal: verifiedPricing.subtotal,
        discount: verifiedPricing.discount,
        deliveryFee: verifiedPricing.deliveryFee,
        total: verifiedPricing.total,
        advanceRequired: verifiedPricing.advanceRequired,
      },
      emailNotification: {
        status: 'pending',
        recipient: getSmtpStatusSummary().ownerEmails.join(', '),
        messageId: null,
        sentAt: null,
        error: '',
      },
    });

    const liveSmtp = getLiveSmtpConfig();
    const emailResult = await sendOrderNotificationEmail(created.toJSON());
    if (liveSmtp.sendCustomerCopy) {
      await sendCustomerOrderCopyEmail(created.toJSON()).catch(() => {});
    }
    created.emailNotification = {
      status: emailResult.status,
      recipient: emailResult.recipient,
      messageId: emailResult.messageId,
      sentAt: emailResult.sentAt,
      error: emailResult.error || '',
    };
    await created.save().catch(() => {});
    invalidateAdminBootstrapCache();

    res.status(201).json({ order: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

/**
 * Verifies a store-issued game unlock key before allowing a customer to play on `/play`.
 * Keys remain locked until the store owner sends/activates them in `/admin`.
 */
ordersRouter.post('/game-keys/verify', async (req, res, next) => {
  try {
    const normalizedKey = String(req.body?.key || '')
      .trim()
      .toUpperCase();

    if (!normalizedKey || normalizedKey.length < 6) {
      res.status(400).json({
        error: 'Please enter a valid game key code.',
        code: 'KEY_INVALID',
      });
      return;
    }

    const order = await OrderModel.findOne({ 'gameKeys.keyCode': normalizedKey });
    if (!order) {
      res.status(404).json({
        error: 'Game key not found. Please check the key sent by the store owner.',
        code: 'KEY_NOT_FOUND',
      });
      return;
    }

    const keyEntry = (order.gameKeys || []).find(
      (k) => String(k?.keyCode || '').toUpperCase() === normalizedKey
    );
    if (!keyEntry) {
      res.status(404).json({
        error: 'Game key not found. Please check the key sent by the store owner.',
        code: 'KEY_NOT_FOUND',
      });
      return;
    }

    if (keyEntry.status === 'pending') {
      res.status(403).json({
        error:
          'This key belongs to your order, but the store owner has not sent or activated it yet.',
        code: 'KEY_PENDING_OWNER_SEND',
        orderNumber: order.orderNumber,
        gameTitle: keyEntry.title,
      });
      return;
    }

    const now = new Date().toISOString();
    keyEntry.status = 'redeemed';
    keyEntry.redeemedAt = keyEntry.redeemedAt || now;
    keyEntry.playCount = Math.max(0, Number(keyEntry.playCount) || 0) + 1;
    await order.save();
    invalidateAdminBootstrapCache();

    res.json({
      ok: true,
      game: {
        gameId: keyEntry.gameId,
        title: keyEntry.title,
        platform: keyEntry.platform,
        genre: keyEntry.genre,
        coverImage: keyEntry.coverImage,
        accentColor: keyEntry.accentColor,
        regularPrice: keyEntry.regularPrice,
        keyCode: keyEntry.keyCode,
        orderNumber: order.orderNumber,
        status: keyEntry.status,
        sentAt: keyEntry.sentAt,
        redeemedAt: keyEntry.redeemedAt,
        playCount: keyEntry.playCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/my', requireAuth, async (req, res, next) => {
  try {
    const orders = await OrderModel.find({
      $or: [{ userId: req.user.id }, { email: req.user.email }],
    }).sort({ createdAt: -1 });
    res.json({ orders: orders.map((doc) => doc.toJSON()) });
  } catch (err) {
    next(err);
  }
});
