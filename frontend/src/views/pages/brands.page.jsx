/**
 * @file src/views/pages/brands.page.jsx
 * @description Partner tech & gaming brands directory (/brands) synced with live backend/Admin catalog updates.
 * @layer View
 * @usedBy AppRoutes.
 */

import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS, buildBrandRoute } from '../../constants/route-paths.constant.js';
import { useProductListController } from '../../controllers/product-list.controller.js';
import { resolveMediaUrl } from '../../services/api.service.js';
import { Icon } from '../components/common/icon.view.jsx';

/**
 * Renders the full partner brand directory.
 * @returns {JSX.Element} Brands page view.
 */
export function BrandsPage() {
  const { brands, products: catalog } = useProductListController();

  return (
    <div className="dt-container space-y-8 py-8 md:py-12">
      <div className="space-y-2 border-b border-border pb-6">
        <nav aria-label="Breadcrumb" className="text-xs text-text-muted">
          <Link to={ROUTE_PATHS.HOME} className="hover:text-text">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="text-text">Brands</span>
        </nav>
        <h1 data-scroll-heading className="font-heading text-3xl font-bold text-text md:text-4xl">
          Tech &amp; Gaming Brands in Nepal
        </h1>
        <p className="max-w-2xl text-sm text-text-muted">
          Shop genuine peripherals from trusted international and enthusiast hardware brands.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {brands.map((brand) => {
          const count = catalog.filter((p) => p.brandSlug === brand.slug).length;
          return (
            <Link
              key={brand.id}
              to={buildBrandRoute(brand.slug)}
              data-scroll-card
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex flex-col justify-between p-5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {brand.logoUrl && (
                      <img
                        src={resolveMediaUrl(brand.logoUrl)}
                        alt={`${brand.name} logo`}
                        width={28}
                        height={28}
                        loading="lazy"
                        decoding="async"
                        className="h-7 w-7 shrink-0 rounded bg-white object-contain p-0.5"
                      />
                    )}
                    <h2 className="truncate font-heading text-xl font-bold text-text">
                      {brand.name}
                    </h2>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-signal-text">{count} items</span>
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-text">
                  {brand.origin}
                </p>
                <p className="text-xs leading-relaxed text-text-muted">{brand.tagline}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary-text">
                Shop {brand.name}
                <Icon
                  icon={ArrowRight}
                  size={14}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
