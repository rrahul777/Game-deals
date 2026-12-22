/**
 * @file src/views/components/promo/free-games-milestone-bar.view.jsx
 * @description Interactive Cart Milestone Progress Bar showing NPR 2,500 / 5,000 / 10,000 thresholds, reward budget guidance, and Free Game picker trigger.
 * @layer View
 * @usedBy CartDrawerView, CartPage, and CheckoutPage.
 */

import { AlertTriangle, Check, Gamepad2, Gift, Sparkles, X } from 'lucide-react';
import { useCartController, useFreeGamesPromotion } from '../../../controllers/cart.controller.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the interactive Free Games spend milestone bar with dynamic guidance and notice alerts.
 * @param {object} props - Component props.
 * @param {boolean} [props.compact=false] - Compact layout preset for CartDrawer or Checkout sidebar.
 * @returns {JSX.Element} Milestone progress panel.
 */
export function FreeGamesMilestoneBar({ compact = false }) {
  const openFreeGameModal = useCartController((s) => s.openFreeGameModal);
  const dismissFreeGameNotice = useCartController((s) => s.dismissFreeGameNotice);

  const {
    paidSubtotal,
    tierStatus,
    selectedFreeGames,
    remainingPicks,
    canPickMore,
    remainingBudget,
    freeGamesValue,
    freeGameNotice,
  } = useFreeGamesPromotion();

  const {
    activeTier,
    maxPicks,
    maxRewardValue,
    nextTier,
    amountToNextTier,
    progressPercent,
    milestones,
    hasTestUnlock,
  } = tierStatus;

  const getGuidanceCopy = () => {
    if (activeTier === 0 && hasTestUnlock) {
      return remainingPicks > 0
        ? 'Test Unlock Ready! Claim Hollow Knight Free'
        : 'Test Game Claimed (1/1) · Add gear to unlock all tiers';
    }
    if (activeTier === 0) {
      return `Add ${formatPrice(amountToNextTier)} more to unlock 1 Free Game (up to NPR 600)!`;
    }
    if (maxPicks === 1) {
      return remainingPicks > 0
        ? `Tier ${activeTier} Unlocked! Choose your 1 Free Game (up to ${formatPrice(maxRewardValue)})`
        : `Tier ${activeTier} Unlocked · 1/1 Free Game Claimed`;
    }
    if (selectedFreeGames.length === 0) {
      return `Tier ${activeTier} Unlocked! Choose Free Games up to ${formatPrice(maxRewardValue)}`;
    }
    if (canPickMore && remainingBudget > 0) {
      return `Tier ${activeTier} Unlocked · ${selectedFreeGames.length} claimed (${formatPrice(remainingBudget)} budget left)`;
    }
    return `Tier ${activeTier} Unlocked · ${selectedFreeGames.length} claimed (${formatPrice(freeGamesValue)}/${formatPrice(maxRewardValue)})`;
  };

  return (
    <section
      aria-label="Free games spend milestone progress"
      className={`rounded-card border border-border bg-surface-2/65 ${
        compact ? 'space-y-3 p-3.5' : 'space-y-4 p-5'
      }`}
    >
      {/* Automatic Tier Adjustment or Unlock Notification Banner */}
      {freeGameNotice && (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-control border px-3 py-2.5 text-xs ${
            freeGameNotice.type === 'warning'
              ? 'border-warning/50 bg-warning/10 text-warning-text'
              : 'border-success/50 bg-success/10 text-success-text'
          }`}
        >
          {freeGameNotice.type === 'warning' ? (
            <Icon icon={AlertTriangle} size="dense" className="mt-0.5 shrink-0" />
          ) : (
            <Icon icon={Sparkles} size="dense" className="mt-0.5 shrink-0" />
          )}
          <p className="flex-1 leading-relaxed text-text">{freeGameNotice.message}</p>
          <button
            type="button"
            onClick={dismissFreeGameNotice}
            aria-label="Dismiss reward update"
            className="rounded-control p-0.5 text-text-muted hover:text-text"
          >
            <Icon icon={X} size={14} />
          </button>
        </div>
      )}

      {/* Top Row: Title + Paid Subtotal / Tier Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary-text">
            <Icon icon={Gift} size="dense" />
          </span>
          <div>
            <p className="font-heading text-xs font-bold uppercase tracking-wider text-text sm:text-sm">
              Free Game Rewards
            </p>
            <p className="font-mono text-[11px] text-text-muted">
              Gear Spend:{' '}
              <span className="font-semibold text-text">{formatPrice(paidSubtotal)}</span>
            </p>
          </div>
        </div>

        {activeTier > 0 ? (
          <Badge tone="success">
            {maxPicks === 1
              ? `Tier 1 · ${selectedFreeGames.length}/1 Picked`
              : `Tier ${activeTier} · ${formatPrice(freeGamesValue)}/${formatPrice(maxRewardValue)}`}
          </Badge>
        ) : hasTestUnlock ? (
          <Badge tone="signal">
            Test Mode · {selectedFreeGames.length}/{maxPicks} Picked
          </Badge>
        ) : (
          <Badge tone="neutral">Tier 0 · Locked</Badge>
        )}
      </div>

      {/* Milestone Progress Track + Markers */}
      <div className="space-y-2 pt-1">
        <div className="relative h-3 w-full rounded-pill border border-border bg-surface">
          <div
            role="progressbar"
            aria-label="Spend progress toward free games"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPercent)}
            className="dt-deal-gradient h-full rounded-pill transition-[width] duration-300 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
          />

          {milestones.map((milestone, idx) => {
            const isLast = idx === milestones.length - 1;
            const leftStyle = isLast ? 'calc(100% - 10px)' : `${milestone.positionPercent}%`;
            const translateClass = isLast ? '-translate-x-1/2' : '-translate-x-1/2';

            return (
              <button
                key={milestone.tier}
                type="button"
                onClick={() => openFreeGameModal(null, milestone.tier)}
                title={`View Tier ${milestone.tier} games (${formatPrice(milestone.minSpend)}+)`}
                aria-label={`Tier ${milestone.tier} milestone at ${formatPrice(milestone.minSpend)}`}
                style={{ left: leftStyle }}
                className={`absolute top-1/2 flex h-5 w-5 -translate-y-1/2 ${translateClass} items-center justify-center rounded-full border text-[10px] font-bold transition-transform hover:scale-110 ${
                  milestone.unlocked
                    ? 'border-success bg-success text-[#0B0D12] shadow-sm'
                    : 'border-border bg-surface-2 text-text-muted hover:border-primary'
                }`}
              >
                {milestone.unlocked ? (
                  <Icon icon={Check} size={12} strokeWidth={2.5} />
                ) : (
                  milestone.tier
                )}
              </button>
            );
          })}
        </div>

        {/* Aligned Milestone Labels */}
        <div className="grid grid-cols-3 gap-1 text-[10px] sm:text-[11px]">
          {milestones.map((milestone) => (
            <button
              key={milestone.tier}
              type="button"
              onClick={() => openFreeGameModal(null, milestone.tier)}
              className={`rounded-control px-1 py-0.5 text-center transition-colors hover:bg-surface ${
                milestone.unlocked ? 'font-semibold text-success-text' : 'text-text-muted'
              }`}
            >
              <span className="block font-mono">{formatPrice(milestone.minSpend)}</span>
              <span className="block truncate opacity-85">
                {milestone.tier === 1
                  ? '1 Game ≤600'
                  : milestone.tier === 2
                    ? 'Up to 2,000'
                    : 'Up to 3,500'}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Guidance & Action Button */}
      <div className="flex flex-col gap-2.5 border-t border-border/70 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <p
            className={`text-xs font-semibold sm:text-sm ${
              activeTier > 0 || hasTestUnlock ? 'text-success-text' : 'text-text'
            }`}
          >
            {getGuidanceCopy()}
          </p>
          {nextTier && (activeTier > 0 || hasTestUnlock) && (
            <p className="text-[11px] text-text-muted">
              Add{' '}
              <span className="font-mono font-semibold text-signal-text">
                {formatPrice(amountToNextTier)}
              </span>{' '}
              more for {nextTier.name}: {nextTier.rewardSummary}
            </p>
          )}
        </div>

        <Button
          variant={remainingPicks > 0 ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => openFreeGameModal(null, 'all')}
          className="shrink-0"
        >
          <Icon icon={Gamepad2} size="dense" />
          {remainingPicks > 0
            ? 'Select Free Game'
            : activeTier > 0 || hasTestUnlock
              ? 'Change / View Picks'
              : 'Preview Free Games'}
        </Button>
      </div>
    </section>
  );
}
