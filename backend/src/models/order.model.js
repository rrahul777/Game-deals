/**
 * @file backend/src/models/order.model.js
 * @description Mongoose Order model persisting full customer contact/shipping details, items, free games, order lifecycle status, and payment setup metadata.
 */

import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: null, index: true },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
    status: {
      type: String,
      default: 'Confirmed (Preparing Dispatch)',
      index: true,
    },
    deliveryZone: {
      type: String,
      enum: ['inside-valley', 'outside-valley'],
      default: 'inside-valley',
    },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true, index: true },
    address: {
      recipientName: { type: String, required: true, trim: true },
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      district: { type: String, required: true, trim: true },
      notes: { type: String, default: '', trim: true },
    },
    paymentMethod: { type: String, default: 'Cash on Delivery' },
    payment: {
      method: {
        type: String,
        enum: ['cod', 'esewa', 'khalti', 'fonepay', 'bank_transfer'],
        default: 'cod',
      },
      status: {
        type: String,
        enum: ['setup_pending', 'cod_due', 'advance_pending', 'paid', 'failed', 'refunded'],
        default: 'cod_due',
      },
      gateway: { type: String, default: 'none' },
      transactionRef: { type: String, default: null },
      advanceAmount: { type: Number, default: 0 },
      note: {
        type: String,
        default: 'Payment setup ready â€” gateway verification pending live merchant keys.',
      },
    },
    couponCode: { type: String, default: null },
    items: { type: [mongoose.Schema.Types.Mixed], default: [] },
    freeGames: { type: [mongoose.Schema.Types.Mixed], default: [] },
    gameKeys: {
      type: [
        {
          _id: false,
          gameId: { type: String, required: true },
          title: { type: String, required: true },
          platform: { type: String, default: 'Digital Key' },
          genre: { type: String, default: '' },
          coverImage: { type: String, default: '' },
          accentColor: { type: String, default: '#7C5CFF' },
          regularPrice: { type: Number, default: 0 },
          keyCode: { type: String, required: true, uppercase: true, trim: true, index: true },
          status: {
            type: String,
            enum: ['pending', 'sent', 'redeemed'],
            default: 'pending',
          },
          sentAt: { type: String, default: null },
          redeemedAt: { type: String, default: null },
          playCount: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    pricing: {
      subtotal: { type: Number, required: true, default: 0 },
      discount: { type: Number, default: 0 },
      deliveryFee: { type: Number, default: null },
      total: { type: Number, required: true, default: 0 },
      advanceRequired: { type: Number, default: 0 },
    },
    emailNotification: {
      status: {
        type: String,
        enum: ['pending', 'sent', 'skipped', 'failed'],
        default: 'pending',
      },
      recipient: { type: String, default: '' },
      messageId: { type: String, default: null },
      sentAt: { type: String, default: null },
      error: { type: String, default: '' },
    },
    adminViewed: { type: Boolean, default: false, index: true },
    adminViewedAt: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const OrderModel = mongoose.models.Order || mongoose.model('Order', orderSchema);
