/**
 * @file src/views/components/common/modal.view.jsx
 * @description Always-mounted accessible modal dialog with focus trap, inert closed state, backdrop fade, and scale pop.
 * @layer View
 * @usedBy ImageZoomGalleryView.
 */

import { X } from 'lucide-react';
import { useRef } from 'react';
import { useDialogA11y } from '../../../controllers/use-dialog-a11y.controller.js';
import { Icon } from './icon.view.jsx';

/**
 * Renders an always-mounted centered accessible dialog overlay.
 * @param {object} props - Modal props.
 * @param {boolean} props.isOpen - Controls visibility.
 * @param {() => void} props.onClose - Callback to close modal.
 * @param {string} props.title - Accessible aria-label / heading.
 * @param {string} [props.maxWidthClass='max-w-2xl'] - Tailwind max-width class.
 * @param {import('react').ReactNode} props.children - Modal body content.
 * @returns {JSX.Element} Modal dialog overlay.
 */
export function Modal({ isOpen, onClose, title, maxWidthClass = 'max-w-2xl', children }) {
  const overlayRef = useRef(null);
  const panelRef = useRef(null);

  useDialogA11y({
    isOpen,
    overlayRef,
    panelRef,
    onClose,
  });

  return (
    <div
      ref={overlayRef}
      className={`fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 px-4 pt-16 pb-8 backdrop-blur-sm ${
        isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      style={{
        visibility: isOpen ? 'visible' : 'hidden',
        transition: isOpen
          ? 'opacity var(--dur-medium) var(--ease-out), visibility 0s linear 0s'
          : 'opacity 220ms var(--ease-in), visibility 0s linear 220ms',
      }}
      role="dialog"
      aria-modal={isOpen ? 'true' : undefined}
      aria-hidden={!isOpen}
      aria-label={title}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`dt-card w-full ${maxWidthClass} overflow-hidden shadow-2xl ${
          isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
        }`}
        style={{
          transition: isOpen
            ? 'transform var(--dur-medium) var(--ease-out), opacity var(--dur-medium) var(--ease-out)'
            : 'transform 220ms var(--ease-in), opacity 220ms var(--ease-in)',
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="font-heading text-base font-semibold text-text">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="flex h-9 w-9 items-center justify-center rounded-control text-text-muted hover:bg-surface-2 hover:text-text"
          >
            <Icon icon={X} size="dense" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
