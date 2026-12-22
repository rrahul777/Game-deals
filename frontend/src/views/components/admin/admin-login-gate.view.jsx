/**
 * @file src/views/components/admin/admin-login-gate.view.jsx
 * @description Direct /admin sign-in page displayed when visiting `/admin` without an active Administrator session.
 * @layer View
 * @usedBy AdminPage.
 */

import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useAuthController } from '../../../controllers/auth.controller.js';
import { useToastController } from '../../../controllers/toast.controller.js';
import { useCaptchaChallenge } from '../../../controllers/use-captcha-challenge.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { CaptchaField } from '../common/captcha-field.view.jsx';
import { GameDealsLogo } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the dedicated role-verified Administrator login card directly on `/admin`.
 * @returns {JSX.Element} Admin login gate.
 */
export function AdminLoginGate() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roleError, setRoleError] = useState('');

  const {
    captcha,
    captchaAnswer,
    setCaptchaAnswer,
    captchaLoading,
    captchaFetchError,
    captchaError,
    setCaptchaError,
    loadCaptcha,
    handleRefreshCaptcha,
  } = useCaptchaChallenge({ enabled: true });

  const isLoading = useAuthController((s) => s.isLoading);
  const authError = useAuthController((s) => s.error);
  const errorCode = useAuthController((s) => s.errorCode);
  const fieldErrors = useAuthController((s) => s.fieldErrors);
  const signIn = useAuthController((s) => s.signIn);
  const signOut = useAuthController((s) => s.signOut);
  const showToast = useToastController((s) => s.showToast);

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    setRoleError('');
    setCaptchaError('');

    if (captcha?.captchaId && !captchaAnswer.trim()) {
      setCaptchaError('Please enter the 5-character security verification code.');
      return;
    }

    const signedInUser = await signIn({
      email,
      password,
      captchaId: captcha?.captchaId,
      captchaAnswer,
      portal: 'admin',
      requireCaptcha: true,
    });

    if (!signedInUser) {
      const latest = useAuthController.getState();
      if (latest.errorCode?.startsWith('CAPTCHA_')) {
        setCaptchaError(latest.error || 'Please verify the new security code.');
      }
      setCaptchaAnswer('');
      loadCaptcha();
      return;
    }

    if (signedInUser.role !== 'admin') {
      signOut();
      setRoleError('Access denied: this account does not have Administrator privileges.');
      showToast({ message: 'Admin privileges required for /admin access.', type: 'error' });
      setCaptchaAnswer('');
      loadCaptcha();
      return;
    }

    showToast({ message: 'Signed in to Admin Control Panel!', type: 'success' });
  };

  const showCaptchaWidget = Boolean(captcha || captchaLoading || captchaFetchError);
  const isCaptchaAuthErr = Boolean(errorCode?.startsWith('CAPTCHA_'));
  const displayError = roleError || (!isCaptchaAuthErr ? authError : '');

  return (
    <div className="dt-container py-12 md:py-20">
      <div
        data-scroll-band
        data-spotlight
        className="dt-card dt-spotlight-surface mx-auto max-w-md space-y-6 border-primary/40 bg-surface p-7 shadow-xl sm:p-8"
      >
        <div className="relative z-10 flex items-center justify-between gap-3 border-b border-border pb-4">
          <GameDealsLogo variant="full" size="sm" />
          <Badge tone="accent">
            <Icon icon={ShieldCheck} size={14} />
            Admin Portal
          </Badge>
        </div>

        <div className="relative z-10 space-y-1.5">
          <h1 data-scroll-heading className="font-heading text-2xl font-bold text-text">
            Admin Sign In
          </h1>
          <p className="text-xs leading-relaxed text-text-muted">
            Restricted store management portal for Brands, Products, Stock, Free Games, and Orders.
          </p>
        </div>

        <form onSubmit={handleAdminLogin} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="admin-login-email"
              className="block text-xs font-medium text-text-muted"
            >
              Admin Email Address
            </label>
            <input
              id="admin-login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-text-muted"
            />
            {fieldErrors.email && <p className="text-xs text-danger-text">{fieldErrors.email}</p>}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-login-password"
              className="block text-xs font-medium text-text-muted"
            >
              Admin Password
            </label>
            <div className="relative">
              <input
                id="admin-login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 pl-3.5 pr-11 text-sm text-text placeholder:text-text-muted"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface hover:text-text"
              >
                {showPassword ? (
                  <Icon icon={EyeOff} size="dense" />
                ) : (
                  <Icon icon={Eye} size="dense" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="text-xs text-danger-text">{fieldErrors.password}</p>
            )}
          </div>

          {showCaptchaWidget && (
            <CaptchaField
              inputId="admin-login-captcha"
              captcha={captcha}
              loading={captchaLoading}
              fetchError={captchaFetchError}
              error={captchaError}
              value={captchaAnswer}
              onChange={(next) => {
                setCaptchaAnswer(next);
                if (captchaError) setCaptchaError('');
              }}
              onRefresh={handleRefreshCaptcha}
            />
          )}

          {displayError && (
            <p
              role="alert"
              className="rounded-control border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger-text"
            >
              {displayError}
            </p>
          )}

          <Button type="submit" fullWidth isLoading={isLoading}>
            <Icon icon={Lock} size="dense" />
            Sign In to Admin Dashboard
          </Button>
        </form>

        <div className="border-t border-border pt-4 text-center">
          <Link
            to={ROUTE_PATHS.HOME}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-text"
          >
            <Icon icon={ArrowLeft} size={14} />
            Return to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
