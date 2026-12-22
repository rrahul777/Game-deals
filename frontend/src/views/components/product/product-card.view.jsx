/**
 * @file src/views/components/product/product-card.view.jsx
 * @description Unified clean product card matching Image 1 globally with interactive color swatches, unified Lucide icons, and desktop right-click / mobile 500ms long-press context menu.
 * @layer View
 * @usedBy NewArrivalsSection, OffersSection, TopGearSection, BrandMarqueeSection, ProductListingPage, and ProductCarouselView.
 */

import { Check, ShoppingCart, Star } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS, buildProductRoute } from '../../../constants/route-paths.constant.js';
import { useCartController } from '../../../controllers/cart.controller.js';
import { useCompareController } from '../../../controllers/compare.controller.js';
import { useToastController } from '../../../controllers/toast.controller.js';
import { useLongPressContextMenu } from '../../../controllers/use-context-menu.controller.js';
import {
  getEffectivePrice,
  getProductGalleryImages,
  getProductImage,
  getProductSavings,
  isProductInStock,
} from '../../../models/product.model.js';
import { flyToCart } from '../../../utils/fly-to-cart.util.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Icon } from '../common/icon.view.jsx';
import { ProductVisual } from '../common/product-visual.view.jsx';
import { ProductContextMenu } from './product-context-menu.view.jsx';

const ADDED_FEEDBACK_MS = 1400;

/**
 * Renders the unified Image-1 product card with interactive color swatches, right-click/long-press context menu, NPR pricing, and quick add.
 * @param {{ product: import('../../../models/product.model.js').Product, isDealCard?: boolean }} props - Card props.
 * @returns {JSX.Element} Product card article.
 */
