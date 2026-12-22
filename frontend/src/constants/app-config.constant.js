/**
 * @file src/constants/app-config.constant.js
 * @description Global storefront configuration, brand identity, simulated latency bounds, and storage keys.
 * @layer Constant
 * @usedBy Services, Controllers, Header, Footer, Checkout, and WhatsApp message builder.
 */

export const STORE_INFO = Object.freeze({
  NAME: 'GAME DEALS',
  WORDMARK: 'GAME DEALS',
  SUBTITLE_BADGE: 'NEPAL GEAR STORE',
  TAGLINE: 'Level up your setup.',
  FOOTER_MOTTO: 'Good gear. GG.',
  LOCATION: 'Jhamsikhel, Lalitpur, Nepal',
  HOURS: 'Sun–Fri, 10:00 AM – 7:00 PM NPT',
  EMAIL: 'support@gamedeals.com.np',
  PHONE_DISPLAY: '+977 980-1234567',
  WHATSAPP_PHONE: '9779801234567',
  INSTAGRAM_URL: 'https://instagram.com/gamedealsnepal',
  INSTAGRAM_HANDLE: '@gamedealsnepal',
  CURRENCY_CODE: 'NPR',
});

export const STORAGE_KEYS = Object.freeze({
  THEME: 'gamedeals_theme_v1',
  CART: 'gamedeals_cart_v1',
  FREE_GAMES: 'gamedeals_free_games_v1',
  FREE_GAMES_TEST_UNLOCK: 'gamedeals_free_games_test_unlock_v1',
  UNLOCKED_ARCADE: 'gamedeals_unlocked_arcade_v1',
  USER_SESSION: 'gamedeals_auth_session_v1',
  AUTH_TOKEN: 'gamedeals_auth_token_v1',
  ORDERS: 'gamedeals_orders_v1',
  REGISTERED_USERS: 'gamedeals_users_v1',
  ADMIN_SIDEBAR_COLLAPSED: 'gamedeals_admin_sidebar_collapsed_v1',
  FILTER_SIDEBAR_COLLAPSED: 'gamedeals_filter_sidebar_collapsed_v1',
});

export const SERVICE_SIMULATION = Object.freeze({
  MIN_LATENCY_MS: 300,
  MAX_LATENCY_MS: 600,
  NEW_ARRIVALS_DEBOUNCE_MS: 220,
  SEARCH_DEBOUNCE_MS: 120,
  TOAST_DURATION_MS: 3600,
});

export const UI_LIMITS = Object.freeze({
  PRIMARY_NAV_CATEGORIES_COUNT: 14,
  OVERFLOW_CATEGORIES_COUNT: 6,
  NEW_ARRIVALS_PAGE_SIZE: 4,
  COMPARE_MAX_PRODUCTS: 3,
  COMPARE_MIN_PRODUCTS: 2,
});

export const PRICE_FILTER_RANGES = Object.freeze([
  { id: 'under-5000', label: 'Under NPR 5,000', min: 0, max: 4999 },
  { id: '5000-10000', label: 'NPR 5,000 – 10,000', min: 5000, max: 10000 },
  { id: '10000-20000', label: 'NPR 10,000 – 20,000', min: 10001, max: 20000 },
  { id: 'above-20000', label: 'NPR 20,000 & above', min: 20001, max: Number.POSITIVE_INFINITY },
]);

export const SORT_OPTIONS = Object.freeze([
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
]);

/**
 * Storefront navigation flags. Set ENABLE_STOREFRONT_ACCOUNT to true to expose
 * customer Account / Orders links in the public navbar while /admin remains separate.
 */
export const FEATURE_FLAGS = Object.freeze({
  ENABLE_STOREFRONT_ACCOUNT: false,
});
