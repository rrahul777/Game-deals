/**
 * @file src/views/components/sections/new-arrivals.section.jsx
 * @description Home page New Arrivals showcase with snap-centered chip scroller category bar, horizontal compact card track, worm pagination, and async states.
 * @layer View
 * @usedBy HomePage.
 */

import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useNewArrivalsController } from '../../../controllers/new-arrivals.controller.js';
import { useChipScroller } from '../../../controllers/use-chip-scroller.controller.js';
import { useWormPagination } from '../../../controllers/use-worm-pagination.controller.js';
import { ErrorRetry } from '../common/error-retry.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { Reveal } from '../common/reveal.view.jsx';
import { ProductGridSkeleton } from '../common/skeleton.view.jsx';
import { WormPagination } from '../common/worm-pagination.view.jsx';
import { ProductCard } from '../product/product-card.view.jsx';

/**
 * Scrolls a horizontal container smoothly by step pixels.
 * @param {import('react').MutableRefObject<HTMLElement|null>} containerRef - Scroll container ref.
 * @param {number} delta - Signed scroll pixel delta.
 * @returns {void}
 */
function scrollTrack(containerRef, delta) {
  const el = containerRef.current;
  if (!el) return;
  el.scrollBy({ left: delta, behavior: 'smooth' });
}

/**
 * Renders the Home page New Arrivals container with chip scroller tabs and worm pagination.
 * @returns {JSX.Element} New Arrivals section.
 */
export function NewArrivalsSection() {
  const tabsRef = useRef(null);
  const cardsTrackRef = useRef(null);

  const { selectedCategory, categoryOptions, products, isLoading, error, selectCategory, retry } =
    useNewArrivalsController();
  const shelfProducts = products.slice(0, 12);

  const { registerChip, canScrollLeft, canScrollRight } = useChipScroller(selectedCategory, {
    externalRef: tabsRef,
  });
  const { activeIndex, totalDots, wormPillRef, scrollToDot } = useWormPagination({
    trackRef: cardsTrackRef,
    itemCount: shelfProducts.length,
  });

  return (
    <section id="new-arrivals" className="py-10 md:py-14">
      <div className="dt-container">
        <div className="space-y-5 rounded-[24px] border border-border bg-surface-2/85 p-5 sm:p-7 dark:bg-surface/90">
          {/* Top Header + Filter Tabs */}
          <Reveal index={0} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-signal-text">
                  Fresh Drops
                </p>
                <h2
                  data-scroll-heading
                  className="mt-0.5 font-heading text-2xl font-bold text-text sm:text-3xl"
                >
                  New Arrivals
                </h2>
              </div>

              <Link to={ROUTE_PATHS.PRODUCTS} className="dt-link-pill text-primary-text">
                View all gear
                <Icon icon={ArrowRight} size="dense" />
              </Link>
            </div>

            {/* Horizontal Category Filter Chip Scroller + Scroll Arrows (Desktop md+) */}
            <div className="flex items-center gap-2">
              <div
                ref={tabsRef}
                role="tablist"
                aria-label="Filter new arrivals by category"
                data-fade-left={canScrollLeft ? 'true' : 'false'}
                data-fade-right={canScrollRight ? 'true' : 'false'}
                className="dt-chip-scroller flex min-w-0 flex-1 touch-pan-x items-center gap-2 overflow-x-auto pb-1 scroll-smooth"
              >
                {categoryOptions.map((pill) => {
                  const active = selectedCategory === pill.slug;
                  return (
                    <button
                      key={pill.slug}
                      ref={registerChip(pill.slug)}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => selectCategory(pill.slug)}
                      className={`dt-chip-item min-h-[38px] shrink-0 rounded-pill border px-4 text-sm font-medium ${
                        active
                          ? 'border-primary bg-primary text-white shadow-sm'
                          : 'border-border bg-surface text-text-muted hover:border-border hover:bg-text/[0.08] dark:hover:bg-white/[0.1] hover:text-text'
                      }`}
                    >
                      {pill.name}
                    </button>
                  );
                })}
              </div>

              <div className="hidden shrink-0 items-center gap-1.5 md:flex">
                <button
                  type="button"
                  onClick={() => scrollTrack(tabsRef, -240)}
                  aria-label="Scroll categories left"
                  className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-primary/60 bg-surface text-text shadow-md transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
                >
                  <Icon icon={ChevronLeft} size="dense" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrack(tabsRef, 240)}
                  aria-label="Scroll categories right"
                  className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-primary/60 bg-surface text-text shadow-md transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
                >
                  <Icon icon={ChevronRight} size="dense" />
                </button>
              </div>
            </div>
          </Reveal>

          {/* Product Shelf / States */}
          <Reveal index={1}>
            {isLoading ? (
              <ProductGridSkeleton count={4} />
            ) : error ? (
              <ErrorRetry message={error} onRetry={retry} />
            ) : products.length === 0 ? (
              <div className="dt-card p-8 text-center text-sm text-text-muted">
                No new arrivals in this category yet. Check back soon or explore All Gear.
              </div>
            ) : (
              <div>
                <div className="relative md:px-3">
                  <button
                    type="button"
                    onClick={() => scrollTrack(cardsTrackRef, -480)}
                    aria-label="Scroll new arrivals left"
                    className="hidden md:flex absolute -left-2 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary/70 bg-surface text-text shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
                  >
                    <Icon icon={ChevronLeft} size="default" />
                  </button>

                  <div
                    ref={cardsTrackRef}
                    className="dt-thin-scroll flex snap-x snap-proximity gap-4 overflow-x-auto scroll-smooth px-0 py-1 touch-pan-x md:px-2"
                  >
                    {shelfProducts.map((product) => (
                      <div
                        key={product.id}
                        data-scroll-card
                        className="w-[220px] shrink-0 snap-start sm:w-[235px]"
                      >
                        <ProductCard product={product} />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => scrollTrack(cardsTrackRef, 480)}
                    aria-label="Scroll new arrivals right"
                    className="hidden md:flex absolute -right-2 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary/70 bg-surface text-text shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
                  >
                    <Icon icon={ChevronRight} size="default" />
                  </button>
                </div>

                <WormPagination
                  totalDots={totalDots}
                  activeIndex={activeIndex}
                  wormPillRef={wormPillRef}
                  onSelectDot={scrollToDot}
                  label="New arrivals pagination"
                />
              </div>
            )}
          </Reveal>
        </div>
      </div>
    </section>
  );
}
