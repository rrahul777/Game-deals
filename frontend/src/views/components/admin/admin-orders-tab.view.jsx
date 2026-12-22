/**
 * @file src/views/components/admin/admin-orders-tab.view.jsx
 * @description Admin Orders & Customers inspector allowing filtering by specific person, inspecting full customer & item details, and updating order/payment statuses.
 * @layer View
 * @usedBy AdminPage.
 */

import {
  CheckCircle2,
  Copy,
  CreditCard,
  Gamepad2,
  Gift,
  KeyRound,
  Mail,
  MapPin,
  Package,
  Phone,
  Search,
  Send,
  User,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useToastController } from '../../../controllers/toast.controller.js';
import {
  resendAdminOrderEmail,
  sendAdminOrderGameKeys,
  updateAdminOrderStatus,
} from '../../../services/admin.service.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { KebabMenu } from '../common/kebab-menu.view.jsx';
import { AdminNotificationBadge } from './admin-notification-badge.view.jsx';

const ORDER_STATUS_OPTIONS = [
  'Confirmed (Payment Done)',
  'Confirmed (Preparing Dispatch)',
  'Pending 10% Advance Verification',
  'Processing',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUS_OPTIONS = [
  { value: 'paid', label: 'Payment Done (Paid)' },
  { value: 'cod_due', label: 'Cash on Delivery (Pay Later)' },
  { value: 'advance_pending', label: '10% Advance Needed' },
  { value: 'setup_pending', label: 'Confirm With Customer' },
  { value: 'failed', label: 'Payment Failed' },
  { value: 'refunded', label: 'Refunded' },
];

const PAYMENT_STATUS_BADGES = {
  paid: { label: 'Payment Done', tone: 'success' },
  cod_due: { label: 'Cash on Delivery', tone: 'primary' },
  advance_pending: { label: '10% Advance Needed', tone: 'warning' },
  setup_pending: { label: 'Needs Confirmation', tone: 'warning' },
  failed: { label: 'Payment Failed', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'neutral' },
};

function getOrderCustomerKey(order) {
  return String(order?.email || order?.phone || order?.orderNumber || '')
    .trim()
    .toLowerCase();
}

/**
 * Renders the Orders & Specific Customer Order Inspection panel for Admin.
 * @param {{
 *   orders: Array<object>,
 *   customers: Array<object>,
 *   onRefresh: () => Promise<void>,
 *   onMarkOrdersViewed?: (orderNumbers: string[]) => Promise<void> | void
 * }} props - Props.
 * @returns {JSX.Element} Orders & Customers admin tab.
 */
export function AdminOrdersTab({
  orders = [],
  customers = [],
  onRefresh,
  onMarkOrdersViewed,
}) {
  const [viewMode, setViewMode] = useState('orders');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCustomerEmail, setSelectedCustomerEmail] = useState('');
  const [selectedOrderNumber, setSelectedOrderNumber] = useState(orders[0]?.orderNumber || '');
  const [localViewedOrderNumbers, setLocalViewedOrderNumbers] = useState([]);
  const [savingOrder, setSavingOrder] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [sendingKeyTarget, setSendingKeyTarget] = useState('');
  const showToast = useToastController((s) => s.showToast);

  const localViewedSet = useMemo(() => new Set(localViewedOrderNumbers), [localViewedOrderNumbers]);

  const isOrderViewed = useCallback(
    (order) => Boolean(order?.adminViewed) || localViewedSet.has(order?.orderNumber),
    [localViewedSet]
  );

  const markOrdersAsViewed = useCallback(
    (orderNumbers = []) => {
      const uniqueNumbers = [
        ...new Set(
          (Array.isArray(orderNumbers) ? orderNumbers : [orderNumbers])
            .map((num) => String(num || '').trim())
            .filter(Boolean)
        ),
      ];
      if (uniqueNumbers.length === 0) return;

      setLocalViewedOrderNumbers((prev) => {
        const merged = new Set(prev);
        let changed = false;
        for (const num of uniqueNumbers) {
          if (!merged.has(num)) {
            merged.add(num);
            changed = true;
          }
        }
        return changed ? [...merged] : prev;
      });

      if (typeof onMarkOrdersViewed === 'function') {
        onMarkOrdersViewed(uniqueNumbers);
      }
    },
    [onMarkOrdersViewed]
  );

  const { unreadOrdersCount, customerUnreadOrdersMap, unreadCustomersCount } = useMemo(() => {
    const unreadMap = new Map();
    let unreadTotal = 0;

    for (const order of orders) {
      if (!isOrderViewed(order)) {
        unreadTotal += 1;
        const customerKey = getOrderCustomerKey(order);
        const list = unreadMap.get(customerKey) || [];
        list.push(order.orderNumber);
        unreadMap.set(customerKey, list);
      }
    }

    const unreadCustomers = customers.filter((customer) => {
      const key = String(customer?.key || customer?.email || customer?.phone || '')
        .trim()
        .toLowerCase();
      return (unreadMap.get(key) || []).length > 0;
    }).length;

    return {
      unreadOrdersCount: unreadTotal,
      customerUnreadOrdersMap: unreadMap,
      unreadCustomersCount: unreadCustomers,
    };
  }, [orders, customers, isOrderViewed]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (selectedCustomerEmail && order.email?.toLowerCase() !== selectedCustomerEmail) {
        return false;
      }
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber?.toLowerCase().includes(q) ||
        order.email?.toLowerCase().includes(q) ||
        order.phone?.toLowerCase().includes(q) ||
        order.address?.recipientName?.toLowerCase().includes(q) ||
        order.address?.district?.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter, selectedCustomerEmail]);

  const activeOrder =
    filteredOrders.find((o) => o.orderNumber === selectedOrderNumber) || filteredOrders[0] || null;

  const handleSelectOrderCard = (order) => {
    if (!order?.orderNumber) return;
    setSelectedOrderNumber(order.orderNumber);
    if (!isOrderViewed(order)) {
      markOrdersAsViewed([order.orderNumber]);
    }
  };

  const handleInspectCustomerOrders = (customer) => {
    const customerKey = String(customer?.key || customer?.email || customer?.phone || '')
      .trim()
      .toLowerCase();
    const unreadOrderNums = customerUnreadOrdersMap.get(customerKey) || [];
    const fallbackNums =
      unreadOrderNums.length > 0
        ? unreadOrderNums
        : orders
            .filter((o) => !isOrderViewed(o) && getOrderCustomerKey(o) === customerKey)
            .map((o) => o.orderNumber);

    if (fallbackNums.length > 0) {
      markOrdersAsViewed(fallbackNums);
    }

    setSelectedCustomerEmail(customer.email?.toLowerCase() || '');
    setSelectedOrderNumber(customer.latestOrderNumber || '');
    setViewMode('orders');
  };

  const handleStatusUpdate = async (orderNumber, nextStatus, nextPaymentStatus) => {
    setSavingOrder(true);
    try {
      await updateAdminOrderStatus(orderNumber, {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
      });
      markOrdersAsViewed([orderNumber]);
      showToast({ message: `Updated order ${orderNumber}`, type: 'success' });
      await onRefresh();
    } catch (err) {
      showToast({ message: err.message || 'Could not update order.', type: 'error' });
    } finally {
      setSavingOrder(false);
    }
  };

  const handleResendOrderEmail = async (orderNumber) => {
    setResendingEmail(true);
    try {
      const res = await resendAdminOrderEmail(orderNumber);
      markOrdersAsViewed([orderNumber]);
      showToast({
        message: `Order ${orderNumber} emailed to ${res?.emailResult?.recipient || 'owner'}!`,
        type: 'success',
      });
      await onRefresh();
    } catch (err) {
      showToast({ message: err?.message || 'Could not send order email.', type: 'error' });
    } finally {
      setResendingEmail(false);
    }
  };

  const handleCopyGameKey = async (keyCode) => {
    const code = String(keyCode || '').trim();
    if (!code) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
      showToast({ message: `Copied key ${code}`, type: 'success' });
    } catch {
      showToast({ message: `Key: ${code}`, type: 'info' });
    }
  };

  const handleCopyText = useCallback(
    async (value, label) => {
      const clean = String(value || '').trim();
      if (!clean) return;
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(clean);
        }
        showToast({ message: `Copied ${label}: ${clean}`, type: 'success' });
      } catch {
        showToast({ message: `${label}: ${clean}`, type: 'info' });
      }
    },
    [showToast]
  );

  const handleSendGameKeys = async (orderNumber, gameId = '') => {
    const targetKey = `${orderNumber}:${gameId || 'ALL'}`;
    setSendingKeyTarget(targetKey);
    try {
      const res = await sendAdminOrderGameKeys(orderNumber, { gameId });
      markOrdersAsViewed([orderNumber]);
      const sentCount = Array.isArray(res?.keysSent) ? res.keysSent.length : 1;
      const emailSent = res?.emailResult?.status === 'sent';
      showToast({
        message: emailSent
          ? `Sent ${sentCount} game key${sentCount > 1 ? 's' : ''} to ${res?.emailResult?.recipient || 'customer'}!`
          : `Activated ${sentCount} game key${sentCount > 1 ? 's' : ''} for /play! Copy & share via WhatsApp/email if SMTP is off.`,
        type: 'success',
      });
      await onRefresh();
    } catch (err) {
      showToast({ message: err?.message || 'Could not send free game key(s).', type: 'error' });
    } finally {
      setSendingKeyTarget('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Switcher & Search */}
      <div
        data-admin-tour="admin-orders-toolbar"
        className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={viewMode === 'orders' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setViewMode('orders')}
          >
            <Icon icon={Package} size="dense" />
            <span>All Orders</span>
            <AdminNotificationBadge
              count={unreadOrdersCount}
              testId="admin-orders-all-badge"
              ariaLabel={`All Orders: ${unreadOrdersCount} unread`}
            />
          </Button>
          <Button
            variant={viewMode === 'customers' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setViewMode('customers')}
          >
            <Icon icon={Users} size="dense" />
            <span>By Specific Person</span>
            <AdminNotificationBadge
              count={unreadCustomersCount}
              testId="admin-orders-customers-badge"
              ariaLabel={`By Specific Person: ${unreadCustomersCount} unread customers`}
            />
          </Button>

          {selectedCustomerEmail && (
            <button
              type="button"
              onClick={() => setSelectedCustomerEmail('')}
              className="inline-flex items-center gap-1.5 rounded-pill border border-signal/50 bg-signal/15 px-3 py-1.5 text-xs font-semibold text-signal-text hover:bg-signal/25"
            >
              <span>Customer: {selectedCustomerEmail}</span>
              <Icon icon={X} size="dense" />
            </button>
          )}
        </div>

        {viewMode === 'orders' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Icon
                icon={Search}
                size="dense"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer, phone, email, order #..."
                aria-label="Search orders and customers"
                className="min-h-[40px] w-full rounded-control border border-border bg-surface-2 pl-9 pr-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by order status"
              className="min-h-[40px] rounded-control border border-border bg-surface-2 px-3 text-xs font-medium text-text"
            >
              <option value="all">All Statuses</option>
              {ORDER_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Customers Directory View */}
      {viewMode === 'customers' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {customers.map((customer) => {
            const customerKey = String(customer?.key || customer?.email || customer?.phone || '')
              .trim()
              .toLowerCase();
            const unreadCount = (customerUnreadOrdersMap.get(customerKey) || []).length;
            return (
              <article
                key={customer.key}
                data-scroll-card
                data-spotlight
                onClick={(event) => {
                  if (event.target instanceof Element && event.target.closest('button, a')) return;
                  handleInspectCustomerOrders(customer);
                }}
                className={`dt-card dt-card-interactive dt-spotlight-surface flex cursor-pointer flex-col justify-between gap-4 p-4 ${
                  unreadCount > 0 ? 'border-[#E41E3F]/50 bg-[#E41E3F]/[0.04]' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary-text">
                        <Icon icon={User} size="dense" />
                      </span>
                      <div className="min-w-0">
                        <h4 className="truncate font-heading text-base font-bold text-text">
                          {customer.recipientName}
                        </h4>
                        <p className="truncate text-xs text-text-muted">{customer.email}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <AdminNotificationBadge
                        count={unreadCount}
                        testId={`admin-customer-badge-${customer.key}`}
                        ariaLabel={`${customer.recipientName}: ${unreadCount} unread orders`}
                      />
                      <Badge tone="signal">{customer.orderCount} orders</Badge>
                      <KebabMenu
                        ariaLabel={`Actions for ${customer.recipientName}`}
                        actions={[
                          {
                            id: 'inspect',
                            label: 'View Orders',
                            icon: Package,
                            onSelect: () => handleInspectCustomerOrders(customer),
                          },
                          {
                            id: 'copy-email',
                            label: 'Copy Email',
                            icon: Mail,
                            disabled: !customer.email,
                            onSelect: () => handleCopyText(customer.email, 'email'),
                          },
                          {
                            id: 'copy-phone',
                            label: 'Copy Phone',
                            icon: Phone,
                            disabled: !customer.phone,
                            onSelect: () => handleCopyText(`+977 ${customer.phone}`, 'phone'),
                          },
                          ...(unreadCount > 0
                            ? [
                                {
                                  id: 'mark-viewed',
                                  label: 'Mark Viewed',
                                  icon: CheckCircle2,
                                  onSelect: () =>
                                    markOrdersAsViewed(customerUnreadOrdersMap.get(customerKey) || []),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-text-muted">
                    <p className="flex items-center gap-1.5">
                      <Icon icon={Phone} size={14} className="text-signal-text" />
                      +977 {customer.phone}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Icon icon={MapPin} size={14} className="text-primary-text" />
                      {customer.street}, {customer.city}, {customer.district}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                  <div className="space-y-0.5">
                    <span className="block font-mono text-xs font-bold text-text">
                      Spent: {formatPrice(customer.totalSpent)}
                    </span>
                    {customer.freeGamesCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-success-text">
                        <Icon icon={Gamepad2} size={12} />
                        {customer.freeGamesCount} Free Game{customer.freeGamesCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <Button size="sm" onClick={() => handleInspectCustomerOrders(customer)}>
                    View Customer Orders
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Split Orders List + Specific Order & Customer Details */
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {filteredOrders.length === 0 ? (
              <div className="dt-card p-8 text-center text-sm text-text-muted">
                No matching orders found.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const isSelected = activeOrder?.orderNumber === order.orderNumber;
                const isUnread = !isOrderViewed(order);
                const freeGamesCount = Array.isArray(order.freeGames) ? order.freeGames.length : 0;
                const paymentMeta =
                  PAYMENT_STATUS_BADGES[order.payment?.status] || PAYMENT_STATUS_BADGES.cod_due;
                const firstKeyCode = Array.isArray(order.gameKeys)
                  ? order.gameKeys.find((k) => k?.keyCode)?.keyCode || ''
                  : '';
                return (
                  <div
                    key={order.orderNumber}
                    role="button"
                    tabIndex={0}
                    data-scroll-card
                    data-spotlight
                    data-testid={`admin-order-card-${order.orderNumber}`}
                    onClick={() => handleSelectOrderCard(order)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        handleSelectOrderCard(order);
                      }
                    }}
                    className={`dt-card dt-spotlight-surface w-full cursor-pointer space-y-2 p-4 text-left transition-all duration-200 ${
                      isSelected
                        ? 'border-primary bg-primary/10 shadow-sm'
                        : isUnread
                          ? 'border-[#E41E3F]/50 bg-[#E41E3F]/[0.04] hover:border-[#E41E3F] hover:-translate-y-0.5'
                          : 'hover:border-primary/40 hover:-translate-y-0.5'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-sm font-bold text-signal-text">
                        {order.orderNumber}
                        {isUnread && (
                          <span
                            data-testid={`admin-order-unread-${order.orderNumber}`}
                            className="inline-flex items-center gap-1 rounded-full bg-[#E41E3F] px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wider text-white shadow-sm"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
                            New
                          </span>
                        )}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={paymentMeta.tone}>{paymentMeta.label}</Badge>
                        <Badge
                          tone={
                            order.status?.includes('Delivered') ||
                            order.status?.includes('Payment Done')
                              ? 'success'
                              : order.status?.includes('Cancelled')
                                ? 'danger'
                                : 'primary'
                          }
                        >
                          {order.status}
                        </Badge>
                        <KebabMenu
                          ariaLabel={`Order actions for ${order.orderNumber}`}
                          actions={[
                            ...(firstKeyCode
                              ? [
                                  {
                                    id: 'copy-key',
                                    label: 'Copy Key',
                                    icon: Copy,
                                    onSelect: () => handleCopyGameKey(firstKeyCode),
                                  },
                                ]
                              : []),
                            ...(freeGamesCount > 0
                              ? [
                                  {
                                    id: 'send-keys',
                                    label: 'Send Game Keys',
                                    icon: KeyRound,
                                    onSelect: () => handleSendGameKeys(order.orderNumber),
                                  },
                                ]
                              : []),
                            {
                              id: 'resend-email',
                              label: 'Resend Email',
                              icon: Send,
                              onSelect: () => handleResendOrderEmail(order.orderNumber),
                            },
                            ...(!isOrderViewed(order)
                              ? [
                                  {
                                    id: 'mark-viewed',
                                    label: 'Mark Viewed',
                                    icon: CheckCircle2,
                                    onSelect: () => markOrdersAsViewed([order.orderNumber]),
                                  },
                                ]
                              : []),
                            {
                              id: 'copy-order',
                              label: 'Copy Order #',
                              icon: Copy,
                              onSelect: () => handleCopyText(order.orderNumber, 'order number'),
                            },
                          ]}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-text">
                        {order.address?.recipientName || 'Customer'}
                      </span>
                      <span className="font-mono font-bold text-text">
                        {formatPrice(order.pricing?.total || 0)}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-text-muted">
                      {order.email} · +977 {order.phone} · {order.address?.district}
                    </p>
                    {freeGamesCount > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <Badge tone="success">
                          <Icon icon={Gamepad2} size="dense" />
                          {freeGamesCount} Free Game{freeGamesCount > 1 ? 's' : ''}
                        </Badge>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7">
            {activeOrder ? (
              <div
                data-spotlight
                className="dt-card dt-spotlight-surface space-y-5 p-5"
              >
                <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="font-mono text-lg font-bold text-signal-text">
                      {activeOrder.orderNumber}
                    </p>
                    <p className="text-xs text-text-muted">
                      Placed {new Date(activeOrder.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isOrderViewed(activeOrder) && (
                      <button
                        type="button"
                        onClick={() => markOrdersAsViewed([activeOrder.orderNumber])}
                        className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[#E41E3F]/50 bg-[#E41E3F]/15 px-3 py-1 text-xs font-bold text-[#FF4D6D] transition-colors hover:bg-[#E41E3F] hover:text-white"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                        Mark Viewed
                      </button>
                    )}
                    <Badge
                      tone={
                        activeOrder.emailNotification?.status === 'sent'
                          ? 'success'
                          : activeOrder.emailNotification?.status === 'failed'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      <Icon icon={Mail} size={12} />
                      {activeOrder.emailNotification?.status === 'sent'
                        ? 'Order Email Sent'
                        : activeOrder.emailNotification?.status === 'failed'
                          ? 'Email Failed'
                          : 'Email Pending'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={resendingEmail}
                      onClick={() => handleResendOrderEmail(activeOrder.orderNumber)}
                    >
                      <Icon icon={Send} size={14} />
                      Resend Order Email
                    </Button>
                    <select
                      aria-label="Update order status"
                      disabled={savingOrder}
                      value={activeOrder.status}
                      onChange={(e) =>
                        handleStatusUpdate(
                          activeOrder.orderNumber,
                          e.target.value,
                          activeOrder.payment?.status
                        )
                      }
                      className="min-h-[38px] rounded-control border border-border bg-surface-2 px-2.5 text-xs font-semibold text-text"
                    >
                      {ORDER_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Specific Customer Details */}
                <div className="grid gap-3 rounded-card border border-border bg-surface-2/40 p-4 text-xs sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="font-bold uppercase tracking-wider text-primary-text">
                      Customer Contact
                    </p>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-text">
                      <Icon icon={User} size="dense" className="text-primary-text" />
                      {activeOrder.address?.recipientName}
                    </p>
                    <p className="flex items-center gap-1.5 text-text-muted">
                      <Icon icon={Mail} size={14} />
                      <a
                        href={`mailto:${activeOrder.email}`}
                        className="underline decoration-border underline-offset-2 hover:text-text"
                      >
                        {activeOrder.email}
                      </a>
                    </p>
                    <p className="flex items-center gap-1.5 font-mono text-text-muted">
                      <Icon icon={Phone} size={14} />
                      <a
                        href={`tel:+977${String(activeOrder.phone || '').replace(/[^\d]/g, '')}`}
                        className="font-semibold text-text hover:underline"
                      >
                        +977 {activeOrder.phone}
                      </a>
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="font-bold uppercase tracking-wider text-signal-text">
                      Delivery Destination
                    </p>
                    <p className="flex items-start gap-1.5 text-text">
                      <Icon icon={MapPin} size={14} className="mt-0.5 shrink-0" />
                      <span>
                        {activeOrder.address?.street}, {activeOrder.address?.city},{' '}
                        {activeOrder.address?.district} (
                        {activeOrder.deliveryZone === 'outside-valley'
                          ? 'Outside Valley'
                          : 'Inside Valley'}
                        )
                      </span>
                    </p>
                    {activeOrder.address?.notes && (
                      <p className="rounded bg-surface px-2 py-1 text-[11px] text-text-muted">
                        Note: {activeOrder.address.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Free Digital Games Verdict Banner */}
                {(() => {
                  const freeGamesList = Array.isArray(activeOrder.freeGames)
                    ? activeOrder.freeGames
                    : [];
                  const orderGameKeys = Array.isArray(activeOrder.gameKeys)
                    ? activeOrder.gameKeys
                    : [];
                  const hasFreeGames = freeGamesList.length > 0;
                  const allKeysAlreadySent =
                    hasFreeGames &&
                    freeGamesList.every((fg) => {
                      const k = orderGameKeys.find(
                        (entry) => entry?.gameId === fg?.id || entry?.title === fg?.title
                      );
                      return k?.status === 'sent' || k?.status === 'redeemed';
                    });
                  return (
                    <div
                      className={`rounded-card border p-3.5 text-xs ${
                        hasFreeGames
                          ? 'border-success/50 bg-success/10'
                          : 'border-border bg-surface-2/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-text">
                          <Icon
                            icon={Gamepad2}
                            size="dense"
                            className={hasFreeGames ? 'text-success-text' : 'text-text-muted'}
                          />
                          {hasFreeGames
                            ? `YES — Customer Claimed ${freeGamesList.length} Free Digital Game${freeGamesList.length > 1 ? 's' : ''}`
                            : 'NO — Customer Did Not Claim a Free Game'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={hasFreeGames ? 'success' : 'neutral'}>
                            {hasFreeGames
                              ? `${freeGamesList.length} Free Game${freeGamesList.length > 1 ? 's' : ''} (NPR 0)`
                              : '0 Free Games'}
                          </Badge>
                          {hasFreeGames && (
                            <Button
                              size="sm"
                              variant={allKeysAlreadySent ? 'secondary' : 'primary'}
                              isLoading={sendingKeyTarget === `${activeOrder.orderNumber}:ALL`}
                              onClick={() => handleSendGameKeys(activeOrder.orderNumber)}
                            >
                              <Icon icon={Send} size={14} />
                              {allKeysAlreadySent
                                ? 'Resend Game Keys to Customer'
                                : 'Send All Game Keys to Customer'}
                            </Button>
                          )}
                        </div>
                      </div>
                      {hasFreeGames && (
                        <p className="mt-1.5 text-[11px] text-text-muted">
                          Click <strong className="text-text">Send All Game Keys to Customer</strong>{' '}
                          to activate &amp; email playable keys for{' '}
                          <span className="font-mono text-text">/play</span>. Until sent, customer keys
                          stay locked.
                        </p>
                      )}
                      {activeOrder.emailNotification?.recipient && (
                        <p className="mt-1.5 text-[11px] text-text-muted">
                          Owner notification target:{' '}
                          <span className="font-mono text-text">
                            {activeOrder.emailNotification.recipient}
                          </span>
                          {activeOrder.emailNotification?.sentAt
                            ? ` · Sent ${new Date(activeOrder.emailNotification.sentAt).toLocaleString()}`
                            : ''}
                        </p>
                      )}
                      {activeOrder.emailNotification?.error && (
                        <p className="mt-1 text-[11px] font-medium text-danger-text">
                          Email error: {activeOrder.emailNotification.error}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Ordered Products & Free Digital Games */}
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Ordered Gear &amp; Free Digital Games
                  </p>
                  <ul className="space-y-2 text-sm">
                    {activeOrder.items
                      ?.filter((item) => !item?.isFreeGift && !item?.wonFromSpin)
                      .map((item) => (
                        <li
                          key={item.key}
                          className="flex items-center justify-between gap-2 rounded-control border border-border/70 bg-surface-2/40 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-text">{item.name}</p>
                            <p className="text-xs text-text-muted">
                              {item.variantLabel} · Qty {item.quantity}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-semibold text-text">
                            {formatPrice(item.price * item.quantity)}
                          </span>
                        </li>
                      ))}

                    {Array.isArray(activeOrder.freeGames) &&
                      activeOrder.freeGames.map((game) => {
                        const matchedKey = Array.isArray(activeOrder.gameKeys)
                          ? activeOrder.gameKeys.find(
                              (k) => k?.gameId === game.id || k?.title === game.title
                            )
                          : null;
                        const isSentOrRedeemed =
                          matchedKey?.status === 'sent' || matchedKey?.status === 'redeemed';
                        return (
                          <li
                            key={game.id}
                            className="space-y-2 rounded-control border border-success/35 bg-success/5 px-3 py-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2 text-xs font-medium text-text">
                                <Icon icon={Gift} size={14} className="text-success-text" />
                                <span>
                                  {game.title} ({game.platform})
                                </span>
                              </span>
                              <span className="font-mono text-xs font-bold text-success-text">
                                FREE (Worth {formatPrice(game.regularPrice)})
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-success/20 pt-2 text-[11px]">
                              <div className="flex flex-wrap items-center gap-2">
                                {matchedKey?.keyCode ? (
                                  <span className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 font-mono font-bold text-text">
                                    <Icon icon={KeyRound} size={12} className="text-signal-text" />
                                    {matchedKey.keyCode}
                                  </span>
                                ) : (
                                  <span className="text-text-muted">Key generated on Send</span>
                                )}
                                <Badge
                                  tone={
                                    matchedKey?.status === 'redeemed'
                                      ? 'signal'
                                      : matchedKey?.status === 'sent'
                                        ? 'success'
                                        : 'warning'
                                  }
                                >
                                  {matchedKey?.status === 'redeemed'
                                    ? `Redeemed · Played ${matchedKey.playCount || 1}x`
                                    : matchedKey?.status === 'sent'
                                      ? 'Sent to Customer'
                                      : 'Waiting Owner Send'}
                                </Badge>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {matchedKey?.keyCode && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => handleCopyGameKey(matchedKey.keyCode)}
                                  >
                                    <Icon icon={Copy} size={12} />
                                    Copy Key
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant={isSentOrRedeemed ? 'secondary' : 'primary'}
                                  isLoading={
                                    sendingKeyTarget === `${activeOrder.orderNumber}:${game.id}`
                                  }
                                  onClick={() =>
                                    handleSendGameKeys(activeOrder.orderNumber, game.id)
                                  }
                                >
                                  <Icon icon={Send} size={12} />
                                  {isSentOrRedeemed ? 'Resend Key' : 'Send Key'}
                                </Button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                </div>

                {/* Payment Setup & Totals */}
                <div className="space-y-3 border-t border-border pt-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border bg-surface-2/50 p-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="inline-flex items-center gap-1.5 font-semibold text-text">
                          <Icon icon={CreditCard} size="dense" className="text-primary-text" />
                          Paid via: {activeOrder.paymentMethod}
                        </p>
                        <Badge
                          tone={
                            (PAYMENT_STATUS_BADGES[activeOrder.payment?.status] || PAYMENT_STATUS_BADGES.cod_due)
                              .tone
                          }
                        >
                          {(
                            PAYMENT_STATUS_BADGES[activeOrder.payment?.status] ||
                            PAYMENT_STATUS_BADGES.cod_due
                          ).label}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-text-muted">
                        {activeOrder.payment?.note || 'Payment confirmed on checkout.'}
                      </p>
                    </div>
                    <select
                      aria-label="Update payment status"
                      disabled={savingOrder}
                      value={activeOrder.payment?.status || 'paid'}
                      onChange={(e) =>
                        handleStatusUpdate(
                          activeOrder.orderNumber,
                          activeOrder.status,
                          e.target.value
                        )
                      }
                      className="min-h-[34px] rounded-control border border-border bg-surface px-2.5 text-xs font-semibold text-text"
                    >
                      {PAYMENT_STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-text">
                    <span>
                      Subtotal {formatPrice(activeOrder.pricing?.subtotal || 0)} · Discount{' '}
                      {formatPrice(activeOrder.pricing?.discount || 0)}
                    </span>
                    <span className="font-mono text-lg text-signal-text">
                      Total: {formatPrice(activeOrder.pricing?.total || 0)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="dt-card p-10 text-center text-sm text-text-muted">
                Select an order on the left to inspect customer &amp; item details.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
