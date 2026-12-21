/**
 * @file backend/src/models/user.model.js
 * @description Mongoose User model supporting both customer accounts and role-based admin accounts via unified login.
 */

import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    provider: { type: String, enum: ['email', 'google'], default: 'email' },
    phone: { type: String, default: '', trim: true },
    cartItems: { type: [mongoose.Schema.Types.Mixed], default: [] },
    cartFreeGames: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        delete ret.cartItems;
        delete ret.cartFreeGames;
        return ret;
      },
    },
  }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
