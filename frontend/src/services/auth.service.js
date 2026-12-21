/**
 * @file src/services/auth.service.js
 * @description Unified authentication service communicating with Express/MongoDB `/api/auth` (for both Customers and Admin) with offline customer demo fallback.
 * @layer Service
 * @usedBy AuthController.
 */

import { SERVICE_SIMULATION, STORAGE_KEYS } from '../constants/app-config.constant.js';
import { apiRequest, getAuthToken, setAuthToken, shouldUseBackendApi } from './api.service.js';
import { readStorage, removeStorage, writeStorage } from './local-storage.service.js';

/**
 * Simulates async auth latency for offline demo fallback.
 * @returns {Promise<void>} Resolves after simulated delay.
 */
function simulateAuthLatency() {
  const { MIN_LATENCY_MS, MAX_LATENCY_MS } = SERVICE_SIMULATION;
  const delay = Math.floor(MIN_LATENCY_MS + Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS));
  return new Promise((resolve) => setTimeout(resolve, delay));
}

function readSessionProfileFromTab() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(STORAGE_KEYS.USER_SESSION);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSessionProfileToTab(user) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (!user) {
      window.sessionStorage.removeItem(STORAGE_KEYS.USER_SESSION);
    } else {
      window.sessionStorage.setItem(STORAGE_KEYS.USER_SESSION, JSON.stringify(user));
    }
  } catch {
    // Ignore storage access restrictions
  }
}

function persistUserSession(user) {
  if (!user) {
    writeSessionProfileToTab(null);
    removeStorage(STORAGE_KEYS.USER_SESSION);
    return;
  }

  if (user.role === 'admin') {
    writeSessionProfileToTab(user);
    removeStorage(STORAGE_KEYS.USER_SESSION);
    return;
  }

  writeSessionProfileToTab(null);
  writeStorage(STORAGE_KEYS.USER_SESSION, user);
}

/**
 * Returns the currently persisted user session if present.
 * Admin sessions live strictly in tab-scoped sessionStorage; stale admin sessions in localStorage are purged.
 * @returns {import('../models/user.model.js').UserProfile|null} Active user profile or null.
 */
export function getPersistedSession() {
  const tabSession = readSessionProfileFromTab();
  if (tabSession) return tabSession;

  const persistentSession = readStorage(STORAGE_KEYS.USER_SESSION, null);
  if (persistentSession?.role === 'admin') {
    setAuthToken(null);
    removeStorage(STORAGE_KEYS.USER_SESSION);
    return null;
  }
  return persistentSession;
}

/**
 * Verifies the active JWT token against `/api/auth/me` and refreshes the persisted profile.
 * @returns {Promise<import('../models/user.model.js').UserProfile|null>} Verified user or null.
 */
export async function fetchCurrentSession() {
  const token = getAuthToken();
  if (!token || !shouldUseBackendApi()) {
    return getPersistedSession();
  }

  try {
    const data = await apiRequest('/api/auth/me');
    if (getAuthToken() !== token) {
      return null;
    }
    if (data?.user) {
      if (data.user.role === 'admin') {
        setAuthToken(token, { sessionOnly: true });
      }
      persistUserSession(data.user);
      return data.user;
    }
    return null;
  } catch (err) {
    if (getAuthToken() !== token) {
      return null;
    }
    if (err?.status === 401) {
      signOutSession();
      return null;
    }
    return getPersistedSession();
  }
}

function resolveCaptchaTheme(theme) {
  if (theme === 'light' || theme === 'dark') return theme;
  if (typeof document !== 'undefined') {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  }
  return 'light';
}

/**
 * Fetches a single-use vector SVG CAPTCHA challenge from `/api/auth/captcha`.
 * Returns null in non-browser/test environments when backend API mode is inactive.
 * @param {'light'|'dark'} [theme] - Optional explicit theme palette override.
 * @returns {Promise<{ captchaId: string, dataUrl: string, expiresInSec: number } | null>} CAPTCHA payload.
 */
