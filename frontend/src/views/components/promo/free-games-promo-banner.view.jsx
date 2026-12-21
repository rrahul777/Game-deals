/**
 * @file src/views/components/promo/free-games-promo-banner.view.jsx
 * @description Storefront promotional banner highlighting the 3-tier Spend & Unlock Free Games offer across Home and Shop views with animated 3D gift boxes, orbital ring, and % coupon stage.
 * @layer View
 * @usedBy HomePage and ProductListingPage.
 */

import {
  ArrowRight,
  Check,
  CheckCircle2,
  Crown,
  Gamepad2,
  Gem,
  Gift,
  List,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useCartController, useFreeGamesPromotion } from '../../../controllers/cart.controller.js';
import { COOKIE_KEYS, getCookie, setCookie } from '../../../utils/cookie.util.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Reveal } from '../common/reveal.view.jsx';
import { FreeGamesGiftStage } from './free-games-gift-stage.view.jsx';

const TIER_COPY_MAP = {
  1: { title: '1 Free Game (Up to Rs. 600)', subtitle: 'Spend NPR 2,500+' },
  2: { title: 'Free Games Up to Rs. 2,000', subtitle: 'Spend NPR 5,000+' },
  3: { title: 'Free Games Up to Rs. 3,500', subtitle: 'Spend NPR 10,000+' },
};

const PROMO_BANNER_TOUR_STEPS = [
  {
    target: 'banner',
    title: 'Step 1: Spend & Unlock Free Games',
    body: 'Add gaming gear worth NPR 2,500+ (up to Rs. 600), 5,000+ (up to Rs. 2,000), or 10,000+ (up to Rs. 3,500) to unlock free games.',
  },
  {
    target: 'select-free-game',
    title: 'How to Use "Select Free Game"',
    body: 'Click "Select Free Game" to pick unlocked games at NPR 0. After checkout, our owner sends your key so you can enter it on /play and play right in your browser.',
  },
  {
    target: 'tiers',
    title: 'Track Your Unlocked Spend Tier',
    body: 'Click any Tier card below to claim free games for your spend level, or open Play Games (/play) once the owner sends your key.',
  },
];

const TIER_THEME_MAP = {
  1: {
    Icon: Crown,
    titleTextClass: 'text-[#34D399]',
    unlockedBadgeClass: 'bg-[#22C55E] text-[#052E16]',
    cardActiveClass:
      'border-[#22C55E]/75 bg-gradient-to-br from-[#0A2920]/95 via-[#0B1C24]/90 to-[#0B1120]/95 shadow-[0_0_28px_-8px_rgba(34,197,94,0.5)]',
    cardIdleClass:
      'border-[#22C55E]/35 bg-[#09151B]/85 hover:border-[#22C55E]/75 hover:bg-[#0B1E23]/90',
    tileClass:
      'border-[#22C55E]/40 bg-gradient-to-br from-[#0B2E22] to-[#08151B] shadow-[inset_0_0_18px_rgba(34,197,94,0.18)]',
    gamepadColor: '#34D399',
    gamepadGlow: 'rgba(52, 211, 153, 0.55)',
  },
  2: {
    Icon: Star,
    titleTextClass: 'text-[#38BDF8]',
    unlockedBadgeClass: 'bg-[#38BDF8] text-[#051B2E]',
    cardActiveClass:
      'border-[#38BDF8]/75 bg-gradient-to-br from-[#0B233D]/95 via-[#0C192E]/90 to-[#0B1020]/95 shadow-[0_0_28px_-8px_rgba(56,189,248,0.5)]',
    cardIdleClass:
      'border-[#38BDF8]/35 bg-[#0A1324]/85 hover:border-[#38BDF8]/75 hover:bg-[#0D1A30]/90',
    tileClass:
      'border-[#38BDF8]/40 bg-gradient-to-br from-[#0B233D] to-[#081322] shadow-[inset_0_0_18px_rgba(56,189,248,0.18)]',
    gamepadColor: '#38BDF8',
    gamepadGlow: 'rgba(56, 189, 248, 0.55)',
  },
  3: {
    Icon: Gem,
    titleTextClass: 'text-[#C084FC]',
    unlockedBadgeClass: 'bg-[#A855F7] text-white',
    cardActiveClass:
      'border-[#A855F7]/80 bg-gradient-to-br from-[#23144D]/95 via-[#171036]/90 to-[#0B0E1E]/95 shadow-[0_0_28px_-8px_rgba(168,85,247,0.52)]',
    cardIdleClass:
      'border-[#8B5CF6]/40 bg-[#120F2A]/85 hover:border-[#A855F7]/80 hover:bg-[#19133B]/90',
    tileClass:
      'border-[#A855F7]/45 bg-gradient-to-br from-[#24144D] to-[#110C26] shadow-[inset_0_0_18px_rgba(168,85,247,0.22)]',
    gamepadColor: '#A855F7',
    gamepadGlow: 'rgba(168, 85, 247, 0.55)',
  },
};

