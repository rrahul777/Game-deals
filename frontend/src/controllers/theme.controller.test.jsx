/**
 * @file src/controllers/theme.controller.test.jsx
 * @description Unit & UI tests verifying white (light) default theme on initial visit and navbar toggle switching to/from dark mode.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { STORAGE_KEYS } from '../constants/app-config.constant.js';
import { ThemeToggle } from '../views/components/layout/theme-toggle.view.jsx';
import { useThemeController } from './theme.controller.js';

describe('Default White (Light) Theme & Navbar ThemeToggle', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.restoreAllMocks();
  });

  it('defaults to light (white) theme when no theme is saved in localStorage, even if OS prefers dark', async () => {
    window.localStorage.clear();
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query === '(prefers-color-scheme: dark)',
    }));
    vi.resetModules();

    const fresh = await import('./theme.controller.js');
    expect(fresh.useThemeController.getState().theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('switches from light (default white) to dark and back when clicking the navbar ThemeToggle button', async () => {
    window.localStorage.clear();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
    useThemeController.getState().setTheme('light');

    render(<ThemeToggle />);

    const toggleBtn = screen.getByRole('button', { name: /Switch to dark mode/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(toggleBtn);

    await waitFor(() => {
      expect(useThemeController.getState().theme).toBe('dark');
    });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.THEME))).toBe('dark');
    expect(screen.getByRole('button', { name: /Switch to light mode/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    fireEvent.click(screen.getByRole('button', { name: /Switch to light mode/i }));

    await waitFor(() => {
      expect(useThemeController.getState().theme).toBe('light');
    });
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.THEME))).toBe('light');
  });
});
