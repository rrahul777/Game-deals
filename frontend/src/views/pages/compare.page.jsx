/**
 * @file src/views/pages/compare.page.jsx
 * @description Side-by-side gear comparison page (/compare) with sliding category indicator, AccordionPanel 3rd slot, popping badges, and row transitions.
 * @layer View
 * @usedBy AppRoutes.
 */

import { Plus, RotateCcw, Star, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS, buildProductRoute } from '../../constants/route-paths.constant.js';
import {
  buildCompareSpecRows,
  computeBestCompareMetrics,
  useCompareController,
} from '../../controllers/compare.controller.js';
import { useSlidingIndicator } from '../../controllers/use-sliding-indicator.controller.js';
import { getProductImage, isProductInStock } from '../../models/product.model.js';
import { formatPrice } from '../../utils/format-price.util.js';
import { AccordionPanel } from '../components/common/accordion-panel.view.jsx';
import { Badge } from '../components/common/badge.view.jsx';
import { Button } from '../components/common/button.view.jsx';
import { Icon } from '../components/common/icon.view.jsx';
import { ProductVisual } from '../components/common/product-visual.view.jsx';

/**
 * Renders a single comparison slot selector and selected product preview.
 * @param {object} props - Slot props.
 * @returns {JSX.Element} Slot card.
 */
