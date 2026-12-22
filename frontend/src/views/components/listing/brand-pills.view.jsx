/**
 * @file src/views/components/listing/brand-pills.view.jsx
 * @description Horizontal scrollable quick brand filter chips with scroll snap, dynamic fade edges, auto-centering, and hidden scrollbar.
 * @layer View
 * @usedBy ProductListingPage.
 */

import { useChipScroller } from '../../../controllers/use-chip-scroller.controller.js';

/**
 * Renders horizontal quick-select brand chips with scroll snap and centered active selection.
 * @param {object} props - Component props.
 * @param {Array<import('../../../models/category.model.js').Brand>} props.brands - Brand list.
 * @param {string[]} props.selectedBrands - Currently active brand slugs.
 * @param {(brandSlug: string) => void} props.onSelectBrand - Click handler.
 * @returns {JSX.Element} Quick brand filter bar.
 */
export function BrandPills({ brands, selectedBrands, onSelectBrand }) {
  const activeKey = selectedBrands.length === 0 ? 'all' : selectedBrands[0];
  const { scrollerRef, registerChip, canScrollLeft, canScrollRight } = useChipScroller(activeKey);

  return (
    <div
      ref={scrollerRef}
      data-fade-left={canScrollLeft ? 'true' : 'false'}
      data-fade-right={canScrollRight ? 'true' : 'false'}
      className="dt-chip-scroller flex gap-2 overflow-x-auto pb-1.5"
      aria-label="Quick brand filters"
    >
      <button
        ref={registerChip('all')}
        type="button"
        onClick={() => onSelectBrand('all')}
        className={`dt-chip-item min-h-[38px] shrink-0 rounded-pill border px-3.5 text-xs font-semibold ${
          selectedBrands.length === 0
            ? 'border-primary bg-primary text-white'
            : 'border-border bg-surface text-text-muted hover:border-primary/50 hover:text-text'
        }`}
      >
        All Brands
      </button>
      {brands.map((brand) => {
        const active = selectedBrands.includes(brand.slug);
        return (
          <button
            key={brand.id}
            ref={registerChip(brand.slug)}
            type="button"
            onClick={() => onSelectBrand(brand.slug)}
            className={`dt-chip-item min-h-[38px] shrink-0 rounded-pill border px-3.5 text-xs font-medium ${
              active
                ? 'border-primary bg-primary text-white'
                : 'border-border bg-surface text-text-muted hover:border-primary/50 hover:text-text'
            }`}
          >
            {brand.name}
          </button>
        );
      })}
    </div>
  );
}
