/**
 * @file src/views/pages/admin.page.jsx
 * @description Role-protected Admin Dashboard (/admin) with direct Admin Sign-In gate, first-screen Overview Bar Diagrams, cookie-based auto-tour (no extra tour button), and full CRUD management.
 * @layer View
 * @usedBy AppRoutes (`/admin`).
 */

import {
  AlertTriangle,
  BarChart3,
  Database,
  Gamepad2,
  LogOut,
  Mail,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { STORAGE_KEYS } from '../../constants/app-config.constant.js';
import { useAuthController } from '../../controllers/auth.controller.js';
import { useToastController } from '../../controllers/toast.controller.js';
import { useSidebarCollapse } from '../../controllers/use-sidebar-collapse.controller.js';
import { useSlidingIndicator } from '../../controllers/use-sliding-indicator.controller.js';
import {
  fetchAdminBootstrap,
  markAdminOrdersViewed,
} from '../../services/admin.service.js';
import { fetchBackendHealth, shouldUseBackendApi } from '../../services/api.service.js';
import { subscribeCrossTabSync } from '../../services/product.service.js';
import { COOKIE_KEYS, getCookie, setCookie } from '../../utils/cookie.util.js';
import { formatPrice } from '../../utils/format-price.util.js';
import { AdminBrandsTab } from '../components/admin/admin-brands-tab.view.jsx';
import { AdminFreeGamesTab } from '../components/admin/admin-free-games-tab.view.jsx';
import { AdminLoginGate } from '../components/admin/admin-login-gate.view.jsx';
import { AdminNotificationBadge } from '../components/admin/admin-notification-badge.view.jsx';
import { AdminOrdersTab } from '../components/admin/admin-orders-tab.view.jsx';
import { AdminOverviewTab } from '../components/admin/admin-overview-tab.view.jsx';
import { AdminProductsTab } from '../components/admin/admin-products-tab.view.jsx';
import { Badge } from '../components/common/badge.view.jsx';
import { Button } from '../components/common/button.view.jsx';
import { Icon } from '../components/common/icon.view.jsx';

const ADMIN_TABS = [
  { id: 'overview', label: 'Dashboard Overview', Icon: BarChart3 },
  { id: 'orders', label: 'Orders & Customers', Icon: ShoppingBag },
  { id: 'products', label: 'Products & Stock', Icon: Package },
  { id: 'brands', label: 'Brands', Icon: Tag },
  { id: 'games', label: 'Free Games', Icon: Gamepad2 },
];

const ADMIN_FIRST_VISIT_TOUR_STEPS = [
  {
    tab: 'overview',
    target: 'admin-tabs',
    title: '1. Store Management Sections',
    body: 'Use these tabs anytime to switch between Dashboard Overview, Orders & Customers, Products & Stock, Brands, and Free Games.',
  },
  {
    tab: 'overview',
    target: 'admin-kpis',
    title: '2. Live Store KPI Strip',
    body: 'See live store totals at a glance: total NPR revenue, active vs total orders, unique customers, stock counts, brands, and free games.',
  },
  {
    tab: 'overview',
    target: 'admin-quick-actions',
    title: '3. Quick Action Shortcuts',
    body: 'Jump directly to Orders & Free Games, the 3-Step Product Upload Wizard, Brand Folders, or Free Games from these shortcut cards.',
  },
  {
    tab: 'overview',
    target: 'admin-charts',
    title: '4. Inventory & Rewards Bar Diagrams',
    body: 'Compare In-Stock vs Out-of-Stock items by brand on the left, and monitor Order stages and Free Digital Games claimed on the right.',
  },
  {
    tab: 'orders',
    target: 'admin-orders-toolbar',
    title: '5. Orders, Free Games & Send Game Keys',
    body: 'Inspect customer orders and claimed Free Digital Games, then click "Send All Game Keys to Customer" (or "Send Key" / "Copy Key") so customers can unlock and play on /play.',
  },
  {
    tab: 'products',
    target: 'admin-products-add',
    title: '6. Products, Stock Toggle & Add Product',
    body: 'Search inventory, toggle In Stock / Out of Stock with one click, or click "Add New Product" to open the 3-step upload wizard.',
  },
  {
    tab: 'products',
    target: 'admin-product-step1',
    productWizardStep: 1,
    title: '7. Step 1: Choose or Create Brand Folder',
    body: 'Select an existing Brand or create a new Brand folder so every product image is neatly organized under frontend/public/images/products/<brand>/.',
  },
  {
    tab: 'products',
    target: 'admin-product-upload',
    productWizardStep: 3,
    title: '8. Step 3: Upload Images (Max 6) or Paste URLs',
    body: 'Upload up to 6 photos directly or paste external image URLs. Every uploaded or pasted image is automatically resized and compressed to crisp WebP!',
  },
  {
    tab: 'brands',
    target: 'admin-brands-add',
    title: '9. Brands Directory & Logo Upload',
    body: 'Add or edit hardware brands and upload or paste brand logos (auto-compressed to WebP, max 600px) — updates sync live to the storefront.',
  },
  {
    tab: 'games',
    target: 'admin-games-add',
    title: '10. Free Digital Games & Cover Upload',
    body: 'Manage games across Spend 2,500 (up to Rs. 600), 5,000 (up to Rs. 2,000), and 10,000 (up to Rs. 3,500) tiers using uploaded covers or pasted URLs.',
  },
];

/**
 * Renders either the direct Admin Sign-In screen (when unauthenticated/non-admin)
 * or the user-friendly Admin Dashboard with Overview Bar Diagrams and first-visit cookie tour.
 * @returns {JSX.Element} Admin page view.
 */
export function AdminPage() {
  const user = useAuthController((s) => s.user);
  const signOut = useAuthController((s) => s.signOut);
  const showToast = useToastController((s) => s.showToast);

  const [activeTab, setActiveTab] = useState('overview');
  const { isCollapsed: isSidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } =
    useSidebarCollapse(STORAGE_KEYS.ADMIN_SIDEBAR_COLLAPSED, false);
  const {
    containerRef: railContainerRef,
    indicatorRef: railIndicatorRef,
    registerItem: registerRailItem,
    syncPosition: syncRailIndicator,
  } = useSlidingIndicator(user?.role === 'admin' ? activeTab : null, {
    orientation: 'vertical',
  });
  const [health, setHealth] = useState({ ok: false, dbConnected: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [freeGames, setFreeGames] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [emailConfig, setEmailConfig] = useState(null);
  const [orderBadgePulse, setOrderBadgePulse] = useState(false);

  // Track known order counts so live background refreshes notify Admin when new customer orders arrive
  const hasLoadedOnceRef = useRef(false);
  const prevOrdersCountRef = useRef(0);
  const lastSyncAtRef = useRef(0);
  const pulseTimerRef = useRef(null);
  const optimisticallyViewedRef = useRef(new Set());

  const getOrderCustomerKey = (order) =>
    String(order?.email || order?.phone || order?.orderNumber || '')
      .trim()
      .toLowerCase();

  // Cookie-driven automatic Admin Spotlight Guided Tour (no tour button rendered anywhere in /admin)
  const pageRef = useRef(null);
  const popoverRef = useRef(null);
  const lastScrolledStepKeyRef = useRef(null);
  const [adminTourOpen, setAdminTourOpen] = useState(false);
  const [adminTourStep, setAdminTourStep] = useState(0);
  const [spotlightGeom, setSpotlightGeom] = useState(null);

  const applyBootstrapPayload = useCallback(
    (data) => {
      const incomingOrders = data?.orders || [];
      const nextOrders = incomingOrders.map((order) => {
        if (order?.adminViewed === true) {
          optimisticallyViewedRef.current.delete(order.orderNumber);
          return order;
        }
        if (optimisticallyViewedRef.current.has(order.orderNumber)) {
          return { ...order, adminViewed: true };
        }
        return order;
      });
      if (hasLoadedOnceRef.current && nextOrders.length > prevOrdersCountRef.current) {
        const latestOrder = nextOrders[0]?.orderNumber || 'New Order';
        setOrderBadgePulse(true);
        if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = setTimeout(() => setOrderBadgePulse(false), 1200);
        showToast({
          message: `New customer order received (${latestOrder})!`,
          type: 'info',
        });
      }
      hasLoadedOnceRef.current = true;
      prevOrdersCountRef.current = nextOrders.length;
      lastSyncAtRef.current = Date.now();

      const unreadByCustomer = new Map();
      for (const order of nextOrders) {
        if (order?.adminViewed !== true) {
          const customerKey = getOrderCustomerKey(order);
          unreadByCustomer.set(customerKey, (unreadByCustomer.get(customerKey) || 0) + 1);
        }
      }
      const nextCustomers = (data?.customers || []).map((customer) => ({
        ...customer,
        unreadOrderCount:
          unreadByCustomer.get(String(customer?.key || '').trim().toLowerCase()) || 0,
      }));

      setStats(data?.stats || null);
      setProducts(data?.products || []);
      setBrands(data?.brands || []);
      setCategories(data?.categories || []);
      setFreeGames(data?.games || []);
      setOrders(nextOrders);
      setCustomers(nextCustomers);
      setEmailConfig(data?.emailConfig || null);
    },
    [showToast]
  );

  const handleMarkOrdersViewed = useCallback(async (orderNumbers = []) => {
    const uniqueNumbers = [
      ...new Set(
        (Array.isArray(orderNumbers) ? orderNumbers : [orderNumbers])
          .map((num) => String(num || '').trim())
          .filter(Boolean)
      ),
    ];
    if (uniqueNumbers.length === 0) return;

    const targetSet = new Set(uniqueNumbers);
    for (const num of uniqueNumbers) {
      optimisticallyViewedRef.current.add(num);
    }

    const viewedAt = new Date().toISOString();
    setOrders((prevOrders) => {
      const updatedOrders = prevOrders.map((order) =>
        targetSet.has(order.orderNumber) && order.adminViewed !== true
          ? { ...order, adminViewed: true, adminViewedAt: viewedAt }
          : order
      );
      const unreadByCustomer = new Map();
      for (const order of updatedOrders) {
        if (order?.adminViewed !== true) {
          const customerKey = getOrderCustomerKey(order);
          unreadByCustomer.set(customerKey, (unreadByCustomer.get(customerKey) || 0) + 1);
        }
      }
      setCustomers((prevCustomers) =>
        prevCustomers.map((customer) => ({
          ...customer,
          unreadOrderCount:
            unreadByCustomer.get(String(customer?.key || '').trim().toLowerCase()) || 0,
        }))
      );
      return updatedOrders;
    });

    if (shouldUseBackendApi()) {
      await markAdminOrdersViewed(uniqueNumbers).catch(() => {});
    }
  }, []);

  const loadAllAdminData = useCallback(
    async ({ force = false } = {}) => {
      setLoading(true);
      setError('');
      try {
        const healthRes = await fetchBackendHealth();
        setHealth(healthRes);

        if (!healthRes.ok || !healthRes.dbConnected) {
          setLoading(false);
          return;
        }

        const data = await fetchAdminBootstrap({ force });
        applyBootstrapPayload(data);
      } catch (err) {
        setError(err?.message || 'Could not load admin dashboard.');
      } finally {
        setLoading(false);
      }
    },
    [applyBootstrapPayload]
  );

  const silentRefreshAdminData = useCallback(async () => {
    try {
      const data = await fetchAdminBootstrap({ force: false });
      applyBootstrapPayload(data);
    } catch {
      // Ignore silent background polling errors so active admin forms are uninterrupted
    }
  }, [applyBootstrapPayload]);

  useEffect(() => {
    if (!signOutConfirmOpen || typeof window === 'undefined') return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSignOutConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [signOutConfirmOpen]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAllAdminData();
      // Detect first-time Admin visitor via cookie and show guided walkthrough automatically
      if (getCookie(COOKIE_KEYS.ADMIN_TOUR_DONE) !== '1') {
        setAdminTourStep(0);
        setAdminTourOpen(true);
      }
    } else {
      hasLoadedOnceRef.current = false;
      prevOrdersCountRef.current = 0;
      optimisticallyViewedRef.current.clear();
      setLoading(false);
    }
  }, [user, loadAllAdminData]);

  useEffect(() => {
    syncRailIndicator();
  }, [isSidebarCollapsed, syncRailIndicator]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (user?.role !== 'admin' || !health.dbConnected || !shouldUseBackendApi()) {
      return undefined;
    }

    const unsubscribeSync = subscribeCrossTabSync((scope) => {
      if (scope === 'orders') {
        silentRefreshAdminData();
      }
    });

    const handleVisibleRefresh = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncAtRef.current >= 5000) {
        silentRefreshAdminData();
      }
    };

    window.addEventListener('focus', handleVisibleRefresh);
    document.addEventListener('visibilitychange', handleVisibleRefresh);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        silentRefreshAdminData();
      }
    }, 15_000);

    return () => {
      unsubscribeSync();
      window.removeEventListener('focus', handleVisibleRefresh);
      document.removeEventListener('visibilitychange', handleVisibleRefresh);
      window.clearInterval(intervalId);
    };
  }, [user?.role, health.dbConnected, silentRefreshAdminData]);

  const dismissAdminTour = useCallback(() => {
    setCookie(COOKIE_KEYS.ADMIN_TOUR_DONE, '1', 365);
    setAdminTourOpen(false);
    setActiveTab('overview');
  }, []);

  const advanceAdminTour = () => {
    const next = adminTourStep + 1;
    if (next >= ADMIN_FIRST_VISIT_TOUR_STEPS.length) {
      dismissAdminTour();
      return;
    }
    setAdminTourStep(next);
    setActiveTab(ADMIN_FIRST_VISIT_TOUR_STEPS[next].tab);
  };

  const activeTourItem =
    user?.role === 'admin' && adminTourOpen
      ? ADMIN_FIRST_VISIT_TOUR_STEPS[adminTourStep] || null
      : null;

  useEffect(() => {
    if (!activeTourItem || signOutConfirmOpen || typeof window === 'undefined') return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        dismissAdminTour();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTourItem, signOutConfirmOpen, dismissAdminTour]);

  const measureAdminSpotlight = useCallback(() => {
    if (!activeTourItem || typeof window === 'undefined') {
      setSpotlightGeom(null);
      return;
    }

    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const popoverWidth = Math.min(340, Math.max(260, vw - 24));
    const popoverHeight = popoverRef.current?.offsetHeight || 225;
    const targetEl = pageRef.current?.querySelector(`[data-admin-tour="${activeTourItem.target}"]`);

    const commitGeom = (next) => {
      setSpotlightGeom((prev) => {
        if (
          prev &&
          prev.hasCutout === next.hasCutout &&
          prev.top === next.top &&
          prev.left === next.left &&
          prev.width === next.width &&
          prev.height === next.height &&
          prev.popoverTop === next.popoverTop &&
          prev.popoverLeft === next.popoverLeft &&
          prev.popoverWidth === next.popoverWidth &&
          prev.placement === next.placement &&
          prev.arrowOffset === next.arrowOffset &&
          prev.showArrow === next.showArrow
        ) {
          return prev;
        }
        return next;
      });
    };

    if (!targetEl) {
      commitGeom({
        hasCutout: false,
        top: 0,
        left: 0,
        width: 0,
        height: 0,
        popoverTop: Math.max(16, Math.round((vh - popoverHeight) / 2)),
        popoverLeft: Math.max(12, Math.round((vw - popoverWidth) / 2)),
        popoverWidth,
        placement: 'below',
        arrowOffset: Math.round(popoverWidth / 2),
        showArrow: false,
      });
      return;
    }

    const rawRect = targetEl.getBoundingClientRect();
    if (!rawRect.width || !rawRect.height) {
      commitGeom({
        hasCutout: false,
        top: 0,
        left: 0,
        width: 0,
        height: 0,
        popoverTop: Math.max(16, Math.round((vh - popoverHeight) / 2)),
        popoverLeft: Math.max(12, Math.round((vw - popoverWidth) / 2)),
        popoverWidth,
        placement: 'below',
        arrowOffset: Math.round(popoverWidth / 2),
        showArrow: false,
      });
      return;
    }

    const pad = 6;
    const top = Math.max(8, Math.round(rawRect.top - pad));
    const left = Math.max(8, Math.round(rawRect.left - pad));
    const right = Math.min(vw - 8, Math.round(rawRect.right + pad));
    const bottom = Math.min(vh - 8, Math.round(rawRect.bottom + pad));
    const width = Math.max(0, right - left);
    const height = Math.max(0, bottom - top);

    if (width < 4 || height < 4) {
      commitGeom({
        hasCutout: false,
        top: 0,
        left: 0,
        width: 0,
        height: 0,
        popoverTop: Math.max(16, Math.round((vh - popoverHeight) / 2)),
        popoverLeft: Math.max(12, Math.round((vw - popoverWidth) / 2)),
        popoverWidth,
        placement: 'below',
        arrowOffset: Math.round(popoverWidth / 2),
        showArrow: false,
      });
      return;
    }

    const gap = 14;
    const spaceBelow = vh - (top + height);
    const spaceAbove = top;
    let placement = 'below';
    if (spaceBelow >= popoverHeight + gap + 12) {
      placement = 'below';
    } else if (spaceAbove >= popoverHeight + gap + 12) {
      placement = 'above';
    } else {
      placement = spaceBelow >= spaceAbove ? 'below' : 'above';
    }

    const popoverTop =
      placement === 'below'
        ? Math.max(12, Math.min(vh - popoverHeight - 12, top + height + gap))
        : Math.max(12, top - popoverHeight - gap);

    const showArrow =
      placement === 'below'
        ? popoverTop >= top + height + 2
        : popoverTop + popoverHeight <= top - 2;

    const targetCenterX = left + width / 2;
    const popoverLeft = Math.max(
      12,
      Math.min(vw - popoverWidth - 12, Math.round(targetCenterX - popoverWidth / 2))
    );
    const arrowOffset = Math.max(
      20,
      Math.min(popoverWidth - 20, Math.round(targetCenterX - popoverLeft))
    );

    commitGeom({
      hasCutout: true,
      top,
      left,
      width,
      height,
      popoverTop,
      popoverLeft,
      popoverWidth,
      placement,
      arrowOffset,
      showArrow,
    });
  }, [activeTourItem]);

  const scrollTourTargetIntoView = useCallback((targetEl) => {
    if (!targetEl || typeof targetEl.getBoundingClientRect !== 'function') return;
    const vh = window.innerHeight || 768;
    const headerClearance = 88;
    const initialRect = targetEl.getBoundingClientRect();
    if (!initialRect.width || !initialRect.height) return;

    const isTall = initialRect.height > vh - headerClearance - 24;
    if (typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({
        behavior: 'instant',
        block: isTall ? 'start' : 'center',
      });
    }

    const afterRect = targetEl.getBoundingClientRect();
    if (
      afterRect.top < headerClearance &&
      window.scrollY > 0 &&
      typeof window.scrollBy === 'function'
    ) {
      try {
        window.scrollBy({
          top: afterRect.top - headerClearance,
          behavior: 'instant',
        });
      } catch {
        // Ignore environments without smooth/instant ScrollToOptions support
      }
    }
  }, []);

  useLayoutEffect(() => {
    if (!activeTourItem) {
      lastScrolledStepKeyRef.current = null;
      setSpotlightGeom(null);
      return undefined;
    }

    const stepKey = `${adminTourStep}:${activeTourItem.target}`;
    lastScrolledStepKeyRef.current = null;

    const syncTargetAndMeasure = () => {
      const targetEl = pageRef.current?.querySelector(
        `[data-admin-tour="${activeTourItem.target}"]`
      );
      if (targetEl && lastScrolledStepKeyRef.current !== stepKey) {
        const rect = targetEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          lastScrolledStepKeyRef.current = stepKey;
          scrollTourTargetIntoView(targetEl);
        }
      }
      measureAdminSpotlight();
    };

    syncTargetAndMeasure();
    const rafId = requestAnimationFrame(syncTargetAndMeasure);
    // Re-measure after MainLayout's 400ms .dt-route-in transform settles
    const routeSettleTimerId = setTimeout(syncTargetAndMeasure, 420);

    const resizeObserver =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            measureAdminSpotlight();
          })
        : null;
    if (resizeObserver) {
      if (pageRef.current) resizeObserver.observe(pageRef.current);
      if (popoverRef.current) resizeObserver.observe(popoverRef.current);
    }

    const mutationObserver =
      typeof MutationObserver === 'function' && pageRef.current
        ? new MutationObserver(() => {
            syncTargetAndMeasure();
          })
        : null;
    if (mutationObserver && pageRef.current) {
      mutationObserver.observe(pageRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-admin-tour'],
      });
    }

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(routeSettleTimerId);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [activeTourItem, adminTourStep, scrollTourTargetIntoView, measureAdminSpotlight]);

  useLayoutEffect(() => {
    if (activeTourItem && spotlightGeom) {
      measureAdminSpotlight();
    }
  }, [activeTourItem, spotlightGeom, measureAdminSpotlight]);

  useEffect(() => {
    if (!activeTourItem) return undefined;
    window.addEventListener('resize', measureAdminSpotlight);
    window.addEventListener('scroll', measureAdminSpotlight, { passive: true });
    return () => {
      window.removeEventListener('resize', measureAdminSpotlight);
      window.removeEventListener('scroll', measureAdminSpotlight);
    };
  }, [activeTourItem, measureAdminSpotlight]);

  if (!user || user.role !== 'admin') {
    return <AdminLoginGate />;
  }

  const unreadOrdersCount = orders.reduce(
    (sum, order) => sum + (order?.adminViewed !== true ? 1 : 0),
    0
  );

  const renderOverlayPortal = (overlayNode) => {
    if (typeof document !== 'undefined' && document.body) {
      return createPortal(overlayNode, document.body);
    }
    return overlayNode;
  };

  const signOutConfirmModal = signOutConfirmOpen
    ? renderOverlayPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-signout-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setSignOutConfirmOpen(false)}
        >
          <div
            className="dt-card w-full max-w-sm space-y-4 border border-border bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 id="admin-signout-title" className="font-heading text-lg font-bold text-text">
                  Sign Out of Admin Portal?
                </h2>
                <p className="text-xs leading-relaxed text-text-muted">
                  Your active Admin session will end and you will need to sign in again with
                  security code verification.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                onClick={() => setSignOutConfirmOpen(false)}
                className="rounded-control p-1 text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
              >
                <Icon icon={X} size="dense" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSignOutConfirmOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setSignOutConfirmOpen(false);
                  signOut();
                  showToast({ message: 'Signed out from Admin Portal.', type: 'info' });
                }}
              >
                <Icon icon={LogOut} size="dense" />
                Yes, Sign Out
              </Button>
            </div>
          </div>
        </div>
      )
    : null;

  const adminTourOverlay =
    activeTourItem && spotlightGeom
      ? renderOverlayPortal(
          <div
            role="region"
            aria-label="First-Time Admin Guided Tour"
            className="fixed inset-0 z-[70] overflow-hidden"
          >
            {spotlightGeom.hasCutout ? (
              <div
                data-testid="admin-tour-spotlight"
                aria-hidden="true"
                className="pointer-events-none absolute rounded-xl ring-2 ring-white/95"
                style={{
                  top: `${spotlightGeom.top}px`,
                  left: `${spotlightGeom.left}px`,
                  width: `${spotlightGeom.width}px`,
                  height: `${spotlightGeom.height}px`,
                  boxShadow: '0 0 0 9999px rgba(10, 14, 24, 0.76)',
                }}
              />
            ) : (
              <div aria-hidden="true" className="absolute inset-0 bg-[#0A0E18]/76" />
            )}

            <div
              ref={popoverRef}
              className="absolute rounded-2xl border border-slate-200 border-t-[3px] border-t-amber-400 bg-white p-4 text-[#11141B] shadow-[0_20px_50px_rgba(0,0,0,0.48)]"
              style={{
                top: `${spotlightGeom.popoverTop}px`,
                left: `${spotlightGeom.popoverLeft}px`,
                width: `${spotlightGeom.popoverWidth}px`,
              }}
            >
              {spotlightGeom.hasCutout &&
                spotlightGeom.showArrow &&
                (spotlightGeom.placement === 'below' ? (
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-l border-t border-amber-400 bg-white"
                    style={{ left: `${spotlightGeom.arrowOffset}px` }}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b border-r border-slate-200 bg-white"
                    style={{ left: `${spotlightGeom.arrowOffset}px` }}
                  />
                ))}

              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600">
                    Admin Walkthrough · {adminTourStep + 1} of {ADMIN_FIRST_VISIT_TOUR_STEPS.length}
                  </p>
                  <h2 className="font-heading text-base font-bold text-[#11141B]">
                    {activeTourItem.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={dismissAdminTour}
                  aria-label="Close Admin Tour"
                  className="rounded-control p-1 text-[#6B7280] hover:bg-slate-100 hover:text-[#11141B]"
                >
                  <Icon icon={X} size="dense" />
                </button>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                {activeTourItem.body}
              </p>

              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-600">
                  {adminTourStep + 1} of {ADMIN_FIRST_VISIT_TOUR_STEPS.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={dismissAdminTour}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#374151] hover:bg-slate-50"
                  >
                    Skip Tour
                  </button>
                  <button
                    type="button"
                    onClick={advanceAdminTour}
                    className="rounded-lg bg-[#111827] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1F2937]"
                  >
                    {adminTourStep >= ADMIN_FIRST_VISIT_TOUR_STEPS.length - 1 ? 'Finish Tour' : 'Next'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      : null;

  return (
    <>
      <div ref={pageRef} className="dt-container space-y-6 py-8 md:py-10">
        {/* Admin Header (no extra Tour Guide button here as requested) */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">
                <Icon icon={ShieldCheck} size="dense" />
                Admin Control Panel
              </Badge>
              <Badge tone={health.dbConnected ? 'success' : 'warning'}>
                <Icon icon={Database} size="dense" />
                {health.dbConnected ? 'MongoDB Atlas Connected' : 'Database Setup Pending'}
              </Badge>
              {emailConfig && (
                <Badge tone={emailConfig.configured ? 'success' : 'warning'}>
                  <Icon icon={Mail} size="dense" />
                  {emailConfig.configured ? 'Order Email Active' : 'SMTP Setup Pending'}
                </Badge>
              )}
            </div>
            <h1 data-scroll-heading className="font-heading text-2xl font-bold text-text sm:text-3xl">
              Store Management Dashboard
            </h1>
            <p className="text-xs text-text-muted">
              Signed in as <strong className="text-text">{user.email}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              isLoading={loading}
              onClick={() => loadAllAdminData({ force: true })}
            >
              <Icon icon={RefreshCw} size="dense" />
              Refresh Data
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSignOutConfirmOpen(true)}
            >
              <Icon icon={LogOut} size="dense" />
              Sign Out
            </Button>
          </div>
        </div>

      {/* MongoDB Atlas Setup Warning if not yet configured */}
      {!loading && !health.dbConnected && (
        <div className="dt-card flex items-start gap-3 border-warning/50 bg-warning/10 p-4 text-xs">
          <Icon icon={AlertTriangle} size="default" className="mt-0.5 text-warning-text" />
          <div className="space-y-1">
            <p className="font-heading text-sm font-bold text-text">
              {health.ok
                ? 'Backend running — waiting for MongoDB Atlas URL'
                : 'Backend server is not running'}
            </p>
            <p className="text-text-muted">
              Set <code className="font-mono text-text">MONGODB_URI</code> inside{' '}
              <code className="font-mono text-text">backend/.env</code>, run{' '}
              <code className="font-mono text-text">npm run backend:seed</code>, and start the
              backend with <code className="font-mono text-text">npm run backend:dev</code>.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="dt-card border-danger/40 bg-danger/10 p-4 text-xs text-danger-text">
          {error}
        </div>
      )}

      {/* Overview KPI Cards */}
      {stats && (
        <div
          data-admin-tour="admin-kpis"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        >
          <div data-scroll-card data-spotlight className="dt-card dt-card-interactive dt-spotlight-surface p-3.5">
            <p className="relative z-10 text-[11px] font-medium text-text-muted">Revenue (NPR)</p>
            <p className="relative z-10 mt-1 font-mono text-base font-bold text-signal-text">
              {formatPrice(stats.totalRevenue)}
            </p>
          </div>
          <div data-scroll-card data-spotlight className="dt-card dt-card-interactive dt-spotlight-surface p-3.5">
            <p className="relative z-10 text-[11px] font-medium text-text-muted">Orders</p>
            <p className="relative z-10 mt-1 font-mono text-base font-bold text-text">
              {stats.totalOrders}{' '}
              <span className="text-xs font-normal text-warning-text">
                ({stats.pendingOrders} active)
              </span>
            </p>
          </div>
          <div data-scroll-card data-spotlight className="dt-card dt-card-interactive dt-spotlight-surface p-3.5">
            <p className="relative z-10 text-[11px] font-medium text-text-muted">Customers</p>
            <p className="relative z-10 mt-1 font-mono text-base font-bold text-text">
              {stats.uniqueCustomers}
            </p>
          </div>
          <div data-scroll-card data-spotlight className="dt-card dt-card-interactive dt-spotlight-surface p-3.5">
            <p className="relative z-10 text-[11px] font-medium text-text-muted">Products</p>
            <p className="relative z-10 mt-1 font-mono text-base font-bold text-text">
              {stats.inStockProducts}{' '}
              <span className="text-xs font-normal text-danger-text">
                / {stats.outOfStockProducts} OOS
              </span>
            </p>
          </div>
          <div data-scroll-card data-spotlight className="dt-card dt-card-interactive dt-spotlight-surface p-3.5">
            <p className="relative z-10 text-[11px] font-medium text-text-muted">Brands</p>
            <p className="relative z-10 mt-1 font-mono text-base font-bold text-text">
              {stats.totalBrands}
            </p>
          </div>
          <div data-scroll-card data-spotlight className="dt-card dt-card-interactive dt-spotlight-surface p-3.5">
            <p className="relative z-10 text-[11px] font-medium text-text-muted">Free Games</p>
            <p className="relative z-10 mt-1 font-mono text-base font-bold text-text">
              {stats.totalFreeGames}
            </p>
          </div>
        </div>
      )}

      {/* Collapsible Sidebar Rail (desktop lg+) / Horizontal Tabs (mobile) + Tab Body */}
      <div
        className={`dt-sidebar-grid grid gap-6 ${
          isSidebarCollapsed
            ? 'lg:grid-cols-[76px_minmax(0,1fr)]'
            : 'lg:grid-cols-[240px_minmax(0,1fr)]'
        }`}
      >
        <aside
          data-admin-tour="admin-tabs"
          data-rail-collapsed={isSidebarCollapsed ? 'true' : 'false'}
          className="min-w-0 lg:sticky lg:top-24 lg:self-start"
        >
          <div className="dt-card p-2 lg:p-2.5">
            <div className="mb-2 hidden items-center justify-between border-b border-border/70 pb-2 lg:flex">
              <span
                data-collapsed={isSidebarCollapsed ? 'true' : 'false'}
                className="dt-sidebar-label px-2 text-[11px] font-bold uppercase tracking-wider text-text-muted"
              >
                <span className="dt-sidebar-label-inner">Sections</span>
              </span>
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                aria-expanded={!isSidebarCollapsed}
                aria-label={isSidebarCollapsed ? 'Expand admin sidebar' : 'Collapse admin sidebar'}
                title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className={`dt-rail-item flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-border bg-surface-2 text-text-muted transition-colors hover:border-primary/40 hover:text-text ${
                  isSidebarCollapsed ? 'mx-auto' : ''
                }`}
              >
                <Icon icon={isSidebarCollapsed ? PanelLeftOpen : PanelLeftClose} size="dense" />
                {isSidebarCollapsed && (
                  <span
                    role="tooltip"
                    className="dt-rail-tooltip rounded-control border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-lg"
                  >
                    Expand sidebar
                  </span>
                )}
              </button>
            </div>

            <nav
              ref={railContainerRef}
              aria-label="Admin sections"
              className="dt-thin-scroll relative flex items-center gap-2 overflow-x-auto pb-1 lg:flex-col lg:items-stretch lg:gap-1.5 lg:overflow-visible lg:pb-0 lg:pl-2.5"
            >
              {/* Desktop Vertical Side-Rail Marker */}
              <span
                ref={railIndicatorRef}
                aria-hidden="true"
                className="dt-sliding-rail hidden rounded-pill bg-primary lg:block"
                style={{ opacity: 0 }}
              />

              {ADMIN_TABS.map(({ id, label, Icon: TabIcon }) => {
                const active = activeTab === id;
                const badgeCount = id === 'orders' ? unreadOrdersCount : 0;
                return (
                  <button
                    key={id}
                    ref={registerRailItem(id)}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    aria-label={isSidebarCollapsed ? label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`dt-rail-item relative z-10 inline-flex min-h-[42px] shrink-0 items-center rounded-pill border text-xs font-semibold transition-colors lg:w-full lg:rounded-control ${
                      isSidebarCollapsed ? 'justify-center px-2.5 lg:px-0' : 'justify-between gap-2 px-3.5'
                    } ${
                      active
                        ? 'border-primary bg-primary text-white shadow-sm'
                        : 'border-border bg-surface-2 text-text-muted hover:border-primary/40 hover:text-text'
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2.5">
                      <Icon icon={TabIcon} size="dense" />
                      <span
                        data-collapsed={isSidebarCollapsed ? 'true' : 'false'}
                        className="dt-sidebar-label min-w-0"
                      >
                        <span className="dt-sidebar-label-inner">{label}</span>
                      </span>
                    </span>

                    {id === 'orders' && (
                      <AdminNotificationBadge
                        count={badgeCount}
                        pulse={orderBadgePulse}
                        testId={`admin-tab-badge-${id}`}
                        ariaLabel={`${label}: ${badgeCount} unread`}
                        className={
                          isSidebarCollapsed
                            ? 'lg:absolute lg:-right-1.5 lg:-top-1.5 lg:h-[18px] lg:min-w-[18px] lg:px-1 lg:text-[9px]'
                            : ''
                        }
                      />
                    )}

                    {isSidebarCollapsed && (
                      <span
                        role="tooltip"
                        className="dt-rail-tooltip hidden rounded-control border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-lg lg:inline-block"
                      >
                        {label}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Tab Body */}
        <div key={activeTab} className="dt-admin-panel-in min-w-0">
          {activeTab === 'overview' && (
            <AdminOverviewTab
              stats={stats}
              products={products}
              brands={brands}
              orders={orders}
              freeGames={freeGames}
              emailConfig={emailConfig}
              unreadOrdersCount={unreadOrdersCount}
              orderBadgePulse={orderBadgePulse}
              onEmailConfigUpdate={setEmailConfig}
              onSelectTab={setActiveTab}
            />
          )}
          {activeTab === 'orders' && (
            <AdminOrdersTab
              orders={orders}
              customers={customers}
              onRefresh={loadAllAdminData}
              onMarkOrdersViewed={handleMarkOrdersViewed}
            />
          )}
          {activeTab === 'products' && (
            <AdminProductsTab
              products={products}
              brands={brands}
              categories={categories}
              onRefresh={loadAllAdminData}
              tourPreviewStep={activeTourItem?.productWizardStep || null}
            />
          )}
          {activeTab === 'brands' && (
            <AdminBrandsTab brands={brands} products={products} onRefresh={loadAllAdminData} />
          )}
          {activeTab === 'games' && (
            <AdminFreeGamesTab games={freeGames} onRefresh={loadAllAdminData} />
          )}
        </div>
      </div>
      </div>
      {signOutConfirmModal}
      {adminTourOverlay}
    </>
  );
}
