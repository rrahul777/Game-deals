/**
 * @file src/views/pages/categories.page.jsx
 * @description Directory page displaying hardware categories with live item counts and links.
 * @layer View
 * @usedBy AppRoutes (`/categories`).
 */

import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS, buildCategoryRoute } from '../../constants/route-paths.constant.js';
import { useProductListController } from '../../controllers/product-list.controller.js';
import { GameDealsText } from '../components/common/gamedeals-logo.view.jsx';
import { Icon } from '../components/common/icon.view.jsx';

/**
 * Renders the categories directory page.
 * @returns {JSX.Element} Categories directory page.
 */
export function CategoriesPage() {
  const { categories, products: catalog } = useProductListController();

  return (
    <div className="dt-container space-y-8 py-8 md:py-12">
      <div className="space-y-2 border-b border-border pb-6">
        <nav aria-label="Breadcrumb" className="text-xs text-text-muted">
          <Link to={ROUTE_PATHS.HOME} className="hover:text-text">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="text-text">Categories</span>
        </nav>
        <h1 data-scroll-heading className="font-heading text-3xl font-bold text-text md:text-4xl">
          All Categories
        </h1>
        <p className="max-w-2xl text-sm text-text-muted">
          Explore all {categories.length} <GameDealsText /> hardware categories, from magnetic
          keyboards and wireless mice to racing wheels and studio controllers.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {categories.map((cat) => {
          const count = catalog.filter((p) => p.categorySlug === cat.slug).length;
          return (
            <Link
              key={cat.id}
              to={buildCategoryRoute(cat.slug)}
              data-scroll-card
              data-spotlight
              className="dt-card dt-card-interactive dt-spotlight-surface group flex flex-col justify-between p-5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-lg font-bold text-text">{cat.name}</h2>
                  <span className="rounded-pill bg-surface-2 px-2.5 py-0.5 font-mono text-xs text-signal-text">
                    {count}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-text-muted">{cat.description}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary-text">
                Browse {cat.name}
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
