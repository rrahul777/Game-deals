/**
 * @file src/views/components/layout/radial-menu.view.jsx
 * @description Mobile-only bottom-right quick-actions FAB fanning 4 actions (Search, Compare, Cart, Test Gear) in a quarter-circle with staggered spring pop; hidden on /checkout and /admin.
 * @layer View
 * @usedBy MainLayout.
 */

import { Activity, GitCompareArrows, Plus, Search, ShoppingCart } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useCartController } from '../../../controllers/cart.controller.js';
import { useHeaderScrollController } from '../../../controllers/header-scroll.controller.js';
import { useSearchController } from '../../../controllers/search.controller.js';
import {
  computeRadialPositions,
  useRadialMenu,
} from '../../../controllers/use-radial-menu.controller.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the mobile quick-actions quarter-circle radial menu above MobileTabBar.
 * @returns {JSX.Element|null} Radial menu container or null on hidden routes.
 */
export function RadialMenu() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const itemsRef = useRef(null);

  const isHiddenRoute =
    pathname.startsWith(ROUTE_PATHS.CHECKOUT) || pathname.startsWith(ROUTE_PATHS.ADMIN);

  const { isOpen, toggle, close, containerRef } = useRadialMenu({
    hidden: isHiddenRoute,
    routeKey: pathname,
  });

  const isTabBarVisible = useHeaderScrollController(isOpen);
  const items = useCartController((s) => s.items);
  const openDrawer = useCartController((s) => s.openDrawer);
  const openSearch = useSearchController((s) => s.openSearch);
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (itemsRef.current) {
      itemsRef.current.inert = !isOpen;
    }
  }, [isOpen]);

  const positions = useMemo(() => computeRadialPositions({ count: 4, radius: 108 }), []);

  if (isHiddenRoute) return null;

  const actions = [
    {
      id: 'search',
      label: 'Search',
      icon: Search,
      onClick: () => {
        close();
        openSearch();
      },
    },
    {
      id: 'compare',
      label: 'Compare',
      icon: GitCompareArrows,
      onClick: () => {
        close();
        navigate(ROUTE_PATHS.COMPARE);
      },
    },
    {
      id: 'cart',
      label: 'Cart',
      icon: ShoppingCart,
      badge: cartCount > 0 ? cartCount : null,
      onClick: () => {
        close();
        openDrawer();
      },
    },
    {
      id: 'tester',
      label: 'Test Gear',
      icon: Activity,
      onClick: () => {
        close();
        navigate(ROUTE_PATHS.HARDWARE_TESTER);
      },
    },
  ];

  return (
    <div
      ref={containerRef}
      className="fixed bottom-[72px] right-4 z-40 will-change-transform transition-transform duration-[var(--dur-medium)] ease-[var(--ease-out)] md:hidden"
      style={{
        transform: isTabBarVisible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 52px, 0)',
      }}
    >
      <div
        id="mobile-radial-actions"
        ref={itemsRef}
        aria-hidden={!isOpen}
        className="relative"
      >
        {actions.map((action, idx) => {
          const pos = positions[idx] || { x: 0, y: 0 };
          return (
            <button
              key={action.id}
              type="button"
              tabIndex={isOpen ? 0 : -1}
              data-open={isOpen ? 'true' : 'false'}
              aria-label={action.label}
              onClick={action.onClick}
              style={{
                '--radial-x': `${pos.x}px`,
                '--radial-y': `${pos.y}px`,
                '--stagger-index': idx,
              }}
              className="dt-radial-item absolute bottom-0 right-0 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface text-text shadow-lg active:scale-95"
            >
              <Icon icon={action.icon} size="default" className="text-primary-text" />
              {action.badge != null && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-bold text-white">
                  {action.badge}
                </span>
              )}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-text shadow-sm"
              >
                {action.label}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls="mobile-radial-actions"
        aria-label={isOpen ? 'Close quick actions' : 'Open quick actions'}
        className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-primary/40 bg-primary text-white shadow-lg transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out)] active:scale-95"
      >
        <span data-open={isOpen ? 'true' : 'false'} className="dt-radial-fab-icon inline-flex">
          <Icon icon={Plus} size="default" />
        </span>
      </button>
    </div>
  );
}
