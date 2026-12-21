/**
 * @file src/views/components/promo/free-games-ui.test.jsx
 * @description Integration UI tests for FreeGamesPromoBanner, FreeGamesMilestoneBar, FreeGameModal search & budget picking, GameCoverArt fallback, CartDrawer, and OrderSummary.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useCartController } from '../../../controllers/cart.controller.js';
import freeGamesData from '../../../data/freeGames.data.json';
import { CheckoutConfirmation } from '../checkout/checkout-confirmation.view.jsx';
import { OrderSummary } from '../checkout/order-summary.view.jsx';
import { CartDrawer } from '../cart/cart-drawer.view.jsx';
import { CartPage } from '../../pages/cart.page.jsx';
import { FreeGameModal } from './free-game-modal.view.jsx';
import { FreeGamesMilestoneBar } from './free-games-milestone-bar.view.jsx';
import { FreeGamesPromoBanner } from './free-games-promo-banner.view.jsx';
import { FullScreenConfettiEffect } from './fullscreen-confetti-effect.view.jsx';
import { GameCoverArt } from './game-cover-art.view.jsx';
import { LineupIntroModal } from './lineup-intro-modal.view.jsx';

const sampleProduct1500 = {
  id: 'prod-1500',
  slug: 'cable-1500',
  categorySlug: 'cable',
  name: 'Coiled Aviator Cable',
  brand: 'Ajazz',
  price: 1500,
  stock: 5,
  visualTheme: 'violet-cable',
  variants: [{ id: 'v1', label: 'Black', stock: 5, priceDelta: 0 }],
};

const sampleProduct6000 = {
  id: 'prod-6000',
  slug: 'kb-6000',
  categorySlug: 'keyboard',
  name: 'Pro Keyboard',
  brand: 'Keychron',
  price: 6000,
  stock: 5,
  visualTheme: 'violet-keyboard',
  variants: [{ id: 'v2', label: 'Charcoal', stock: 5, priceDelta: 0 }],
};

describe('Free Games UI Components', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useCartController.getState().clearCart();
    useCartController.getState().closeFreeGameModal();
    useCartController.getState().closeDrawer();
  });

  it('displays dynamic milestone guidance at NPR 1,500 and unlocks Tier 2 budget CTA at NPR 6,000', () => {
    useCartController.getState().addItem(sampleProduct1500);
    const { rerender } = render(
      <MemoryRouter>
        <FreeGamesMilestoneBar />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Add NPR 1,000 more to unlock 1 Free Game \(up to NPR 600\)!/i)
    ).toBeInTheDocument();

    act(() => {
      useCartController.getState().clearCart();
      useCartController.getState().addItem(sampleProduct6000);
    });
    rerender(
      <MemoryRouter>
        <FreeGamesMilestoneBar />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/Tier 2 Unlocked! Choose Free Games up to NPR 2,000/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Select Free Game/i })).toBeInTheDocument();
  });

  it('supports searching inside FreeGameModal, claiming/removing games, and showing lock state for Tier 3 games', () => {
    useCartController.getState().addItem(sampleProduct6000); // Tier 2 (NPR 6,000, budget 2,000)

    render(
      <MemoryRouter>
        <FreeGamesPromoBanner variant="home" />
        <FreeGameModal />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Select Free Game/i }));
    expect(
      screen.getByRole('heading', { name: /Choose Your Free Digital Games/i })
    ).toBeInTheDocument();

    // Tier 3 games show lock state at NPR 10,000
    expect(screen.getAllByText(/Unlocks at NPR 10,000/i).length).toBeGreaterThan(0);

    // Search inside FreeGameModal filters results live
    const searchInput = screen.getByRole('searchbox', { name: /Search free games/i });
    fireEvent.change(searchInput, { target: { value: 'Witcher' } });
    expect(screen.getByText('The Witcher 3: Wild Hunt')).toBeInTheDocument();
    expect(screen.queryByText('Hollow Knight')).not.toBeInTheDocument();

    // Empty search query shows Reset action
    fireEvent.change(searchInput, { target: { value: 'nonexistentgame123' } });
    expect(screen.getByText(/No free games matched/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reset Search & Filters/i }));
    expect(screen.getByText('Hollow Knight')).toBeInTheDocument();

    // Select a Tier 2 game inside modal
    const selectButtons = screen.getAllByRole('button', { name: /Select Free Game/i });
    fireEvent.click(selectButtons[selectButtons.length - 1]);
    expect(useCartController.getState().selectedFreeGames).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Remove Pick/i })).toBeInTheDocument();
  });

  it('renders claimed free games with FREE GIFT, NPR 0, crossed-out price, and Change/Remove in CartDrawer and OrderSummary', () => {
    useCartController.getState().addItem(sampleProduct6000);
    const tier2Game = freeGamesData.games.find((g) => g.tier === 2);
    useCartController.getState().selectFreeGame(tier2Game.id);
    useCartController.getState().openDrawer();

    render(
      <MemoryRouter>
        <CartDrawer />
        <OrderSummary
          items={useCartController.getState().items}
          freeGames={useCartController.getState().selectedFreeGames}
          remainingFreePicks={0}
          freeGamesValue={tier2Game.regularPrice}
          pricing={{
            subtotal: 6000,
            discount: 0,
            deliveryFee: 100,
            total: 6100,
            advanceRequired: 0,
          }}
          deliveryZone="inside-valley"
          recipientName="Aarav"
          district="Kathmandu"
          phone="9841234567"
          onChangeFreeGame={vi.fn()}
          onRemoveFreeGame={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getAllByText('FREE GIFT').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('NPR 0').length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getAllByRole('button', {
        name: new RegExp(`Change free game ${tier2Game.title}`, 'i'),
      }).length
    ).toBeGreaterThanOrEqual(2);
  });

  it('renders resilient fallback cover card when cover image fails to load', () => {
    const brokenGame = { ...freeGamesData.games[0], coverImage: '/images/games/non-existent.svg' };
    render(<GameCoverArt game={brokenGame} />);
    const img = screen.getByRole('img', { name: `${brokenGame.title} cover artwork` });
    fireEvent.error(img);
    expect(screen.getByText(brokenGame.title)).toBeInTheDocument();
  });

  it('renders CartPage with milestone bar, paid items, and claimed free gifts', () => {
    useCartController.getState().addItem(sampleProduct6000);
    const tier2Game = freeGamesData.games.find((g) => g.tier === 2);
    useCartController.getState().selectFreeGame(tier2Game.id);

    render(
      <MemoryRouter>
        <CartPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Your Shopping Cart/i })).toBeInTheDocument();
    expect(screen.getByText(sampleProduct6000.name)).toBeInTheDocument();
    expect(screen.getByText(tier2Game.title)).toBeInTheDocument();
    expect(screen.getByText('FREE GIFT')).toBeInTheDocument();
  });

  it('supports Tier 3 multi-game picks within NPR 3,500 cap and auto-removal banner when subtotal drops', () => {
    const sampleProduct11000 = {
      ...sampleProduct6000,
      id: 'prod-11000',
      slug: 'monitor-11000',
      name: 'QHD Gaming Monitor',
      price: 11000,
    };

    useCartController.getState().addItem(sampleProduct1500);
    useCartController.getState().addItem(sampleProduct11000); // paidSubtotal = 12,500 (Tier 3, budget 3,500)

    render(
      <MemoryRouter>
        <FreeGamesMilestoneBar />
        <FreeGameModal />
      </MemoryRouter>
    );

    act(() => {
      useCartController.getState().openFreeGameModal(null, 'all');
    });

    // Claim 2 games fitting within NPR 3,500 budget (Hollow Knight 550 + It Takes Two 1299 = 1849)
    act(() => {
      useCartController.getState().selectFreeGame('game-hollow-knight');
      useCartController.getState().selectFreeGame('game-it-takes-two');
    });

    expect(useCartController.getState().selectedFreeGames).toHaveLength(2);
    expect(screen.getByText(/Claimed Picks \(2\)/i)).toBeInTheDocument();

    // Remove monitor -> subtotal drops from 12,500 down to 1,500 (< 2,500) -> auto-removes both games with banner
    act(() => {
      const monitorKey = useCartController
        .getState()
        .items.find((i) => i.productId === sampleProduct11000.id).key;
      useCartController.getState().removeItem(monitorKey);
    });

    expect(useCartController.getState().selectedFreeGames).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent(/NPR 2,500/i);
  });

  it('shows Test Unlocked Hollow Knight in FreeGameModal and lets user claim & view demo key at NPR 0', () => {
    act(() => {
      useCartController.getState().toggleTestUnlockGame('game-hollow-knight');
      useCartController.getState().openFreeGameModal(null, 'all');
    });

    render(
      <MemoryRouter>
        <FreeGameModal />
      </MemoryRouter>
    );

    expect(screen.getByText('Test Unlocked')).toBeInTheDocument();
    const selectBtn = screen.getByRole('button', { name: /Select Free Game/i });
    fireEvent.click(selectBtn);

    expect(useCartController.getState().selectedFreeGames.map((g) => g.id)).toEqual([
      'game-hollow-knight',
    ]);
    expect(screen.getByText(/Demo Key: GD-HOLL-TEST-FREE/i)).toBeInTheDocument();
  });

  it('renders animated 3D gift boxes, split orbital ring, and % coupon ticket on FreeGamesPromoBanner and opens modals from banner buttons & tier cards', () => {
    const { container } = render(
      <MemoryRouter>
        <FreeGamesPromoBanner variant="home" />
        <FreeGameModal />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: /Spend & Unlock Free Digital Games/i })
    ).toBeInTheDocument();
    expect(container.querySelector('.dt-gift-box-back')).toBeInTheDocument();
    expect(container.querySelector('.dt-gift-box-front')).toBeInTheDocument();
    expect(container.querySelectorAll('.dt-gift-orbit-tilt')).toHaveLength(2);
    expect(container.querySelector('.dt-gift-orbit-comet-back')).toBeInTheDocument();
    expect(container.querySelector('.dt-gift-orbit-comet-front')).toBeInTheDocument();
    expect(container.querySelector('.dt-gift-percent-float')).toBeInTheDocument();
    expect(container.querySelector('.dt-gift-percent-sheen')).toBeInTheDocument();

    // Clicking Select Free Game works even before reaching NPR 2,500
    fireEvent.click(screen.getByRole('button', { name: /Select Free Game/i }));
    expect(
      screen.getByRole('heading', { name: /Choose Your Free Digital Games/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Close Free Games Selection Modal/i }));

    // Clicking Tier 2 card opens FreeGameModal filtered to Tier 2
    fireEvent.click(screen.getByRole('button', { name: /Tier 2/i }));
    expect(useCartController.getState().isFreeGameModalOpen).toBe(true);
    expect(useCartController.getState().freeGameModalFilterTier).toBe(2);
    expect(screen.queryByRole('button', { name: /Grab Free 3 Spins/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Spin Board/i })).not.toBeInTheDocument();
  });

  it('opens LineupIntroModal on Preview Free Game Lineup, requires Understood checkbox, and launches Guided Tour in FreeGameModal', () => {
    render(
      <MemoryRouter>
        <FreeGamesPromoBanner variant="home" />
        <LineupIntroModal />
        <FreeGameModal />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Preview Free Game Lineup/i }));

    const introDialog = screen.getByRole('dialog', {
      name: /Spend and Unlock Free Digital Games Guide/i,
    });
    expect(
      within(introDialog).getByRole('heading', {
        name: /Spend & Unlock Free Digital Games/i,
      })
    ).toBeInTheDocument();

    const nextBtn = within(introDialog).getByRole('button', { name: /^Next$/i });
    expect(nextBtn).toBeDisabled();

    fireEvent.click(within(introDialog).getByRole('checkbox'));
    expect(nextBtn).toBeEnabled();
    fireEvent.click(nextBtn);

    expect(
      screen.getByRole('heading', { name: /Choose Your Free Digital Games/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Interactive Guided Tour/i })).toBeInTheDocument();
    expect(screen.getByText('1 of 5')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(screen.getByText('2 of 5')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Close Free Games Selection Modal/i }));
    expect(document.body.style.overflow).toBe('');
  });

  it('auto-starts the step-by-step Spotlight Guided Tour when Select Free Game is clicked and fires confetti when claiming a game', () => {
    useCartController.getState().addItem(sampleProduct6000);

    render(
      <MemoryRouter>
        <FreeGamesPromoBanner variant="home" />
        <FreeGameModal />
        <FullScreenConfettiEffect />
      </MemoryRouter>
    );

    expect(screen.queryByRole('button', { name: /Guided Tour/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Select Free Game/i }));

    const tourRegion = screen.getByRole('region', { name: /Interactive Guided Tour/i });
    expect(within(tourRegion).getByText('1 of 5')).toBeInTheDocument();
    for (let step = 0; step < 4; step += 1) {
      fireEvent.click(within(tourRegion).getByRole('button', { name: /^Next$/i }));
    }
    expect(within(tourRegion).getByText(/Owner Sends Key -> Play on \/play/i)).toBeInTheDocument();
    fireEvent.click(within(tourRegion).getByRole('button', { name: /^Done$/i }));

    const selectBtns = screen.getAllByRole('button', { name: /Select Free Game/i });
    fireEvent.click(selectBtns[selectBtns.length - 1]);
    expect(screen.getByTestId('fullscreen-confetti-effect')).toBeInTheDocument();
  });

  it('includes 22 Free Digital Games across 3 tiers and renders Free Digital Games Included on CheckoutConfirmation', () => {
    expect(freeGamesData.games).toHaveLength(22);
    expect(freeGamesData.games.map((g) => g.id)).toEqual(
      expect.arrayContaining([
        'game-dead-cells',
        'game-portal-2',
        'game-sekiro',
        'game-hogwarts-legacy',
        'game-spider-man-2',
        'game-ghost-of-tsushima',
      ])
    );

    const mockOrder = {
      orderNumber: 'GD-2026-4455',
      deliveryZone: 'inside-valley',
      status: 'Confirmed (Payment Done)',
      paymentMethod: 'Cash on Delivery',
      payment: { status: 'paid' },
      phone: '9841234567',
      email: 'rahul@example.com',
      address: {
        recipientName: 'Rahul Singh',
        street: 'Thapathali',
        city: 'Kathmandu',
        district: 'Kathmandu',
      },
      items: [],
      freeGames: [freeGamesData.games[0]],
      pricing: { subtotal: 6000, discount: 0, deliveryFee: 100, total: 6100, advanceRequired: 0 },
    };

    render(
      <MemoryRouter>
        <CheckoutConfirmation order={mockOrder} onStartNewOrder={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Free Digital Games Included!/i)).toBeInTheDocument();
    expect(screen.getByText(/1 Free Game at NPR 0/i)).toBeInTheDocument();
    expect(screen.queryByText(/Spin Game/i)).not.toBeInTheDocument();
  });
});
