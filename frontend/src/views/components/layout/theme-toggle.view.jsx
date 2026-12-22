/**
 * @file src/views/components/layout/theme-toggle.view.jsx
 * @description Lag-free GPU-composited Sun/Moon theme toggle button using lightweight transform+opacity icon swap (zero SVG mask repaints).
 * @layer View
 * @usedBy SiteHeaderView.
 */

import { Moon, Sun } from 'lucide-react';
import { useThemeController } from '../../../controllers/theme.controller.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the fast GPU-composited dual-icon theme toggle button with crisp Sun/Moon rotation.
 * @param {{ className?: string, style?: import('react').CSSProperties }} props - Optional header stagger classes and inline style.
 * @returns {JSX.Element} Accessible theme toggle `<button>`.
 */
export function ThemeToggle({ className = '', style }) {
  const theme = useThemeController((s) => s.theme);
  const toggleThemeWithTransition = useThemeController((s) => s.toggleThemeWithTransition);
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={() => toggleThemeWithTransition()}
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      style={style}
      className={`relative flex h-10 w-10 items-center justify-center rounded-full text-text-muted transition-[background-color,color,transform] duration-150 hover:bg-text/[0.11] hover:text-text active:scale-90 dark:hover:bg-white/[0.14] ${className}`}
    >
      {/* Sun icon shown in dark mode; rotates/scales cleanly on GPU */}
      <span
        data-theme-icon="true"
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
          isDark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 -rotate-45 opacity-0'
        }`}
      >
        <Icon icon={Sun} size="default" className="text-warning" />
      </span>

      {/* Moon icon shown in light mode; rotates/scales cleanly on GPU */}
      <span
        data-theme-icon="true"
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-[var(--dur-base)] ease-[var(--ease-out)] ${
          !isDark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 rotate-45 opacity-0'
        }`}
      >
        <Icon icon={Moon} size="default" className="text-text" />
      </span>
    </button>
  );
}
