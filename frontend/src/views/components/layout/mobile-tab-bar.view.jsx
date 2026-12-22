/**
 * @file src/views/components/layout/mobile-tab-bar.view.jsx
 * @description Fixed mobile bottom bubble navigation bar with sliding bubble indicator, spring-bouncy tab icons, label expansion, and hide-on-scroll behavior for <=768px viewports.
 * @layer View
 * @usedBy MainLayout.
 */

import { Grid, Home, Search, ShoppingCart, User } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { FEATURE_FLAGS } from '../../../constants/app-config.constant.js';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useCartBadgePing, useCartController } from '../../../controllers/cart.controller.js';
import { useHeaderScrollController } from '../../../controllers/header-scroll.controller.js';
import { useSearchController } from '../../../controllers/search.controller.js';
import { useSlidingIndicator } from '../../../controllers/use-sliding-indicator.controller.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Resolves which mobile tab should show the active bubble highlight.
 * @param {{ pathname: string, isDrawerOpen: boolean, isSearchOpen: boolean }} params - Current UI state.
 * @returns {'home'|'browse'|'cart'|'account'|'search'|null} Active tab key.
 */
function resolveActiveTab({ pathname, isDrawerOpen, isSearchOpen }) {
  if (isDrawerOpen || pathname === ROUTE_PATHS.CART) return 'cart';
  if (isSearchOpen) return 'search';
  if (pathname === ROUTE_PATHS.HOME) return 'home';
  if (FEATURE_FLAGS.ENABLE_STOREFRONT_ACCOUNT && pathname.startsWith(ROUTE_PATHS.ACCOUNT)) {
    return 'account';
  }
  if (
    pathname === ROUTE_PATHS.PRODUCTS ||
    pathname.startsWith('/products') ||
    pathname.startsWith('/brands') ||
    pathname === ROUTE_PATHS.CATEGORIES
  ) {
    return 'browse';
  }
  return null;
}

/**
 * Renders the sticky mobile bottom tab bar with sliding bubble indicator, bouncing active icons, and hide-on-scroll.
 * @returns {JSX.Element} Mobile navigation footer bar.
 */
export function MobileTabBar() {
  const { pathname } = useLocation();
  const items = useCartController((s) => s.items);
  const isDrawerOpen = useCartController((s) => s.isDrawerOpen);
  const openDrawer = useCartController((s) => s.openDrawer);
  const isSearchOpen = useSearchController((s) => s.isOpen);
  const openSearch = useSearchController((s) => s.openSearch);

  const isBarVisible = useHeaderScrollController(isDrawerOpen || isSearchOpen);
  const activeTab = resolveActiveTab({ pathname, isDrawerOpen, isSearchOpen });
  const { containerRef, indicatorRef, registerItem } = useSlidingIndicator(activeTab);

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const { isPinging: isCartBadgePinging, stopPing: stopCartBadgePing } =
    useCartBadgePing(itemCount);

  const itemBaseClass = (active) =>
    `dt-tab-item relative z-10 inline-flex min-h-[44px] items-center justify-center rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-[var(--dur-base)] ease-[var(--ease-out)] ${
      active ? 'text-primary-text' : 'text-text-muted hover:text-text'
    }`;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      data-visible={isBarVisible ? 'true' : 'false'}
      className={`fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface will-change-transform transition-[transform,opacity] duration-[var(--dur-medium)] ease-[var(--ease-out)] md:hidden ${
        isBarVisible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'
      }`}
    >
      <div
        ref={containerRef}
        className="relative mx-auto flex min-h-[58px] max-w-md items-center justify-around px-2 py-1.5"
      >
        {/* Circular/pill sliding bubble behind active tab */}
        <span
          ref={indicatorRef}
          aria-hidden="true"
          className="dt-sliding-pill top-[7px] z-0 h-[44px] rounded-full border border-primary/30 bg-primary/15"
          style={{ opacity: 0 }}
        />

        <NavLink
          ref={registerItem('home')}
          to={ROUTE_PATHS.HOME}
          end
          aria-label="Home"
          data-active={activeTab === 'home' ? 'true' : 'false'}
          className={() => itemBaseClass(activeTab === 'home')}
        >
          <span className="dt-tab-icon inline-flex">
            <Icon icon={Home} size="tab" />
          </span>
          <span aria-hidden="true" className="dt-tab-label-wrap">
            <span className="dt-tab-label-inner pl-1.5">Home</span>
          </span>
        </NavLink>

        <NavLink
          ref={registerItem('browse')}
          to={ROUTE_PATHS.PRODUCTS}
          aria-label="Browse"
          data-active={activeTab === 'browse' ? 'true' : 'false'}
          className={() => itemBaseClass(activeTab === 'browse')}
        >
          <span className="dt-tab-icon inline-flex">
            <Icon icon={Grid} size="tab" />
          </span>
          <span aria-hidden="true" className="dt-tab-label-wrap">
            <span className="dt-tab-label-inner pl-1.5">Browse</span>
          </span>
        </NavLink>

        <button
          ref={registerItem('cart')}
          type="button"
          data-cart-target="mobile"
          aria-label={itemCount > 0 ? `Cart (${itemCount} items)` : 'Cart'}
          data-active={activeTab === 'cart' ? 'true' : 'false'}
          onClick={openDrawer}
          className={itemBaseClass(activeTab === 'cart')}
        >
          <span className="relative inline-flex">
            <span className="dt-tab-icon inline-flex">
              <Icon icon={ShoppingCart} size="tab" />
            </span>
            {itemCount > 0 && (
              <span
                onAnimationEnd={stopCartBadgePing}
                className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center overflow-hidden rounded-pill bg-primary px-1 font-mono text-[10px] font-bold text-white ${
                  isCartBadgePinging ? 'dt-badge-ping' : ''
                }`}
              >
                <span key={itemCount} className="dt-number-roll">
                  {itemCount}
                </span>
              </span>
            )}
          </span>
          <span aria-hidden="true" className="dt-tab-label-wrap">
            <span className="dt-tab-label-inner pl-1.5">Cart</span>
          </span>
        </button>

        {FEATURE_FLAGS.ENABLE_STOREFRONT_ACCOUNT && (
          <NavLink
            ref={registerItem('account')}
            to={ROUTE_PATHS.ACCOUNT}
            aria-label="Account"
            data-active={activeTab === 'account' ? 'true' : 'false'}
            className={() => itemBaseClass(activeTab === 'account')}
          >
            <span className="dt-tab-icon inline-flex">
              <Icon icon={User} size="tab" />
            </span>
            <span aria-hidden="true" className="dt-tab-label-wrap">
              <span className="dt-tab-label-inner pl-1.5">Account</span>
            </span>
          </NavLink>
        )}

        <button
          ref={registerItem('search')}
          type="button"
          aria-label="Search"
          data-active={activeTab === 'search' ? 'true' : 'false'}
          onClick={openSearch}
          className={itemBaseClass(activeTab === 'search')}
        >
          <span className="dt-tab-icon inline-flex">
            <Icon icon={Search} size="tab" />
          </span>
          <span aria-hidden="true" className="dt-tab-label-wrap">
            <span className="dt-tab-label-inner pl-1.5">Search</span>
          </span>
        </button>
      </div>
    </nav>
  );
}
