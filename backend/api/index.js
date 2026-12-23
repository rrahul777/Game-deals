/**
 * @file backend/api/index.js
 * @description Standalone Vercel Serverless Function entrypoint when deploying with Vercel Root Directory set to `backend`.
 */

import { createServerlessHandler } from '../src/serverless.js';

export { createServerlessHandler };

export default createServerlessHandler();
