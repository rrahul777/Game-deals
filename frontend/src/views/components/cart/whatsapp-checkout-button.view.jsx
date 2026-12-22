/**
 * @file src/views/components/cart/whatsapp-checkout-button.view.jsx
 * @description Reusable button opening a prefilled WhatsApp order message link built via whatsapp-order-message.util.js.
 * @layer View
 * @usedBy CartDrawerView and OrderSummaryView.
 */

import { MessageCircle } from 'lucide-react';
import { buildWhatsAppCheckoutUrl } from '../../../utils/whatsapp-order-message.util.js';
import { Icon } from '../common/icon.view.jsx';

/**
 * Renders an external WhatsApp checkout anchor styled as a full-width action button.
 * @param {object} props - Component props.
 * @param {Array<import('../../../models/cart.model.js').CartItem>} props.items - Line items to include.
 * @param {Array<import('../../../models/free-game.model.js').FreeGame>} [props.freeGames=[]] - Claimed free gift games.
 * @param {number} props.subtotal - Subtotal in NPR.
 * @param {string} [props.deliveryZone] - Optional checkout delivery zone.
 * @param {string} [props.customerName] - Optional recipient name.
 * @param {string} [props.district] - Optional Nepal district.
 * @param {string} [props.phone] - Optional Nepal mobile number.
 * @param {boolean} [props.disabled=false] - Disables link interaction when true.
 * @param {string} [props.label='Checkout with WhatsApp'] - Button text.
 * @returns {JSX.Element} Styled WhatsApp link or disabled placeholder button.
 */
export function WhatsAppCheckoutButton({
  items,
  freeGames = [],
  subtotal,
  deliveryZone = '',
  customerName = '',
  district = '',
  phone = '',
  disabled = false,
  label = 'Checkout with WhatsApp',
}) {
  if (disabled || !items?.length) {
    return (
      <button
        type="button"
        disabled
        className="inline-flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-control border border-border bg-surface-2 px-4 text-sm font-semibold text-text-muted opacity-55"
      >
        <Icon icon={MessageCircle} size="dense" />
        {label}
      </button>
    );
  }

  const href = buildWhatsAppCheckoutUrl({
    items,
    freeGames,
    subtotal,
    deliveryZone,
    customerName,
    district,
    phone,
  });

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-control border border-success/40 bg-success/15 px-4 text-sm font-semibold text-success transition-colors hover:bg-success hover:text-[#0B0D12]"
    >
      <Icon icon={MessageCircle} size="dense" />
      {label}
    </a>
  );
}
