/**
 * @file src/views/components/layout/mobile-menu-drawer.view.jsx
 * @description Always-mounted left-sliding mobile navigation drawer with focus trap, inert closed state, and staggered links.
 * @layer View
 * @usedBy SiteHeaderView.
 */

import { X } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { FEATURE_FLAGS } from '../../../constants/app-config.constant.js';
import { ROUTE_PATHS, buildCategoryRoute } from '../../../constants/route-paths.constant.js';
import { useAuthController } from '../../../controllers/auth.controller.js';
import { useDialogA11y } from '../../../controllers/use-dialog-a11y.controller.js';
import { getCategoriesSync } from '../../../services/product.service.js';
import { GameDealsLogo } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { RgbLightLine } from '../common/rgb-light-line.view.jsx';

/**
 * Renders the always-mounted left-sliding mobile navigation drawer.
 * @param {{ isOpen: boolean, onClose: () => void }} props - Drawer state and close callback.
 * @returns {JSX.Element} Mobile menu overlay.
 */
export function MobileMenuDrawer({ isOpen, onClose }) {
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const user = useAuthController((s) => s.user);
  const categories = getCategoriesSync();

  useDialogA11y({
    isOpen,
    overlayRef,
    panelRef,
    onClose,
  });

  const storefrontLinks = [
    { to: ROUTE_PATHS.HOME, label: 'Home' },
    { to: ROUTE_PATHS.PRODUCTS, label: 'All Gear' },
    { to: ROUTE_PATHS.CATEGORIES, label: 'All Categories' },
    { to: ROUTE_PATHS.BRANDS, label: 'Explore Brands' },
    { to: ROUTE_PATHS.COMPARE, label: 'Compare Gear' },
    { to: ROUTE_PATHS.PLAY_GAME, label: 'Play Free Games' },
    ...(FEATURE_FLAGS.ENABLE_STOREFRONT_ACCOUNT
      ? [
          { to: ROUTE_PATHS.ACCOUNT, label: 'Account & Orders' },
          ...(user?.role === 'admin' ? [{ to: ROUTE_PATHS.ADMIN, label: 'Admin Panel' }] : []),
        ]
      : []),
  ];

  const testerLinks = [
    { to: `${ROUTE_PATHS.HARDWARE_TESTER}?tab=keyboard`, label: 'Keyboard Tester' },
    { to: `${ROUTE_PATHS.HARDWARE_TESTER}?tab=mouse`, label: 'Mouse Tester' },
    { to: `${ROUTE_PATHS.HARDWARE_TESTER}?tab=controller`, label: 'Controller Tester' },
    { to: `${ROUTE_PATHS.HARDWARE_TESTER}?tab=audio`, label: 'Audio Stereo Tester' },
  ];

  const supportLinks = [
    { to: ROUTE_PATHS.SUPPORT, label: 'Contact & Store' },
    { to: ROUTE_PATHS.SHIPPING, label: 'Shipping & Delivery' },
    { to: ROUTE_PATHS.WARRANTY, label: '1-Year Warranty' },
    { to: ROUTE_PATHS.RETURNS, label: 'Returns & Exchanges' },
  ];

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-50 flex bg-black/70 md:hidden ${
        isOpen
          ? 'pointer-events-auto opacity-100 backdrop-blur-sm'
          : 'pointer-events-none opacity-0'
      }`}
      style={{
        visibility: isOpen ? 'visible' : 'hidden',
        transition: isOpen
          ? 'opacity var(--dur-medium) var(--ease-out), visibility 0s linear 0s'
          : 'opacity 250ms var(--ease-in), visibility 0s linear 250ms',
      }}
      role="dialog"
      aria-modal={isOpen ? 'true' : undefined}
      aria-hidden={!isOpen}
      aria-label="Mobile navigation menu"
      onClick={onClose}
    >
      <aside
        id="mobile-menu-drawer"
        ref={panelRef}
        tabIndex={-1}
        className={`flex h-full w-80 max-w-[85vw] flex-col overflow-y-auto border-r border-border bg-surface p-5 shadow-2xl ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          transition: isOpen
            ? 'transform var(--dur-medium) var(--ease-out)'
            : 'transform 250ms var(--ease-in)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <Link to={ROUTE_PATHS.HOME} onClick={onClose}>
            <GameDealsLogo variant="icon" size="sm" rgbGlow />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
          >
            <Icon icon={X} size="default" />
          </button>
        </div>

        <nav className="space-y-6" aria-label="Mobile menu links">
          <div className="space-y-1">
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Storefront
            </p>
            {storefrontLinks.map((item, idx) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={onClose}
                style={{ '--item-index': idx }}
                className={`block rounded-control px-3 py-2.5 text-sm font-medium text-text hover:bg-surface-2 ${
                  isOpen ? 'dt-menu-stagger' : ''
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="space-y-1">
            <div className="space-y-1.5 px-2 pb-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Test Gear
              </p>
              <RgbLightLine mobileOnly={false} />
            </div>
            {testerLinks.map((item, idx) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={onClose}
                style={{ '--item-index': idx + storefrontLinks.length }}
                className={`block rounded-control px-3 py-2 text-sm text-text-muted hover:bg-surface-2 hover:text-text ${
                  isOpen ? 'dt-menu-stagger' : ''
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="space-y-2">
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Categories
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={buildCategoryRoute(cat.slug)}
                  onClick={onClose}
                  className="truncate rounded-control bg-surface-2 px-2.5 py-2 text-xs font-medium text-text hover:text-primary-text"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-1 border-t border-border pt-4">
            <p className="px-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Support
            </p>
            {supportLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={onClose}
                className="block rounded-control px-3 py-2 text-xs text-text-muted hover:bg-surface-2 hover:text-text"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      </aside>
    </div>
  );
}
