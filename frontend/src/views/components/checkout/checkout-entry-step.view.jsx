/**
 * @file src/views/components/checkout/checkout-entry-step.view.jsx
 * @description Entry selector allowing customers to continue as guest or sign in as a returning customer.
 * @layer View
 * @usedBy CheckoutPage.
 */

import { ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useAuthController } from '../../../controllers/auth.controller.js';
import { AccordionPanel } from '../common/accordion-panel.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the checkout customer entry mode selector and inline returning-customer login form.
 * @param {object} props - Component props.
 * @param {'guest'|'returning'} props.entryMode - Active mode.
 * @param {(mode: 'guest'|'returning') => void} props.onSelectMode - Mode switcher.
 * @param {(user: object) => void} props.onLoginSuccess - Prefill callback after login.
 * @returns {JSX.Element} Checkout entry card.
 */
export function CheckoutEntryStep({ entryMode, onSelectMode, onLoginSuccess }) {
  const user = useAuthController((s) => s.user);
  const isLoading = useAuthController((s) => s.isLoading);
  const error = useAuthController((s) => s.error);
  const fieldErrors = useAuthController((s) => s.fieldErrors);
  const signIn = useAuthController((s) => s.signIn);
  const signInWithGoogle = useAuthController((s) => s.signInWithGoogle);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (user) {
    return (
      <div className="dt-card flex flex-wrap items-center justify-between gap-3 border-success/40 bg-success/5 p-4">
        <div className="flex items-center gap-3">
          <Icon icon={UserCheck} size="default" className="text-success" />
          <div>
            <p className="text-sm font-semibold text-text">Signed in as {user.name}</p>
            <p className="text-xs text-text-muted">{user.email}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
          <Icon icon={ShieldCheck} size="dense" />
          Account linked
        </span>
      </div>
    );
  }

  const handleEmailLogin = async (event) => {
    event.preventDefault();
    const ok = await signIn({ email, password });
    if (ok) {
      onLoginSuccess(useAuthController.getState().user);
    }
  };

  const handleGoogleLogin = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      onLoginSuccess(useAuthController.getState().user);
    }
  };

  return (
    <div className="dt-card space-y-4 p-5">
      <h2 className="font-heading text-lg font-bold text-text">1. Customer Options</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onSelectMode('guest')}
          className={`flex items-start gap-3 rounded-control border p-4 text-left transition-colors ${
            entryMode === 'guest'
              ? 'border-primary bg-primary/10'
              : 'border-border bg-surface-2/50 hover:border-primary/40'
          }`}
        >
          <Icon icon={UserPlus} size="default" className="mt-0.5 shrink-0 text-primary" />
          <span>
            <span className="block text-sm font-semibold text-text">
              New customer, continue as guest
            </span>
            <span className="block text-xs text-text-muted">
              Fast checkout with email & Nepali mobile number
            </span>
          </span>
        </button>

        <button
          type="button"
          aria-expanded={entryMode === 'returning'}
          aria-controls="checkout-returning-login-panel"
          onClick={() => onSelectMode('returning')}
          className={`flex items-start gap-3 rounded-control border p-4 text-left transition-colors ${
            entryMode === 'returning'
              ? 'border-primary bg-primary/10'
              : 'border-border bg-surface-2/50 hover:border-primary/40'
          }`}
        >
          <Icon icon={UserCheck} size="default" className="mt-0.5 shrink-0 text-signal-text" />
          <span>
            <span className="block text-sm font-semibold text-text">
              Returning customer, log in
            </span>
            <span className="block text-xs text-text-muted">
              Sign in with Google or email to link your order
            </span>
          </span>
        </button>
      </div>

      <AccordionPanel id="checkout-returning-login-panel" isOpen={entryMode === 'returning'}>
        <div className="space-y-4 border-t border-border pt-4">
          <Button variant="secondary" fullWidth disabled={isLoading} onClick={handleGoogleLogin}>
            Continue with Google
          </Button>

          <form onSubmit={handleEmailLogin} className="grid gap-3 sm:grid-cols-2">
            <div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Returning customer email"
                className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-text-muted"
              />
              {fieldErrors.email && <p className="mt-1 text-xs text-danger">{fieldErrors.email}</p>}
            </div>
            <div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Returning customer password"
                className="min-h-[44px] w-full rounded-control border border-border bg-surface-2 px-3.5 text-sm text-text placeholder:text-text-muted"
              />
              {fieldErrors.password && (
                <p className="mt-1 text-xs text-danger">{fieldErrors.password}</p>
              )}
            </div>
            {error && <p className="text-xs text-danger sm:col-span-2">{error}</p>}
            <div className="sm:col-span-2">
              <Button type="submit" isLoading={isLoading}>
                Log in & Continue
              </Button>
            </div>
          </form>
        </div>
      </AccordionPanel>
    </div>
  );
}
