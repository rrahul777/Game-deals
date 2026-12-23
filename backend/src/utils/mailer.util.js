/**
 * @file backend/src/utils/mailer.util.js
 * @description Nodemailer SMTP utility sending branded GAME DEALS order notifications (CID logo, full customer/order details, and Free Digital Game reward status) to the store owner/admin.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { env, getLiveSmtpConfig } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const BRAND_LOGO_CID = 'gamedeals-logo@gamedeals.com.np';
const brandLogoCandidates = [
  path.resolve(
    __dirname,
    '..',
    '..',
    '..',
    'frontend',
    'public',
    'brand',
    'gamedeals-email-logo.png'
  ),
  path.resolve(__dirname, '..', '..', '..', 'frontend', 'public', 'brand', 'gamedeals-logo.png'),
  path.resolve(__dirname, '..', 'assets', 'gamedeals-email-logo.png'),
];
export const BRAND_EMAIL_LOGO_PATH = brandLogoCandidates[0];
export const BRAND_LOGO_PATH =
  brandLogoCandidates.find((candidate) => fs.existsSync(candidate)) || brandLogoCandidates[2];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let mailerTestOverride = null;

/**
 * Sets or clears an in-memory SMTP config/transporter override for deterministic offline unit tests.
 * @param {{ smtpConfig?: Partial<typeof env.smtp>, transporter?: import('nodemailer').Transporter } | null} override - Override or null to reset.
 * @returns {void}
 */
export function setMailerTestOverride(override) {
  mailerTestOverride = override;
}

function resolveSmtpConfig(explicitConfig) {
  if (explicitConfig) return explicitConfig;
  const liveConfig = getLiveSmtpConfig();
  if (mailerTestOverride?.smtpConfig) {
    return { ...liveConfig, ...mailerTestOverride.smtpConfig };
  }
  return liveConfig;
}

/**
 * Escapes unsafe HTML characters in dynamic customer/order strings before injecting into HTML emails.
 * @param {unknown} value - Raw text value.
 * @returns {string} HTML-safe escaped string.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Formats an NPR amount cleanly for email summaries.
 * @param {number|string} amount - Amount in Nepalese Rupees.
 * @returns {string} Formatted currency string (e.g., "NPR 4,500").
 */
export function formatNpr(amount) {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `NPR ${safe.toLocaleString('en-US')}`;
}

/**
 * Formats an ISO timestamp in Nepal Time (Asia/Kathmandu) with safe fallback.
 * @param {string|Date} timestamp - Timestamp input.
 * @returns {string} Human-readable Nepal date/time string.
 */
function formatNepalTimestamp(timestamp) {
  const date = timestamp ? new Date(timestamp) : new Date();
  if (Number.isNaN(date.getTime())) return String(timestamp || '');
  try {
    return `${date.toLocaleString('en-US', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })} NPT`;
  } catch {
    return date.toISOString();
  }
}

/**
 * Extracts and normalizes all Free Digital Games claimed on an order.
 * @param {Record<string, any>} order - Order document or plain object.
 * @returns {{
 *   hasFreeGames: boolean,
 *   freeGames: Array<{ id: string, title: string, platform: string, genre: string, tier: number|string, regularPrice: number }>,
 *   freeGamesValueNpr: number,
 *   hasAnyPrizeOrGift: boolean
 * }} Normalized Free Games reward summary.
 */
export function extractOrderPrizeSummary(order = {}) {
  const freeGames = (Array.isArray(order.freeGames) ? order.freeGames : []).map((g, idx) => ({
    id: String(g?.id || `game-${idx}`),
    title: String(g?.title || 'Free Digital Game'),
    platform: String(g?.platform || 'Digital Key'),
    genre: String(g?.genre || 'Game'),
    tier: g?.tier || '-',
    regularPrice: Math.max(0, Number(g?.regularPrice) || 0),
  }));
  const freeGamesValueNpr = freeGames.reduce((sum, g) => sum + g.regularPrice, 0);

  return {
    hasFreeGames: freeGames.length > 0,
    freeGames,
    freeGamesValueNpr,
    hasAnyPrizeOrGift: freeGames.length > 0,
  };
}

/**
 * Checks whether required SMTP credentials and owner recipient email(s) are configured.
 * @param {typeof env.smtp} [smtpConfig=env.smtp] - SMTP config object.
 * @returns {boolean} True when Nodemailer can send real emails.
 */
export function isSmtpConfigured(smtpConfig = getLiveSmtpConfig()) {
  if (!smtpConfig) return false;
  const hasTransport = Boolean(smtpConfig.service || smtpConfig.host);
  const hasAuth = Boolean(smtpConfig.user && smtpConfig.pass);
  const hasRecipients =
    Array.isArray(smtpConfig.ownerEmails) && smtpConfig.ownerEmails.length > 0;
  return hasTransport && hasAuth && hasRecipients;
}

/**
 * Returns non-sensitive SMTP status metadata safe for Admin UI and health responses.
 * @param {typeof env.smtp} [smtpConfig=env.smtp] - SMTP config object.
 * @returns {{
 *   configured: boolean,
 *   host: string,
 *   port: number,
 *   secure: boolean,
 *   service: string,
 *   fromEmail: string,
 *   ownerEmails: string[],
 *   hasAuthUser: boolean,
 *   hasAuthPass: boolean,
 *   logoAvailable: boolean,
 *   missingFields: string[]
 * }} Safe SMTP diagnostics.
 */
export function getSmtpStatusSummary(explicitSmtpConfig) {
  const smtpConfig = resolveSmtpConfig(explicitSmtpConfig);
  const missingFields = [];
  if (!smtpConfig?.service && !smtpConfig?.host) missingFields.push('SMTP_HOST');
  if (!smtpConfig?.user) missingFields.push('SMTP_USER');
  if (!smtpConfig?.pass) missingFields.push('SMTP_PASS');
  if (!Array.isArray(smtpConfig?.ownerEmails) || smtpConfig.ownerEmails.length === 0) {
    missingFields.push('OWNER_NOTIFICATION_EMAIL');
  }

  return {
    configured: isSmtpConfigured(smtpConfig),
    host: smtpConfig?.host || '',
    port: Number(smtpConfig?.port) || 587,
    secure: Boolean(smtpConfig?.secure),
    service: smtpConfig?.service || '',
    fromEmail: smtpConfig?.fromEmail || '',
    ownerEmails: Array.isArray(smtpConfig?.ownerEmails) ? [...smtpConfig.ownerEmails] : [],
    hasAuthUser: Boolean(smtpConfig?.user),
    hasAuthPass: Boolean(smtpConfig?.pass),
    logoAvailable: fs.existsSync(BRAND_LOGO_PATH),
    missingFields,
  };
}

