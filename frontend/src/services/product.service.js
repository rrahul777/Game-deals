/**
 * @file src/services/product.service.js
 * @description Catalog service reading live MongoDB Express APIs when available and gracefully falling back to static JSON data in offline/test modes.
 * @layer Service
 * @usedBy ProductListController, ProductDetailController, NewArrivalsController, SearchController, CompareController, CheckoutController, and AdminPage.
 */

import { SERVICE_SIMULATION } from '../constants/app-config.constant.js';
import brandsData from '../data/brands.data.json';
import categoriesData from '../data/categories.data.json';
import districtsData from '../data/districts.data.json';
import faqsData from '../data/faqs.data.json';
import productsData from '../data/products.data.json';
import reviewsData from '../data/reviews.data.json';
import { apiRequest, shouldUseBackendApi } from './api.service.js';

let forceNextFailure = false;
let hasSimulatedRandomFailure = false;

// Live in-memory catalog cache hydrated from backend API when available
let cachedProducts = productsData;
let cachedBrands = brandsData;
let cachedCategories = categoriesData;
let catalogVersion = 0;
const catalogListeners = new Set();
const crossTabListeners = new Set();

const SYNC_CHANNEL_NAME = 'gamedeals_catalog_sync';
const SYNC_STORAGE_KEY = 'gamedeals_catalog_sync_ts';
const CATALOG_SYNC_TTL_MS = 30_000;
let syncChannelInitialized = false;
let lastCatalogSyncAt = 0;
let inFlightCatalogSync = null;
let catalogSyncGeneration = 0;

/**
 * Broadcasts catalog or order changes across tabs & listeners so views refresh immediately without reload.
 * @param {'catalog'|'free-games'|'orders'} [scope='catalog'] - Updated data scope.
 * @returns {void}
 */
export function broadcastCatalogSync(scope = 'catalog') {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.BroadcastChannel === 'function') {
      const ch = new window.BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ scope, ts: Date.now() });
      ch.close();
    }
    window.localStorage?.setItem(SYNC_STORAGE_KEY, JSON.stringify({ scope, ts: Date.now() }));
  } catch {
    // Ignore storage/channel errors in private modes
  }
}

function initCrossTabCatalogSync() {
  if (syncChannelInitialized || typeof window === 'undefined') return;
  if (typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test') return;
  syncChannelInitialized = true;

  const handleSyncEvent = (scope) => {
    const resolvedScope = scope || 'catalog';
    if (resolvedScope === 'catalog') {
      syncCatalogFromBackend({ force: true }).catch(() => {});
    }
    for (const listener of crossTabListeners) {
      try {
        listener(resolvedScope);
      } catch {
        // Ignore individual subscriber errors
      }
    }
  };

  if (typeof window.BroadcastChannel === 'function') {
    try {
      const ch = new window.BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.onmessage = (event) => handleSyncEvent(event?.data?.scope);
    } catch {
      // Ignore BroadcastChannel errors
    }
  }

  window.addEventListener('storage', (event) => {
    if (event.key !== SYNC_STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue);
      handleSyncEvent(parsed?.scope);
    } catch {
      handleSyncEvent('catalog');
    }
  });
}

initCrossTabCatalogSync();

function notifyCatalogListeners() {
  catalogVersion += 1;
  for (const listener of catalogListeners) {
    try {
      listener(catalogVersion);
    } catch {
      // Ignore individual subscriber errors
    }
  }
}

/**
 * Subscribes to live catalog updates (triggered after backend sync or Admin mutations).
 * @param {(version: number) => void} listener - Callback invoked on catalog update.
 * @returns {() => void} Unsubscribe handler.
 */
export function subscribeCatalogUpdates(listener) {
  catalogListeners.add(listener);
  return () => catalogListeners.delete(listener);
}

/**
 * Subscribes to cross-tab sync events (e.g. `'orders'` when a customer places an order in another tab).
 * @param {(scope: string) => void} listener - Callback invoked with updated scope.
 * @returns {() => void} Unsubscribe handler.
 */
export function subscribeCrossTabSync(listener) {
  crossTabListeners.add(listener);
  return () => crossTabListeners.delete(listener);
}

/**
 * Returns the monotonic catalog update counter.
 * @returns {number} Current catalog version.
 */
export function getCatalogVersion() {
  return catalogVersion;
}

/**
 * Replaces cached catalog slices directly (used after Admin CRUD mutations) and notifies subscribers.
 * @param {{ products?: Array<object>, brands?: Array<object>, categories?: Array<object> }} updates - Updated catalog slices.
 * @returns {void}
 */