/**
 * Renders the glowing neon gamepad tile inside each interactive tier card.
 * @param {{ color: string, glow: string, tileClass: string }} props - Tier visual styling tokens.
 * @returns {JSX.Element} Glowing controller icon tile.
 */
function NeonGamepadTile({ color, glow, tileClass }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 sm:h-12 sm:w-12 ${tileClass}`}
    >
      <svg
        viewBox="0 0 48 34"
        className="h-6 w-7 sm:h-7 sm:w-8"
        fill="none"
        style={{ filter: `drop-shadow(0 0 6px ${glow})` }}
      >
        <path
          d="M14.5 6.5H33.5C38.8 6.5 42.6 10.7 43.9 17.5L45.1 24C45.8 27.4 43.1 30.2 39.8 29.5C37.7 29.1 35.9 27.4 34.4 25.1C33.1 23.1 31.3 22 29.1 22H18.9C16.7 22 14.9 23.1 13.6 25.1C12.1 27.4 10.3 29.1 8.2 29.5C4.9 30.2 2.2 27.4 2.9 24L4.1 17.5C5.4 10.7 9.2 6.5 14.5 6.5Z"
          fill={color}
          fillOpacity="0.12"
          stroke={color}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M13 13V18.5M10.25 15.75H15.75"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="32.2" cy="13.8" r="1.4" fill={color} />
        <circle cx="36.2" cy="15.8" r="1.4" fill={color} />
        <circle cx="32.2" cy="17.8" r="1.4" fill={color} />
      </svg>
    </span>
  );
}

/**
 * Renders the tiered "Spend & Unlock Free Digital Games" promo banner for Home or Shop pages.
 * @param {object} props - Component props.
 * @param {'home'|'shop'} [props.variant='home'] - Layout density preset.
 * @returns {JSX.Element} Promotional storefront banner.
 */
export function FreeGamesPromoBanner({ variant = 'home' }) {
  const bannerRef = useRef(null);
  const rafRef = useRef(null);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const pointerCurrRef = useRef({ x: 0, y: 0 });

  const openFreeGameModal = useCartController((s) => s.openFreeGameModal);
  const isFreeGameModalOpen = useCartController((s) => s.isFreeGameModalOpen);
  const openLineupIntro = useCartController((s) => s.openLineupIntro);
  const startGuidedTour = useCartController((s) => s.startGuidedTour);
  const isLineupIntroOpen = useCartController((s) => s.isLineupIntroOpen);

  // Cookie-based visitor tour state (no extra Guided Tour button rendered in Spend & Unlock section)
  const [bannerTourOpen, setBannerTourOpen] = useState(
    () => variant === 'home' && getCookie(COOKIE_KEYS.PROMO_TOUR_DONE) !== '1'
  );
  const [bannerTourStep, setBannerTourStep] = useState(0);

  const finishBannerTour = () => {
    setCookie(COOKIE_KEYS.PROMO_TOUR_DONE, '1', 365);
    setBannerTourOpen(false);
    setBannerTourStep(0);
  };

  const handleOpenSelectFreeGame = () => {
    startGuidedTour();
    openFreeGameModal(null, 'all');
  };

  const {
    tiers,
    paidSubtotal,
    tierStatus,
    selectedFreeGames,
    remainingPicks,
    canPickMore,
    freeGamesValue,
  } = useFreeGamesPromotion();

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stepParallax = () => {
    rafRef.current = null;
    const t = pointerTargetRef.current;
    const c = pointerCurrRef.current;
    c.x += (t.x - c.x) * 0.14;
    c.y += (t.y - c.y) * 0.14;

    if (bannerRef.current) {
      bannerRef.current.style.setProperty('--fg-px', `${c.x.toFixed(2)}px`);
      bannerRef.current.style.setProperty('--fg-py', `${c.y.toFixed(2)}px`);
    }

    if (Math.abs(t.x - c.x) > 0.08 || Math.abs(t.y - c.y) > 0.08) {
      rafRef.current = requestAnimationFrame(stepParallax);
    }
  };

  const scheduleParallax = () => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches) return;
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(stepParallax);
    }
  };

  const handleBannerMouseMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerTargetRef.current = { x: nx * 16, y: ny * 10 };
    scheduleParallax();
  };

  const handleBannerMouseLeave = () => {
    pointerTargetRef.current = { x: 0, y: 0 };
    scheduleParallax();
  };

  const handleOpenLineup = (filterTier = 'all') => {
    if (filterTier === 'all') {
      openLineupIntro();
      return;
    }
    openFreeGameModal(null, filterTier);
  };

  if (variant === 'shop') {
    return (
      <div
        className="dt-card relative mb-6 overflow-hidden border-signal/35 bg-surface p-4 sm:p-5"
        aria-label="Free games tiered promotion"
      >
        <div
          aria-hidden="true"
          className="dt-deal-gradient pointer-events-none absolute inset-x-0 top-0 h-1"
        />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="signal" className="font-semibold">
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                FREE GAMES ON GEAR ORDERS
              </Badge>
              {tierStatus.activeTier > 0 ? (
                <Badge tone="success">
                  {tierStatus.maxPicks === 1
                    ? `Tier 1 Unlocked · ${selectedFreeGames.length}/1 Claimed`
                    : `Tier ${tierStatus.activeTier} Unlocked · ${formatPrice(freeGamesValue)}/${formatPrice(tierStatus.maxRewardValue)}`}
                </Badge>
              ) : tierStatus.hasTestUnlock ? (
                <Badge tone="signal">Test Game Unlocked: Hollow Knight</Badge>
              ) : paidSubtotal > 0 ? (
                <span className="font-mono text-xs text-warning-text">
                  Add {formatPrice(tierStatus.amountToNextTier)} for Tier 1
                </span>
              ) : null}
            </div>
            <p className="text-xs font-medium text-text sm:text-sm">
              Spend <span className="font-mono font-bold text-primary-text">NPR 2,500+</span> for 1
              Free Game (up to Rs. 600) •{' '}
              <span className="font-mono font-bold text-signal-text">NPR 5,000+</span> for Free
              Games up to Rs. 2,000 •{' '}
              <span className="font-mono font-bold text-accent-text">NPR 10,000+</span> for Free
              Games up to Rs. 3,500
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant={canPickMore ? 'primary' : 'accent'}
              size="sm"
              onClick={handleOpenSelectFreeGame}
            >
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              {canPickMore && tierStatus.maxPicks === 1
                ? `Select Free Game (${remainingPicks})`
                : 'Select Free Game'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleOpenLineup('all')}>
              <List className="h-4 w-4" aria-hidden="true" />
              Preview Free Game Lineup
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const selectButtonLabel =
    tierStatus.activeTier > 0
      ? tierStatus.maxPicks === 1
        ? remainingPicks > 0
          ? `Select Free Game (${remainingPicks})`
          : `Select Free Game (${selectedFreeGames.length}/1)`
        : selectedFreeGames.length > 0
          ? `Select Free Game (${selectedFreeGames.length})`
          : 'Select Free Game'
      : remainingPicks > 0
        ? `Select Free Game (${remainingPicks})`
        : 'Select Free Game';

  const modalBlockingTour = isFreeGameModalOpen || isLineupIntroOpen;
  const activeBannerTour =
    bannerTourOpen && !modalBlockingTour ? PROMO_BANNER_TOUR_STEPS[bannerTourStep] : null;

  return (
    <section id="free-games-promo" data-pause-offscreen className="py-5 md:py-6">
      <div className="dt-container">
        <Reveal index={0}>
          <div
            ref={bannerRef}
            data-scroll-band
            data-spotlight
            onMouseMove={handleBannerMouseMove}
            onMouseLeave={handleBannerMouseLeave}
            className="dt-spotlight-surface relative overflow-hidden rounded-[20px] border border-[#6D4AFF]/40 bg-[#080B18] p-4 text-white shadow-[0_20px_50px_-20px_rgba(109,74,255,0.45)] sm:p-5 lg:p-6"
            style={{
              background:
                'radial-gradient(circle at 86% 42%, rgba(124, 58, 237, 0.44) 0%, rgba(59, 29, 142, 0.24) 36%, rgba(8, 11, 24, 0) 68%), radial-gradient(circle at 88% 88%, rgba(139, 92, 246, 0.34) 0%, rgba(17, 14, 42, 0) 52%), linear-gradient(115deg, #070A15 0%, #0D1025 48%, #1E1348 82%, #311773 100%)',
            }}
          >
            {/* Subtle Cosmic Violet Corner Glows (zero-blur radial gradients) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 -top-14 h-64 w-64 rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(124, 92, 255, 0.28) 0%, transparent 70%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-14 right-8 h-56 w-56 rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(168, 85, 247, 0.22) 0%, transparent 70%)',
              }}
            />

            <div className="relative space-y-4">
              {/* Upper Stage: Badges + Headline/Copy + Action Buttons + Compact 3D Gift Scene */}
              <div className="relative flex flex-col gap-3.5 lg:min-h-[176px]">
                {/* Top Row: Inline Status Badges + Right Action Buttons */}
                <div className="relative z-30 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7C5CFF]/55 bg-[#1B1540]/85 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#ECE9FF]">
                      <Gift className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
                      FREE DIGITAL GAMES
                    </span>

                    {tierStatus.activeTier > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#22C55E]/55 bg-[#0D2B22]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#4ADE80]">
                        <CheckCircle2 className="h-3 w-3 text-[#22C55E]" aria-hidden="true" />
                        {tierStatus.maxPicks === 1
                          ? `Tier 1 (${selectedFreeGames.length}/1 claimed)`
                          : `Tier ${tierStatus.activeTier} (${formatPrice(freeGamesValue)}/${formatPrice(tierStatus.maxRewardValue)})`}
                      </span>
                    ) : tierStatus.hasTestUnlock ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#22D3EE]/55 bg-[#0D2338]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#67E8F9]">
                        <Sparkles className="h-3 w-3 text-[#22D3EE]" aria-hidden="true" />
                        Test: Hollow Knight Free
                      </span>
                    ) : paidSubtotal > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/55 bg-[#2B1D0B]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#FCD34D]">
                        <Sparkles className="h-3 w-3 text-[#FBBF24]" aria-hidden="true" />
                        Add {formatPrice(tierStatus.amountToNextTier)} for Tier 1
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#22D3EE]/45 bg-[#0D2036]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#67E8F9]">
                        <Sparkles className="h-3 w-3 text-[#22D3EE]" aria-hidden="true" />
                        Up to NPR 3,500 Free
                      </span>
                    )}
                  </div>

                  {/* Top-Right Compact Action Pill Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                    <button
                      type="button"
                      onClick={handleOpenSelectFreeGame}
                      className={`dt-btn-sweep group inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-gradient-to-r from-[#7C5CFF] via-[#5E7BFF] to-[#22D3EE] px-3 py-1.5 text-[11px] font-bold text-white shadow-[0_6px_18px_-4px_rgba(94,123,255,0.55)] transition-all duration-200 hover:scale-[1.03] hover:brightness-110 active:scale-95 sm:text-xs ${
                        activeBannerTour?.target === 'select-free-game'
                          ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-[#0B0E1D]'
                          : ''
                      }`}
                    >
                      <Gamepad2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{selectButtonLabel}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenLineup('all')}
                      className="group inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-[#12162A]/90 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm transition-all duration-200 hover:scale-[1.02] hover:border-[#7C5CFF]/65 hover:bg-[#191E38] active:scale-95 sm:text-xs"
                    >
                      <List className="h-3.5 w-3.5 shrink-0 text-[#C4B5FD]" aria-hidden="true" />
                      <span>Preview Free Game Lineup</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {/* Compact Headline & Concise Subtitle */}
                <div className="relative z-20 max-w-sm space-y-1.5 lg:max-w-[400px]">
                  <h2 className="font-heading text-xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-2xl lg:text-[26px] xl:text-[30px]">
                    Spend &amp; Unlock{' '}
                    <span className="bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#7C5CFF] bg-clip-text text-transparent">
                      Free
                    </span>
                    <span className="block bg-gradient-to-r from-[#7C5CFF] via-[#4F8BFF] to-[#22D3EE] bg-clip-text text-transparent">
                      Digital Games
                    </span>
                  </h2>
                  <p className="text-xs leading-snug text-[#CBD5E1] sm:text-[13px]">
                    Buy gear, unlock free digital games.
                  </p>
                </div>

                {/* Compact Animated 3D Gift Boxes, Orbital Halo Ring & % Coupon Ticket */}
                <div className="relative z-10 mx-auto h-[145px] w-full max-w-[270px] sm:h-[165px] sm:max-w-[310px] lg:pointer-events-none lg:absolute lg:-right-2 lg:top-5 lg:mx-0 lg:h-[188px] lg:w-[305px] lg:max-w-none xl:top-3 xl:h-[205px] xl:w-[340px]">
                  <FreeGamesGiftStage />
                </div>
              </div>

              {/* Automatic First-Visit / Replayed Guided Tour Card inside Spend & Unlock Banner */}
              {activeBannerTour && (
                <div
                  role="region"
                  aria-label="Spend and Unlock Guided Tour"
                  className="relative z-30 rounded-[14px] border border-amber-400/75 bg-[#12162A]/95 p-3.5 text-white shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-md"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Quick Store Tour · {bannerTourStep + 1} of {PROMO_BANNER_TOUR_STEPS.length}
                      </p>
                      <h3 className="font-heading text-sm font-bold text-white sm:text-base">
                        {activeBannerTour.title}
                      </h3>
                      <p className="max-w-2xl text-xs leading-relaxed text-[#CBD5E1]">
                        {activeBannerTour.body}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={finishBannerTour}
                      aria-label="Close Spend and Unlock Tour"
                      className="rounded p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={finishBannerTour}
                      className="rounded-lg border border-white/20 px-3 py-1 text-xs font-semibold text-[#E2E8F0] hover:bg-white/10"
                    >
                      Skip Tour
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (bannerTourStep >= PROMO_BANNER_TOUR_STEPS.length - 1) {
                          finishBannerTour();
                        } else {
                          setBannerTourStep((s) => s + 1);
                        }
                      }}
                      className="rounded-lg bg-amber-400 px-3.5 py-1 text-xs font-bold text-[#0B0D12] hover:bg-amber-300"
                    >
                      {bannerTourStep >= PROMO_BANNER_TOUR_STEPS.length - 1 ? 'Got It' : 'Next Tip'}
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Interactive 3-Tier Cards Row */}
              <div
                className={`relative z-20 grid gap-2.5 md:grid-cols-3 ${
                  activeBannerTour?.target === 'tiers'
                    ? 'rounded-[16px] ring-2 ring-amber-300 ring-offset-2 ring-offset-[#0B0E1D]'
                    : ''
                }`}
              >
                {tiers.map((tier) => {
                  const isUnlocked = paidSubtotal >= tier.minSpend;
                  const isCurrentTier = tierStatus.activeTier === tier.tier;
                  const theme = TIER_THEME_MAP[tier.tier] || TIER_THEME_MAP[1];
                  const copy = TIER_COPY_MAP[tier.tier] || {
                    title: tier.rewardSummary,
                    subtitle: tier.badgeText,
                  };
                  const TierIcon = theme.Icon;

                  return (
                    <button
                      key={tier.id}
                      type="button"
                      data-scroll-card
                      onClick={() => handleOpenLineup(tier.tier)}
                      className={`group flex flex-col gap-2 rounded-[14px] border p-3 text-left backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 sm:p-3.5 ${
                        isCurrentTier || isUnlocked ? theme.cardActiveClass : theme.cardIdleClass
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider ${theme.titleTextClass}`}
                        >
                          <TierIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {tier.name} · {tier.badgeText}
                        </span>

                        {isUnlocked && (
                          <span
                            className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm ${theme.unlockedBadgeClass}`}
                          >
                            Unlocked
                            <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5">
                        <NeonGamepadTile
                          color={theme.gamepadColor}
                          glow={theme.gamepadGlow}
                          tileClass={theme.tileClass}
                        />

                        <div className="min-w-0">
                          <p className="truncate font-heading text-xs font-bold leading-snug text-white sm:text-sm">
                            {copy.title}
                          </p>
                          <p className="truncate text-[11px] text-[#94A3B8]">{copy.subtitle}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