/**
 * Creates a configured Nodemailer SMTP transport.
 * @param {typeof env.smtp} [smtpConfig=env.smtp] - SMTP configuration.
 * @returns {import('nodemailer').Transporter} Nodemailer transporter instance.
 */
export function createMailerTransporter(smtpConfig = getLiveSmtpConfig()) {
  const transportOptions = {
    ...(smtpConfig.service
      ? { service: smtpConfig.service }
      : {
          host: smtpConfig.host,
          port: smtpConfig.port,
          secure: smtpConfig.secure,
        }),
    auth: {
      user: smtpConfig.user,
      pass: smtpConfig.pass,
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  };

  return nodemailer.createTransport(transportOptions);
}

const PAYMENT_STATUS_DISPLAY = Object.freeze({
  paid: {
    badge: 'Payment Done (Paid)',
    headline: 'Customer Payment Done',
    summary: 'Payment has already been marked as Done when this order was placed.',
    bg: '#ecfdf5',
    border: '#10b981',
    textColor: '#065f46',
    pillBg: '#16a34a',
  },
  cod_due: {
    badge: 'Cash on Delivery',
    headline: 'Collect Payment on Delivery',
    summary: 'Collect Cash or QR payment when handing over the order to the customer.',
    bg: '#eff6ff',
    border: '#3b82f6',
    textColor: '#1e3a8a',
    pillBg: '#2563eb',
  },
  advance_pending: {
    badge: '10% Advance Needed',
    headline: 'Outside Valley — Verify 10% Advance',
    summary: 'Call the customer to confirm 10% delivery advance before courier dispatch.',
    bg: '#fffbeb',
    border: '#f59e0b',
    textColor: '#78350f',
    pillBg: '#d97706',
  },
  setup_pending: {
    badge: 'Confirm Payment With Customer',
    headline: 'Manual Payment Confirmation',
    summary: 'Confirm wallet or bank transfer with the customer before packing.',
    bg: '#fffbeb',
    border: '#f59e0b',
    textColor: '#78350f',
    pillBg: '#d97706',
  },
  failed: {
    badge: 'Payment Issue',
    headline: 'Payment Not Completed',
    summary: 'Contact the customer before packing or shipping this order.',
    bg: '#fef2f2',
    border: '#ef4444',
    textColor: '#991b1b',
    pillBg: '#dc2626',
  },
  refunded: {
    badge: 'Refunded',
    headline: 'Order Payment Refunded',
    summary: 'This payment was refunded and needs no dispatch unless reordered.',
    bg: '#f8fafc',
    border: '#94a3b8',
    textColor: '#334155',
    pillBg: '#64748b',
  },
});

/**
 * Builds the HTML, plain-text, subject, and CID logo attachments for an owner order notification email.
 * Designed so both technical and non-technical store owners can scan order status, customer contact,
 * delivery steps, and Free Digital Game claim status at a glance.
 * @param {Record<string, any>} order - Full order object.
 * @param {{ isTest?: boolean, storeBaseUrl?: string, logoPath?: string }} [options={}] - Formatting options.
 * @returns {{
 *   subject: string,
 *   text: string,
 *   html: string,
 *   attachments: Array<Record<string, any>>,
 *   prizeSummary: ReturnType<typeof extractOrderPrizeSummary>
 * }} Complete mail payload.
 */
export function buildOrderNotificationContent(order = {}, options = {}) {
  const isTest = Boolean(options.isTest);
  const storeBaseUrl = String(options.storeBaseUrl || env.smtp.storeBaseUrl || 'http://localhost:5173')
    .trim()
    .replace(/\/+$/, '');
  const logoPath = options.logoPath || BRAND_LOGO_PATH;
  const hasLogo = fs.existsSync(logoPath);

  const orderNumber = String(order.orderNumber || 'GD-NEW-ORDER');
  const status = String(order.status || 'Confirmed (Payment Done)');
  const createdDisplay = formatNepalTimestamp(order.createdAt);
  const address = order.address || {};
  const recipientName = String(address.recipientName || 'Customer');
  const customerEmail = String(order.email || 'Not provided');
  const rawPhone = String(order.phone || 'Not provided').trim();
  const displayPhone = rawPhone.startsWith('+977') ? rawPhone : `+977 ${rawPhone}`;
  const digitsPhone = rawPhone.replace(/[^\d]/g, '').replace(/^977/, '');
  const telHref = digitsPhone ? `tel:+977${digitsPhone}` : '';
  const hasEmailLink = EMAIL_PATTERN.test(customerEmail);
  const street = String(address.street || 'Not provided');
  const city = String(address.city || address.district || 'Not provided');
  const district = String(address.district || 'Not provided');
  const notes = String(address.notes || '').trim();
  const isOutsideValley = order.deliveryZone === 'outside-valley';
  const deliveryZone = isOutsideValley
    ? 'Outside Kathmandu Valley (Courier Delivery)'
    : 'Inside Kathmandu Valley (Same/Next-Day Rider)';
  const customerType = order.userId ? 'Registered Store Account' : 'Guest Customer';

  const pricing = order.pricing || {};
  const subtotal = Math.max(0, Number(pricing.subtotal) || 0);
  const discount = Math.max(0, Number(pricing.discount) || 0);
  const deliveryFee =
    pricing.deliveryFee === null || pricing.deliveryFee === undefined
      ? null
      : Math.max(0, Number(pricing.deliveryFee) || 0);
  const total = Math.max(0, Number(pricing.total) || 0);
  const advanceRequired = Math.max(0, Number(pricing.advanceRequired) || 0);

  const payment = order.payment || {};
  const paymentMethodLabel = String(order.paymentMethod || payment.method || 'Cash on Delivery')
    .replace(/\s*\(Setup Mode\)/gi, '')
    .trim();
  const rawPaymentStatus = String(payment.status || 'paid').toLowerCase();
  const paymentDisplay =
    PAYMENT_STATUS_DISPLAY[rawPaymentStatus] || PAYMENT_STATUS_DISPLAY.setup_pending;
  const paymentRef = payment.transactionRef ? String(payment.transactionRef) : 'Auto-Confirmed at Checkout';
  const paymentNote = String(
    payment.note || paymentDisplay.summary
  );

  const prizeSummary = extractOrderPrizeSummary(order);
  const paidItems = (Array.isArray(order.items) ? order.items : []).filter(
    (item) => !item?.isFreeGift && !item?.wonFromSpin
  );

  const prizeSubjectTag = prizeSummary.hasFreeGames
    ? `${prizeSummary.freeGames.length} FREE GAME(S)`
    : 'No Free Game';

  const subject = `${isTest ? '[SAMPLE] ' : ''}Order ${orderNumber} — ${recipientName}`;
  const preheaderText = `${paymentDisplay.badge} · ${formatNpr(total)} · ${prizeSubjectTag} · ${city}, ${district}`;

  const attachments = hasLogo
    ? [
        {
          filename: path.basename(logoPath),
          path: logoPath,
          cid: BRAND_LOGO_CID,
          contentDisposition: 'inline',
        },
      ]
    : [];

  // Build HTML rows for ordered items and claimed free digital games
  const paidItemsRowsHtml =
    paidItems.length > 0
      ? paidItems
          .map((item) => {
            const qty = Math.max(1, Number(item.quantity) || 1);
            const unitPrice = Math.max(0, Number(item.price) || 0);
            const lineTotal = unitPrice * qty;
            const variantText = item.variantLabel ? ` (${escapeHtml(item.variantLabel)})` : '';
            return `
              <tr>
                <td style="padding:13px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">
                  <div style="font-weight:700;color:#0f172a;">${escapeHtml(item.name || 'Gaming Gear')}${variantText}</div>
                </td>
                <td style="padding:13px 10px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:700;color:#334155;text-align:center;">
                  &times;${qty}
                </td>
                <td style="padding:13px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#475569;text-align:right;white-space:nowrap;">
                  ${formatNpr(unitPrice)}
                </td>
                <td style="padding:13px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:800;color:#0f172a;text-align:right;white-space:nowrap;">
                  ${formatNpr(lineTotal)}
                </td>
              </tr>`;
          })
          .join('')
      : `
        <tr>
          <td colspan="4" style="padding:12px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">
            No paid items listed.
          </td>
        </tr>`;

  const freeGameRowsHtml = prizeSummary.freeGames
    .map((game) => {
      const matchedKey = Array.isArray(order.gameKeys)
        ? order.gameKeys.find((k) => k?.gameId === game.id || k?.title === game.title)
        : null;
      const keyLine = matchedKey?.keyCode
        ? ` &middot; Key: <strong>${escapeHtml(matchedKey.keyCode)}</strong> (${matchedKey.status === 'sent' || matchedKey.status === 'redeemed' ? 'Sent' : 'Activate in Admin'})`
        : '';
      return `
        <tr>
          <td style="padding:11px 14px;border-bottom:1px solid #bbf7d0;background:#f0fdf4;font-size:13px;color:#14532d;">
            <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#16a34a;color:#ffffff;font-size:10px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;margin-right:6px;">
              SEND GAME KEY
            </span>
            <strong>${escapeHtml(game.title)}</strong>
            <div style="font-size:12px;color:#166534;margin-top:3px;">
              ${escapeHtml(game.platform)} &middot; ${escapeHtml(game.genre)}${keyLine}
            </div>
          </td>
          <td style="padding:11px 10px;border-bottom:1px solid #bbf7d0;background:#f0fdf4;font-size:13px;font-weight:700;color:#14532d;text-align:center;">&times;1</td>
          <td style="padding:11px 10px;border-bottom:1px solid #bbf7d0;background:#f0fdf4;font-size:12px;color:#166534;text-align:right;white-space:nowrap;">Worth ${formatNpr(game.regularPrice)}</td>
          <td style="padding:11px 14px;border-bottom:1px solid #bbf7d0;background:#f0fdf4;font-size:13px;font-weight:800;color:#15803d;text-align:right;white-space:nowrap;">FREE</td>
        </tr>`;
    })
    .join('');

  const freeGameVerdictBg = prizeSummary.hasFreeGames ? '#ecfdf5' : '#f8fafc';
  const freeGameVerdictBorder = prizeSummary.hasFreeGames ? '#10b981' : '#cbd5e1';
  const freeGameVerdictColor = prizeSummary.hasFreeGames ? '#065f46' : '#334155';
  const freeGameVerdictLabel = prizeSummary.hasFreeGames
    ? `YES — ${prizeSummary.freeGames.length} Free Digital Game(s) Claimed (Worth ${formatNpr(prizeSummary.freeGamesValueNpr)})`
    : 'NO — No Free Digital Games claimed on this order';

  const extraRewardActionHint = prizeSummary.hasFreeGames
    ? 'Important: Send the Free Digital Game key(s) listed in the table below to the customer along with their order.'
    : 'No free digital game keys need to be sent — only pack the ordered gear below.';

  const ownerChecklistStep1 = prizeSummary.hasFreeGames
    ? 'Pack the ordered item(s) AND send the Free Digital Game key(s) listed below.'
    : 'Pack the ordered item(s) listed in the table below.';
  const ownerChecklistStep2 = `Call or message ${escapeHtml(recipientName)} (${escapeHtml(displayPhone)}) to confirm delivery timing.`;
  const ownerChecklistStep3 = isOutsideValley
    ? `Send via outside-valley courier to ${escapeHtml(city)}, ${escapeHtml(district)}.`
    : `Send with inside-valley rider to ${escapeHtml(street)}, ${escapeHtml(city)}.`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#eef2f6;">
    ${escapeHtml(preheaderText)}
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#eef2f6;padding:20px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" width="660" style="max-width:660px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #cbd5e1;box-shadow:0 12px 32px rgba(15,23,42,0.08);">
          <!-- Top Accent Gradient Strip -->
          <tr>
            <td style="height:6px;background:linear-gradient(90deg,#7c5cff 0%,#22d3ee 50%,#10b981 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Dark Brand Header with Prominent High-Contrast CID Gaming Controller Logo -->
          <tr>
            <td bgcolor="#0b0d17" style="background-color:#0b0d17;background-image:linear-gradient(135deg,#0b0d17 0%,#151835 58%,#271b59 100%);padding:22px 22px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="vertical-align:middle;">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        ${
                          hasLogo
                            ? `<td style="vertical-align:middle;">
                                <img src="cid:${BRAND_LOGO_CID}" alt="GAME DEALS Gaming Controller Logo" width="84" height="53" style="display:block;border:0;width:84px;height:53px;border-radius:12px;" />
                              </td>
                              <td style="width:14px;">&nbsp;</td>`
                            : ''
                        }
                        <td style="vertical-align:middle;">
                          <div style="font-size:21px;font-weight:900;letter-spacing:0.06em;color:#ffffff;text-transform:uppercase;line-height:1.1;white-space:nowrap;">
                            GAME DEALS
                          </div>
                          <div style="margin-top:5px;white-space:nowrap;">
                            <span style="font-size:10px;font-weight:700;letter-spacing:0.18em;color:#cbd5e1;text-transform:uppercase;">NEPAL</span>
                            <span style="display:inline-block;margin-left:5px;padding:2px 7px;border-radius:4px;border:1px solid #19996b;background:#07261b;color:#34d399;font-size:9px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;">GEAR STORE</span>
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td style="vertical-align:middle;text-align:right;padding-left:10px;">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${isTest ? '#1e293b' : '#065f46'};border:1px solid ${isTest ? '#38bdf8' : '#10b981'};font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${isTest ? '#7dd3fc' : '#a7f3d0'};white-space:nowrap;">
                      ${isTest ? 'Sample Preview' : 'New Order'}
                    </span>
                    <div style="margin-top:7px;font-size:16px;font-weight:800;color:#ffffff;white-space:nowrap;">
                      ${escapeHtml(orderNumber)}
                    </div>
                    <div style="margin-top:2px;font-size:11px;color:#cbd5e1;white-space:nowrap;">
                      ${escapeHtml(createdDisplay)}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${
            isTest
              ? `<tr>
                  <td style="padding:14px 22px 0 22px;">
                    <div style="padding:10px 14px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;font-size:12px;color:#1e40af;line-height:1.45;">
                      <strong>Preview Only:</strong> Sample order alert sent from your Store Dashboard. No real order was placed.
                    </div>
                  </td>
                </tr>`
              : ''
          }

          <!-- PAYMENT & ORDER AT-A-GLANCE HERO CARD -->
          <tr>
            <td style="padding:16px 22px 8px 22px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:${paymentDisplay.bg};border:2px solid ${paymentDisplay.border};border-radius:14px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                      <tr>
                        <td style="vertical-align:top;">
                          <span style="display:inline-block;padding:4px 11px;border-radius:999px;background:${paymentDisplay.pillBg};color:#ffffff;font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;">
                            ${escapeHtml(paymentDisplay.badge)}
                          </span>
                          <div style="margin-top:9px;font-size:17px;font-weight:800;color:${paymentDisplay.textColor};line-height:1.3;">
                            ${escapeHtml(paymentDisplay.headline)}
                          </div>
                          <div style="margin-top:4px;font-size:12px;color:#334155;line-height:1.45;">
                            <strong>Status:</strong> ${escapeHtml(status)} &middot; ${escapeHtml(paymentDisplay.summary)}
                          </div>
                        </td>
                        <td style="vertical-align:top;text-align:right;white-space:nowrap;padding-left:14px;">
                          <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#475569;">
                            Order Total
                          </div>
                          <div style="margin-top:4px;font-size:21px;font-weight:900;color:#0f172a;white-space:nowrap;">
                            ${formatNpr(total)}
                          </div>
                          <div style="margin-top:3px;font-size:11px;font-weight:600;color:#475569;">
                            ${escapeHtml(paymentMethodLabel)}
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- SIMPLE "WHAT TO DO NEXT" CHECKLIST FOR NON-TECH OWNERS -->
          <tr>
            <td style="padding:8px 22px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#334155;margin-bottom:8px;">
                      What to Do Next (3 Simple Steps)
                    </div>
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="font-size:13px;color:#1e293b;line-height:1.5;">
                      <tr>
                        <td style="padding:3px 0;"><strong>1. Pack Parcel:</strong> ${ownerChecklistStep1}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;"><strong>2. Confirm Delivery:</strong> ${ownerChecklistStep2}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;"><strong>3. Dispatch:</strong> ${ownerChecklistStep3}</td>
                      </tr>
                    </table>
                    <div style="margin-top:12px;">
                      ${
                        telHref
                          ? `<a href="${escapeHtml(telHref)}" style="display:inline-block;padding:9px 15px;border-radius:9px;background:#4f46e5;color:#ffffff;font-size:12px;font-weight:700;text-decoration:none;margin-right:8px;margin-bottom:6px;">Call Customer (${escapeHtml(displayPhone)})</a>`
                          : ''
                      }
                      ${
                        hasEmailLink
                          ? `<a href="mailto:${escapeHtml(customerEmail)}" style="display:inline-block;padding:9px 15px;border-radius:9px;background:#ffffff;border:1px solid #cbd5e1;color:#0f172a;font-size:12px;font-weight:700;text-decoration:none;margin-bottom:6px;">Email Customer</a>`
                          : ''
                      }
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- FREE DIGITAL GAMES REWARD VERDICT ("Did customer claim a free game or not?") -->
          <tr>
            <td style="padding:8px 22px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:${freeGameVerdictBg};border:2px solid ${freeGameVerdictBorder};border-radius:12px;">
                <tr>
                  <td style="padding:15px 16px;">
                    <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${freeGameVerdictColor};">
                      Free Digital Games Reward Status (Claimed or Not)
                    </div>
                    <div style="margin-top:6px;font-size:15px;font-weight:800;color:${freeGameVerdictColor};">
                      Free Digital Games: ${escapeHtml(freeGameVerdictLabel)}
                    </div>
                    ${
                      prizeSummary.hasFreeGames
                        ? `<ul style="margin:8px 0 0 18px;padding:0;font-size:13px;color:#065f46;">
                            ${prizeSummary.freeGames
                              .map(
                                (g) =>
                                  `<li style="margin-bottom:4px;"><strong>${escapeHtml(g.title)}</strong> &mdash; ${escapeHtml(g.platform)} (Worth ${formatNpr(g.regularPrice)} &rarr; FREE)</li>`
                              )
                              .join('')}
                          </ul>`
                        : ''
                    }
                    <div style="margin-top:10px;padding:10px 12px;border-radius:8px;background:#ffffff;border:1px solid #e2e8f0;font-size:12px;color:#334155;line-height:1.5;">
                      <strong>Owner Reminder:</strong> ${escapeHtml(extraRewardActionHint)}<br/>
                      <strong>Promo Code Used:</strong> ${order.couponCode ? `${escapeHtml(order.couponCode)} (-${formatNpr(discount)})` : 'None'}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- FULL CUSTOMER & DELIVERY DETAILS -->
          <tr>
            <td style="padding:10px 22px;">
              <div style="font-size:12px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#475569;margin-bottom:8px;">
                Who Ordered &amp; Where to Deliver
              </div>
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#ffffff;">
                <tr>
                  <td width="38%" style="padding:10px 14px;border-bottom:1px solid #f1f5f9;background:#f8fafc;font-size:12px;font-weight:700;color:#475569;">Customer Name</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:14px;font-weight:700;color:#0f172a;">${escapeHtml(recipientName)} <span style="font-weight:500;font-size:12px;color:#64748b;">(${escapeHtml(customerType)})</span></td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;background:#f8fafc;font-size:12px;font-weight:700;color:#475569;">Phone Number</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:14px;font-weight:700;color:#0f172a;">
                    ${
                      telHref
                        ? `<a href="${escapeHtml(telHref)}" style="color:#0f172a;text-decoration:none;">${escapeHtml(displayPhone)}</a>`
                        : escapeHtml(displayPhone)
                    }
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;background:#f8fafc;font-size:12px;font-weight:700;color:#475569;">Email Address</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:13px;color:#0f172a;">
                    ${
                      hasEmailLink
                        ? `<a href="mailto:${escapeHtml(customerEmail)}" style="color:#4f46e5;text-decoration:none;font-weight:600;">${escapeHtml(customerEmail)}</a>`
                        : escapeHtml(customerEmail)
                    }
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;background:#f8fafc;font-size:12px;font-weight:700;color:#475569;">Delivery Area</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(deliveryZone)}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;background:#f8fafc;font-size:12px;font-weight:700;color:#475569;">Street / Landmark</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:13px;color:#0f172a;">${escapeHtml(street)}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;background:#f8fafc;font-size:12px;font-weight:700;color:#475569;">City &amp; District</td>
                  <td style="padding:10px 14px;border-bottom:1px solid #f1f5f9;font-size:13px;font-weight:600;color:#0f172a;">${escapeHtml(city)}, ${escapeHtml(district)}</td>
                </tr>
                <tr>
                  <td style="padding:10px 14px;background:#f8fafc;font-size:12px;font-weight:700;color:#475569;">Customer Note</td>
                  <td style="padding:10px 14px;font-size:13px;color:#1e293b;">${notes ? `<div style="border-left:3px solid #7c5cff;padding:4px 10px;background:#f8fafc;border-radius:4px;">${escapeHtml(notes)}</div>` : '<span style="color:#94a3b8;">No special delivery instructions left by customer</span>'}</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- ORDERED ITEMS & FREE GAMES TABLE -->
          <tr>
            <td style="padding:10px 22px;">
              <div style="font-size:12px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#475569;margin-bottom:8px;">
                What to Pack (Items &amp; Free Digital Games)
              </div>
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
                <tr style="background:#0f172a;color:#f8fafc;">
                  <th align="left" style="padding:10px 14px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">Item Name</th>
                  <th align="center" style="padding:10px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">Qty</th>
                  <th align="right" style="padding:10px 10px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">Price</th>
                  <th align="right" style="padding:10px 14px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">Total</th>
                </tr>
                ${paidItemsRowsHtml}
                ${freeGameRowsHtml}
              </table>
            </td>
          </tr>

          <!-- BILLING & PAYMENT SUMMARY -->
          <tr>
            <td style="padding:10px 22px 18px 22px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
                <tr>
                  <td style="padding:15px 16px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="font-size:13px;color:#334155;">
                      <tr>
                        <td style="padding:4px 0;">Items Subtotal</td>
                        <td align="right" style="padding:4px 0;font-weight:600;">${formatNpr(subtotal)}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;">Discount (${order.couponCode ? escapeHtml(order.couponCode) : 'No Coupon'})</td>
                        <td align="right" style="padding:4px 0;font-weight:600;color:${discount > 0 ? '#15803d' : '#64748b'};">-${formatNpr(discount)}</td>
                      </tr>
                      <tr>
                        <td style="padding:4px 0;">Delivery Charge</td>
                        <td align="right" style="padding:4px 0;font-weight:600;">${deliveryFee === null ? 'Courier Rate (Outside Valley)' : formatNpr(deliveryFee)}</td>
                      </tr>
                      ${
                        advanceRequired > 0 && rawPaymentStatus !== 'paid'
                          ? `<tr>
                              <td style="padding:4px 0;color:#b45309;font-weight:700;">10% Advance Due (Outside Valley)</td>
                              <td align="right" style="padding:4px 0;font-weight:800;color:#b45309;">${formatNpr(advanceRequired)}</td>
                            </tr>`
                          : ''
                      }
                      <tr>
                        <td style="padding:10px 0 4px 0;border-top:1px solid #cbd5e1;font-size:16px;font-weight:800;color:#0f172a;">Grand Total</td>
                        <td align="right" style="padding:10px 0 4px 0;border-top:1px solid #cbd5e1;font-size:19px;font-weight:900;color:#6d28d9;">${formatNpr(total)}</td>
                      </tr>
                    </table>
                    <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #cbd5e1;font-size:12px;color:#475569;line-height:1.55;">
                      <strong>Payment Status:</strong> <span style="color:${paymentDisplay.textColor};font-weight:700;">${escapeHtml(paymentDisplay.badge)}</span> &nbsp;|&nbsp;
                      <strong>Selected Method:</strong> ${escapeHtml(paymentMethodLabel)}<br/>
                      <strong>Reference:</strong> ${escapeHtml(paymentRef)} &nbsp;|&nbsp; ${escapeHtml(paymentNote)}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer CTA -->
          <tr>
            <td style="padding:6px 26px 26px 26px;text-align:center;">
              <a href="${escapeHtml(storeBaseUrl)}/admin" style="display:inline-block;padding:13px 26px;border-radius:999px;background:#7c5cff;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;box-shadow:0 4px 12px rgba(124,92,255,0.28);">
                Open GAME DEALS Admin Orders Dashboard
              </a>
              <p style="margin:14px 0 0 0;font-size:11px;color:#64748b;">
                Automatic Store Order Alert &middot; GAME DEALS Nepal &middot; Jhamsikhel, Lalitpur
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    `GAME DEALS NEPAL — ${isTest ? 'SAMPLE ORDER PREVIEW' : 'NEW ORDER RECEIVED'}`,
    `================================================`,
    `Order Number: ${orderNumber}`,
    `Placed At: ${createdDisplay}`,
    `Order Status: ${status}`,
    `Payment Status: ${paymentDisplay.badge} (${paymentMethodLabel})`,
    ``,
    `WHAT TO DO NEXT`,
    `---------------`,
    `1. Pack Parcel: ${prizeSummary.hasFreeGames ? 'Pack ordered gear AND send Free Digital Game key(s) listed below.' : 'Pack the ordered gear listed below.'}`,
    `2. Call Customer: ${recipientName} at ${displayPhone}`,
    `3. Deliver To: ${street}, ${city}, ${district} (${deliveryZone})`,
    ``,
    `FREE DIGITAL GAMES STATUS`,
    `-------------------------`,
    `Free Digital Games: ${freeGameVerdictLabel}`,
    ...prizeSummary.freeGames.map(
      (g) => `  * ${g.title} (${g.platform}, Tier ${g.tier}) | Worth: ${formatNpr(g.regularPrice)} -> FREE`
    ),
    `Promo Code Used: ${order.couponCode ? `${order.couponCode} (-${formatNpr(discount)})` : 'None'}`,
    ``,
    `CUSTOMER & DELIVERY DETAILS`,
    `---------------------------`,
    `Name: ${recipientName} (${customerType})`,
    `Phone: ${displayPhone}`,
    `Email: ${customerEmail}`,
    `Delivery Area: ${deliveryZone}`,
    `Address: ${street}, ${city}, ${district}`,
    `Customer Note: ${notes || 'None'}`,
    ``,
    `ORDERED ITEMS`,
    `-------------`,
    ...paidItems.map((item, idx) => {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const unitPrice = Math.max(0, Number(item.price) || 0);
      return `${idx + 1}. ${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ''} x${qty} = ${formatNpr(unitPrice * qty)}`;
    }),
    ``,
    `PAYMENT & TOTALS`,
    `----------------`,
    `Subtotal: ${formatNpr(subtotal)}`,
    `Discount: -${formatNpr(discount)}`,
    `Delivery Charge: ${deliveryFee === null ? 'Courier Rate (Outside Valley)' : formatNpr(deliveryFee)}`,
    ...(advanceRequired > 0 && rawPaymentStatus !== 'paid'
      ? [`10% Advance Due: ${formatNpr(advanceRequired)}`]
      : []),
    `Grand Total: ${formatNpr(total)}`,
    `Payment Status: ${paymentDisplay.badge} | Method: ${paymentMethodLabel} | Ref: ${paymentRef}`,
    `Summary: ${paymentNote}`,
    ``,
    `Admin Dashboard: ${storeBaseUrl}/admin`,
  ];

  return {
    subject,
    text: textLines.join('\n'),
    html,
    attachments,
    prizeSummary,
  };
}

