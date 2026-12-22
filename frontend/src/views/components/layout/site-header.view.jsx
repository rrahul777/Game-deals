/**
 * @file src/views/components/layout/site-header.view.jsx
 * @description Floating pill sticky navigation bar: left logo pops in first, pill backdrop expands left-to-right while nav items and icon utilities stagger in one by one, plus scroll auto-hide and hover megamenus.
 * @layer View
 * @usedBy MainLayout.
 */

import { ChevronDown, Instagram, Search, ShoppingCart } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { FEATURE_FLAGS, STORE_INFO } from '../../../constants/app-config.constant.js';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useAuthController } from '../../../controllers/auth.controller.js';
import { useCartBadgePing, useCartController } from '../../../controllers/cart.controller.js';
import { useHeaderScrollController } from '../../../controllers/header-scroll.controller.js';
import { useSearchController } from '../../../controllers/search.controller.js';
import { GameDealsLogo } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { CategoriesDropdown } from './categories-dropdown.view.jsx';
import { MobileMenuDrawer } from './mobile-menu-drawer.view.jsx';
import { TestGearDropdown } from './test-gear-dropdown.view.jsx';
import { ThemeToggle } from './theme-toggle.view.jsx';

/**
 * Renders the floating pill sticky storefront header across desktop and mobile viewports.
 * @returns {JSX.Element} Top `<header>` landmark.
 */
