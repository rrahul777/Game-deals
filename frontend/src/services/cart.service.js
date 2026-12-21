/**
 * @file src/services/cart.service.js
 * @description User-scoped cart persistence and backend MongoDB cart synchronization so every customer keeps their own cart without exposing items to other visitors.
 * @layer Service
 * @usedBy CartController.
 */

import { STORAGE_KEYS } from '../constants/app-config.constant.js';
import { clampCartQuantity } from '../models/cart.model.js';
import { apiRequest, getAuthToken, shouldUseBackendApi } from './api.service.js';
import { getScopedStorageKey } from './free-games.service.js';
import { readStorage, writeStorage } from './local-storage.service.js';

/**
 * Resolves the storage owner scope for a user (`'guest'` when signed out or admin; `'user:<id>'` for customers).
 * Admin sessions do not share or clear customer carts.
 * @param {{ id?: string, email?: string, role?: string } | null | undefined} user - Auth user profile.
 * @returns {string} Active cart owner scope key.
 */
export function resolveCartOwnerScope(user) {
  if (!user || user.role === 'admin') {
    return 'guest';
  }
  const identity = String(user.id || user.email || '')
    .trim()
    .toLowerCase();
  return identity ? `user:${identity}` : 'guest';
}

/**
 * Reads persisted cart items for a specific owner scope (`'guest'` or `'user:<id>'`).
 * @param {string} [userScope='guest'] - Owner scope key.
 * @returns {Array<import('../models/cart.model.js').CartItem>} Persisted cart items.
 */
export function readPersistedCartItems(userScope = 'guest') {
  const stored = readStorage(getScopedStorageKey(STORAGE_KEYS.CART, userScope), []);
  return Array.isArray(stored) ? stored : [];
}

/**
 * Persists cart items for a specific owner scope (`'guest'` or `'user:<id>'`).
 * @param {Array<import('../models/cart.model.js').CartItem>} items - Cart items.
 * @param {string} [userScope='guest'] - Owner scope key.
 * @returns {boolean} True when persisted successfully.
 */
export function writePersistedCartItems(items, userScope = 'guest') {
  return writeStorage(getScopedStorageKey(STORAGE_KEYS.CART, userScope), items);
}

/**
 * Merges two cart lists cleanly without duplicating composite item keys, respecting stock bounds.
 * @param {Array<import('../models/cart.model.js').CartItem>} primaryItems - Primary saved items (e.g. account cart).
 * @param {Array<import('../models/cart.model.js').CartItem>} secondaryItems - Additional items (e.g. pre-login guest items).
 * @returns {Array<import('../models/cart.model.js').CartItem>} Merged cart list.
 */
export function mergeCartItemLists(primaryItems = [], secondaryItems = []) {
  const map = new Map();
  for (const item of [...primaryItems, ...secondaryItems]) {
    if (!item?.key) continue;
    const existing = map.get(item.key);
    if (!existing) {
      map.set(item.key, { ...item });
    } else if (!existing.isFreeGift && !existing.wonFromSpin) {
      const maxStock = Math.max(1, Number(existing.maxStock || item.maxStock) || 99);
      map.set(item.key, {
        ...existing,
        quantity: clampCartQuantity((Number(existing.quantity) || 1) + (Number(item.quantity) || 1), maxStock),
      });
    }
  }
  return [...map.values()];
}

/**
 * Fetches the authenticated customer's persisted cart from MongoDB `/api/auth/cart`.
 * Returns null if offline, unauthenticated, or unavailable.
 * @returns {Promise<{ items: Array<object>, freeGames: Array<object> } | null>} Saved user cart or null.
 */
export async function fetchBackendUserCart() {
  if (!shouldUseBackendApi() || !getAuthToken()) {
    return null;
  }
  try {
    const data = await apiRequest('/api/auth/cart');
    return {
      items: Array.isArray(data?.items) ? data.items : [],
      freeGames: Array.isArray(data?.freeGames) ? data.freeGames : [],
    };
  } catch {
    return null;
  }
}

/**
 * Persists the authenticated customer's cart to MongoDB `/api/auth/cart` in the background.
 * @param {{ items: Array<object>, freeGames: Array<object> }} payload - Cart items and free games.
 * @returns {Promise<boolean>} True if synced cleanly.
 */
export async function saveBackendUserCart({ items = [], freeGames = [] }) {
  if (!shouldUseBackendApi() || !getAuthToken()) {
    return false;
  }
  try {
    await apiRequest('/api/auth/cart', {
      method: 'PUT',
      body: { items, freeGames },
    });
    return true;
  } catch {
    return false;
  }
}
