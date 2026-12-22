/**
 * @file src/views/components/common/breadcrumb.view.jsx
 * @description Responsive breadcrumb navigation: collapses middle crumbs into "..." on mobile with smooth tap-to-expand, and slides in crumbs with current highlight on desktop.
 * @layer View
 * @usedBy ProductDetailPage and ProductListingPage.
 */

import { ChevronRight, MoreHorizontal } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './icon.view.jsx';

/**
 * Renders an accessible animated breadcrumb trail with mobile middle-crumb collapse and desktop slide-in entrance.
 * @param {{ items: Array<{ label: string, to?: string }>, className?: string }} props - Breadcrumb items in order.
 * @returns {JSX.Element|null} Breadcrumb nav element.
 */
export function Breadcrumb({ items = [], className = '' }) {
  const [expanded, setExpanded] = useState(false);
  const middleRef = useRef(null);
  const lastLabel = items[items.length - 1]?.label;

  useEffect(() => {
    setExpanded(false);
  }, [items.length, lastLabel]);

  useEffect(() => {
    const el = middleRef.current;
    if (!el || typeof window === 'undefined') return undefined;

    const syncInert = () => {
      const isDesktop = window.matchMedia?.('(min-width: 768px)')?.matches;
      el.inert = !isDesktop && !expanded;
    };

    syncInert();
    window.addEventListener('resize', syncInert, { passive: true });
    return () => window.removeEventListener('resize', syncInert);
  }, [expanded]);

  if (!items.length) return null;

  const hasMiddle = items.length > 2;
  const firstItem = items[0];
  const middleItems = hasMiddle ? items.slice(1, -1) : [];
  const lastItem = items.length > 1 ? items[items.length - 1] : null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex flex-wrap items-center gap-1.5 text-xs ${className}`.trim()}
    >
      {/* First crumb */}
      {firstItem.to ? (
        <Link
          to={firstItem.to}
          style={{ '--stagger-index': 0 }}
          className="dt-breadcrumb-step dt-link-pill -ml-3 px-3 py-1 text-xs text-text-muted"
        >
          {firstItem.label}
        </Link>
      ) : (
        <span
          style={{ '--stagger-index': 0 }}
          className="dt-breadcrumb-step rounded-pill border border-border bg-surface-2 px-3 py-1 font-medium text-text"
        >
          {firstItem.label}
        </span>
      )}

      {/* Mobile collapsed ellipsis button when middle crumbs exist */}
      {hasMiddle && !expanded && (
        <span className="inline-flex items-center gap-1.5 md:hidden">
          <Icon icon={ChevronRight} size="dense" className="text-text-muted" />
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-expanded="false"
            aria-label="Show full breadcrumb path"
            className="inline-flex min-h-[28px] items-center justify-center rounded-pill border border-border bg-surface-2 px-2.5 text-text-muted transition-colors hover:border-primary/40 hover:text-text active:scale-95"
          >
            <Icon icon={MoreHorizontal} size="dense" />
          </button>
        </span>
      )}

      {/* Middle crumbs: smoothly expand on mobile tap, always visible & sliding in on desktop */}
      {hasMiddle && (
        <span
          ref={middleRef}
          data-expanded={expanded ? 'true' : 'false'}
          className="dt-breadcrumb-middle"
        >
          <span className="dt-breadcrumb-middle-inner inline-flex flex-wrap items-center gap-1.5">
            {middleItems.map((item, idx) => (
              <Fragment key={`${item.label}-${idx}`}>
                <Icon icon={ChevronRight} size="dense" className="text-text-muted" />
                {item.to ? (
                  <Link
                    to={item.to}
                    style={{ '--stagger-index': idx + 1 }}
                    className="dt-breadcrumb-step dt-link-pill px-3 py-1 text-xs text-text-muted"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span
                    style={{ '--stagger-index': idx + 1 }}
                    className="dt-breadcrumb-step px-2 py-1 text-text-muted"
                  >
                    {item.label}
                  </span>
                )}
              </Fragment>
            ))}
          </span>
        </span>
      )}

      {/* Current (last) crumb */}
      {lastItem && (
        <>
          <Icon icon={ChevronRight} size="dense" className="text-text-muted" />
          <span
            aria-current="page"
            className="dt-breadcrumb-current max-w-[220px] truncate rounded-pill border border-primary/35 bg-primary/10 px-3 py-1 font-semibold text-text sm:max-w-none"
          >
            {lastItem.label}
          </span>
        </>
      )}
    </nav>
  );
}
