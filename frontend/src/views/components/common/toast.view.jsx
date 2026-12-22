/**
 * @file src/views/components/common/toast.view.jsx
 * @description Always-mounted bottom toast notification with hover-pausable countdown progress bar and smooth slide exit.
 * @layer View
 * @usedBy MainLayout.
 */

import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { SERVICE_SIMULATION } from '../../../constants/app-config.constant.js';
import { useToastController } from '../../../controllers/toast.controller.js';
import { Icon } from './icon.view.jsx';

const TYPE_ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const TYPE_STYLES = {
  success: 'border-success/40 text-success-text',
  error: 'border-danger/40 text-danger-text',
  info: 'border-signal/40 text-signal-text',
};

/**
 * Renders the global toast notification in the bottom-right corner with synced countdown bar.
 * @returns {JSX.Element} Always-mounted toast region.
 */
export function ToastBanner() {
  const containerRef = useRef(null);
  const toast = useToastController((s) => s.toast);
  const isOpen = useToastController((s) => s.isOpen);
  const isPaused = useToastController((s) => s.isPaused);
  const dismissToast = useToastController((s) => s.dismissToast);
  const pauseToast = useToastController((s) => s.pauseToast);
  const resumeToast = useToastController((s) => s.resumeToast);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.inert = !isOpen || !toast;
    }
  }, [isOpen, toast]);

  const ToastIcon = TYPE_ICONS[toast?.type] || Info;
  const visible = Boolean(isOpen && toast);

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      onMouseEnter={pauseToast}
      onMouseLeave={resumeToast}
      onFocus={pauseToast}
      onBlur={resumeToast}
      className={`fixed bottom-20 right-4 z-50 w-[min(calc(100vw-2rem),24rem)] overflow-hidden rounded-card border border-border bg-surface shadow-2xl md:bottom-6 md:right-6 ${
        visible
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-4 opacity-0'
      }`}
      style={{
        visibility: visible ? 'visible' : 'hidden',
        transition: visible
          ? 'transform var(--dur-medium) var(--ease-out), opacity var(--dur-medium) var(--ease-out), visibility 0s linear 0s'
          : 'transform 240ms var(--ease-in), opacity 240ms var(--ease-in), visibility 0s linear 240ms',
      }}
    >
      {toast && (
        <>
          <div className="flex items-center gap-3 px-4 py-3">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-surface-2 ${
                TYPE_STYLES[toast.type] || TYPE_STYLES.info
              }`}
            >
              <Icon icon={ToastIcon} size="dense" />
            </span>
            <p className="flex-1 text-sm font-medium text-text">{toast.message}</p>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction();
                  dismissToast();
                }}
                className="rounded-control px-2.5 py-1.5 text-xs font-semibold text-signal-text hover:bg-signal/10"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Dismiss notification"
              className="rounded-control p-1 text-text-muted hover:bg-surface-2 hover:text-text"
            >
              <Icon icon={X} size="dense" />
            </button>
          </div>
          <div className="h-0.5 w-full bg-surface-2" aria-hidden="true">
            <div
              key={toast.id}
              data-paused={isPaused ? 'true' : 'false'}
              className="dt-toast-countdown h-full w-full dt-brand-gradient"
              style={{ '--toast-duration': `${SERVICE_SIMULATION.TOAST_DURATION_MS}ms` }}
            />
          </div>
        </>
      )}
    </div>
  );
}
