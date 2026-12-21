/**
 * @file src/controllers/cart.controller.js
 * @description Zustand shopping cart store persisted to localStorage with stock-aware quantity controls, tiered Free Games eligibility reconciliation, test-unlock controls, and drawer/modal state.
 * @layer Controller
 * @usedBy CartDrawerView, CartItemView, CartPage, PurchasePanelView, ProductCardView, SiteHeaderView, MobileTabBarView, CheckoutPage, FreeGamesPromoBannerView, FreeGamesMilestoneBarView, and FreeGameModalView.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import {
  buildCartItemKey,
  calculateCartTotals,
  calculatePaidSubtotal,
  clampCartQuantity,
} from '../models/cart.model.js';
import {
  calculateFreeGamesValue,
  evaluateFreeGameTier,
  isGameEligibleForTier,
  reconcileSelectedFreeGames,
  selectFreeGameInList,
} from '../models/free-game.model.js';
import { getEffectivePrice, getProductImage, isProductInStock } from '../models/product.model.js';
import {
  fetchBackendUserCart,
  mergeCartItemLists,
  readPersistedCartItems,
  resolveCartOwnerScope,
  saveBackendUserCart,
  writePersistedCartItems,
} from '../services/cart.service.js';
import {
  DEFAULT_TEST_UNLOCK_GAME_ID,
  getFreeGameByIdSync,
  getFreeGamesCatalogSync,
  readPersistedFreeGames,
  readPersistedTestUnlockedIds,
  subscribeFreeGameUpdates,
  writePersistedFreeGames,
  writePersistedTestUnlockedIds,
} from '../services/free-games.service.js';
import { getProductsCatalogSync } from '../services/product.service.js';
import { useAuthController } from './auth.controller.js';
import { useToastController } from './toast.controller.js';

export const CONFETTI_BURST_MS = 1900;
export const GUIDED_TOUR_TOTAL_STEPS = 5;

let confettiClearTimer = null;

function getActiveOwnerScope() {
  return resolveCartOwnerScope(useAuthController.getState().user);
}

/**
 * Sanitizes persisted cart items, filtering out any legacy spin-wheel gift items.
 * @param {Array<import('../models/cart.model.js').CartItem>} rawItems - Raw cart items.
 * @returns {Array<import('../models/cart.model.js').CartItem>} Normalized cart items.
 */
function sanitizeCartItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.filter((item) => item && !item.wonFromSpin);
}

const initialOwnerScope = getActiveOwnerScope();
const initialItems = sanitizeCartItems(readPersistedCartItems(initialOwnerScope));
const initialPaidSubtotal = calculatePaidSubtotal(initialItems);
const initialTestUnlockedIds = readPersistedTestUnlockedIds(initialOwnerScope);
const initialFreeGames = readPersistedFreeGames(
  initialPaidSubtotal,
  initialTestUnlockedIds,
  initialOwnerScope
);

/**
 * Persists cart items (and optionally free games) to the active user's scoped localStorage bucket
 * and syncs authenticated customer carts to MongoDB in the background.
 * @param {Array<import('../models/cart.model.js').CartItem>} items - Current cart items.
 * @param {Array<import('../models/free-game.model.js').FreeGame>} [freeGames] - Current selected free games.
 * @param {string} [scope=getActiveOwnerScope()] - Owner scope key.
 * @returns {void}
 */
function persistCart(items, freeGames, scope = getActiveOwnerScope()) {
  writePersistedCartItems(items, scope);
  if (scope !== 'guest' && Array.isArray(freeGames)) {
    saveBackendUserCart({ items, freeGames });
  }
}

/**
 * Reconciles selected free games against updated cart items, persists changes,
 * and emits toast/banner feedback when higher-tier or excess picks are removed.
 * @param {object} params - Reconciliation params.
 * @param {Array<import('../models/cart.model.js').CartItem>} params.prevItems - Previous cart items.
 * @param {Array<import('../models/cart.model.js').CartItem>} params.nextItems - Next cart items.
 * @param {Array<import('../models/free-game.model.js').FreeGame>} params.currentFreeGames - Current claimed free games.
 * @param {string[]} params.unlockedGameIds - Active test-unlocked game IDs.
 * @param {string|null} params.currentSwapId - Active modal swap target game ID.
 * @param {object|null} params.currentNotice - Current inline reward notice.
 * @param {() => void} params.openModal - Store action to reopen Free Game modal.
 * @returns {{
 *   selectedFreeGames: Array<import('../models/free-game.model.js').FreeGame>,
 *   freeGameNotice: { id: number, type: 'warning'|'success'|'info', message: string } | null,
 *   freeGameModalSwapId: string | null,
 * }} Reconciled free game slice updates.
 */
