/**
 * @file src/views/layouts/main.layout.jsx
 * @description Global page shell composing SiteHeader, main content outlet, SiteFooter, MobileTabBar, CartDrawer, SearchModal, and ToastBanner.
 * @layer View
 * @usedBy AppRoutes.
 */

import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import {
  getLenisInstance,
  useScrollMotion,
  useSmoothScroll,
} from '../../controllers/use-scroll-motion.controller.js';
import { CartDrawer } from '../components/cart/cart-drawer.view.jsx';
import { AdminSessionGuard } from '../components/admin/admin-session-guard.view.jsx';
import { ScrollProgress } from '../components/common/scroll-progress.view.jsx';
import { ToastBanner } from '../components/common/toast.view.jsx';
import { MobileTabBar } from '../components/layout/mobile-tab-bar.view.jsx';
import { RadialMenu } from '../components/layout/radial-menu.view.jsx';
import { SearchModal } from '../components/layout/search-modal.view.jsx';
import { SiteFooter } from '../components/layout/site-footer.view.jsx';
import { SiteHeader } from '../components/layout/site-header.view.jsx';
import { FreeGameModal } from '../components/promo/free-game-modal.view.jsx';
import { FullScreenConfettiEffect } from '../components/promo/fullscreen-confetti-effect.view.jsx';
import { LineupIntroModal } from '../components/promo/lineup-intro-modal.view.jsx';

/**
 * Renders the shared storefront shell and scrolls to top on route navigation.
 * @returns {JSX.Element} Main layout wrapper.
 */
export function MainLayout() {
  const { pathname, hash } = useLocation();
  const shellRef = useRef(null);

  useSmoothScroll();
  useScrollMotion(shellRef, { routeKey: pathname });

  useEffect(() => {
    if (!hash) {
      const lenis = getLenisInstance();
      if (lenis) {
        lenis.scrollTo(0, { immediate: true });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, [pathname, hash]);

  return (
    <div ref={shellRef} className="relative z-0 flex min-h-screen flex-col bg-bg text-text">
      <AdminSessionGuard />
      <ScrollProgress />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <SiteHeader />

      <main id="main-content" className="flex-1">
        <div key={pathname} className="dt-route-in">
          <Outlet />
        </div>
      </main>

      <SiteFooter />
      <RadialMenu />
      <MobileTabBar />
      <CartDrawer />
      <LineupIntroModal />
      <FreeGameModal />
      <FullScreenConfettiEffect />
      <SearchModal />
      <ToastBanner />
    </div>
  );
}
