/**
 * @file src/views/pages/product-detail.page.jsx
 * @description Product Detail Page (/:category/:slug) featuring collapsible mobile breadcrumbs, zoom gallery, purchase panel, features, swipeable specs/reviews tabs, and carousels.
 * @layer View
 * @usedBy AppRoutes.
 */

import { Check, Package, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ROUTE_PATHS, buildCategoryRoute } from '../../constants/route-paths.constant.js';
import { useProductDetailController } from '../../controllers/product-detail.controller.js';
import { useSlidingIndicator } from '../../controllers/use-sliding-indicator.controller.js';
import { useSwipeTabs } from '../../controllers/use-swipe-tabs.controller.js';
import { Breadcrumb } from '../components/common/breadcrumb.view.jsx';
import { ErrorRetry } from '../components/common/error-retry.view.jsx';
import { Icon } from '../components/common/icon.view.jsx';
import { ProductDetailSkeleton } from '../components/common/skeleton.view.jsx';
import { ImageZoomGallery } from '../components/product/image-zoom-gallery.view.jsx';
import { ProductCarousel } from '../components/product/product-carousel.view.jsx';
import { PurchasePanel } from '../components/product/purchase-panel.view.jsx';
import { ReviewList } from '../components/product/review-list.view.jsx';
import { SpecsTable } from '../components/product/specs-table.view.jsx';

/**
 * Renders the complete Product Detail Page.
 * @returns {JSX.Element} Product detail page view.
 */