/**
 * Sends a full order notification email to the configured website owner / admin email(s).
 * Never throws: returns a structured status object so checkout persists even if SMTP is pending or offline.
 * @param {Record<string, any>} order - Created order object.
 * @param {{
 *   smtpConfig?: typeof env.smtp,
 *   transporter?: import('nodemailer').Transporter,
 *   toEmail?: string,
 *   isTest?: boolean
 * }} [options={}] - Optional overrides for testing or admin test triggers.
 * @returns {Promise<{
 *   status: 'sent'|'skipped'|'failed',
 *   recipient: string,
 *   messageId: string|null,
 *   sentAt: string|null,
 *   error: string,
 *   reason?: string
 * }>} Delivery result summary.
 */
export async function sendOrderNotificationEmail(order, options = {}) {
  const smtpConfig = resolveSmtpConfig(options.smtpConfig);
  const effectiveTransporter = options.transporter || mailerTestOverride?.transporter || null;
  const customTo = String(options.toEmail || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => EMAIL_PATTERN.test(e));
  const recipients = customTo.length > 0 ? customTo : smtpConfig.ownerEmails || [];
  const recipientStr = recipients.join(', ');

  if (!effectiveTransporter && !isSmtpConfigured({ ...smtpConfig, ownerEmails: recipients })) {
    return {
      status: 'skipped',
      recipient: recipientStr,
      messageId: null,
      sentAt: null,
      error: '',
      reason: 'SMTP_NOT_CONFIGURED',
    };
  }

  if (recipients.length === 0) {
    return {
      status: 'skipped',
      recipient: '',
      messageId: null,
      sentAt: null,
      error: 'No valid owner notification email address configured.',
      reason: 'NO_RECIPIENT',
    };
  }

  try {
    const transporter = effectiveTransporter || createMailerTransporter(smtpConfig);
    const content = buildOrderNotificationContent(order, {
      isTest: options.isTest,
      storeBaseUrl: smtpConfig.storeBaseUrl,
      logoPath: options.logoPath,
    });

    const fromAddress = smtpConfig.fromName
      ? `"${smtpConfig.fromName.replaceAll('"', '')}" <${smtpConfig.fromEmail}>`
      : smtpConfig.fromEmail;

    const replyTo = EMAIL_PATTERN.test(String(order?.email || '').trim())
      ? String(order.email).trim()
      : undefined;

    const info = await transporter.sendMail({
      from: fromAddress,
      to: recipientStr,
      ...(replyTo ? { replyTo } : {}),
      subject: content.subject,
      text: content.text,
      html: content.html,
      attachments: content.attachments,
    });

    const sentAt = new Date().toISOString();
    return {
      status: 'sent',
      recipient: recipientStr,
      messageId: info?.messageId || null,
      sentAt,
      error: '',
    };
  } catch (err) {
    const message = err?.message || 'Unknown SMTP delivery error.';
    console.error('[Mailer] Failed to send order notification email:', message);
    return {
      status: 'failed',
      recipient: recipientStr,
      messageId: null,
      sentAt: null,
      error: message,
    };
  }
}

