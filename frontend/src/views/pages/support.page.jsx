/**
 * @file src/views/pages/support.page.jsx
 * @description Contact and Lalitpur store showroom details page (/support).
 * @layer View
 * @usedBy AppRoutes.
 */

import { Clock, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { STORE_INFO } from '../../constants/app-config.constant.js';
import { Icon } from '../components/common/icon.view.jsx';
import { InfoPageShell } from '../components/common/info-page-shell.view.jsx';

/**
 * Renders direct store contact channels and Jhamsikhel showroom details.
 * @returns {JSX.Element} Support page view.
 */
export function SupportPage() {
  return (
    <InfoPageShell
      eyebrow="Contact & Store Details"
      title="Support & Showroom"
      subtitle="Questions about switch feel, sensor specs, or an existing Nepal delivery? Reach our setup specialists directly."
      sections={[
        {
          heading: 'Business Information',
          body: [
            `${STORE_INFO.NAME} operates out of ${STORE_INFO.LOCATION}, offering hands-on peripheral testing and order pickup.`,
            `Operating Hours: ${STORE_INFO.HOURS}. Closed on Saturdays and major public holidays.`,
          ],
        },
        {
          heading: 'Order & Technical Queries',
          body: [
            'Include your order number (e.g., GD-2026-XXXX) when asking about courier dispatch or warranty verification.',
            'Need compatibility advice before buying? Message our team on Instagram or WhatsApp with your current keyboard, laptop, or console model.',
          ],
        },
      ]}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="dt-card space-y-2 p-5">
          <Icon icon={Phone} size="default" className="text-primary" />
          <h2 className="font-heading text-base font-bold text-text">Phone & WhatsApp</h2>
          <p className="font-mono text-sm text-signal-text">{STORE_INFO.PHONE_DISPLAY}</p>
          <p className="text-xs text-text-muted">Best for outside-valley courier quotes.</p>
        </div>

        <div className="dt-card space-y-2 p-5">
          <Icon icon={Mail} size="default" className="text-primary" />
          <h2 className="font-heading text-base font-bold text-text">Email Support</h2>
          <p className="font-mono text-sm text-text">{STORE_INFO.EMAIL}</p>
          <p className="text-xs text-text-muted">Warranty claims & invoice requests.</p>
        </div>

        <div className="dt-card space-y-2 p-5">
          <Icon icon={MapPin} size="default" className="text-signal-text" />
          <h2 className="font-heading text-base font-bold text-text">Showroom Location</h2>
          <p className="text-sm text-text">{STORE_INFO.LOCATION}</p>
          <p className="text-xs text-text-muted">In-person switch testing & order pickup.</p>
        </div>

        <div className="dt-card space-y-2 p-5">
          <Icon icon={Clock} size="default" className="text-signal-text" />
          <h2 className="font-heading text-base font-bold text-text">Hours & Social</h2>
          <p className="text-sm text-text">{STORE_INFO.HOURS}</p>
          <a
            href={STORE_INFO.INSTAGRAM_URL}
            target="_blank"
            rel="noreferrer"
            className="dt-link-pill -ml-3 px-3 py-1 text-xs text-primary-text"
          >
            <Icon icon={Instagram} size={14} />
            {STORE_INFO.INSTAGRAM_HANDLE}
          </a>
        </div>
      </div>
    </InfoPageShell>
  );
}
