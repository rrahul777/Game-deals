/**
 * @file src/views/components/listing/sort-dropdown.view.jsx
 * @description Accessible sort order selector: native select on desktop and drag-dismissible sort/actions bottom sheet on mobile.
 * @layer View
 * @usedBy ProductListingPage.
 */

import { ArrowUpDown, Check, ChevronDown, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { SORT_OPTIONS } from '../../../constants/app-config.constant.js';
import { useBottomSheet } from '../../../controllers/use-bottom-sheet.controller.js';
import { useDialogA11y } from '../../../controllers/use-dialog-a11y.controller.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders the product catalog sort `<select>` on desktop and a bottom sheet trigger on mobile.
 * @param {{
 *   value: string,
 *   onChange: (val: string) => void,
 *   onOpenFilters?: () => void,
 *   onClearFilters?: () => void,
 *   activeFilterCount?: number
 * }} props - Sort control props.
 * @returns {JSX.Element} Sort dropdown and mobile bottom sheet.
 */
export function SortDropdown({
  value,
  onChange,
  onOpenFilters,
  onClearFilters,
  activeFilterCount = 0,
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const overlayRef = useRef(null);
  const { sheetRef, dragHandlers } = useBottomSheet({
    isOpen: sheetOpen,
    onClose: () => setSheetOpen(false),
    initialSnap: 'full',
    hasSnapPoints: false,
  });

  useDialogA11y({
    isOpen: sheetOpen,
    overlayRef,
    panelRef: sheetRef,
    onClose: () => setSheetOpen(false),
  });

  const activeOption = SORT_OPTIONS.find((opt) => opt.value === value) || SORT_OPTIONS[0];

  return (
    <>
      {/* Desktop native select */}
      <div className="hidden items-center gap-2 md:flex">
        <label htmlFor="catalog-sort" className="text-xs font-medium text-text-muted">
          Sort by
        </label>
        <select
          id="catalog-sort"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-[42px] rounded-control border border-border bg-surface px-3 text-sm font-medium text-text focus:border-signal"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Mobile bottom sheet trigger */}
      <div className="flex items-center md:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-expanded={sheetOpen}
          aria-controls="mobile-sort-sheet"
          aria-label={`Sort products, current: ${activeOption.label}`}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-control border border-border bg-surface px-3 text-xs font-semibold text-text active:scale-95"
        >
          <Icon icon={ArrowUpDown} size="dense" className="text-primary" />
          <span>{activeOption.label}</span>
          <Icon icon={ChevronDown} size="dense" className="text-text-muted" />
        </button>
      </div>

      {/* Mobile Sort & Actions Bottom Sheet */}
      <div
        ref={overlayRef}
        className={`fixed inset-0 z-50 flex items-end bg-black/70 md:hidden ${
          sheetOpen
            ? 'pointer-events-auto opacity-100 backdrop-blur-sm'
            : 'pointer-events-none opacity-0'
        }`}
        style={{
          visibility: sheetOpen ? 'visible' : 'hidden',
          transition: sheetOpen
            ? 'opacity var(--dur-medium) var(--ease-out), visibility 0s linear 0s'
            : 'opacity var(--dur-base) var(--ease-in), visibility 0s linear var(--dur-base)',
        }}
        role="dialog"
        aria-modal={sheetOpen ? 'true' : undefined}
        aria-hidden={!sheetOpen}
        aria-label="Sort and listing actions"
        onClick={() => setSheetOpen(false)}
      >
        <div
          id="mobile-sort-sheet"
          ref={sheetRef}
          tabIndex={-1}
          className="flex w-full flex-col rounded-t-[20px] border-t border-border bg-surface shadow-2xl will-change-transform"
          style={{ transform: 'translate3d(0, 100%, 0)' }}
          onClick={(event) => event.stopPropagation()}
        >
          <div
            {...dragHandlers}
            className="cursor-grab touch-none select-none border-b border-border px-5 pb-3.5 pt-3 active:cursor-grabbing"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-pill bg-border" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-text">Sort &amp; Actions</h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close sort options"
                className="flex h-9 w-9 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
              >
                <Icon icon={X} size="default" />
              </button>
            </div>
          </div>

          <div className="space-y-4 p-4 pb-6">
            <div className="space-y-1.5" role="radiogroup" aria-label="Sort order">
              {SORT_OPTIONS.map((opt) => {
                const selected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      onChange(opt.value);
                      setSheetOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between rounded-control border px-3.5 text-sm font-medium transition-colors ${
                      selected
                        ? 'border-primary bg-primary/15 text-primary-text'
                        : 'border-border bg-surface-2/50 text-text hover:border-primary/40'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && <Icon icon={Check} size="dense" />}
                  </button>
                );
              })}
            </div>

            {(onOpenFilters || (onClearFilters && activeFilterCount > 0)) && (
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                {onOpenFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSheetOpen(false);
                      onOpenFilters();
                    }}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-control border border-border bg-surface-2 px-3 text-xs font-semibold text-text"
                  >
                    <Icon icon={SlidersHorizontal} size="dense" className="text-primary" />
                    Open Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
                  </button>
                )}
                {onClearFilters && activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearFilters();
                      setSheetOpen(false);
                    }}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-control border border-danger/40 bg-danger/10 px-3 text-xs font-semibold text-danger-text"
                  >
                    <Icon icon={RotateCcw} size="dense" />
                    Clear ({activeFilterCount})
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
