/**
 * @file src/views/components/listing/filter-sidebar.view.jsx
 * @description Sidebar filter groups for NPR price ranges, brands, categories, and stock availability, with collapsible icon-only desktop rail and hover tooltips.
 * @layer View
 * @usedBy ProductListingPage and MobileFilterSheetView.
 */

import {
  Banknote,
  CheckCircle2,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Tag,
} from 'lucide-react';
import { useState } from 'react';
import { PRICE_FILTER_RANGES } from '../../../constants/app-config.constant.js';
import { AccordionPanel } from '../common/accordion-panel.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const COLLAPSED_LIST_LIMIT = 6;

/**
 * Renders reusable checkbox filter sections or a collapsed icon-only filter rail on desktop.
 * @param {object} props - Filter sidebar props.
 * @param {object} props.filters - Active filter state from ProductFilterController.
 * @param {Array<import('../../../models/category.model.js').Brand>} props.brands - Available brands.
 * @param {Array<import('../../../models/category.model.js').Category>} props.categories - Available categories.
 * @param {boolean} [props.hideCategories=false] - Hides category group on category-scoped routes.
 * @param {boolean} [props.hideBrands=false] - Hides brand group on brand-scoped routes.
 * @param {(key: string, value: string) => void} props.onToggleFilter - Toggles a filter value.
 * @param {() => void} props.onClearFilters - Resets all active filters.
 * @param {number} props.activeFilterCount - Number of active filters.
 * @param {boolean} [props.collapsible=false] - Enables desktop collapse toggle button.
 * @param {boolean} [props.isCollapsed=false] - Renders icon-only rail when true.
 * @param {() => void} [props.onToggleCollapse] - Toggles collapsed rail state.
 * @returns {JSX.Element} Filter sidebar form.
 */
