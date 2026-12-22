/**
 * @file src/views/pages/account.page.jsx
 * @description Account page (/account) showing the split login/signup experience when signed out, or user dashboard when signed in.
 * @layer View
 * @usedBy AppRoutes.
 */

import { LogOut, Package, ShieldCheck, ShoppingCart, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FEATURE_FLAGS } from '../../constants/app-config.constant.js';
import { ROUTE_PATHS } from '../../constants/route-paths.constant.js';
import { useAuthController } from '../../controllers/auth.controller.js';
import { useToastController } from '../../controllers/toast.controller.js';
import { LoginForm } from '../components/account/login-form.view.jsx';
import { LoginSplitPanel } from '../components/account/login-split-panel.view.jsx';
import { Badge } from '../components/common/badge.view.jsx';
import { Button } from '../components/common/button.view.jsx';
import { Icon } from '../components/common/icon.view.jsx';

/**
 * Renders either the split auth view or the signed-in customer account overview.
 * @returns {JSX.Element} Account page view.
 */
export function AccountPage() {
  const user = useAuthController((s) => s.user);
  const signOut = useAuthController((s) => s.signOut);
  const showToast = useToastController((s) => s.showToast);

  if (!user) {
    return (
      <div className="dt-container py-8 md:py-14">
        <div className="grid gap-6 lg:grid-cols-2">
          <LoginSplitPanel />
          <LoginForm />
        </div>
      </div>
    );
  }

  const handleSignOut = () => {
    signOut();
    showToast({ message: 'Signed out', type: 'info' });
  };

  return (
    <div className="dt-container py-10 md:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="dt-card flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Icon icon={User} size="tab" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold text-text">{user.name}</h1>
                <Badge tone={user.role === 'admin' ? 'accent' : 'signal'}>
                  {user.role === 'admin' ? 'Admin' : user.provider}
                </Badge>
              </div>
              <p className="text-sm text-text-muted">{user.email}</p>
            </div>
          </div>

          <Button variant="secondary" onClick={handleSignOut}>
            <Icon icon={LogOut} size="dense" />
            Sign out
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {FEATURE_FLAGS.ENABLE_STOREFRONT_ACCOUNT && user.role === 'admin' && (
            <Link
              to={ROUTE_PATHS.ADMIN}
              className="dt-card dt-card-interactive border-primary/45 bg-primary/10 p-6 sm:col-span-2"
            >
              <Icon icon={ShieldCheck} size={24} className="text-primary-text" />
              <h2 className="mt-4 font-heading text-lg font-bold text-text">Admin Control Panel</h2>
              <p className="mt-1 text-sm text-text-muted">
                Manage brands, products, stock status, image URLs, free games, and inspect customer
                orders.
              </p>
            </Link>
          )}

          <Link to={ROUTE_PATHS.ACCOUNT_ORDERS} className="dt-card dt-card-interactive p-6">
            <Icon icon={Package} size={24} className="text-primary" />
            <h2 className="mt-4 font-heading text-lg font-bold text-text">Your Orders</h2>
            <p className="mt-1 text-sm text-text-muted">
              Inspect past and newly placed mock checkout orders.
            </p>
          </Link>

          <Link to={ROUTE_PATHS.PRODUCTS} className="dt-card dt-card-interactive p-6">
            <Icon icon={ShoppingCart} size={24} className="text-signal-text" />
            <h2 className="mt-4 font-heading text-lg font-bold text-text">Continue Shopping</h2>
            <p className="mt-1 text-sm text-text-muted">
              Explore keyboards, mice, monitors, and studio peripherals.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
