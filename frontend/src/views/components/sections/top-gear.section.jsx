/**
 * @file src/views/components/sections/top-gear.section.jsx
 * @description Top Gear hall-of-fame animated workstation setup visual paired with a New-Arrivals-style horizontal product carousel.
 * @layer View
 * @usedBy HomePage.
 */

import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Headphones,
  ShieldCheck,
  Trophy,
  Zap,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useWormPagination } from '../../../controllers/use-worm-pagination.controller.js';
import { Icon } from '../common/icon.view.jsx';
import { Reveal } from '../common/reveal.view.jsx';
import { WormPagination } from '../common/worm-pagination.view.jsx';
import { ProductCard } from '../product/product-card.view.jsx';

/**
 * Scrolls the Top Gear horizontal strip smoothly left or right.
 * @param {import('react').MutableRefObject<HTMLElement|null>} trackRef - Scrollable track ref.
 * @param {number} delta - Scroll pixel delta.
 * @returns {void}
 */
function scrollTopGear(trackRef, delta) {
  const el = trackRef.current;
  if (!el) return;
  el.scrollBy({ left: delta, behavior: 'smooth' });
}

/**
 * Renders the animated movie-like cyber plasma overlay inside the battlestation monitor screen.
 * @returns {JSX.Element} Canvas movie layer.
 */
function MonitorMovieCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let ctx = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      return undefined;
    }
    if (!ctx) return undefined;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const width = (canvas.width = 480);
    const height = (canvas.height = 320);

    const particles = Array.from({ length: 28 }, (_, idx) => ({
      x: (idx * 73) % width,
      y: (idx * 41) % height,
      vx: ((idx % 5) - 2) * 0.45 + 0.35,
      vy: -0.45 - (idx % 4) * 0.25,
      size: 1.3 + (idx % 3) * 0.9,
      hue: idx % 2 === 0 ? '#22D3EE' : '#9D82FF',
      phase: idx * 0.7,
    }));

    let rafId = null;
    let time = 0;
    let isVisible = true;
    let observer = null;

    const drawFrame = () => {
      rafId = null;
      ctx.clearRect(0, 0, width, height);

      // Sweeping holographic scanner beam
      const sweepX = (Math.sin(time * 0.022) + 1) * 0.5 * width;
      const beamGrad = ctx.createLinearGradient(sweepX - 70, 0, sweepX + 70, 0);
      beamGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
      beamGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.18)');
      beamGrad.addColorStop(1, 'rgba(124, 92, 255, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, width, height);

      // Pulsing cyber aura behind visor & lightning arcs
      const pulse = 0.5 + 0.5 * Math.sin(time * 0.055);
      const auraGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.44,
        12,
        width * 0.5,
        height * 0.44,
        155
      );
      auraGrad.addColorStop(0, `rgba(124, 92, 255, ${0.14 + pulse * 0.14})`);
      auraGrad.addColorStop(0.55, `rgba(34, 211, 238, ${0.08 + pulse * 0.08})`);
      auraGrad.addColorStop(1, 'rgba(6, 9, 22, 0)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(0, 0, width, height);

      // Animated electric plasma arc strands
      ctx.save();
      ctx.lineWidth = 1.6;
      for (let arc = 0; arc < 2; arc += 1) {
        ctx.strokeStyle = arc === 0 ? 'rgba(34, 211, 238, 0.45)' : 'rgba(157, 130, 255, 0.45)';
        ctx.beginPath();
        const baseY = arc === 0 ? height * 0.42 : height * 0.54;
        for (let x = 0; x <= width; x += 24) {
          const wave =
            Math.sin(x * 0.03 + time * (arc === 0 ? 0.08 : -0.07) + arc * 2) * 14 +
            Math.cos(x * 0.07 - time * 0.05) * 6;
          if (x === 0) ctx.moveTo(x, baseY + wave);
          else ctx.lineTo(x, baseY + wave);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Floating glowing plasma embers
      for (const p of particles) {
        if (!prefersReduced) {
          p.x = (p.x + p.vx + width) % width;
          p.y = (p.y + p.vy + height) % height;
        }
        const alpha = 0.35 + 0.45 * Math.abs(Math.sin(time * 0.04 + p.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.hue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!prefersReduced && isVisible && !document.hidden) {
        time += 1;
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const syncPlayback = () => {
      const shouldRun = !prefersReduced && isVisible && !document.hidden;
      if (shouldRun && rafId === null) {
        rafId = requestAnimationFrame(drawFrame);
      } else if (!shouldRun && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    drawFrame();

    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(
        ([entry]) => {
          isVisible = Boolean(entry?.isIntersecting);
          syncPlayback();
        },
        { threshold: 0.05 }
      );
      observer.observe(canvas);
    }

    document.addEventListener('visibilitychange', syncPlayback);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full mix-blend-screen"
    />
  );
}

/**
 * Renders the Top Gear showcase with a Hall of Fame battlestation banner (live animated movie screen inside the monitor) and swipeable product track.
 * @param {{ products: Array<import('../../../models/product.model.js').Product> }} props - Catalog products.
 * @returns {JSX.Element} Top Gear section.
 */
export function TopGearSection({ products = [] }) {
  const trackRef = useRef(null);
  const topItems = products.filter((p) => p.isTopGear);
  const { activeIndex, totalDots, wormPillRef, scrollToDot } = useWormPagination({
    trackRef,
    itemCount: topItems.length,
  });

  return (
    <section id="top-gear" data-pause-offscreen className="py-12 md:py-16">
      <div className="dt-container space-y-8">
        {/* Hall of Fame Battlestation Banner (Image 4 layout + Live Animated Movie Monitor) */}
        <Reveal index={0}>
          <div
            data-scroll-band
            data-spotlight
            className="dt-spotlight-surface relative overflow-hidden rounded-[24px] border border-primary/35 bg-[#070B19] text-white shadow-violet-glow"
          >
            {/* Ambient Cosmic Violet & Cyan Glows (zero-blur radial gradients) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(124, 92, 255, 0.24) 0%, transparent 70%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-6 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(34, 211, 238, 0.16) 0%, transparent 70%)',
              }}
            />

            <div className="relative grid items-center lg:grid-cols-12">
              {/* Left Copy & CTA Column */}
              <div className="relative z-20 space-y-5 p-6 sm:p-8 lg:col-span-5 lg:py-10 lg:pl-10 lg:pr-4">
                <div className="inline-flex items-center gap-2 rounded-pill border border-[#5B45FF]/45 bg-[#121633]/90 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white shadow-sm">
                  <Icon icon={Trophy} size="dense" className="text-warning" />
                  Hall of Fame
                </div>

                <h2
                  data-scroll-heading
                  className="font-heading text-3xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-4xl lg:text-[42px]"
                >
                  Level Up Your
                  <span className="relative mt-1 block w-fit pb-1.5">
                    <span className="bg-gradient-to-r from-[#8B5CF6] via-[#6E56FF] to-[#22D3EE] bg-clip-text text-transparent">
                      Setup
                    </span>
                    <svg
                      viewBox="0 0 140 12"
                      aria-hidden="true"
                      className="absolute -bottom-0.5 left-0 h-2.5 w-full"
                      fill="none"
                    >
                      <path
                        d="M3 8 C42 2, 98 2, 137 7"
                        stroke="url(#topgear-setup-underline)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      <defs>
                        <linearGradient
                          id="topgear-setup-underline"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="0%"
                        >
                          <stop offset="0%" stopColor="#7C5CFF" />
                          <stop offset="100%" stopColor="#22D3EE" />
                        </linearGradient>
                      </defs>
                    </svg>
                  </span>
                </h2>

                <p className="max-w-md text-sm leading-relaxed text-[#B4BDD2] sm:text-[15px]">
                  Premium gaming gear, keyboards, mice, monitors and more all in one place at the
                  best NPR prices across Nepal.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <Link
                    to={ROUTE_PATHS.PRODUCTS}
                    className="dt-btn-sweep group inline-flex min-h-[46px] items-center gap-2 rounded-pill bg-gradient-to-r from-[#7C5CFF] to-[#22D3EE] px-6 text-sm font-bold text-white shadow-[0_10px_28px_rgba(124,92,255,0.42)] transition-all duration-200 hover:scale-[1.02] active:scale-95"
                  >
                    <span>Shop Top Gear</span>
                    <Icon
                      icon={ArrowRight}
                      size="dense"
                      className="transition-transform duration-[var(--dur-base)] group-hover:translate-x-1"
                    />
                  </Link>
                </div>

                {/* Trust Highlights Row */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-xs font-medium text-[#D1D7E8]">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon icon={Zap} size="dense" className="text-primary" />
                    Best Prices
                  </span>
                  <span
                    className="hidden h-3.5 w-px bg-white/15 sm:inline-block"
                    aria-hidden="true"
                  />
                  <span className="inline-flex items-center gap-1.5">
                    <Icon icon={ShieldCheck} size="dense" className="text-signal" />
                    Trusted Store
                  </span>
                  <span
                    className="hidden h-3.5 w-px bg-white/15 sm:inline-block"
                    aria-hidden="true"
                  />
                  <span className="inline-flex items-center gap-1.5">
                    <Icon icon={Headphones} size="dense" className="text-accent" />
                    24/7 Support
                  </span>
                </div>
              </div>

              {/* Right Battlestation Stage with Live Animated Movie Inside Monitor */}
              <div className="relative lg:col-span-7">
                <div className="relative mx-auto aspect-[1344/756] w-full overflow-hidden">
                  <picture className="block h-full w-full">
                    <source srcSet="/images/promo/topgear-battlestation.webp" type="image/webp" />
                    <img
                      src="/images/promo/topgear-battlestation.jpg"
                      alt="RGB gaming desk setup with dual speakers, mechanical keyboard, mouse, and monitor"
                      width={920}
                      height={518}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="h-full w-full select-none object-cover"
                    />
                  </picture>

                  {/* Left Edge Seamless Gradient Blend into Banner */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-24 bg-gradient-to-r from-[#070B19] to-transparent lg:block"
                  />

                  {/* Clipped Perspective Monitor Screen Viewport Running Animated Movie */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
                    style={{
                      clipPath:
                        'polygon(47.47% 19.18%, 82.59% 15.87%, 82.51% 62.43%, 47.40% 58.20%)',
                    }}
                  >
                    <div
                      className="relative overflow-hidden bg-[#060916]"
                      style={{
                        position: 'absolute',
                        left: '47.3%',
                        top: '15.5%',
                        width: '35.5%',
                        height: '47.5%',
                        transform: 'perspective(960px) rotateY(-5deg)',
                      }}
                    >
                      <picture className="block h-full w-full">
                        <source srcSet="/images/promo/topgear-monitor-scene.webp" type="image/webp" />
                        <img
                          src="/images/promo/topgear-monitor-scene.jpg"
                          alt=""
                          width={640}
                          height={360}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className="dt-topgear-movie-pan h-full w-full select-none object-cover opacity-95"
                        />
                      </picture>
                      <MonitorMovieCanvas />
                      {/* Subtle Screen Glass Glare */}
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(125deg, rgba(255,255,255,0.12) 0%, transparent 38%, rgba(124,92,255,0.12) 100%)',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Horizontal Scrollable Cards Shelf (Touch swipe on small screens, arrows on md+) */}
        <Reveal index={1}>
          <div>
            <div className="relative md:px-3">
              <button
                type="button"
                onClick={() => scrollTopGear(trackRef, -480)}
                aria-label="Previous top gear"
                className="hidden md:flex absolute -left-1 top-1/2 z-20 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-primary/70 bg-surface text-text shadow-[0_8px_20px_rgba(0,0,0,0.28)] transition-colors hover:border-primary hover:bg-primary hover:text-white active:scale-95 dark:bg-surface-2 dark:text-white"
              >
                <Icon icon={ChevronLeft} size="default" />
              </button>

              <div
                ref={trackRef}
                className="dt-thin-scroll flex snap-x snap-proximity gap-4 overflow-x-auto scroll-smooth px-0 py-1 touch-pan-x md:px-2"
              >
                {topItems.map((product) => (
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
                onClick={() => scrollTopGear(trackRef, 480)}
                aria-label="Next top gear"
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
              label="Top gear pagination"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
