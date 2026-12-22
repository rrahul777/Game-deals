/**
 * @file src/views/components/product/product-carousel.view.jsx
 * @description Horizontal scrollable product carousel for Keep Exploring and More to Consider sections with scroll-synced worm pagination.
 * @layer View
 * @usedBy ProductDetailPage.
 */

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { useWormPagination } from '../../../controllers/use-worm-pagination.controller.js';
import { Icon } from '../common/icon.view.jsx';
import { WormPagination } from '../common/worm-pagination.view.jsx';
import { ProductCard } from './product-card.view.jsx';

/**
 * Renders a titled horizontal product carousel with high-contrast visible scroll buttons and worm dot pagination.
 * @param {{ title: string, subtitle?: string, products: Array<import('../../../models/product.model.js').Product> }} props - Carousel props.
 * @returns {JSX.Element|null} Carousel section or null if empty.
 */
export function ProductCarousel({ title, subtitle = '', products = [] }) {
  const trackRef = useRef(null);
  const { activeIndex, totalDots, wormPillRef, scrollToDot } = useWormPagination({
    trackRef,
    itemCount: products.length,
  });

  if (!products.length) return null;

  const scrollTrack = (direction) => {
    if (!trackRef.current) return;
    trackRef.current.scrollBy({ left: direction * 460, behavior: 'smooth' });
  };

  return (
    <section className="space-y-5">
      <div>
        <h2 data-scroll-heading className="font-heading text-2xl font-bold text-text">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-sm text-text-muted">{subtitle}</p>}
      </div>

      <div className="relative md:px-3">
        <button
          type="button"
          onClick={() => scrollTrack(-1)}
          aria-label={`Scroll ${title} left`}
          className="hidden md:flex absolute -left-1 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary/70 bg-surface text-text shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
        >
          <Icon icon={ChevronLeft} size="default" />
        </button>

        <div
          ref={trackRef}
          className="dt-thin-scroll flex snap-x snap-proximity gap-4 overflow-x-auto scroll-smooth px-0 py-1 touch-pan-x md:px-2"
        >
          {products.map((item) => (
            <div
              key={item.id}
              data-scroll-card
              className="w-[220px] shrink-0 snap-start sm:w-[235px]"
            >
              <ProductCard product={item} />
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollTrack(1)}
          aria-label={`Scroll ${title} right`}
          className="hidden md:flex absolute -right-1 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary/70 bg-surface text-text shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
        >
          <Icon icon={ChevronRight} size="default" />
        </button>
      </div>

      <WormPagination
        totalDots={totalDots}
        activeIndex={activeIndex}
        wormPillRef={wormPillRef}
        onSelectDot={scrollToDot}
        label={`${title} pagination`}
      />
    </section>
  );
}
