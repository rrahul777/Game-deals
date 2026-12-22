/**
 * @file src/views/components/sections/brand-marquee.section.jsx
 * @description Animated brand spotlight section highlighting the active featured brand, promo card SVG, swipeable shelf, and dual-row scrolling partner marquee.
 * @layer View
 * @usedBy HomePage.
 */

import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS, buildBrandRoute } from '../../../constants/route-paths.constant.js';
import { resolveMediaUrl } from '../../../services/api.service.js';
import { getBrandsSync, subscribeCatalogUpdates } from '../../../services/product.service.js';
import { Icon } from '../common/icon.view.jsx';
import { Reveal } from '../common/reveal.view.jsx';
import { ProductCard } from '../product/product-card.view.jsx';

const ROW_ONE_SLUGS = [
  'pxn',
  'razer',
  'ajazz',
  'logitech',
  'keychron',
  'hyperx',
  'steelseries',
  'ugreen',
];
const ROW_TWO_SLUGS = ['benq', 'gulikit', 'anker', 'aula', 'edifier', 'fifine', 'jbl', 'redragon'];

/**
 * Renders original crisp white monochrome SVG emblem + stylized wordmark for each hardware brand.
 * Matches the high-contrast white-on-black marquee style across desktop and mobile.
 * @param {{ slug: string, name: string, logoUrl?: string }} props - Brand identity props.
 * @returns {JSX.Element} Stylized brand wordmark element.
 */
function BrandLogoMark({ slug, name, logoUrl = '' }) {
  if (slug === 'pxn') {
    return (
      <span className="inline-flex items-center gap-1.5 font-heading text-2xl font-black italic tracking-tighter text-white sm:text-[26px]">
        <svg viewBox="0 0 28 20" className="h-5 w-7 shrink-0" fill="none" aria-hidden="true">
          <path d="M2 17L8 3H16L13 9H9L6 17H2Z" fill="currentColor" />
          <path
            d="M13 3L17 10L22 3H26L19 13L23 17H18.5L15.5 12.5L12 17H8L14 10L10.5 3H13Z"
            fill="currentColor"
          />
        </svg>
        <span>PXN</span>
      </span>
    );
  }

  if (slug === 'razer') {
    return (
      <span className="inline-flex items-center gap-2 font-heading text-lg font-bold tracking-[0.18em] text-white sm:text-xl">
        <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" opacity="0.85" />
          <path
            d="M12 6.5C14.5 7 15.5 9.5 13 11.5C11 13 13 16 15.5 15.5M8.5 14C9 11.5 11.5 11.5 12 14C12.5 16 9.5 17.5 8.5 16M15.5 9.5C13 9.5 11 7.5 9 9.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <span>RAZER</span>
      </span>
    );
  }

  if (slug === 'benq') {
    return (
      <span className="font-heading text-2xl font-extrabold tracking-tight text-white sm:text-[26px]">
        Ben<span className="font-black">Q</span>
      </span>
    );
  }

  if (slug === 'gulikit') {
    return (
      <span className="inline-flex items-center gap-2 font-heading text-xl font-bold tracking-tight text-white sm:text-[22px]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M19 12a7 7 0 1 1-2.05-4.95"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
          <circle cx="18.5" cy="7.5" r="1.6" fill="currentColor" />
        </svg>
        <span>GuliKit</span>
      </span>
    );
  }

  if (slug === 'anker') {
    return (
      <span className="inline-flex items-center gap-1.5 font-heading text-xl font-extrabold tracking-[0.14em] text-white sm:text-[22px]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M12 3L4 20h3.6l1.7-3.8h5.4L16.4 20H20L12 3Zm-1.4 10.2L12 9.7l1.4 3.5h-2.8Z"
            fill="currentColor"
          />
        </svg>
        <span>ANKER</span>
      </span>
    );
  }

  if (slug === 'logitech') {
    return (
      <span className="inline-flex items-center gap-1.5 font-heading text-xl font-bold tracking-tight text-white sm:text-[22px]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <path
            d="M17.5 14.5A6.5 6.5 0 1 1 12 5.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="17.5" cy="8.5" r="2" fill="currentColor" />
        </svg>
        <span>logitech G</span>
      </span>
    );
  }

  if (slug === 'ajazz') {
    return (
      <span className="inline-flex items-center gap-1.5 font-heading text-xl font-extrabold tracking-[0.16em] text-white sm:text-[22px]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <polygon points="12,3 21,19 16.5,19 12,10.5 7.5,19 3,19" fill="currentColor" />
          <rect x="8" y="15.5" width="8" height="2.4" fill="currentColor" />
        </svg>
        <span>AJAZZ</span>
      </span>
    );
  }

  if (slug === 'keychron') {
    return (
      <span className="inline-flex items-center gap-2 font-heading text-xl font-bold tracking-tight text-white sm:text-[22px]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="2" />
          <path
            d="M9 9v6M15 9l-4 3 4 3"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>Keychron</span>
      </span>
    );
  }

  if (slug === 'hyperx') {
    return (
      <span className="font-heading text-xl font-black italic tracking-[0.1em] text-white sm:text-[22px]">
        HYPER<span className="font-extrabold">X</span>
      </span>
    );
  }

  if (slug === 'steelseries') {
    return (
      <span className="inline-flex items-center gap-2 font-heading text-lg font-bold tracking-tight text-white sm:text-xl">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="5" r="1.6" fill="currentColor" />
          <circle cx="18.2" cy="15.5" r="1.6" fill="currentColor" />
          <circle cx="5.8" cy="15.5" r="1.6" fill="currentColor" />
        </svg>
        <span>steelseries</span>
      </span>
    );
  }

  if (slug === 'ugreen') {
    return (
      <span className="font-heading text-xl font-extrabold tracking-[0.14em] text-white sm:text-[22px]">
        UGREEN
      </span>
    );
  }

  if (slug === 'aula') {
    return (
      <span className="inline-flex items-center gap-1.5 font-heading text-xl font-black tracking-[0.16em] text-white sm:text-[22px]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <path d="M12 4L4 20h3.5L12 10.5 16.5 20H20L12 4Z" fill="currentColor" />
        </svg>
        <span>AULA</span>
      </span>
    );
  }

  if (slug === 'edifier') {
    return (
      <span className="font-heading text-xl font-bold tracking-[0.18em] text-white sm:text-[22px]">
        EDIFIER
      </span>
    );
  }

  if (slug === 'fifine') {
    return (
      <span className="inline-flex items-center gap-1.5 font-heading text-xl font-bold tracking-[0.1em] text-white sm:text-[22px]">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <rect x="9" y="4" width="6" height="10" rx="3" stroke="currentColor" strokeWidth="2" />
          <path
            d="M6 11a6 6 0 0 0 12 0M12 17v3"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <span>FIFINE</span>
      </span>
    );
  }

  if (slug === 'jbl') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border-2 border-white px-2 py-0.5 font-heading text-lg font-black tracking-wider text-white sm:text-xl">
        JBL
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 font-heading text-xl font-extrabold tracking-wider text-white sm:text-[22px]">
      {logoUrl && (
        <img
          src={resolveMediaUrl(logoUrl)}
          alt={`${name} logo`}
          width={24}
          height={24}
          loading="lazy"
          decoding="async"
          className="h-6 w-6 shrink-0 rounded bg-white object-contain p-0.5"
        />
      )}
      <span>{name.toUpperCase()}</span>
    </span>
  );
}

