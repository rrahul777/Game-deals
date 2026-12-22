/**
 * @file src/views/components/product/image-zoom-gallery.view.jsx
 * @description Product media gallery with sliding active thumbnail ring, crossfading angles, desktop hover-zoom panel, and mobile tap-to-zoom modal.
 * @layer View
 * @usedBy ProductDetailPage.
 */

import { ChevronLeft, ChevronRight, Rotate3d, ZoomIn } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getProductGalleryImages } from '../../../models/product.model.js';
import { Icon } from '../common/icon.view.jsx';
import { Modal } from '../common/modal.view.jsx';
import { ProductVisual } from '../common/product-visual.view.jsx';

const GALLERY_INDICES = [0, 1, 2, 3];

/**
 * Renders the multi-angle interactive gallery with sliding active ring, 360-style cycling/scrubbing, crossfade angles, and magnifier.
 * @param {{ product: import('../../../models/product.model.js').Product, selectedVariant?: import('../../../models/product.model.js').ProductVariant|null }} props - Gallery props.
 * @returns {JSX.Element} Interactive product gallery.
 */
export function ImageZoomGallery({ product, selectedVariant = null }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovering, setIsHovering] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [mobileZoomOpen, setMobileZoomOpen] = useState(false);

  const thumbRefs = useRef([]);
  const thumbRingRef = useRef(null);
  const dragStartXRef = useRef(null);

  const realImages = getProductGalleryImages(product, selectedVariant);
  const slides =
    realImages.length > 0
      ? realImages.map((src, idx) => ({ key: `img-${idx}`, image: src, viewIndex: idx }))
      : GALLERY_INDICES.map((idx) => ({ key: `svg-${idx}`, image: '', viewIndex: idx }));
  const total = slides.length;
  const safeIndex = Math.min(activeIndex, total - 1);
  const activeSlide = slides[safeIndex] || slides[0];

  useEffect(() => {
    setActiveIndex(0);
  }, [product?.id, selectedVariant?.id]);

  useLayoutEffect(() => {
    const ringEl = thumbRingRef.current;
    const activeThumb = thumbRefs.current[safeIndex];
    if (!ringEl || !activeThumb) return;

    ringEl.style.width = `${activeThumb.offsetWidth}px`;
    ringEl.style.height = `${activeThumb.offsetHeight}px`;
    ringEl.style.transform = `translate3d(${activeThumb.offsetLeft}px, ${activeThumb.offsetTop}px, 0)`;
  }, [safeIndex, total]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + total) % total);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % total);

  const handlePointerDown = (event) => {
    if (total <= 1) return;
    dragStartXRef.current = event.clientX;
  };

  const handlePointerUp = (event) => {
    if (dragStartXRef.current === null || total <= 1) return;
    const deltaX = event.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    if (Math.abs(deltaX) >= 36) {
      if (deltaX < 0) goNext();
      else goPrev();
    }
  };

  const handleMouseMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  return (
    <div className="relative flex flex-col-reverse gap-4 sm:flex-row">
      {/* Vertical Thumbnails with sliding active ring */}
      <div className="relative flex gap-2.5 overflow-x-auto p-0.5 sm:flex-col sm:overflow-visible">
        <div
          ref={thumbRingRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-20 rounded-xl border-2 border-primary ring-2 ring-primary/35 transition-transform duration-200 ease-[var(--ease-out)]"
        />
        {slides.map((slide, idx) => {
          const isActive = idx === safeIndex;
          return (
            <button
              key={slide.key}
              ref={(el) => {
                thumbRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View photo ${idx + 1} of ${total}`}
              aria-current={isActive ? 'true' : 'false'}
              className={`relative z-10 shrink-0 overflow-hidden rounded-xl border border-border transition-opacity duration-200 ${
                isActive ? 'opacity-100' : 'opacity-70 hover:opacity-100'
              }`}
            >
              <ProductVisual
                visualTheme={product.visualTheme}
                categorySlug={product.categorySlug}
                brand={product.brand}
                sku={product.sku}
                image={slide.image}
                imageFit={product.imageFit}
                alt={`${product.name} angle ${idx + 1}`}
                viewIndex={slide.viewIndex}
                className="h-16 w-20"
              />
            </button>
          );
        })}
      </div>

      {/* Main Preview Stage */}
      <div className="relative flex-1">
        <div
          className="dt-card relative cursor-grab overflow-hidden active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onMouseEnter={() => setIsHovering(true)}
          onMouseLeave={() => {
            dragStartXRef.current = null;
            setIsHovering(false);
          }}
          onMouseMove={handleMouseMove}
        >
          <div key={`${selectedVariant?.id || 'base'}-${safeIndex}`} className="dt-gallery-fade">
            <ProductVisual
              visualTheme={product.visualTheme}
              categorySlug={product.categorySlug}
              brand={product.brand}
              sku={product.sku}
              image={activeSlide.image}
              imageFit={product.imageFit}
              alt={`${product.name} preview ${safeIndex + 1}`}
              viewIndex={activeSlide.viewIndex}
              className="aspect-[4/3] w-full"
            />
          </div>

          {/* Photo Counter */}
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-pill border border-border bg-bg/85 px-2.5 py-1 font-mono text-xs text-text backdrop-blur-sm">
            {total > 1 && <Icon icon={Rotate3d} size={14} className="text-signal-text" />}
            {safeIndex + 1} / {total} {total > 1 ? 'angles' : 'photo'}
          </span>

          {/* Desktop Hover Hint / Mobile Tap-to-Zoom Button */}
          <button
            type="button"
            onClick={() => setMobileZoomOpen(true)}
            aria-label="Zoom product visual"
            className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-pill border border-border bg-bg/85 px-3 py-1 text-xs font-medium text-text backdrop-blur-sm hover:border-primary/60"
          >
            <Icon icon={ZoomIn} size={14} className="text-signal-text" />
            <span className="hidden lg:inline">Hover or click to zoom</span>
            <span className="lg:hidden">Tap to zoom</span>
          </button>

          {/* Prev / Next Arrows */}
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-bg/80 text-text backdrop-blur-sm transition-transform hover:scale-105 hover:border-primary active:scale-95"
              >
                <Icon icon={ChevronLeft} size="default" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next photo"
                className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-bg/80 text-text backdrop-blur-sm transition-transform hover:scale-105 hover:border-primary active:scale-95"
              >
                <Icon icon={ChevronRight} size="default" />
              </button>
            </>
          )}
        </div>

        {/* Desktop Magnified Zoom Panel (fades + scales in cleanly) */}
        <div
          aria-hidden="true"
          className={`dt-card pointer-events-none absolute left-[calc(100%+20px)] top-0 z-30 hidden aspect-square w-[360px] origin-left overflow-hidden border-primary/50 shadow-2xl transition-[transform,opacity] duration-200 ease-[var(--ease-out)] lg:block ${
            isHovering ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
          }`}
        >
          <div
            className="h-full w-full"
            style={{
              transform: 'scale(2)',
              transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
            }}
          >
            <ProductVisual
              visualTheme={product.visualTheme}
              categorySlug={product.categorySlug}
              brand={product.brand}
              sku={product.sku}
              image={activeSlide.image}
              imageFit={product.imageFit}
              alt={`${product.name} zoomed preview`}
              viewIndex={activeSlide.viewIndex}
              className="h-full w-full"
            />
          </div>
        </div>
      </div>

      {/* Tap-to-Zoom Fullscreen Modal (Mobile & Click fallback) */}
      <Modal
        isOpen={mobileZoomOpen}
        onClose={() => setMobileZoomOpen(false)}
        title={`${product.name} — Angle ${safeIndex + 1}`}
        maxWidthClass="max-w-3xl"
      >
        <div className="p-4">
          <ProductVisual
            visualTheme={product.visualTheme}
            categorySlug={product.categorySlug}
            brand={product.brand}
            sku={product.sku}
            image={activeSlide.image}
            imageFit={product.imageFit}
            alt={`${product.name} enlarged preview`}
            viewIndex={activeSlide.viewIndex}
            className="aspect-[4/3] w-full rounded-xl"
          />
        </div>
      </Modal>
    </div>
  );
}
