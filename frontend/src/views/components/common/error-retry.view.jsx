/**
 * @file src/views/components/common/error-retry.view.jsx
 * @description Friendly error banner/card with an accessible Retry action button.
 * @layer View
 * @usedBy NewArrivalsSection, ProductListingPage, and ProductDetailPage.
 */

import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './button.view.jsx';
import { Icon } from './icon.view.jsx';

/**
 * Displays a clear error message with a working Retry button.
 * @param {{ message: string, onRetry: () => void, className?: string }} props - Component props.
 * @returns {JSX.Element} Error state card.
 */
export function ErrorRetry({ message, onRetry, className = '' }) {
  return (
    <div
      role="alert"
      className={`dt-card flex flex-col items-center justify-center gap-4 border-danger/30 bg-danger/5 p-8 text-center ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger/15 text-danger">
        <Icon icon={AlertTriangle} size="default" />
      </div>
      <div className="space-y-1">
        <p className="font-heading text-lg font-semibold text-text">{message}</p>
        <p className="text-sm text-text-muted">
          Check your connection or retry fetching from the store catalog.
        </p>
      </div>
      <Button variant="secondary" onClick={onRetry}>
        <Icon icon={RotateCcw} size="dense" />
        Retry
      </Button>
    </div>
  );
}
