/**
 * @file src/routes/app-routes.config.jsx
 * @description Central React Router v6 route table mapping all storefront, tool, account, policy, and dynamic category/product URLs.
 * @layer Config
 * @usedBy App.jsx.
 */

import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ROUTE_PATHS } from '../constants/route-paths.constant.js';
import { MainLayout } from '../views/layouts/main.layout.jsx';
import { HomePage } from '../views/pages/home.page.jsx';

function lazyNamed(loader, exportName) {
  return lazy(() => loader().then((mod) => ({ default: mod[exportName] })));
}

const AboutPage = lazyNamed(() => import('../views/pages/about.page.jsx'), 'AboutPage');
const AccountOrdersPage = lazyNamed(
  () => import('../views/pages/account-orders.page.jsx'),
  'AccountOrdersPage'
);
const AccountPage = lazyNamed(() => import('../views/pages/account.page.jsx'), 'AccountPage');
const AdminPage = lazyNamed(() => import('../views/pages/admin.page.jsx'), 'AdminPage');
const BrandsPage = lazyNamed(() => import('../views/pages/brands.page.jsx'), 'BrandsPage');
const CarePage = lazyNamed(() => import('../views/pages/care.page.jsx'), 'CarePage');
const CartPage = lazyNamed(() => import('../views/pages/cart.page.jsx'), 'CartPage');
const CategoriesPage = lazyNamed(
  () => import('../views/pages/categories.page.jsx'),
  'CategoriesPage'
);
const CheckoutPage = lazyNamed(() => import('../views/pages/checkout.page.jsx'), 'CheckoutPage');
const ComparePage = lazyNamed(() => import('../views/pages/compare.page.jsx'), 'ComparePage');
const HardwareTesterPage = lazyNamed(
  () => import('../views/pages/hardware-tester.page.jsx'),
  'HardwareTesterPage'
);
const PlayGamePage = lazyNamed(() => import('../views/pages/play-game.page.jsx'), 'PlayGamePage');
const NotFoundPage = lazyNamed(() => import('../views/pages/not-found.page.jsx'), 'NotFoundPage');
const PaymentsPage = lazyNamed(() => import('../views/pages/payments.page.jsx'), 'PaymentsPage');
const PrivacyPage = lazyNamed(() => import('../views/pages/privacy.page.jsx'), 'PrivacyPage');
const ProductDetailPage = lazyNamed(
  () => import('../views/pages/product-detail.page.jsx'),
  'ProductDetailPage'
);
const ProductListingPage = lazyNamed(
  () => import('../views/pages/product-listing.page.jsx'),
  'ProductListingPage'
);
const ReturnsPage = lazyNamed(() => import('../views/pages/returns.page.jsx'), 'ReturnsPage');
const ShippingPage = lazyNamed(() => import('../views/pages/shipping.page.jsx'), 'ShippingPage');
const SupportPage = lazyNamed(() => import('../views/pages/support.page.jsx'), 'SupportPage');
const TermsPage = lazyNamed(() => import('../views/pages/terms.page.jsx'), 'TermsPage');
const WarrantyPage = lazyNamed(() => import('../views/pages/warranty.page.jsx'), 'WarrantyPage');

function RouteFallback() {
  return (
    <div
      className="dt-container flex min-h-[55vh] items-center justify-center bg-bg py-16 text-text"
      role="status"
      aria-label="Loading page"
    >
      <div className="flex items-center gap-3 rounded-pill border border-border bg-surface/80 px-4 py-2 text-xs font-medium text-text-muted">
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary"
        />
        <span>Loading view...</span>
      </div>
    </div>
  );
}

function withRouteSuspense(element) {
  return <Suspense fallback={<RouteFallback />}>{element}</Suspense>;
}

/**
 * Defines all application routes inside the shared MainLayout shell.
 * @returns {JSX.Element} Router `<Routes>` tree.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path={ROUTE_PATHS.HOME} element={<HomePage />} />
        <Route path={ROUTE_PATHS.CART} element={withRouteSuspense(<CartPage />)} />
        <Route path={ROUTE_PATHS.PRODUCTS} element={withRouteSuspense(<ProductListingPage />)} />
        <Route path={ROUTE_PATHS.CATEGORIES} element={withRouteSuspense(<CategoriesPage />)} />
        <Route path={ROUTE_PATHS.BRANDS} element={withRouteSuspense(<BrandsPage />)} />
        <Route
          path={ROUTE_PATHS.BRAND_DETAIL}
          element={withRouteSuspense(<ProductListingPage />)}
        />
        <Route
          path={ROUTE_PATHS.PRODUCT_FALLBACK}
          element={withRouteSuspense(<ProductDetailPage />)}
        />

        <Route path={ROUTE_PATHS.COMPARE} element={withRouteSuspense(<ComparePage />)} />
        <Route
          path={ROUTE_PATHS.HARDWARE_TESTER}
          element={withRouteSuspense(<HardwareTesterPage />)}
        />
        <Route path={ROUTE_PATHS.PLAY_GAME} element={withRouteSuspense(<PlayGamePage />)} />
        <Route path={ROUTE_PATHS.ACCOUNT} element={withRouteSuspense(<AccountPage />)} />
        <Route
          path={ROUTE_PATHS.ACCOUNT_ORDERS}
          element={withRouteSuspense(<AccountOrdersPage />)}
        />
        <Route path={ROUTE_PATHS.ADMIN} element={withRouteSuspense(<AdminPage />)} />
        <Route path={ROUTE_PATHS.CHECKOUT} element={withRouteSuspense(<CheckoutPage />)} />

        <Route path={ROUTE_PATHS.SUPPORT} element={withRouteSuspense(<SupportPage />)} />
        <Route path={ROUTE_PATHS.SHIPPING} element={withRouteSuspense(<ShippingPage />)} />
        <Route path={ROUTE_PATHS.RETURNS} element={withRouteSuspense(<ReturnsPage />)} />
        <Route path={ROUTE_PATHS.WARRANTY} element={withRouteSuspense(<WarrantyPage />)} />
        <Route path={ROUTE_PATHS.PAYMENTS} element={withRouteSuspense(<PaymentsPage />)} />
        <Route path={ROUTE_PATHS.CARE} element={withRouteSuspense(<CarePage />)} />
        <Route path={ROUTE_PATHS.ABOUT} element={withRouteSuspense(<AboutPage />)} />
        <Route path={ROUTE_PATHS.PRIVACY} element={withRouteSuspense(<PrivacyPage />)} />
        <Route path={ROUTE_PATHS.TERMS} element={withRouteSuspense(<TermsPage />)} />

        {/* Dynamic Category & Canonical Product Detail routes */}
        <Route
          path={ROUTE_PATHS.CATEGORY_DETAIL}
          element={withRouteSuspense(<ProductListingPage />)}
        />
        <Route
          path={ROUTE_PATHS.PRODUCT_DETAIL}
          element={withRouteSuspense(<ProductDetailPage />)}
        />

        <Route path="*" element={withRouteSuspense(<NotFoundPage />)} />
      </Route>
    </Routes>
  );
}
