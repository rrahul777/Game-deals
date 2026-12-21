/**
 * @file src/views/components/promo/free-game-modal.view.jsx
 * @description Fast, lag-free Free Game Selection Modal with Spotlight & Floating Arrow Guided Tour, 3-Tier Free Game Budget Rules, Test Unlock preview, and digital game selection.
 * @layer View
 * @usedBy MainLayout.
 */

import {
  Check,
  Compass,
  Gamepad2,
  Gift,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useCartController, useFreeGamesPromotion } from '../../../controllers/cart.controller.js';
import { useDialogA11y } from '../../../controllers/use-dialog-a11y.controller.js';
import { getGameUnlockThreshold, isGameEligibleForTier } from '../../../models/free-game.model.js';
import { DEFAULT_TEST_UNLOCK_GAME_ID } from '../../../services/free-games.service.js';
import { COOKIE_KEYS, getCookie, setCookie } from '../../../utils/cookie.util.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { GameCoverArt } from './game-cover-art.view.jsx';

const TIER_TABS = [
  { value: 'all', label: 'All Tiers' },
  { value: 1, label: 'Tier 1 (NPR 2,500+)' },
  { value: 2, label: 'Tier 2 (NPR 5,000+)' },
  { value: 3, label: 'Tier 3 (NPR 10,000+)' },
];

const GUIDED_TOUR_STEPS = [
  {
    target: 'header',
    title: 'Your Progress & Budget',
    body: 'Check your cart gear spend and see how much free game budget (NPR 0 reward) you have unlocked.',
  },
  {
    target: 'tiersGuide',
    title: '1. How to Obtain Free Games',
    body: 'Add gear worth NPR 2,500+ (Tier 1), NPR 5,000+ (Tier 2), or NPR 10,000+ (Tier 3) to unlock free games — or test Hollow Knight anytime.',
  },
  {
    target: 'tabs',
    title: '2. Search & Filter Your Budget',
    body: 'Search by title, genre, or platform, or filter tiers: NPR 2,500+ (1 game up to Rs. 600), NPR 5,000+ (up to Rs. 2,000), NPR 10,000+ (up to Rs. 3,500).',
  },
  {
    target: 'grid',
    title: '3. Claim Free Games at NPR 0',
    body: 'Tap "Select Free Game" on unlocked cards to claim them at NPR 0. On Tier 2 & 3, mix multiple picks within your budget.',
  },
  {
    target: 'footer',
    title: '4. Owner Sends Key -> Play on /play',
    body: 'Place your order at checkout to generate a locked key. Once the store owner sends your key (via Email or WhatsApp), open Play Games (/play) or click "Have a Key? Play Now" to unlock and play in-browser!',
  },
];

/**
 * Generates a deterministic demo activation key code for claimed digital games.
 * @param {string} gameId - Game identifier.
 * @returns {string} Formatted mock digital voucher key.
 */
function buildDemoKeyCode(gameId) {
  const token = String(gameId || 'GAME')
    .replace(/^game-/, '')
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'X');
  return `GD-${token}-TEST-FREE`;
}

/**
 * Renders the responsive Free Game Selection Modal with Spotlight Guided Tour and lazy body mounting for zero lag.
 * @returns {JSX.Element} Always-mounted Free Game Selection Modal.
 */