export function setCatalogCache(updates = {}) {
  if (Array.isArray(updates.products)) cachedProducts = updates.products;
  if (Array.isArray(updates.brands)) cachedBrands = updates.brands;
  if (Array.isArray(updates.categories)) cachedCategories = updates.categories;
  lastCatalogSyncAt = Date.now();
  notifyCatalogListeners();
}

/**
 * Enables a one-shot simulated network error on the next async product fetch.
 * @returns {void}
 */
export function triggerNextProductServiceFailure() {
  forceNextFailure = true;
}

function getRandomLatencyMs() {
  const { MIN_LATENCY_MS, MAX_LATENCY_MS } = SERVICE_SIMULATION;
  return Math.floor(MIN_LATENCY_MS + Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS + 1));
}

function simulateNetwork({ signal, allowRandomFailure = false } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Request aborted', 'AbortError'));
      return;
    }

    const delayMs = getRandomLatencyMs();
    const timer = setTimeout(() => {
      if (signal?.aborted) {
        reject(new DOMException('Request aborted', 'AbortError'));
        return;
      }

      const urlWantsError =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('simulateError') === '1';

      if (forceNextFailure || (allowRandomFailure && urlWantsError && !hasSimulatedRandomFailure)) {
        forceNextFailure = false;
        hasSimulatedRandomFailure = true;
        reject(new Error('Simulated network failure while reaching catalog service.'));
        return;
      }

      if (allowRandomFailure && !hasSimulatedRandomFailure && Math.random() < 0.05) {
        hasSimulatedRandomFailure = true;
        reject(new Error('Simulated transient error while loading arrivals.'));
        return;
      }

      resolve();
    }, delayMs);

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new DOMException('Request aborted', 'AbortError'));
        },
        { once: true }
      );
    }
  });
}

function normalizeSyncOptions(signalOrOptions) {
  if (!signalOrOptions) {
    return { signal: undefined, force: false };
  }
  if (
    (typeof AbortSignal !== 'undefined' && signalOrOptions instanceof AbortSignal) ||
    (typeof signalOrOptions === 'object' &&
      'aborted' in signalOrOptions &&
      typeof signalOrOptions.addEventListener === 'function')
  ) {
    return { signal: signalOrOptions, force: false };
  }
  return {
    signal: signalOrOptions.signal,
    force: Boolean(signalOrOptions.force),
  };
}

function awaitWithAbortSignal(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException('Request aborted', 'AbortError'));
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('Request aborted', 'AbortError'));
    };

    signal.addEventListener('abort', onAbort, { once: true });

    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

/**
 * Refreshes products, brands, and categories from the backend API when available.
 * Deduplicates concurrent requests and caches results for 30s unless `{ force: true }` is passed.
 * @param {AbortSignal | { signal?: AbortSignal, force?: boolean }} [signalOrOptions] - Optional abort signal or sync options.
 * @returns {Promise<{ products: Array<object>, brands: Array<object>, categories: Array<object> }>} Synced catalog.
 */
export async function syncCatalogFromBackend(signalOrOptions) {
  const { signal, force } = normalizeSyncOptions(signalOrOptions);

  if (signal?.aborted) {
    throw new DOMException('Request aborted', 'AbortError');
  }

  if (!shouldUseBackendApi()) {
    return { products: cachedProducts, brands: cachedBrands, categories: cachedCategories };
  }

  if (!force && lastCatalogSyncAt > 0 && Date.now() - lastCatalogSyncAt < CATALOG_SYNC_TTL_MS) {
    return { products: cachedProducts, brands: cachedBrands, categories: cachedCategories };
  }

  if (!force && inFlightCatalogSync) {
    return awaitWithAbortSignal(inFlightCatalogSync, signal);
  }

  const myGeneration = ++catalogSyncGeneration;
  const syncPromise = (async () => {
    try {
      // Do not forward individual caller AbortSignals so one unmounting view cannot abort shared hydration.
      const [prodRes, brandRes, catRes] = await Promise.all([
        apiRequest('/api/products'),
        apiRequest('/api/brands'),
        apiRequest('/api/categories'),
      ]);

      if (myGeneration === catalogSyncGeneration) {
        let updated = false;
        if (Array.isArray(prodRes?.products)) {
          cachedProducts = prodRes.products;
          updated = true;
        }
        if (Array.isArray(brandRes?.brands)) {
          cachedBrands = brandRes.brands;
          updated = true;
        }
        if (Array.isArray(catRes?.categories)) {
          cachedCategories = catRes.categories;
          updated = true;
        }
        if (updated) {
          lastCatalogSyncAt = Date.now();
          notifyCatalogListeners();
        }
      }
    } catch {
      // Keep existing cached catalog when backend is offline/unreachable
    } finally {
      if (inFlightCatalogSync === syncPromise) {
        inFlightCatalogSync = null;
      }
    }

    return { products: cachedProducts, brands: cachedBrands, categories: cachedCategories };
  })();

  inFlightCatalogSync = syncPromise;
  return awaitWithAbortSignal(syncPromise, signal);
}

