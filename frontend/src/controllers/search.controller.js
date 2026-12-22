/**
 * @file src/controllers/search.controller.js
 * @description Zustand store and keyboard shortcut hook for the grouped Command Palette / Search Modal (Ctrl/Cmd+K, /, Esc, arrows, Enter) with instant input and debounced filtering.
 * @layer Controller
 * @usedBy SearchModalView, SiteHeaderView, MobileTabBarView, and RadialMenuView.
 */

import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { FEATURE_FLAGS, SERVICE_SIMULATION } from '../constants/app-config.constant.js';
import {
  ROUTE_PATHS,
  buildBrandRoute,
  buildCategoryRoute,
  buildProductRoute,
} from '../constants/route-paths.constant.js';
import { filterProducts } from '../models/product.model.js';
import {
  getBrandsSync,
  getCategoriesSync,
  getProductsCatalogSync,
} from '../services/product.service.js';
import { useCartController } from './cart.controller.js';
import { useThemeController } from './theme.controller.js';

const MAX_MODAL_PRODUCTS = 5;
const MAX_MODAL_TAXONOMY = 4;
const MAX_MODAL_PAGES = 4;

const COMMAND_PAGES = Object.freeze([
  { id: 'page-home', title: 'Home', subtitle: 'Storefront overview', path: ROUTE_PATHS.HOME, keywords: 'home start main' },
  { id: 'page-products', title: 'All Gear', subtitle: 'Full catalog with filters', path: ROUTE_PATHS.PRODUCTS, keywords: 'all gear shop catalog products' },
  { id: 'page-compare', title: 'Compare Gear', subtitle: 'Side-by-side spec compare', path: ROUTE_PATHS.COMPARE, keywords: 'compare specs vs side by side' },
  { id: 'page-tester', title: 'Test Gear', subtitle: 'Keyboard, mouse, controller & audio diagnostics', path: ROUTE_PATHS.HARDWARE_TESTER, keywords: 'test gear hardware tester diagnostics' },
  { id: 'page-play', title: 'Play Free Games', subtitle: 'Redeem game keys & play arcade modes', path: ROUTE_PATHS.PLAY_GAME, keywords: 'play free games arcade key' },
  { id: 'page-categories', title: 'All Categories', subtitle: 'Browse hardware categories', path: ROUTE_PATHS.CATEGORIES, keywords: 'categories browse types' },
  { id: 'page-brands', title: 'Explore Brands', subtitle: 'Partner hardware brands', path: ROUTE_PATHS.BRANDS, keywords: 'brands manufacturers' },
  { id: 'page-cart', title: 'Shopping Cart', subtitle: 'Review items & free game tiers', path: ROUTE_PATHS.CART, keywords: 'cart bag checkout' },
  { id: 'page-support', title: 'Contact & Store', subtitle: 'Jhamsikhel store hours & support', path: ROUTE_PATHS.SUPPORT, keywords: 'support contact help store location' },
]);

const COMMAND_ACTIONS = Object.freeze([
  {
    id: 'action-toggle-theme',
    title: 'Toggle theme',
    subtitle: 'Switch between Light and Dark mode',
    actionId: 'toggle-theme',
    keywords: 'toggle theme dark light mode appearance',
  },
  {
    id: 'action-open-cart',
    title: 'Open cart',
    subtitle: 'Open the shopping cart drawer',
    actionId: 'open-cart',
    keywords: 'open cart drawer bag checkout',
  },
  {
    id: 'action-open-free-games',
    title: 'Open Free Game Vault',
    subtitle: 'Browse tiered free digital game rewards',
    actionId: 'open-free-games',
    keywords: 'free games vault rewards gifts',
  },
]);

let searchDebounceTimer = null;

/**
 * Computes grouped command palette sections (Products, Categories, Brands, Pages, Actions).
 * @param {string} query - Raw user search term.
 * @returns {{
 *   results: Array<import('../models/product.model.js').Product>,
 *   groups: Array<{ id: string, label: string, items: Array<object> }>,
 *   flatItems: Array<object>
 * }} Grouped and flattened command palette items.
 */
