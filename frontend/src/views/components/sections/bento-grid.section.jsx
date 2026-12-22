/**
 * @file src/views/components/sections/bento-grid.section.jsx
 * @description Bento feature grid linking to desk setups, switches/keyboards, headphones, mice, Instagram support, gear comparison, and hardware tester.
 * @layer View
 * @usedBy HomePage.
 */

import {
  Activity,
  ArrowUpRight,
  Cpu,
  GitCompareArrows,
  Headphones,
  Instagram,
  Layers,
  Mouse,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { STORE_INFO } from '../../../constants/app-config.constant.js';
import { ROUTE_PATHS, buildCategoryRoute } from '../../../constants/route-paths.constant.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the asymmetric 7-tile Bento feature grid on the Home page.
 * @returns {JSX.Element} Bento grid section.
 */
export function BentoGridSection() {
  return (
    <section className="py-12 md:py-16">
      <div className="dt-container space-y-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary-text">
            Explore By Craft
          </p>
          <h2 data-scroll-heading className="font-heading text-text">
            Build, Compare & Test Every Component
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-6">
          {/* 1. Desk Setups */}
          <div data-scroll-card className="md:col-span-3">
            <Link
              to={ROUTE_PATHS.PRODUCTS}
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex h-full flex-col justify-between p-6"
            >
              <div className="relative z-10 flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/15 text-primary-text">
                  <Icon icon={Layers} size="default" />
                </span>
                <Icon
                  icon={ArrowUpRight}
                  size="default"
                  className="text-text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-signal-text"
                />
              </div>
              <div className="relative z-10 mt-6 space-y-1">
                <h3 className="font-heading text-xl font-bold text-text">Complete Desk Setups</h3>
                <p className="text-sm text-text-muted">
                  Monitors, gas-spring arms, desk lights, and coiled cables built for clean
                  ergonomics.
                </p>
              </div>
            </Link>
          </div>

          {/* 2. Compare Gear */}
          <div data-scroll-card className="md:col-span-3">
            <Link
              to={ROUTE_PATHS.COMPARE}
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex h-full flex-col justify-between p-6"
            >
              <div className="relative z-10 flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-control bg-signal/15 text-signal-text">
                  <Icon icon={GitCompareArrows} size="default" />
                </span>
                <Icon
                  icon={ArrowUpRight}
                  size="default"
                  className="text-text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-signal-text"
                />
              </div>
              <div className="relative z-10 mt-6 space-y-1">
                <h3 className="font-heading text-xl font-bold text-text">
                  Compare Gear Side by Side
                </h3>
                <p className="text-sm text-text-muted">
                  Same category. Up to 3 products. Highlight differences and spot the best NPR
                  value.
                </p>
              </div>
            </Link>
          </div>

          {/* 3. Switches & Keyboards */}
          <div data-scroll-card className="md:col-span-2">
            <Link
              to={buildCategoryRoute('keyboard')}
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex h-full flex-col justify-between p-5"
            >
              <Icon icon={Cpu} size="default" className="relative z-10 text-primary-text" />
              <div className="relative z-10 mt-5 space-y-1">
                <h4 className="font-heading font-semibold text-text">Switches & Keyboards</h4>
                <p className="text-xs text-text-muted">
                  Magnetic Hall Effect, gasket 75%, and pre-lubed linear packs.
                </p>
              </div>
            </Link>
          </div>

          {/* 4. Headphones */}
          <div data-scroll-card className="md:col-span-2">
            <Link
              to={buildCategoryRoute('headphones')}
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex h-full flex-col justify-between p-5"
            >
              <Icon icon={Headphones} size="default" className="relative z-10 text-signal-text" />
              <div className="relative z-10 mt-5 space-y-1">
                <h4 className="font-heading font-semibold text-text">Headphones & Audio</h4>
                <p className="text-xs text-text-muted">
                  Low-latency esports headsets, ANC over-ears, and studio monitors.
                </p>
              </div>
            </Link>
          </div>

          {/* 5. Mouse Grip */}
          <div data-scroll-card className="md:col-span-2">
            <Link
              to={buildCategoryRoute('mouse')}
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex h-full flex-col justify-between p-5"
            >
              <Icon icon={Mouse} size="default" className="relative z-10 text-success-text" />
              <div className="relative z-10 mt-5 space-y-1">
                <h4 className="font-heading font-semibold text-text">Mouse Grip & Sensors</h4>
                <p className="text-xs text-text-muted">
                  Claw, palm, and fingertip shapes with PAW3395 & Focus Pro sensors.
                </p>
              </div>
            </Link>
          </div>

          {/* 6. Hardware Tester */}
          <div data-scroll-card className="md:col-span-4">
            <Link
              to={ROUTE_PATHS.HARDWARE_TESTER}
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex h-full flex-col justify-between border-primary/30 bg-primary/5 p-6"
            >
              <div className="relative z-10 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-pill bg-primary/15 px-3 py-1 text-xs font-semibold text-primary-text">
                  <Icon icon={Activity} size="dense" />
                  Free Browser Tool
                </span>
                <Icon
                  icon={ArrowUpRight}
                  size="default"
                  className="text-primary-text transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </div>
              <div className="relative z-10 mt-5 space-y-1">
                <h3 className="font-heading text-xl font-bold text-text">
                  Put Your Gear to the Test
                </h3>
                <p className="text-sm text-text-muted">
                  Verify every key switch, mouse polling rate (Hz), gamepad axes, and L/R stereo
                  channels online—no downloads required.
                </p>
              </div>
            </Link>
          </div>

          {/* 7. Instagram Support */}
          <div data-scroll-card className="md:col-span-2">
            <a
              href={STORE_INFO.INSTAGRAM_URL}
              target="_blank"
              rel="noreferrer"
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex h-full flex-col justify-between p-6"
            >
              <div className="relative z-10 flex items-center justify-between">
                <Icon icon={Instagram} size="default" className="text-signal-text" />
                <Icon
                  icon={ArrowUpRight}
                  size="default"
                  className="text-text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-signal-text"
                />
              </div>
              <div className="relative z-10 mt-5 space-y-1">
                <h4 className="font-heading font-semibold text-text">Instagram Tech Support</h4>
                <p className="text-xs text-text-muted">
                  DM {STORE_INFO.INSTAGRAM_HANDLE} for switch demos, compatibility help & custom
                  orders.
                </p>
              </div>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
