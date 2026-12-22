/**
 * @file backend/src/utils/captcha.util.js
 * @description Self-hosted vector-path SVG CAPTCHA generator and single-use SHA-256 verifier using Node's built-in crypto module.
 */

import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const CAPTCHA_ALPHABET =
  '23456789ABCDEFGHJKMNPQRSTUVWXYZabdefhmnrt';
export const CAPTCHA_LENGTH = 5;
export const CAPTCHA_TTL_MS = 5 * 60 * 1000;
export const MAX_ACTIVE_CAPTCHAS = 2000;

const SVG_WIDTH = 180;
const SVG_HEIGHT = 54;

const THEME_PALETTES = Object.freeze({
  dark: Object.freeze({
    bgStops: ['#0b0e17', '#131728', '#1a1738'],
    border: '#2e354a',
    strokes: ['#f8fafc', '#67e8f9', '#c4b5fd', '#fcd34d', '#86efac', '#e2e8f0'],
    distractions: ['#7c5cff', '#22d3ee', '#94a3b8', '#a855f7', '#38bdf8'],
    lineOpacity: '0.42',
    overOpacity: '0.52',
    dotOpacity: '0.38',
  }),
  light: Object.freeze({
    bgStops: ['#ffffff', '#f8fafc', '#eef2ff'],
    border: '#cbd5e1',
    strokes: ['#0f172a', '#1e293b', '#4338ca', '#0e7490', '#9d174d', '#166534'],
    distractions: ['#6366f1', '#06b6d4', '#64748b', '#9333ea', '#0891b2'],
    lineOpacity: '0.34',
    overOpacity: '0.48',
    dotOpacity: '0.32',
  }),
});

/**
 * Normalizes requested CAPTCHA theme to `'light'` or `'dark'`.
 * @param {unknown} theme - Candidate theme value.
 * @returns {'light'|'dark'} Normalized CAPTCHA theme.
 */
export function normalizeCaptchaTheme(theme) {
  return String(theme || '').trim().toLowerCase() === 'light' ? 'light' : 'dark';
}

/**
 * Vector stroke definitions on a 16x24 local glyph box for unambiguous alphanumeric characters.
 * Rendered solely as `<path>` strokes so plaintext answers never appear in SVG markup.
 */
