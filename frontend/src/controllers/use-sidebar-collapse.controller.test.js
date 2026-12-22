/**
 * @file src/controllers/use-sidebar-collapse.controller.test.js
 * @description Unit tests for sidebar collapse localStorage persistence under gamedeals_* keys and hook controls.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import { act, renderHook } from '@testing-library/react';
import { STORAGE_KEYS } from '../constants/app-config.constant.js';
import {
  persistSidebarCollapsedState,
  readSidebarCollapsedState,
  useSidebarCollapse,
} from './use-sidebar-collapse.controller.js';

describe('use-sidebar-collapse.controller', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('uses gamedeals_* storage keys and falls back to defaultCollapsed when unset or non-boolean', () => {
    expect(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED).toMatch(/^gamedeals_/);
    expect(STORAGE_KEYS.FILTER_SIDEBAR_COLLAPSED).toMatch(/^gamedeals_/);

    expect(readSidebarCollapsedState(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED, false)).toBe(false);
    expect(readSidebarCollapsedState(STORAGE_KEYS.FILTER_SIDEBAR_COLLAPSED, true)).toBe(true);

    window.localStorage.setItem(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED, JSON.stringify('collapsed'));
    expect(readSidebarCollapsedState(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED, false)).toBe(false);
  });

  it('persists and reads boolean sidebar collapse states safely', () => {
    expect(persistSidebarCollapsedState('', true)).toBe(false);
    expect(persistSidebarCollapsedState(STORAGE_KEYS.FILTER_SIDEBAR_COLLAPSED, true)).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEYS.FILTER_SIDEBAR_COLLAPSED)).toBe('true');
    expect(readSidebarCollapsedState(STORAGE_KEYS.FILTER_SIDEBAR_COLLAPSED, false)).toBe(true);
  });

  it('hydrates from localStorage and persists toggles in useSidebarCollapse', () => {
    window.localStorage.setItem(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED, 'true');

    const { result } = renderHook(() =>
      useSidebarCollapse(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED, false)
    );
    expect(result.current.isCollapsed).toBe(true);

    act(() => {
      result.current.toggleCollapsed();
    });
    expect(result.current.isCollapsed).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED)).toBe('false');

    act(() => {
      result.current.setCollapsed(true);
    });
    expect(result.current.isCollapsed).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED)).toBe('true');
  });
});
