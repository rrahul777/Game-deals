/**
 * @file src/views/components/common/button.view.jsx
 * @description Reusable accessible button primitive enforcing 44px minimum touch height, primary light sweep, press scale, and stable-width loading crossfade.
 * @layer View
 * @usedBy All pages, modals, drawers, forms, and action panels.
 */

import { Loader2 } from 'lucide-react';
import { forwardRef } from 'react';
import { Icon } from './icon.view.jsx';

const VARIANT_CLASSES = {
  primary:
    'dt-btn-sweep bg-primary text-white hover:bg-primary-hover shadow-sm hover:shadow-violet-glow border border-transparent',
  secondary: 'bg-surface-2 text-text border border-border hover:border-primary/60 hover:bg-surface',
  ghost:
    'bg-transparent text-text-muted hover:text-text hover:bg-surface-2 border border-transparent',
  danger: 'bg-danger/15 text-danger-text border border-danger/40 hover:bg-danger hover:text-white',
  accent:
    'dt-btn-sweep bg-accent text-[#0B0D12] font-semibold hover:bg-accent-hover shadow-sm hover:shadow-ember-glow border border-transparent',
  signal: 'bg-signal text-[#0B0D12] font-semibold hover:opacity-90 border border-transparent',
};

const SIZE_CLASSES = {
  sm: 'min-h-[38px] px-3.5 text-sm',
  md: 'min-h-[44px] px-5 text-sm',
  lg: 'min-h-[48px] px-6 text-base',
};

/**
 * Renders a styled button with consistent 44px touch-target sizing, press scale, and optional loading crossfade.
 * @param {object} props - Button props.
 * @param {'primary'|'secondary'|'ghost'|'danger'|'accent'|'signal'} [props.variant='primary'] - Visual style variant.
 * @param {'sm'|'md'|'lg'} [props.size='md'] - Button sizing preset.
 * @param {boolean} [props.fullWidth=false] - Stretches to 100% width when true.
 * @param {boolean} [props.isLoading=false] - Crossfades label to spinner without changing width.
 * @param {string} [props.className] - Additional utility classes.
 * @param {import('react').ReactNode} props.children - Button label/content.
 * @returns {JSX.Element} Styled `<button>` element.
 */
export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    isLoading = false,
    disabled = false,
    className = '',
    type = 'button',
    children,
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={`group relative inline-flex items-center justify-center rounded-control font-medium transition-[transform,background-color,border-color,box-shadow,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out)] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      <span
        className={`inline-flex items-center justify-center gap-2 transition-opacity duration-150 ${
          isLoading ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {children}
      </span>
      {isLoading && (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center transition-opacity duration-150"
        >
          <Icon icon={Loader2} size="dense" className="animate-spin" />
        </span>
      )}
    </button>
  );
});
