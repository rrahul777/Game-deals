/**
 * @file api/index.js
 * @description Vercel Serverless Function entrypoint forwarding `/api/*` and `/uploads/*` requests to the Express backend with cached MongoDB Atlas connection & seed bootstrap.
 */

import { createApp } from '../backend/src/app.js';
import { connectDatabase, isDatabaseConnected } from '../backend/src/config/db.js';
import { env } from '../backend/src/config/env.js';
import { seedDatabase } from '../backend/src/seed/seed.js';

/**
 * Builds the Vercel serverless request handler with injectable DB connect/seed helpers for testing.
 * @param {{
 *   appInstance?: import('express').Express,
 *   connectFn?: () => Promise<boolean>,
 *   seedFn?: () => Promise<unknown>
 * }} [options={}] - Optional overrides.
 * @returns {(req: import('http').IncomingMessage, res: import('http').ServerResponse) => Promise<unknown>} Serverless handler.
 */
export function createServerlessHandler({
  appInstance = createApp(),
  connectFn = connectDatabase,
  seedFn = seedDatabase,
} = {}) {
  let readyPromise = null;
  let hasSeededInInstance = false;

  async function ensureBackendReady() {
    if (!env.isMongoConfigured) return;
    if (isDatabaseConnected() && hasSeededInInstance) return;

    if (!readyPromise) {
      readyPromise = (async () => {
        const connected = await connectFn();
        if (connected && !hasSeededInInstance) {
          await seedFn();
          hasSeededInInstance = true;
        }
        return connected;
      })().catch((err) => {
        readyPromise = null;
        console.error('[Vercel Serverless] Backend initialization failed:', err.message);
        return false;
      });
    }

    await readyPromise;
  }

  return async function handler(req, res) {
    await ensureBackendReady();
    return appInstance(req, res);
  };
}

export default createServerlessHandler();
