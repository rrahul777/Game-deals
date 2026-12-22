/**
 * @file src/controllers/use-sidebar-collapse.controller.js
 * @description Persistent collapse state controller for Admin and Listing desktop sidebars using gamedeals_* localStorage keys.
 * @layer Controller
 * @usedBy AdminPage and ProductListingPage.
 */

import { useCallback, useState } from 'react';
import { readStorage, writeStorage } from '../services/local-storage.service.js';

/**
 * Reads persisted sidebar collapse boolean state from localStorage safely.
 * @param {string} storageKey - `gamedeals_*` storage key.
 * @param {boolean} [defaultCollapsed=false] - Fallback when key is unset or invalid.
 * @returns {boolean} Persisted collapsed flag.
 */
export function readSidebarCollapsedState(storageKey, defaultCollapsed = false) {
  if (!storageKey) return Boolean(defaultCollapsed);
  const raw = readStorage(storageKey, null);
  return typeof raw === 'boolean' ? raw : Boolean(defaultCollapsed);
}

/**
 * Persists sidebar collapse boolean state to localStorage under a `gamedeals_*` key.
 * @param {string} storageKey - `gamedeals_*` storage key.
 * @param {boolean} isCollapsed - Collapsed state to persist.
 * @returns {boolean} True when persisted successfully.
 */
export function persistSidebarCollapsedState(storageKey, isCollapsed) {
  if (!storageKey) return false;
  return writeStorage(storageKey, Boolean(isCollapsed));
}

/**
 * Manages collapsible sidebar state backed by localStorage persistence.
 * @param {string} storageKey - Key from STORAGE_KEYS (`gamedeals_*`).
 * @param {boolean} [defaultCollapsed=false] - Initial collapsed fallback.
 * @returns {{
 *   isCollapsed: boolean,
 *   setCollapsed: (next: boolean) => void,
 *   toggleCollapsed: () => void
 * }} Collapse state and controls.
 */
export function useSidebarCollapse(storageKey, defaultCollapsed = false) {
  const [isCollapsed, setIsCollapsed] = useState(() =>
    readSidebarCollapsedState(storageKey, defaultCollapsed)
  );

  const setCollapsed = useCallback(
    (next) => {
      const resolved = Boolean(next);
      setIsCollapsed(resolved);
      persistSidebarCollapsedState(storageKey, resolved);
    },
    [storageKey]
  );

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      persistSidebarCollapsedState(storageKey, next);
      return next;
    });
  }, [storageKey]);

  return { isCollapsed, setCollapsed, toggleCollapsed };
}
