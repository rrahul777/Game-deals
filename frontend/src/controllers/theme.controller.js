/**
 * @file src/controllers/theme.controller.js
 * @description Zustand store and DOM synchronizer for light/dark theme preference persisted in localStorage.
 * @layer Controller
 * @usedBy App, SiteHeaderView, ThemeToggleView, and MobileMenuDrawerView.
 */

import { create } from 'zustand';
import { STORAGE_KEYS } from '../constants/app-config.constant.js';
import { readStorage, writeStorage } from '../services/local-storage.service.js';
import { runThemeTransition } from '../utils/theme-transition.util.js';

/**
 * Determines initial theme from localStorage, defaulting to light (white) for first-time visitors.
 * @returns {'dark'|'light'} Initial theme mode.
 */
function resolveInitialTheme() {
  const saved = readStorage(STORAGE_KEYS.THEME, null);
  if (saved === 'dark' || saved === 'light') {
    return saved;
  }
  return 'light';
}

/**
 * Applies the active theme class to the root `<html>` element.
 * @param {'dark'|'light'} theme - Theme mode to apply.
 * @returns {void}
 */
export function applyThemeToDocument(theme) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

const initialTheme = resolveInitialTheme();
applyThemeToDocument(initialTheme);

export const useThemeController = create((set, get) => ({
  theme: initialTheme,

  /**
   * Toggles between dark and light theme modes immediately and persists choice.
   * @returns {void}
   */
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    applyThemeToDocument(next);
    set({ theme: next });
    writeStorage(STORAGE_KEYS.THEME, next);
  },

  /**
   * Toggles theme instantaneously without flushSync blocking or fullscreen snapshots.
   * @returns {Promise<void>} Resolves cleanly after applying theme.
   */
  toggleThemeWithTransition: async () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    await runThemeTransition({
      applyTheme: () => {
        applyThemeToDocument(next);
        set({ theme: next });
        writeStorage(STORAGE_KEYS.THEME, next);
      },
    });
  },

  /**
   * Explicitly sets a specific theme mode.
   * @param {'dark'|'light'} nextTheme - Desired theme mode.
   * @returns {void}
   */
  setTheme: (nextTheme) => {
    const safeTheme = nextTheme === 'dark' ? 'dark' : 'light';
    applyThemeToDocument(safeTheme);
    set({ theme: safeTheme });
    writeStorage(STORAGE_KEYS.THEME, safeTheme);
  },
}));
