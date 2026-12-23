/**
 * @file backend/src/config/env.js
 * @description Centralized environment variable configuration for the GAME DEALS Express backend.
 */

import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..', '..');
const envFilePath = path.join(backendRoot, '.env');

// Track OS/container-injected env keys so live .env reloads never overwrite platform overrides
const shellEnvKeys = new Set(Object.keys(process.env));

dotenv.config({ path: envFilePath });

const nodeEnv = process.env.NODE_ENV || 'development';
const rawMongoUri = String(process.env.MONGODB_URI || '').trim();
const isPlaceholderMongoUri =
  !rawMongoUri || rawMongoUri.includes('<username>') || rawMongoUri.includes('<cluster-url>');

const WEAK_SECRETS = new Set([
  'change-this-to-a-long-random-secret-key',
  'gamedeals-dev-jwt-secret-change-me',
]);

if (
  nodeEnv === 'production' &&
  (!process.env.JWT_SECRET ||
    WEAK_SECRETS.has(String(process.env.JWT_SECRET).trim()) ||
    String(process.env.JWT_SECRET).trim().length < 24)
) {
  throw new Error('A strong custom JWT_SECRET (24+ chars) must be configured in production.');
}

export function parseClientOrigins(rawOrigins) {
  return String(rawOrigins || 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((origin) => origin.trim().replace(/^CLIENT_ORIGIN=/i, '').replace(/\/+$/, ''))
    .filter(Boolean);
}

const clientOrigins = parseClientOrigins(process.env.CLIENT_ORIGIN);

const adminSeedEmail = String(process.env.ADMIN_EMAIL || 'admin@gamedeals.com.np')
  .trim()
  .toLowerCase();

export function buildSmtpConfig(sourceEnv, fallbackOrigins = clientOrigins) {
  const smtpPort = Number(sourceEnv.SMTP_PORT) || 587;
  const rawSmtpSecure = String(sourceEnv.SMTP_SECURE || '')
    .trim()
    .toLowerCase();
  const smtpSecure = rawSmtpSecure ? rawSmtpSecure === 'true' : smtpPort === 465;
  const smtpService = String(sourceEnv.SMTP_SERVICE || '').trim();
  const smtpHost = String(sourceEnv.SMTP_HOST || '').trim();
  const smtpUser = String(sourceEnv.SMTP_USER || '').trim();
  const rawPass = String(sourceEnv.SMTP_PASS || '').trim();
  const isGmailTransport =
    smtpHost.toLowerCase().includes('gmail') || smtpService.toLowerCase() === 'gmail';
  const smtpPass = isGmailTransport ? rawPass.replace(/\s+/g, '') : rawPass;

  const ownerEmails = String(
    sourceEnv.OWNER_NOTIFICATION_EMAIL ||
      sourceEnv.ADMIN_ORDER_EMAIL ||
      sourceEnv.ADMIN_EMAIL ||
      smtpUser ||
      ''
  )
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));

  const origins = sourceEnv.CLIENT_ORIGIN
    ? parseClientOrigins(sourceEnv.CLIENT_ORIGIN)
    : fallbackOrigins;

  const rawVercelUrl = String(
    sourceEnv.VERCEL_PROJECT_PRODUCTION_URL || sourceEnv.VERCEL_URL || ''
  ).trim();
  const inferredVercelUrl = rawVercelUrl
    ? /^https?:\/\//i.test(rawVercelUrl)
      ? rawVercelUrl
      : `https://${rawVercelUrl}`
    : '';
  const resolvedStoreUrl =
    String(sourceEnv.STORE_BASE_URL || '').trim() ||
    (sourceEnv.CLIENT_ORIGIN ? origins[0] : '') ||
    inferredVercelUrl ||
    origins[0] ||
    'http://localhost:5173';

  return {
    service: smtpService,
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    user: smtpUser,
    pass: smtpPass,
    fromName: String(sourceEnv.SMTP_FROM_NAME || 'GAME DEALS Nepal').trim(),
    fromEmail: String(sourceEnv.SMTP_FROM_EMAIL || smtpUser || 'no-reply@gamedeals.com.np').trim(),
    ownerEmails,
    storeBaseUrl: resolvedStoreUrl.replace(/\/+$/, ''),
    sendCustomerCopy:
      String(sourceEnv.SMTP_SEND_CUSTOMER_COPY || 'false')
        .trim()
        .toLowerCase() === 'true',
  };
}

const initialSmtpConfig = buildSmtpConfig(process.env, clientOrigins);

let cachedEnvMtimeMs = -1;
let cachedLiveSmtp = initialSmtpConfig;

/**
 * Returns the active SMTP configuration, automatically picking up updates saved to `backend/.env`
 * even if the server process has not restarted yet (disabled in `NODE_ENV=test` for deterministic tests).
 * @returns {typeof initialSmtpConfig} Resolved SMTP config.
 */
export function getLiveSmtpConfig() {
  if (process.env.NODE_ENV === 'test') {
    return initialSmtpConfig;
  }

  try {
    const stat = fs.statSync(envFilePath);
    if (stat.mtimeMs !== cachedEnvMtimeMs) {
      const parsed = dotenv.parse(fs.readFileSync(envFilePath, 'utf8'));
      const merged = { ...process.env };
      for (const [key, value] of Object.entries(parsed)) {
        if (!shellEnvKeys.has(key)) {
          merged[key] = value;
        }
      }
      cachedLiveSmtp = buildSmtpConfig(merged, clientOrigins);
      cachedEnvMtimeMs = stat.mtimeMs;
    }
    return cachedLiveSmtp;
  } catch {
    return initialSmtpConfig;
  }
}

export const env = Object.freeze({
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: isPlaceholderMongoUri ? '' : rawMongoUri,
  isMongoConfigured: !isPlaceholderMongoUri,
  jwtSecret: process.env.JWT_SECRET || 'gamedeals-dev-jwt-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins,
  adminSeed: {
    name: process.env.ADMIN_NAME || 'GAME DEALS Admin',
    email: adminSeedEmail,
    password: process.env.ADMIN_PASSWORD || 'ChangeMeAdmin@123',
  },
  payment: {
    mode: process.env.PAYMENT_MODE || 'setup',
    esewaMerchantCode: process.env.ESEWA_MERCHANT_CODE || '',
    khaltiSecretKey: process.env.KHALTI_SECRET_KEY || '',
    fonepayMerchantId: process.env.FONEPAY_MERCHANT_ID || '',
  },
  smtp: initialSmtpConfig,
});