export async function fetchAuthCaptcha(theme) {
  if (!shouldUseBackendApi()) {
    return null;
  }
  const resolvedTheme = resolveCaptchaTheme(theme);
  return apiRequest(`/api/auth/captcha?theme=${encodeURIComponent(resolvedTheme)}`);
}

/**
 * Signs in a Customer or Admin account from the unified login form.
 * Uses `/api/auth/login` when backend is online; falls back to customer-only mock when backend is offline.
 * @param {{
 *   email: string,
 *   password: string,
 *   captchaId?: string,
 *   captchaAnswer?: string,
 *   portal?: string,
 *   requireCaptcha?: boolean
 * }} credentials - Login credentials and optional CAPTCHA fields.
 * @returns {Promise<import('../models/user.model.js').UserProfile>} Authenticated user profile.
 */
export async function signInWithEmail({
  email,
  password,
  captchaId,
  captchaAnswer,
  portal,
  requireCaptcha,
}) {
  const normalizedEmail = email.trim().toLowerCase();

  if (shouldUseBackendApi()) {
    try {
      const body = { email: normalizedEmail, password };
      if (portal) body.portal = portal;
      if (requireCaptcha !== undefined) body.requireCaptcha = Boolean(requireCaptcha);
      if (captchaId) body.captchaId = captchaId;
      if (captchaAnswer !== undefined && String(captchaAnswer).trim() !== '') {
        body.captchaAnswer = String(captchaAnswer).trim();
      }

      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body,
      });
      if (data?.token && data?.user) {
        setAuthToken(data.token, { sessionOnly: data.user.role === 'admin' });
        persistUserSession(data.user);
        return data.user;
      }
    } catch (err) {
      if (!err?.isBackendUnavailable) {
        throw err;
      }
    }
  }

  // Offline / standalone frontend fallback (customer demo only; never grants admin locally)
  await simulateAuthLatency();
  const users = readStorage(STORAGE_KEYS.REGISTERED_USERS, []);
  const matched = users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (matched && matched.password !== password) {
    throw new Error('Incorrect password for this account.');
  }

  const profile = matched
    ? {
        id: matched.id,
        name: matched.name,
        email: matched.email,
        role: 'customer',
        provider: 'email',
        createdAt: matched.createdAt,
      }
    : {
        id: `usr-${Date.now()}`,
        name: normalizedEmail.split('@')[0],
        email: normalizedEmail,
        role: 'customer',
        provider: 'email',
        createdAt: new Date().toISOString(),
      };

  setAuthToken(null);
  persistUserSession(profile);
  return profile;
}

/**
 * Creates a new customer account via `/api/auth/register` (or offline localStorage fallback).
 * @param {{ name: string, email: string, password: string }} payload - Registration details.
 * @returns {Promise<import('../models/user.model.js').UserProfile>} Newly registered user profile.
 */
export async function signUpWithEmail({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  if (shouldUseBackendApi()) {
    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name: name.trim(), email: normalizedEmail, password },
      });
      if (data?.token && data?.user) {
        setAuthToken(data.token, { sessionOnly: data.user.role === 'admin' });
        persistUserSession(data.user);
        return data.user;
      }
    } catch (err) {
      if (!err?.isBackendUnavailable) {
        throw err;
      }
    }
  }

  await simulateAuthLatency();
  const users = readStorage(STORAGE_KEYS.REGISTERED_USERS, []);

  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists. Please sign in.');
  }

  const newUserRecord = {
    id: `usr-${Date.now()}`,
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: 'customer',
    provider: 'email',
    createdAt: new Date().toISOString(),
  };

  writeStorage(STORAGE_KEYS.REGISTERED_USERS, [...users, newUserRecord]);

  const publicProfile = {
    id: newUserRecord.id,
    name: newUserRecord.name,
    email: newUserRecord.email,
    role: 'customer',
    provider: 'email',
    createdAt: newUserRecord.createdAt,
  };
  setAuthToken(null);
  persistUserSession(publicProfile);
  return publicProfile;
}

/**
 * Clears the persisted user session and JWT token from localStorage.
 * @returns {void}
 */
export function signOutSession() {
  setAuthToken(null);
  persistUserSession(null);
}
