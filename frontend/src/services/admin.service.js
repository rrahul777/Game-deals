/**
 * @file src/services/admin.service.js
 * @description Authenticated Admin API service with folder-scoped uploads, live catalog syncing across open views/tabs, and CRUD operations.
 * @layer Service
 * @usedBy AdminPage.
 */

import { apiRequest, uploadFilesRequest } from './api.service.js';
import { setFreeGamesCache, syncFreeGamesFromBackend } from './free-games.service.js';
import {
  broadcastCatalogSync,
  setCatalogCache,
  syncCatalogFromBackend,
} from './product.service.js';

export const MAX_PRODUCT_IMAGES = 6;

function formatBytesCompact(bytes) {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} kB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Formats backend upload optimization byte metrics into a concise status string.
 * @param {{ originalBytes?: number, optimizedBytes?: number } | null | undefined} optimization - Upload optimization metrics.
 * @returns {string} Formatted summary or empty string.
 */
export function formatUploadOptimizationSummary(optimization) {
  const original = Number(optimization?.originalBytes) || 0;
  const optimized = Number(optimization?.optimizedBytes) || 0;
  if (original <= 0 || optimized <= 0) return '';
  return `Optimized: ${formatBytesCompact(original)} -> ${formatBytesCompact(optimized)} WebP`;
}

async function syncStorefrontCatalogLive(scope = 'catalog') {
  if (scope === 'free-games') {
    await syncFreeGamesFromBackend().catch(() => {});
  } else {
    await syncCatalogFromBackend({ force: true }).catch(() => {});
  }
  broadcastCatalogSync(scope);
}

/**
 * Uploads up to 6 image files for Products (`brandSlug` + `itemSlug` folder), Brands, or Free Games via Axios multipart/form-data.
 * @param {File[]} files - Browser File list.
 * @param {{ type?: 'product'|'brand'|'game', brandSlug?: string, itemSlug?: string }} [options={}] - Target folder options.
 * @returns {Promise<{ urls: string[], count: number, folderPath?: string }>} Uploaded media URLs.
 */
export function uploadAdminImages(files, options = {}) {
  return uploadFilesRequest('/api/admin/upload', files, 'images', options);
}

/**
 * Ensures the target item subfolder `frontend/public/images/products/<brandSlug>/<itemSlug>/` exists before image upload.
 * @param {{ brandSlug: string, itemName: string, itemSlug?: string }} payload - Brand and item folder target.
 * @returns {Promise<{ ok: boolean, brandSlug: string, itemSlug: string, folderUrl: string }>} Created folder metadata.
 */
export function createAdminItemFolder(payload) {
  return apiRequest('/api/admin/folders/item', { method: 'POST', body: payload });
}

/**
 * Loads the complete Admin dashboard dataset in a single backend request to avoid redundant Atlas queries.
 * @param {{ force?: boolean }} [options={}] - Bypass 60s server bootstrap cache when refreshing manually.
 * @returns {Promise<{ stats: object, products: Array, brands: Array, categories: Array, tiers: Array, games: Array, orders: Array, customers: Array }>} Bootstrap dataset.
 */
export async function fetchAdminBootstrap({ force = false } = {}) {
  const path = force ? '/api/admin/bootstrap?refresh=1' : '/api/admin/bootstrap';
  const data = await apiRequest(path, { timeout: 65000 });
  if (Array.isArray(data?.products) || Array.isArray(data?.brands) || Array.isArray(data?.categories)) {
    setCatalogCache({
      ...(Array.isArray(data?.products) ? { products: data.products } : {}),
      ...(Array.isArray(data?.brands) ? { brands: data.brands } : {}),
      ...(Array.isArray(data?.categories) ? { categories: data.categories } : {}),
    });
  }
  if (data?.tiers || data?.games) {
    setFreeGamesCache({ tiers: data?.tiers, games: data?.games });
  }
  return data;
}

/**
 * Fetches store overview KPI stats and recent orders.
 * @returns {Promise<{ stats: object, recentOrders: Array<object> }>} Overview stats payload.
 */
export function fetchAdminStats() {
  return apiRequest('/api/admin/stats');
}

/* Brands */
export async function fetchAdminBrands() {
  const data = await apiRequest('/api/admin/brands');
  if (Array.isArray(data?.brands)) setCatalogCache({ brands: data.brands });
  return data.brands || [];
}

