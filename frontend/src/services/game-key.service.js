/**
 * @file frontend/src/services/game-key.service.js
 * @description Service handling game unlock key verification (`/api/orders/game-keys/verify` with offline fallback), unlocked library persistence, and high-score storage.
 * @layer Service
 * @usedBy PlayGamePage and OrderService.
 */

import { STORAGE_KEYS } from '../constants/app-config.constant.js';
import { normalizeGameKeyInput } from '../models/arcade-game.model.js';
import { apiRequest, shouldUseBackendApi } from './api.service.js';
import { getScopedStorageKey } from './free-games.service.js';
import { readStorage, writeStorage } from './local-storage.service.js';

/**
 * Generates deterministic-looking local key entries for offline mock orders when backend is unavailable.
 * @param {Array<object>} [freeGames=[]] - Claimed free games.
 * @returns {Array<object>} Local order gameKeys records.
 */
export function buildLocalOrderGameKeys(freeGames = []) {
  if (!Array.isArray(freeGames)) return [];
  return freeGames
    .filter((g) => g && (g.id || g.title))
    .map((game, idx) => {
      const token = String(game.id || `GAME${idx}`)
        .replace(/^game-/i, '')
        .replace(/[^a-z0-9]/gi, '')
        .toUpperCase()
        .slice(0, 4)
        .padEnd(4, 'X');
      const randomHex = Math.floor(0x100000 + Math.random() * 0x8fffff)
        .toString(16)
        .toUpperCase()
        .slice(0, 6);
      return {
        gameId: String(game.id || `game-${idx}`),
        title: String(game.title || 'Free Digital Game'),
        platform: String(game.platform || 'Digital Key'),
        genre: String(game.genre || ''),
        coverImage: String(game.coverImage || ''),
        accentColor: String(game.accentColor || '#7C5CFF'),
        regularPrice: Math.max(0, Number(game.regularPrice) || 0),
        keyCode: `GD-${token}-${randomHex}`,
        status: 'pending',
        sentAt: null,
        redeemedAt: null,
        playCount: 0,
      };
    });
}

/**
 * Reads all unlocked playable games persisted for the active user/guest scope.
 * @param {string} [userScope='guest'] - Owner scope.
 * @returns {Array<object>} Unlocked arcade game records.
 */
export function readUnlockedArcadeGames(userScope = 'guest') {
  const stored = readStorage(getScopedStorageKey(STORAGE_KEYS.UNLOCKED_ARCADE, userScope), []);
  return Array.isArray(stored) ? stored : [];
}

/**
 * Saves or updates an unlocked playable game entry in localStorage.
 * @param {object} unlockedGame - Verified game metadata.
 * @param {string} [userScope='guest'] - Owner scope.
 * @returns {Array<object>} Updated unlocked list.
 */
export function saveUnlockedArcadeGame(unlockedGame, userScope = 'guest') {
  if (!unlockedGame?.gameId) return readUnlockedArcadeGames(userScope);
  const current = readUnlockedArcadeGames(userScope);
  const existingIdx = current.findIndex((g) => g.gameId === unlockedGame.gameId);

  let next;
  if (existingIdx >= 0) {
    next = current.map((entry, idx) =>
      idx === existingIdx
        ? {
            ...entry,
            ...unlockedGame,
            bestScore: Math.max(Number(entry.bestScore) || 0, Number(unlockedGame.bestScore) || 0),
          }
        : entry
    );
  } else {
    next = [{ ...unlockedGame, bestScore: Number(unlockedGame.bestScore) || 0 }, ...current];
  }

  writeStorage(getScopedStorageKey(STORAGE_KEYS.UNLOCKED_ARCADE, userScope), next);
  return next;
}

/**
 * Persists a new high score for an unlocked arcade game in localStorage.
 * @param {string} gameId - Game ID.
 * @param {number} score - Achieved score.
 * @param {string} [userScope='guest'] - Owner scope.
 * @returns {Array<object>} Updated unlocked list.
 */
export function saveArcadeBestScore(gameId, score, userScope = 'guest') {
  const current = readUnlockedArcadeGames(userScope);
  const safeScore = Math.max(0, Math.round(Number(score) || 0));
  const next = current.map((entry) =>
    entry.gameId === gameId
      ? { ...entry, bestScore: Math.max(Number(entry.bestScore) || 0, safeScore) }
      : entry
  );
  writeStorage(getScopedStorageKey(STORAGE_KEYS.UNLOCKED_ARCADE, userScope), next);
  return next;
}

/**
 * Verifies a store-issued game unlock key against `/api/orders/game-keys/verify`
 * (falling back to local browser orders when backend is unreachable).
 * @param {string} rawKey - Key entered by customer.
 * @param {string} [userScope='guest'] - Owner scope for local unlocked library.
 * @returns {Promise<{ game: object, unlockedList: Array<object> }>} Verified unlocked game payload.
 */
export async function verifyAndUnlockGameKey(rawKey, userScope = 'guest') {
  const keyCode = normalizeGameKeyInput(rawKey);
  if (!keyCode || keyCode.length < 6) {
    throw new Error('Please enter a valid game key (for example: GD-HOLL-7A9C2F).');
  }

  if (shouldUseBackendApi()) {
    try {
      const data = await apiRequest('/api/orders/game-keys/verify', {
        method: 'POST',
        body: { key: keyCode },
      });
      if (data?.game) {
        const unlockedList = saveUnlockedArcadeGame(data.game, userScope);
        return { game: data.game, unlockedList };
      }
    } catch (err) {
      if (!err?.isBackendUnavailable) {
        throw err;
      }
    }
  }

  // Offline / localStorage fallback when running without live backend
  const localOrders = readStorage(STORAGE_KEYS.ORDERS, []);
  if (Array.isArray(localOrders)) {
    for (const order of localOrders) {
      const keys = Array.isArray(order?.gameKeys) ? order.gameKeys : [];
      const found = keys.find((k) => String(k?.keyCode || '').toUpperCase() === keyCode);
      if (found) {
        if (found.status === 'pending') {
          const pendingErr = new Error(
            'This key belongs to your order, but the store owner has not sent or activated it yet.'
          );
          pendingErr.code = 'KEY_PENDING_OWNER_SEND';
          throw pendingErr;
        }
        const now = new Date().toISOString();
        found.status = 'redeemed';
        found.redeemedAt = found.redeemedAt || now;
        found.playCount = Math.max(0, Number(found.playCount) || 0) + 1;
        writeStorage(STORAGE_KEYS.ORDERS, localOrders);
        const gamePayload = { ...found, orderNumber: order.orderNumber };
        const unlockedList = saveUnlockedArcadeGame(gamePayload, userScope);
        return { game: gamePayload, unlockedList };
      }
    }
  }

  throw new Error('Game key not found. Please check the key sent by the store owner.');
}
