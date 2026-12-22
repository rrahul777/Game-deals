/**
 * @file src/views/components/common/captcha-field.view.jsx
 * @description Reusable theme-adaptive SVG CAPTCHA display, refresh button, and 5-character input field.
 * @layer View
 * @usedBy AdminLoginGateView and LoginFormView.
 */

import { RefreshCw, ShieldCheck } from 'lucide-react';
import { Icon } from './icon.view.jsx';

/**
 * Renders a server-issued SVG CAPTCHA image challenge with refresh and 5-character input.
 * @param {object} props - Component props.
 * @param {{ captchaId: string, dataUrl: string, expiresInSec?: number } | null} props.captcha - Active challenge payload.
 * @param {boolean} [props.loading=false] - Whether a CAPTCHA fetch is in flight.
 * @param {string} [props.fetchError=''] - Load failure message if fetching failed.
 * @param {string} [props.error=''] - Inline validation or verification error message.
 * @param {string} props.value - Current user input string.
 * @param {(next: string) => void} props.onChange - Input change callback.
 * @param {() => void} props.onRefresh - Refresh trigger callback.
 * @param {string} [props.inputId='auth-captcha-input'] - Accessible input element ID.
 * @returns {JSX.Element} CAPTCHA widget container.
 */
export function CaptchaField({
  captcha,
  loading = false,
  fetchError = '',
  error = '',
  value,
  onChange,
  onRefresh,
  inputId = 'auth-captcha-input',
}) {
  return (
    <div className="space-y-2 rounded-card border border-border bg-surface-2/50 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-text"
        >
          <Icon icon={ShieldCheck} size="dense" className="text-signal-text" />
          Security Verification Code
        </label>
        <span className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
          5 chars · case-sensitive
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-control border border-border bg-surface p-2">
        {loading && !captcha?.dataUrl ? (
          <div className="flex h-[54px] w-[180px] items-center justify-center rounded text-xs text-text-muted">
            Loading code...
          </div>
        ) : captcha?.dataUrl ? (
          <img
            src={captcha.dataUrl}
            alt="Security verification code"
            width={180}
            height={54}
            draggable={false}
            className="h-[54px] w-[180px] shrink-0 select-none rounded object-contain"
          />
        ) : (
          <div className="flex h-[54px] w-[180px] items-center justify-center rounded px-2 text-center text-xs text-danger-text">
            Code unavailable
          </div>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh security code"
          title="Get a new security code"
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-control border border-border bg-surface-2 px-3 text-xs font-semibold text-text transition-colors hover:border-signal/60 hover:bg-surface-2/80 disabled:opacity-50"
        >
          <Icon
            icon={RefreshCw}
            size="dense"
            className={loading ? 'animate-spin' : ''}
          />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      <input
        id={inputId}
        type="text"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={5}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\s+/g, '').slice(0, 5))}
        placeholder="Enter 5-character code (case-sensitive)"
        aria-describedby={error || fetchError ? `${inputId}-error` : undefined}
        className="min-h-[42px] w-full rounded-control border border-border bg-surface px-3.5 font-mono text-sm font-bold tracking-[0.22em] text-text placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-text-muted focus:border-primary focus:outline-none"
      />

      {(error || fetchError) && (
        <p id={`${inputId}-error`} role="alert" className="text-xs font-medium text-danger-text">
          {error || fetchError}
        </p>
      )}
    </div>
  );
}