export function FilterSidebar({
  filters,
  brands,
  categories,
  hideCategories = false,
  hideBrands = false,
  onToggleFilter,
  onClearFilters,
  activeFilterCount,
  collapsible = false,
  isCollapsed = false,
  onToggleCollapse,
}) {
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);

  const baseBrands = brands.slice(0, COLLAPSED_LIST_LIMIT);
  const extraBrands = brands.slice(COLLAPSED_LIST_LIMIT);
  const baseCategories = categories.slice(0, COLLAPSED_LIST_LIMIT);
  const extraCategories = categories.slice(COLLAPSED_LIST_LIMIT);

  const railGroups = [
    {
      id: 'price',
      label: 'Price (NPR)',
      icon: Banknote,
      count: filters.priceRanges.length,
    },
    {
      id: 'availability',
      label: 'Availability',
      icon: CheckCircle2,
      count: filters.availability.length,
    },
    ...(!hideBrands
      ? [{ id: 'brand', label: 'Brand', icon: Tag, count: filters.brands.length }]
      : []),
    ...(!hideCategories
      ? [{ id: 'category', label: 'Category', icon: Layers, count: filters.categories.length }]
      : []),
  ];

  if (collapsible && isCollapsed) {
    return (
      <div
        data-rail-collapsed="true"
        className="flex flex-col items-center gap-2.5 py-1"
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded="false"
          aria-label="Expand filters sidebar"
          className="dt-rail-item flex h-10 w-10 items-center justify-center rounded-control border border-border bg-surface-2 text-text transition-colors hover:border-primary/50 hover:text-primary-text"
        >
          <Icon icon={PanelLeftOpen} size="default" />
          <span
            role="tooltip"
            className="dt-rail-tooltip rounded-control border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-lg"
          >
            Expand filters
          </span>
        </button>

        <div className="my-1 h-px w-7 bg-border" aria-hidden="true" />

        {railGroups.map((group) => (
          <button
            key={group.id}
            type="button"
            onClick={onToggleCollapse}
            aria-label={`${group.label}${group.count > 0 ? ` (${group.count} active)` : ''}`}
            className={`dt-rail-item relative flex h-10 w-10 items-center justify-center rounded-control border transition-colors ${
              group.count > 0
                ? 'border-primary/50 bg-primary/15 text-primary-text'
                : 'border-transparent bg-surface-2/60 text-text-muted hover:border-border hover:text-text'
            }`}
          >
            <Icon icon={group.icon} size="default" />
            {group.count > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary"
              />
            )}
            <span
              role="tooltip"
              className="dt-rail-tooltip rounded-control border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-lg"
            >
              {group.label}
              {group.count > 0 ? ` (${group.count})` : ''}
            </span>
          </button>
        ))}

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onClearFilters}
            aria-label="Clear filters"
            className="dt-rail-item mt-1 flex h-10 w-10 items-center justify-center rounded-control border border-danger/40 bg-danger/10 text-danger-text transition-colors hover:bg-danger hover:text-white"
          >
            <Icon icon={RotateCcw} size="dense" />
            <span
              role="tooltip"
              className="dt-rail-tooltip rounded-control border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-lg"
            >
              Clear filters ({activeFilterCount})
            </span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-heading text-base font-bold text-text">Filters</h2>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={onClearFilters}>
              Clear
            </Button>
          )}
        </div>
        {collapsible && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded="true"
            aria-label="Collapse filters sidebar"
            title="Collapse sidebar"
            className="hidden h-8 w-8 items-center justify-center rounded-control border border-border bg-surface-2 text-text-muted transition-colors hover:border-primary/40 hover:text-text lg:inline-flex"
          >
            <Icon icon={PanelLeftClose} size="dense" />
          </button>
        )}
      </div>

      {/* Price Range (NPR) */}
      <fieldset className="space-y-2.5 border-t border-border pt-4">
        <legend className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Price (NPR)
        </legend>
        {PRICE_FILTER_RANGES.map((range) => (
          <label
            key={range.id}
            className="flex cursor-pointer items-center gap-2.5 text-sm text-text"
          >
            <input
              type="checkbox"
              checked={filters.priceRanges.includes(range.id)}
              onChange={() => onToggleFilter('price', range.id)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>{range.label}</span>
          </label>
        ))}
      </fieldset>

      {/* Availability */}
      <fieldset className="space-y-2.5 border-t border-border pt-4">
        <legend className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Availability
        </legend>
        {[
          { id: 'in-stock', label: 'In stock' },
          { id: 'sold-out', label: 'Sold out' },
        ].map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-center gap-2.5 text-sm text-text"
          >
            <input
              type="checkbox"
              checked={filters.availability.includes(option.id)}
              onChange={() => onToggleFilter('availability', option.id)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>

      {/* Brands */}
      {!hideBrands && (
        <fieldset className="space-y-2.5 border-t border-border pt-4">
          <legend className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Brand
          </legend>
          {baseBrands.map((brand) => (
            <label
              key={brand.id}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-text"
            >
              <input
                type="checkbox"
                checked={filters.brands.includes(brand.slug)}
                onChange={() => onToggleFilter('brand', brand.slug)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>{brand.name}</span>
            </label>
          ))}
          {extraBrands.length > 0 && (
            <>
              <AccordionPanel id="filter-more-brands-panel" isOpen={showAllBrands}>
                <div className="space-y-2.5 pt-1">
                  {extraBrands.map((brand) => (
                    <label
                      key={brand.id}
                      className="flex cursor-pointer items-center gap-2.5 text-sm text-text"
                    >
                      <input
                        type="checkbox"
                        checked={filters.brands.includes(brand.slug)}
                        onChange={() => onToggleFilter('brand', brand.slug)}
                        className="h-4 w-4 rounded border-border accent-primary"
                      />
                      <span>{brand.name}</span>
                    </label>
                  ))}
                </div>
              </AccordionPanel>
              <button
                type="button"
                aria-expanded={showAllBrands}
                aria-controls="filter-more-brands-panel"
                onClick={() => setShowAllBrands((prev) => !prev)}
                className="dt-link-pill -ml-3 px-3 py-1 text-xs text-primary-text"
              >
                {showAllBrands ? 'Show fewer brands' : `Show more (${extraBrands.length})`}
              </button>
            </>
          )}
        </fieldset>
      )}

      {/* Categories */}
      {!hideCategories && (
        <fieldset className="space-y-2.5 border-t border-border pt-4">
          <legend className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Category
          </legend>
          {baseCategories.map((category) => (
            <label
              key={category.id}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-text"
            >
              <input
                type="checkbox"
                checked={filters.categories.includes(category.slug)}
                onChange={() => onToggleFilter('category', category.slug)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span>{category.name}</span>
            </label>
          ))}
          {extraCategories.length > 0 && (
            <>
              <AccordionPanel id="filter-more-categories-panel" isOpen={showAllCategories}>
                <div className="space-y-2.5 pt-1">
                  {extraCategories.map((category) => (
                    <label
                      key={category.id}
                      className="flex cursor-pointer items-center gap-2.5 text-sm text-text"
                    >
                      <input
                        type="checkbox"
                        checked={filters.categories.includes(category.slug)}
                        onChange={() => onToggleFilter('category', category.slug)}
                        className="h-4 w-4 rounded border-border accent-primary"
                      />
                      <span>{category.name}</span>
                    </label>
                  ))}
                </div>
              </AccordionPanel>
              <button
                type="button"
                aria-expanded={showAllCategories}
                aria-controls="filter-more-categories-panel"
                onClick={() => setShowAllCategories((prev) => !prev)}
                className="dt-link-pill -ml-3 px-3 py-1 text-xs text-primary-text"
              >
                {showAllCategories
                  ? 'Show fewer categories'
                  : `Show more (${extraCategories.length})`}
              </button>
            </>
          )}
        </fieldset>
      )}
    </div>
  );
}
