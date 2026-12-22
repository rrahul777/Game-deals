/**
 * @file src/views/components/account/login-form.view.jsx
 * @description Right-hand Account auth panel with AccordionPanel Sign-Up expansion, loading crossfade, and one-shot error shake.
 * @layer View
 * @usedBy AccountPage.
 */

import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useAuthController } from '../../../controllers/auth.controller.js';
import { useToastController } from '../../../controllers/toast.controller.js';
import { useCaptchaChallenge } from '../../../controllers/use-captcha-challenge.js';
import { AccordionPanel } from '../common/accordion-panel.view.jsx';
import { Button } from '../common/button.view.jsx';
import { CaptchaField } from '../common/captcha-field.view.jsx';
import { GameDealsText } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the mock login and registration form.
 * @returns {JSX.Element} Auth form card.
 */
export function LoginForm() {
  const navigate = useNavigate();
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorShakeKey, setErrorShakeKey] = useState(0);

  const [googleNotice, setGoogleNotice] = useState(false);
  const [captchaVisible, setCaptchaVisible] = useState(false);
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
    resetCaptchaState,
  } = useCaptchaChallenge({ enabled: captchaVisible });

  const isLoading = useAuthController((s) => s.isLoading);
  const error = useAuthController((s) => s.error);
  const errorCode = useAuthController((s) => s.errorCode);
  const fieldErrors = useAuthController((s) => s.fieldErrors);
  const signIn = useAuthController((s) => s.signIn);
  const signUp = useAuthController((s) => s.signUp);
  const signInWithGoogle = useAuthController((s) => s.signInWithGoogle);
  const clearErrors = useAuthController((s) => s.clearErrors);
  const showToast = useToastController((s) => s.showToast);

  const handleToggleMode = () => {
    clearErrors();
    setGoogleNotice(false);
    setCaptchaVisible(false);
    resetCaptchaState();
    setIsSignup((prev) => !prev);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setGoogleNotice(false);
    setCaptchaError('');

    if (!isSignup && captchaVisible && captcha?.captchaId && !captchaAnswer.trim()) {
      setCaptchaError('Please enter the 5-character security verification code.');
      setErrorShakeKey((prev) => prev + 1);
      return;
    }

    const signedInUser = isSignup
      ? await signUp({ name, email, password })
      : await signIn({
          email,
          password,
          ...(captchaVisible
            ? { captchaId: captcha?.captchaId, captchaAnswer, requireCaptcha: true }
            : {}),
        });

    if (signedInUser) {
      if (signedInUser.role === 'admin') {
        showToast({
          message: 'Signed in as Admin — opening Admin Panel!',
          type: 'success',
        });
        navigate(ROUTE_PATHS.ADMIN);
        return;
      }
      showToast({
        message: isSignup ? 'Account created & signed in!' : 'Signed in successfully!',
        type: 'success',
      });
    } else {
      const latest = useAuthController.getState();
      if (!isSignup && (latest.captchaRequired || captchaVisible)) {
        const wasVisible = captchaVisible;
        setCaptchaVisible(true);
        setCaptchaAnswer('');
        if (latest.errorCode?.startsWith('CAPTCHA_')) {
          setCaptchaError(latest.error || 'Please enter the new security code.');
        }
        if (wasVisible) {
          loadCaptcha();
        }
      }
      setErrorShakeKey((prev) => prev + 1);
    }
  };

  const handleGoogle = async () => {
    const ok = await signInWithGoogle();
    if (!ok) {
      setGoogleNotice(true);
      setErrorShakeKey((prev) => prev + 1);
      showToast({
        message: 'Google sign-in feature is not applied yet. Please use Email below.',
        type: 'info',
      });
    }
  };

  return (
    <div className="dt-card flex flex-col justify-center space-y-6 p-7 sm:p-10">
      <div className="space-y-1">
        <h2 className="font-heading text-2xl font-bold text-text">
          {isSignup ? (
            <>
              Create your <GameDealsText /> account
            </>
          ) : (
            'Log in or continue with email'
          )}
        </h2>
        <p className="text-sm text-text-muted">
          Sign in or create an account to view your orders and faster Nepal checkout.
        </p>
      </div>

      <Button variant="secondary" fullWidth disabled={isLoading} onClick={handleGoogle}>
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        Continue with Google
      </Button>

      {googleNotice && (
        <p
          role="status"
          className="rounded-control border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs font-medium text-warning-text"
        >
          This feature has not been applied yet (frontend demo). Please sign in or create an account
          using Email below.
        </p>
      )}

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 shrink-0 text-xs uppercase text-text-muted">or with email</span>
        <div className="flex-grow border-t border-border" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AccordionPanel id="auth-signup-name-panel" isOpen={isSignup}>
          <div className="space-y-1.5 pb-1">
            <label htmlFor="auth-name" className="block text-xs font-medium text-text-muted">
              Full name
            </label>
            <input
              id="auth-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Prashant Gurung"
              className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-text-muted"
            />
            {fieldErrors.name && (
              <p
                key={`auth-name-err-${errorShakeKey}`}
                className="dt-error-shake text-xs text-danger-text"
              >
                {fieldErrors.name}
              </p>
            )}
          </div>
        </AccordionPanel>

        <div className="space-y-1.5">
          <label htmlFor="auth-email" className="block text-xs font-medium text-text-muted">
            Email address
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-text-muted"
          />
          {fieldErrors.email && (
            <p
              key={`auth-email-err-${errorShakeKey}`}
              className="dt-error-shake text-xs text-danger-text"
            >
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="auth-password" className="block text-xs font-medium text-text-muted">
            Password (min 6 characters)
          </label>
          <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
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
            <p
              key={`auth-pass-err-${errorShakeKey}`}
              className="dt-error-shake text-xs text-danger-text"
            >
              {fieldErrors.password}
            </p>
          )}
        </div>

        {!isSignup && captchaVisible && (
          <CaptchaField
            inputId="account-login-captcha"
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

        {error && !errorCode?.startsWith('CAPTCHA_') && (
          <p
            key={`auth-global-err-${errorShakeKey}`}
            role="alert"
            className="dt-error-shake text-xs font-medium text-danger-text"
          >
            {error}
          </p>
        )}

        <Button type="submit" fullWidth isLoading={isLoading}>
          {isSignup ? 'Create account' : 'Log in'}
        </Button>
      </form>

      <div className="border-t border-border pt-4 text-center text-sm text-text-muted">
        {isSignup ? (
          <>
            Already have a <GameDealsText /> account?
          </>
        ) : (
          <>
            New to <GameDealsText />?
          </>
        )}{' '}
        <button
          type="button"
          aria-expanded={isSignup}
          aria-controls="auth-signup-name-panel"
          onClick={handleToggleMode}
          className="dt-link-pill px-3 py-1 text-xs text-primary-text"
        >
          {isSignup ? 'Sign in instead' : 'Create account'}
        </button>
      </div>
    </div>
  );
}
