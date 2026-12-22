/**
 * @file src/views/components/account/login-split-panel.view.jsx
 * @description Left-hand gradient brand highlights panel on the split Account authentication screen.
 * @layer View
 * @usedBy AccountPage.
 */

import { ShieldCheck, Truck, Verified } from 'lucide-react';
import { STORE_INFO } from '../../../constants/app-config.constant.js';
import { GameDealsLogo } from '../common/gamedeals-logo.view.jsx';
import { Icon } from '../common/icon.view.jsx';

const HIGHLIGHTS = [
  {
    title: 'Genuine Hardware Only',
    detail: '100% factory-sealed keyboards, mice, monitors, and audio gear.',
    Icon: Verified,
  },
  {
    title: '1-Year Nepal Warranty',
    detail: 'Protected against manufacturing defects with fast local support.',
    Icon: ShieldCheck,
  },
  {
    title: 'Fast Delivery Across Nepal',
    detail: 'NPR 100 inside Kathmandu Valley and tracked courier nationwide.',
    Icon: Truck,
  },
];

/**
 * Renders the left gradient highlight panel for the split Account screen.
 * @returns {JSX.Element} Brand highlight panel.
 */
export function LoginSplitPanel() {
  return (
    <div className="relative flex flex-col justify-between overflow-hidden rounded-card p-7 text-white sm:p-10 dt-hero-gradient">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#0B0D12]/35" />
      <div className="relative z-10 space-y-6">
        <div className="inline-flex rounded-card bg-surface/95 px-3.5 py-2 shadow-sm dark:bg-[#0B0D12]/85">
          <GameDealsLogo variant="full" size="md" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/80">
            {STORE_INFO.TAGLINE}
          </p>
          <h1 className="font-heading text-3xl font-bold text-white sm:text-4xl">
            Good to have you back.
          </h1>
          <p className="max-w-md text-sm text-white/90">
            Track your gear orders, speed through Nepal checkout, and keep warranty details in one
            place.
          </p>
        </div>
      </div>

      <ul className="relative z-10 mt-8 space-y-4">
        {HIGHLIGHTS.map(({ title, detail, Icon: HighlightIcon }, idx) => (
          <li
            key={title}
            style={{ '--item-index': idx }}
            className="dt-stagger-row flex items-start gap-3 rounded-control bg-[#0B0D12]/45 p-3.5 backdrop-blur-sm"
          >
            <Icon icon={HighlightIcon} size="default" className="mt-0.5 shrink-0 text-signal" />
            <div>
              <p className="text-sm font-semibold text-white">{title}</p>
              <p className="text-xs text-white/80">{detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
