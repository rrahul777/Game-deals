/**
 * @file src/views/components/promo/lineup-intro-modal.view.jsx
 * @description Step 1 Spend & Unlock Free Games overview popup with sidebar navigation, simple easy-to-read guide, mandatory "Understood" checkbox, and gated Next button.
 * @layer View
 * @usedBy MainLayout.
 */

import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  Gamepad2,
  Gift,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useCartController } from '../../../controllers/cart.controller.js';
import { useDialogA11y } from '../../../controllers/use-dialog-a11y.controller.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';

const INTRO_SECTIONS = [
  { id: 'intro-overview', label: '1. What You Get', Icon: Gift },
  { id: 'intro-tiers', label: '2. Spend Levels', Icon: Sparkles },
  { id: 'intro-pick-games', label: '3. How to Pick', Icon: Gamepad2 },
  { id: 'intro-checkout', label: '4. Get Key & Play', Icon: ShieldCheck },
];

/**
 * Renders the fast, lightweight Step 1 Rules & Overview dialog before opening the Free Game Vault & Spotlight Tour.
 * @returns {JSX.Element} Always-mounted Lineup Intro modal.
 */
export function LineupIntroModal() {
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const contentScrollRef = useRef(null);
  const [activeNav, setActiveNav] = useState('intro-overview');

  const isOpen = useCartController((s) => s.isLineupIntroOpen);
  const hasAgreedIntro = useCartController((s) => s.hasAgreedIntro);
  const closeLineupIntro = useCartController((s) => s.closeLineupIntro);
  const setHasAgreedIntro = useCartController((s) => s.setHasAgreedIntro);
  const proceedFromLineupIntro = useCartController((s) => s.proceedFromLineupIntro);

  useDialogA11y({
    isOpen,
    overlayRef,
    panelRef,
    onClose: closeLineupIntro,
  });

  const scrollToTopic = (id) => {
    setActiveNav(id);
    const el = document.getElementById(id);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-3 sm:p-5 ${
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
      aria-label="Spend and Unlock Free Digital Games Guide"
      onClick={closeLineupIntro}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`dt-card flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden border-primary/40 bg-surface shadow-2xl ${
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
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border bg-surface px-5 py-4">
              <div className="space-y-1">
                <Badge tone="signal">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Quick Guide · Easy to Read
                </Badge>
                <h2 className="font-heading text-xl font-bold text-text sm:text-2xl">
                  Spend &amp; Unlock Free Digital Games
                </h2>
                <p className="text-xs text-text-muted">
                  Read these 4 easy steps, tick the box below, and click Next to see the free games.
                </p>
              </div>
              <button
                type="button"
                onClick={closeLineupIntro}
                aria-label="Close guide modal"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Sidebar + Scrollable Content Body */}
            <div className="grid min-h-0 flex-1 md:grid-cols-[210px_1fr]">
              {/* Sidebar */}
              <aside
                aria-label="Guide sections"
                className="dt-thin-scroll flex gap-1.5 overflow-x-auto border-b border-border bg-surface-2/60 p-3 md:flex-col md:overflow-y-auto md:border-b-0 md:border-r md:p-4"
              >
                <p className="hidden px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-text-muted md:block">
                  Topics
                </p>
                {INTRO_SECTIONS.map(({ id, label, Icon }) => {
                  const active = activeNav === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => scrollToTopic(id)}
                      className={`flex shrink-0 items-center gap-2 rounded-control px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-white shadow-sm'
                          : 'text-text-muted hover:bg-surface hover:text-text'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </aside>

              {/* Simple Easy-Word Details Area */}
              <div
                ref={contentScrollRef}
                className="dt-thin-scroll max-h-[52vh] space-y-4 overflow-y-auto p-5 text-sm leading-relaxed text-text-muted md:max-h-[56vh]"
              >
                <section
                  id="intro-overview"
                  className="space-y-2 rounded-card border border-border bg-surface-2/40 p-4"
                >
                  <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
                    <Gift className="h-4 w-4 text-primary-text" aria-hidden="true" />
                    1. What You Get
                  </h3>
                  <p className="text-xs sm:text-sm">
                    When you buy gaming gear on GAME DEALS, you can pick{' '}
                    <strong className="font-mono text-success-text">FREE Games (NPR 0)</strong> — and
                    even play them right on this website once our owner sends your game key!
                  </p>
                </section>

                <section
                  id="intro-tiers"
                  className="space-y-2.5 rounded-card border border-border bg-surface-2/40 p-4"
                >
                  <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
                    <Sparkles className="h-4 w-4 text-signal-text" aria-hidden="true" />
                    2. How Much to Spend
                  </h3>
                  <div className="grid gap-2 text-xs sm:grid-cols-3">
                    <div className="rounded-control border border-border bg-surface p-3">
                      <p className="font-mono font-bold text-primary-text">NPR 2,500+</p>
                      <p className="mt-1 font-semibold text-text">Level 1</p>
                      <p className="mt-0.5">Pick 1 free game worth up to Rs. 600</p>
                    </div>
                    <div className="rounded-control border border-border bg-surface p-3">
                      <p className="font-mono font-bold text-signal-text">NPR 5,000+</p>
                      <p className="mt-1 font-semibold text-text">Level 2</p>
                      <p className="mt-0.5">Pick 1 or more free games worth up to Rs. 2,000</p>
                    </div>
                    <div className="rounded-control border border-border bg-surface p-3">
                      <p className="font-mono font-bold text-accent-text">NPR 10,000+</p>
                      <p className="mt-1 font-semibold text-text">Level 3</p>
                      <p className="mt-0.5">Pick any free games worth up to Rs. 3,500</p>
                    </div>
                  </div>
                  <p className="text-xs">
                    If you remove items from your cart, your free games update automatically to
                    match your cart total.
                  </p>
                </section>

                <section
                  id="intro-pick-games"
                  className="space-y-2 rounded-card border border-border bg-surface-2/40 p-4"
                >
                  <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
                    <Gamepad2 className="h-4 w-4 text-accent-text" aria-hidden="true" />
                    3. How to Pick &amp; Change Games
                  </h3>
                  <ul className="list-disc space-y-1 pl-5 text-xs sm:text-sm">
                    <li>
                      Click <strong className="text-text">Select Free Game</strong> on any unlocked
                      game to add it to your cart for{' '}
                      <strong className="font-mono text-success-text">NPR 0</strong>.
                    </li>
                    <li>
                      On <strong className="text-text">Level 2 &amp; Level 3</strong>, you can add
                      more than one game as long as the total fits your limit.
                    </li>
                    <li className="flex items-start gap-1.5">
                      <RefreshCw
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal-text"
                        aria-hidden="true"
                      />
                      <span>
                        Want another game? Click <strong className="text-text">Swap</strong> or{' '}
                        <strong className="text-text">Remove</strong> anytime before checkout.
                      </span>
                    </li>
                  </ul>
                </section>

                <section
                  id="intro-checkout"
                  className="space-y-2 rounded-card border border-border bg-surface-2/40 p-4"
                >
                  <h3 className="flex items-center gap-2 font-heading text-base font-bold text-text">
                    <ShieldCheck className="h-4 w-4 text-success-text" aria-hidden="true" />
                    4. How to Get Your Key &amp; Play
                  </h3>
                  <ol className="list-decimal space-y-1 pl-5 text-xs sm:text-sm">
                    <li>
                      Fill in your delivery details on <strong className="text-text">Checkout</strong>{' '}
                      and click <strong className="text-text">REVIEW ORDER</strong>. Your order
                      creates a private game key.
                    </li>
                    <li>
                      Wait for the store owner to send your game key to your{' '}
                      <strong className="text-text">Email</strong> or{' '}
                      <strong className="text-text">WhatsApp</strong>.
                    </li>
                    <li>
                      Open <strong className="text-text">Play Games (/play)</strong> in the top
                      menu, paste your key, click{' '}
                      <strong className="text-text">Unlock &amp; Play Game</strong>, and start
                      playing!
                    </li>
                  </ol>
                </section>
              </div>
            </div>

            {/* Mandatory Agreement Footer */}
            <div className="flex flex-col gap-3 border-t border-border bg-surface-2/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs font-medium text-text sm:text-sm">
                <input
                  type="checkbox"
                  checked={hasAgreedIntro}
                  onChange={(e) => setHasAgreedIntro(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                />
                <span className="inline-flex items-center gap-1.5">
                  <CheckSquare
                    className="hidden h-4 w-4 text-primary-text sm:inline"
                    aria-hidden="true"
                  />
                  I read and understood how Spend &amp; Unlock Free Digital Games works.
                </span>
              </label>

              <div className="flex shrink-0 items-center justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={closeLineupIntro}>
                  Close
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!hasAgreedIntro}
                  onClick={proceedFromLineupIntro}
                >
                  Next
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