export function SiteHeader() {
  const [openMenu, setOpenMenu] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef(null);
  const hoverCloseTimerRef = useRef(null);

  const isNavbarVisible = useHeaderScrollController(Boolean(openMenu) || mobileMenuOpen);
  const items = useCartController((s) => s.items);
  const openDrawer = useCartController((s) => s.openDrawer);
  const openSearch = useSearchController((s) => s.openSearch);
  const user = useAuthController((s) => s.user);

  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const { isPinging: isCartBadgePinging, stopPing: stopCartBadgePing } =
    useCartBadgePing(cartCount);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
    };
  }, []);

  const handleMenuEnter = (menuName) => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
    setOpenMenu(menuName);
  };

  const handleMenuLeave = () => {
    if (hoverCloseTimerRef.current) clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = setTimeout(() => {
      setOpenMenu(null);
      hoverCloseTimerRef.current = null;
    }, 120);
  };

  const navLinkClass = ({ isActive }) =>
    `dt-nav-step px-4 py-1.5 rounded-pill border text-sm font-medium transition-all duration-200 ease-out ${
      isActive
        ? 'border-border bg-surface-2 text-text shadow-sm'
        : 'border-transparent text-text-muted hover:border-border hover:bg-text/[0.11] dark:hover:bg-white/[0.14] hover:text-text hover:shadow-[0_2px_8px_rgba(0,0,0,0.22)]'
    }`;

  return (
    <>
      <header
        ref={headerRef}
        data-visible={isNavbarVisible ? 'true' : 'false'}
        className={`sticky top-3 z-40 px-2.5 will-change-transform transition-[transform,opacity] duration-300 ease-out sm:px-4 md:px-6 ${
          isNavbarVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-[calc(100%+24px)] opacity-0 pointer-events-none'
        }`}
      >
        <div className="relative mx-auto grid h-14 max-w-container grid-cols-[auto_1fr_auto] items-center gap-2 px-3 md:flex md:justify-between md:gap-3 md:px-6">
          {/* Expanding left-to-right opaque pill surface backdrop (avoids full-width GPU blur lag during scroll) */}
          <div
            aria-hidden="true"
            className="dt-navbar-pill dt-navbar-expand-ltr pointer-events-none absolute inset-0 z-0 w-full rounded-full border border-border bg-surface/[0.97]"
          />

          {/* Step 1: Mobile left menu toggle (Hamburger to X) + Desktop left-anchored Brand Logo */}
          <div className="relative z-10 flex min-w-0 items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu-drawer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="dt-logo-pop-left flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text transition-colors duration-[var(--dur-base)] ease-[var(--ease-out)] hover:bg-surface-2 active:scale-95 md:hidden"
            >
              <span
                className="dt-hamburger"
                data-open={mobileMenuOpen ? 'true' : 'false'}
                aria-hidden="true"
              >
                <span className="dt-hamburger-line dt-hamburger-line-1" />
                <span className="dt-hamburger-line dt-hamburger-line-2" />
                <span className="dt-hamburger-line dt-hamburger-line-3" />
              </span>
            </button>
            <Link
              to={ROUTE_PATHS.HOME}
              aria-label={`${STORE_INFO.NAME} home`}
              className="dt-logo-pop-left hidden min-w-0 truncate transition-transform duration-200 hover:scale-[1.02] md:inline-flex"
            >
              <GameDealsLogo variant="full" size="sm" showBadge />
            </Link>
          </div>

          {/* Mobile centered logo matching compact 3-control bar */}
          <div className="relative z-10 flex items-center justify-center md:hidden">
            <Link
              to={ROUTE_PATHS.HOME}
              aria-label={`${STORE_INFO.NAME} home`}
              className="dt-logo-pop-center inline-flex items-center justify-center transition-transform duration-200 active:scale-95"
            >
              <GameDealsLogo variant="icon" size="sm" rgbGlow />
            </Link>
          </div>

          {/* Step 2: Desktop centered navigation items reveal one by one left-to-right */}
          <nav
            aria-label="Primary navigation"
            className="relative z-10 hidden items-center gap-1 md:flex"
          >
            <NavLink
              to={ROUTE_PATHS.HOME}
              end
              className={navLinkClass}
              style={{ '--nav-delay': '280ms' }}
            >
              Home
            </NavLink>
            <NavLink
              to={ROUTE_PATHS.PRODUCTS}
              className={navLinkClass}
              style={{ '--nav-delay': '350ms' }}
            >
              All gear
            </NavLink>

            <div
              className="relative"
              onMouseEnter={() => handleMenuEnter('categories')}
              onMouseLeave={handleMenuLeave}
            >
              <button
                type="button"
                aria-expanded={openMenu === 'categories'}
                style={{ '--nav-delay': '420ms' }}
                onClick={() => setOpenMenu((prev) => (prev === 'categories' ? null : 'categories'))}
                className={`dt-nav-step inline-flex items-center gap-1 rounded-pill border px-3.5 py-1.5 text-sm font-medium transition-all duration-200 ease-out ${
                  openMenu === 'categories'
                    ? 'border-border bg-text/[0.11] dark:bg-white/[0.14] text-text shadow-[0_2px_8px_rgba(0,0,0,0.22)]'
                    : 'border-transparent text-text-muted hover:border-border hover:bg-text/[0.11] dark:hover:bg-white/[0.14] hover:text-text hover:shadow-[0_2px_8px_rgba(0,0,0,0.22)]'
                }`}
              >
                Categories
                <Icon
                  icon={ChevronDown}
                  size="dense"
                  className={`transition-transform duration-[var(--dur-base)] ${
                    openMenu === 'categories' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openMenu === 'categories' && (
                <CategoriesDropdown onClose={() => setOpenMenu(null)} />
              )}
            </div>

            <div
              className="relative"
              onMouseEnter={() => handleMenuEnter('tester')}
              onMouseLeave={handleMenuLeave}
            >
              <button
                type="button"
                aria-expanded={openMenu === 'tester'}
                style={{ '--nav-delay': '490ms' }}
                onClick={() => setOpenMenu((prev) => (prev === 'tester' ? null : 'tester'))}
                className={`dt-nav-step inline-flex items-center gap-1 rounded-pill border px-3.5 py-1.5 text-sm font-medium transition-all duration-200 ease-out ${
                  openMenu === 'tester'
                    ? 'border-border bg-text/[0.11] dark:bg-white/[0.14] text-text shadow-[0_2px_8px_rgba(0,0,0,0.22)]'
                    : 'border-transparent text-text-muted hover:border-border hover:bg-text/[0.11] dark:hover:bg-white/[0.14] hover:text-text hover:shadow-[0_2px_8px_rgba(0,0,0,0.22)]'
                }`}
              >
                Test Gear
                <Icon
                  icon={ChevronDown}
                  size="dense"
                  className={`transition-transform duration-[var(--dur-base)] ${
                    openMenu === 'tester' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openMenu === 'tester' && <TestGearDropdown onClose={() => setOpenMenu(null)} />}
            </div>

            <NavLink
              to={ROUTE_PATHS.PLAY_GAME}
              className={navLinkClass}
              style={{ '--nav-delay': '525ms' }}
            >
              Play Games
            </NavLink>

            {FEATURE_FLAGS.ENABLE_STOREFRONT_ACCOUNT && (
              <>
                <NavLink
                  to={ROUTE_PATHS.ACCOUNT}
                  className={navLinkClass}
                  style={{ '--nav-delay': '560ms' }}
                >
                  {user ? user.name.split(' ')[0] : 'Account'}
                </NavLink>
                {user?.role === 'admin' && (
                  <NavLink
                    to={ROUTE_PATHS.ADMIN}
                    className={navLinkClass}
                    style={{ '--nav-delay': '600ms' }}
                  >
                    Admin
                  </NavLink>
                )}
              </>
            )}
          </nav>

          {/* Step 3: Mobile right theme toggle + Desktop utility icon bar */}
          <div className="relative z-10 flex shrink-0 items-center justify-end gap-1">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search products (Press /)"
              title="Search (/)"
              style={{ '--nav-delay': '640ms' }}
              className="dt-nav-step hidden h-10 w-10 items-center justify-center rounded-full text-text-muted transition-all duration-200 hover:scale-105 hover:bg-text/[0.11] dark:hover:bg-white/[0.14] hover:text-text hover:shadow-[0_2px_8px_rgba(0,0,0,0.18)] active:scale-95 md:flex"
            >
              <Icon icon={Search} size="default" />
            </button>

            <a
              href={STORE_INFO.INSTAGRAM_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="GAME DEALS on Instagram"
              style={{ '--nav-delay': '700ms' }}
              className="dt-nav-step hidden h-10 w-10 items-center justify-center rounded-full text-text-muted transition-all duration-200 hover:scale-105 hover:bg-text/[0.11] dark:hover:bg-white/[0.14] hover:text-text hover:shadow-[0_2px_8px_rgba(0,0,0,0.18)] active:scale-95 md:inline-flex"
            >
              <Icon icon={Instagram} size="default" />
            </a>

            <ThemeToggle className="dt-nav-step" style={{ '--nav-delay': '760ms' }} />

            <button
              type="button"
              data-cart-target="desktop"
              onClick={openDrawer}
              aria-label={`Open shopping cart (${cartCount} items)`}
              style={{ '--nav-delay': '820ms' }}
              className="dt-nav-step relative hidden h-10 w-10 items-center justify-center rounded-full text-text transition-all duration-200 hover:scale-105 hover:bg-text/[0.11] dark:hover:bg-white/[0.14] hover:shadow-[0_2px_8px_rgba(0,0,0,0.18)] active:scale-95 md:flex"
            >
              <Icon icon={ShoppingCart} size="default" />
              {cartCount > 0 && (
                <span
                  onAnimationEnd={stopCartBadgePing}
                  className={`absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center overflow-hidden rounded-pill bg-primary px-1 font-mono text-[10px] font-bold leading-none text-white ${
                    isCartBadgePinging ? 'dt-badge-ping' : ''
                  }`}
                >
                  <span key={cartCount} className="dt-number-roll">
                    {cartCount}
                  </span>
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <MobileMenuDrawer isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
    </>
  );
}
