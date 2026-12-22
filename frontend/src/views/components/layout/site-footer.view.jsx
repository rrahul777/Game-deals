/**
 * @file src/views/components/layout/site-footer.view.jsx
 * @description Storefront footer with EXPLORE BRANDS, HARDWARE, SUPPORT, INFORMATION columns, NPR indicator, and motto.
 * @layer View
 * @usedBy MainLayout.
 */

import { ArrowRight, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FEATURE_FLAGS, STORE_INFO } from '../../../constants/app-config.constant.js';
import {
  ROUTE_PATHS,
  buildBrandRoute,
  buildCategoryRoute,
} from '../../../constants/route-paths.constant.js';
import { GameDealsLogo, GameDealsText } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const FOOTER_BRANDS = ['ajazz', 'logitech', 'razer', 'aula', 'keychron', 'gulikit', 'anker'];
const FOOTER_CATEGORIES = [
  { slug: 'keyboard', name: 'Keyboards' },
  { slug: 'mouse', name: 'Gaming Mice' },
  { slug: 'monitor', name: 'Monitors' },
  { slug: 'headphones', name: 'Headphones' },
  { slug: 'controller', name: 'Controllers' },
  { slug: 'mousepads', name: 'Mousepads' },
  { slug: 'switches', name: 'Switches' },
];

/**
 * Renders the complete storefront footer.
 * @returns {JSX.Element} Footer landmark element.
 */
export function SiteFooter() {
  return (
    <footer data-pause-offscreen className="mt-16 border-t border-border bg-surface pt-14 pb-24 md:pb-8">
      <div className="dt-container">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          {/* Brand summary */}
          <div data-scroll-card className="space-y-4 lg:col-span-2">
            <Link to={ROUTE_PATHS.HOME} aria-label={STORE_INFO.NAME}>
              <GameDealsLogo variant="full" size="md" showBadge />
            </Link>
            <p className="max-w-xs text-sm text-text-muted">
              {STORE_INFO.TAGLINE} Genuine gaming keyboards, ultralight mice, monitors, and desk
              peripherals delivered across Nepal.
            </p>
            <div className="space-y-2 text-xs text-text-muted">
              <p className="flex items-center gap-2">
                <Icon icon={MapPin} size="dense" className="text-primary" />
                {STORE_INFO.LOCATION}
              </p>
              <p className="flex items-center gap-2">
                <Icon icon={Phone} size="dense" className="text-primary" />
                {STORE_INFO.PHONE_DISPLAY}
              </p>
              <p className="flex items-center gap-2">
                <Icon icon={Mail} size="dense" className="text-primary" />
                {STORE_INFO.EMAIL}
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <a
                href={STORE_INFO.INSTAGRAM_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-control border border-border bg-surface-2 px-3 py-2 text-xs font-medium text-text hover:border-primary/60"
              >
                <Icon icon={Instagram} size="dense" className="text-signal-text" />
                {STORE_INFO.INSTAGRAM_HANDLE}
              </a>
            </div>
          </div>

          {/* EXPLORE BRANDS */}
          <div data-scroll-card>
            <h3 className="mb-4 font-heading text-xs font-bold uppercase tracking-wider text-text">
              Explore Brands
            </h3>
            <ul className="space-y-2.5 text-sm text-text-muted">
              {FOOTER_BRANDS.map((brand) => (
                <li key={brand}>
                  <Link
                    to={buildBrandRoute(brand)}
                    className="capitalize transition-colors hover:text-text"
                  >
                    {brand}
                  </Link>
                </li>
              ))}
              <li>
                <Link to={ROUTE_PATHS.BRANDS} className="dt-link-pill -ml-3.5 text-primary-text">
                  <span>All brands</span>
                  <Icon icon={ArrowRight} size="dense" />
                </Link>
              </li>
            </ul>
          </div>

          {/* HARDWARE */}
          <div data-scroll-card>
            <h3 className="mb-4 font-heading text-xs font-bold uppercase tracking-wider text-text">
              Hardware
            </h3>
            <ul className="space-y-2.5 text-sm text-text-muted">
              <li>
                <Link to={ROUTE_PATHS.PRODUCTS} className="transition-colors hover:text-text">
                  All Gear
                </Link>
              </li>
              {FOOTER_CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to={buildCategoryRoute(cat.slug)}
                    className="transition-colors hover:text-text"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to={ROUTE_PATHS.CATEGORIES}
                  className="dt-link-pill -ml-3.5 text-primary-text"
                >
                  <span>All 20 categories</span>
                  <Icon icon={ArrowRight} size="dense" />
                </Link>
              </li>
            </ul>
          </div>

          {/* SUPPORT */}
          <div data-scroll-card>
            <h3 className="mb-4 font-heading text-xs font-bold uppercase tracking-wider text-text">
              Support
            </h3>
            <ul className="space-y-2.5 text-sm text-text-muted">
              <li>
                <Link to={ROUTE_PATHS.PLAY_GAME} className="hover:text-text">
                  Play Free Games
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.HARDWARE_TESTER} className="hover:text-text">
                  Hardware Tester
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.COMPARE} className="hover:text-text">
                  Compare Gear
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.CARE} className="hover:text-text">
                  Care & Maintenance
                </Link>
              </li>
              {FEATURE_FLAGS.ENABLE_STOREFRONT_ACCOUNT && (
                <li>
                  <Link to={ROUTE_PATHS.ACCOUNT_ORDERS} className="hover:text-text">
                    Track Your Order
                  </Link>
                </li>
              )}
              <li>
                <Link to={ROUTE_PATHS.SUPPORT} className="hover:text-text">
                  Contact & Store
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.SHIPPING} className="hover:text-text">
                  Shipping & Delivery
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.RETURNS} className="hover:text-text">
                  Returns & Exchanges
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.WARRANTY} className="hover:text-text">
                  1-Year Warranty
                </Link>
              </li>
            </ul>
          </div>

          {/* INFORMATION */}
          <div data-scroll-card>
            <h3 className="mb-4 font-heading text-xs font-bold uppercase tracking-wider text-text">
              Information
            </h3>
            <ul className="space-y-2.5 text-sm text-text-muted">
              <li>
                <Link to={ROUTE_PATHS.ABOUT} className="hover:text-text">
                  About <GameDealsText />
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.PAYMENTS} className="hover:text-text">
                  Payment Options
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.PRIVACY} className="hover:text-text">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to={ROUTE_PATHS.TERMS} className="hover:text-text">
                  Store Terms
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom meta bar */}
        <div className="mt-12 flex flex-col gap-3 border-t border-border pt-6 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <span className="rounded-pill border border-border bg-surface-2 px-2.5 py-1 font-mono text-text">
              Prices in NPR
            </span>
            <span>Cash on Delivery · 10% advance outside Kathmandu Valley</span>
          </div>
          <div className="flex items-center gap-4">
            <span>
              © {new Date().getFullYear()} <GameDealsText />. All rights reserved.
            </span>
            <span className="font-heading font-semibold text-signal-text">
              {STORE_INFO.FOOTER_MOTTO}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
