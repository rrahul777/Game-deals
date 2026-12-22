/**
 * @file src/views/components/layout/test-gear-dropdown.view.jsx
 * @description 2x2 Test Gear dropdown with 3D flip tiles (front icon+label, back short description) on desktop hover/focus and direct tap-to-open on touch devices.
 * @layer View
 * @usedBy SiteHeaderView.
 */

import { Gamepad2, Headphones, Keyboard, Mouse } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../../constants/route-paths.constant.js';
import { Icon } from '../common/icon.view.jsx';

const TEST_OPTIONS = [
  {
    tab: 'keyboard',
    label: 'Keyboard',
    desc: 'Test switches, anti-ghosting & codes',
    icon: Keyboard,
  },
  {
    tab: 'mouse',
    label: 'Mouse',
    desc: 'Check 5 buttons, scroll & polling Hz',
    icon: Mouse,
  },
  {
    tab: 'controller',
    label: 'Controller',
    desc: 'Verify sticks, triggers & axes live',
    icon: Gamepad2,
  },
  {
    tab: 'audio',
    label: 'Audio',
    desc: 'Sweep L/R stereo & wave channels',
    icon: Headphones,
  },
];

/**
 * Renders Test Gear 2x2 3D-flip dropdown tiles on desktop and clean tap links on touch devices.
 * @param {{ onClose: () => void }} props - Callback invoked when an option is clicked.
 * @returns {JSX.Element} Test Gear dropdown panel.
 */
export function TestGearDropdown({ onClose }) {
  return (
    <div className="absolute left-1/2 top-full z-50 w-[300px] -translate-x-1/2 pt-3">
      <div className="dt-card dt-dropdown-pop p-3.5 shadow-2xl">
        <div className="grid grid-cols-2 gap-2">
          {TEST_OPTIONS.map(({ tab, label, desc, icon }, idx) => (
            <Link
              key={tab}
              to={`${ROUTE_PATHS.HARDWARE_TESTER}?tab=${tab}`}
              onClick={onClose}
              style={{ '--stagger-index': idx }}
              className="dt-dropdown-item dt-flip-tile group block h-[112px] rounded-xl focus-visible:outline-offset-2"
            >
              <div className="dt-flip-inner h-full w-full">
                {/* Front Face */}
                <div className="dt-flip-face flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl border border-border/70 bg-surface-2/50 px-2.5 py-3 text-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-text">
                    <Icon icon={icon} size="default" />
                  </span>
                  <span className="text-xs font-semibold text-text">{label}</span>
                </div>

                {/* Back Face (Desktop fine-pointer hover/focus only) */}
                <div
                  aria-hidden="true"
                  className="dt-flip-face dt-flip-back flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-primary/50 bg-primary/15 px-2.5 py-3 text-center shadow-sm"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary-text">
                    {label}
                  </span>
                  <p className="line-clamp-2 text-[11px] leading-snug text-text">{desc}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