/**
 * Optionally sends a branded order receipt email (with CID gaming controller logo) to the customer
 * when `SMTP_SEND_CUSTOMER_COPY=true` is enabled in `backend/.env`.
 * @param {Record<string, any>} order - Created order object.
 * @param {{ smtpConfig?: typeof env.smtp, transporter?: import('nodemailer').Transporter }} [options={}] - Optional overrides.
 * @returns {Promise<{ status: 'sent'|'skipped'|'failed', recipient: string, error: string }>} Delivery summary.
 */
export async function sendCustomerOrderCopyEmail(order, options = {}) {
  const smtpConfig = resolveSmtpConfig(options.smtpConfig);
  const effectiveTransporter = options.transporter || mailerTestOverride?.transporter || null;
  const customerEmail = String(order?.email || '').trim().toLowerCase();

  if (!smtpConfig?.sendCustomerCopy) {
    return { status: 'skipped', recipient: customerEmail, error: '' };
  }
  if (!EMAIL_PATTERN.test(customerEmail)) {
    return { status: 'skipped', recipient: '', error: 'Invalid customer email.' };
  }
  if (!effectiveTransporter && !isSmtpConfigured({ ...smtpConfig, ownerEmails: [customerEmail] })) {
    return { status: 'skipped', recipient: customerEmail, error: '' };
  }

  try {
    const transporter = effectiveTransporter || createMailerTransporter(smtpConfig);
    const content = buildOrderNotificationContent(order, {
      storeBaseUrl: smtpConfig.storeBaseUrl,
      logoPath: options.logoPath,
    });

    const fromAddress = smtpConfig.fromName
      ? `"${smtpConfig.fromName.replaceAll('"', '')}" <${smtpConfig.fromEmail}>`
      : smtpConfig.fromEmail;

    const baseStoreUrl = String(smtpConfig.storeBaseUrl || 'http://localhost:5173').replace(/\/+$/, '');
    await transporter.sendMail({
      from: fromAddress,
      to: customerEmail,
      subject: `Your GAME DEALS Order Confirmation — ${order.orderNumber} (${formatNpr(order.pricing?.total || 0)})`,
      text: content.text.replace(
        `Admin Dashboard: ${baseStoreUrl}/admin`,
        `Visit Storefront: ${baseStoreUrl}`
      ),
      html: content.html
        .replace('Open GAME DEALS Admin Orders Dashboard', 'Visit GAME DEALS Storefront')
        .replace(`${escapeHtml(baseStoreUrl)}/admin`, escapeHtml(baseStoreUrl)),
      attachments: content.attachments,
    });

    return { status: 'sent', recipient: customerEmail, error: '' };
  } catch (err) {
    const message = err?.message || 'Customer copy delivery error.';
    console.error('[Mailer] Failed to send customer receipt email:', message);
    return { status: 'failed', recipient: customerEmail, error: message };
  }
}

