/**
 * @file frontend/src/views/pages/play-game.page.jsx
 * @description Customer Play Portal (/play) where shoppers enter a store-owner-sent game key to unlock and play their Free Digital Games in-browser.
 * @layer View
 * @usedBy AppRoutes (`/play`).
 */

import { CheckCircle2, Gamepad2, KeyRound, Lock, ShoppingBag, Sparkles, Unlock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ROUTE_PATHS } from '../../constants/route-paths.constant.js';
import { useAuthController } from '../../controllers/auth.controller.js';
import { useToastController } from '../../controllers/toast.controller.js';
import { resolveCartOwnerScope } from '../../services/cart.service.js';
import {
  readUnlockedArcadeGames,
  saveArcadeBestScore,
  verifyAndUnlockGameKey,
} from '../../services/game-key.service.js';
import { Badge } from '../components/common/badge.view.jsx';
import { Button } from '../components/common/button.view.jsx';
import { ArcadeGameCanvas } from '../components/play/arcade-canvas.view.jsx';
import { GameCoverArt } from '../components/promo/game-cover-art.view.jsx';

/**
 * Renders the Free Digital Games Key Redemption & In-Browser Play Portal (`/play`).
 * @returns {JSX.Element} Play Portal page view.
 */
export function PlayGamePage() {
  const [searchParams] = useSearchParams();
  const user = useAuthController((s) => s.user);
  const showToast = useToastController((s) => s.showToast);
  const userScope = resolveCartOwnerScope(user);

  const [keyInput, setKeyInput] = useState(() => searchParams.get('key') || '');
  const [unlockedGames, setUnlockedGames] = useState(() => readUnlockedArcadeGames(userScope));
  const [activeGameId, setActiveGameId] = useState(
    () => readUnlockedArcadeGames(userScope)[0]?.gameId || ''
  );
  const [isVerifying, setIsVerifying] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  useEffect(() => {
    const list = readUnlockedArcadeGames(userScope);
    setUnlockedGames(list);
    setActiveGameId((prev) => (list.some((g) => g.gameId === prev) ? prev : list[0]?.gameId || ''));
  }, [userScope]);

  const handleUnlockKey = useCallback(
    async (rawKeyToTry) => {
      setIsVerifying(true);
      setStatusMessage(null);
      try {
        const { game, unlockedList } = await verifyAndUnlockGameKey(rawKeyToTry, userScope);
        setUnlockedGames(unlockedList);
        setActiveGameId(game.gameId);
        setStatusMessage({
          type: 'success',
          text: `Unlocked ${game.title}! Scroll down and click Start Game to play.`,
        });
        showToast({ message: `Unlocked ${game.title}! Ready to play.`, type: 'success' });
      } catch (err) {
        const text = err?.message || 'Could not verify game key.';
        setStatusMessage({
          type: err?.code === 'KEY_PENDING_OWNER_SEND' ? 'warning' : 'error',
          text,
        });
      } finally {
        setIsVerifying(false);
      }
    },
    [userScope, showToast]
  );

  // Auto-verify if URL includes `?key=GD-...` on arrival
  useEffect(() => {
    const paramKey = searchParams.get('key');
    if (paramKey && paramKey.trim().length >= 6) {
      setKeyInput(paramKey.trim().toUpperCase());
      handleUnlockKey(paramKey);
    }
  }, [searchParams, handleUnlockKey]);

  const activeGame =
    unlockedGames.find((g) => g.gameId === activeGameId) || unlockedGames[0] || null;

  const handleBestScoreUpdate = useCallback(
    (gameId, score) => {
      const updated = saveArcadeBestScore(gameId, score, userScope);
      setUnlockedGames(updated);
    },
    [userScope]
  );

  return (
    <div className="dt-container py-8 md:py-12">
      {/* Header */}
      <div className="mb-8 space-y-2 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="signal">
            <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
            GAME DEALS Play Portal
          </Badge>
          {unlockedGames.length > 0 && (
            <Badge tone="success">
              <Unlock className="h-3 w-3" aria-hidden="true" />
              {unlockedGames.length} Unlocked Game{unlockedGames.length > 1 ? 's' : ''}
            </Badge>
          )}
        </div>
        <h1 className="font-heading text-3xl font-bold text-text md:text-4xl">
          Enter Your Game Key &amp; Play
        </h1>
        <p className="max-w-2xl text-sm text-text-muted">
          Paste the Free Digital Game activation key sent by the GAME DEALS store owner to unlock
          and play your game directly in your browser.
        </p>
      </div>

      {/* Key Redemption Box */}
      <section
        aria-label="Redeem Game Key"
        className="dt-card mb-8 border-primary/40 bg-surface p-5 sm:p-6"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleUnlockKey(keyInput);
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="game-key-input"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted"
            >
              <KeyRound className="h-3.5 w-3.5 text-signal-text" aria-hidden="true" />
              Game Activation Key (Sent by Owner)
            </label>
            <input
              id="game-key-input"
              type="text"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
              placeholder="e.g., GD-HOLL-7A9C2F"
              autoComplete="off"
              className="min-h-[46px] w-full rounded-control border border-border bg-surface-2 px-4 font-mono text-sm font-bold tracking-wider text-text placeholder:font-normal placeholder:tracking-normal placeholder:text-text-muted focus:border-primary focus:outline-none"
            />
          </div>

          <Button type="submit" size="lg" isLoading={isVerifying}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Unlock &amp; Play Game
          </Button>
        </form>

        {statusMessage && (
          <div
            role="status"
            className={`mt-4 flex items-center gap-2 rounded-control border px-3.5 py-2.5 text-xs font-medium ${
              statusMessage.type === 'success'
                ? 'border-success/50 bg-success/10 text-success-text'
                : statusMessage.type === 'warning'
                  ? 'border-warning/50 bg-warning/10 text-warning-text'
                  : 'border-danger/50 bg-danger/10 text-danger-text'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}
      </section>

      {/* Unlocked Library Selector + Active Playable Stage */}
      {unlockedGames.length > 0 ? (
        <div className="space-y-6">
          {/* Library Switcher */}
          <div className="space-y-2.5">
            <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-text-muted">
              Your Unlocked Games ({unlockedGames.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {unlockedGames.map((item) => {
                const isSelected = activeGame?.gameId === item.gameId;
                return (
                  <button
                    key={item.gameId}
                    type="button"
                    onClick={() => setActiveGameId(item.gameId)}
                    className={`flex items-center gap-3 rounded-card border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                        : 'border-border bg-surface hover:border-primary/40'
                    }`}
                  >
                    <GameCoverArt
                      game={{
                        id: item.gameId,
                        title: item.title,
                        genre: item.genre,
                        coverImage: item.coverImage,
                        accentColor: item.accentColor,
                      }}
                      compact
                      className="h-14 w-14 shrink-0 rounded-lg border border-border"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-heading text-sm font-bold text-text">
                        {item.title}
                      </p>
                      <p className="truncate font-mono text-[10px] text-signal-text">
                        {item.keyCode}
                      </p>
                      <p className="font-mono text-[10px] text-text-muted">
                        Best Score: {item.bestScore || 0}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeGame && (
            <ArcadeGameCanvas game={activeGame} onBestScoreChange={handleBestScoreUpdate} />
          )}
        </div>
      ) : (
        <div className="dt-card grid gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-7">
            <Badge tone="neutral">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              No Game Unlocked Yet
            </Badge>
            <h2 className="font-heading text-2xl font-bold text-text">
              How to Get a Game Key &amp; Play
            </h2>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-text-muted">
              <li>
                Add gaming gear worth <strong className="text-text">NPR 2,500+</strong> to your cart
                to unlock Free Digital Games.
              </li>
              <li>
                Pick your free game(s) at <strong className="text-text">NPR 0</strong> and place
                your order at Checkout.
              </li>
              <li>
                Once the store owner sends your unique key (via Email or WhatsApp), paste it above
                to unlock and play right here!
              </li>
            </ol>
            <div className="pt-2">
              <Link to={ROUTE_PATHS.PRODUCTS}>
                <Button>
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Shop Gear to Unlock Free Games
                </Button>
              </Link>
            </div>
          </div>

          <div className="rounded-card border border-border bg-surface-2/60 p-5 text-xs text-text-muted lg:col-span-5">
            <p className="font-heading text-sm font-bold text-text">
              4 Built-In Playable Arcade Modes
            </p>
            <ul className="mt-2.5 space-y-2">
              <li>
                <strong className="text-primary-text">Action Arena:</strong> Hollow Knight, Hades,
                Dead Cells, Sekiro, Elden Ring, Black Myth: Wukong, God of War, Ghost of Tsushima
              </li>
              <li>
                <strong className="text-signal-text">Turbo Pursuit:</strong> Forza Horizon 5, GTA V,
                Cyberpunk 2077, Spider-Man 2
              </li>
              <li>
                <strong className="text-success-text">Platform Quest:</strong> Stardew Valley,
                Terraria, Celeste, Portal 2, It Takes Two, Hogwarts Legacy, Witcher 3, RDR2
              </li>
              <li>
                <strong className="text-accent-text">Reflex Striker:</strong> EA Sports FC 26, Among
                Us
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
