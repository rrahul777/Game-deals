/**
 * @file src/views/components/layout/search-modal.view.jsx
 * @description Always-mounted Command Palette & instant search modal (Ctrl/Cmd+K or /) with grouped results (Products, Categories, Brands, Pages, Actions), gliding active-row highlight, keyboard navigation, and top scale+fade entrance.
 * @layer View
 * @usedBy MainLayout.
 */

import {
  ArrowRight,
  ArrowUpDown,
  Compass,
  CornerDownLeft,
  Gift,
  Layers,
  Moon,
  Search,
  ShoppingCart,
  Sun,
  Tag,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import {
  executeSearchCommandItem,
  useSearchController,
  useSearchKeyboardShortcuts,
} from '../../../controllers/search.controller.js';
import { useThemeController } from '../../../controllers/theme.controller.js';
import { useDialogA11y } from '../../../controllers/use-dialog-a11y.controller.js';
import { getProductImage } from '../../../models/product.model.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Icon } from '../common/icon.view.jsx';
import { ProductVisual } from '../common/product-visual.view.jsx';

/**
 * Renders the always-mounted global Command Palette & search dialog with gliding active-row highlight.
 * @returns {JSX.Element} Search command palette overlay.
 */
export function SearchModal() {
  useSearchKeyboardShortcuts();

  const navigate = useNavigate();
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const highlightRef = useRef(null);
  const rowRefs = useRef([]);

  const isOpen = useSearchController((s) => s.isOpen);
  const query = useSearchController((s) => s.query);
  const groups = useSearchController((s) => s.groups);
  const flatItems = useSearchController((s) => s.flatItems);
  const activeIndex = useSearchController((s) => s.activeIndex);
  const closeSearch = useSearchController((s) => s.closeSearch);
  const setQuery = useSearchController((s) => s.setQuery);
  const setActiveIndex = useSearchController((s) => s.setActiveIndex);
  const theme = useThemeController((s) => s.theme);

  useDialogA11y({
    isOpen,
    overlayRef,
    panelRef,
    onClose: closeSearch,
    initialFocusRef: inputRef,
  });

  useEffect(() => {
    rowRefs.current = rowRefs.current.slice(0, flatItems.length);
  }, [flatItems.length]);

  useLayoutEffect(() => {
    const highlightEl = highlightRef.current;
    const activeRow = rowRefs.current[activeIndex];
    if (!isOpen || !highlightEl || !activeRow) {
      if (highlightEl) highlightEl.style.opacity = '0';
      return;
    }

    highlightEl.style.height = `${activeRow.offsetHeight}px`;
    highlightEl.style.transform = `translate3d(0, ${activeRow.offsetTop}px, 0)`;
    highlightEl.style.opacity = '1';

    if (typeof activeRow.scrollIntoView === 'function') {
      activeRow.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, activeIndex, flatItems]);

  const handleSelectItem = (item) => {
    executeSearchCommandItem(item, navigate, closeSearch);
  };

  const handleViewAllResults = () => {
    closeSearch();
    navigate(`${ROUTE_PATHS.PRODUCTS}?q=${encodeURIComponent(query.trim())}`);
  };

  const renderNonProductIcon = (item) => {
    if (item.type === 'category') return Layers;
    if (item.type === 'brand') return Tag;
    if (item.type === 'page') return Compass;
    if (item.actionId === 'toggle-theme') return theme === 'dark' ? Sun : Moon;
    if (item.actionId === 'open-cart') return ShoppingCart;
    if (item.actionId === 'open-free-games') return Gift;
    return Compass;
  };

  let runningIndex = 0;

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-14 sm:pt-16 ${
        isOpen
          ? 'pointer-events-auto opacity-100 backdrop-blur-sm'
          : 'pointer-events-none opacity-0'
      }`}
      style={{
        visibility: isOpen ? 'visible' : 'hidden',
        transition: isOpen
          ? 'opacity var(--dur-medium) var(--ease-out), visibility 0s linear 0s'
          : 'opacity var(--dur-base) var(--ease-in), visibility 0s linear var(--dur-base)',
      }}
      role="dialog"
      aria-modal={isOpen ? 'true' : undefined}
      aria-hidden={!isOpen}
      aria-label="Command palette and store search"
      onClick={closeSearch}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        data-open={isOpen ? 'true' : 'false'}
        className="dt-card dt-palette-panel w-full max-w-2xl overflow-hidden shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Icon icon={Search} size="default" className="text-primary" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products, categories, brands, pages, or actions..."
            aria-label="Search products and commands"
            className="w-full bg-transparent text-base text-text placeholder:text-text-muted focus:outline-none"
          />
          <kbd className="hidden rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-muted sm:inline-block">
            Ctrl+K
          </kbd>
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close search"
            className="rounded-control p-1.5 text-text-muted hover:bg-surface-2 hover:text-text"
          >
            <Icon icon={X} size="dense" />
          </button>
        </div>

        <div className="dt-thin-scroll max-h-[62vh] overflow-y-auto p-3">
          <div className="mb-2 flex items-center justify-between px-2 text-xs text-text-muted">
            <span>{query.trim() ? `Matches for "${query.trim()}"` : 'Command Palette'}</span>
            <span className="hidden items-center gap-1 font-mono sm:inline-flex">
              <Icon icon={ArrowUpDown} size="dense" />
              <span>Navigate · Enter Open · Esc Close</span>
            </span>
          </div>

          {flatItems.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-text">No matches for "{query}"</p>
              <p className="mt-1 text-xs text-text-muted">
                Try searching for Ajazz, Keyboard, Compare, or Toggle theme.
              </p>
            </div>
          ) : (
            <div role="listbox" aria-label="Search results" className="relative space-y-3">
              {/* Single GPU-gliding highlight behind the active result */}
              <div
                ref={highlightRef}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 top-0 z-0 rounded-control bg-primary/15 ring-1 ring-primary/40 transition-[transform,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out)]"
                style={{ opacity: 0 }}
              />

              {groups.map((group) => (
                <div key={group.id} className="relative z-10 space-y-1">
                  <p className="px-2.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    {group.label}
                  </p>
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const itemIndex = runningIndex;
                      runningIndex += 1;
                      const isActive = itemIndex === activeIndex;
                      const ItemIcon = item.type === 'product' ? null : renderNonProductIcon(item);

                      return (
                        <li
                          key={item.id}
                          ref={(el) => {
                            rowRefs.current[itemIndex] = el;
                          }}
                          role="option"
                          aria-selected={isActive}
                        >
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(itemIndex)}
                            onClick={() => handleSelectItem(item)}
                            className="flex w-full items-center gap-3 rounded-control p-2.5 text-left"
                          >
                            {item.type === 'product' && item.product ? (
                              <ProductVisual
                                visualTheme={item.product.visualTheme}
                                categorySlug={item.product.categorySlug}
                                brand={item.product.brand}
                                image={getProductImage(item.product)}
                                alt={item.product.name}
                                className="h-12 w-16 shrink-0 rounded-lg border border-border"
                              />
                            ) : (
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-primary-text">
                                <Icon icon={ItemIcon} size="dense" />
                              </span>
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-text">{item.title}</p>
                              <p className="truncate text-xs text-text-muted">{item.subtitle}</p>
                            </div>

                            <div className="text-right">
                              {item.type === 'product' && item.product && (
                                <span className="font-mono text-sm font-semibold text-text">
                                  {formatPrice(item.product.price)}
                                </span>
                              )}
                              {isActive && (
                                <span className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-signal-text">
                                  {item.type === 'action' ? 'Run' : 'Open'}{' '}
                                  <Icon icon={CornerDownLeft} size="dense" />
                                </span>
                              )}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {query.trim() && (
          <div className="border-t border-border bg-surface-2/60 px-4 py-2.5 text-right">
            <button
              type="button"
              onClick={handleViewAllResults}
              className="dt-link-pill px-3 py-1 text-xs text-primary-text"
            >
              <span>View all results in All Gear</span>
              <Icon icon={ArrowRight} size="dense" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
