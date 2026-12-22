/**
 * @file src/views/components/listing/empty-results.view.jsx
 * @description Friendly empty catalog state shown when active filters match zero products.
 * @layer View
 * @usedBy ProductListingPage.
 */

import { ArrowRight, RotateCcw, SearchX, SlidersHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buildBrandRoute, buildCategoryRoute } from '../../../constants/route-paths.constant.js';
import { Button } from '../common/button.view.jsx';
import { GameDealsText } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const CATEGORY_PLURALS = {
  keyboard: 'Keyboards',
  mouse: 'Gaming Mice',
  monitor: 'Monitors',
  'monitor-mount': 'Monitor Mounts',
  headphones: 'Headphones',
  mousepads: 'Mousepads',
  cable: 'Cables',
  camera: 'Cameras',
  chargers: 'Chargers',
  controller: 'Controllers',
  earbuds: 'Earbuds',
  'power-bank': 'Power Banks',
  speaker: 'Speakers',
  switches: 'Switches',
  accessories: 'Accessories',
  earphones: 'Earphones',
  microphone: 'Microphones',
  projector: 'Projectors',
  'racing-wheel': 'Racing Wheels',
  'studio-controller': 'Studio Controllers',
};

/**
 * Returns a natural plural display label for a category.
 * @param {{ slug?: string, name?: string }|null|undefined} category - Category object.
 * @returns {string} Plural category label.
 */
function formatCategoryPlural(category) {
  if (!category) return 'items';
  return CATEGORY_PLURALS[category.slug] || category.name || 'items';
}

/**
 * Joins a list of labels in natural English ("A, B, and C").
 * @param {string[]} list - Display names.
 * @returns {string} Joined string.
 */
