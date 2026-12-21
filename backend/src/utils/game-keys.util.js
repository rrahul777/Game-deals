/**
 * @file backend/src/utils/game-keys.util.js
 * @description Generates unique per-order Free Digital Game unlock keys and ensures legacy/new orders always expose consistent key metadata.
 */

import crypto from 'node:crypto';

/**
 * Generates a unique readable activation key code for a claimed free game (e.g., "GD-HOLL-8F3A1C").
 * @param {string} [gameId='game'] - Free game ID.
 * @returns {string} Uppercase key code.
 */
export function generateGameUnlockKey(gameId = 'game') {
  const token = String(gameId || 'GAME')
    .replace(/^game-/i, '')
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'X');
  const randomHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `GD-${token}-${randomHex}`;
}

/**
 * Creates initial pending game key records for all claimed free digital games on an order.
 * @param {Array<Record<string, any>>} [freeGames=[]] - Claimed free games array.
 * @returns {Array<Record<string, any>>} Normalized game key subdocuments.
 */
export function buildInitialOrderGameKeys(freeGames = []) {
  if (!Array.isArray(freeGames)) return [];
  const usedCodes = new Set();

  return freeGames
    .filter((g) => g && (g.id || g.title))
    .map((game, idx) => {
      const gameId = String(game.id || `game-${idx}`).trim();
      let keyCode = generateGameUnlockKey(gameId);
      while (usedCodes.has(keyCode)) {
        keyCode = generateGameUnlockKey(gameId);
      }
      usedCodes.add(keyCode);

      return {
        gameId,
        title: String(game.title || 'Free Digital Game').trim(),
        platform: String(game.platform || 'Digital Key').trim(),
        genre: String(game.genre || '').trim(),
        coverImage: String(game.coverImage || '').trim(),
        accentColor: String(game.accentColor || '#7C5CFF').trim(),
        regularPrice: Math.max(0, Number(game.regularPrice) || 0),
        keyCode,
        status: 'pending',
        sentAt: null,
        redeemedAt: null,
        playCount: 0,
      };
    });
}

/**
 * Ensures an order document has matching gameKeys entries for every claimed free game.
 * @param {Record<string, any>} orderDoc - Mongoose Order document or plain object.
 * @returns {boolean} True if new keys were added/backfilled.
 */
export function ensureOrderGameKeys(orderDoc) {
  if (!orderDoc) return false;
  const freeGames = Array.isArray(orderDoc.freeGames) ? orderDoc.freeGames : [];
  if (freeGames.length === 0) return false;

  const existingKeys = Array.isArray(orderDoc.gameKeys) ? [...orderDoc.gameKeys] : [];
  const existingByGameId = new Set(existingKeys.map((k) => String(k.gameId || '')));
  const usedCodes = new Set(existingKeys.map((k) => String(k.keyCode || '').toUpperCase()));

  let changed = false;
  for (let idx = 0; idx < freeGames.length; idx += 1) {
    const game = freeGames[idx];
    const gameId = String(game?.id || `game-${idx}`).trim();
    if (!game || existingByGameId.has(gameId)) continue;

    let keyCode = generateGameUnlockKey(gameId);
    while (usedCodes.has(keyCode)) {
      keyCode = generateGameUnlockKey(gameId);
    }
    usedCodes.add(keyCode);
    existingByGameId.add(gameId);

    existingKeys.push({
      gameId,
      title: String(game.title || 'Free Digital Game').trim(),
      platform: String(game.platform || 'Digital Key').trim(),
      genre: String(game.genre || '').trim(),
      coverImage: String(game.coverImage || '').trim(),
      accentColor: String(game.accentColor || '#7C5CFF').trim(),
      regularPrice: Math.max(0, Number(game.regularPrice) || 0),
      keyCode,
      status: 'pending',
      sentAt: null,
      redeemedAt: null,
      playCount: 0,
    });
    changed = true;
  }

  if (changed) {
    orderDoc.gameKeys = existingKeys;
  }
  return changed;
}
