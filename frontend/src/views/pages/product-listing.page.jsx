/**
 * @file src/views/pages/product-listing.page.jsx
 * @description Product catalog listing page supporting /products, /brands/:brand, and /:category with URL-synced filters, sort, skeletons, and mobile filter sheet.
 * @layer View
 * @usedBy AppRoutes.
 */

import { SlidersHorizontal, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { STORAGE_KEYS } from '../../constants/app-config.constant.js';
import { ROUTE_PATHS } from '../../constants/route-paths.constant.js';
import { useHeaderScrollController } from '../../controllers/header-scroll.controller.js';
import { useProductFilterController } from '../../controllers/product-filter.controller.js';
import { useProductListController } from '../../controllers/product-list.controller.js';
import { useSidebarCollapse } from '../../controllers/use-sidebar-collapse.controller.js';
import { Breadcrumb } from '../components/common/breadcrumb.view.jsx';
import { ErrorRetry } from '../components/common/error-retry.view.jsx';
import { Icon } from '../components/common/icon.view.jsx';
import { ProductGridSkeleton } from '../components/common/skeleton.view.jsx';
import { BrandPills } from '../components/listing/brand-pills.view.jsx';
import { EmptyResults } from '../components/listing/empty-results.view.jsx';
import { FilterSidebar } from '../components/listing/filter-sidebar.view.jsx';
import { MobileFilterSheet } from '../components/listing/mobile-filter-sheet.view.jsx';
import { SortDropdown } from '../components/listing/sort-dropdown.view.jsx';
import { ProductCard } from '../components/product/product-card.view.jsx';
import { FreeGamesPromoBanner } from '../components/promo/free-games-promo-banner.view.jsx';
import { NotFoundPage } from './not-found.page.jsx';

/**
 * Renders All Gear, Category-scoped, or Brand-scoped product catalog views.
 * @returns {JSX.Element} Product listing page.
 */
export function ProductListingPage() {
  const { category: routeCategorySlug, brand: routeBrandSlug } = useParams();
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const isToolbarVisible = useHeaderScrollController(mobileSheetOpen);
  const { isCollapsed: isSidebarCollapsed, toggleCollapsed: toggleSidebarCollapsed } =
    useSidebarCollapse(STORAGE_KEYS.FILTER_SIDEBAR_COLLAPSED, false);

  const { products, categories, brands, isLoading, error, retry } = useProductListController();

  const activeCategoryMeta = routeCategorySlug
    ? categories.find((c) => c.slug === routeCategorySlug)
    : null;
  const activeBrandMeta = routeBrandSlug
    ? brands.find((b) => b.slug === decodeURIComponent(routeBrandSlug).toLowerCase())
    : null;

  const {
    filters,
    filteredProducts,
    activeFilterCount,
    toggleFilterValue,
    selectQuickBrand,
    setSort,
    clearFilters,
    clearFilterKey,
  } = useProductFilterController(products, {
    fixedCategorySlug: activeCategoryMeta?.slug || '',
    fixedBrandSlug: activeBrandMeta?.slug || '',
  });

  const pageTitle = activeCategoryMeta
    ? activeCategoryMeta.name
    : activeBrandMeta
      ? `${activeBrandMeta.name} Gear`
      : 'All Gear';

  const pageSubtitle = activeCategoryMeta
    ? activeCategoryMeta.description
    : activeBrandMeta
      ? activeBrandMeta.tagline
      : 'Shop authentic mechanical keyboards, esports mice, monitors, controllers, and PC accessories in NPR.';

  // If user hits an unknown top-level /:category or /brands/:brand slug, render 404
  if ((routeCategorySlug && !activeCategoryMeta) || (routeBrandSlug && !activeBrandMeta)) {
    return <NotFoundPage />;
  }

  const filterSidebarProps = {
    filters,
    brands,
    categories,
    hideCategories: Boolean(activeCategoryMeta),
    hideBrands: Boolean(activeBrandMeta),
    onToggleFilter: toggleFilterValue,
    onClearFilters: clearFilters,
    activeFilterCount,
  };

  const breadcrumbItems = activeCategoryMeta
    ? [
        { label: 'Home', to: ROUTE_PATHS.HOME },
        { label: 'All Gear', to: ROUTE_PATHS.PRODUCTS },
        { label: activeCategoryMeta.name },
      ]
    : activeBrandMeta
      ? [
          { label: 'Home', to: ROUTE_PATHS.HOME },
          { label: 'Brands', to: ROUTE_PATHS.BRANDS },
          { label: activeBrandMeta.name },
        ]
      : [{ label: 'Home', to: ROUTE_PATHS.HOME }, { label: 'All Gear' }];

  return (
    <div className="dt-container py-8 md:py-12">
      {/* Upgraded Atmospheric Header Banner */}
      <div
        data-scroll-band
        data-spotlight
        className="dt-card dt-spotlight-surface relative mb-8 overflow-hidden p-6 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="dt-brand-gradient pointer-events-none absolute inset-x-0 top-0 h-1 opacity-85"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-primary/15 blur-2xl"
        />

        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-3">
            <Breadcrumb items={breadcrumbItems} />

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary-text">
                <Icon icon={Sparkles} size="dense" />
                {activeCategoryMeta
                  ? 'Category Showcase'
                  : activeBrandMeta
                    ? 'Official Brand Lineup'
                    : 'Curated Hardware Catalog'}
              </span>
              {!isLoading && (
                <span className="rounded-pill border border-border bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-text-muted">
                  {filteredProducts.length} items ready
                </span>
              )}
            </div>

            <h1
              data-scroll-heading
              className="font-heading text-3xl font-bold tracking-tight text-text md:text-5xl"
            >
              {pageTitle}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-text-muted md:text-base">
              {pageSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs text-text-muted md:justify-end">
            <span className="rounded-pill border border-border bg-surface-2 px-3 py-1.5 font-medium">
              1-Year Warranty
            </span>
            <span className="rounded-pill border border-border bg-surface-2 px-3 py-1.5 font-medium">
              All Prices in NPR
            </span>
          </div>
        </div>
      </div>

      {/* Storefront Tiered Free Games Promo Strip */}
      <FreeGamesPromoBanner variant="shop" />

      {/* Main Layout: Collapsible Desktop Sidebar + Controls & Grid */}
      <div
        className={`dt-sidebar-grid grid gap-8 ${
          isSidebarCollapsed
            ? 'lg:grid-cols-[72px_minmax(0,1fr)]'
            : 'lg:grid-cols-[280px_minmax(0,1fr)]'
        }`}
      >
        <aside className="hidden min-w-0 lg:block">
          <div
            data-lenis-prevent
            className={`dt-card sticky top-24 ${
              isSidebarCollapsed
                ? 'overflow-visible p-3'
                : 'dt-thin-scroll max-h-[calc(100vh-7rem)] overflow-y-auto p-5'
            }`}
          >
            <FilterSidebar
              {...filterSidebarProps}
              collapsible
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={toggleSidebarCollapsed}
            />
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {/* Quick Brand Pills (hidden when already locked to a brand route) */}
          {!activeBrandMeta && (
            <BrandPills
              brands={brands}
              selectedBrands={filters.brands}
              onSelectBrand={selectQuickBrand}
            />
          )}

          {/* Sticky Top Controls Bar (hides on scroll down, returns on scroll up) */}
          <div
            data-visible={isToolbarVisible ? 'true' : 'false'}
            className={`sticky top-[76px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface px-3.5 py-2.5 shadow-sm will-change-transform transition-[transform,opacity] duration-[var(--dur-medium)] ease-[var(--ease-out)] ${
              isToolbarVisible
                ? 'translate-y-0 opacity-100'
                : '-translate-y-[calc(100%+88px)] opacity-0 pointer-events-none'
            }`}
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-control border border-border bg-surface px-3.5 text-sm font-medium text-text lg:hidden"
              >
                <Icon icon={SlidersHorizontal} size="dense" className="text-primary" />
                Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
              </button>

              <p className="text-sm text-text-muted">
                Showing{' '}
                <span className="font-mono font-semibold text-text">{filteredProducts.length}</span>{' '}
                products
                {filters.query && (
                  <span>
                    {' '}
                    for "<span className="text-signal-text">{filters.query}</span>"
                  </span>
                )}
              </p>
            </div>

            <SortDropdown
              value={filters.sort}
              onChange={setSort}
              onOpenFilters={() => setMobileSheetOpen(true)}
              onClearFilters={clearFilters}
              activeFilterCount={activeFilterCount}
            />
          </div>

          {/* Product Grid / States */}
          {isLoading ? (
            <ProductGridSkeleton
              count={6}
              columnsClass="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
            />
          ) : error ? (
            <div className="dt-hero-rise">
              <ErrorRetry message={error} onRetry={retry} />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="dt-hero-rise">
              <EmptyResults
                onClearFilters={clearFilters}
                onClearFilterKey={clearFilterKey}
                activeCategoryMeta={activeCategoryMeta}
                activeBrandMeta={activeBrandMeta}
                filters={filters}
                brands={brands}
                categories={categories}
                allProducts={products}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((product) => (
                <div key={product.id} data-scroll-card className="h-full">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <MobileFilterSheet
        isOpen={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        resultCount={filteredProducts.length}
        filterProps={filterSidebarProps}
      />
    </div>
  );
}
