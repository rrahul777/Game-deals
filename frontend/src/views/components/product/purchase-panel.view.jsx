/**
 * @file src/views/components/product/purchase-panel.view.jsx
 * @description Product detail purchase panel with stock text, NPR pricing, variants, quantity stepper, Add to Cart, Buy Now, expandable Payment & Delivery, and SKU.
 * @layer View
 * @usedBy ProductDetailPage.
 */

import {
  Check,
  ChevronDown,
  GitCompareArrows,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTE_PATHS, buildBrandRoute } from '../../../constants/route-paths.constant.js';
import { useCartController } from '../../../controllers/cart.controller.js';
import { useCompareController } from '../../../controllers/compare.controller.js';
import { useToastController } from '../../../controllers/toast.controller.js';
import { useMagnetic } from '../../../controllers/use-magnetic.controller.js';
import { getProductImage } from '../../../models/product.model.js';
import { flyToCart } from '../../../utils/fly-to-cart.util.js';
import { calculateSavings, formatPrice } from '../../../utils/format-price.util.js';
import { AccordionPanel } from '../common/accordion-panel.view.jsx';
import { Badge } from '../common/badge.view.jsx';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { ProductVisual } from '../common/product-visual.view.jsx';

/**
 * Renders the product purchase options, stock readout, and fulfillment info.
 * @param {object} props - Purchase panel props.
 * @param {import('../../../models/product.model.js').Product} props.product - Product entity.
 * @param {import('../../../models/product.model.js').ProductVariant|null} props.selectedVariant - Selected variant.
 * @param {number} props.availableStock - Stock count for active variant.
 * @param {number} props.effectivePrice - Unit NPR price.
 * @param {number} props.quantity - Selected quantity.
 * @param {(id: string) => void} props.onSelectVariant - Variant selection callback.
 * @param {(qty: number) => void} props.onUpdateQuantity - Quantity update callback.
 * @returns {JSX.Element} Purchase panel column.
 */