export function computeSearchCommandGroups(query = '') {
  const trimmed = String(query || '').trim();
  const q = trimmed.toLowerCase();
  const catalog = getProductsCatalogSync();
  const categories = getCategoriesSync();
  const brands = getBrandsSync();

  const matchingProducts = q
    ? filterProducts(catalog, { query: trimmed }, []).slice(0, MAX_MODAL_PRODUCTS)
    : catalog.filter((p) => p.isNew || p.isTopGear).slice(0, MAX_MODAL_PRODUCTS);

  const matchingCategories = q
    ? categories
        .filter(
          (cat) =>
            cat.name?.toLowerCase().includes(q) ||
            cat.slug?.toLowerCase().includes(q) ||
            cat.description?.toLowerCase().includes(q)
        )
        .slice(0, MAX_MODAL_TAXONOMY)
    : [];

  const matchingBrands = q
    ? brands
        .filter(
          (b) =>
            b.name?.toLowerCase().includes(q) ||
            b.slug?.toLowerCase().includes(q) ||
            b.origin?.toLowerCase().includes(q)
        )
        .slice(0, MAX_MODAL_TAXONOMY)
    : [];

  const availablePages = FEATURE_FLAGS.ENABLE_STOREFRONT_ACCOUNT
    ? [
        ...COMMAND_PAGES,
        {
          id: 'page-account',
          title: 'Account & Orders',
          subtitle: 'Manage profile and order history',
          path: ROUTE_PATHS.ACCOUNT,
          keywords: 'account orders profile',
        },
      ]
    : COMMAND_PAGES;

  const matchingPages = q
    ? availablePages
        .filter(
          (page) =>
            page.title.toLowerCase().includes(q) ||
            page.subtitle.toLowerCase().includes(q) ||
            page.keywords.includes(q)
        )
        .slice(0, MAX_MODAL_PAGES)
    : availablePages.slice(1, 4);

  const matchingActions = q
    ? COMMAND_ACTIONS.filter(
        (act) =>
          act.title.toLowerCase().includes(q) ||
          act.subtitle.toLowerCase().includes(q) ||
          act.keywords.includes(q)
      )
    : COMMAND_ACTIONS;

  const groups = [];

  if (matchingProducts.length > 0) {
    groups.push({
      id: 'products',
      label: q ? 'Products' : 'Popular & New Gear',
      items: matchingProducts.map((product) => ({
        id: `product-${product.id}`,
        type: 'product',
        title: product.name,
        subtitle: `${product.brand} · ${product.category}`,
        product,
      })),
    });
  }

  if (matchingCategories.length > 0) {
    groups.push({
      id: 'categories',
      label: 'Categories',
      items: matchingCategories.map((category) => ({
        id: `category-${category.id}`,
        type: 'category',
        title: category.name,
        subtitle: 'Browse category',
        category,
      })),
    });
  }

  if (matchingBrands.length > 0) {
    groups.push({
      id: 'brands',
      label: 'Brands',
      items: matchingBrands.map((brand) => ({
        id: `brand-${brand.id}`,
        type: 'brand',
        title: brand.name,
        subtitle: brand.origin || 'Hardware brand',
        brand,
      })),
    });
  }

  if (matchingPages.length > 0) {
    groups.push({
      id: 'pages',
      label: q ? 'Pages' : 'Quick Navigation',
      items: matchingPages.map((page) => ({
        id: page.id,
        type: 'page',
        title: page.title,
        subtitle: page.subtitle,
        path: page.path,
      })),
    });
  }

  if (matchingActions.length > 0) {
    groups.push({
      id: 'actions',
      label: 'Actions',
      items: matchingActions.map((act) => ({
        id: act.id,
        type: 'action',
        title: act.title,
        subtitle: act.subtitle,
        actionId: act.actionId,
      })),
    });
  }

  const flatItems = [];
  for (const group of groups) {
    for (const item of group.items) {
      flatItems.push({ ...item, flatIndex: flatItems.length });
    }
  }

  return { results: matchingProducts, groups, flatItems };
}

const initialPayload = computeSearchCommandGroups('');