function syncFreeGamesWithCartItems({
  prevItems,
  nextItems,
  currentFreeGames,
  unlockedGameIds,
  currentSwapId,
  currentNotice,
  openModal,
}) {
  const { tiers, games } = getFreeGamesCatalogSync();
  const prevPaidSubtotal = calculatePaidSubtotal(prevItems);
  const nextPaidSubtotal = calculatePaidSubtotal(nextItems);
  const prevTier = evaluateFreeGameTier(prevPaidSubtotal, tiers, unlockedGameIds).activeTier;

  const { nextSelectedFreeGames, removedGames, adjustmentNotice, tierStatus } =
    reconcileSelectedFreeGames({
      selectedFreeGames: currentFreeGames,
      paidSubtotal: nextPaidSubtotal,
      tiers,
      catalogGames: games,
      unlockedGameIds,
    });

  writePersistedFreeGames(nextSelectedFreeGames, getActiveOwnerScope());

  const nextSwapId =
    currentSwapId && nextSelectedFreeGames.some((game) => game.id === currentSwapId)
      ? currentSwapId
      : null;

  let nextNotice = currentNotice;

  if (removedGames.length > 0) {
    nextNotice = {
      id: Date.now(),
      type: 'warning',
      message: adjustmentNotice,
    };

    const canStillChoose = tierStatus.activeTier > 0 || tierStatus.hasTestUnlock;
    useToastController.getState().showToast({
      message: adjustmentNotice,
      type: 'info',
      actionLabel: canStillChoose ? 'Choose Game' : undefined,
      onAction: canStillChoose ? () => openModal(null) : undefined,
    });
  } else if (tierStatus.activeTier > prevTier) {
    nextNotice = {
      id: Date.now(),
      type: 'success',
      message: `Tier ${tierStatus.activeTier} Unlocked! You can claim ${tierStatus.activeTierMeta.rewardSummary}.`,
    };
  } else if (nextItems.length === 0 || tierStatus.activeTier < prevTier) {
    nextNotice = null;
  }

  return {
    selectedFreeGames: nextSelectedFreeGames,
    freeGameNotice: nextNotice,
    freeGameModalSwapId: nextSwapId,
  };
}

