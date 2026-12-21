/**
 * @file src/views/components/admin/admin-notification-badge.view.jsx
 * @description Polished Facebook-style crimson notification pill displaying unread counts on Admin Orders & Customers sections.
 * @layer View
 * @usedBy AdminPage, AdminOverviewTab, and AdminOrdersTab.
 */

/**
 * Renders a glossy high-contrast crimson notification pill when `count > 0`.
 * Returns null when `count` is 0 or missing so empty/read sections stay clean.
 * @param {{
 *   count?: number,
 *   pulse?: boolean,
 *   ariaLabel?: string,
 *   testId?: string,
 *   className?: string
 * }} props - Notification badge props.
 * @returns {JSX.Element|null} Styled red notification badge or null.
 */
export function AdminNotificationBadge({
  count = 0,
  pulse = false,
  ariaLabel,
  testId,
  className = '',
}) {
  const safeCount = Math.max(0, Math.floor(Number(count) || 0));
  if (safeCount <= 0) return null;

  const displayCount = safeCount > 99 ? '99+' : safeCount;

  return (
    <span
      data-testid={testId}
      aria-label={ariaLabel || `${safeCount} unread notifications`}
      className={`relative inline-flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full border border-white/30 bg-[#E41E3F] bg-gradient-to-b from-[#FF3D5E] via-[#E41E3F] to-[#C81332] px-1.5 font-sans text-[11px] font-bold leading-none tracking-tight text-white tabular-nums shadow-[0_2px_10px_rgba(228,30,63,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] ring-2 ring-surface/90 ${
        pulse ? 'dt-badge-ping' : ''
      } ${className}`}
    >
      <span key={displayCount} className="dt-number-roll inline-flex items-center justify-center">
        {displayCount}
      </span>
    </span>
  );
}
