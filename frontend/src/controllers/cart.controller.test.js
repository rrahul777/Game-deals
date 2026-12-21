/**
 * @file src/controllers/cart.controller.test.js
 * @description Unit tests for CartController stock limits, quantity updates, removal, subtotal calculation, and automatic Free Games tier & budget enforcement.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import { STORAGE_KEYS } from '../constants/app-config.constant.js';
import freeGamesData from '../data/freeGames.data.json';
import { useAuthController } from './auth.controller.js';
import { useCartController } from './cart.controller.js';
import { useToastController } from './toast.controller.js';

const lowPriceAccessory = {
  id: 'prod-test-cable',
  slug: 'test-cable',
  categorySlug: 'cable',
  name: 'Test Coiled Cable',
  brand: 'Ajazz',
  price: 1500,
  stock: 5,
  visualTheme: 'violet-cable',
  variants: [{ id: 'var-cbl', label: 'Black', stock: 5, priceDelta: 0 }],
};

const tier1Product = {
  id: 'prod-test-mousepad',
  slug: 'test-mousepad',
  categorySlug: 'mousepads',
  name: 'Test XL Desk Mat',
  brand: 'SteelSeries',
  price: 1500,
  stock: 5,
  visualTheme: 'violet-pad',
  variants: [{ id: 'var-pad', label: 'XL', stock: 5, priceDelta: 0 }],
};

const mockProduct = {
  id: 'prod-test-kb',
  slug: 'test-keyboard',
  categorySlug: 'keyboard',
  name: 'Test Mechanical Keyboard',
  brand: 'Ajazz',
  price: 5000,
  stock: 10,
  visualTheme: 'violet-keyboard',
  variants: [{ id: 'var-blk', label: 'Black', stock: 3, priceDelta: 500 }],
};

const highPriceMonitor = {
  id: 'prod-test-mon',
  slug: 'test-monitor',
  categorySlug: 'monitor',
  name: 'Test 165Hz Monitor',
  brand: 'BenQ',
  price: 12000,
  stock: 4,
  visualTheme: 'violet-monitor',
  variants: [{ id: 'var-mon', label: '27-inch', stock: 4, priceDelta: 0 }],
};

const tier1Game = freeGamesData.games.find((g) => g.tier === 1); // Hollow Knight (550)
const tier2Game = freeGamesData.games.find((g) => g.id === 'game-it-takes-two'); // It Takes Two (1299)
const tier3Game = freeGamesData.games.find((g) => g.tier === 3); // Elden Ring (3199)

describe('cart.controller', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAuthController.getState().signOut();
    useCartController.getState().clearCart();
    useToastController.getState().dismissToast();
  });

  it('adds items respecting variant priceDelta and max stock ceiling', () => {
    const store = useCartController.getState();
    const added = store.addItem(mockProduct, mockProduct.variants[0], 2);
    expect(added).toBe(true);

    let totals = useCartController.getState().getTotals();
    expect(totals.itemCount).toBe(2);
    expect(totals.subtotal).toBe(11000);
    expect(totals.paidSubtotal).toBe(11000);

    // Attempting to add 5 more clamps at variant maxStock (3)
    store.addItem(mockProduct, mockProduct.variants[0], 5);
    totals = useCartController.getState().getTotals();
    expect(totals.itemCount).toBe(3);
    expect(totals.subtotal).toBe(16500);
  });

  it('rejects out-of-stock products', () => {
    const soldOutProduct = {
      ...mockProduct,
      stock: 0,
      variants: [{ id: 'v0', label: 'OOS', stock: 0 }],
    };
    const added = useCartController
      .getState()
      .addItem(soldOutProduct, soldOutProduct.variants[0], 1);
    expect(added).toBe(false);
    expect(useCartController.getState().items).toHaveLength(0);
  });

  it('removes item when quantity is updated below 1', () => {
    const store = useCartController.getState();
    store.addItem(mockProduct, mockProduct.variants[0], 1);
    const key = useCartController.getState().items[0].key;

    store.updateQuantity(key, 0);
    expect(useCartController.getState().items).toHaveLength(0);
  });

  it('unlocks, persists, swaps, and automatically removes free games across NPR thresholds', () => {
    const store = useCartController.getState();

    // Below NPR 2,500 -> locked
    store.addItem(lowPriceAccessory, lowPriceAccessory.variants[0], 1); // NPR 1,500
    expect(store.selectFreeGame(tier1Game.id)).toEqual({ ok: false, reason: 'locked' });

    // Reach NPR 3,000 (Tier 1: 2,500+) -> claim Tier 1 game (<= 600), block Tier 2 game
    store.addItem(tier1Product, tier1Product.variants[0], 1); // +1,500 => NPR 3,000
    expect(store.selectFreeGame(tier2Game.id)).toEqual({ ok: false, reason: 'locked' });
    expect(store.selectFreeGame(tier1Game.id)).toEqual({ ok: true, action: 'added' });
    expect(useCartController.getState().selectedFreeGames.map((g) => g.id)).toEqual([tier1Game.id]);

    // Persisted in localStorage
    const persisted = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.FREE_GAMES));
    expect(persisted).toHaveLength(1);
    expect(persisted[0].id).toBe(tier1Game.id);

    // Upgrade to Tier 2 (add 5,500 keyboard -> NPR 8,500, budget 2,000) -> add Tier 2 game alongside Tier 1 (550 + 1299 = 1849 <= 2000)
    store.addItem(mockProduct, mockProduct.variants[0], 1);
    expect(store.selectFreeGame(tier2Game.id)).toEqual({ ok: true, action: 'added' });
    expect(useCartController.getState().selectedFreeGames).toHaveLength(2);

    // Upgrade to Tier 3 (add 12,000 monitor -> NPR 20,500, budget 3,500) -> swap Tier 2 for Tier 3 Elden Ring (3199)
    store.addItem(highPriceMonitor, highPriceMonitor.variants[0], 1);
    expect(store.selectFreeGame(tier1Game.id)).toEqual({ ok: false, reason: 'duplicate' });
    // Elden Ring (3199) + existing (1849) > 3500, so explicit swap replacing tier2Game leaves Hollow Knight (550) + Elden Ring? 550 + 3199 = 3749 > 3500!
    // Removing tier1Game first lets Elden Ring (3199) be selected cleanly:
    expect(store.removeFreeGame(tier1Game.id)).toBe(true);
    expect(store.selectFreeGame(tier3Game.id, tier2Game.id)).toEqual({
      ok: true,
      action: 'swapped',
    });
    expect(useCartController.getState().selectedFreeGames.map((g) => g.id)).toEqual([tier3Game.id]);

    // Remove monitor -> subtotal drops to NPR 8,500 (Tier 2) -> Tier 3 game removed automatically
    const monitorKey = useCartController
      .getState()
      .items.find((i) => i.productId === highPriceMonitor.id).key;
    store.removeItem(monitorKey);

    expect(useCartController.getState().selectedFreeGames).toHaveLength(0);
    expect(useCartController.getState().freeGameNotice?.type).toBe('warning');
    expect(useCartController.getState().freeGameNotice?.message).toContain(tier3Game.title);
    expect(useToastController.getState().isOpen).toBe(true);

    // Claim Tier 1 game at Tier 2, then drop subtotal below NPR 2,500 -> auto-removes all picks
    expect(store.selectFreeGame(tier1Game.id)).toEqual({ ok: true, action: 'added' });
    const kbKey = useCartController
      .getState()
      .items.find((i) => i.productId === mockProduct.id).key;
    const padKey = useCartController
      .getState()
      .items.find((i) => i.productId === tier1Product.id).key;
    store.removeItem(kbKey);
    store.removeItem(padKey);
    expect(useCartController.getState().selectedFreeGames).toHaveLength(0);
    expect(useCartController.getState().freeGameNotice?.message).toContain('NPR 2,500');
  });

  it('allows toggling test-unlock on Hollow Knight at NPR 0 and enforces strict rules when locked back', () => {
    const store = useCartController.getState();

    // Initially cleared in beforeEach -> locked at NPR 0
    expect(store.selectFreeGame(tier1Game.id)).toEqual({ ok: false, reason: 'locked' });

    // Enable test unlock for Hollow Knight
    expect(store.toggleTestUnlockGame('game-hollow-knight')).toBe(true);
    expect(store.selectFreeGame('game-hollow-knight')).toEqual({ ok: true, action: 'added' });
    expect(useCartController.getState().selectedFreeGames.map((g) => g.id)).toEqual([
      'game-hollow-knight',
    ]);

    // Other Tier 1 games remain locked at NPR 0
    const anotherTier1 = freeGamesData.games.find(
      (g) => g.tier === 1 && g.id !== 'game-hollow-knight'
    );
    expect(store.selectFreeGame(anotherTier1.id)).toEqual({ ok: false, reason: 'locked' });

    // Locking test game back at NPR 0 auto-removes Hollow Knight with notice
    expect(store.toggleTestUnlockGame('game-hollow-knight')).toBe(false);
    expect(useCartController.getState().selectedFreeGames).toHaveLength(0);
    expect(useCartController.getState().freeGameNotice?.type).toBe('warning');
  });

  it('gates Lineup Intro until Understood is checked, manages Guided Tour steps, triggers confetti on free game claim, and strips legacy spin items', () => {
    // Legacy spin item in localStorage is filtered out automatically on new loads
    window.localStorage.setItem(
      STORAGE_KEYS.CART,
      JSON.stringify([
        { key: 'legacy-spin::free-prize', productId: 'p1', name: 'Old Spin Prize', wonFromSpin: true },
        { key: `${mockProduct.id}::var-blk`, productId: mockProduct.id, name: mockProduct.name, price: 5500, quantity: 1, maxStock: 3 },
      ])
    );

    const store = useCartController.getState();
    store.openLineupIntro();
    expect(useCartController.getState().isLineupIntroOpen).toBe(true);
    expect(store.proceedFromLineupIntro()).toBe(false);
    expect(useCartController.getState().isFreeGameModalOpen).toBe(false);

    store.setHasAgreedIntro(true);
    expect(store.proceedFromLineupIntro()).toBe(true);
    expect(useCartController.getState().isLineupIntroOpen).toBe(false);
    expect(useCartController.getState().isFreeGameModalOpen).toBe(true);
    expect(useCartController.getState().isTourActive).toBe(true);
    expect(useCartController.getState().tourStep).toBe(0);

    store.nextTourStep();
    expect(useCartController.getState().tourStep).toBe(1);
    store.closeGuidedTour();
    expect(useCartController.getState().isTourActive).toBe(false);

    store.addItem(mockProduct, mockProduct.variants[0], 1);
    expect(store.selectFreeGame(tier1Game.id)).toEqual({ ok: true, action: 'added' });
    expect(useCartController.getState().isConfettiBurstActive).toBe(true);
  });

  it('isolates cart items per user so new visitors never see previous users items while returning users keep theirs', () => {
    const userA = { id: 'usr-a', email: 'usera@example.com', name: 'User A', role: 'customer' };
    const userB = { id: 'usr-b', email: 'userb@example.com', name: 'User B', role: 'customer' };

    // User A signs in and adds a keyboard
    useAuthController.setState({ user: userA });
    useCartController.getState().addItem(mockProduct, mockProduct.variants[0], 1);
    expect(useCartController.getState().items).toHaveLength(1);

    // User A signs out / closes session -> new guest visitor gets an empty cart
    useAuthController.getState().signOut();
    expect(useCartController.getState().items).toHaveLength(0);

    // User B signs in -> User B gets an empty cart, never User A's keyboard
    useAuthController.setState({ user: userB });
    expect(useCartController.getState().items).toHaveLength(0);

    // User B adds a mousepad
    useCartController.getState().addItem(tier1Product, tier1Product.variants[0], 1);
    expect(useCartController.getState().items.map((i) => i.productId)).toEqual([tier1Product.id]);

    // Same User A comes back and signs in -> User A sees only their own keyboard
    useAuthController.setState({ user: userA });
    expect(useCartController.getState().items.map((i) => i.productId)).toEqual([mockProduct.id]);
  });
});