export const useCartController = create((set, get) => ({
  items: initialItems,
  selectedFreeGames: initialFreeGames,
  testUnlockedGameIds: initialTestUnlockedIds,
  isDrawerOpen: false,
  isFreeGameModalOpen: false,
  freeGameModalFilterTier: 'all',
  freeGameModalSwapId: null,
  freeGameNotice: null,
  isLineupIntroOpen: false,
  hasAgreedIntro: false,
  isTourActive: false,
  tourStep: 0,
  isConfettiBurstActive: false,
  confettiBurstKey: 0,
  badgePingToken: 0,
  suppressNextAutoPing: false,

  /**
   * Opens the Step 1 Spend & Unlock Free Games guide popup before entering the Free Game Vault.
   * @returns {void}
   */
  openLineupIntro: () =>
    set({
      isLineupIntroOpen: true,
      hasAgreedIntro: false,
    }),

  /**
   * Closes the Step 1 overview popup.
   * @returns {void}
   */
  closeLineupIntro: () => set({ isLineupIntroOpen: false }),

  /**
   * Updates the mandatory "Understood everything" agreement checkbox.
   * @param {boolean} agreed - Checkbox value.
   * @returns {void}
   */
  setHasAgreedIntro: (agreed) => set({ hasAgreedIntro: Boolean(agreed) }),

  /**
   * Advances from the Step 1 Info Popup into the Free Game Vault and launches the Guided Tour.
   * @returns {boolean} True if user agreed and proceeded.
   */
  proceedFromLineupIntro: () => {
    if (!get().hasAgreedIntro) return false;
    set({
      isLineupIntroOpen: false,
      isTourActive: true,
      tourStep: 0,
    });
    get().openFreeGameModal(null, 'all');
    return true;
  },

  /**
   * Starts or restarts the interactive Guided Tour inside the Free Game Vault modal.
   * @returns {void}
   */
  startGuidedTour: () => set({ isTourActive: true, tourStep: 0 }),

  /**
   * Advances to the next step of the Guided Tour, finishing cleanly on the last step.
   * @returns {void}
   */
  nextTourStep: () => {
    const next = get().tourStep + 1;
    if (next >= GUIDED_TOUR_TOTAL_STEPS) {
      set({ isTourActive: false, tourStep: 0 });
      return;
    }
    set({ tourStep: next });
  },

  /**
   * Moves back one step in the Guided Tour.
   * @returns {void}
   */
  prevTourStep: () => set((state) => ({ tourStep: Math.max(0, state.tourStep - 1) })),

  /**
   * Dismisses the Guided Tour.
   * @returns {void}
   */
  closeGuidedTour: () => set({ isTourActive: false, tourStep: 0 }),

  /**
   * Triggers a 1.9-second whole-screen multi-color confetti celebration burst.
   * @returns {void}
   */
  triggerConfettiBurst: () => {
    if (confettiClearTimer !== null) {
      clearTimeout(confettiClearTimer);
      confettiClearTimer = null;
    }
    set((state) => ({
      isConfettiBurstActive: true,
      confettiBurstKey: state.confettiBurstKey + 1,
    }));
    confettiClearTimer = setTimeout(() => {
      set({ isConfettiBurstActive: false });
      confettiClearTimer = null;
    }, CONFETTI_BURST_MS);
  },

  /**
   * Opens the slide-out cart drawer.
   * @returns {void}
   */
  openDrawer: () => set({ isDrawerOpen: true }),

  /**
   * Closes the slide-out cart drawer.
   * @returns {void}
   */
  closeDrawer: () => set({ isDrawerOpen: false }),

  /**
   * Toggles the slide-out cart drawer open/closed.
   * @returns {void}
   */
  toggleDrawer: () => set((state) => ({ isDrawerOpen: !state.isDrawerOpen })),

  /**
   * Opens the Free Game Selection Modal, optionally pre-filtered to a tier or targeting a swap.
   * @param {string|null} [swapGameId=null] - Existing claimed game ID to swap.
   * @param {'all'|1|2|3} [filterTier='all'] - Initial tier filter tab.
   * @returns {void}
   */
  openFreeGameModal: (swapGameId = null, filterTier = 'all') =>
    set({
      isFreeGameModalOpen: true,
      freeGameModalSwapId: typeof swapGameId === 'string' ? swapGameId : null,
      freeGameModalFilterTier:
        filterTier === 1 || filterTier === 2 || filterTier === 3 ? filterTier : 'all',
    }),

  /**
   * Closes the Free Game Selection Modal and clears any pending swap target.
   * @returns {void}
   */
  closeFreeGameModal: () =>
    set({
      isFreeGameModalOpen: false,
      freeGameModalSwapId: null,
    }),

  /**
   * Updates the active tier filter tab inside the Free Game modal.
   * @param {'all'|1|2|3} filterTier - Tier filter value.
   * @returns {void}
   */
  setFreeGameModalFilterTier: (filterTier) => set({ freeGameModalFilterTier: filterTier }),

  /**
   * Sets or clears the targeted free game ID being swapped inside the modal.
   * @param {string|null} swapGameId - Claimed free game ID to replace.
   * @returns {void}
   */
  setFreeGameSwapTarget: (swapGameId) => set({ freeGameModalSwapId: swapGameId }),

  /**
   * Dismisses the inline free-game reward adjustment or unlock banner.
   * @returns {void}
   */
  dismissFreeGameNotice: () => set({ freeGameNotice: null }),

  /**
   * Toggles an instant test-unlock on a single starter game (default Hollow Knight) so users can test claiming right away or lock back to strict NPR rules.
   * @param {string} [gameId=DEFAULT_TEST_UNLOCK_GAME_ID] - Game ID to toggle test unlock for.
   * @returns {boolean} True if now unlocked, false if locked back.
   */
  toggleTestUnlockGame: (gameId = DEFAULT_TEST_UNLOCK_GAME_ID) => {
    const currentUnlocked = get().testUnlockedGameIds;
    const isCurrentlyUnlocked = currentUnlocked.includes(gameId);
    const nextUnlocked = isCurrentlyUnlocked
      ? currentUnlocked.filter((id) => id !== gameId)
      : [...currentUnlocked, gameId];

    const activeScope = getActiveOwnerScope();
    writePersistedTestUnlockedIds(nextUnlocked, activeScope);

    const { tiers, games } = getFreeGamesCatalogSync();
    const paidSubtotal = calculatePaidSubtotal(get().items);
    const { nextSelectedFreeGames, removedGames, adjustmentNotice } = reconcileSelectedFreeGames({
      selectedFreeGames: get().selectedFreeGames,
      paidSubtotal,
      tiers,
      catalogGames: games,
      unlockedGameIds: nextUnlocked,
    });

    writePersistedFreeGames(nextSelectedFreeGames, activeScope);
    if (activeScope !== 'guest') {
      saveBackendUserCart({ items: get().items, freeGames: nextSelectedFreeGames });
    }

    const targetGame = getFreeGameByIdSync(gameId);
    const title = targetGame?.title || 'Starter Game';

    set({
      testUnlockedGameIds: nextUnlocked,
      selectedFreeGames: nextSelectedFreeGames,
      freeGameNotice:
        removedGames.length > 0
          ? { id: Date.now(), type: 'warning', message: adjustmentNotice }
          : !isCurrentlyUnlocked
            ? {
                id: Date.now(),
                type: 'success',
                message: `Test Unlock active: ${title} is unlocked for instant testing!`,
              }
            : null,
    });

    useToastController.getState().showToast({
      message: !isCurrentlyUnlocked
        ? `Unlocked ${title} for testing!`
        : removedGames.length > 0
          ? adjustmentNotice
          : `Strict NPR tier rules restored (${title} locked until NPR 2,500+).`,
      type: !isCurrentlyUnlocked ? 'success' : 'info',
    });

    return !isCurrentlyUnlocked;
  },

  /**
   * Adds real catalog gear to simulate reaching a specific spend tier (1, 2, or 3) for fast interactive testing.
   * @param {1|2|3} targetTier - Target tier threshold to simulate.
   * @returns {boolean} True if sample gear was added.
   */
  addQuickTestGear: (targetTier) => {
    const catalog = getProductsCatalogSync().filter((p) => isProductInStock(p));
    const sortedAsc = [...catalog].sort((a, b) => a.price - b.price);

    let chosen = null;
    if (targetTier === 1) {
      chosen = sortedAsc.find((p) => p.price >= 2500 && p.price < 5000) || sortedAsc[0];
    } else if (targetTier === 2) {
      chosen = sortedAsc.find((p) => p.price >= 5000 && p.price < 10000) || sortedAsc[0];
    } else if (targetTier === 3) {
      chosen = sortedAsc.find((p) => p.price >= 10000) || sortedAsc[sortedAsc.length - 1];
    }

    if (!chosen) return false;

    const variant =
      chosen.variants?.find((v) => Number(v.stock) > 0) || chosen.variants?.[0] || null;
    const newItem = {
      key: buildCartItemKey(chosen.id, variant?.id || 'default'),
      productId: chosen.id,
      slug: chosen.slug,
      categorySlug: chosen.categorySlug,
      name: chosen.name,
      brand: chosen.brand,
      variantId: variant?.id || 'default',
      variantLabel: variant?.label || 'Standard Edition',
      price: getEffectivePrice(chosen, variant),
      quantity: 1,
      maxStock: variant ? Number(variant.stock) : Number(chosen.stock),
      visualTheme: chosen.visualTheme,
      image: getProductImage(chosen, variant) || null,
    };

    const prevItems = get().items;
    const nextItems = [newItem];

    const freeGameSync = syncFreeGamesWithCartItems({
      prevItems,
      nextItems,
      currentFreeGames: get().selectedFreeGames,
      unlockedGameIds: get().testUnlockedGameIds,
      currentSwapId: get().freeGameModalSwapId,
      currentNotice: get().freeGameNotice,
      openModal: get().openFreeGameModal,
    });
    persistCart(nextItems, freeGameSync.selectedFreeGames);

    set({ items: nextItems, ...freeGameSync });
    useToastController.getState().showToast({
      message: `Added ${chosen.name} (${newItem.price.toLocaleString()} NPR) to test Tier ${targetTier}!`,
      type: 'success',
    });
    return true;
  },

  /**
   * Adds a product (and selected variant) to the cart, respecting available stock and syncing free game tiers.
   * @param {import('../models/product.model.js').Product} product - Product entity.
   * @param {import('../models/product.model.js').ProductVariant|null} [variant=null] - Selected variant.
   * @param {number} [quantity=1] - Quantity to add.
   * @returns {boolean} True if added, false if out of stock.
   */
  addItem: (product, variant = null, quantity = 1) => {
    const activeVariant = variant || product.variants?.[0] || null;
    const maxStock = activeVariant ? Number(activeVariant.stock) : Number(product.stock);
    if (maxStock <= 0) {
      return false;
    }

    const variantId = activeVariant?.id || 'default';
    const key = buildCartItemKey(product.id, variantId);
    const unitPrice = getEffectivePrice(product, activeVariant);
    const currentItems = get().items;
    const existingIndex = currentItems.findIndex((item) => item.key === key);

    let nextItems;
    if (existingIndex >= 0) {
      nextItems = currentItems.map((item, idx) =>
        idx === existingIndex
          ? {
              ...item,
              maxStock,
              quantity: clampCartQuantity(item.quantity + quantity, maxStock),
            }
          : item
      );
    } else {
      const newItem = {
        key,
        productId: product.id,
        slug: product.slug,
        categorySlug: product.categorySlug,
        name: product.name,
        brand: product.brand,
        variantId,
        variantLabel: activeVariant?.label || 'Standard Edition',
        price: unitPrice,
        quantity: clampCartQuantity(quantity, maxStock),
        maxStock,
        visualTheme: product.visualTheme,
        image: getProductImage(product, activeVariant) || null,
      };
      nextItems = [...currentItems, newItem];
    }

    const freeGameSync = syncFreeGamesWithCartItems({
      prevItems: currentItems,
      nextItems,
      currentFreeGames: get().selectedFreeGames,
      unlockedGameIds: get().testUnlockedGameIds,
      currentSwapId: get().freeGameModalSwapId,
      currentNotice: get().freeGameNotice,
      openModal: get().openFreeGameModal,
    });
    persistCart(nextItems, freeGameSync.selectedFreeGames);

    set({ items: nextItems, ...freeGameSync });
    return true;
  },

  /**
   * Updates quantity for a specific cart item key, removing it if quantity drops below 1, and reconciles free games.
   * @param {string} key - Composite cart item key.
   * @param {number} nextQuantity - Desired quantity.
   * @returns {void}
   */
  updateQuantity: (key, nextQuantity) => {
    if (nextQuantity < 1) {
      get().removeItem(key);
      return;
    }

    const currentItems = get().items;
    const nextItems = currentItems.map((item) =>
      item.key === key
        ? { ...item, quantity: clampCartQuantity(nextQuantity, item.maxStock) }
        : item
    );
    const freeGameSync = syncFreeGamesWithCartItems({
      prevItems: currentItems,
      nextItems,
      currentFreeGames: get().selectedFreeGames,
      unlockedGameIds: get().testUnlockedGameIds,
      currentSwapId: get().freeGameModalSwapId,
      currentNotice: get().freeGameNotice,
      openModal: get().openFreeGameModal,
    });
    persistCart(nextItems, freeGameSync.selectedFreeGames);

    set({ items: nextItems, ...freeGameSync });
  },

  /**
   * Removes a line item from the cart by composite key and automatically reconciles free game eligibility.
   * @param {string} key - Composite cart item key.
   * @returns {void}
   */
  removeItem: (key) => {
    const currentItems = get().items;
    const nextItems = currentItems.filter((item) => item.key !== key);
    const freeGameSync = syncFreeGamesWithCartItems({
      prevItems: currentItems,
      nextItems,
      currentFreeGames: get().selectedFreeGames,
      unlockedGameIds: get().testUnlockedGameIds,
      currentSwapId: get().freeGameModalSwapId,
      currentNotice: get().freeGameNotice,
      openModal: get().openFreeGameModal,
    });
    persistCart(nextItems, freeGameSync.selectedFreeGames);

    set({ items: nextItems, ...freeGameSync });
  },

  /**
   * Claims or swaps a free digital game within the shopper's active spend tier or test unlocks.
   * @param {import('../models/free-game.model.js').FreeGame|string} gameOrId - Game entity or ID.
   * @param {string|null} [explicitSwapId=null] - Specific claimed game ID to replace.
   * @returns {{ ok: boolean, reason?: string, action?: 'added'|'swapped' }} Selection outcome.
   */
  selectFreeGame: (gameOrId, explicitSwapId = null) => {
    const gameId = typeof gameOrId === 'string' ? gameOrId : gameOrId?.id;
    const canonicalGame = getFreeGameByIdSync(gameId);
    const { tiers } = getFreeGamesCatalogSync();
    const paidSubtotal = calculatePaidSubtotal(get().items);
    const unlockedGameIds = get().testUnlockedGameIds;
    const tierStatus = evaluateFreeGameTier(paidSubtotal, tiers, unlockedGameIds);
    const swapId = explicitSwapId ?? get().freeGameModalSwapId;

    const result = selectFreeGameInList({
      selectedFreeGames: get().selectedFreeGames,
      game: canonicalGame,
      tierStatus,
      swapGameId: swapId,
      unlockedGameIds,
    });

    if (!result.ok) {
      if (result.reason === 'budget-exceeded' && result.overBudgetBy) {
        useToastController.getState().showToast({
          message: `Exceeds free game budget by NPR ${result.overBudgetBy.toLocaleString()}. Swap or remove a pick first.`,
          type: 'info',
        });
      }
      return { ok: false, reason: result.reason, overBudgetBy: result.overBudgetBy };
    }

    const activeScope = getActiveOwnerScope();
    writePersistedFreeGames(result.nextSelectedFreeGames, activeScope);
    if (activeScope !== 'guest') {
      saveBackendUserCart({ items: get().items, freeGames: result.nextSelectedFreeGames });
    }
    set({
      selectedFreeGames: result.nextSelectedFreeGames,
      freeGameModalSwapId: null,
      freeGameNotice: null,
    });

    useToastController.getState().showToast({
      message:
        result.action === 'swapped' && result.replacedGame
          ? `Swapped ${result.replacedGame.title} for ${canonicalGame.title} (NPR 0)`
          : `Claimed free game: ${canonicalGame.title} (NPR 0)`,
      type: 'success',
    });
    get().triggerConfettiBurst();

    return { ok: true, action: result.action };
  },

  /**
   * Removes a claimed free game from the shopper's cart rewards.
   * @param {string} gameId - Claimed free game ID.
   * @returns {boolean} True when removed.
   */
  removeFreeGame: (gameId) => {
    const current = get().selectedFreeGames;
    const removed = current.find((item) => item.id === gameId);
    if (!removed) return false;

    const nextSelected = current.filter((item) => item.id !== gameId);
    const activeScope = getActiveOwnerScope();
    writePersistedFreeGames(nextSelected, activeScope);
    if (activeScope !== 'guest') {
      saveBackendUserCart({ items: get().items, freeGames: nextSelected });
    }
    set((state) => ({
      selectedFreeGames: nextSelected,
      freeGameModalSwapId: state.freeGameModalSwapId === gameId ? null : state.freeGameModalSwapId,
    }));

    useToastController.getState().showToast({
      message: `Removed free game: ${removed.title}`,
      type: 'info',
    });
    return true;
  },

  /**
   * Empties all paid items, claimed free games, active test unlocks, and promo modal/tour state.
   * @returns {void}
   */
  clearCart: () => {
    if (confettiClearTimer !== null) {
      clearTimeout(confettiClearTimer);
      confettiClearTimer = null;
    }
    const activeScope = getActiveOwnerScope();
    persistCart([], [], activeScope);
    writePersistedFreeGames([], activeScope);
    writePersistedTestUnlockedIds([], activeScope);
    set({
      items: [],
      selectedFreeGames: [],
      testUnlockedGameIds: [],
      freeGameModalSwapId: null,
      freeGameNotice: null,
      isLineupIntroOpen: false,
      hasAgreedIntro: false,
      isTourActive: false,
      tourStep: 0,
      isConfettiBurstActive: false,
    });
  },

  /**
   * Synchronizes the active cart scope when a user signs in, switches accounts, or signs out,
   * ensuring old users' items never leak to new visitors while preserving each user's own cart.
   * @param {object|null} nextUser - New auth user profile or null.
   * @param {object|null} [prevUser=null] - Previous auth user profile or null.
   * @returns {Promise<void>} Resolves after local switch and optional backend cart fetch.
   */
  syncWithAuthUser: async (nextUser, prevUser = null) => {
    const prevScope = resolveCartOwnerScope(prevUser);
    const nextScope = resolveCartOwnerScope(nextUser);

    if (nextScope === prevScope) {
      if (nextScope !== 'guest') {
        const serverCart = await fetchBackendUserCart();
        if (serverCart && getActiveOwnerScope() === nextScope) {
          const localItems = readPersistedCartItems(nextScope);
          const merged = sanitizeCartItems(mergeCartItemLists(serverCart.items, localItems));
          const unlocked = readPersistedTestUnlockedIds(nextScope);
          const { tiers, games } = getFreeGamesCatalogSync();
          const { nextSelectedFreeGames } = reconcileSelectedFreeGames({
            selectedFreeGames: serverCart.freeGames?.length ? serverCart.freeGames : get().selectedFreeGames,
            paidSubtotal: calculatePaidSubtotal(merged),
            tiers,
            catalogGames: games,
            unlockedGameIds: unlocked,
          });
          writePersistedCartItems(merged, nextScope);
          writePersistedFreeGames(nextSelectedFreeGames, nextScope);
          set({
            items: merged,
            selectedFreeGames: nextSelectedFreeGames,
            testUnlockedGameIds: unlocked,
            freeGameModalSwapId: null,
            freeGameNotice: null,
          });
        }
      }
      return;
    }

    if (prevScope === 'guest' && nextScope !== 'guest') {
      const guestItems = readPersistedCartItems('guest');
      const userSavedItems = readPersistedCartItems(nextScope);
      const mergedLocal = sanitizeCartItems(mergeCartItemLists(userSavedItems, guestItems));
      const userUnlocked = readPersistedTestUnlockedIds(nextScope);
      const guestFree = readPersistedFreeGames(calculatePaidSubtotal(guestItems), [], 'guest');
      const userSavedFree = readPersistedFreeGames(
        calculatePaidSubtotal(userSavedItems),
        userUnlocked,
        nextScope
      );
      const { tiers, games } = getFreeGamesCatalogSync();
      const { nextSelectedFreeGames } = reconcileSelectedFreeGames({
        selectedFreeGames: userSavedFree.length > 0 ? userSavedFree : guestFree,
        paidSubtotal: calculatePaidSubtotal(mergedLocal),
        tiers,
        catalogGames: games,
        unlockedGameIds: userUnlocked,
      });

      // Clear guest bucket once migrated into the user's account so signing out leaves a clean guest cart
      writePersistedCartItems([], 'guest');
      writePersistedFreeGames([], 'guest');
      writePersistedTestUnlockedIds([], 'guest');

      writePersistedCartItems(mergedLocal, nextScope);
      writePersistedFreeGames(nextSelectedFreeGames, nextScope);
      set({
        items: mergedLocal,
        selectedFreeGames: nextSelectedFreeGames,
        testUnlockedGameIds: userUnlocked,
        freeGameModalSwapId: null,
        freeGameNotice: null,
      });

      const serverCart = await fetchBackendUserCart();
      if (serverCart && getActiveOwnerScope() === nextScope) {
        const mergedWithServer = sanitizeCartItems(mergeCartItemLists(serverCart.items, mergedLocal));
        const reconciled = reconcileSelectedFreeGames({
          selectedFreeGames:
            nextSelectedFreeGames.length > 0 ? nextSelectedFreeGames : serverCart.freeGames,
          paidSubtotal: calculatePaidSubtotal(mergedWithServer),
          tiers,
          catalogGames: games,
          unlockedGameIds: userUnlocked,
        });
        writePersistedCartItems(mergedWithServer, nextScope);
        writePersistedFreeGames(reconciled.nextSelectedFreeGames, nextScope);
        set({
          items: mergedWithServer,
          selectedFreeGames: reconciled.nextSelectedFreeGames,
        });
        if (guestItems.length > 0) {
          saveBackendUserCart({
            items: mergedWithServer,
            freeGames: reconciled.nextSelectedFreeGames,
          });
        }
      }
      return;
    }

    // Signed out or switched to another account: load target scope cleanly (empty for new visitors)
    const nextItems = sanitizeCartItems(readPersistedCartItems(nextScope));
    const nextUnlocked = readPersistedTestUnlockedIds(nextScope);
    const nextFreeGames = readPersistedFreeGames(
      calculatePaidSubtotal(nextItems),
      nextUnlocked,
      nextScope
    );
    set({
      items: nextItems,
      selectedFreeGames: nextFreeGames,
      testUnlockedGameIds: nextUnlocked,
      freeGameModalSwapId: null,
      freeGameNotice: null,
    });

    if (nextScope !== 'guest') {
      const serverCart = await fetchBackendUserCart();
      if (serverCart && getActiveOwnerScope() === nextScope) {
        const merged = sanitizeCartItems(mergeCartItemLists(serverCart.items, nextItems));
        const { tiers, games } = getFreeGamesCatalogSync();
        const reconciled = reconcileSelectedFreeGames({
          selectedFreeGames: serverCart.freeGames?.length ? serverCart.freeGames : nextFreeGames,
          paidSubtotal: calculatePaidSubtotal(merged),
          tiers,
          catalogGames: games,
          unlockedGameIds: nextUnlocked,
        });
        writePersistedCartItems(merged, nextScope);
        writePersistedFreeGames(reconciled.nextSelectedFreeGames, nextScope);
        set({
          items: merged,
          selectedFreeGames: reconciled.nextSelectedFreeGames,
        });
      }
    }
  },

  /**
   * Marks the next cart count change to defer badge ping until a fly-to-cart animation finishes.
   * @returns {void}
   */
  deferNextBadgePing: () => set({ suppressNextAutoPing: true }),

  /**
   * Triggers a coordinated cart badge ping immediately (after fly-to-cart arrives).
   * @returns {void}
   */
  triggerBadgePing: () =>
    set((state) => ({
      suppressNextAutoPing: false,
      badgePingToken: state.badgePingToken + 1,
    })),

  /**
   * Computes current item count and paid subtotal in NPR.
   * @returns {{ itemCount: number, subtotal: number, paidSubtotal: number }} Cart totals.
   */
  getTotals: () => calculateCartTotals(get().items),
}));

