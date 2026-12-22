/**
 * @file src/views/components/listing/mobile-filter-sheet.view.jsx
 * @description Always-mounted mobile slide-up filter bottom sheet with half/full snap points, drag handle, spring settle, and focus trap.
 * @layer View
 * @usedBy ProductListingPage.
 */

import { Maximize2, Minimize2, X } from 'lucide-react';
import { useRef } from 'react';
import { useBottomSheet } from '../../../controllers/use-bottom-sheet.controller.js';
import { useDialogA11y } from '../../../controllers/use-dialog-a11y.controller.js';
import { Button } from '../common/button.view.jsx';
import { Icon } from '../common/icon.view.jsx';
import { FilterSidebar } from './filter-sidebar.view.jsx';

/**
 * Renders the mobile slide-up drawer housing product catalog filters with half/full snap points and drag dismissal.
 * @param {object} props - Sheet props.
 * @param {boolean} props.isOpen - Controls visibility.
 * @param {() => void} props.onClose - Closes sheet.
 * @param {number} props.resultCount - Current matched product count.
 * @param {object} props.filterProps - Props forwarded to FilterSidebar.
 * @returns {JSX.Element} Slide-up filter sheet.
 */
export function MobileFilterSheet({ isOpen, onClose, resultCount, filterProps }) {
  const overlayRef = useRef(null);
  const { sheetRef, footerRef, snap, toggleSnap, dragHandlers } = useBottomSheet({
    isOpen,
    onClose,
    initialSnap: 'half',
    hasSnapPoints: true,
  });

  useDialogA11y({
    isOpen,
    overlayRef,
    panelRef: sheetRef,
    onClose,
  });

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-50 flex items-end bg-black/70 lg:hidden ${
        isOpen
          ? 'pointer-events-auto opacity-100 backdrop-blur-sm'
          : 'pointer-events-none opacity-0'
      }`}
      style={{
        visibility: isOpen ? 'visible' : 'hidden',
        transition: isOpen
          ? 'opacity var(--dur-medium) var(--ease-out), visibility 0s linear 0s'
          : 'opacity var(--dur-base) var(--ease-in), visibility 0s linear var(--dur-base)',
      }}
      role="dialog"
      aria-modal={isOpen ? 'true' : undefined}
      aria-hidden={!isOpen}
      aria-label="Mobile product filters"
      onClick={onClose}
    >
      <div
        ref={sheetRef}
        tabIndex={-1}
        data-snap={snap}
        className="flex h-[88vh] w-full flex-col rounded-t-[20px] border-t border-border bg-surface shadow-2xl will-change-transform"
        style={{ transform: 'translate3d(0, 100%, 0)' }}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Drag Handle + Header */}
        <div
          {...dragHandlers}
          className="cursor-grab touch-none select-none border-b border-border px-5 pb-4 pt-3 active:cursor-grabbing"
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-pill bg-border" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-text">Filters &amp; Sort</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSnap}
                aria-label={
                  snap === 'half'
                    ? 'Expand filters sheet'
                    : 'Collapse filters sheet to half height'
                }
                className="flex h-9 w-9 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
              >
                <Icon icon={snap === 'half' ? Maximize2 : Minimize2} size="dense" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="flex h-9 w-9 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
              >
                <Icon icon={X} size="default" />
              </button>
            </div>
          </div>
        </div>

        <div className={`flex-1 overflow-y-auto p-5 ${snap === 'half' ? 'pb-48' : 'pb-6'}`}>
          <FilterSidebar {...filterProps} />
        </div>

        <div
          ref={footerRef}
          className="border-t border-border bg-surface p-4 will-change-transform"
        >
          <Button fullWidth onClick={onClose}>
            Show {resultCount} products
          </Button>
        </div>
      </div>
    </div>
  );
}
