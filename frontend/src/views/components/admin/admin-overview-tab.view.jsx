/**
 * @file src/views/components/admin/admin-overview-tab.view.jsx
 * @description User-friendly Admin Dashboard first view featuring KPI shortcuts and clear interactive Bar Diagrams for Brand Stock Health, Order Lifecycle & Game Prizes, and Free Games Tiers.
 * @layer View
 * @usedBy AdminPage.
 */

import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Gamepad2,
  Mail,
  Package,
  Send,
  ShoppingBag,
  Tag,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useToastController } from '../../../controllers/toast.controller.js';
import { isProductInStock } from '../../../models/product.model.js';
import { sendAdminTestEmail } from '../../../services/admin.service.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { AdminNotificationBadge } from './admin-notification-badge.view.jsx';

/**
 * Renders the beginner-friendly Overview Dashboard & Bar Diagrams on `/admin`.
 * @param {{
 *   stats: object|null,
 *   products: Array<object>,
 *   brands: Array<object>,
 *   orders: Array<object>,
 *   freeGames: Array<object>,
 *   onSelectTab: (tabId: string) => void
 * }} props - Props.
 * @returns {JSX.Element} Admin Overview dashboard.
 */
export function AdminOverviewTab({
  stats,
  products = [],
  brands = [],
  orders = [],
  freeGames = [],
  emailConfig = null,
  unreadOrdersCount = 0,
  orderBadgePulse = false,
  onEmailConfigUpdate,
  onSelectTab,
}) {
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState(null);
  const showToast = useToastController((s) => s.showToast);

  const handleSendTestEmail = async (event) => {
    event.preventDefault();
    setSendingTest(true);
    setTestFeedback(null);
    try {
      const res = await sendAdminTestEmail(testEmailTo.trim());
      if (res?.emailConfig && typeof onEmailConfigUpdate === 'function') {
        onEmailConfigUpdate(res.emailConfig);
      }
      const target = res?.result?.recipient || testEmailTo.trim() || 'owner email';
      setTestFeedback({
        ok: true,
        message: `Test order email delivered to ${target}!`,
      });
      showToast({ message: `Test order email sent to ${target}`, type: 'success' });
    } catch (err) {
      const message = err?.message || 'Could not send test order email.';
      setTestFeedback({ ok: false, message });
      showToast({ message, type: 'error' });
    } finally {
      setSendingTest(false);
    }
  };
  // Bar Diagram 1: Top Brands by product count + In-Stock vs Out-of-Stock split
  const brandChartRows = useMemo(() => {
    const map = new Map();
    for (const b of brands) {
      map.set(b.slug || b.name.toLowerCase(), {
        name: b.name,
        slug: b.slug,
        inStock: 0,
        outOfStock: 0,
        total: 0,
      });
    }
    for (const p of products) {
      const key = p.brandSlug || String(p.brand || 'other').toLowerCase();
      const row = map.get(key) || {
        name: p.brand || 'Other',
        slug: key,
        inStock: 0,
        outOfStock: 0,
        total: 0,
      };
      const stocked = isProductInStock(p) && p.inStock !== false;
      if (stocked) row.inStock += 1;
      else row.outOfStock += 1;
      row.total += 1;
      map.set(key, row);
    }

    const sorted = [...map.values()].sort((a, b) => b.total - a.total).slice(0, 8);
    const maxVal = Math.max(1, ...sorted.map((r) => r.total));
    return { rows: sorted, maxVal };
  }, [brands, products]);

  // Bar Diagram 2: Orders Lifecycle + Game Prizes & Free Games Claimed
  const orderBars = useMemo(() => {
    const counts = {
      Confirmed: 0,
      Pending: 0,
      Processing: 0,
      Dispatched: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    let totalFreeGamesClaimed = 0;

    for (const o of orders) {
      const st = String(o.status || '').toLowerCase();
      if (st.includes('delivered')) counts.Delivered += 1;
      else if (st.includes('cancelled')) counts.Cancelled += 1;
      else if (st.includes('dispatched')) counts.Dispatched += 1;
      else if (st.includes('processing')) counts.Processing += 1;
      else if (st.includes('pending')) counts.Pending += 1;
      else counts.Confirmed += 1;

      totalFreeGamesClaimed += Array.isArray(o.freeGames) ? o.freeGames.length : 0;
    }

    const list = [
      { label: 'Confirmed', value: counts.Confirmed, colorClass: 'bg-primary' },
      { label: 'Pending Advance', value: counts.Pending, colorClass: 'bg-warning' },
      { label: 'Processing', value: counts.Processing, colorClass: 'bg-signal' },
      { label: 'Dispatched', value: counts.Dispatched, colorClass: 'bg-sky-400' },
      { label: 'Delivered', value: counts.Delivered, colorClass: 'bg-success' },
      { label: 'Cancelled', value: counts.Cancelled, colorClass: 'bg-danger' },
      { label: 'Free Games Claimed', value: totalFreeGamesClaimed, colorClass: 'bg-emerald-400' },
    ];
    const maxVal = Math.max(1, ...list.map((item) => item.value));
    return { list, maxVal, totalFreeGamesClaimed };
  }, [orders]);

  // Bar Diagram 3: Free Games Tiers Breakdown
  const freeGameBars = useMemo(() => {
    const t1 = freeGames.filter((g) => Number(g.tier) === 1).length;
    const t2 = freeGames.filter((g) => Number(g.tier) === 2).length;
    const t3 = freeGames.filter((g) => Number(g.tier) === 3).length;
    const maxVal = Math.max(1, t1, t2, t3);
    return {
      maxVal,
      list: [
        { label: 'Tier 1 (NPR 2,500+ · Up to Rs. 600)', count: t1, colorClass: 'bg-emerald-500' },
        { label: 'Tier 2 (NPR 5,000+ · Up to Rs. 2,000)', count: t2, colorClass: 'bg-sky-500' },
        { label: 'Tier 3 (NPR 10,000+ · Up to Rs. 3,500)', count: t3, colorClass: 'bg-violet-500' },
      ],
    };
  }, [freeGames]);

  const quickActions = [
    {
      id: 'orders',
      title: 'Inspect Orders & Free Games',
      desc:
        unreadOrdersCount > 0
          ? `${unreadOrdersCount} unread · ${orders.length} total orders`
          : `${orders.length} orders · ${orderBars.totalFreeGamesClaimed} free games`,
      badgeCount: unreadOrdersCount,
      pulse: orderBadgePulse,
      Icon: ShoppingBag,
      tone: 'border-primary/40 hover:border-primary',
    },
    {
      id: 'products',
      title: 'Add Product (3-Step Upload)',
      desc: `${products.length} items across folders`,
      badgeCount: 0,
      pulse: false,
      Icon: Package,
      tone: 'border-signal/40 hover:border-signal',
    },
    {
      id: 'brands',
      title: 'Manage Brand Folders',
      desc: `${brands.length} stored hardware brands`,
      badgeCount: 0,
      pulse: false,
      Icon: Tag,
      tone: 'border-accent/40 hover:border-accent',
    },
    {
      id: 'games',
      title: 'Free Digital Games Vault',
      desc: `${freeGames.length} games across 3 tiers`,
      badgeCount: 0,
      pulse: false,
      Icon: Gamepad2,
      tone: 'border-success/40 hover:border-success',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Friendly Action Cards */}
      <div
        data-admin-tour="admin-quick-actions"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {quickActions.map(({ id, title, desc, badgeCount, pulse, Icon: ActionIcon, tone }) => (
          <button
            key={id}
            type="button"
            data-scroll-card
            data-spotlight
            onClick={() => onSelectTab(id)}
            className={`dt-card dt-card-interactive dt-spotlight-surface flex items-center justify-between gap-3 p-4 text-left ${tone}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-surface-2 text-primary-text">
                <Icon icon={ActionIcon} size="default" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-heading text-sm font-bold text-text">{title}</p>
                <p className="truncate text-xs text-text-muted">{desc}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {badgeCount > 0 && (
                <AdminNotificationBadge
                  count={badgeCount}
                  pulse={pulse}
                  testId={`admin-overview-badge-${id}`}
                  ariaLabel={`${title}: ${badgeCount} unread`}
                />
              )}
              <Icon icon={ArrowRight} size="dense" className="shrink-0 text-text-muted" />
            </div>
          </button>
        ))}
      </div>

      {/* Interactive Bar Diagrams Row */}
      <div data-admin-tour="admin-charts" className="grid gap-5 lg:grid-cols-2">
        {/* Bar Diagram 1: Inventory by Brand (In-Stock vs Out-of-Stock) */}
        <section
          aria-label="Brand Inventory Bar Diagram"
          data-scroll-card
          data-spotlight
          data-scroll-bars-group
          className="dt-card dt-spotlight-surface space-y-4 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="inline-flex items-center gap-2 font-heading text-base font-bold text-text">
                <Icon icon={BarChart3} size="dense" className="text-primary-text" />
                Products &amp; Stock by Brand (Bar Diagram)
              </h2>
              <p className="text-xs text-text-muted">
                Top brands compared by In-Stock vs Out-of-Stock items
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1 text-success-text">
                <span className="h-2.5 w-2.5 rounded-sm bg-success" aria-hidden="true" />
                In Stock
              </span>
              <span className="inline-flex items-center gap-1 text-danger-text">
                <span className="h-2.5 w-2.5 rounded-sm bg-danger" aria-hidden="true" />
                Out of Stock
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {brandChartRows.rows.map((row) => {
              const inPct = Math.round((row.inStock / brandChartRows.maxVal) * 100);
              const outPct = Math.round((row.outOfStock / brandChartRows.maxVal) * 100);
              return (
                <div key={row.slug} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text">{row.name}</span>
                    <span className="font-mono text-text-muted">
                      {row.inStock} in / {row.outOfStock} out ({row.total})
                    </span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-pill bg-surface-2">
                    {row.inStock > 0 && (
                      <div
                        data-scroll-bar
                        className="h-full bg-success transition-all duration-300"
                        style={{ width: `${Math.max(4, inPct)}%` }}
                      />
                    )}
                    {row.outOfStock > 0 && (
                      <div
                        data-scroll-bar
                        className="h-full bg-danger transition-all duration-300"
                        style={{ width: `${Math.max(4, outPct)}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bar Diagram 2: Orders & Game Prizes Breakdown */}
        <section
          aria-label="Orders and Game Rewards Bar Diagram"
          data-scroll-card
          data-spotlight
          data-scroll-bars-group
          className="dt-card dt-spotlight-surface space-y-4 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="inline-flex items-center gap-2 font-heading text-base font-bold text-text">
                <Icon icon={Trophy} size="dense" className="text-accent-text" />
                Orders &amp; Game Rewards (Bar Diagram)
              </h2>
              <p className="text-xs text-text-muted">
                Live breakdown of order stages and Free Digital Games claimed
              </p>
            </div>
            {stats && (
              <Badge tone="signal">Total Revenue: {formatPrice(stats.totalRevenue || 0)}</Badge>
            )}
          </div>

          <div className="space-y-2.5">
            {orderBars.list.map((bar) => {
              const pct =
                bar.value > 0 ? Math.max(6, Math.round((bar.value / orderBars.maxVal) * 100)) : 0;
              return (
                <div key={bar.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text">{bar.label}</span>
                    <span className="font-mono font-bold text-text">{bar.value}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-pill bg-surface-2">
                    <div
                      data-scroll-bar
                      className={`h-full rounded-pill transition-all duration-300 ${bar.colorClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mini Tier Distribution Bar */}
          <div className="border-t border-border pt-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-text-muted">
              Free Games Vault Distribution ({freeGames.length} Total)
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {freeGameBars.list.map((tier) => (
                <div
                  key={tier.label}
                  className="rounded-control border border-border bg-surface-2/50 p-2.5"
                >
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="font-semibold text-text">{tier.count} games</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-pill bg-surface">
                    <div
                      data-scroll-bar
                      className={`h-full ${tier.colorClass}`}
                      style={{
                        width: `${Math.max(8, Math.round((tier.count / freeGameBars.maxVal) * 100))}%`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] text-text-muted">{tier.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Owner Order Email Alerts Status & Sample Preview Panel */}
      {emailConfig && (
        <section
          aria-label="Owner Order Email Notification Settings"
          data-scroll-card
          data-spotlight
          className="dt-card dt-spotlight-surface space-y-4 border-primary/35 p-5"
        >
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="inline-flex items-center gap-2 font-heading text-base font-bold text-text">
                  <Icon icon={Mail} size="dense" className="text-primary-text" />
                  Owner Order Email Alerts
                </h2>
                <Badge tone={emailConfig.configured ? 'success' : 'warning'}>
                  {emailConfig.configured ? 'Alerts Active & Ready' : 'Email Setup Needed'}
                </Badge>
              </div>
              <p className="text-xs text-text-muted">
                Every time a customer completes checkout, you automatically receive a clean order
                receipt with the GAME DEALS controller logo, customer phone/address, paid items,
                and Free Digital Game claim status (YES/NO).
              </p>
            </div>

            {emailConfig.ownerEmails?.length > 0 && (
              <div className="rounded-control border border-border bg-surface-2 px-3 py-1.5 text-xs text-text">
                Alerts Sent To:{' '}
                <span className="font-semibold text-signal-text">
                  {emailConfig.ownerEmails.join(', ')}
                </span>
              </div>
            )}
          </div>

          <div className="relative z-10 grid gap-4 lg:grid-cols-12 lg:items-center">
            <div className="space-y-2 text-xs text-text-muted lg:col-span-6">
              <p className="rounded-control border border-border/70 bg-surface-2/60 px-3 py-2 text-[11px] leading-relaxed text-text-muted">
                <strong className="text-text">Why this box is here:</strong> Check which owner inbox
                receives website orders, confirm email delivery is active, or send yourself a
                1-click sample order email anytime.
              </p>
              <p>
                Email Service:{' '}
                <span className="font-semibold text-text">
                  {emailConfig.configured ? 'Connected (Automatic)' : 'Needs setup in backend/.env'}
                </span>{' '}
                · Controller Logo:{' '}
                <span className="font-semibold text-success-text">
                  {emailConfig.logoAvailable ? 'Attached Automatically' : 'Text Header'}
                </span>
              </p>
              {!emailConfig.configured && emailConfig.missingFields?.length > 0 && (
                <p className="rounded-control border border-warning/40 bg-warning/10 px-3 py-2 text-warning-text">
                  Missing email settings:{' '}
                  <code className="font-mono">{emailConfig.missingFields.join(', ')}</code> inside{' '}
                  <code className="font-mono">backend/.env</code>.
                </p>
              )}
              {testFeedback && (
                <p
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    testFeedback.ok ? 'text-success-text' : 'text-danger-text'
                  }`}
                >
                  {testFeedback.ok && <Icon icon={CheckCircle2} size={14} />}
                  {testFeedback.message}
                </p>
              )}
            </div>

            <form
              onSubmit={handleSendTestEmail}
              className="flex flex-wrap items-center gap-2 lg:col-span-6 lg:justify-end"
            >
              <input
                type="email"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                placeholder={
                  emailConfig.ownerEmails?.[0] || 'Send sample preview to another email (optional)'
                }
                aria-label="Sample order email recipient"
                className="min-h-[40px] min-w-[220px] flex-1 rounded-control border border-border bg-surface-2 px-3 text-xs text-text placeholder:text-text-muted focus:border-primary focus:outline-none sm:max-w-xs"
              />
              <Button type="submit" size="sm" isLoading={sendingTest}>
                <Icon icon={Send} size={14} />
                Send Sample Order Email
              </Button>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
