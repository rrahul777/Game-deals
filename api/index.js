/**
 * @file api/index.js
 * @description Root Vercel Serverless Function entrypoint forwarding `/api/*` and `/uploads/*` requests to the shared Express backend handler.
 */

import { createServerlessHandler } from '../backend/src/serverless.js';

export { createServerlessHandler };

export default createServerlessHandler();