const GLYPH_PATHS = Object.freeze({
  2: ['M 2 6 C 2 1 14 1 14 7 C 14 12 2 18 2 22 L 14 22'],
  3: ['M 2 5 C 3 1 13 1 13 6 C 13 10 9 11 6 11 C 10 11 14 13 14 18 C 14 23 3 23 2 19'],
  4: ['M 12 22 L 12 2 L 2 15 L 15 15'],
  5: ['M 13 2 L 3 2 L 3 10 C 6 9 14 10 14 16 C 14 22 4 23 2 19'],
  6: ['M 13 4 C 8 1 2 4 2 13 C 2 20 5 22 9 22 C 13 22 14 19 14 16 C 14 12 10 11 3 13'],
  7: ['M 2 2 L 14 2 L 6 22'],
  8: ['M 8 11 C 3 11 3 2 8 2 C 13 2 13 11 8 11 C 2 11 2 22 8 22 C 14 22 14 11 8 11'],
  9: ['M 13 8 C 13 13 3 13 3 8 C 3 2 13 2 13 8 L 6 22'],
  A: ['M 2 22 L 8 2 L 14 22', 'M 4.5 15 L 11.5 15'],
  B: ['M 3 2 L 3 22', 'M 3 2 L 10 2 C 14 2 14 11 9 11 L 3 11', 'M 9 11 C 15 11 15 22 10 22 L 3 22'],
  C: ['M 14 5 C 11 1 3 2 3 12 C 3 22 11 23 14 19'],
  D: ['M 3 2 L 3 22', 'M 3 2 L 8 2 C 15 2 15 22 8 22 L 3 22'],
  E: ['M 13 2 L 3 2 L 3 22 L 13 22', 'M 3 12 L 11 12'],
  F: ['M 13 2 L 3 2 L 3 22', 'M 3 12 L 11 12'],
  G: ['M 14 5 C 11 1 2 2 2 12 C 2 22 11 23 14 18 L 14 13 L 9 13'],
  H: ['M 3 2 L 3 22', 'M 13 2 L 13 22', 'M 3 12 L 13 12'],
  J: ['M 8 2 L 15 2', 'M 13 2 L 13 16 C 13 22 4 23 3 17'],
  K: ['M 3 2 L 3 22', 'M 14 2 L 3 13', 'M 6 10 L 14 22'],
  M: ['M 2 22 L 2 2 L 8 13 L 14 2 L 14 22'],
  N: ['M 3 22 L 3 2 L 13 22 L 13 2'],
  P: ['M 3 22 L 3 2 L 10 2 C 15 2 15 13 10 13 L 3 13'],
  Q: ['M 8 2 C 14 2 14 22 8 22 C 2 22 2 2 8 2', 'M 10 16 L 15 22'],
  R: ['M 3 22 L 3 2 L 10 2 C 15 2 15 12 10 12 L 3 12', 'M 9 12 L 14 22'],
  S: ['M 13 5 C 11 1 3 2 3 6 C 3 11 14 11 14 17 C 14 22 4 23 2 18'],
  T: ['M 2 2 L 14 2', 'M 8 2 L 8 22'],
  U: ['M 3 2 L 3 15 C 3 22 13 22 13 15 L 13 2'],
  V: ['M 2 2 L 8 22 L 14 2'],
  W: ['M 1 2 L 4.5 22 L 8 10 L 11.5 22 L 15 2'],
  X: ['M 2 2 L 14 22', 'M 14 2 L 2 22'],
  Y: ['M 2 2 L 8 12 L 14 2', 'M 8 12 L 8 22'],
  Z: ['M 2 2 L 14 2 L 2 22 L 14 22'],
  a: ['M 4 11 C 7 8 12 9 12 13 L 12 22', 'M 12 15 C 5 14 3 17 4 20 C 5 23 11 22 12 19'],
  b: ['M 3 2 L 3 22', 'M 3 13 C 6 9 13 10 13 16 C 13 22 6 23 3 19'],
  d: ['M 13 2 L 13 22', 'M 13 13 C 10 9 3 10 3 16 C 3 22 10 23 13 19'],
  e: ['M 3 15 L 13 15 C 13 9 3 8 3 15 C 3 22 11 23 13 19'],
  f: ['M 13 4 C 11 1 7 2 7 6 L 7 22', 'M 3 11 L 12 11'],
  h: ['M 3 2 L 3 22', 'M 3 14 C 5 9 13 9 13 15 L 13 22'],
  m: [
    'M 2 22 L 2 10',
    'M 2 14 C 4 9 8 9 8 14 L 8 22',
    'M 8 14 C 10 9 14 9 14 14 L 14 22',
  ],
  n: ['M 3 22 L 3 10', 'M 3 14 C 5 9 13 9 13 15 L 13 22'],
  r: ['M 4 22 L 4 10', 'M 4 15 C 6 9 11 9 13 12'],
  t: ['M 7 3 L 7 19 C 7 22 11 23 13 20', 'M 3 10 L 12 10'],
});

const captchaStore = new Map();
const consumedStatelessNonces = new Map();

function signStatelessCaptcha({ nonce, expiresAt, codeHash }) {
  const secret = String(env.jwtSecret || 'gamedeals-dev-jwt-secret-change-me');
  return crypto
    .createHmac('sha256', secret)
    .update(`${nonce}.${expiresAt}.${codeHash}`)
    .digest('hex');
}

function hashCaptchaCode(exactCode) {
  return crypto.createHash('sha256').update(exactCode).digest();
}

function generateChallengeCode() {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    let code = '';
    for (let i = 0; i < CAPTCHA_LENGTH; i += 1) {
      code += CAPTCHA_ALPHABET[crypto.randomInt(0, CAPTCHA_ALPHABET.length)];
    }
    if (/[a-z]/.test(code) && /[A-Z]/.test(code)) {
      return code;
    }
  }
  return 'e3T7a';
}

function evictExpiredAndTrim(nowMs) {
  for (const [id, entry] of captchaStore.entries()) {
    if (entry.expiresAt <= nowMs) {
      captchaStore.delete(id);
    }
  }
  for (const [nonce, expiresAt] of consumedStatelessNonces.entries()) {
    if (expiresAt <= nowMs) {
      consumedStatelessNonces.delete(nonce);
    }
  }
  while (captchaStore.size >= MAX_ACTIVE_CAPTCHAS) {
    const oldestKey = captchaStore.keys().next().value;
    if (!oldestKey) break;
    captchaStore.delete(oldestKey);
  }
  while (consumedStatelessNonces.size >= MAX_ACTIVE_CAPTCHAS * 2) {
    const oldestNonce = consumedStatelessNonces.keys().next().value;
    if (!oldestNonce) break;
    consumedStatelessNonces.delete(oldestNonce);
  }
}

function randomSigned(maxAbs) {
  return crypto.randomInt(-maxAbs, maxAbs + 1);
}