useAuthController.subscribe((state, prevState) => {
  const nextScope = resolveCartOwnerScope(state.user);
  const prevScope = resolveCartOwnerScope(prevState?.user);
  if (nextScope !== prevScope) {
    useCartController.getState().syncWithAuthUser(state.user, prevState?.user);
  }
});

/**
 * Memoized controller hook exposing live Free Games tier progress, eligibility, value budget, test-unlocks, and catalog metadata for Views.
 * @returns {{
 *   tiers: Array<import('../models/free-game.model.js').FreeGameTierConfig>,
 *   games: Array<import('../models/free-game.model.js').FreeGame>,
 *   paidSubtotal: number,
 *   tierStatus: import('../models/free-game.model.js').FreeGameTierStatus,
 *   selectedFreeGames: Array<import('../models/free-game.model.js').FreeGame>,
 *   testUnlockedGameIds: string[],
 *   remainingPicks: number,
 *   canPickMore: boolean,
 *   remainingBudget: number,
 *   freeGamesValue: number,
 *   freeGameNotice: { id: number, type: 'warning'|'success'|'info', message: string } | null,
 * }} Memoized promotion snapshot.
 */
export function useFreeGamesPromotion() {
  const items = useCartController((s) => s.items);
  const selectedFreeGames = useCartController((s) => s.selectedFreeGames);
  const testUnlockedGameIds = useCartController((s) => s.testUnlockedGameIds);
  const freeGameNotice = useCartController((s) => s.freeGameNotice);
  const [catalogTick, setCatalogTick] = useState(0);

  useEffect(() => subscribeFreeGameUpdates(() => setCatalogTick((t) => t + 1)), []);

  return useMemo(() => {
    void catalogTick;
    const { tiers, games } = getFreeGamesCatalogSync();
    const paidSubtotal = calculatePaidSubtotal(items);
    const tierStatus = evaluateFreeGameTier(paidSubtotal, tiers, testUnlockedGameIds);
    const freeGamesValue = calculateFreeGamesValue(selectedFreeGames);
    const remainingBudget = Math.max(0, (tierStatus.maxRewardValue || 0) - freeGamesValue);

    let remainingPicks = 0;
    let canPickMore = false;

    if (tierStatus.maxPicks !== null) {
      remainingPicks = Math.max(0, tierStatus.maxPicks - selectedFreeGames.length);
      canPickMore = remainingPicks > 0;
    } else if (tierStatus.activeTier > 0) {
      const selectedIds = new Set(selectedFreeGames.map((g) => g.id));
      const hasFittingGame = games.some(
        (g) =>
          !selectedIds.has(g.id) &&
          isGameEligibleForTier(
            g,
            tierStatus.activeTier,
            testUnlockedGameIds,
            tierStatus.maxRewardValue
          ) &&
          Number(g.regularPrice) <= remainingBudget
      );
      canPickMore = hasFittingGame;
      remainingPicks = hasFittingGame ? 1 : 0;
    }

    return {
      tiers,
      games,
      paidSubtotal,
      tierStatus,
      selectedFreeGames,
      testUnlockedGameIds,
      remainingPicks,
      canPickMore,
      remainingBudget,
      freeGamesValue,
      freeGameNotice,
    };
  }, [items, selectedFreeGames, testUnlockedGameIds, freeGameNotice, catalogTick]);
}