export function ProductCard({ product, isDealCard = false }) {
  const [justAdded, setJustAdded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const addedTimerRef = useRef(null);
  const cardRef = useRef(null);
  const navigate = useNavigate();
  const cardInstanceId = useId();
  const menuId = `product-ctx-${product.id}-${cardInstanceId}`;

  const addItem = useCartController((s) => s.addItem);
  const openDrawer = useCartController((s) => s.openDrawer);
  const deferNextBadgePing = useCartController((s) => s.deferNextBadgePing);
  const triggerBadgePing = useCartController((s) => s.triggerBadgePing);
  const addProductToCompare = useCompareController((s) => s.addProductToCompare);
  const showToast = useToastController((s) => s.showToast);

  const { isOpen, pointerX, pointerY, closeMenu, cardTriggerHandlers } =
    useLongPressContextMenu(menuId);

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const activeVariant = variants[selectedVariantIdx] || variants[0] || null;
  const inStock =
    variants.length > 0 ? isProductInStock(product, activeVariant) : isProductInStock(product);
  const effectivePrice = getEffectivePrice(product, activeVariant);
  const savings = getProductSavings({ ...product, price: effectivePrice });
  const isDeal = isDealCard || savings > 0 || Boolean(product.isDeal);
  const baseProductUrl = buildProductRoute(product.categorySlug, product.slug);
  const productUrl =
    selectedVariantIdx > 0 && activeVariant?.id
      ? `${baseProductUrl}?variant=${encodeURIComponent(activeVariant.id)}`
      : baseProductUrl;
  const galleryImages = getProductGalleryImages(product, activeVariant);
  const primaryImage = getProductImage(product, activeVariant);
  const productImage = isHovered && galleryImages.length > 1 ? galleryImages[1] : primaryImage;

  useEffect(() => {
    setSelectedVariantIdx(0);
  }, [product.id]);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);

  const performQuickAdd = async (sourceEl) => {
    if (!inStock) return;
    const prevNoticeId = useCartController.getState().freeGameNotice?.id ?? null;
    deferNextBadgePing();
    const added = addItem(product, activeVariant, 1);
    if (!added) return;

    const latestNotice = useCartController.getState().freeGameNotice;
    const unlockedTier = latestNotice?.type === 'success' && latestNotice.id !== prevNoticeId;

    setJustAdded(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setJustAdded(false), ADDED_FEEDBACK_MS);

    if (sourceEl) {
      await flyToCart({ sourceEl, visualTheme: product.visualTheme });
    }
    triggerBadgePing();
    showToast({
      message: unlockedTier
        ? `Added ${product.name} · Free Game Unlocked!`
        : `Added ${product.name} to cart`,
      type: 'success',
      actionLabel: 'View Cart',
      onAction: openDrawer,
    });
  };

  const handleQuickAdd = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    await performQuickAdd(event.currentTarget);
  };

  const handleCopyProductLink = async () => {
    const absoluteUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${productUrl}` : productUrl;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(absoluteUrl);
      }
      showToast({ message: `Copied link for ${product.name}`, type: 'success' });
    } catch {
      showToast({ message: productUrl, type: 'info' });
    }
  };

  return (
    <>
      <article
        ref={cardRef}
        {...cardTriggerHandlers}
        className={`dt-card dt-product-card ${
          isDeal ? 'dt-product-card-deal' : ''
        } group flex h-full flex-col overflow-hidden hover:border-primary/50`}
      >
        {/* Pure, uncluttered white-background product visual frame */}
        <Link
          to={productUrl}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className="block overflow-hidden border-b border-border/70 bg-white"
        >
          <ProductVisual
            visualTheme={product.visualTheme}
            categorySlug={product.categorySlug}
            brand={product.brand}
            image={productImage}
            imageFit={product.imageFit}
            alt={product.name}
            showLabels={false}
            className="aspect-[5/4] w-full"
          />
        </Link>

        {/* Product Details Below Artwork */}
        <div className="flex flex-1 flex-col justify-between gap-2.5 p-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
              <span className="truncate">
                Brand: <span className="font-semibold text-text">{product.brand}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-text">
                <Icon icon={Star} size="dense" className="fill-warning text-warning" />
                {product.rating.toFixed(1)}
              </span>
            </div>

            <Link
              to={productUrl}
              className="line-clamp-2 min-h-[2.5rem] font-heading text-[15px] font-semibold leading-snug text-text transition-colors group-hover:text-primary-text"
            >
              {product.name}
            </Link>

            {variants.length > 1 && (
              <div className="flex items-center gap-1.5 pt-0.5" aria-label="Available colors">
                {variants.slice(0, 4).map((variant, idx) => {
                  const isSelected = idx === selectedVariantIdx;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      title={variant.label}
                      aria-label={`Select color ${variant.label}`}
                      aria-pressed={isSelected}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setSelectedVariantIdx(idx);
                      }}
                      className={`h-3.5 w-3.5 rounded-full border transition-transform duration-150 hover:scale-110 ${
                        isSelected
                          ? 'scale-110 border-primary ring-2 ring-primary/40'
                          : 'border-white/30'
                      }`}
                      style={{ backgroundColor: variant.colorHex || '#6B7280' }}
                    />
                  );
                })}
                <span className="text-[11px] text-text-muted">{variants.length} colors</span>
              </div>
            )}
          </div>

          <div className="flex items-end justify-between gap-2 border-t border-border/60 pt-2.5">
            <div className="min-w-0">
              <p className="font-mono text-[15px] font-bold text-text">
                {formatPrice(effectivePrice)}
              </p>
              {savings > 0 && (
                <p className="font-mono text-[11px] text-text-muted line-through">
                  {formatPrice(product.oldPrice)}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={!inStock}
              data-added={justAdded ? 'true' : undefined}
              aria-label={inStock ? `Add ${product.name} to cart` : `${product.name} is sold out`}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-control px-2.5 text-xs font-semibold transition-colors active:scale-95 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-text-muted ${
                justAdded
                  ? 'bg-success text-[#0B0D12]'
                  : 'bg-primary/15 text-primary-text hover:bg-primary hover:text-white'
              }`}
            >
              {justAdded ? (
                <span className="dt-check-pop items-center gap-1">
                  <Icon icon={Check} size="dense" />
                  Added
                </span>
              ) : (
                <>
                  <Icon icon={ShoppingCart} size="dense" />
                  {inStock ? 'Add' : 'Sold out'}
                </>
              )}
            </button>
          </div>
        </div>
      </article>

      <ProductContextMenu
        isOpen={isOpen}
        pointerX={pointerX}
        pointerY={pointerY}
        productName={product.name}
        inStock={inStock}
        onClose={closeMenu}
        onAddToCart={() => performQuickAdd(cardRef.current)}
        onCompare={() => {
          addProductToCompare(product);
          navigate(ROUTE_PATHS.COMPARE);
        }}
        onViewDetails={() => navigate(productUrl)}
        onCopyLink={handleCopyProductLink}
      />
    </>
  );
}