/**
 * Builds branded HTML + text email sending activated Free Digital Game key(s) directly to the customer
 * with a clickable link to `/play?key=...` to unlock and play inside GAME DEALS.
 * @param {Record<string, any>} order - Full order object.
 * @param {Array<Record<string, any>>} [keysToSend=[]] - Activated game key records.
 * @param {{ storeBaseUrl?: string, logoPath?: string }} [options={}] - Formatting options.
 * @returns {{ subject: string, text: string, html: string, attachments: Array<Record<string, any>> }} Mail payload.
 */
export function buildCustomerGameKeysEmailContent(order = {}, keysToSend = [], options = {}) {
  const storeBaseUrl = String(options.storeBaseUrl || env.smtp.storeBaseUrl || 'http://localhost:5173')
    .trim()
    .replace(/\/+$/, '');
  const logoPath = options.logoPath || BRAND_LOGO_PATH;
  const hasLogo = fs.existsSync(logoPath);

  const orderNumber = String(order.orderNumber || 'GD-ORDER');
  const recipientName = String(order.address?.recipientName || 'Gamer');
  const safeKeys = Array.isArray(keysToSend) ? keysToSend : [];
  const primaryKey = safeKeys[0]?.keyCode ? String(safeKeys[0].keyCode) : '';
  const playPortalUrl = primaryKey
    ? `${storeBaseUrl}/play?key=${encodeURIComponent(primaryKey)}`
    : `${storeBaseUrl}/play`;

  const attachments = hasLogo
    ? [
        {
          filename: path.basename(logoPath),
          path: logoPath,
          cid: BRAND_LOGO_CID,
          contentDisposition: 'inline',
        },
      ]
    : [];

  const subject = `Your Free Game Key${safeKeys.length > 1 ? 's' : ''} Ready to Play — Order ${orderNumber}`;

  const keyCardsHtml = safeKeys
    .map((entry) => {
      const entryPlayUrl = `${storeBaseUrl}/play?key=${encodeURIComponent(entry.keyCode || '')}`;
      return `
        <tr>
          <td style="padding:12px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:2px dashed #7c5cff;border-radius:12px;background:#f8f7ff;">
              <tr>
                <td style="padding:16px 18px;">
                  <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#6d28d9;">
                    ${escapeHtml(entry.platform || 'Digital Game')} &middot; ${escapeHtml(entry.genre || 'Free Game')}
                  </div>
                  <div style="margin-top:4px;font-size:18px;font-weight:800;color:#0f172a;">
                    ${escapeHtml(entry.title || 'Free Game')}
                  </div>
                  <div style="margin-top:10px;padding:10px 14px;border-radius:8px;background:#0b0d17;color:#22d3ee;font-family:monospace;font-size:17px;font-weight:800;letter-spacing:0.12em;text-align:center;">
                    ${escapeHtml(entry.keyCode)}
                  </div>
                  <div style="margin-top:12px;text-align:center;">
                    <a href="${escapeHtml(entryPlayUrl)}" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#16a34a;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;">
                      Enter Key &amp; Play ${escapeHtml(entry.title || 'Game')}
                    </a>
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#eef2f6;padding:24px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" width="620" style="max-width:620px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #cbd5e1;box-shadow:0 12px 32px rgba(15,23,42,0.08);">
          <tr>
            <td style="height:6px;background:linear-gradient(90deg,#7c5cff 0%,#22d3ee 50%,#10b981 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td bgcolor="#0b0d17" style="background-color:#0b0d17;padding:20px 22px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="vertical-align:middle;">
                    ${
                      hasLogo
                        ? `<img src="cid:${BRAND_LOGO_CID}" alt="GAME DEALS Logo" width="72" height="45" style="display:inline-block;vertical-align:middle;border:0;border-radius:10px;margin-right:12px;" />`
                        : ''
                    }
                    <span style="font-size:19px;font-weight:900;letter-spacing:0.06em;color:#ffffff;vertical-align:middle;">GAME DEALS</span>
                  </td>
                  <td align="right" style="vertical-align:middle;color:#34d399;font-size:12px;font-weight:800;">
                    Order ${escapeHtml(orderNumber)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 24px 10px 24px;">
              <h1 style="margin:0;font-size:22px;font-weight:800;color:#0f172a;">
                Hi ${escapeHtml(recipientName)}, Your Free Game Key${safeKeys.length > 1 ? 's Are' : ' Is'} Ready!
              </h1>
              <p style="margin:8px 0 0 0;font-size:14px;color:#475569;line-height:1.55;">
                Copy your activation key below and paste it on the <strong>GAME DEALS Play Portal</strong> (or click the button below) to unlock and play right in your browser.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:8px;">
                ${keyCardsHtml}
              </table>
              <div style="margin-top:10px;padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:12px;color:#334155;line-height:1.5;">
                <strong>How to Play:</strong><br/>
                1. Click any green button above or open <a href="${escapeHtml(playPortalUrl)}" style="color:#6d28d9;font-weight:700;">${escapeHtml(storeBaseUrl)}/play</a>.<br/>
                2. Paste your Game Key and click <strong>Unlock &amp; Play Game</strong>.<br/>
                3. Play right away using Keyboard (WASD / Arrow Keys + Space) or Mobile Touch Controls!
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 24px 24px 24px;text-align:center;font-size:11px;color:#64748b;">
              GAME DEALS Nepal &middot; Jhamsikhel, Lalitpur &middot; Good gear. GG.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `GAME DEALS NEPAL — YOUR FREE GAME KEY${safeKeys.length > 1 ? 'S' : ''}`,
    `Order: ${orderNumber}`,
    `Hi ${recipientName},`,
    ``,
    ...safeKeys.map(
      (entry) =>
        `* ${entry.title} (${entry.platform})\n  Key: ${entry.keyCode}\n  Play Link: ${storeBaseUrl}/play?key=${encodeURIComponent(entry.keyCode || '')}`
    ),
    ``,
    `Open ${storeBaseUrl}/play, enter your key, and click "Unlock & Play Game" to play immediately!`,
  ].join('\n');

  return { subject, text, html, attachments };
}

/**
 * Sends activated Free Digital Game unlock key(s) directly to the customer's email address.
 * Never throws; returns structured status so Admin can still activate and copy keys when SMTP is offline.
 * @param {Record<string, any>} order - Order record.
 * @param {{
 *   keysToSend?: Array<Record<string, any>>,
 *   toEmail?: string,
 *   smtpConfig?: typeof env.smtp,
 *   transporter?: import('nodemailer').Transporter,
 *   logoPath?: string
 * }} [options={}] - Delivery options.
 * @returns {Promise<{ status: 'sent'|'skipped'|'failed', recipient: string, messageId: string|null, sentAt: string|null, error: string, reason?: string }>} Result.
 */
export async function sendCustomerGameKeysEmail(order, options = {}) {
  const smtpConfig = resolveSmtpConfig(options.smtpConfig);
  const effectiveTransporter = options.transporter || mailerTestOverride?.transporter || null;
  const targetEmail = String(options.toEmail || order?.email || '')
    .trim()
    .toLowerCase();
  const keysToSend = Array.isArray(options.keysToSend)
    ? options.keysToSend
    : Array.isArray(order?.gameKeys)
      ? order.gameKeys
      : [];

  if (!EMAIL_PATTERN.test(targetEmail)) {
    return {
      status: 'skipped',
      recipient: '',
      messageId: null,
      sentAt: null,
      error: 'Customer email address is missing or invalid.',
      reason: 'INVALID_EMAIL',
    };
  }

  if (keysToSend.length === 0) {
    return {
      status: 'skipped',
      recipient: targetEmail,
      messageId: null,
      sentAt: null,
      error: 'No game keys selected to send.',
      reason: 'NO_KEYS',
    };
  }

  if (!effectiveTransporter && !isSmtpConfigured({ ...smtpConfig, ownerEmails: [targetEmail] })) {
    return {
      status: 'skipped',
      recipient: targetEmail,
      messageId: null,
      sentAt: null,
      error: '',
      reason: 'SMTP_NOT_CONFIGURED',
    };
  }

  try {
    const transporter = effectiveTransporter || createMailerTransporter(smtpConfig);
    const content = buildCustomerGameKeysEmailContent(order, keysToSend, {
      storeBaseUrl: smtpConfig.storeBaseUrl,
      logoPath: options.logoPath,
    });
    const fromAddress = smtpConfig.fromName
      ? `"${smtpConfig.fromName.replaceAll('"', '')}" <${smtpConfig.fromEmail}>`
      : smtpConfig.fromEmail;

    const info = await transporter.sendMail({
      from: fromAddress,
      to: targetEmail,
      subject: content.subject,
      text: content.text,
      html: content.html,
      attachments: content.attachments,
    });

    return {
      status: 'sent',
      recipient: targetEmail,
      messageId: info?.messageId || null,
      sentAt: new Date().toISOString(),
      error: '',
    };
  } catch (err) {
    const message = err?.message || 'Could not send customer game key email.';
    console.error('[Mailer] Failed to send customer game key email:', message);
    return {
      status: 'failed',
      recipient: targetEmail,
      messageId: null,
      sentAt: null,
      error: message,
    };
  }
}

/**
 * Verifies SMTP credentials and dispatches a sample GAME DEALS order email (with logo & free digital game status) to the owner.
 * @param {{ toEmail?: string, triggeredBy?: string, smtpConfig?: typeof env.smtp, transporter?: import('nodemailer').Transporter }} [options={}] - Options.
 * @returns {Promise<ReturnType<typeof sendOrderNotificationEmail>>} Test email result.
 */
export async function sendTestNotificationEmail(options = {}) {
  const smtpConfig = resolveSmtpConfig(options.smtpConfig);
  const effectiveTransporter = options.transporter || mailerTestOverride?.transporter || null;
  const targetEmail = String(options.toEmail || '').trim().toLowerCase();
  const recipients = EMAIL_PATTERN.test(targetEmail)
    ? [targetEmail]
    : smtpConfig.ownerEmails || [];

  if (!effectiveTransporter && !isSmtpConfigured({ ...smtpConfig, ownerEmails: recipients })) {
    return {
      status: 'skipped',
      recipient: recipients.join(', '),
      messageId: null,
      sentAt: null,
      error: 'SMTP credentials are not configured yet in backend/.env.',
      reason: 'SMTP_NOT_CONFIGURED',
    };
  }

  const sampleOrder = {
    orderNumber: `GD-${new Date().getFullYear()}-SAMPLE`,
    userId: null,
    createdAt: new Date().toISOString(),
    status: 'Confirmed (Payment Done)',
    deliveryZone: 'inside-valley',
    email: 'customer@example.com',
    phone: '9801234567',
    address: {
      recipientName: 'Aarav Shrestha',
      street: 'Jhamsikhel Ward 3, Near Storefront',
      city: 'Lalitpur',
      district: 'Lalitpur',
      notes: 'Sample order preview triggered from your Admin Dashboard.',
    },
    paymentMethod: 'Cash on Delivery',
    payment: {
      method: 'cod',
      status: 'paid',
      gateway: 'none',
      transactionRef: `PAID-${new Date().getFullYear()}-SAMPLE`,
      advanceAmount: 0,
      note: 'Payment automatically marked as Done when the customer submitted Review Order.',
    },
    couponCode: 'HEX10',
    items: [
      {
        key: 'sample-kbd',
        productId: 'ajazz-ak820-pro',
        name: 'Ajazz AK820 Pro 75% Mechanical Keyboard',
        variantLabel: 'Gift Switch · Purple/White',
        quantity: 1,
        price: 7500,
      },
    ],
    freeGames: [
      {
        id: 'game-hollow-knight',
        title: 'Hollow Knight',
        platform: 'Steam PC Key',
        genre: 'Metroidvania',
        tier: 1,
        regularPrice: 550,
      },
    ],
    pricing: {
      subtotal: 7500,
      discount: 750,
      deliveryFee: 100,
      total: 6850,
      advanceRequired: 0,
    },
  };

  try {
    const transporter = effectiveTransporter || createMailerTransporter(smtpConfig);
    if (typeof transporter.verify === 'function') {
      await transporter.verify();
    }
    return await sendOrderNotificationEmail(sampleOrder, {
      smtpConfig,
      transporter,
      toEmail: recipients.join(', '),
      isTest: true,
    });
  } catch (err) {
    return {
      status: 'failed',
      recipient: recipients.join(', '),
      messageId: null,
      sentAt: null,
      error: err?.message || 'SMTP connection verification failed.',
    };
  }
}