export const useSearchController = create((set, get) => ({
  isOpen: false,
  query: '',
  results: initialPayload.results,
  groups: initialPayload.groups,
  flatItems: initialPayload.flatItems,
  activeIndex: 0,

  /**
   * Opens the command palette / search modal and refreshes results immediately.
   * @returns {void}
   */
  openSearch: () => {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    const payload = computeSearchCommandGroups(get().query);
    set({
      isOpen: true,
      activeIndex: 0,
      ...payload,
    });
  },

  /**
   * Closes the command palette / search modal.
   * @returns {void}
   */
  closeSearch: () => {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    set({ isOpen: false });
  },

  /**
   * Updates query immediately and debounces grouped command filtering.
   * @param {string} nextQuery - Search input value.
   * @returns {void}
   */
  setQuery: (nextQuery) => {
    set({ query: nextQuery, activeIndex: 0 });
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }

    const trimmed = String(nextQuery || '').trim();
    if (!trimmed) {
      const payload = computeSearchCommandGroups('');
      set({ ...payload, activeIndex: 0 });
      return;
    }

    searchDebounceTimer = setTimeout(() => {
      searchDebounceTimer = null;
      const latestQuery = get().query;
      const payload = computeSearchCommandGroups(latestQuery);
      set({ ...payload, activeIndex: 0 });
    }, SERVICE_SIMULATION.SEARCH_DEBOUNCE_MS);
  },

  /**
   * Synchronously flushes any pending debounced search filter before executing Enter.
   * @returns {Array<object>} Latest flattened command items.
   */
  flushSearch: () => {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
      const payload = computeSearchCommandGroups(get().query);
      set({ ...payload, activeIndex: 0 });
      return payload.flatItems;
    }
    return get().flatItems;
  },

  /**
   * Moves active keyboard highlight index up or down safely within flattened items.
   * @param {1|-1} delta - Direction offset.
   * @returns {void}
   */
  moveActiveIndex: (delta) => {
    const { flatItems, activeIndex } = get();
    if (flatItems.length === 0) return;
    const next = (activeIndex + delta + flatItems.length) % flatItems.length;
    set({ activeIndex: next });
  },

  /**
   * Sets active index directly (e.g., on mouse hover).
   * @param {number} index - Flattened item index.
   * @returns {void}
   */
  setActiveIndex: (index) => set({ activeIndex: index }),
}));

/**
 * Executes a selected command palette item and closes the modal.
 * @param {object} item - Selected palette entry.
 * @param {import('react-router-dom').NavigateFunction} navigate - Router navigate function.
 * @param {() => void} closeSearch - Modal close callback.
 * @returns {void}
 */
export function executeSearchCommandItem(item, navigate, closeSearch) {
  if (!item) return;
  closeSearch();

  if (item.type === 'product' && item.product) {
    navigate(buildProductRoute(item.product.categorySlug, item.product.slug));
    return;
  }
  if (item.type === 'category' && item.category) {
    navigate(buildCategoryRoute(item.category.slug));
    return;
  }
  if (item.type === 'brand' && item.brand) {
    navigate(buildBrandRoute(item.brand.slug));
    return;
  }
  if (item.type === 'page' && item.path) {
    navigate(item.path);
    return;
  }
  if (item.type === 'action') {
    if (item.actionId === 'toggle-theme') {
      useThemeController.getState().toggleThemeWithTransition();
    } else if (item.actionId === 'open-cart') {
      useCartController.getState().openDrawer();
    } else if (item.actionId === 'open-free-games') {
      useCartController.getState().openFreeGameModal(null, 'all');
    }
  }
}

/**
 * Attaches global `Ctrl/Cmd+K`, `/`, and modal keyboard navigation (`Esc`, `ArrowUp`, `ArrowDown`, `Enter`).
 * @returns {void}
 */
export function useSearchKeyboardShortcuts() {
  const navigate = useNavigate();
  const isOpen = useSearchController((s) => s.isOpen);
  const openSearch = useSearchController((s) => s.openSearch);
  const closeSearch = useSearchController((s) => s.closeSearch);
  const moveActiveIndex = useSearchController((s) => s.moveActiveIndex);
  const flushSearch = useSearchController((s) => s.flushSearch);

  useEffect(() => {
    const handleKeyDown = (event) => {
      // Global Ctrl+K / Cmd+K command palette toggle
      if ((event.ctrlKey || event.metaKey) && event.key?.toLowerCase() === 'k') {
        event.preventDefault();
        if (isOpen) closeSearch();
        else openSearch();
        return;
      }

      const targetTag = event.target?.tagName?.toLowerCase() || '';
      const isTypingInInput =
        targetTag === 'input' || targetTag === 'textarea' || event.target?.isContentEditable;

      // Open search modal with `/` when not typing in an existing input field
      if (event.key === '/' && !isOpen && !isTypingInInput) {
        event.preventDefault();
        openSearch();
        return;
      }

      if (!isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeSearch();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        moveActiveIndex(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        moveActiveIndex(-1);
      } else if (event.key === 'Enter') {
        const items = flushSearch();
        const state = useSearchController.getState();
        const activeItem = items[state.activeIndex];
        if (activeItem) {
          event.preventDefault();
          executeSearchCommandItem(activeItem, navigate, closeSearch);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, openSearch, closeSearch, moveActiveIndex, flushSearch, navigate]);
}