function CompareSlotCard({
  idx,
  currentId,
  product,
  availableProducts,
  selectedProductIds,
  onSelectProduct,
}) {
  return (
    <div className="dt-card h-full space-y-4 p-4">
      <div>
        <label
          htmlFor={`compare-slot-${idx}`}
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-muted"
        >
          Product {idx + 1}
        </label>
        <select
          id={`compare-slot-${idx}`}
          value={currentId}
          onChange={(e) => onSelectProduct(idx, e.target.value)}
          className="min-h-[42px] w-full rounded-control border border-border bg-surface-2 px-3 text-sm text-text"
        >
          <option value="">Choose a product...</option>
          {availableProducts.map((opt) => (
            <option
              key={opt.id}
              value={opt.id}
              disabled={selectedProductIds.includes(opt.id) && opt.id !== currentId}
            >
              {opt.name} ({formatPrice(opt.price)})
            </option>
          ))}
        </select>
      </div>

      {product && (
        <div className="dt-hero-rise space-y-3">
          <Link to={buildProductRoute(product.categorySlug, product.slug)}>
            <ProductVisual
              visualTheme={product.visualTheme}
              categorySlug={product.categorySlug}
              brand={product.brand}
              image={getProductImage(product)}
              imageFit={product.imageFit}
              alt={product.name}
              className="aspect-[4/3] w-full rounded-xl border border-border"
            />
          </Link>
          <div>
            <Link
              to={buildProductRoute(product.categorySlug, product.slug)}
              className="font-heading text-base font-bold text-text hover:text-primary-text"
            >
              {product.name}
            </Link>
            <p className="text-xs text-text-muted">{product.brand}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Renders the same-category 2-to-3 product comparison tool.
 * @returns {JSX.Element} Compare gear page view.
 */
export function ComparePage() {
  const selectedCategorySlug = useCompareController((s) => s.selectedCategorySlug);
  const selectedProductIds = useCompareController((s) => s.selectedProductIds);
  const slotCount = useCompareController((s) => s.slotCount);
  const onlyDifferences = useCompareController((s) => s.onlyDifferences);
  const selectCategory = useCompareController((s) => s.selectCategory);
  const setSlotProduct = useCompareController((s) => s.setSlotProduct);
  const enableThirdSlot = useCompareController((s) => s.enableThirdSlot);
  const toggleOnlyDifferences = useCompareController((s) => s.toggleOnlyDifferences);
  const clearCompare = useCompareController((s) => s.clearCompare);
  const getComparableCategories = useCompareController((s) => s.getComparableCategories);
  const getAvailableProducts = useCompareController((s) => s.getAvailableProducts);

  const {
    containerRef: catStripRef,
    indicatorRef: catIndicatorRef,
    registerItem: registerCatItem,
  } = useSlidingIndicator(selectedCategorySlug);

  const comparableCategories = getComparableCategories();
  const availableProducts = getAvailableProducts();

  const selectedProducts = selectedProductIds
    .map((id) => availableProducts.find((p) => p.id === id))
    .filter(Boolean);

  const bestMetrics = computeBestCompareMetrics(selectedProducts);
  const specRows = buildCompareSpecRows(selectedProducts, onlyDifferences);

  return (
    <div className="dt-container space-y-8 py-8 md:py-12">
      <div className="space-y-2 border-b border-border pb-6">
        <nav aria-label="Breadcrumb" className="text-xs text-text-muted">
          <Link to={ROUTE_PATHS.HOME} className="hover:text-text">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="text-text">Compare gear</span>
        </nav>
        <h1 className="font-heading text-3xl font-bold text-text md:text-4xl">Compare gear</h1>
        <p className="max-w-2xl text-sm text-text-muted">
          Compare up to 3 products in the same category side by side. Prices are in Nepalese Rupees
          (NPR). Best price and rating values are highlighted automatically.
        </p>
      </div>

      {/* Category Pills with Sliding Active Indicator */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Category</p>
        <div ref={catStripRef} className="dt-thin-scroll relative flex gap-2 overflow-x-auto pb-2">
          <span
            ref={catIndicatorRef}
            aria-hidden="true"
            className="dt-sliding-pill top-0 z-0 h-[40px] rounded-pill bg-primary shadow-violet-glow"
            style={{ opacity: 0 }}
          />
          {comparableCategories.map((cat) => {
            const active = cat.slug === selectedCategorySlug;
            return (
              <button
                key={cat.id}
                ref={registerCatItem(cat.slug)}
                type="button"
                onClick={() => selectCategory(cat.slug)}
                className={`relative z-10 min-h-[40px] shrink-0 rounded-pill border px-4 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-transparent text-white'
                    : 'border-border bg-surface text-text-muted hover:border-primary/50 hover:text-text'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-mono text-xs text-text-muted">
            {selectedProducts.length} of {slotCount} products selected
          </span>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-text">
            <input
              type="checkbox"
              checked={onlyDifferences}
              onChange={toggleOnlyDifferences}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            Only differences
          </label>
        </div>

        <div className="flex items-center gap-2">
          {slotCount < 3 && (
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={slotCount === 3}
              aria-controls="compare-third-slot-panel"
              onClick={enableThirdSlot}
            >
              <Icon icon={Plus} size={14} />
              Add third product
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={clearCompare}>
            <Icon icon={RotateCcw} size={14} />
            Clear all
          </Button>
        </div>
      </div>

      {/* Product Selector Slots (Slots 1-2 + AccordionPanel Slot 3) */}
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((idx) => {
            const currentId = selectedProductIds[idx] || '';
            const product = availableProducts.find((p) => p.id === currentId);
            return (
              <CompareSlotCard
                key={idx}
                idx={idx}
                currentId={currentId}
                product={product}
                availableProducts={availableProducts}
                selectedProductIds={selectedProductIds}
                onSelectProduct={setSlotProduct}
              />
            );
          })}
        </div>

        <AccordionPanel id="compare-third-slot-panel" isOpen={slotCount === 3}>
          <div className="pt-1">
            <CompareSlotCard
              idx={2}
              currentId={selectedProductIds[2] || ''}
              product={availableProducts.find((p) => p.id === (selectedProductIds[2] || ''))}
              availableProducts={availableProducts}
              selectedProductIds={selectedProductIds}
              onSelectProduct={setSlotProduct}
            />
          </div>
        </AccordionPanel>
      </div>

      {/* Comparison Matrix */}
      {selectedProducts.length >= 2 ? (
        <div className="dt-card overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-2/60">
                <th className="w-48 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Specification
                </th>
                {selectedProducts.map((product) => (
                  <th
                    key={product.id}
                    className="px-4 py-3 font-heading text-sm font-bold text-text"
                  >
                    {product.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody key={onlyDifferences ? 'diff-only' : 'all-rows'}>
              {/* Price Row (Lowest Highlighted) */}
              <tr className="border-b border-border/60">
                <th scope="row" className="px-4 py-3 font-medium text-text-muted">
                  Price (NPR)
                </th>
                {selectedProducts.map((product) => {
                  const isBestPrice = product.price === bestMetrics.lowestPrice;
                  return (
                    <td key={product.id} className="px-4 py-3 font-mono font-bold">
                      <span className={isBestPrice ? 'text-success-text' : 'text-text'}>
                        {formatPrice(product.price)}
                      </span>
                      {isBestPrice && (
                        <Badge tone="success" className="dt-check-pop ml-2">
                          Best Value
                        </Badge>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Rating Row (Highest Highlighted) */}
              <tr className="border-b border-border/60 bg-surface-2/30">
                <th scope="row" className="px-4 py-3 font-medium text-text-muted">
                  Customer Rating
                </th>
                {selectedProducts.map((product) => {
                  const isTopRated = product.rating === bestMetrics.highestRating;
                  return (
                    <td key={product.id} className="px-4 py-3 font-mono">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isTopRated ? 'text-signal-text' : 'text-text'
                        }`}
                      >
                        <Icon icon={Star} size={14} className="fill-warning text-warning" />
                        {product.rating.toFixed(1)}
                      </span>
                      {isTopRated && (
                        <Badge tone="signal" className="dt-check-pop ml-2">
                          <Icon icon={Trophy} size={12} /> Top Rated
                        </Badge>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Stock Row */}
              <tr className="border-b border-border/60">
                <th scope="row" className="px-4 py-3 font-medium text-text-muted">
                  Availability
                </th>
                {selectedProducts.map((product) => (
                  <td key={product.id} className="px-4 py-3 text-xs">
                    {isProductInStock(product) ? (
                      <span className="font-semibold text-success-text">
                        In stock ({product.stock})
                      </span>
                    ) : (
                      <span className="font-semibold text-danger-text">Sold out</span>
                    )}
                  </td>
                ))}
              </tr>

              {/* Dynamic Specs Rows */}
              {specRows.map((row, idx) => (
                <tr
                  key={row.key}
                  style={{ '--item-index': idx }}
                  className={`dt-stagger-row border-b border-border/60 ${
                    idx % 2 === 0 ? 'bg-surface-2/30' : ''
                  }`}
                >
                  <th scope="row" className="px-4 py-3 font-medium text-text-muted">
                    {row.key}
                  </th>
                  {row.values.map((val, colIdx) => (
                    <td key={colIdx} className="px-4 py-3 font-mono text-xs text-text">
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="dt-card p-8 text-center text-sm text-text-muted">
          Choose at least two products above to compare their specifications side by side.
        </div>
      )}
    </div>
  );
}