/**
 * Scrolls the featured brand horizontal product carousel smoothly.
 * @param {import('react').MutableRefObject<HTMLElement|null>} trackRef - Scrollable track ref.
 * @param {number} delta - Scroll distance in pixels.
 * @returns {void}
 */
function scrollShowcase(trackRef, delta) {
  const el = trackRef.current;
  if (!el) return;
  el.scrollBy({ left: delta, behavior: 'smooth' });
}

/**
 * Renders the Brand Spotlight header, animated promo poster visual, horizontal product track,
 * and dual-row scrolling partner brand marquee matching the high-contrast white-on-black video layout.
 * @param {{ products: Array<import('../../../models/product.model.js').Product>, spotlightBrandSlug?: string }} props - Section props.
 * @returns {JSX.Element} Brand spotlight and marquee section.
 */
export function BrandMarqueeSection({ products = [], spotlightBrandSlug = 'ajazz' }) {
  const trackRef = useRef(null);
  const [allBrands, setAllBrands] = useState(() => getBrandsSync());

  useEffect(() => {
    return subscribeCatalogUpdates(() => {
      setAllBrands(getBrandsSync());
    });
  }, []);

  const brands = allBrands.filter((b) => b.featured);
  const spotlightBrand = allBrands.find((b) => b.slug === spotlightBrandSlug) ||
    brands[0] || {
      slug: spotlightBrandSlug,
      name: 'Ajazz',
      tagline: 'Performance Gaming Peripherals',
    };

  const spotlightProducts = products.filter((p) => p.brandSlug === spotlightBrand.slug);

  const bySlug = new Map(allBrands.map((b) => [b.slug, b]));
  const curatedSlugs = new Set([...ROW_ONE_SLUGS, ...ROW_TWO_SLUGS]);
  const extraBrands = allBrands.filter((b) => !curatedSlugs.has(b.slug));
  const rowOneExtras = extraBrands.filter((_, idx) => idx % 2 === 0);
  const rowTwoExtras = extraBrands.filter((_, idx) => idx % 2 === 1);

  const rowOneBrands = [
    ...ROW_ONE_SLUGS.map((slug) => bySlug.get(slug)).filter(Boolean),
    ...rowOneExtras,
  ];
  const rowTwoBrands = [
    ...ROW_TWO_SLUGS.map((slug) => bySlug.get(slug)).filter(Boolean),
    ...rowTwoExtras,
  ];

  return (
    <section data-pause-offscreen className="border-y border-border bg-surface/50 py-12 md:py-16">
      <div className="dt-container space-y-12">
        {/* Eye-Catching Brand Spotlight Header */}
        <div className="space-y-5">
          <Reveal index={0}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-pill border border-accent/40 bg-accent/15 px-3 py-1">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="dt-led-halo absolute inline-flex h-full w-full rounded-full bg-accent" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent-text">
                    Brand Spotlight
                  </span>
                  <span className="text-[11px] text-text-muted">· Featured Drop</span>
                </div>

                <h2
                  data-scroll-heading
                  className="font-heading text-3xl font-bold tracking-tight text-text sm:text-4xl"
                >
                  <span className="relative mr-2.5 inline-block pb-1">
                    <span className="dt-spotlight-brand">{spotlightBrand.name}</span>
                    <span
                      aria-hidden="true"
                      className="dt-spotlight-bar absolute bottom-0 left-0 h-[3px] w-full rounded-full"
                    />
                  </span>
                  <span>Performance Series</span>
                </h2>
              </div>

              <Link
                to={buildBrandRoute(spotlightBrand.slug)}
                className="dt-link-pill text-primary-text"
              >
                Shop all {spotlightBrand.name}
                <Icon icon={ArrowRight} size="dense" />
              </Link>
            </div>
          </Reveal>

          <Reveal index={1}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
              {/* Left Animated Promo Card (Real Floating Cutout Hardware, No % Tag) */}
              <div
                data-scroll-band
                data-spotlight
                className="dt-promo-sheen dt-spotlight-surface relative flex min-h-[345px] w-full shrink-0 flex-col justify-between overflow-hidden rounded-[22px] border border-primary/45 p-6 text-[#F2F4F8] shadow-card-hover lg:w-[325px]"
                style={{
                  background:
                    'linear-gradient(145deg, #0D1229 0%, #15173B 58%, #3B2896 86%, #6C47FF 100%)',
                }}
              >
                {/* Diagonal Plasma Purple Wedge */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-95"
                  style={{
                    background: 'linear-gradient(155deg, #6E49FF 0%, #5535E8 100%)',
                    clipPath: 'polygon(100% 34%, 100% 100%, 24% 100%)',
                  }}
                />
                {/* Soft Top-Left Indigo Ambient Glow (zero-blur radial gradient) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-12 -top-12 h-52 w-52 rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(124, 92, 255, 0.28) 0%, transparent 70%)',
                  }}
                />

                <div className="relative z-20 max-w-[235px] space-y-3">
                  <span className="inline-flex items-center gap-1.5 rounded-pill border border-[#5B45FF]/45 bg-[#191A44]/90 px-3 py-1 text-[11px] font-semibold text-[#22D3EE] shadow-sm">
                    <Icon icon={Zap} size={12} className="fill-warning text-warning" />
                    Bang for the buck deals
                  </span>
                  <h3 className="font-heading text-[28px] font-extrabold leading-[1.06] tracking-tight text-white">
                    Bang for the
                    <span className="block bg-gradient-to-r from-[#9D82FF] via-[#7C5CFF] to-[#22D3EE] bg-clip-text text-transparent">
                      buck deals
                    </span>
                  </h3>
                  <p className="text-[13px] leading-snug text-[#B8C0D6]">
                    Top picks. Great value.
                    <br />
                    Don&apos;t miss out.
                  </p>

                  <div className="pt-2">
                    <Link
                      to={buildBrandRoute(spotlightBrand.slug)}
                      className="dt-btn-sweep group inline-flex min-h-[42px] items-center gap-2 rounded-pill bg-white px-5 text-xs font-bold text-[#0B0D12] shadow-[0_8px_20px_rgba(11,13,18,0.35)] transition-all duration-200 hover:scale-[1.03] hover:bg-white/95 active:scale-95"
                    >
                      Shop Deals
                      <Icon
                        icon={ArrowRight}
                        size={14}
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />
                    </Link>
                  </div>
                </div>

                {/* Animated Real Cutout Mouse & Mechanical Keyboard (Zero SVG Fake Hardware, No % Tag) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none relative z-10 mt-6 h-[150px] w-full sm:h-[160px]"
                >
                  {/* Subtle Motion Lines Behind Mouse */}
                  <svg
                    viewBox="0 0 42 36"
                    className="absolute right-[108px] top-[-6px] h-7 w-8 text-[#9D82FF]/80"
                    fill="none"
                  >
                    <path
                      d="M4 18 L14 22 M14 6 L20 16 M28 3 L27 14"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </svg>

                  {/* Real Wireless Gaming Mouse Cutout */}
                  <img
                    src="/images/products/logitech/logitech-g304-lightspeed-wireless/front.png"
                    alt=""
                    width={116}
                    height={116}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="dt-promo-mouse-float absolute -top-2 right-4 h-[108px] w-auto select-none object-contain drop-shadow-[0_14px_20px_rgba(11,13,18,0.58)] sm:h-[116px]"
                  />

                  {/* Real Compact Mechanical Keyboard Cutout */}
                  <picture>
                    <source srcSet="/images/promo/promo-kb-cutout.webp" type="image/webp" />
                    <img
                      src="/images/promo/promo-kb-cutout.png"
                      alt=""
                      width={460}
                      height={197}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="dt-promo-kb-float absolute -bottom-3 -right-2 w-[210px] select-none object-contain drop-shadow-[0_16px_22px_rgba(11,13,18,0.62)] sm:w-[228px]"
                    />
                  </picture>
                </div>
              </div>

              {/* Right Horizontal Scrollable Cards (Touch swipe on small screens, arrows on md+) */}
              <div className="relative flex min-w-0 flex-1 items-center md:px-3">
                <button
                  type="button"
                  onClick={() => scrollShowcase(trackRef, -460)}
                  aria-label={`Scroll ${spotlightBrand.name} deals left`}
                  className="hidden md:flex absolute -left-1 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary/70 bg-surface text-text shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
                >
                  <Icon icon={ChevronLeft} size="default" />
                </button>

                <div
                  ref={trackRef}
                  className="dt-thin-scroll flex w-full snap-x snap-proximity gap-4 overflow-x-auto scroll-smooth px-0 py-1 touch-pan-x md:px-2"
                >
                  {spotlightProducts.map((product) => (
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
                  onClick={() => scrollShowcase(trackRef, 460)}
                  aria-label={`Scroll ${spotlightBrand.name} deals right`}
                  className="hidden md:flex absolute -right-1 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary/70 bg-surface text-text shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
                >
                  <Icon icon={ChevronRight} size="default" />
                </button>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Dual-Row White-on-Black Scrolling Brand Marquee (Small & Big Screens) */}
        <Reveal index={0} className="space-y-4">
          <h3 data-scroll-heading className="font-heading text-xl font-semibold text-text">
            Trusted Hardware Brands
          </h3>

          <div
            data-scroll-marquee
            data-scroll-band
            className="relative overflow-hidden rounded-[22px] border border-white/10 bg-[#050608] pt-8 pb-5 shadow-card-hover"
          >
            {/* Soft Left / Right Edge Fade Masks */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#050608] to-transparent sm:w-16"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#050608] to-transparent sm:w-16"
            />

            <div className="space-y-6">
              {/* Row 1: Continuous Leftward Logo Marquee */}
              <div className="overflow-hidden">
                <div className="dt-marquee-track dt-marquee-left flex w-max items-center">
                  {[...rowOneBrands, ...rowOneBrands].map((brand, idx) => (
                    <Link
                      key={`r1-${brand.id}-${idx}`}
                      to={buildBrandRoute(brand.slug)}
                      aria-label={`Explore ${brand.name} gear`}
                      className="flex shrink-0 items-center justify-center px-6 py-1.5 opacity-90 transition-opacity duration-200 hover:opacity-100 sm:px-9"
                    >
                      <BrandLogoMark slug={brand.slug} name={brand.name} logoUrl={brand.logoUrl} />
                    </Link>
                  ))}
                </div>
              </div>

              {/* Row 2: Continuous Rightward Logo Marquee */}
              <div className="overflow-hidden">
                <div className="dt-marquee-track dt-marquee-right flex w-max items-center">
                  {[...rowTwoBrands, ...rowTwoBrands].map((brand, idx) => (
                    <Link
                      key={`r2-${brand.id}-${idx}`}
                      to={buildBrandRoute(brand.slug)}
                      aria-label={`Explore ${brand.name} gear`}
                      className="flex shrink-0 items-center justify-center px-6 py-1.5 opacity-90 transition-opacity duration-200 hover:opacity-100 sm:px-9"
                    >
                      <BrandLogoMark slug={brand.slug} name={brand.name} logoUrl={brand.logoUrl} />
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative z-20 mt-6 flex justify-end px-5 sm:px-7">
              <Link
                to={ROUTE_PATHS.BRANDS}
                className="group inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white sm:text-sm"
              >
                <span>Explore all brands</span>
                <Icon
                  icon={ArrowUpRight}
                  size="dense"
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