function formatNameList(list) {
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}`;
}

/**
 * Renders an informative, filter-aware empty state card with quick filter switch actions.
 * @param {object} props - Empty results props.
 * @param {() => void} props.onClearFilters - Resets all URL filters.
 * @param {(paramKey: string) => void} [props.onClearFilterKey] - Resets a single filter key ('brand' | 'category' | 'price' | 'availability' | 'q').
 * @param {object|null} [props.activeCategoryMeta] - Locked category when on /:category.
 * @param {object|null} [props.activeBrandMeta] - Locked brand when on /brands/:brand.
 * @param {object} [props.filters] - Active filters object from ProductFilterController.
 * @param {Array<object>} [props.brands=[]] - Full brand metadata list.
 * @param {Array<object>} [props.categories=[]] - Full category metadata list.
 * @param {Array<object>} [props.allProducts=[]] - Unfiltered catalog products.
 * @returns {JSX.Element} Empty state card.
 */
export function EmptyResults({
  onClearFilters,
  onClearFilterKey,
  activeCategoryMeta = null,
  activeBrandMeta = null,
  filters = {},
  brands = [],
  categories = [],
  allProducts = [],
}) {
  const brandMap = new Map(brands.map((b) => [b.slug, b]));
  const categoryMap = new Map(categories.map((c) => [c.slug, c]));

  const selectedBrandSlugs = filters.brands || [];
  const selectedCategorySlugs = filters.categories || [];
  const selectedBrands = selectedBrandSlugs.map((s) => brandMap.get(s)).filter(Boolean);
  const selectedCategories = selectedCategorySlugs.map((s) => categoryMap.get(s)).filter(Boolean);

  const singleBrand = activeBrandMeta || (selectedBrands.length === 1 ? selectedBrands[0] : null);
  const singleCategory =
    activeCategoryMeta || (selectedCategories.length === 1 ? selectedCategories[0] : null);

  const hasBrandAndCategoryMismatch = selectedBrands.length > 0 && selectedCategories.length > 0;

  let heading = 'No products match these filters. Try another selection.';
  let detail = (
    <>
      Reset or change your filter selection to explore <GameDealsText /> hardware.
    </>
  );

  if (filters.query) {
    heading = `No gear matched "${filters.query}"`;
    detail = 'Check the spelling, try another keyword, or adjust your active filters.';
  } else if (hasBrandAndCategoryMismatch) {
    const brandNamesText = formatNameList(selectedBrands.map((b) => b.name));
    const catPluralText =
      selectedCategories.length === 1
        ? formatCategoryPlural(selectedCategories[0])
        : formatNameList(selectedCategories.map((c) => formatCategoryPlural(c)));

    heading = `${brandNamesText} ${selectedBrands.length === 1 ? 'has' : 'have'} no ${catPluralText} right now`;

    const carriedCats = singleBrand
      ? Array.from(
          new Set(
            allProducts
              .filter((p) => p.brandSlug === singleBrand.slug)
              .map((p) => p.category)
              .filter(Boolean)
          )
        )
      : [];

    const availableBrandsForCategory = singleCategory
      ? Array.from(
          new Set(
            allProducts
              .filter((p) => p.categorySlug === singleCategory.slug)
              .map((p) => p.brand)
              .filter(Boolean)
          )
        )
      : [];

    if (singleBrand && carriedCats.length > 0 && availableBrandsForCategory.length > 0) {
      detail = `${singleBrand.name} currently carries ${formatNameList(carriedCats)}. Try ${formatNameList(availableBrandsForCategory)} for ${catPluralText}, or switch your filter below.`;
    } else if (singleBrand && carriedCats.length > 0) {
      detail = `${singleBrand.name} currently carries ${formatNameList(carriedCats)}. Switch categories or clear filters to keep browsing.`;
    } else if (availableBrandsForCategory.length > 0) {
      detail = `Available brands for ${catPluralText}: ${formatNameList(availableBrandsForCategory)}.`;
    }
  } else if (
    singleCategory &&
    (filters.priceRanges?.length > 0 || filters.availability?.length > 0)
  ) {
    heading = `No ${formatCategoryPlural(singleCategory)} match the selected price or stock filter`;
    detail = 'Try adjusting the NPR price range or availability checkboxes on the left.';
  } else if (singleBrand && (filters.priceRanges?.length > 0 || filters.availability?.length > 0)) {
    heading = `No ${singleBrand.name} items match the selected price or stock filter`;
    detail =
      'Try clearing the price bracket or availability filter to see all items from this brand.';
  }

  const singleBrandCount = singleBrand
    ? allProducts.filter((p) => p.brandSlug === singleBrand.slug).length
    : 0;
  const singleCategoryCount = singleCategory
    ? allProducts.filter((p) => p.categorySlug === singleCategory.slug).length
    : 0;

  return (
    <div className="dt-card flex flex-col items-center justify-center gap-4 p-8 text-center sm:p-12">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 text-primary">
        <Icon icon={SearchX} size="tab" />
      </div>
      <div className="max-w-lg space-y-1.5">
        <h3 className="font-heading text-lg font-bold text-text sm:text-xl">{heading}</h3>
        <p className="text-sm leading-relaxed text-text-muted">{detail}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {!activeBrandMeta && selectedBrands.length > 0 && onClearFilterKey && (
          <Button variant="primary" size="sm" onClick={() => onClearFilterKey('brand')}>
            <Icon icon={SlidersHorizontal} size="dense" />
            {singleCategory
              ? `Show all ${formatCategoryPlural(singleCategory)}`
              : 'Change brand filter'}
          </Button>
        )}

        {!activeCategoryMeta && selectedCategories.length > 0 && onClearFilterKey && (
          <Button variant="primary" size="sm" onClick={() => onClearFilterKey('category')}>
            <Icon icon={SlidersHorizontal} size="dense" />
            {singleBrand ? `Show all ${singleBrand.name} gear` : 'Change category filter'}
          </Button>
        )}

        {!activeBrandMeta && singleBrand && singleBrandCount > 0 && (
          <Link to={buildBrandRoute(singleBrand.slug)}>
            <Button variant="secondary" size="sm">
              View all {singleBrand.name} ({singleBrandCount})
              <Icon icon={ArrowRight} size="dense" />
            </Button>
          </Link>
        )}

        {!activeCategoryMeta && singleCategory && singleCategoryCount > 0 && (
          <Link to={buildCategoryRoute(singleCategory.slug)}>
            <Button variant="secondary" size="sm">
              Browse {formatCategoryPlural(singleCategory)} ({singleCategoryCount})
              <Icon icon={ArrowRight} size="dense" />
            </Button>
          </Link>
        )}

        <Button variant="secondary" size="sm" onClick={onClearFilters}>
          <Icon icon={RotateCcw} size="dense" />
          Clear filters
        </Button>
      </div>
    </div>
  );
}