export async function createAdminBrand(payload) {
  const res = await apiRequest('/api/admin/brands', { method: 'POST', body: payload });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

export async function updateAdminBrand(id, payload) {
  const res = await apiRequest(`/api/admin/brands/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

export async function deleteAdminBrand(id) {
  const res = await apiRequest(`/api/admin/brands/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

/* Categories */
export async function fetchAdminCategories() {
  const data = await apiRequest('/api/admin/categories');
  if (Array.isArray(data?.categories)) setCatalogCache({ categories: data.categories });
  return data.categories || [];
}

export async function createAdminCategory(payload) {
  const res = await apiRequest('/api/admin/categories', { method: 'POST', body: payload });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

export async function deleteAdminCategory(id) {
  const res = await apiRequest(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

/* Products & Stock */
export async function fetchAdminProducts() {
  const data = await apiRequest('/api/admin/products');
  if (Array.isArray(data?.products)) setCatalogCache({ products: data.products });
  return data.products || [];
}

export async function createAdminProduct(payload) {
  const res = await apiRequest('/api/admin/products', { method: 'POST', body: payload });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

export async function updateAdminProduct(id, payload) {
  const res = await apiRequest(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

export async function toggleAdminProductStock(id, inStock, stock) {
  const res = await apiRequest(`/api/admin/products/${encodeURIComponent(id)}/stock`, {
    method: 'PATCH',
    body: stock !== undefined ? { inStock, stock } : { inStock },
  });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

export async function deleteAdminProduct(id) {
  const res = await apiRequest(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await syncStorefrontCatalogLive('catalog');
  return res;
}

/* Free Games */
export async function fetchAdminFreeGames() {
  const data = await apiRequest('/api/admin/free-games');
  setFreeGamesCache({ tiers: data?.tiers, games: data?.games });
  return data;
}

export async function createAdminFreeGame(payload) {
  const res = await apiRequest('/api/admin/free-games', { method: 'POST', body: payload });
  await syncStorefrontCatalogLive('free-games');
  return res;
}

export async function updateAdminFreeGame(id, payload) {
  const res = await apiRequest(`/api/admin/free-games/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
  await syncStorefrontCatalogLive('free-games');
  return res;
}

export async function deleteAdminFreeGame(id) {
  const res = await apiRequest(`/api/admin/free-games/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await syncStorefrontCatalogLive('free-games');
  return res;
}

/* Orders & Specific Customers */
export function fetchAdminOrders({ q = '', status = 'all', customerEmail = '', phone = '' } = {}) {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (status && status !== 'all') params.set('status', status);
  if (customerEmail) params.set('customerEmail', customerEmail);
  if (phone) params.set('phone', phone);
  const qs = params.toString();
  return apiRequest(`/api/admin/orders${qs ? `?${qs}` : ''}`);
}

export function updateAdminOrderStatus(orderNumber, payload) {
  return apiRequest(`/api/admin/orders/${encodeURIComponent(orderNumber)}/status`, {
    method: 'PATCH',
    body: payload,
  });
}

export function fetchAdminCustomers() {
  return apiRequest('/api/admin/customers');
}

/* SMTP Owner Email Notifications */
export function fetchAdminEmailStatus() {
  return apiRequest('/api/admin/email/status');
}

export function sendAdminTestEmail(toEmail = '') {
  return apiRequest('/api/admin/email/test', {
    method: 'POST',
    body: toEmail ? { toEmail } : {},
  });
}

export function resendAdminOrderEmail(orderNumber, toEmail = '') {
  return apiRequest(`/api/admin/orders/${encodeURIComponent(orderNumber)}/resend-email`, {
    method: 'POST',
    body: toEmail ? { toEmail } : {},
  });
}

/**
 * Activates & sends claimed Free Digital Game key(s) for an order to the customer's email.
 * @param {string} orderNumber - Order number.
 * @param {{ gameId?: string, toEmail?: string }} [options={}] - Optional single gameId or override email.
 * @returns {Promise<{ ok: boolean, order: object, keysSent: Array<object>, emailResult: object }>} Result payload.
 */
export function sendAdminOrderGameKeys(orderNumber, { gameId = '', toEmail = '' } = {}) {
  return apiRequest(`/api/admin/orders/${encodeURIComponent(orderNumber)}/send-game-keys`, {
    method: 'POST',
    body: {
      ...(gameId ? { gameId } : {}),
      ...(toEmail ? { toEmail } : {}),
    },
  });
}

/**
 * Marks one or more customer orders as viewed by the Admin so dynamic unread badges decrease accurately.
 * @param {string|string[]} orderNumbers - Order number or list of order numbers opened by admin.
 * @returns {Promise<{ ok: boolean, orderNumbers: string[], modifiedCount: number }>} Update result.
 */
export function markAdminOrdersViewed(orderNumbers = []) {
  const rawList = Array.isArray(orderNumbers) ? orderNumbers : [orderNumbers];
  const uniqueNumbers = [
    ...new Set(rawList.map((num) => String(num || '').trim()).filter(Boolean)),
  ];
  if (uniqueNumbers.length === 0) {
    return Promise.resolve({ ok: true, orderNumbers: [], modifiedCount: 0 });
  }
  return apiRequest('/api/admin/orders/mark-viewed', {
    method: 'PATCH',
    body: { orderNumbers: uniqueNumbers },
  });
}
