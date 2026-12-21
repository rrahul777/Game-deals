/**
 * @file src/constants/route-paths.constant.js
 * @description Centralized application route path constants and dynamic URL builders.
 * @layer Constant
 * @usedBy AppRoutes, SiteHeader, SiteFooter, MobileTabBar, and page navigation handlers.
 */

export const ROUTE_PATHS = Object.freeze({
  HOME: '/',
  CART: '/cart',
  PRODUCTS: '/products',
  CATEGORIES: '/categories',
  BRANDS: '/brands',
  BRAND_DETAIL: '/brands/:brand',
  CATEGORY_DETAIL: '/:category',
  PRODUCT_DETAIL: '/:category/:slug',
  PRODUCT_FALLBACK: '/products/:slug',
  COMPARE: '/compare',
  HARDWARE_TESTER: '/hardware-tester',
  PLAY_GAME: '/play',
  ACCOUNT: '/account',
  ACCOUNT_ORDERS: '/account/orders',
  ADMIN: '/admin',
  CHECKOUT: '/checkout',
  SUPPORT: '/support',
  SHIPPING: '/shipping',
  RETURNS: '/returns',
  WARRANTY: '/warranty',
  PAYMENTS: '/payments',
  CARE: '/care',
  ABOUT: '/about',
  PRIVACY: '/privacy',
  TERMS: '/terms',
});

/**
 * Builds a brand listing route URL.
 * @param {string} brandSlug - URL-safe brand identifier.
 * @returns {string} Route path for the brand listing page.
 */
export function buildBrandRoute(brandSlug) {
  return `/brands/${encodeURIComponent(brandSlug)}`;
}

/**
 * Builds a category listing route URL.
 * @param {string} categorySlug - URL-safe category identifier.
 * @returns {string} Route path for the category listing page.
 */
export function buildCategoryRoute(categorySlug) {
  return `/${encodeURIComponent(categorySlug)}`;
}

/**
 * Builds a canonical product detail route URL.
 * @param {string} categorySlug - Category slug for the product.
 * @param {string} productSlug - Product slug identifier.
 * @returns {string} Canonical product detail URL.
 */
export function buildProductRoute(categorySlug, productSlug) {
  return `/${encodeURIComponent(categorySlug)}/${encodeURIComponent(productSlug)}`;
}

/**
 * Builds a Play Portal URL optionally prefilled with a game unlock key.
 * @param {string} [keyCode=''] - Optional activation key code.
 * @returns {string} Play Portal route URL.
 */
export function buildPlayGameRoute(keyCode = '') {
  const clean = String(keyCode || '').trim();
  return clean ? `/play?key=${encodeURIComponent(clean)}` : '/play';
}
