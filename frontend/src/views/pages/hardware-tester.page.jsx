/**
 * @file src/views/pages/hardware-tester.page.jsx
 * @description Test Gear utility (/hardware-tester) with sliding side-rail marker on desktop, touch swipe tabs on mobile, and persistent state across Keyboard, Mouse, Controller, and Audio diagnostics.
 * @layer View
 * @usedBy AppRoutes.
 */

import { Gamepad2, Headphones, Keyboard, Mouse } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTE_PATHS } from '../../constants/route-paths.constant.js';
import {
  TESTER_TABS,
  useTesterTabController,
} from '../../controllers/hardware-tester.controller.js';
import { useSlidingIndicator } from '../../controllers/use-sliding-indicator.controller.js';
import { useSwipeTabs } from '../../controllers/use-swipe-tabs.controller.js';
import { Icon } from '../components/common/icon.view.jsx';
import { RgbLightLine } from '../components/common/rgb-light-line.view.jsx';
import { AudioTester } from '../components/hardware-tester/audio-tester.view.jsx';
import { ControllerTester } from '../components/hardware-tester/controller-tester.view.jsx';
import { KeyboardTester } from '../components/hardware-tester/keyboard-tester.view.jsx';
import { MouseTester } from '../components/hardware-tester/mouse-tester.view.jsx';

const TAB_ICONS = {
  keyboard: Keyboard,
  mouse: Mouse,
  controller: Gamepad2,
  audio: Headphones,
};

/**
 * Renders the Test Gear page with responsive side-rail marker, swipeable tabs, and persistent panel state.
 * @returns {JSX.Element} Test Gear page view.
 */
export function HardwareTesterPage() {
  const { activeTab, setActiveTab } = useTesterTabController();
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? Boolean(window.matchMedia?.('(min-width: 1024px)')?.matches) : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const { containerRef, indicatorRef, registerItem } = useSlidingIndicator(activeTab, {
    orientation: isDesktop ? 'vertical' : 'horizontal',
  });

  const { panelRef, selectTab, registerTabButton, handleTabKeyDown, swipeHandlers } = useSwipeTabs({
    tabs: TESTER_TABS,
    activeTab,
    onChangeTab: setActiveTab,
    orientation: isDesktop ? 'vertical' : 'horizontal',
  });

  return (
    <div className="dt-container space-y-8 py-8 md:py-12">
      <div className="space-y-2 border-b border-border pb-6">
        <nav aria-label="Breadcrumb" className="text-xs text-text-muted">
          <Link to={ROUTE_PATHS.HOME} className="hover:text-text">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="text-text">Test Gear</span>
        </nav>
        <div className="inline-block max-w-full space-y-2">
          <h1 className="font-heading text-3xl font-bold text-text md:text-4xl">Test Gear</h1>
          <RgbLightLine />
        </div>
        <p className="max-w-2xl text-sm text-text-muted">
          Verify switches, sensors, thumbsticks, and stereo speaker drivers online for free. All
          diagnostic tabs preserve your test progress while switching tools.
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        {/* Sidebar tabs with vertical gliding rail marker on desktop; sliding pill scroller on mobile */}
        <aside className="min-w-0 lg:col-span-3">
          <nav
            ref={containerRef}
            role="tablist"
            aria-orientation={isDesktop ? 'vertical' : 'horizontal'}
            aria-label="Hardware test categories"
            className="dt-thin-scroll relative flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0 lg:pl-3"
          >
            {/* Gliding active marker: vertical rail on desktop, horizontal highlight pill on mobile */}
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className={
                isDesktop
                  ? 'dt-sliding-rail rounded-pill bg-primary'
                  : 'dt-sliding-pill top-0 z-0 h-[46px] rounded-control bg-primary/15 ring-1 ring-primary/40'
              }
              style={{ opacity: 0 }}
            />

            {TESTER_TABS.map((tab, idx) => {
              const TabIcon = TAB_ICONS[tab.id];
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tester-tab-${tab.id}`}
                  ref={(el) => {
                    registerItem(tab.id)(el);
                    registerTabButton(tab.id)(el);
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`tester-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => selectTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, idx)}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`relative z-10 flex min-h-[46px] shrink-0 items-center gap-3 rounded-control border px-4 text-sm font-medium transition-colors ${
                    isSelected
                      ? isDesktop
                        ? 'border-primary bg-primary text-white'
                        : 'border-primary/50 text-primary-text'
                      : 'border-border bg-surface text-text-muted hover:border-primary/50 hover:text-text'
                  }`}
                >
                  <Icon icon={TabIcon} size="dense" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Diagnostic Tool Stage — panels stay mounted to preserve progress across tab switches */}
        <section
          ref={panelRef}
          {...swipeHandlers}
          className="dt-card min-w-0 touch-pan-y p-5 sm:p-7 lg:col-span-9"
        >
          <div
            id="tester-panel-keyboard"
            role="tabpanel"
            aria-labelledby="tester-tab-keyboard"
            className={activeTab === 'keyboard' ? 'block' : 'hidden'}
          >
            <KeyboardTester isActive={activeTab === 'keyboard'} />
          </div>
          <div
            id="tester-panel-mouse"
            role="tabpanel"
            aria-labelledby="tester-tab-mouse"
            className={activeTab === 'mouse' ? 'block' : 'hidden'}
          >
            <MouseTester isActive={activeTab === 'mouse'} />
          </div>
          <div
            id="tester-panel-controller"
            role="tabpanel"
            aria-labelledby="tester-tab-controller"
            className={activeTab === 'controller' ? 'block' : 'hidden'}
          >
            <ControllerTester isActive={activeTab === 'controller'} />
          </div>
          <div
            id="tester-panel-audio"
            role="tabpanel"
            aria-labelledby="tester-tab-audio"
            className={activeTab === 'audio' ? 'block' : 'hidden'}
          >
            <AudioTester isActive={activeTab === 'audio'} />
          </div>
        </section>
      </div>

      {/* How to test your gear */}
      <section className="dt-card p-6">
        <h2 className="font-heading text-lg font-bold text-text">How to test your gear</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Choose Keyboard to inspect individual switches and anti-ghosting by physical{' '}
          <code className="font-mono text-xs text-signal-text">event.code</code>, Mouse to trace
          sensor smoothness and check all 5 buttons plus polling rate, Controller to verify
          thumbstick deadzones via the Gamepad API, or Audio to confirm Left/Right stereo speaker
          imaging. Looking for an upgrade?{' '}
          <Link
            to={ROUTE_PATHS.PRODUCTS}
            className="dt-link-pill px-2.5 py-1 text-xs text-primary-text"
          >
            Shop All Gear
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