export function PurchasePanel({
  product,
  selectedVariant,
  availableStock,
  effectivePrice,
  quantity,
  onSelectVariant,
  onUpdateQuantity,
}) {
  const [paymentInfoOpen, setPaymentInfoOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef(null);
  const navigate = useNavigate();
  const { ref: buyNowRef, magneticHandlers: buyNowMagneticHandlers } = useMagnetic({
    maxOffset: 8,
  });

  const addItem = useCartController((s) => s.addItem);
  const openDrawer = useCartController((s) => s.openDrawer);
  const deferNextBadgePing = useCartController((s) => s.deferNextBadgePing);
  const triggerBadgePing = useCartController((s) => s.triggerBadgePing);
  const showToast = useToastController((s) => s.showToast);
  const addProductToCompare = useCompareController((s) => s.addProductToCompare);

  const inStock = availableStock > 0;
  const savings = calculateSavings(effectivePrice, product.oldPrice);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);

  const handleAddToCart = async (event) => {
    if (!inStock) return;
    const sourceEl = event.currentTarget;
    deferNextBadgePing();
    const added = addItem(product, selectedVariant, quantity);
    if (!added) return;

    setJustAdded(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setJustAdded(false), 1400);

    await flyToCart({ sourceEl, visualTheme: product.visualTheme });
    triggerBadgePing();
    openDrawer();
    showToast({
      message: 'Added to cart',
      type: 'success',
      actionLabel: 'View Cart',
      onAction: openDrawer,
    });
  };

  const handleBuyNow = () => {
    if (!inStock) return;
    const added = addItem(product, selectedVariant, quantity);
    if (added) {
      navigate(ROUTE_PATHS.CHECKOUT);
    }
  };

  const handleCompare = () => {
    addProductToCompare(product);
    navigate(ROUTE_PATHS.COMPARE);
  };

  return (
    <div className="space-y-6">
      {/* Category & Stock Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Badge tone="primary">{product.category}</Badge>
        {inStock ? (
          availableStock <= 3 ? (
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-warning-text">
              <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                <span className="dt-led-halo absolute inset-0 rounded-full bg-warning" />
                <span className="relative h-2 w-2 rounded-full bg-warning" />
              </span>
              Low stock • {availableStock} left
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-success-text">
              <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                <span className="dt-led-halo absolute inset-0 rounded-full bg-success" />
                <span className="relative h-2 w-2 rounded-full bg-[#22C55E]" />
              </span>
              In stock • {availableStock} left
            </span>
          )
        ) : (
          <Badge tone="danger">Sold out</Badge>
        )}
      </div>

      {/* Title, Brand & Rating Badge */}
      <div className="space-y-2">
        <h1 className="font-heading text-3xl font-bold text-text md:text-4xl">{product.name}</h1>
        <div className="flex flex-wrap items-center gap-2.5 text-sm text-text-muted">
          <span>
            By{' '}
            <Link
              to={buildBrandRoute(product.brandSlug)}
              className="dt-link-pill px-2.5 py-0.5 text-xs text-primary-text"
            >
              {product.brand}
            </Link>
          </span>
          <span className="inline-flex items-center gap-1 rounded-pill border border-warning/30 bg-warning/10 px-2.5 py-0.5 text-xs font-medium text-text">
            <Icon icon={Star} size={14} className="fill-warning text-warning" />
            <span className="font-mono font-bold">{Number(product.rating || 4.8).toFixed(1)}</span>
            <span className="text-text-muted">
              ({Number(product.reviewCount || 0).toLocaleString()} ratings)
            </span>
          </span>
        </div>
      </div>

      {/* Price Block */}
      <div className="flex flex-wrap items-baseline gap-3 border-y border-border py-4">
        <span className="overflow-hidden font-mono text-3xl font-bold text-text">
          <span key={effectivePrice} className="dt-number-roll">
            {formatPrice(effectivePrice)}
          </span>
        </span>
        {savings > 0 && (
          <>
            <span className="font-mono text-lg text-text-muted line-through">
              {formatPrice(product.oldPrice)}
            </span>
            <Badge tone="accent">Save {formatPrice(savings)}</Badge>
          </>
        )}
        <p className="w-full text-xs text-text-muted">
          Prices in Nepalese Rupees (NPR). Delivery calculated at checkout.
        </p>
      </div>

      {/* Flipkart-style Color & Variant Thumbnail Selector */}
      {product.variants?.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-medium text-text-muted">Selected Color / Edition</span>
            <span className="font-semibold text-text">{selectedVariant?.label}</span>
          </div>
          <div
            className="flex flex-wrap gap-2.5"
            role="radiogroup"
            aria-label="Color and variant options"
          >
            {product.variants.map((variant) => {
              const active = selectedVariant?.id === variant.id;
              const variantThumb = getProductImage(product, variant);
              const isOut = variant.stock <= 0;
              return (
                <button
                  key={variant.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectVariant(variant.id)}
                  className={`group flex min-h-[48px] max-w-[210px] items-center gap-2.5 rounded-xl border p-1.5 pr-3 text-left transition-[transform,border-color,background-color,box-shadow] duration-200 ease-[var(--ease-spring)] active:scale-95 ${
                    active
                      ? 'scale-[1.02] border-primary bg-primary/12 text-text ring-2 ring-primary/45 shadow-violet-glow'
                      : 'border-border bg-surface text-text-muted hover:border-primary/50 hover:text-text'
                  } ${isOut ? 'opacity-70' : ''}`}
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-border/70 bg-white">
                    <ProductVisual
                      visualTheme={product.visualTheme}
                      categorySlug={product.categorySlug}
                      brand={product.brand}
                      image={variantThumb}
                      imageFit={product.imageFit}
                      alt={variant.label}
                      showLabels={false}
                      className="h-full w-full"
                    />
                    {variant.colorHex && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1 right-1 h-2.5 w-2.5 rounded-full border border-black/25 shadow-sm"
                        style={{ backgroundColor: variant.colorHex }}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="line-clamp-2 block text-xs font-semibold leading-tight text-text">
                      {variant.label}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      {Number(variant.priceDelta) > 0 && (
                        <span className="rounded-pill bg-surface-2 px-1.5 py-0.5 font-mono text-signal-text">
                          +{formatPrice(variant.priceDelta)}
                        </span>
                      )}
                      {isOut && (
                        <span className="font-semibold text-danger-text">Out of stock</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quantity Stepper + Primary CTAs */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="inline-flex min-h-[48px] items-center rounded-control border border-border bg-surface">
            <button
              type="button"
              onClick={() => onUpdateQuantity(quantity - 1)}
              disabled={!inStock || quantity <= 1}
              aria-label="Decrease quantity"
              className="flex h-11 w-11 items-center justify-center text-text-muted hover:text-text disabled:opacity-40"
            >
              <Icon icon={Minus} size="dense" />
            </button>
            <span
              className="min-w-[40px] overflow-hidden text-center font-mono text-sm font-semibold text-text"
              aria-label="Selected quantity"
            >
              <span key={quantity} className="dt-number-roll">
                {quantity}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onUpdateQuantity(quantity + 1)}
              disabled={!inStock || quantity >= availableStock}
              aria-label="Increase quantity"
              className="flex h-11 w-11 items-center justify-center text-text-muted hover:text-text disabled:opacity-40"
            >
              <Icon icon={Plus} size="dense" />
            </button>
          </div>

          <Button
            size="lg"
            fullWidth
            disabled={!inStock}
            onClick={handleAddToCart}
            className="flex-1"
          >
            {justAdded ? (
              <span className="dt-check-pop items-center gap-1.5">
                <Icon icon={Check} size="dense" />
                Added
              </span>
            ) : (
              <>
                <Icon icon={ShoppingCart} size="dense" />
                {inStock ? 'Add to Cart' : 'Sold out'}
              </>
            )}
          </Button>
        </div>

        <Button
          ref={buyNowRef}
          {...buyNowMagneticHandlers}
          variant="secondary"
          size="lg"
          fullWidth
          disabled={!inStock}
          onClick={handleBuyNow}
        >
          <Icon icon={Zap} size="dense" className="text-signal-text" />
          Buy Now · {formatPrice(effectivePrice * quantity)}
        </Button>
      </div>

      {/* Quick Utility Links */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-text-muted">
        <Link
          to={ROUTE_PATHS.SHIPPING}
          className="inline-flex items-center gap-1.5 hover:text-text"
        >
          <Icon icon={Truck} size="dense" className="text-primary" />
          Delivery in Nepal
        </Link>
        <Link
          to={ROUTE_PATHS.WARRANTY}
          className="inline-flex items-center gap-1.5 hover:text-text"
        >
          <Icon icon={ShieldCheck} size="dense" className="text-primary" />
          {product.warranty || '1-Year Warranty'}
        </Link>
        <button
          type="button"
          onClick={handleCompare}
          className="inline-flex items-center gap-1.5 hover:text-text"
        >
          <Icon icon={GitCompareArrows} size="dense" className="text-signal-text" />
          Compare gear
        </button>
      </div>

      {/* Expandable Payment & Delivery Accordion */}
      <div className="dt-card overflow-hidden">
        <button
          type="button"
          aria-expanded={paymentInfoOpen}
          aria-controls="pdp-payment-delivery-panel"
          onClick={() => setPaymentInfoOpen((prev) => !prev)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-text"
        >
          <span>Payment & delivery</span>
          <Icon
            icon={ChevronDown}
            size="dense"
            className={`text-text-muted transition-transform duration-[var(--dur-medium)] ${
              paymentInfoOpen ? 'rotate-180' : ''
            }`}
            style={{ transitionTimingFunction: 'var(--ease-in-out)' }}
          />
        </button>
        <AccordionPanel id="pdp-payment-delivery-panel" isOpen={paymentInfoOpen}>
          <div className="space-y-2 border-t border-border px-4 py-3.5 text-xs leading-relaxed text-text-muted">
            <p>
              <strong className="text-text">Inside Kathmandu Valley:</strong> Fixed NPR 100 delivery
              fee with Cash on Delivery across Kathmandu, Lalitpur & Bhaktapur.
            </p>
            <p>
              <strong className="text-text">Outside Valley:</strong> 10% product advance before
              dispatch; remaining balance and courier fee settled on delivery.
            </p>
          </div>
        </AccordionPanel>
      </div>

      {/* SKU Metadata */}
      <div className="flex items-center justify-between text-xs text-text-muted">
        <span>SKU</span>
        <span className="font-mono text-text">{product.sku}</span>
      </div>
    </div>
  );
}
