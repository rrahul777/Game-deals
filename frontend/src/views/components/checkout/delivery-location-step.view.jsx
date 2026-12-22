/**
 * @file src/views/components/checkout/delivery-location-step.view.jsx
 * @description Step 1 of guest checkout allowing selection between Inside Kathmandu Valley (NPR 100) and Outside Valley (10% advance).
 * @layer View
 * @usedBy CheckoutPage.
 */

import { MapPin, Truck } from 'lucide-react';
import { DELIVERY_RULES, DELIVERY_ZONES } from '../../../constants/delivery-rules.constant.js';
import { formatPrice } from '../../../utils/format-price.util.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders Inside Valley vs Outside Valley delivery zone radio cards.
 * @param {{ deliveryZone: string, onSelectZone: (zone: string) => void }} props - Zone state & callback.
 * @returns {JSX.Element} Delivery location card.
 */
export function DeliveryLocationStep({ deliveryZone, onSelectZone }) {
  return (
    <div className="dt-card space-y-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-lg font-bold text-text">2. Delivery Location</h2>
        <span className="text-xs font-mono text-text-muted">Nepal Nationwide</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-control border p-4 transition-colors ${
            deliveryZone === DELIVERY_ZONES.INSIDE_VALLEY
              ? 'border-primary bg-primary/10'
              : 'border-border bg-surface-2/50 hover:border-primary/40'
          }`}
        >
          <input
            type="radio"
            name="deliveryZone"
            value={DELIVERY_ZONES.INSIDE_VALLEY}
            checked={deliveryZone === DELIVERY_ZONES.INSIDE_VALLEY}
            onChange={() => onSelectZone(DELIVERY_ZONES.INSIDE_VALLEY)}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Icon icon={MapPin} size="dense" className="text-primary" />
              <span className="text-sm font-semibold text-text">Inside Kathmandu Valley</span>
            </div>
            <p className="text-xs text-text-muted">
              Kathmandu, Lalitpur & Bhaktapur · {DELIVERY_RULES.INSIDE_VALLEY_ETA}
            </p>
            <p className="font-mono text-xs font-semibold text-signal-text">
              Fixed {formatPrice(DELIVERY_RULES.INSIDE_VALLEY_FEE_NPR)}
            </p>
          </div>
        </label>

        <label
          className={`flex cursor-pointer items-start gap-3 rounded-control border p-4 transition-colors ${
            deliveryZone === DELIVERY_ZONES.OUTSIDE_VALLEY
              ? 'border-primary bg-primary/10'
              : 'border-border bg-surface-2/50 hover:border-primary/40'
          }`}
        >
          <input
            type="radio"
            name="deliveryZone"
            value={DELIVERY_ZONES.OUTSIDE_VALLEY}
            checked={deliveryZone === DELIVERY_ZONES.OUTSIDE_VALLEY}
            onChange={() => onSelectZone(DELIVERY_ZONES.OUTSIDE_VALLEY)}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Icon icon={Truck} size="dense" className="text-signal-text" />
              <span className="text-sm font-semibold text-text">Outside Valley</span>
            </div>
            <p className="text-xs text-text-muted">
              All other districts · {DELIVERY_RULES.OUTSIDE_VALLEY_ETA}
            </p>
            <p className="text-xs font-medium text-warning">
              Fee confirmed by store · {DELIVERY_RULES.OUTSIDE_VALLEY_ADVANCE_PERCENT}% product
              advance noted
            </p>
          </div>
        </label>
      </div>
    </div>
  );
}
