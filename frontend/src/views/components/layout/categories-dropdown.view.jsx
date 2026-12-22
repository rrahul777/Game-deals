/**
 * @file src/views/components/layout/categories-dropdown.view.jsx
 * @description Smooth 3-column stacked-icon mega-menu dropdown displaying 14 primary categories and a full-width "More (6)" expansion row.
 * @layer View
 * @usedBy SiteHeaderView.
 */

import {
  AudioLines,
  BatteryCharging,
  Cable,
  Camera,
  ChevronDown,
  CircleDot,
  Cpu,
  Disc,
  Gamepad2,
  Headphones,
  Keyboard,
  Layers,
  Mic,
  Monitor,
  Mouse,
  Projector,
  Sliders,
  Speaker,
  Square,
  Wrench,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { buildCategoryRoute } from '../../../constants/route-paths.constant.js';
import { partitionNavCategories } from '../../../models/category.model.js';
import { getCategoriesSync } from '../../../services/product.service.js';
import { AccordionPanel } from '../common/accordion-panel.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const ICON_MAP = {
  Keyboard,
  Mouse,
  Monitor,
  Layers,
  Headphones,
  Square,
  Cable,
  Camera,
  Zap,
  Gamepad2,
  Disc,
  BatteryCharging,
  Speaker,
  Cpu,
  Wrench,
  AudioLines,
  Mic,
  Projector,
  CircleDot,
  Sliders,
};

/**
 * Renders the Categories 3-column icon-above-label dropdown matching the smooth reference flow.
 * @param {{ onClose: () => void }} props - Callback invoked when a category is selected.
 * @returns {JSX.Element} Mega-menu dropdown panel.
 */
export function CategoriesDropdown({ onClose }) {
  const [showOverflow, setShowOverflow] = useState(false);
  const categories = getCategoriesSync();
  const { primary, overflow } = partitionNavCategories(categories);

  const renderTile = (cat, index, { animate = true, staggerOffset = 0 } = {}) => {
    const CatIcon = ICON_MAP[cat.iconName] || Cpu;
    return (
      <Link
        key={cat.id}
        to={buildCategoryRoute(cat.slug)}
        onClick={onClose}
        style={{
          '--stagger-index': index,
          ...(staggerOffset > 0 ? { '--stagger-offset': staggerOffset } : {}),
        }}
        className={`${animate ? 'dt-dropdown-item ' : ''}group flex flex-col items-center justify-center gap-2 rounded-xl border border-transparent px-2 py-3 text-center transition-all duration-[var(--dur-base)] ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-primary/35 hover:bg-surface-2 hover:shadow-sm`}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] group-hover:scale-110 group-hover:text-primary-text">
          <Icon icon={CatIcon} size="default" />
        </span>
        <span className="line-clamp-2 text-[11px] font-medium leading-tight text-text">
          {cat.name}
        </span>
      </Link>
    );
  };

  return (
    <div className="absolute left-1/2 top-full z-50 w-[min(92vw,420px)] -translate-x-1/2 pt-3">
      <div className="dt-card dt-dropdown-pop p-3.5 shadow-2xl">
        <div className="grid grid-cols-3 gap-1.5">
          {primary.map((cat, idx) => renderTile(cat, idx))}
        </div>

        <AccordionPanel id="categories-more-panel" isOpen={showOverflow}>
          <div
            key={showOverflow ? 'overflow-open' : 'overflow-closed'}
            className="mt-1.5 grid grid-cols-3 gap-1.5"
          >
            {overflow.map((cat, idx) =>
              renderTile(cat, idx, { animate: showOverflow, staggerOffset: 2 })
            )}
          </div>
        </AccordionPanel>

        {/* Full-width "More (6)" toggle row */}
        <button
          type="button"
          onClick={() => setShowOverflow((prev) => !prev)}
          aria-expanded={showOverflow}
          aria-controls="categories-more-panel"
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-surface-2/60 py-2.5 text-xs font-semibold text-text-muted transition-all duration-[var(--dur-base)] hover:border-primary/40 hover:bg-surface-2 hover:text-text"
        >
          <span>{showOverflow ? 'Show less' : `More (${overflow.length})`}</span>
          <Icon
            icon={ChevronDown}
            size="dense"
            className={`transition-transform duration-[var(--dur-medium)] ${
              showOverflow ? 'rotate-180' : ''
            }`}
            style={{ transitionTimingFunction: 'var(--ease-in-out)' }}
          />
        </button>
      </div>
    </div>
  );
}
