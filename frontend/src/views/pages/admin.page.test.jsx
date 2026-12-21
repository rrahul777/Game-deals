/**
 * @file src/views/pages/admin.page.test.jsx
 * @description Integration UI tests for direct /admin Admin Login gate, cookie-driven auto tours (Admin & Spend & Unlock Free), Overview Bar Diagrams, Free Digital Games Order Claims, and 3-step Brand -> Item Folder -> 6-Image Upload Wizard.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { FEATURE_FLAGS, STORAGE_KEYS } from '../../constants/app-config.constant.js';
import { useAuthController } from '../../controllers/auth.controller.js';
import { useCartController } from '../../controllers/cart.controller.js';
import brandsData from '../../data/brands.data.json';
import * as adminService from '../../services/admin.service.js';
import * as apiService from '../../services/api.service.js';
import * as authService from '../../services/auth.service.js';
import { setCatalogCache } from '../../services/product.service.js';
import { COOKIE_KEYS, deleteCookie, getCookie } from '../../utils/cookie.util.js';
import { AdminBrandsTab } from '../components/admin/admin-brands-tab.view.jsx';
import { AdminFreeGamesTab } from '../components/admin/admin-free-games-tab.view.jsx';
import { AdminOrdersTab } from '../components/admin/admin-orders-tab.view.jsx';
import { AdminProductsTab } from '../components/admin/admin-products-tab.view.jsx';
import { AdminSessionGuard } from '../components/admin/admin-session-guard.view.jsx';
import { MobileTabBar } from '../components/layout/mobile-tab-bar.view.jsx';
import { SiteHeader } from '../components/layout/site-header.view.jsx';
import { FreeGamesPromoBanner } from '../components/promo/free-games-promo-banner.view.jsx';
import { BrandMarqueeSection } from '../components/sections/brand-marquee.section.jsx';
import { AdminPage } from './admin.page.jsx';

describe('Admin Panel, Direct /admin Auth & Cookie Tours UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    deleteCookie(COOKIE_KEYS.ADMIN_TOUR_DONE);
    deleteCookie(COOKIE_KEYS.PROMO_TOUR_DONE);
    useAuthController.getState().signOut();
    useCartController.getState().clearCart();
    setCatalogCache({ brands: brandsData });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    act(() => {
      setCatalogCache({ brands: brandsData });
    });
  });

  it('shows Admin Sign In directly on /admin for signed-out/customer users and opens Dashboard on admin sign-in', async () => {
    const signInMock = vi.fn().mockImplementation(async ({ email }) => {
      const signedInUser =
        email === 'cust@example.com'
          ? {
              id: 'u1',
              name: 'Regular Shopper',
              email: 'cust@example.com',
              role: 'customer',
              provider: 'email',
            }
          : {
              id: 'usr-admin',
              name: 'GAME DEALS Admin',
              email: 'ldcloud@gmail.com.np',
              role: 'admin',
              provider: 'email',
            };
      useAuthController.setState({ user: signedInUser });
      return signedInUser;
    });

    useAuthController.setState({ signIn: signInMock });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Admin Sign In/i })).toBeInTheDocument();

    // Eye icon toggles password visibility
    const passInput = screen.getByLabelText(/Admin Password/i);
    expect(passInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passInput).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: /Hide password/i }));
    expect(passInput).toHaveAttribute('type', 'password');

    // Non-admin credential rejected on /admin
    fireEvent.change(screen.getByLabelText(/Admin Email Address/i), {
      target: { value: 'cust@example.com' },
    });
    fireEvent.change(passInput, { target: { value: 'Secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Admin Dashboard/i }));

    expect(await screen.findByText(/does not have Administrator privileges/i)).toBeInTheDocument();

    // Admin credential logs directly into /admin Overview Dashboard
    fireEvent.change(screen.getByLabelText(/Admin Email Address/i), {
      target: { value: 'ldcloud@gmail.com.np' },
    });
    fireEvent.change(screen.getByLabelText(/Admin Password/i), {
      target: { value: 'GameDeals#13@' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Admin Dashboard/i }));

    expect(
      await screen.findByRole('heading', { name: /Store Management Dashboard/i })
    ).toBeInTheDocument();
  });

  it('defaults to Dashboard Overview with Bar Diagrams and runs cookie-controlled Admin auto-tour without any Tour button', async () => {
    act(() => {
      useAuthController.setState({
        user: {
          id: 'usr-admin',
          name: 'Admin',
          email: 'ldcloud@gmail.com.np',
          role: 'admin',
          provider: 'email',
        },
      });
    });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Overview + Bar diagrams shown first
    expect(
      await screen.findByRole('region', { name: /Brand Inventory Bar Diagram/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: /Orders and Game Rewards Bar Diagram/i })
    ).toBeInTheDocument();

    // Cookie missing -> First-Time Admin Spotlight Guided Tour appears automatically, and no Tour Guide button exists
    expect(
      screen.getByRole('region', { name: /First-Time Admin Guided Tour/i })
    ).toBeInTheDocument();
    expect(screen.getByText('1 of 10')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guided Tour/i })).not.toBeInTheDocument();

    // Advance step-by-step to Step 8 (Product Step 3 Upload Images)
    for (let s = 1; s < 8; s += 1) {
      fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    }
    expect(screen.getByText('8 of 10')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /8\. Step 3: Upload Images/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Skip Tour/i }));
    expect(getCookie(COOKIE_KEYS.ADMIN_TOUR_DONE)).toBe('1');
    expect(
      screen.queryByRole('region', { name: /First-Time Admin Guided Tour/i })
    ).not.toBeInTheDocument();

    // Returning Admin visit does NOT reopen the tour automatically
    rerender(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
    );
    expect(
      screen.queryByRole('region', { name: /First-Time Admin Guided Tour/i })
    ).not.toBeInTheDocument();
  });

  it('displays Claimed Free Digital Games on Admin Order Cards and Customer Cards', () => {
    const sampleOrders = [
      {
        orderNumber: 'GD-2026-2001',
        createdAt: '2026-12-15T04:00:00Z',
        status: 'Confirmed (Preparing Dispatch)',
        deliveryZone: 'inside-valley',
        email: 'sita@example.com',
        phone: '9841223344',
        address: {
          recipientName: 'Sita Gurung',
          street: 'New Road',
          city: 'Kathmandu',
          district: 'Kathmandu',
          notes: 'Evening delivery',
        },
        paymentMethod: 'eSewa Digital Wallet',
        payment: { status: 'paid', note: 'Payment Done' },
        items: [
          {
            key: 'k1',
            name: 'Ajazz AK680',
            variantLabel: 'Obsidian',
            price: 6999,
            quantity: 1,
          },
        ],
        freeGames: [{ id: 'g1', title: 'Hollow Knight', platform: 'Steam', regularPrice: 550 }],
        pricing: { subtotal: 6999, discount: 0, deliveryFee: 100, total: 7099 },
      },
    ];

    const sampleCustomers = [
      {
        key: 'sita@example.com',
        recipientName: 'Sita Gurung',
        email: 'sita@example.com',
        phone: '9841223344',
        street: 'New Road',
        city: 'Kathmandu',
        district: 'Kathmandu',
        orderCount: 1,
        totalSpent: 7099,
        freeGamesCount: 1,
        latestOrderNumber: 'GD-2026-2001',
      },
    ];

    render(
      <AdminOrdersTab orders={sampleOrders} customers={sampleCustomers} onRefresh={vi.fn()} />
    );

    expect(screen.getByText(/YES — Customer Claimed 1 Free Digital Game/i)).toBeInTheDocument();
    expect(screen.getByText(/Hollow Knight/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /By Specific Person/i }));
    expect(screen.getByText(/1 Free Game/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /View Customer Orders/i }));
    expect(screen.getAllByText('GD-2026-2001').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/New Road, Kathmandu, Kathmandu/i)).toBeInTheDocument();
  });

  it('enforces 3-step Brand -> Item Folder -> Upload up to 6 Images Wizard plus Brand and Game uploads', async () => {
    render(
      <>
        <AdminProductsTab
          products={[
            {
              id: 'p1',
              name: 'Demo Mouse',
              sku: 'SKU-1',
              brand: 'Ajazz',
              brandSlug: 'ajazz',
              category: 'Mouse',
              categorySlug: 'mouse',
              price: 3500,
              stock: 0,
              inStock: false,
            },
          ]}
          brands={[{ id: 'b1', name: 'Ajazz', slug: 'ajazz' }]}
          categories={[{ id: 'c1', name: 'Mouse', slug: 'mouse' }]}
          onRefresh={vi.fn()}
        />
        <AdminBrandsTab
          brands={[{ id: 'b1', name: 'Ajazz', slug: 'ajazz', origin: 'Esports' }]}
          products={[]}
          onRefresh={vi.fn()}
        />
        <AdminFreeGamesTab games={[]} onRefresh={vi.fn()} />
      </>
    );

    // Step 1: Select Brand Folder
    fireEvent.click(screen.getByRole('button', { name: /Add New Product/i }));
    expect(screen.getByText(/Step 1: Select Brand Folder/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next: Create Item Folder/i }));

    // Step 2: Item Name & Folder Specs
    fireEvent.change(screen.getByLabelText(/Item Name \*/i), {
      target: { value: 'Wooting 80HE' },
    });
    fireEvent.change(screen.getByLabelText(/Price \(NPR\) \*/i), { target: { value: '24000' } });
    expect(
      screen.getByText(/Item folder: frontend\/public\/images\/products\/ajazz\/wooting-80he\//i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Create Item Folder & Upload Images/i }));

    // Step 3: Upload up to 6 Images into Brand/Item folder
    expect(await screen.findByLabelText(/Upload Product Images/i)).toBeInTheDocument();
    expect(screen.getAllByText(/0 \/ 6/i).length).toBeGreaterThanOrEqual(1);

    const galleryInput = screen.getByLabelText(/Add Gallery Image URL/i);
    const addUrlBtn = screen.getByRole('button', { name: /\+ Add URL/i });
    for (let i = 1; i <= 6; i += 1) {
      fireEvent.change(galleryInput, { target: { value: `https://cdn.example.com/${i}.jpg` } });
      fireEvent.click(addUrlBtn);
    }
    expect(screen.getAllByText(/6 \/ 6/i).length).toBeGreaterThanOrEqual(1);
    expect(addUrlBtn).toBeDisabled();
    expect(screen.getByLabelText(/Upload Product Images/i)).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Add New Brand/i }));
    expect(screen.getByLabelText(/Brand Logo Image URL/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Upload Logo/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add Free Game/i }));
    expect(screen.getByLabelText(/Game Cover Image URL/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Upload Cover/i)).toBeInTheDocument();
  });

  it('auto-starts Spend & Unlock cookie tour for new visitors without rendering any Guided Tour button afterwards', () => {
    render(
      <MemoryRouter>
        <FreeGamesPromoBanner variant="home" />
      </MemoryRouter>
    );

    // First-time user gets automatic tour without needing/seeing a Guided Tour button initially
    expect(
      screen.getByRole('region', { name: /Spend and Unlock Guided Tour/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guided Tour/i })).not.toBeInTheDocument();
    expect(screen.getByText(/1 of 3/i)).toBeInTheDocument();

    // Walk through Spend & Unlock -> Select Free Game -> Tiers
    fireEvent.click(screen.getByRole('button', { name: /Next Tip/i }));
    expect(screen.getByText(/How to Use "Select Free Game"/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next Tip/i }));
    expect(screen.getByText(/Track Your Unlocked Spend Tier/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Got It/i }));

    // Cookie saved & NO Guided Tour button appears in Spend & Unlock section
    expect(getCookie(COOKIE_KEYS.PROMO_TOUR_DONE)).toBe('1');
    expect(screen.queryByRole('button', { name: /Guided Tour/i })).not.toBeInTheDocument();
  });

  it('includes Admin-created brands dynamically in the Home BrandMarqueeSection alongside existing brands', () => {
    render(
      <MemoryRouter>
        <BrandMarqueeSection products={[]} />
      </MemoryRouter>
    );

    act(() => {
      setCatalogCache({
        brands: [
          ...brandsData,
          {
            id: 'brand-wooting',
            slug: 'wooting',
            name: 'Wooting',
            origin: 'Hall Effect Keyboards',
            tagline: 'Analog rapid trigger keyboards',
            featured: true,
          },
        ],
      });
    });

    expect(screen.getAllByText('WOOTING').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByLabelText(/Explore Wooting gear/i).length).toBeGreaterThanOrEqual(1);
  });

  it('hides customer Account & Admin links from storefront SiteHeader and MobileTabBar when feature flag is disabled', () => {
    expect(FEATURE_FLAGS.ENABLE_STOREFRONT_ACCOUNT).toBe(false);

    render(
      <MemoryRouter>
        <SiteHeader />
        <MobileTabBar />
      </MemoryRouter>
    );

    expect(screen.queryByRole('link', { name: /^Account$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Admin$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Browse$/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /GAME DEALS home/i }).length).toBeGreaterThanOrEqual(
      1
    );
  });

  it('asks for confirmation before signing Admin out when clicking Sign Out and invokes forced bootstrap on Refresh Data', async () => {
    vi.spyOn(apiService, 'fetchBackendHealth').mockResolvedValue({
      ok: true,
      dbConnected: true,
    });
    const bootstrapSpy = vi.spyOn(adminService, 'fetchAdminBootstrap').mockResolvedValue({
      stats: {
        totalRevenue: 0,
        totalOrders: 0,
        pendingOrders: 0,
        uniqueCustomers: 0,
        inStockProducts: 0,
        outOfStockProducts: 0,
        totalBrands: 0,
        totalFreeGames: 0,
      },
      products: [],
      brands: [],
      categories: [],
      tiers: [],
      games: [],
      orders: [],
      customers: [],
    });

    act(() => {
      useAuthController.setState({
        user: {
          id: 'usr-admin',
          name: 'Admin',
          email: 'ldcloud@gmail.com.np',
          role: 'admin',
          provider: 'email',
        },
      });
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(bootstrapSpy).toHaveBeenCalledWith({ force: false });
    });

    fireEvent.click(screen.getByRole('button', { name: /Refresh Data/i }));
    await waitFor(() => {
      expect(bootstrapSpy).toHaveBeenCalledWith({ force: true });
    });

    // Clicking Sign Out opens confirmation dialog without signing out yet
    fireEvent.click(screen.getByRole('button', { name: /^Sign Out$/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Sign Out of Admin Portal\?/i)).toBeInTheDocument();
    expect(useAuthController.getState().user?.role).toBe('admin');

    // Cancel preserves session
    fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(useAuthController.getState().user?.role).toBe('admin');

    // Confirm signs Admin out cleanly
    fireEvent.click(screen.getByRole('button', { name: /^Sign Out$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Yes, Sign Out/i }));
    expect(useAuthController.getState().user).toBeNull();
    expect(await screen.findByRole('heading', { name: /Admin Sign In/i })).toBeInTheDocument();
  });

  it('stores Admin session in sessionStorage only (tab-close logout) and logs out automatically upon leaving /admin in the same tab', async () => {
    vi.spyOn(apiService, 'shouldUseBackendApi').mockReturnValue(true);
    vi.spyOn(apiService, 'apiRequest').mockResolvedValueOnce({
      token: 'admin-jwt-tab',
      user: {
        id: 'usr-admin',
        name: 'Admin',
        email: 'ldcloud@gmail.com.np',
        role: 'admin',
        provider: 'email',
      },
    });

    const signedIn = await authService.signInWithEmail({
      email: 'ldcloud@gmail.com.np',
      password: 'Password@123',
      captchaId: 'cap-1',
      captchaAnswer: 'e3T6r',
      portal: 'admin',
      requireCaptcha: true,
    });
    expect(signedIn.role).toBe('admin');
    expect(window.sessionStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)).toBe('admin-jwt-tab');
    expect(window.localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEYS.USER_SESSION)).toBeNull();

    // Legacy localStorage admin session is purged automatically
    window.sessionStorage.clear();
    window.localStorage.setItem(
      STORAGE_KEYS.USER_SESSION,
      JSON.stringify({ id: 'legacy', role: 'admin', email: 'old@admin.np' })
    );
    expect(authService.getPersistedSession()).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEYS.USER_SESSION)).toBeNull();

    function AdminLeaveProbe() {
      const navigate = useNavigate();
      return (
        <div>
          <AdminSessionGuard />
          <button type="button" onClick={() => navigate('/')}>
            Go Home
          </button>
        </div>
      );
    }

    act(() => {
      useAuthController.setState({ user: signedIn });
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminLeaveProbe />} />
          <Route path="/" element={<AdminLeaveProbe />} />
        </Routes>
      </MemoryRouter>
    );

    expect(useAuthController.getState().user?.role).toBe('admin');
    fireEvent.click(screen.getByRole('button', { name: /Go Home/i }));

    await waitFor(() => {
      expect(useAuthController.getState().user).toBeNull();
    });
  });

  it('distinguishes Axios ECONNABORTED database timeout from Backend server is unreachable error', async () => {
    const origAdapter = apiService.apiClient.defaults.adapter;
    const adapterMock = vi.fn().mockRejectedValueOnce(
      Object.assign(new Error('timeout of 45000ms exceeded'), {
        code: 'ECONNABORTED',
      })
    );
    apiService.apiClient.defaults.adapter = adapterMock;

    try {
      await expect(apiService.apiRequest('/api/admin/bootstrap')).rejects.toMatchObject({
        isTimeout: true,
        isBackendUnavailable: false,
        message: expect.stringMatching(/timed out/i),
      });
      expect(adapterMock).toHaveBeenCalledTimes(1);
    } finally {
      apiService.apiClient.defaults.adapter = origAdapter;
    }
  });

  it('portals Admin Guided Tour outside space-y-6 and aligns spotlight cutout precisely to target rects across tabs', async () => {
    vi.spyOn(apiService, 'fetchBackendHealth').mockResolvedValue({
      ok: true,
      dbConnected: true,
    });
    vi.spyOn(adminService, 'fetchAdminBootstrap').mockResolvedValue({
      stats: {
        totalRevenue: 0,
        totalOrders: 0,
        pendingOrders: 0,
        uniqueCustomers: 0,
        inStockProducts: 66,
        outOfStockProducts: 4,
        totalBrands: 16,
        totalFreeGames: 16,
      },
      products: [],
      brands: [{ id: 'b1', name: 'Ajazz', slug: 'ajazz' }],
      categories: [{ id: 'c1', name: 'Keyboard', slug: 'keyboard' }],
      tiers: [],
      games: [],
      orders: [],
      customers: [],
    });

    const origGetBoundingClientRect = Element.prototype.getBoundingClientRect;
    const rectSpy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function mockedRect() {
        const attr = this.getAttribute?.('data-admin-tour');
        if (attr === 'admin-orders-toolbar') {
          return {
            top: 410,
            left: 112,
            right: 912,
            bottom: 452,
            width: 800,
            height: 42,
            x: 112,
            y: 410,
            toJSON() {},
          };
        }
        if (attr === 'admin-products-add') {
          return {
            top: 405,
            left: 800,
            right: 970,
            bottom: 449,
            width: 170,
            height: 44,
            x: 800,
            y: 405,
            toJSON() {},
          };
        }
        if (attr === 'admin-product-step1') {
          return {
            top: 320,
            left: 120,
            right: 980,
            bottom: 510,
            width: 860,
            height: 190,
            x: 120,
            y: 320,
            toJSON() {},
          };
        }
        if (attr) {
          return {
            top: 220,
            left: 120,
            right: 980,
            bottom: 280,
            width: 860,
            height: 60,
            x: 120,
            y: 220,
            toJSON() {},
          };
        }
        return origGetBoundingClientRect.call(this);
      });

    try {
      act(() => {
        useAuthController.setState({
          user: {
            id: 'usr-admin',
            name: 'Admin',
            email: 'ldcloud@gmail.com.np',
            role: 'admin',
            provider: 'email',
          },
        });
      });

      render(
        <MemoryRouter initialEntries={['/admin']}>
          <Routes>
            <Route path="/admin" element={<AdminPage />} />
          </Routes>
        </MemoryRouter>
      );

      const tourOverlay = await screen.findByRole('region', {
        name: /First-Time Admin Guided Tour/i,
      });
      // Must portal directly under document.body (outside space-y-6 container so fixed inset-0 is never shifted 24px down)
      expect(tourOverlay.parentElement).toBe(document.body);
      expect(tourOverlay.closest('.space-y-6')).toBeNull();

      // Step 1 -> Step 5 (Orders & Customers toolbar)
      for (let s = 1; s < 5; s += 1) {
        fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
      }
      expect(screen.getByText('5 of 10')).toBeInTheDocument();

      await waitFor(() => {
        const spotlight = screen.getByTestId('admin-tour-spotlight');
        expect(spotlight.style.top).toBe('404px');
        expect(spotlight.style.left).toBe('106px');
        expect(spotlight.style.width).toBe('812px');
        expect(spotlight.style.height).toBe('54px');
      });

      // Step 5 -> Step 6 (+ Add New Product button)
      fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
      expect(screen.getByText('6 of 10')).toBeInTheDocument();

      await waitFor(() => {
        const spotlight = screen.getByTestId('admin-tour-spotlight');
        expect(spotlight.style.top).toBe('399px');
        expect(spotlight.style.left).toBe('794px');
        expect(spotlight.style.width).toBe('182px');
        expect(spotlight.style.height).toBe('56px');
      });

      // Step 6 -> Step 7 (wizard opens asynchronously via child effect and spotlight locks onto Step 1 card)
      fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
      expect(screen.getByText('7 of 10')).toBeInTheDocument();

      await waitFor(() => {
        const spotlight = screen.getByTestId('admin-tour-spotlight');
        expect(spotlight.style.top).toBe('314px');
        expect(spotlight.style.left).toBe('114px');
        expect(spotlight.style.width).toBe('872px');
        expect(spotlight.style.height).toBe('202px');
      });

      // Escape dismisses tour and saves cookie
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(getCookie(COOKIE_KEYS.ADMIN_TOUR_DONE)).toBe('1');
      expect(
        screen.queryByRole('region', { name: /First-Time Admin Guided Tour/i })
      ).not.toBeInTheDocument();
    } finally {
      rectSpy.mockRestore();
    }
  });

  it('shows SMTP Owner Email Notification status + test button in Overview and explicit prize win status + resend in Orders', async () => {
    vi.spyOn(apiService, 'fetchBackendHealth').mockResolvedValue({
      ok: true,
      dbConnected: true,
    });
    vi.spyOn(adminService, 'fetchAdminBootstrap').mockResolvedValue({
      stats: {
        totalRevenue: 6500,
        totalOrders: 1,
        pendingOrders: 1,
        uniqueCustomers: 1,
        inStockProducts: 10,
        outOfStockProducts: 0,
        totalBrands: 4,
        totalFreeGames: 6,
      },
      products: [],
      brands: [],
      categories: [],
      tiers: [],
      games: [],
      orders: [
        {
          orderNumber: 'GD-2026-3001',
          createdAt: '2026-12-16T05:00:00Z',
          status: 'Confirmed (Payment Done)',
          deliveryZone: 'inside-valley',
          email: 'player@example.com',
          phone: '9801112233',
          address: {
            recipientName: 'Suman KC',
            street: 'New Road',
            city: 'Kathmandu',
            district: 'Kathmandu',
          },
          paymentMethod: 'Cash on Delivery',
          payment: { status: 'paid' },
          items: [{ key: 'k1', name: 'AK820', variantLabel: 'Black', quantity: 1, price: 6500 }],
          freeGames: [],
          pricing: { subtotal: 6500, discount: 0, deliveryFee: 100, total: 6600 },
          emailNotification: { status: 'sent', recipient: 'owner@gamedeals.com.np' },
        },
      ],
      customers: [],
      emailConfig: {
        configured: true,
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        service: '',
        fromEmail: 'owner@gamedeals.com.np',
        ownerEmails: ['owner@gamedeals.com.np'],
        logoAvailable: true,
        missingFields: [],
      },
    });
    const sendTestSpy = vi.spyOn(adminService, 'sendAdminTestEmail').mockResolvedValue({
      ok: true,
      result: { status: 'sent', recipient: 'owner@gamedeals.com.np' },
    });
    const resendSpy = vi.spyOn(adminService, 'resendAdminOrderEmail').mockResolvedValue({
      ok: true,
      emailResult: { status: 'sent', recipient: 'owner@gamedeals.com.np' },
    });

    // Skip auto tour so Overview is immediately interactive
    document.cookie = `${COOKIE_KEYS.ADMIN_TOUR_DONE}=1; path=/`;

    act(() => {
      useAuthController.setState({
        user: {
          id: 'usr-admin',
          name: 'Admin',
          email: 'admin@gamedeals.com.np',
          role: 'admin',
          provider: 'email',
        },
      });
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Owner Order Email Alerts/i)).toBeInTheDocument();
    expect(screen.getByText(/Alerts Active & Ready/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Send Sample Order Email/i }));
    await waitFor(() => {
      expect(sendTestSpy).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Orders & Customers/i }));
    expect(await screen.findByText(/NO — Customer Did Not Claim a Free Game/i)).toBeInTheDocument();
    expect(screen.getByText(/Order Email Sent/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Payment Done/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Resend Order Email/i }));
    await waitFor(() => {
      expect(resendSpy).toHaveBeenCalledWith('GD-2026-3001');
    });
  });

  it('shows dynamic red notification badge ONLY on Orders & Customers and decreases when admin opens customer cards', async () => {
    vi.spyOn(apiService, 'shouldUseBackendApi').mockReturnValue(true);
    vi.spyOn(apiService, 'fetchBackendHealth').mockResolvedValue({
      ok: true,
      dbConnected: true,
    });
    const markViewedSpy = vi.spyOn(adminService, 'markAdminOrdersViewed').mockResolvedValue({
      ok: true,
      orderNumbers: ['GD-2026-4002'],
      modifiedCount: 1,
    });

    const initialOrder = {
      orderNumber: 'GD-2026-4001',
      createdAt: '2026-12-17T05:00:00Z',
      status: 'Confirmed (Payment Done)',
      deliveryZone: 'inside-valley',
      email: 'first@example.com',
      phone: '9801112233',
      adminViewed: false,
      address: {
        recipientName: 'Aarav',
        street: 'Patan',
        city: 'Lalitpur',
        district: 'Lalitpur',
      },
      paymentMethod: 'Cash on Delivery',
      payment: { status: 'paid' },
      items: [{ key: 'k1', name: 'AK820', variantLabel: 'Black', quantity: 1, price: 6500 }],
      freeGames: [],
      pricing: { subtotal: 6500, discount: 0, deliveryFee: 100, total: 6600 },
    };
    const secondOrder = {
      ...initialOrder,
      orderNumber: 'GD-2026-4002',
      email: 'second@example.com',
      adminViewed: false,
      address: { ...initialOrder.address, recipientName: 'Sita' },
    };

    const bootstrapSpy = vi
      .spyOn(adminService, 'fetchAdminBootstrap')
      .mockResolvedValueOnce({
        stats: {
          totalRevenue: 6600,
          totalOrders: 1,
          pendingOrders: 1,
          uniqueCustomers: 1,
          inStockProducts: 2,
          outOfStockProducts: 0,
          totalBrands: 1,
          totalFreeGames: 1,
        },
        products: [
          { id: 'p1', name: 'P1', brand: 'Ajazz', brandSlug: 'ajazz', stock: 5, inStock: true },
          { id: 'p2', name: 'P2', brand: 'Ajazz', brandSlug: 'ajazz', stock: 3, inStock: true },
        ],
        brands: [{ id: 'b1', name: 'Ajazz', slug: 'ajazz' }],
        categories: [],
        tiers: [],
        games: [{ id: 'g1', title: 'Hollow Knight', platform: 'Steam', tier: 1, regularPrice: 550 }],
        orders: [initialOrder],
        customers: [
          {
            key: 'first@example.com',
            recipientName: 'Aarav',
            email: 'first@example.com',
            phone: '9801112233',
            orderCount: 1,
            totalSpent: 6600,
            latestOrderNumber: 'GD-2026-4001',
          },
        ],
        emailConfig: { configured: true, ownerEmails: ['owner@gamedeals.com.np'], missingFields: [] },
      })
      .mockResolvedValueOnce({
        stats: {
          totalRevenue: 13200,
          totalOrders: 2,
          pendingOrders: 2,
          uniqueCustomers: 2,
          inStockProducts: 2,
          outOfStockProducts: 0,
          totalBrands: 1,
          totalFreeGames: 1,
        },
        products: [
          { id: 'p1', name: 'P1', brand: 'Ajazz', brandSlug: 'ajazz', stock: 5, inStock: true },
          { id: 'p2', name: 'P2', brand: 'Ajazz', brandSlug: 'ajazz', stock: 3, inStock: true },
        ],
        brands: [{ id: 'b1', name: 'Ajazz', slug: 'ajazz' }],
        categories: [],
        tiers: [],
        games: [{ id: 'g1', title: 'Hollow Knight', platform: 'Steam', tier: 1, regularPrice: 550 }],
        orders: [secondOrder, initialOrder],
        customers: [
          {
            key: 'second@example.com',
            recipientName: 'Sita',
            email: 'second@example.com',
            phone: '9801112233',
            orderCount: 1,
            totalSpent: 6600,
            latestOrderNumber: 'GD-2026-4002',
          },
          {
            key: 'first@example.com',
            recipientName: 'Aarav',
            email: 'first@example.com',
            phone: '9801112233',
            orderCount: 1,
            totalSpent: 6600,
            latestOrderNumber: 'GD-2026-4001',
          },
        ],
        emailConfig: { configured: true, ownerEmails: ['owner@gamedeals.com.np'], missingFields: [] },
      });

    document.cookie = `${COOKIE_KEYS.ADMIN_TOUR_DONE}=1; path=/`;

    act(() => {
      useAuthController.setState({
        user: {
          id: 'usr-admin',
          name: 'Admin',
          email: 'admin@gamedeals.com.np',
          role: 'admin',
          provider: 'email',
        },
      });
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Dynamic red notification badge appears ONLY on Orders & Customers (removed from Products & Stock, Brands, Free Games)
    const ordersTabBadge = await screen.findByTestId('admin-tab-badge-orders');
    expect(ordersTabBadge).toHaveTextContent('1');
    expect(ordersTabBadge.className).toContain('bg-[#E41E3F]');
    expect(ordersTabBadge.className).toContain('rounded-full');
    expect(screen.queryByTestId('admin-tab-badge-products')).not.toBeInTheDocument();
    expect(screen.queryByTestId('admin-tab-badge-brands')).not.toBeInTheDocument();
    expect(screen.queryByTestId('admin-tab-badge-games')).not.toBeInTheDocument();

    // Overview quick action mirrors ONLY Orders & Customers count
    expect(screen.getByTestId('admin-overview-badge-orders')).toHaveTextContent('1');
    expect(screen.queryByTestId('admin-overview-badge-products')).not.toBeInTheDocument();
    expect(screen.queryByTestId('admin-overview-badge-brands')).not.toBeInTheDocument();
    expect(screen.queryByTestId('admin-overview-badge-games')).not.toBeInTheDocument();

    // When a new customer places an order, refreshing dynamically increments the badge count
    fireEvent.click(screen.getByRole('button', { name: /Refresh Data/i }));
    await waitFor(() => {
      expect(bootstrapSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('admin-tab-badge-orders')).toHaveTextContent('2');
    });
    expect(screen.getByTestId('admin-overview-badge-orders')).toHaveTextContent('2');

    // Inside Orders & Customers tab, All Orders and By Specific Person show unread counts (2 -> 1 -> 0 as cards are opened)
    fireEvent.click(screen.getByRole('button', { name: /Orders & Customers/i }));
    expect(await screen.findByTestId('admin-orders-all-badge')).toHaveTextContent('2');
    expect(screen.getByTestId('admin-orders-customers-badge')).toHaveTextContent('2');

    // Open first customer's order card -> decreases count dynamically from 2 to 1
    fireEvent.click(screen.getByTestId('admin-order-card-GD-2026-4002'));
    await waitFor(() => {
      expect(screen.getByTestId('admin-tab-badge-orders')).toHaveTextContent('1');
    });
    expect(screen.getByTestId('admin-orders-all-badge')).toHaveTextContent('1');
    expect(screen.getByTestId('admin-orders-customers-badge')).toHaveTextContent('1');
    expect(screen.queryByTestId('admin-order-unread-GD-2026-4002')).not.toBeInTheDocument();
    expect(markViewedSpy).toHaveBeenCalledWith(['GD-2026-4002']);

    // Switch to By Specific Person and open remaining customer's card -> decreases from 1 to 0 (badge clears)
    fireEvent.click(screen.getByRole('button', { name: /By Specific Person/i }));
    expect(screen.getByTestId('admin-customer-badge-first@example.com')).toHaveTextContent('1');
    expect(screen.queryByTestId('admin-customer-badge-second@example.com')).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /View Customer Orders/i })[1]);
    await waitFor(() => {
      expect(screen.queryByTestId('admin-tab-badge-orders')).not.toBeInTheDocument();
    });
    expect(screen.queryByTestId('admin-orders-all-badge')).not.toBeInTheDocument();
    expect(screen.queryByTestId('admin-orders-customers-badge')).not.toBeInTheDocument();
    expect(markViewedSpy).toHaveBeenCalledWith(['GD-2026-4001']);
  });

  it('activates & sends Free Digital Game keys to customers from AdminOrdersTab', async () => {
    const initialOrder = {
      orderNumber: 'GD-2026-7710',
      createdAt: '2026-04-02T10:00:00.000Z',
      status: 'Confirmed (Payment Done)',
      deliveryZone: 'inside-valley',
      email: 'gamer@example.com',
      phone: '9841223344',
      adminViewed: true,
      address: {
        recipientName: 'Nabin Thapa',
        street: 'Thamel',
        city: 'Kathmandu',
        district: 'Kathmandu',
      },
      paymentMethod: 'Cash on Delivery',
      payment: { status: 'paid' },
      items: [{ key: 'k1', name: 'AK820', variantLabel: 'Black', quantity: 1, price: 6500 }],
      freeGames: [
        {
          id: 'game-hollow-knight',
          title: 'Hollow Knight',
          platform: 'Steam PC Key',
          regularPrice: 550,
        },
      ],
      gameKeys: [
        {
          gameId: 'game-hollow-knight',
          title: 'Hollow Knight',
          platform: 'Steam PC Key',
          keyCode: 'GD-HOLL-778899',
          status: 'pending',
          playCount: 0,
        },
      ],
      pricing: { subtotal: 6500, discount: 0, deliveryFee: 100, total: 6600 },
    };

    const sendKeysSpy = vi.spyOn(adminService, 'sendAdminOrderGameKeys').mockResolvedValue({
      ok: true,
      keysSent: [{ ...initialOrder.gameKeys[0], status: 'sent' }],
      emailResult: { status: 'sent', recipient: 'gamer@example.com' },
    });
    const refreshMock = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <MemoryRouter>
        <AdminOrdersTab
          orders={[initialOrder]}
          customers={[
            {
              key: 'gamer@example.com',
              recipientName: 'Nabin Thapa',
              email: 'gamer@example.com',
              phone: '9841223344',
              orderCount: 1,
              totalSpent: 6600,
              latestOrderNumber: 'GD-2026-7710',
            },
          ]}
          onRefresh={refreshMock}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('GD-HOLL-778899')).toBeInTheDocument();
    expect(screen.getByText('Waiting Owner Send')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Send All Game Keys to Customer/i }));

    await waitFor(() => {
      expect(sendKeysSpy).toHaveBeenCalledWith('GD-2026-7710', { gameId: '' });
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });

    const updatedOrder = {
      ...initialOrder,
      gameKeys: [{ ...initialOrder.gameKeys[0], status: 'sent' }],
    };

    rerender(
      <MemoryRouter>
        <AdminOrdersTab
          orders={[updatedOrder]}
          customers={[
            {
              key: 'gamer@example.com',
              recipientName: 'Nabin Thapa',
              email: 'gamer@example.com',
              phone: '9841223344',
              orderCount: 1,
              totalSpent: 6600,
              latestOrderNumber: 'GD-2026-7710',
            },
          ]}
          onRefresh={refreshMock}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Sent to Customer')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend Game Keys to Customer/i })).toBeInTheDocument();
  });
});