export function ProductDetailPage() {
  const { category, slug } = useParams();
  const [searchParams] = useSearchParams();
  const preferredVariantId = searchParams.get('variant');
  const [activeDetailTab, setActiveDetailTab] = useState('specs');
  const {
    product,
    reviews,
    reviewSummary,
    selectedVariant,
    availableStock,
    effectivePrice,
    quantity,
    keepExploring,
    moreToConsider,
    isLoading,
    error,
    selectVariant,
    updateQuantity,
    retry,
  } = useProductDetailController(slug, category || null, preferredVariantId);

  const detailTabs = [
    { id: 'specs', label: 'Technical Specifications' },
    { id: 'reviews', label: `Customer Reviews (${reviewSummary?.total ?? reviews.length ?? 0})` },
  ];

  const {
    containerRef: tabStripRef,
    indicatorRef: tabIndicatorRef,
    registerItem: registerTabItem,
  } = useSlidingIndicator(product ? activeDetailTab : null);

  const { panelRef, selectTab, registerTabButton, handleTabKeyDown, swipeHandlers } = useSwipeTabs({
    tabs: detailTabs,
    activeTab: activeDetailTab,
    onChangeTab: setActiveDetailTab,
    orientation: 'horizontal',
  });

  if (isLoading) {
    return <ProductDetailSkeleton />;
  }

  if (error) {
    return (
      <div className="dt-container py-12">
        <ErrorRetry message={error} onRetry={retry} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="dt-container py-16 text-center">
        <h1 className="font-heading text-3xl font-bold text-text">Product not found</h1>
        <p className="mt-2 text-sm text-text-muted">
          This gear item may have moved or is no longer listed.
        </p>
        <Link
          to={ROUTE_PATHS.PRODUCTS}
          className="mt-5 inline-flex min-h-[44px] items-center rounded-control bg-primary px-5 text-sm font-semibold text-white"
        >
          Browse All Gear
        </Link>
      </div>
    );
  }

  return (
    <div className="dt-container space-y-16 py-8 md:py-12">
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { label: 'Home', to: ROUTE_PATHS.HOME },
          { label: product.category, to: buildCategoryRoute(product.categorySlug) },
          { label: product.name },
        ]}
      />

      {/* Above the fold: Gallery + Purchase Panel */}
      <div className="grid items-start gap-10 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <ImageZoomGallery product={product} selectedVariant={selectedVariant} />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <PurchasePanel
            product={product}
            selectedVariant={selectedVariant}
            availableStock={availableStock}
            effectivePrice={effectivePrice}
            quantity={quantity}
            onSelectVariant={selectVariant}
            onUpdateQuantity={updateQuantity}
          />
        </div>
      </div>

      {/* Features & Details + Highlight */}
      <section className="grid gap-8 lg:grid-cols-12">
        <div data-scroll-card className="space-y-4 lg:col-span-7">
          <h2 data-scroll-heading className="font-heading text-2xl font-bold text-text">
            {product.name} | Features & Details
          </h2>
          <p className="text-base leading-relaxed text-text-muted">{product.description}</p>

          <div className="space-y-2.5 pt-2">
            <h3 className="font-heading text-lg font-semibold text-text">About this item</h3>
            <ul className="space-y-2">
              {(product.highlights || product.keyFeatures || []).map((feat) => (
                <li key={feat} className="flex items-start gap-2.5 text-sm text-text-muted">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                    <Icon icon={Check} size="dense" />
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div data-scroll-card className="space-y-4 lg:col-span-5">
          <div
            data-spotlight
            className="dt-card dt-spotlight-surface relative overflow-hidden border-primary/35 p-6"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-signal/20 blur-2xl"
            />
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-signal/15 px-3 py-1 text-xs font-semibold text-signal-text">
              <Icon icon={Sparkles} size="dense" />
              Setup Highlight
            </span>
            <h3 className="mt-3 font-heading text-xl font-bold text-text">
              {product.highlightTitle}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">{product.highlightBody}</p>
          </div>

          {Array.isArray(product.inTheBox) && product.inTheBox.length > 0 && (
            <div className="dt-card p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-text">
                  <Icon icon={Package} size="dense" className="text-primary" />
                  What&apos;s in the Box
                </span>
                <span className="inline-flex items-center gap-1 rounded-pill bg-success/10 px-2.5 py-0.5 text-[11px] font-medium text-success">
                  <Icon icon={ShieldCheck} size="dense" />
                  {product.warranty || '1 Year Official Warranty'}
                </span>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-text-muted">
                {product.inTheBox.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-signal" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Swipeable Specifications & Customer Reviews Tabs */}
      <section data-scroll-card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div
            ref={tabStripRef}
            role="tablist"
            aria-label="Product specifications and reviews"
            className="relative inline-flex items-center gap-1 rounded-pill border border-border bg-surface-2/60 p-1"
          >
            <span
              ref={tabIndicatorRef}
              aria-hidden="true"
              className="dt-sliding-pill top-1 z-0 h-[calc(100%-8px)] rounded-pill bg-primary shadow-sm"
              style={{ opacity: 0 }}
            />
            {detailTabs.map((tab, idx) => {
              const isSelected = activeDetailTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`pdp-tab-${tab.id}`}
                  ref={(el) => {
                    registerTabItem(tab.id)(el);
                    registerTabButton(tab.id)(el);
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`pdp-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => selectTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, idx)}
                  className={`relative z-10 min-h-[38px] rounded-pill px-4 text-xs font-semibold transition-colors sm:text-sm ${
                    isSelected ? 'text-white' : 'text-text-muted hover:text-text'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-text-muted md:hidden">Swipe panel to switch</span>
        </div>

        <div ref={panelRef} {...swipeHandlers} className="touch-pan-y">
          {activeDetailTab === 'specs' ? (
            <div
              id="pdp-panel-specs"
              role="tabpanel"
              aria-labelledby="pdp-tab-specs"
              className="space-y-4"
            >
              <h2 data-scroll-heading className="font-heading text-2xl font-bold text-text">
                Technical Specifications
              </h2>
              <SpecsTable specs={product.specifications || product.specs} />
            </div>
          ) : (
            <div
              id="pdp-panel-reviews"
              role="tabpanel"
              aria-labelledby="pdp-tab-reviews"
              className="space-y-4"
            >
              <h2 data-scroll-heading className="font-heading text-2xl font-bold text-text">
                Customer reviews
              </h2>
              <ReviewList reviews={reviews} summary={reviewSummary} />
            </div>
          )}
        </div>
      </section>

      {/* Keep Exploring & More to consider Carousels */}
      <ProductCarousel
        title="Keep Exploring"
        subtitle={`More ${product.category.toLowerCase()} options from our catalog`}
        products={keepExploring}
      />

      <ProductCarousel
        title="More to consider"
        subtitle="Pair your setup with complementary peripherals"
        products={moreToConsider}
      />
    </div>
  );
}