/**
 * Triggers a transient 400ms badge ping animation on direct cart count changes or coordinated fly-to-cart landings.
 * @param {number} cartCount - Current total item quantity in the cart.
 * @returns {{ isPinging: boolean, stopPing: () => void }} Active ping state and animationend handler.
 */
export function useCartBadgePing(cartCount) {
  const [isPinging, setIsPinging] = useState(false);
  const prevCountRef = useRef(cartCount);
  const badgePingToken = useCartController((s) => s.badgePingToken);
  const suppressNextAutoPing = useCartController((s) => s.suppressNextAutoPing);
  const prevTokenRef = useRef(badgePingToken);

  useEffect(() => {
    const tokenChanged = prevTokenRef.current !== badgePingToken;
    const countChanged = prevCountRef.current !== cartCount;
    prevTokenRef.current = badgePingToken;
    prevCountRef.current = cartCount;

    if (cartCount <= 0) return undefined;

    if (tokenChanged || (countChanged && !suppressNextAutoPing)) {
      setIsPinging(false);
      const rafId = requestAnimationFrame(() => setIsPinging(true));
      return () => cancelAnimationFrame(rafId);
    }

    return undefined;
  }, [cartCount, badgePingToken, suppressNextAutoPing]);

  const stopPing = useCallback(() => {
    setIsPinging(false);
  }, []);

  return { isPinging, stopPing };
}