export function FreeGameModal() {
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const scrollAreaRef = useRef(null);
  const tourRefs = useRef({});
  const [swapMenuGameId, setSwapMenuGameId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [spotlightGeom, setSpotlightGeom] = useState(null);
  const [hasSeenPromoTour, setHasSeenPromoTour] = useState(
    () => getCookie(COOKIE_KEYS.PROMO_TOUR_DONE) === '1'
  );

  const isOpen = useCartController((s) => s.isFreeGameModalOpen);
  const closeModal = useCartController((s) => s.closeFreeGameModal);
  const closeDrawer = useCartController((s) => s.closeDrawer);
  const filterTier = useCartController((s) => s.freeGameModalFilterTier);
  const setFilterTier = useCartController((s) => s.setFreeGameModalFilterTier);
  const swapTargetId = useCartController((s) => s.freeGameModalSwapId);
  const setSwapTarget = useCartController((s) => s.setFreeGameSwapTarget);
  const selectFreeGame = useCartController((s) => s.selectFreeGame);
  const removeFreeGame = useCartController((s) => s.removeFreeGame);
  const toggleTestUnlockGame = useCartController((s) => s.toggleTestUnlockGame);

  const isTourActive = useCartController((s) => s.isTourActive);
  const tourStep = useCartController((s) => s.tourStep);

  useEffect(() => {
    setHasSeenPromoTour(getCookie(COOKIE_KEYS.PROMO_TOUR_DONE) === '1');
  }, [isOpen, isTourActive]);
  const startGuidedTour = useCartController((s) => s.startGuidedTour);
  const nextTourStep = useCartController((s) => s.nextTourStep);
  const closeGuidedTour = useCartController((s) => s.closeGuidedTour);

  const {
    tiers,
    games,
    paidSubtotal,
    tierStatus,
    selectedFreeGames,
    testUnlockedGameIds,
    remainingBudget,
    freeGamesValue,
  } = useFreeGamesPromotion();

  const handleFinishModalTour = () => {
    setCookie(COOKIE_KEYS.PROMO_TOUR_DONE, '1', 365);
    setHasSeenPromoTour(true);
    closeGuidedTour();
  };

  const handleNextModalTourStep = () => {
    if (tourStep >= GUIDED_TOUR_STEPS.length - 1) {
      setCookie(COOKIE_KEYS.PROMO_TOUR_DONE, '1', 365);
      setHasSeenPromoTour(true);
    }
    nextTourStep();
  };

  const handleClose = () => {
    setSwapMenuGameId(null);
    setSearchQuery('');
    closeGuidedTour();
    closeModal();
  };

  useDialogA11y({
    isOpen,
    overlayRef,
    panelRef,
    onClose: handleClose,
  });

  const activeTour =
    isOpen && isTourActive ? GUIDED_TOUR_STEPS[tourStep] || GUIDED_TOUR_STEPS[0] : null;

  const measureSpotlight = useCallback(() => {
    if (!activeTour || !panelRef.current) {
      setSpotlightGeom(null);
      return;
    }

    const panelRect = panelRef.current.getBoundingClientRect();
    const targetEl = tourRefs.current[activeTour.target];

    if (!targetEl || !panelRect.width || !panelRect.height) {
      setSpotlightGeom({
        hasCutout: false,
        popoverTop: 96,
        popoverLeft: Math.max(12, (panelRect.width - 300) / 2),
        popoverWidth: Math.min(310, Math.max(250, panelRect.width - 24)),
        placement: 'below',
        arrowOffset: 140,
      });
      return;
    }

    const rawRect = targetEl.getBoundingClientRect();
    if (!rawRect.width || !rawRect.height) {
      setSpotlightGeom({
        hasCutout: false,
        popoverTop: 96,
        popoverLeft: 16,
        popoverWidth: 300,
        placement: 'below',
        arrowOffset: 140,
      });
      return;
    }

    const pad = 4;
    const top = Math.max(4, rawRect.top - panelRect.top - pad);
    const left = Math.max(4, rawRect.left - panelRect.left - pad);
    const width = Math.min(panelRect.width - 8, rawRect.width + pad * 2);
    const height = Math.min(panelRect.height - top - 4, rawRect.height + pad * 2);

    const popoverWidth = Math.min(312, panelRect.width - 24);
    const estPopoverHeight = 166;
    const spaceBelow = panelRect.height - (top + height);
    const placement = spaceBelow >= estPopoverHeight || top < estPopoverHeight ? 'below' : 'above';

    const popoverTop =
      placement === 'below'
        ? Math.min(panelRect.height - estPopoverHeight - 10, top + height + 12)
        : Math.max(10, top - estPopoverHeight - 12);

    const targetCenterX = left + width / 2;
    const popoverLeft = Math.max(
      12,
      Math.min(panelRect.width - popoverWidth - 12, targetCenterX - popoverWidth / 2)
    );
    const arrowOffset = Math.max(20, Math.min(popoverWidth - 20, targetCenterX - popoverLeft));

    setSpotlightGeom({
      hasCutout: true,
      top,
      left,
      width,
      height,
      popoverTop,
      popoverLeft,
      popoverWidth,
      placement,
      arrowOffset,
    });
  }, [activeTour]);

  useLayoutEffect(() => {
    if (!activeTour) {
      setSpotlightGeom(null);
      return;
    }
    const targetEl = tourRefs.current[activeTour.target];
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    measureSpotlight();
    const rafId = requestAnimationFrame(measureSpotlight);
    return () => cancelAnimationFrame(rafId);
  }, [activeTour, measureSpotlight]);

  useEffect(() => {
    if (!activeTour) return undefined;
    const scrollEl = scrollAreaRef.current;
    window.addEventListener('resize', measureSpotlight);
    scrollEl?.addEventListener('scroll', measureSpotlight, { passive: true });
    return () => {
      window.removeEventListener('resize', measureSpotlight);
      scrollEl?.removeEventListener('scroll', measureSpotlight);
    };
  }, [activeTour, measureSpotlight]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGames = useMemo(() => {
    return games.filter((game) => {
      if (filterTier !== 'all' && Number(game.tier) !== Number(filterTier)) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = [game.title, game.genre, game.platform, game.description]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [games, filterTier, normalizedQuery]);

  const swapTargetGame = useMemo(
    () => selectedFreeGames.find((g) => g.id === swapTargetId) || null,
    [selectedFreeGames, swapTargetId]
  );

  const selectedIds = useMemo(
    () => new Set(selectedFreeGames.map((g) => g.id)),
    [selectedFreeGames]
  );

  const testUnlockedSet = useMemo(() => new Set(testUnlockedGameIds), [testUnlockedGameIds]);

  const handleSelectOrSwap = (game, explicitSwapId = null) => {
    const result = selectFreeGame(game, explicitSwapId);
    if (result.ok) {
      setSwapMenuGameId(null);
      return;
    }
    if (result.reason === 'limit-reached' || result.reason === 'budget-exceeded') {
      setSwapMenuGameId((prev) => (prev === game.id ? null : game.id));
    }
  };

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-3 sm:p-5 ${
        isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      style={{
        visibility: isOpen ? 'visible' : 'hidden',
        transition: isOpen
          ? 'opacity 180ms var(--ease-out), visibility 0s linear 0s'
          : 'opacity 140ms var(--ease-in), visibility 0s linear 140ms',
      }}
      role="dialog"
      aria-modal={isOpen ? 'true' : undefined}
      aria-hidden={!isOpen}
      aria-label="Free Games Selection Vault"
      onClick={handleClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`dt-card relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border-primary/40 bg-surface shadow-2xl ${
          isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
        }`}
        style={{
          transition: isOpen
            ? 'transform 180ms var(--ease-out), opacity 180ms var(--ease-out)'
            : 'transform 140ms var(--ease-in), opacity 140ms var(--ease-in)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {isOpen && (
          <>
            {/* Sticky Modal Header */}
            <div className="space-y-3 border-b border-border bg-surface px-5 py-4">
              <div
                ref={(el) => {
                  tourRefs.current.header = el;
                }}
                className="flex items-start justify-between gap-3 rounded-xl p-1"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-pill border border-signal/40 bg-signal/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-signal-text">
                      <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                      Free Game Vault
                    </span>
                    <span className="rounded-pill border border-border bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-muted">
                      Gear Subtotal:{' '}
                      <strong className="text-text">{formatPrice(paidSubtotal)}</strong>
                    </span>
                    {tierStatus.activeTier > 0 ? (
                      <Badge tone="success">
                        {tierStatus.maxPicks === 1
                          ? `Tier 1 Unlocked · ${selectedFreeGames.length}/1 (Up to ${formatPrice(tierStatus.maxRewardValue)})`
                          : `Tier ${tierStatus.activeTier} · ${formatPrice(freeGamesValue)} / ${formatPrice(tierStatus.maxRewardValue)} Used`}
                      </Badge>
                    ) : tierStatus.hasTestUnlock ? (
                      <Badge tone="signal">
                        Test Unlock · {selectedFreeGames.length}/1 Selected
                      </Badge>
                    ) : (
                      <Badge tone="warning">
                        Add {formatPrice(tierStatus.amountToNextTier)} to Unlock Tier 1
                      </Badge>
                    )}
                  </div>
                  <h2 className="font-heading text-xl font-bold text-text sm:text-2xl">
                    Choose Your Free Digital Games
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  {hasSeenPromoTour && (
                    <button
                      type="button"
                      onClick={startGuidedTour}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-pill border border-signal/40 bg-signal/10 px-3 text-xs font-semibold text-signal-text hover:bg-signal/20"
                    >
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                      Guided Tour
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close Free Games Selection Modal"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Free Games Tier Overview & Instant Test Preview Dock */}
              <div
                ref={(el) => {
                  tourRefs.current.tiersGuide = el;
                }}
                className="grid gap-2.5 rounded-card border border-border bg-surface-2/60 p-3 sm:grid-cols-2"
              >
                {/* Free Games Tier Rules Summary */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-signal/35 bg-surface px-3 py-2.5">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Gift className="h-3.5 w-3.5 text-signal-text" aria-hidden="true" />
                      <span className="font-heading text-xs font-bold text-text">
                        {games.length} Free Digital Games
                      </span>
                      <Badge tone="signal">3 Spend Tiers</Badge>
                    </div>
                    <p className="text-[11px] text-text-muted">
                      NPR 2,500+ (≤Rs. 600) · NPR 5,000+ (≤Rs. 2,000) · NPR 10,000+ (≤Rs. 3,500)
                    </p>
                  </div>

                  {tierStatus.activeTier > 0 ? (
                    <Badge tone="success">Tier {tierStatus.activeTier} Active</Badge>
                  ) : (
                    <Badge tone="neutral">NPR 0 Cost</Badge>
                  )}
                </div>

                {/* Instant Free Game Test Preview Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-surface px-3 py-2.5">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {tierStatus.hasTestUnlock ? (
                        <Badge tone="signal">Test Free Game Active</Badge>
                      ) : (
                        <Badge tone="neutral">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Try Before Shopping
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-text-muted">
                      {tierStatus.hasTestUnlock
                        ? 'Hollow Knight is unlocked at NPR 0 for testing!'
                        : 'Preview claiming Hollow Knight free, or shop gear to unlock all tiers.'}
                    </p>
                  </div>

                  <Button
                    variant={tierStatus.hasTestUnlock ? 'secondary' : 'signal'}
                    size="sm"
                    onClick={() => toggleTestUnlockGame(DEFAULT_TEST_UNLOCK_GAME_ID)}
                  >
                    <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {tierStatus.hasTestUnlock ? 'Restore Strict Rules' : 'Try Hollow Knight Free'}
                  </Button>
                </div>
              </div>

              {/* Targeted Swap Banner */}
              {swapTargetGame && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-signal/50 bg-signal/10 px-3 py-2 text-xs">
                  <span className="flex items-center gap-2 font-medium text-text">
                    <RefreshCw className="h-3.5 w-3.5 text-signal-text" aria-hidden="true" />
                    Swapping <strong className="text-signal-text">{swapTargetGame.title}</strong> —
                    pick a replacement below.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSwapTarget(null)}
                    className="font-semibold text-text-muted underline hover:text-text"
                  >
                    Cancel swap
                  </button>
                </div>
              )}

              {/* Claimed Picks Quick Strip */}
              {selectedFreeGames.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-control border border-success/35 bg-success/5 px-3 py-2">
                  <span className="text-xs font-semibold text-success-text">
                    Claimed Picks ({selectedFreeGames.length})
                    {tierStatus.maxRewardValue > 0
                      ? ` · ${formatPrice(freeGamesValue)} / ${formatPrice(tierStatus.maxRewardValue)}`
                      : ''}
                    :
                  </span>
                  {selectedFreeGames.map((picked) => (
                    <div
                      key={picked.id}
                      className="inline-flex items-center gap-1.5 rounded-pill border border-success/40 bg-surface px-2.5 py-1 text-xs"
                    >
                      <Check className="h-3 w-3 text-success-text" aria-hidden="true" />
                      <span className="font-medium text-text">{picked.title}</span>
                      <button
                        type="button"
                        onClick={() => setSwapTarget(picked.id)}
                        aria-label={`Swap ${picked.title}`}
                        title="Swap this game"
                        className="rounded px-1 text-[11px] font-semibold text-signal-text hover:bg-signal/15"
                      >
                        Swap
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFreeGame(picked.id)}
                        aria-label={`Remove ${picked.title}`}
                        title="Remove this game"
                        className="rounded p-0.5 text-text-muted hover:bg-danger/15 hover:text-danger-text"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Search Bar + Tier Filter Pills */}
              <div
                ref={(el) => {
                  tourRefs.current.tabs = el;
                }}
                className="flex flex-col gap-2.5 rounded-xl lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="relative flex-1 lg:max-w-xs">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search free games (title, genre, platform)..."
                    aria-label="Search free games"
                    className="min-h-[38px] w-full rounded-pill border border-border bg-surface-2 pl-9 pr-9 text-xs text-text placeholder:text-text-muted focus:border-primary focus:outline-none sm:text-sm"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear free game search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-text-muted hover:bg-surface hover:text-text"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="dt-thin-scroll flex items-center gap-2 overflow-x-auto p-0.5">
                  {TIER_TABS.map((tab) => {
                    const active = filterTier === tab.value;
                    return (
                      <button
                        key={String(tab.value)}
                        type="button"
                        onClick={() => setFilterTier(tab.value)}
                        className={`min-h-[36px] shrink-0 rounded-pill border px-3.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-primary bg-primary text-white shadow-sm'
                            : 'border-border bg-surface-2 text-text-muted hover:border-primary/40 hover:text-text'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Scrollable Game Cards Grid */}
            <div ref={scrollAreaRef} className="dt-thin-scroll flex-1 overflow-y-auto p-5">
              {filteredGames.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-border bg-surface-2/40 p-10 text-center">
                  <Search className="h-8 w-8 text-text-muted" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-heading text-base font-bold text-text">
                      No free games matched &ldquo;{searchQuery.trim()}&rdquo;
                    </p>
                    <p className="text-xs text-text-muted">
                      Try searching another game title, genre, or switch back to All Tiers.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setFilterTier('all');
                    }}
                  >
                    Reset Search &amp; Filters
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 rounded-xl sm:grid-cols-2 lg:grid-cols-3">
                  {filteredGames.map((game, index) => {
                    const isSelected = selectedIds.has(game.id);
                    const isTestUnlocked =
                      testUnlockedSet.has(game.id) &&
                      Number(game.tier) > Number(tierStatus.activeTier);
                    const isEligible = isGameEligibleForTier(
                      game,
                      tierStatus.activeTier,
                      testUnlockedGameIds,
                      tierStatus.maxRewardValue || null
                    );
                    const requiredSpend = getGameUnlockThreshold(game, tiers);
                    const shortfall = Math.max(0, requiredSpend - paidSubtotal);
                    const isShowingSlotPicker = swapMenuGameId === game.id;
                    const gamePrice = Math.max(0, Number(game.regularPrice) || 0);
                    const canPickDirect =
                      tierStatus.maxPicks !== null
                        ? selectedFreeGames.length < tierStatus.maxPicks
                        : gamePrice <= remainingBudget || isTestUnlocked;
                    const swapTargetBudgetCap = swapTargetGame
                      ? (tierStatus.maxRewardValue || 0) -
                        freeGamesValue +
                        Math.max(0, Number(swapTargetGame.regularPrice) || 0)
                      : 0;
                    const canSwapWithTarget =
                      !swapTargetGame ||
                      isTestUnlocked ||
                      tierStatus.maxRewardValue <= 0 ||
                      gamePrice <= swapTargetBudgetCap;

                    return (
                      <article
                        key={game.id}
                        ref={
                          index === 0
                            ? (el) => {
                                tourRefs.current.grid = el;
                              }
                            : undefined
                        }
                        className={`group relative flex flex-col overflow-hidden rounded-card border transition-colors duration-150 ${
                          isSelected
                            ? 'border-success/70 bg-success/5 ring-1 ring-success/40'
                            : isEligible
                              ? 'border-border bg-surface-2/50 hover:border-primary/60'
                              : 'border-border/70 bg-surface-2/30 opacity-85'
                        }`}
                      >
                        {/* Cover Art + Lock / Claimed Overlay */}
                        <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-border/60">
                          <GameCoverArt game={game} className="h-full w-full" />

                          <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
                            <span className="rounded-pill border border-success/50 bg-[#0B0D12]/90 px-2.5 py-0.5 font-mono text-[11px] font-bold text-success shadow-sm">
                              FREE • NPR 0
                            </span>
                          </div>

                          {!isEligible && (
                            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 bg-[#0B0D12]/72 p-3 text-center">
                              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-surface/90 text-warning-text">
                                <Lock className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <span className="rounded-pill border border-warning/40 bg-[#0B0D12]/90 px-3 py-1 text-xs font-bold text-warning">
                                Unlocks at {formatPrice(requiredSpend)}
                              </span>
                              <span className="text-[11px] font-medium text-white/85">
                                Add {formatPrice(shortfall)} more gear
                              </span>
                            </div>
                          )}

                          {isSelected ? (
                            <div className="absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-pill bg-success px-2.5 py-0.5 text-[11px] font-bold text-[#0B0D12] shadow-sm">
                              <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                              Claimed
                            </div>
                          ) : (
                            isTestUnlocked && (
                              <div className="absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-pill bg-signal px-2.5 py-0.5 text-[11px] font-bold text-[#0B0D12] shadow-sm">
                                Test Unlocked
                              </div>
                            )
                          )}
                        </div>

                        {/* Card Details */}
                        <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <Badge tone="signal">{game.platform}</Badge>
                              <Badge
                                tone={
                                  game.tier === 3
                                    ? 'accent'
                                    : game.tier === 2
                                      ? 'primary'
                                      : 'neutral'
                                }
                              >
                                Tier {game.tier}
                              </Badge>
                            </div>

                            <div>
                              <h3 className="font-heading text-base font-bold leading-snug text-text">
                                {game.title}
                              </h3>
                              <p className="text-xs text-text-muted">{game.genre}</p>
                            </div>

                            {game.description && (
                              <p className="line-clamp-2 text-xs leading-relaxed text-text-muted">
                                {game.description}
                              </p>
                            )}

                            {isSelected && (
                              <div className="flex items-center gap-1.5 rounded-control border border-success/40 bg-success/10 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-success-text">
                                <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Demo Key: {buildDemoKeyCode(game.id)}</span>
                              </div>
                            )}
                          </div>

                          {/* Price + Select/Swap/Remove Controls */}
                          <div className="space-y-2.5 border-t border-border/70 pt-3">
                            <div className="flex items-baseline justify-between gap-2">
                              <div className="flex items-baseline gap-2">
                                <span className="font-mono text-sm font-bold text-success-text">
                                  NPR 0
                                </span>
                                <span className="font-mono text-xs text-text-muted line-through">
                                  {formatPrice(game.regularPrice)}
                                </span>
                              </div>
                              <span className="text-[11px] font-medium text-text-muted">
                                Digital Key
                              </span>
                            </div>

                            {isSelected ? (
                              <Button
                                variant="danger"
                                size="sm"
                                fullWidth
                                onClick={() => removeFreeGame(game.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Remove Pick
                              </Button>
                            ) : !isEligible ? (
                              <button
                                type="button"
                                disabled
                                className="inline-flex min-h-[38px] w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-semibold text-text-muted opacity-70"
                              >
                                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                Locked · {formatPrice(requiredSpend)}+
                              </button>
                            ) : swapTargetGame ? (
                              <Button
                                variant={canSwapWithTarget ? 'signal' : 'secondary'}
                                size="sm"
                                fullWidth
                                disabled={!canSwapWithTarget}
                                onClick={() => handleSelectOrSwap(game, swapTargetGame.id)}
                              >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                {canSwapWithTarget
                                  ? `Swap for ${swapTargetGame.title}`
                                  : `Exceeds ${formatPrice(tierStatus.maxRewardValue)} Cap`}
                              </Button>
                            ) : canPickDirect ? (
                              <Button
                                variant="primary"
                                size="sm"
                                fullWidth
                                onClick={() => handleSelectOrSwap(game)}
                              >
                                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Select Free Game
                              </Button>
                            ) : selectedFreeGames.length === 1 ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                fullWidth
                                onClick={() => handleSelectOrSwap(game, selectedFreeGames[0].id)}
                              >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                Swap With Current Pick
                              </Button>
                            ) : (
                              <div className="space-y-1.5">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  fullWidth
                                  onClick={() => handleSelectOrSwap(game)}
                                >
                                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                  {isShowingSlotPicker ? 'Cancel Swap' : 'Swap With a Pick'}
                                </Button>
                                {isShowingSlotPicker && (
                                  <div className="grid gap-1 rounded-control border border-border bg-surface p-1.5">
                                    {selectedFreeGames.map((picked) => {
                                      const nextTotalAfterReplace =
                                        freeGamesValue -
                                        Math.max(0, Number(picked.regularPrice) || 0) +
                                        gamePrice;
                                      const canReplace =
                                        tierStatus.maxRewardValue <= 0 ||
                                        nextTotalAfterReplace <= tierStatus.maxRewardValue;

                                      return (
                                        <button
                                          key={picked.id}
                                          type="button"
                                          disabled={!canReplace}
                                          onClick={() => handleSelectOrSwap(game, picked.id)}
                                          className="truncate rounded px-2 py-1 text-left text-[11px] font-medium text-text hover:bg-primary/15 hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                          Replace {picked.title} (
                                          {canReplace
                                            ? formatPrice(picked.regularPrice)
                                            : 'Over Cap'}
                                          )
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sticky Modal Footer */}
            <div
              ref={(el) => {
                tourRefs.current.footer = el;
              }}
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-2/60 px-5 py-3.5"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
                <Sparkles className="h-4 w-4 text-signal-text" aria-hidden="true" />
                {selectedFreeGames.length > 0 ? (
                  <span>
                    Claimed <strong className="text-text">{selectedFreeGames.length}</strong> free{' '}
                    {selectedFreeGames.length === 1 ? 'game' : 'games'} worth{' '}
                    <strong className="font-mono text-success-text">
                      {formatPrice(freeGamesValue)}
                    </strong>{' '}
                    at <strong className="font-mono text-text">NPR 0</strong>
                    {tierStatus.maxPicks === null && remainingBudget > 0
                      ? ` · ${formatPrice(remainingBudget)} budget left`
                      : ''}
                  </span>
                ) : tierStatus.activeTier > 0 ? (
                  <span>
                    {tierStatus.maxPicks === 1 ? (
                      <>
                        You have <strong className="text-text">1</strong> free game pick (up to{' '}
                        <strong className="font-mono text-text">
                          {formatPrice(tierStatus.maxRewardValue)}
                        </strong>
                        ) ready!
                      </>
                    ) : (
                      <>
                        You have{' '}
                        <strong className="font-mono text-text">
                          {formatPrice(tierStatus.maxRewardValue)}
                        </strong>{' '}
                        free game budget ready to claim!
                      </>
                    )}
                  </span>
                ) : (
                  <span>
                    Add gear worth <strong className="font-mono text-text">NPR 2,500+</strong> to
                    unlock free games, or try Hollow Knight free above.
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={ROUTE_PATHS.PLAY_GAME}
                  onClick={() => {
                    handleClose();
                    closeDrawer();
                  }}
                >
                  <Button variant="secondary" size="sm">
                    Have a Key? Play Now
                  </Button>
                </Link>
                {tierStatus.activeTier < 3 && (
                  <Link
                    to={ROUTE_PATHS.PRODUCTS}
                    onClick={() => {
                      handleClose();
                      closeDrawer();
                    }}
                  >
                    <Button variant="secondary" size="sm">
                      Shop Gear to Unlock More
                    </Button>
                  </Link>
                )}
                <Button variant="primary" size="sm" onClick={handleClose}>
                  Done
                </Button>
              </div>
            </div>

            {/* Spotlight & Floating Pointer Popover Guided Tour (matching reference screenshots) */}
            {activeTour && spotlightGeom && (
              <div
                role="region"
                aria-label="Interactive Guided Tour"
                className="pointer-events-auto absolute inset-0 z-30 overflow-hidden"
                onClick={(event) => event.stopPropagation()}
              >
                {spotlightGeom.hasCutout ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute rounded-xl ring-2 ring-white/95 transition-[top,left,width,height] duration-200 ease-out"
                    style={{
                      top: `${spotlightGeom.top}px`,
                      left: `${spotlightGeom.left}px`,
                      width: `${spotlightGeom.width}px`,
                      height: `${spotlightGeom.height}px`,
                      boxShadow: '0 0 0 9999px rgba(10, 14, 24, 0.72)',
                    }}
                  />
                ) : (
                  <div aria-hidden="true" className="absolute inset-0 bg-[#0A0E18]/72" />
                )}

                {/* Crisp White Floating Popover Card with Pointer Arrow */}
                <div
                  className="absolute rounded-2xl border border-slate-200 border-t-[3px] border-t-amber-400 bg-white p-4 text-[#11141B] shadow-[0_20px_50px_rgba(0,0,0,0.45)] transition-[top,left] duration-200 ease-out"
                  style={{
                    top: `${spotlightGeom.popoverTop}px`,
                    left: `${spotlightGeom.popoverLeft}px`,
                    width: `${spotlightGeom.popoverWidth}px`,
                  }}
                >
                  {/* Pointer Arrow Triangle */}
                  {spotlightGeom.placement === 'below' ? (
                    <span
                      aria-hidden="true"
                      className="absolute -top-2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-l border-t border-amber-400 bg-white"
                      style={{ left: `${spotlightGeom.arrowOffset}px` }}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b border-r border-slate-200 bg-white"
                      style={{ left: `${spotlightGeom.arrowOffset}px` }}
                    />
                  )}

                  <div className="space-y-1.5">
                    <h3 className="font-heading text-base font-bold text-[#11141B]">
                      {activeTour.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#4B5563]">{activeTour.body}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-600">
                      {tourStep + 1} of {GUIDED_TOUR_STEPS.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleFinishModalTour}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-slate-50"
                      >
                        Skip
                      </button>
                      <button
                        type="button"
                        onClick={handleNextModalTourStep}
                        className="rounded-lg bg-[#111827] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1F2937]"
                      >
                        {tourStep >= GUIDED_TOUR_STEPS.length - 1 ? 'Done' : 'Next'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
