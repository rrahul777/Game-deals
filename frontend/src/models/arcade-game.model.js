/**
 * @file frontend/src/models/arcade-game.model.js
 * @description Maps unlocked Free Digital Games onto interactive browser-playable HTML5 Canvas arcade editions and defines key normalization rules.
 * @layer Model
 * @usedBy GameKeyService, PlayGamePage, and ArcadeGameCanvasView.
 */

export const ARCADE_MODES = Object.freeze({
  BLADE_ARENA: {
    id: 'blade-arena',
    editionLabel: 'Action Arena Edition',
    shortDesc: 'Move, dash through danger, and slash incoming shadow waves before your hearts run out.',
    desktopControls: 'Move: WASD / Arrows · Slash: Space or J · Dash: Shift or K',
    touchLabels: { primary: 'SLASH', secondary: 'DASH' },
  },
  TURBO_PURSUIT: {
    id: 'turbo-pursuit',
    editionLabel: 'Turbo Pursuit Edition',
    shortDesc: 'Switch lanes at high speed, dodge traffic & drones, and collect nitro boosts.',
    desktopControls: 'Steer Left/Right: A/D or ←/→ · Nitro Boost: Space',
    touchLabels: { primary: 'NITRO', secondary: '' },
  },
  CRYSTAL_QUEST: {
    id: 'crystal-quest',
    editionLabel: 'Platform Quest Edition',
    shortDesc: 'Run, double-jump across floating ledges, dodge spikes, and gather glowing crystals.',
    desktopControls: 'Run: A/D or ←/→ · Jump / Double Jump: W / ↑ / Space',
    touchLabels: { primary: 'JUMP', secondary: '' },
  },
  REFLEX_STRIKER: {
    id: 'reflex-striker',
    editionLabel: 'Reflex Striker Edition',
    shortDesc: 'Aim quickly and strike moving targets / goal zones to build combos in 60 seconds.',
    desktopControls: 'Move Aim: ←/→ or Mouse · Strike / Shoot: Space or Click',
    touchLabels: { primary: 'STRIKE', secondary: '' },
  },
});

const GAME_ID_TO_MODE = Object.freeze({
  'game-hollow-knight': 'blade-arena',
  'game-hades': 'blade-arena',
  'game-dead-cells': 'blade-arena',
  'game-sekiro': 'blade-arena',
  'game-elden-ring': 'blade-arena',
  'game-black-myth-wukong': 'blade-arena',
  'game-god-of-war-ragnarok': 'blade-arena',
  'game-ghost-of-tsushima': 'blade-arena',
  'game-forza-horizon-5': 'turbo-pursuit',
  'game-gta-v-premium': 'turbo-pursuit',
  'game-cyberpunk-2077': 'turbo-pursuit',
  'game-spider-man-2': 'turbo-pursuit',
  'game-stardew-valley': 'crystal-quest',
  'game-terraria': 'crystal-quest',
  'game-celeste': 'crystal-quest',
  'game-portal-2': 'crystal-quest',
  'game-it-takes-two': 'crystal-quest',
  'game-hogwarts-legacy': 'crystal-quest',
  'game-witcher-3': 'crystal-quest',
  'game-red-dead-redemption-2': 'crystal-quest',
  'game-ea-sports-fc-26': 'reflex-striker',
  'game-among-us': 'reflex-striker',
});

/**
 * Normalizes a customer-entered unlock key string.
 * @param {string} rawKey - Raw text input.
 * @returns {string} Trimmed uppercase key.
 */
export function normalizeGameKeyInput(rawKey) {
  return String(rawKey || '')
    .trim()
    .toUpperCase();
}

/**
 * Resolves the playable arcade mode and metadata for any free game (including Admin-added titles).
 * @param {{ gameId?: string, id?: string, title?: string, genre?: string, accentColor?: string }} [game={}] - Game entity.
 * @returns {{
 *   modeId: 'blade-arena'|'turbo-pursuit'|'crystal-quest'|'reflex-striker',
 *   modeMeta: typeof ARCADE_MODES[keyof typeof ARCADE_MODES],
 *   accentColor: string,
 * }} Resolved arcade runtime config.
 */
export function resolveArcadeConfigForGame(game = {}) {
  const id = String(game.gameId || game.id || '').trim().toLowerCase();
  let modeId = GAME_ID_TO_MODE[id] || '';

  if (!modeId) {
    const haystack = `${game.title || ''} ${game.genre || ''}`.toLowerCase();
    if (/racing|car|drive|speed|cyber|gta|spider|crime/.test(haystack)) {
      modeId = 'turbo-pursuit';
    } else if (/sport|fc|football|soccer|social|deduction|among/.test(haystack)) {
      modeId = 'reflex-striker';
    } else if (/farm|cozy|sandbox|puzzle|platform|magic|fantasy|adventure|witcher|portal/.test(haystack)) {
      modeId = 'crystal-quest';
    } else {
      modeId = 'blade-arena';
    }
  }

  const modeKeyMap = {
    'blade-arena': ARCADE_MODES.BLADE_ARENA,
    'turbo-pursuit': ARCADE_MODES.TURBO_PURSUIT,
    'crystal-quest': ARCADE_MODES.CRYSTAL_QUEST,
    'reflex-striker': ARCADE_MODES.REFLEX_STRIKER,
  };

  return {
    modeId,
    modeMeta: modeKeyMap[modeId] || ARCADE_MODES.BLADE_ARENA,
    accentColor: game.accentColor || '#7C5CFF',
  };
}
