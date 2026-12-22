/**
 * @file src/views/components/sections/hero.section.jsx
 * @description Centered Home Hero with animated gradient headline, rAF-lerped pointer spotlight, 3D tilt RGB-wave keyboard SVG, magnetic CTA, and quick-jump chips.
 * @layer View
 * @usedBy HomePage.
 */

import { ArrowUpRight, Award, Gauge, Package } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { STORE_INFO } from '../../../constants/app-config.constant.js';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { useMagnetic } from '../../../controllers/use-magnetic.controller.js';
import { getLenisInstance } from '../../../controllers/use-scroll-motion.controller.js';
import { GameDealsText } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';

/**
 * Smooth-scrolls the viewport to a section element by ID using Lenis when active.
 * @param {string} targetId - Target section DOM ID.
 * @returns {void}
 */
function scrollToSection(targetId) {
  const el = document.getElementById(targetId);
  if (!el) return;
  const lenis = getLenisInstance();
  if (lenis) {
    lenis.scrollTo(el, { offset: -88, duration: 1.05 });
    return;
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Renders an interactive quick-jump icon chip with a gentle scroll-cue bob.
 * @param {{ targetId: string, label: string, Icon: import('lucide-react').LucideIcon, bobDelayMs?: number }} props - Quick-jump props.
 * @returns {JSX.Element} Icon + label trigger button.
 */
function HeroQuickJump({ targetId, label, Icon: JumpIcon, bobDelayMs = 0 }) {
  return (
    <button
      type="button"
      onClick={() => scrollToSection(targetId)}
      style={{ animationDelay: `${bobDelayMs}ms` }}
      className="dt-scroll-bob group flex flex-col items-center gap-1.5 rounded-2xl border border-transparent px-4 py-2.5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:bg-surface hover:shadow-md active:scale-95"
    >
      <Icon
        icon={JumpIcon}
        size="default"
        className="text-primary-text transition-transform duration-200 group-hover:scale-110 group-hover:text-signal-text"
      />
      <span className="text-xs font-medium text-text">{label}</span>
    </button>
  );
}

/**
 * Renders the Home Hero section with animated-gradient headline, rAF-lerped spotlight/tilt, and a continuous front-only interactive RGB keyboard.
 * @returns {JSX.Element} Hero section landmark.
 */
export function HeroSection() {
  const spotlightRef = useRef(null);
  const tiltWrapperRef = useRef(null);
  const kbSheenRef = useRef(null);
  const kbShadowRef = useRef(null);
  const targetRef = useRef({
    x: 50,
    y: 45,
    nx: 0,
    ny: 0,
    active: false,
    kbX: 50,
    kbY: 50,
    kbNx: 0,
    kbNy: 0,
    kbActive: false,
  });
  const currentRef = useRef({
    x: 50,
    y: 45,
    rotX: 0,
    rotY: 0,
    opacity: 0,
    kbX: 50,
    kbY: 50,
    sheenOpacity: 0,
  });
  const rafRef = useRef(null);
  const { ref: ctaRef, magneticHandlers: ctaMagneticHandlers } = useMagnetic({ maxOffset: 8 });

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stepLerp = () => {
    rafRef.current = null;
    const t = targetRef.current;
    const c = currentRef.current;
    const targetOpacity = t.active ? 1 : 0;
    const targetSheenOpacity = t.kbActive ? 1 : 0;
    const targetRotX = t.kbActive ? -t.kbNy * 9 : t.active ? -t.ny * 3 : 0;
    const targetRotY = t.kbActive ? t.kbNx * 19 : t.active ? t.nx * 5 : 0;

    c.x += (t.x - c.x) * 0.16;
    c.y += (t.y - c.y) * 0.16;
    c.rotX += (targetRotX - c.rotX) * 0.16;
    c.rotY += (targetRotY - c.rotY) * 0.16;
    c.opacity += (targetOpacity - c.opacity) * 0.16;
    c.kbX += (t.kbX - c.kbX) * 0.2;
    c.kbY += (t.kbY - c.kbY) * 0.2;
    c.sheenOpacity += (targetSheenOpacity - c.sheenOpacity) * 0.16;

    if (spotlightRef.current) {
      spotlightRef.current.style.opacity = c.opacity.toFixed(3);
      spotlightRef.current.style.background = `radial-gradient(420px circle at ${c.x.toFixed(1)}% ${c.y.toFixed(1)}%, rgba(124, 92, 255, 0.14), transparent 65%)`;
    }

    if (tiltWrapperRef.current) {
      tiltWrapperRef.current.style.transform = `rotateX(${c.rotX.toFixed(2)}deg) rotateY(${c.rotY.toFixed(2)}deg)`;
    }

    if (kbSheenRef.current) {
      kbSheenRef.current.style.opacity = c.sheenOpacity.toFixed(3);
      kbSheenRef.current.style.background = `radial-gradient(240px circle at ${c.kbX.toFixed(1)}% ${c.kbY.toFixed(1)}%, rgba(255, 255, 255, 0.34) 0%, rgba(124, 92, 255, 0.18) 38%, transparent 72%), linear-gradient(${(108 + c.rotY * 1.4).toFixed(1)}deg, transparent 22%, rgba(255, 255, 255, 0.14) ${Math.max(0, c.kbX - 10).toFixed(1)}%, rgba(34, 211, 238, 0.2) ${c.kbX.toFixed(1)}%, transparent ${Math.min(100, c.kbX + 18).toFixed(1)}%)`;
    }

    if (kbShadowRef.current) {
      kbShadowRef.current.style.transform = `translateX(${(c.rotY * 0.7).toFixed(1)}px)`;
    }

    const stillMoving =
      Math.abs(t.x - c.x) > 0.05 ||
      Math.abs(t.y - c.y) > 0.05 ||
      Math.abs(targetRotX - c.rotX) > 0.04 ||
      Math.abs(targetRotY - c.rotY) > 0.04 ||
      Math.abs(targetOpacity - c.opacity) > 0.01 ||
      Math.abs(t.kbX - c.kbX) > 0.08 ||
      Math.abs(t.kbY - c.kbY) > 0.08 ||
      Math.abs(targetSheenOpacity - c.sheenOpacity) > 0.01;

    if (stillMoving) {
      rafRef.current = requestAnimationFrame(stepLerp);
    } else if (!t.active && !t.kbActive && tiltWrapperRef.current) {
      tiltWrapperRef.current.style.removeProperty('will-change');
    }
  };

  const scheduleLerp = () => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches) return;
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(stepLerp);
    }
  };

  const handleMouseMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    targetRef.current = {
      ...targetRef.current,
      x,
      y,
      nx: (x - 50) / 50,
      ny: (y - 50) / 50,
      active: true,
    };
    if (tiltWrapperRef.current) {
      tiltWrapperRef.current.style.willChange = 'transform';
    }
    scheduleLerp();
  };

  const handleMouseLeave = () => {
    targetRef.current = {
      ...targetRef.current,
      nx: 0,
      ny: 0,
      active: false,
      kbNx: 0,
      kbNy: 0,
      kbActive: false,
    };
    scheduleLerp();
  };

  const handleKbMouseMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const kbX = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
    const kbY = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
    targetRef.current = {
      ...targetRef.current,
      kbX,
      kbY,
      kbNx: (kbX - 50) / 50,
      kbNy: (kbY - 50) / 50,
      kbActive: true,
    };
    if (tiltWrapperRef.current) {
      tiltWrapperRef.current.style.willChange = 'transform';
    }
    scheduleLerp();
  };

  const handleKbMouseLeave = () => {
    targetRef.current = {
      ...targetRef.current,
      kbNx: 0,
      kbNy: 0,
      kbActive: false,
    };
    scheduleLerp();
  };

  return (
    <section
      data-scroll-hero
      data-pause-offscreen
      data-spotlight
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="dt-spotlight-surface relative overflow-hidden border-b border-border py-10 md:py-14"
    >
      {/* Zero-blur ambient Plasma & Signal radial glow + rAF-lerped cursor spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/2 h-[380px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(124, 92, 255, 0.55) 0%, rgba(34, 211, 238, 0.25) 45%, transparent 72%)',
        }}
      />
      <div
        ref={spotlightRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0"
      />

      <div className="dt-container relative z-10 flex min-h-[calc(100vh-120px)] flex-col justify-between gap-8">
        {/* Top Centered Display Headline */}
        <div data-scroll-hero-copy className="space-y-3 pt-2 text-center">
          <h1
            data-scroll-hero-headline
            className="animated-gradient-text mx-auto w-fit font-heading text-4xl font-bold tracking-tight sm:text-6xl lg:text-[72px] lg:leading-[1.08]"
          >
            Build Your Battlestation
          </h1>
          <p
            data-scroll-hero-item
            className="mx-auto max-w-xl text-sm text-text-muted sm:text-base"
          >
            Genuine gaming gear, delivered across Nepal.
          </p>
        </div>

        {/* Clean Front-Only Floating HQ RGB Topographic Keyboard with Continuous Sway, Shadow & Mouse Reflection */}
        <div data-scroll-hero-stage className="mx-auto w-full max-w-[580px] py-4">
          <div
            onMouseMove={handleKbMouseMove}
            onMouseLeave={handleKbMouseLeave}
            className="dt-hero-kb-stage relative mx-auto w-full cursor-pointer"
          >
            <div
              ref={tiltWrapperRef}
              style={{ transformStyle: 'preserve-3d' }}
              className="mx-auto w-full"
            >
              <div
                className="dt-hero-kb-3d relative mx-auto aspect-[3095/1044] w-full"
                role="img"
                aria-label="Topographic RGB 75% mechanical keyboard"
              >
                {/* Contour-Matched Obsidian Rear Chassis Depth Layers (Front-Only Silhouette, Zero Back Face) */}
                {[
                  { z: '-3px', bg: '#1B202E' },
                  { z: '-6px', bg: '#131722' },
                  { z: '-9px', bg: '#0B0E16' },
                ].map((layer) => (
                  <div
                    key={layer.z}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: layer.bg,
                      transform: `translateZ(${layer.z})`,
                      WebkitMaskImage: "url('/images/hero/hero-topographic-kb-hq.webp')",
                      WebkitMaskSize: '100% 100%',
                      WebkitMaskRepeat: 'no-repeat',
                      maskImage: "url('/images/hero/hero-topographic-kb-hq.webp')",
                      maskSize: '100% 100%',
                      maskRepeat: 'no-repeat',
                    }}
                  />
                ))}

                {/* Front Face Only — High-Resolution Cutout + Masked Interactive Light Reflection */}
                <div className="relative h-full w-full" style={{ transform: 'translateZ(8px)' }}>
                  <picture className="block h-full w-full">
                    <source
                      srcSet="/images/hero/hero-topographic-kb-hq.webp"
                      type="image/webp"
                    />
                    <img
                      src="/images/hero/hero-topographic-kb-hq.png"
                      alt="Topographic RGB 75% mechanical keyboard"
                      width={900}
                      height={304}
                      fetchpriority="high"
                      decoding="async"
                      className="h-full w-full select-none object-contain drop-shadow-[0_18px_24px_rgba(15,23,42,0.38)]"
                      draggable={false}
                    />
                  </picture>
                  {/* Masked Ambient Keycap Shimmer + Mouse-Tracked Specular Reflection */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                    style={{
                      WebkitMaskImage: "url('/images/hero/hero-topographic-kb-hq.webp')",
                      WebkitMaskSize: '100% 100%',
                      WebkitMaskRepeat: 'no-repeat',
                      maskImage: "url('/images/hero/hero-topographic-kb-hq.webp')",
                      maskSize: '100% 100%',
                      maskRepeat: 'no-repeat',
                    }}
                  >
                    <div className="dt-hero-kb-ambient-sheen absolute inset-0 opacity-85" />
                    <div ref={kbSheenRef} className="absolute inset-0 opacity-0" />
                  </div>
                </div>
              </div>
            </div>

            {/* Layered Studio Floor Keyboard Shadow (Tracks Float Height & Pointer Turn) */}
            <div ref={kbShadowRef} aria-hidden="true" className="pointer-events-none mt-3">
              <div className="dt-hero-kb-shadow flex flex-col items-center">
                <div
                  className="h-9 w-[92%] rounded-full"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(15, 23, 42, 0.34) 0%, rgba(15, 23, 42, 0.14) 50%, transparent 76%)',
                  }}
                />
                <div
                  className="-mt-6 h-4 w-[76%] rounded-full"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(15, 23, 42, 0.46) 0%, rgba(15, 23, 42, 0.18) 54%, transparent 80%)',
                  }}
                />
                <div
                  className="-mt-5 hidden h-6 w-[78%] rounded-full opacity-55 dark:block"
                  style={{
                    background:
                      'radial-gradient(ellipse at center, rgba(124, 92, 255, 0.42) 0%, rgba(34, 211, 238, 0.16) 55%, transparent 78%)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Asymmetric Row: Brand Copy + Magnetic Shop CTA & Quick-Jump Icons */}
        <div
          data-scroll-hero-item
          className="flex flex-col justify-between gap-8 pb-2 sm:flex-row sm:items-end"
        >
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="font-heading text-base font-bold leading-snug text-text sm:text-lg">
                Premium Tech Gear,
                <br />
                Only at <GameDealsText />.
              </p>
              <p className="text-xs text-text-muted">{STORE_INFO.TAGLINE}</p>
            </div>

            <Link
              ref={ctaRef}
              {...ctaMagneticHandlers}
              to={ROUTE_PATHS.PRODUCTS}
              className="group inline-flex min-h-[40px] items-center gap-1.5 rounded-pill border border-border bg-surface/80 px-4 py-2 text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary-text active:scale-[0.96]"
            >
              <span>Shop all gear</span>
              <Icon
                icon={ArrowUpRight}
                size="dense"
                className="text-signal-text transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </Link>
          </div>

          {/* Staggered Quick-Jump Icon Cluster */}
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex w-full justify-start sm:justify-center sm:pr-4">
              <HeroQuickJump
                targetId="new-arrivals"
                label="New Arrival"
                Icon={Package}
                bobDelayMs={0}
              />
            </div>
            <div className="flex items-start gap-4">
              <HeroQuickJump
                targetId="overclocked-offers"
                label="Overclocked Offers"
                Icon={Gauge}
                bobDelayMs={350}
              />
              <HeroQuickJump targetId="top-gear" label="Top Gear" Icon={Award} bobDelayMs={700} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