function renderCaptchaSvg(code, theme = 'dark') {
  const palette = THEME_PALETTES[normalizeCaptchaTheme(theme)];
  const backLines = [];
  for (let i = 0; i < 6; i += 1) {
    const x1 = crypto.randomInt(6, 38);
    const y1 = crypto.randomInt(6, SVG_HEIGHT - 6);
    const cx = crypto.randomInt(48, SVG_WIDTH - 48);
    const cy = crypto.randomInt(4, SVG_HEIGHT - 4);
    const x2 = crypto.randomInt(SVG_WIDTH - 38, SVG_WIDTH - 6);
    const y2 = crypto.randomInt(6, SVG_HEIGHT - 6);
    const color = palette.distractions[crypto.randomInt(0, palette.distractions.length)];
    backLines.push(
      `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="1.15" stroke-opacity="${palette.lineOpacity}" stroke-linecap="round"/>`
    );
  }

  const noiseMarks = [];
  for (let i = 0; i < 45; i += 1) {
    const cx = crypto.randomInt(6, SVG_WIDTH - 6);
    const cy = crypto.randomInt(5, SVG_HEIGHT - 5);
    const r = (crypto.randomInt(6, 15) / 10).toFixed(1);
    const color = palette.distractions[crypto.randomInt(0, palette.distractions.length)];
    noiseMarks.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" fill-opacity="${palette.dotOpacity}"/>`);
  }
  for (let i = 0; i < 14; i += 1) {
    const x1 = crypto.randomInt(10, SVG_WIDTH - 20);
    const y1 = crypto.randomInt(6, SVG_HEIGHT - 6);
    const x2 = x1 + randomSigned(9);
    const y2 = y1 + randomSigned(7);
    const color = palette.distractions[crypto.randomInt(0, palette.distractions.length)];
    noiseMarks.push(
      `<path d="M ${x1} ${y1} L ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="0.9" stroke-opacity="${palette.dotOpacity}" stroke-linecap="round"/>`
    );
  }

  const glyphElements = [];
  const baseStepX = 16;
  const startX = 52;
  const wavePhase = crypto.randomInt(0, 6);

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];
    const strokes = GLYPH_PATHS[ch] || GLYPH_PATHS.X;
    const jitterX = randomSigned(2);
    const waveY = Math.round(Math.sin((i + wavePhase) * 1.25) * 5);
    const jitterY = randomSigned(2);
    const angle = randomSigned(20);
    const scale = (crypto.randomInt(50, 66) / 100).toFixed(2);
    const color = palette.strokes[crypto.randomInt(0, palette.strokes.length)];

    const tx = startX + i * baseStepX + jitterX;
    const ty = 20 + waveY + jitterY;
    const transform = `translate(${tx} ${ty}) scale(${scale}) rotate(${angle} 8 12)`;
    const shadowTransform = `translate(${tx + 1} ${ty + 1}) scale(${scale}) rotate(${angle} 8 12)`;
    const shadowMarkup = strokes
      .map(
        (d) =>
          `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.5" stroke-opacity="0.28" stroke-linecap="round" stroke-linejoin="round"/>`
      )
      .join('');
    const pathsMarkup = strokes
      .map(
        (d) =>
          `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"/>`
      )
      .join('');

    glyphElements.push(
      `<g transform="${shadowTransform}">${shadowMarkup}</g>`,
      `<g transform="${transform}">${pathsMarkup}</g>`
    );
  }

  const frontLines = [];
  for (let i = 0; i < 2; i += 1) {
    const x1 = crypto.randomInt(16, 42);
    const y1 = crypto.randomInt(14, SVG_HEIGHT - 12);
    const cx = crypto.randomInt(60, SVG_WIDTH - 60);
    const cy = crypto.randomInt(10, SVG_HEIGHT - 10);
    const x2 = crypto.randomInt(SVG_WIDTH - 42, SVG_WIDTH - 16);
    const y2 = crypto.randomInt(14, SVG_HEIGHT - 12);
    const color = palette.distractions[crypto.randomInt(0, palette.distractions.length)];
    frontLines.push(
      `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="1.1" stroke-opacity="${palette.overOpacity}" stroke-linecap="round"/>`
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_WIDTH}" height="${SVG_HEIGHT}" viewBox="0 0 ${SVG_WIDTH} ${SVG_HEIGHT}" role="img">`,
    '<defs>',
    '<linearGradient id="gd-cap-bg" x1="0" y1="0" x2="1" y2="1">',
    `<stop offset="0%" stop-color="${palette.bgStops[0]}"/>`,
    `<stop offset="55%" stop-color="${palette.bgStops[1]}"/>`,
    `<stop offset="100%" stop-color="${palette.bgStops[2]}"/>`,
    '</linearGradient>',
    '</defs>',
    `<rect x="0.5" y="0.5" width="${SVG_WIDTH - 1}" height="${SVG_HEIGHT - 1}" rx="8" fill="url(#gd-cap-bg)" stroke="${palette.border}"/>`,
    ...backLines,
    ...noiseMarks,
    ...glyphElements,
    ...frontLines,
    '</svg>',
  ].join('');
}