/**
 * Fetches all catalog products asynchronously (from backend API when available, else fallback JSON).
 * @param {{ signal?: AbortSignal, allowRandomFailure?: boolean, force?: boolean }} [options] - Request options.
 * @returns {Promise<Array<import('../models/product.model.js').Product>>} List of products.
 */
export async function fetchAllProducts(options = {}) {
  if (shouldUseBackendApi() && !forceNextFailure) {
    try {
      const synced = await syncCatalogFromBackend({
        signal: options.signal,
        force: Boolean(options.force),
      });
      return synced.products;
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
    }
  }
  await simulateNetwork(options);
  return cachedProducts;
}

/**
 * Fetches New Arrivals filtered optionally by category slug.
 * @param {{ categorySlug?: string, signal?: AbortSignal, allowRandomFailure?: boolean }} [options] - Query options.
 * @returns {Promise<Array<import('../models/product.model.js').Product>>} Matching new arrivals.
 */
export async function fetchNewArrivals({
  categorySlug = 'all',
  signal,
  allowRandomFailure = true,
} = {}) {
  const list = await fetchAllProducts({ signal, allowRandomFailure });
  const arrivals = list.filter((p) => p.isNew);
  if (!categorySlug || categorySlug === 'all') {
    return arrivals;
  }
  return arrivals.filter((p) => p.categorySlug === categorySlug);
}

/**
 * Fetches discounted Overclocked Offers products.
 * @param {{ signal?: AbortSignal }} [options] - Request options.
 * @returns {Promise<Array<import('../models/product.model.js').Product>>} Discounted products.
 */
export async function fetchDiscountedOffers(options = {}) {
  const list = await fetchAllProducts(options);
  return list.filter((p) => Boolean(p.isDeal) || Number(p.oldPrice) > Number(p.price));
}

/**
 * Fetches a single product by slug (and optional categorySlug) along with its reviews.
 * @param {string} slug - Product slug.
 * @param {string|null} [categorySlug] - Optional category slug validation.
 * @param {AbortSignal} [signal] - Optional AbortSignal.
 * @returns {Promise<{ product: import('../models/product.model.js').Product|null, reviews: Array<import('../models/review.model.js').ProductReview> }>} Product and reviews payload.
 */
export async function fetchProductDetail(slug, categorySlug = null, signal) {
  if (shouldUseBackendApi() && !forceNextFailure) {
    try {
      const data = await apiRequest(`/api/products/${encodeURIComponent(slug)}`, { signal });
      if (data?.product) {
        const reviews = reviewsData.filter((rev) => rev.productId === data.product.id);
        return { product: data.product, reviews };
      }
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      if (err?.status === 404) {
        return { product: null, reviews: [] };
      }
    }
  }

  await simulateNetwork({ signal });
  const product =
    cachedProducts.find(
      (item) => item.slug === slug && (!categorySlug || item.categorySlug === categorySlug)
    ) ||
    cachedProducts.find((item) => item.slug === slug) ||
    null;

  if (!product) {
    return { product: null, reviews: [] };
  }

  const reviews = reviewsData.filter((rev) => rev.productId === product.id);
  return { product, reviews };
}

/**
 * Returns all categories synchronously (hydrated from backend when synced).
 * @returns {Array<import('../models/category.model.js').Category>} Store categories.
 */
export function getCategoriesSync() {
  return cachedCategories;
}

/**
 * Returns all brands synchronously (hydrated from backend when synced).
 * @returns {Array<import('../models/category.model.js').Brand>} Brand metadata list.
 */
export function getBrandsSync() {
  return cachedBrands;
}

/**
 * Returns all 77 districts of Nepal.
 * @returns {string[]} Sorted list of 77 Nepal districts.
 */
export function getDistrictsSync() {
  return districtsData;
}

/**
 * Returns the 4 store FAQ items.
 * @returns {Array<{ id: string, question: string, answer: string }>} FAQ entries.
 */
export function getFaqsSync() {
  return faqsData;
}

/**
 * Returns all catalog products synchronously for instant client-side search modal filtering.
 * @returns {Array<import('../models/product.model.js').Product>} Full product list.
 */
export function getProductsCatalogSync() {
  return cachedProducts;
}