/**
 * Generates a single-use theme-aware vector-path SVG CAPTCHA challenge stored by SHA-256 hash.
 * @param {{ ttlMs?: number, theme?: 'light'|'dark'|string }} [options={}] - Optional TTL override and theme palette.
 * @returns {{ captchaId: string, dataUrl: string, expiresInSec: number }} Challenge metadata and base64 SVG data URL.
 */
export function createCaptchaChallenge(options = {}) {
  const nowMs = Date.now();
  evictExpiredAndTrim(nowMs);

  const ttlMs = Number.isFinite(Number(options.ttlMs)) ? Number(options.ttlMs) : CAPTCHA_TTL_MS;
  const code = generateChallengeCode();
  const hashBuffer = hashCaptchaCode(code);
  const nonce = crypto.randomUUID();
  const expiresAt = nowMs + ttlMs;
  const signature = signStatelessCaptcha({
    nonce,
    expiresAt,
    codeHash: hashBuffer.toString('hex'),
  });
  const captchaId = `${nonce}.${expiresAt}.${signature}`;

  captchaStore.set(captchaId, {
    hashBuffer,
    expiresAt,
  });

  const svgMarkup = renderCaptchaSvg(code, options.theme);
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svgMarkup, 'utf8').toString('base64')}`;

  return {
    captchaId,
    dataUrl,
    expiresInSec: Math.max(1, Math.ceil(ttlMs / 1000)),
  };
}

/**
 * Verifies a user's CAPTCHA answer once and consumes the challenge immediately to prevent replay.
 * Uses local store + HMAC-signed token fallback so multi-instance Vercel serverless cold starts work reliably.
 * @param {string} captchaId - Challenge token returned by `createCaptchaChallenge`.
 * @param {string} userAnswer - User-entered verification characters.
 * @returns {{ ok: boolean, reason?: 'missing' | 'expired' | 'invalid' }} Verification result.
 */
export function verifyCaptchaChallenge(captchaId, userAnswer) {
  const cleanId = typeof captchaId === 'string' ? captchaId.trim() : '';
  const cleanAnswer = typeof userAnswer === 'string' ? userAnswer.trim() : '';

  const entry = cleanId ? captchaStore.get(cleanId) : null;
  if (cleanId && entry) {
    captchaStore.delete(cleanId);
    consumedStatelessNonces.set(cleanId, entry.expiresAt);
  }

  if (!cleanId || !cleanAnswer) {
    return { ok: false, reason: 'missing' };
  }

  const nowMs = Date.now();

  if (entry) {
    if (entry.expiresAt <= nowMs) {
      return { ok: false, reason: 'expired' };
    }

    const actualHash = hashCaptchaCode(cleanAnswer);
    const expectedHash = entry.hashBuffer;

    if (
      actualHash.length !== expectedHash.length ||
      !crypto.timingSafeEqual(actualHash, expectedHash)
    ) {
      return { ok: false, reason: 'invalid' };
    }

    return { ok: true };
  }

  if (consumedStatelessNonces.has(cleanId)) {
    return { ok: false, reason: 'invalid' };
  }

  const parts = cleanId.split('.');
  if (parts.length !== 3) {
    return { ok: false, reason: 'invalid' };
  }

  const [nonce, expStr, providedSig] = parts;
  const expiresAt = Number(expStr);
  if (!nonce || !Number.isFinite(expiresAt) || !/^[0-9a-f]{64}$/i.test(providedSig || '')) {
    return { ok: false, reason: 'invalid' };
  }

  consumedStatelessNonces.set(cleanId, expiresAt);

  if (expiresAt <= nowMs) {
    return { ok: false, reason: 'expired' };
  }

  const expectedSig = signStatelessCaptcha({
    nonce,
    expiresAt,
    codeHash: hashCaptchaCode(cleanAnswer).toString('hex'),
  });
  const providedBuf = Buffer.from(providedSig, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');

  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return { ok: false, reason: 'invalid' };
  }

  return { ok: true };
}

/**
 * Clears all stored challenges (for unit test isolation).
 * @returns {void}
 */
export function clearCaptchaStore() {
  captchaStore.clear();
  consumedStatelessNonces.clear();
}
