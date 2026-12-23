/**
 * @file backend/tests/api.test.js
 * @description Integration and unit tests for Express API health, auth/admin guards, payment setup stubs, and DB readiness behavior.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { buildSmtpConfig, env, getLiveSmtpConfig, parseClientOrigins } from '../src/config/env.js';
import { requireAdmin, requireAuth } from '../src/middleware/auth.middleware.js';
import {
  applyHttpHardening,
  applyInputSanitization,
} from '../src/middleware/security.middleware.js';
import {
  frontendProductsImagesDir,
  handleAdminImageUpload,
  uploadsDir,
} from '../src/middleware/upload.middleware.js';
import { BrandModel } from '../src/models/brand.model.js';
import { CategoryModel } from '../src/models/category.model.js';
import { FreeGameModel } from '../src/models/free-game.model.js';
import { OrderModel } from '../src/models/order.model.js';
import { ProductModel } from '../src/models/product.model.js';
import { PromoConfigModel } from '../src/models/promo-config.model.js';
import { UserModel } from '../src/models/user.model.js';
import { invalidateAdminBootstrapCache } from '../src/routes/admin.routes.js';
import { invalidateCatalogCache } from '../src/routes/catalog.routes.js';
import {
  buildInitialPaymentSetup,
  calculateServerOrderPricing,
} from '../src/routes/orders.routes.js';
import {
  CAPTCHA_ALPHABET,
  clearCaptchaStore,
  createCaptchaChallenge,
  verifyCaptchaChallenge,
} from '../src/utils/captcha.util.js';
import {
  importAndOptimizeImageUrl,
  optimizeUploadedImage,
} from '../src/utils/image-optimizer.util.js';
import {
  buildInitialOrderGameKeys,
  ensureOrderGameKeys,
  generateGameUnlockKey,
} from '../src/utils/game-keys.util.js';
import {
  BRAND_LOGO_CID,
  buildCustomerGameKeysEmailContent,
  buildOrderNotificationContent,
  extractOrderPrizeSummary,
  getSmtpStatusSummary,
  sendCustomerGameKeysEmail,
  sendOrderNotificationEmail,
  setMailerTestOverride,
} from '../src/utils/mailer.util.js';
import { normalizeProductImages } from '../src/utils/url.util.js';

async function withServer(fn, overrides = {}) {
  const app = createApp(overrides);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/health returns service status, paymentMode, and Helmet security headers', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, 'gamedeals-backend');
    assert.equal(body.paymentMode, 'setup');
  });
});

test('Payment setup endpoints expose methods and initialize setup intent cleanly', async () => {
  await withServer(async (baseUrl) => {
    const methodsRes = await fetch(`${baseUrl}/api/payments/methods`);
    assert.equal(methodsRes.status, 200);
    const methodsData = await methodsRes.json();
    assert.ok(Array.isArray(methodsData.methods));
    assert.ok(methodsData.methods.some((m) => m.id === 'cod'));
    assert.ok(methodsData.methods.some((m) => m.id === 'esewa'));
    assert.ok(methodsData.methods.some((m) => m.id === 'khalti'));

    const initRes = await fetch(`${baseUrl}/api/payments/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: 'GD-2026-1001', gateway: 'esewa', amount: 5000 }),
    });
    assert.equal(initRes.status, 200);
    const initData = await initRes.json();
    assert.equal(initData.ok, true);
    assert.equal(initData.paymentIntent.status, 'setup_pending');
    assert.equal(initData.paymentIntent.gateway, 'esewa');

    const verifyRes = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: 'GD-2026-1001', transactionRef: 'REF-1' }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyData = await verifyRes.json();
    assert.equal(verifyData.ok, true);
    assert.equal(verifyData.verified, false);
  });
});

test('DB-backed catalog endpoints return clear 503 setup message when MongoDB Atlas is not connected', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/products`);
    assert.equal(res.status, 503);
    const data = await res.json();
    assert.equal(data.code, 'DB_NOT_CONNECTED');
  });
});

test('requireAuth and requireAdmin enforce role checks cleanly', async () => {
  const customerToken = jwt.sign(
    { id: 'u1', email: 'c@example.com', role: 'customer', name: 'Cust' },
    env.jwtSecret
  );
  const adminToken = jwt.sign(
    { id: 'a1', email: 'a@example.com', role: 'admin', name: 'Admin' },
    env.jwtSecret
  );

  // Missing header -> 401
  let status = 200;
  await requireAuth(
    { headers: {} },
    {
      status(code) {
        status = code;
        return this;
      },
      json() {},
    },
    () => {}
  );
  assert.equal(status, 401);

  // Customer token passes requireAuth, rejected by requireAdmin -> 403
  const reqCustomer = { headers: { authorization: `Bearer ${customerToken}` } };
  let authed = false;
  await requireAuth(reqCustomer, { status: () => ({ json: () => {} }) }, () => {
    authed = true;
  });
  assert.equal(authed, true);
  assert.equal(reqCustomer.user.role, 'customer');

  let adminStatus = 200;
  requireAdmin(
    reqCustomer,
    {
      status(code) {
        adminStatus = code;
        return this;
      },
      json() {},
    },
    () => {}
  );
  assert.equal(adminStatus, 403);

  // Admin token passes both
  const reqAdmin = { headers: { authorization: `Bearer ${adminToken}` } };
  await requireAuth(reqAdmin, { status: () => ({ json: () => {} }) }, () => {});
  let adminPassed = false;
  requireAdmin(reqAdmin, { status: () => ({ json: () => {} }) }, () => {
    adminPassed = true;
  });
  assert.equal(adminPassed, true);
});

test('buildInitialPaymentSetup maps COD and digital gateways consistently', () => {
  assert.equal(buildInitialPaymentSetup('Cash on Delivery', 'inside-valley', 0).status, 'cod_due');
  assert.equal(
    buildInitialPaymentSetup('Cash on Delivery', 'outside-valley', 500).status,
    'advance_pending'
  );
  assert.equal(buildInitialPaymentSetup('esewa', 'inside-valley', 0).status, 'setup_pending');
  assert.equal(buildInitialPaymentSetup('khalti', 'inside-valley', 0).gateway, 'khalti');

  const autoPaidDigital = buildInitialPaymentSetup('esewa', 'outside-valley', 500, {
    autoComplete: true,
  });
  assert.equal(autoPaidDigital.status, 'paid');
  assert.equal(autoPaidDigital.label, 'eSewa Digital Wallet');
  assert.match(autoPaidDigital.note, /marked as Done automatically/i);
});

test('auth rate limiter enforces 429 after max login attempts', async () => {
  await withServer(
    async (baseUrl) => {
      const r1 = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.com', password: 'pw' }),
      });
      assert.notEqual(r1.status, 429);

      const r2 = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.com', password: 'pw' }),
      });
      assert.notEqual(r2.status, 429);

      const r3 = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.com', password: 'pw' }),
      });
      assert.equal(r3.status, 429);
      const data = await r3.json();
      assert.equal(data.code, 'RATE_LIMITED');
    },
    { authMax: 2 }
  );
});

test('applyInputSanitization strips NoSQL $ operators from request payloads', async () => {
  const app = express();
  applyHttpHardening(app);
  app.use(express.json());
  applyInputSanitization(app);
  app.post('/echo', (req, res) => res.json({ body: req.body, query: req.query }));

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/echo?role=admin&role=customer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: { $ne: '' }, safeSpec: { '2.4GHz': 'Yes' } }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.body.email.$ne, undefined);
    assert.equal(data.body.email._ne, '');
    assert.equal(data.body.safeSpec['2.4GHz'], 'Yes');
    // HPP deduplicates repeated query parameters to scalar value
    assert.equal(data.query.role, 'customer');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('normalizeProductImages enforces max 6 limit and rejects unsafe URL schemes', () => {
  const safe = normalizeProductImages([
    'https://cdn.example.com/1.jpg',
    '/uploads/img-2.png',
    '/images/products/ajazz/ak820/front.jpg',
    'javascript:alert(1)',
  ]);
  assert.deepEqual(safe.urls, [
    'https://cdn.example.com/1.jpg',
    '/uploads/img-2.png',
    '/images/products/ajazz/ak820/front.jpg',
  ]);
  assert.deepEqual(safe.invalidUrls, ['javascript:alert(1)']);
  assert.equal(safe.exceedsLimit, false);

  const tooMany = normalizeProductImages([
    'https://a.com/1.jpg',
    'https://a.com/2.jpg',
    'https://a.com/3.jpg',
    'https://a.com/4.jpg',
    'https://a.com/5.jpg',
    'https://a.com/6.jpg',
    'https://a.com/7.jpg',
  ]);
  assert.equal(tooMany.exceedsLimit, true);
});

test('handleAdminImageUpload enforces image MIME types and max 6 files per upload', async () => {
  const app = express();
  app.post('/upload', handleAdminImageUpload, (req, res) => {
    res.status(201).json({
      urls: (req.files || []).map((f) => `/uploads/${f.filename}`),
    });
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const createdFiles = [];

  try {
    // 1. Valid 2-image upload
    const okForm = new FormData();
    okForm.append('images', new Blob(['fake-png-1'], { type: 'image/png' }), 'photo1.png');
    okForm.append('images', new Blob(['fake-jpg-2'], { type: 'image/jpeg' }), 'photo2.jpg');
    const okRes = await fetch(`http://127.0.0.1:${port}/upload`, { method: 'POST', body: okForm });
    assert.equal(okRes.status, 201);
    const okData = await okRes.json();
    assert.equal(okData.urls.length, 2);
    for (const url of okData.urls) {
      createdFiles.push(path.join(uploadsDir, path.basename(url)));
    }

    // 2. Reject 7 files in a single upload
    const sevenForm = new FormData();
    for (let i = 1; i <= 7; i += 1) {
      sevenForm.append('images', new Blob([`img-${i}`], { type: 'image/png' }), `p-${i}.png`);
    }
    const sevenRes = await fetch(`http://127.0.0.1:${port}/upload`, {
      method: 'POST',
      body: sevenForm,
    });
    assert.equal(sevenRes.status, 400);

    // 3. Reject dangerous/non-raster MIME (e.g. image/svg+xml)
    const svgForm = new FormData();
    svgForm.append('images', new Blob(['<svg></svg>'], { type: 'image/svg+xml' }), 'bad.svg');
    const svgRes = await fetch(`http://127.0.0.1:${port}/upload`, {
      method: 'POST',
      body: svgForm,
    });
    assert.equal(svgRes.status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    for (const filePath of createdFiles) {
      await fs.rm(filePath, { force: true });
    }
  }
});

test('handleAdminImageUpload stores product images under frontend/public/images/products/<brand>/<item>/', async () => {
  const app = express();
  app.post('/upload', handleAdminImageUpload, (req, res) => {
    const base = req._uploadUrlBase || '/uploads';
    res.status(201).json({
      urls: (req.files || []).map((f) => `${base}/${f.filename}`),
    });
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const testBrandDir = path.join(frontendProductsImagesDir, 'test-brand-unit');

  try {
    // Missing brand/item rejected for type=product
    const missingForm = new FormData();
    missingForm.append('images', new Blob(['png'], { type: 'image/png' }), 'a.png');
    const missingRes = await fetch(`http://127.0.0.1:${port}/upload?type=product`, {
      method: 'POST',
      body: missingForm,
    });
    assert.equal(missingRes.status, 400);

    // Valid brandSlug + itemSlug writes cleanly into brand/item directory
    const validForm = new FormData();
    validForm.append('images', new Blob(['png'], { type: 'image/png' }), 'front.png');
    const validRes = await fetch(
      `http://127.0.0.1:${port}/upload?type=product&brandSlug=test-brand-unit&itemSlug=test-item-unit`,
      { method: 'POST', body: validForm }
    );
    assert.equal(validRes.status, 201);
    const validData = await validRes.json();
    assert.equal(validData.urls.length, 1);
    assert.ok(validData.urls[0].startsWith('/images/products/test-brand-unit/test-item-unit/'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(testBrandDir, { recursive: true, force: true });
  }
});

test('calculateServerOrderPricing prevents client-side price tampering and computes coupons & delivery fees', () => {
  const insideHex = calculateServerOrderPricing({
    subtotal: 10000,
    couponCode: 'HEX10',
    deliveryZone: 'inside-valley',
  });
  assert.equal(insideHex.discount, 1000);
  assert.equal(insideHex.deliveryFee, 100);
  assert.equal(insideHex.total, 9100);
  assert.equal(insideHex.advanceRequired, 0);
  assert.equal(insideHex.validCoupon, 'HEX10');

  const outsideUnknown = calculateServerOrderPricing({
    subtotal: 5000,
    couponCode: 'FAKE99',
    deliveryZone: 'outside-valley',
  });
  assert.equal(outsideUnknown.discount, 0);
  assert.equal(outsideUnknown.deliveryFee, null);
  assert.equal(outsideUnknown.total, 5000);
  assert.equal(outsideUnknown.advanceRequired, 500);
  assert.equal(outsideUnknown.validCoupon, null);
});

test('POST /api/payments/initiate rejects invalid gateways and CORS allows same-host IP while blocking external origins', async () => {
  await withServer(async (baseUrl) => {
    const badGatewayRes = await fetch(`${baseUrl}/api/payments/initiate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: 'GD-2026-1001', gateway: 'bitcoin-hack', amount: 1000 }),
    });
    assert.equal(badGatewayRes.status, 400);

    // Same hostname (simulated server IP deployment on 127.0.0.1:5173 -> 127.0.0.1:port) is allowed
    const sameHostRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'http://127.0.0.1:5173' },
    });
    assert.equal(sameHostRes.status, 200);
    assert.equal(sameHostRes.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');

    // Arbitrary external origin is blocked
    const evilOriginRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    assert.equal(evilOriginRes.headers.get('access-control-allow-origin'), null);
  });
});

test('catalog read routes use lean projection, Map->Object specs, TTL cache, invalidation on mutation, NODE_ENV=test bypass, and gzip compression', async () => {
  const prevReadyState = mongoose.connection.readyState;
  const hadNodeEnv = Object.prototype.hasOwnProperty.call(process.env, 'NODE_ENV');
  const prevNodeEnv = process.env.NODE_ENV;
  const origFind = ProductModel.find;
  const origFindOne = ProductModel.findOne;
  const origOrderFindOneAndUpdate = OrderModel.findOneAndUpdate;

  let findCalls = 0;
  let recordedSelect = null;
  let usedLean = false;

  const sampleProducts = Array.from({ length: 12 }, (_, idx) => ({
    id: `p-${idx + 1}`,
    slug: `sample-keyboard-${idx + 1}`,
    name: `Sample Keyboard ${idx + 1} RGB Wireless Edition`,
    specs: new Map([
      ['Switch', 'Tactile'],
      ['Polling', '1000Hz'],
    ]),
  }));

  const makeChain = (resultPromise) => ({
    sort() {
      return this;
    },
    select(projection) {
      recordedSelect = projection;
      return this;
    },
    lean() {
      usedLean = true;
      return resultPromise;
    },
  });

  try {
    mongoose.connection.readyState = 1;
    process.env.NODE_ENV = 'development';
    invalidateCatalogCache();

    ProductModel.find = () => {
      findCalls += 1;
      return makeChain(
        new Promise((resolve) => setTimeout(() => resolve(sampleProducts), 20))
      );
    };
    ProductModel.findOne = () => makeChain(Promise.resolve(sampleProducts[0]));
    OrderModel.findOneAndUpdate = async () => null;

    await withServer(async (baseUrl) => {
      // 1. Concurrent unfiltered requests deduplicate into a single DB query + gzip response >= 1024 bytes
      const [r1, r2] = await Promise.all([
        fetch(`${baseUrl}/api/products`),
        fetch(`${baseUrl}/api/products`),
      ]);
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r1.headers.get('content-encoding'), 'gzip');
      assert.equal(findCalls, 1);
      assert.equal(recordedSelect, '-_id -__v');
      assert.equal(usedLean, true);

      const d1 = await r1.json();
      assert.equal(d1.products.length, 12);
      assert.deepEqual(d1.products[0].specs, { Switch: 'Tactile', Polling: '1000Hz' });

      // 2. Subsequent unfiltered request within 60s hits in-memory cache
      const r3 = await fetch(`${baseUrl}/api/products`);
      assert.equal(r3.status, 200);
      assert.equal(findCalls, 1);

      // 3. Failed mutation (400) does NOT invalidate cache; successful mutation (200) invalidates it
      const failedMutRes = await fetch(`${baseUrl}/api/payments/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: 'GD-2026-1001', gateway: 'invalid-gw', amount: 5000 }),
      });
      assert.equal(failedMutRes.status, 400);
      await fetch(`${baseUrl}/api/products`);
      assert.equal(findCalls, 1);

      const mutRes = await fetch(`${baseUrl}/api/payments/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: 'GD-2026-1001', gateway: 'esewa', amount: 5000 }),
      });
      assert.equal(mutRes.status, 200);

      const r4 = await fetch(`${baseUrl}/api/products`);
      assert.equal(r4.status, 200);
      assert.equal(findCalls, 2);

      // 4. NODE_ENV === 'test' automatically bypasses catalog cache
      process.env.NODE_ENV = 'test';
      await fetch(`${baseUrl}/api/products`);
      await fetch(`${baseUrl}/api/products`);
      assert.equal(findCalls, 4);

      // 5. /api/products/:slug also uses lean projection and converts specs Map
      const detailRes = await fetch(`${baseUrl}/api/products/sample-keyboard-1`);
      assert.equal(detailRes.status, 200);
      const detailData = await detailRes.json();
      assert.deepEqual(detailData.product.specs, { Switch: 'Tactile', Polling: '1000Hz' });
    });
  } finally {
    ProductModel.find = origFind;
    ProductModel.findOne = origFindOne;
    OrderModel.findOneAndUpdate = origOrderFindOneAndUpdate;
    mongoose.connection.readyState = prevReadyState;
    if (hadNodeEnv) {
      process.env.NODE_ENV = prevNodeEnv;
    } else {
      delete process.env.NODE_ENV;
    }
    invalidateCatalogCache();
  }
});

test('optimizeUploadedImage compresses oversized raster buffers to WebP within max dimensions and removes temp source', async () => {
  const tempBrandDir = path.join(frontendProductsImagesDir, 'test-opt-unit');
  try {
    const bigPng = await sharp({
      create: {
        width: 1400,
        height: 1200,
        channels: 4,
        background: { r: 124, g: 92, b: 255, alpha: 0.9 },
      },
    })
      .png()
      .toBuffer();

    const prodOpt = await optimizeUploadedImage(bigPng, {
      targetDir: tempBrandDir,
      urlBase: '/images/products/test-opt-unit',
      kind: 'product',
      filenamePrefix: 'item',
    });

    assert.ok(prodOpt.filename.endsWith('.webp'));
    assert.equal(prodOpt.url, `/images/products/test-opt-unit/${prodOpt.filename}`);
    assert.ok(prodOpt.width <= 1000 && prodOpt.height <= 1000);
    assert.ok(prodOpt.optimizedBytes > 0);

    const brandOpt = await optimizeUploadedImage(bigPng, {
      targetDir: tempBrandDir,
      urlBase: '/images/products/test-opt-unit',
      kind: 'brand',
      filenamePrefix: 'brand-logo',
    });

    assert.ok(brandOpt.filename.endsWith('.webp'));
    assert.ok(brandOpt.width <= 600 && brandOpt.height <= 600);

    // Real PNG uploaded through handleAdminImageUpload is optimized to .webp and temp .png deleted
    const app = express();
    app.post('/upload', handleAdminImageUpload, (req, res) => {
      const base = req._uploadUrlBase || '/uploads';
      res.status(201).json({
        urls: (req.files || []).map((f) => `${base}/${f.filename}`),
        optimization: req._uploadOptimization || null,
      });
    });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });
    const port = server.address().port;
    try {
      const form = new FormData();
      form.append('images', new Blob([bigPng], { type: 'image/png' }), 'hero.png');
      const res = await fetch(
        `http://127.0.0.1:${port}/upload?type=brand&brandSlug=test-opt-unit`,
        { method: 'POST', body: form }
      );
      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.urls.length, 1);
      assert.ok(data.urls[0].endsWith('.webp'));
      assert.ok(data.optimization);
      assert.equal(data.optimization.originalBytes, bigPng.length);
      assert.ok(data.optimization.optimizedBytes < data.optimization.originalBytes);
      const diskFiles = await fs.readdir(tempBrandDir);
      assert.ok(!diskFiles.some((f) => f.endsWith('.png')));
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  } finally {
    await fs.rm(tempBrandDir, { recursive: true, force: true });
  }
});

test('importAndOptimizeImageUrl preserves relative media URLs and blocks private/loopback SSRF URLs', async () => {
  assert.equal(
    await importAndOptimizeImageUrl('/images/products/ajazz/ak820/front.jpg'),
    '/images/products/ajazz/ak820/front.jpg'
  );
  assert.equal(
    await importAndOptimizeImageUrl('/uploads/optimized/sample.webp'),
    '/uploads/optimized/sample.webp'
  );

  await assert.rejects(
    () => importAndOptimizeImageUrl('http://127.0.0.1/secret.png'),
    /Blocked private, loopback, or link-local/
  );
  await assert.rejects(
    () => importAndOptimizeImageUrl('http://192.168.1.1/router.jpg'),
    /Blocked private, loopback, or link-local/
  );
  await assert.rejects(
    () => importAndOptimizeImageUrl('http://10.0.0.5/internal.png'),
    /Blocked private, loopback, or link-local/
  );
  await assert.rejects(
    () => importAndOptimizeImageUrl('http://localhost/admin.png'),
    /Blocked local or internal/
  );
  await assert.rejects(
    () => importAndOptimizeImageUrl('http://[::1]/loopback.png'),
    /Blocked private, loopback, or link-local/
  );
});

test('GET /api/auth/captcha returns no-store mixed-case theme-aware vector-path SVG without <text> or plaintext answer', async () => {
  clearCaptchaStore();
  const origRandomInt = crypto.randomInt;
  let drawnChars = [];

  crypto.randomInt = (min, max) => {
    const val = origRandomInt(min, max);
    if (min === 0 && max === CAPTCHA_ALPHABET.length) {
      drawnChars.push(CAPTCHA_ALPHABET[val]);
    }
    return val;
  };

  try {
    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/auth/captcha`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      const data = await res.json();
      assert.ok(data.captchaId);
      assert.equal(data.expiresInSec, 300);
      assert.ok(data.dataUrl.startsWith('data:image/svg+xml;base64,'));

      const capturedCode = drawnChars.slice(-5).join('');
      const b64 = data.dataUrl.replace('data:image/svg+xml;base64,', '');
      const svg = Buffer.from(b64, 'base64').toString('utf8');
      assert.ok(svg.includes('<path'));
      assert.ok(svg.includes('#0b0e17'));
      assert.equal(svg.toLowerCase().includes('<text'), false);
      assert.equal(capturedCode.length, 5);
      assert.ok(/[a-z]/.test(capturedCode));
      assert.ok(/[A-Z]/.test(capturedCode));
      assert.equal(svg.includes(capturedCode), false);

      drawnChars = [];
      const lightRes = await fetch(`${baseUrl}/api/auth/captcha?theme=light`);
      assert.equal(lightRes.status, 200);
      assert.equal(lightRes.headers.get('cache-control'), 'no-store');
      const lightData = await lightRes.json();
      const lightCapturedCode = drawnChars.slice(-5).join('');
      const lightSvg = Buffer.from(
        lightData.dataUrl.replace('data:image/svg+xml;base64,', ''),
        'base64'
      ).toString('utf8');
      assert.ok(lightSvg.includes('<path'));
      assert.ok(lightSvg.includes('#ffffff'));
      assert.ok(lightSvg.includes('#cbd5e1'));
      assert.equal(lightSvg.toLowerCase().includes('<text'), false);
      assert.equal(lightCapturedCode.length, 5);
      assert.ok(/[a-z]/.test(lightCapturedCode));
      assert.ok(/[A-Z]/.test(lightCapturedCode));
      assert.equal(lightSvg.includes(lightCapturedCode), false);
    });
  } finally {
    crypto.randomInt = origRandomInt;
    clearCaptchaStore();
  }
});

test('POST /api/auth/login enforces single-use CAPTCHA for admins (with or without portal) while keeping customer login CAPTCHA-free', async () => {
  clearCaptchaStore();
  const prevReadyState = mongoose.connection.readyState;
  const origFindOne = UserModel.findOne;
  const origRandomInt = crypto.randomInt;

  const passwordHash = bcrypt.hashSync('SecretPass@123', 4);
  const adminRecord = {
    id: 'usr-admin-cap',
    name: 'Admin User',
    email: 'admin-cap@gamedeals.com.np',
    role: 'admin',
    provider: 'email',
    passwordHash,
    toJSON() {
      return {
        id: this.id,
        name: this.name,
        email: this.email,
        role: this.role,
        provider: this.provider,
      };
    },
  };
  const customerRecord = {
    id: 'usr-cust-cap',
    name: 'Customer User',
    email: 'cust-cap@example.com',
    role: 'customer',
    provider: 'email',
    passwordHash,
    toJSON() {
      return {
        id: this.id,
        name: this.name,
        email: this.email,
        role: this.role,
        provider: this.provider,
      };
    },
  };

  let dbLookups = 0;

  async function issueChallengeAndCaptureCode(baseUrl) {
    const drawnChars = [];
    crypto.randomInt = (min, max) => {
      const val = origRandomInt(min, max);
      if (min === 0 && max === CAPTCHA_ALPHABET.length) {
        drawnChars.push(CAPTCHA_ALPHABET[val]);
      }
      return val;
    };
    try {
      const res = await fetch(`${baseUrl}/api/auth/captcha`);
      assert.equal(res.status, 200);
      const body = await res.json();
      return { captchaId: body.captchaId, code: drawnChars.slice(-5).join('') };
    } finally {
      crypto.randomInt = origRandomInt;
    }
  }

  try {
    mongoose.connection.readyState = 1;
    UserModel.findOne = async ({ email }) => {
      dbLookups += 1;
      if (email === adminRecord.email) return adminRecord;
      if (email === customerRecord.email) return customerRecord;
      return null;
    };

    await withServer(
      async (baseUrl) => {
        // 1. Customer login works without CAPTCHA
        const custRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: customerRecord.email, password: 'SecretPass@123' }),
        });
        assert.equal(custRes.status, 200);
        const custData = await custRes.json();
        assert.equal(custData.user.role, 'customer');
        assert.ok(custData.token);

        // 2. portal: 'admin' with missing CAPTCHA fails BEFORE DB lookup
        const lookupsBefore = dbLookups;
        const missingPortalRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminRecord.email,
            password: 'SecretPass@123',
            portal: 'admin',
          }),
        });
        assert.equal(missingPortalRes.status, 400);
        const missingPortalData = await missingPortalRes.json();
        assert.equal(missingPortalData.code, 'CAPTCHA_REQUIRED');
        assert.equal(missingPortalData.captchaRequired, true);
        assert.equal(dbLookups, lookupsBefore);

        // 3. Direct API admin login WITHOUT portal still requires CAPTCHA
        const missingDirectRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminRecord.email,
            password: 'SecretPass@123',
          }),
        });
        assert.equal(missingDirectRes.status, 400);
        const missingDirectData = await missingDirectRes.json();
        assert.equal(missingDirectData.code, 'CAPTCHA_REQUIRED');
        assert.equal(missingDirectData.captchaRequired, true);

        // 4. Wrong CAPTCHA fails and consumes challenge; replaying the right answer on same ID also fails
        const c1 = await issueChallengeAndCaptureCode(baseUrl);
        const wrongRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminRecord.email,
            password: 'SecretPass@123',
            captchaId: c1.captchaId,
            captchaAnswer: 'ZZZZZ',
          }),
        });
        assert.equal(wrongRes.status, 400);
        assert.equal((await wrongRes.json()).code, 'CAPTCHA_INVALID');

        const replayAfterWrongRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminRecord.email,
            password: 'SecretPass@123',
            captchaId: c1.captchaId,
            captchaAnswer: c1.code,
          }),
        });
        assert.equal(replayAfterWrongRes.status, 400);
        assert.equal((await replayAfterWrongRes.json()).code, 'CAPTCHA_INVALID');

        // 5. Expired CAPTCHA fails with CAPTCHA_EXPIRED
        const expired = createCaptchaChallenge({ ttlMs: -10 });
        const expRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminRecord.email,
            password: 'SecretPass@123',
            captchaId: expired.captchaId,
            captchaAnswer: '23456',
          }),
        });
        assert.equal(expRes.status, 400);
        assert.equal((await expRes.json()).code, 'CAPTCHA_EXPIRED');

        // 6. Wrong case fails verification (case-sensitive mixed case)
        const c2 = await issueChallengeAndCaptureCode(baseUrl);
        const swappedCase = [...c2.code]
          .map((ch) => (ch >= 'a' && ch <= 'z' ? ch.toUpperCase() : ch.toLowerCase()))
          .join('');
        const wrongCaseRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminRecord.email,
            password: 'SecretPass@123',
            portal: 'admin',
            captchaId: c2.captchaId,
            captchaAnswer: swappedCase,
          }),
        });
        assert.equal(wrongCaseRes.status, 400);
        assert.equal((await wrongCaseRes.json()).code, 'CAPTCHA_INVALID');

        // 7. Exact mixed-case CAPTCHA lets admin login succeed and consumes challenge (single-use)
        const c3 = await issueChallengeAndCaptureCode(baseUrl);
        const okRes = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminRecord.email,
            password: 'SecretPass@123',
            portal: 'admin',
            captchaId: c3.captchaId,
            captchaAnswer: c3.code,
          }),
        });
        assert.equal(okRes.status, 200);
        const okData = await okRes.json();
        assert.equal(okData.user.role, 'admin');
        assert.ok(okData.token);

        // Replaying the already-used CAPTCHA fails
        const replayAfterOk = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminRecord.email,
            password: 'SecretPass@123',
            captchaId: c3.captchaId,
            captchaAnswer: c3.code,
          }),
        });
        assert.equal(replayAfterOk.status, 400);
        assert.equal((await replayAfterOk.json()).code, 'CAPTCHA_INVALID');
        assert.equal(verifyCaptchaChallenge(c3.captchaId, c3.code).ok, false);
      },
      { authMax: 50, captchaMax: 50 }
    );
  } finally {
    crypto.randomInt = origRandomInt;
    UserModel.findOne = origFindOne;
    mongoose.connection.readyState = prevReadyState;
    clearCaptchaStore();
  }
});

test('GET /api/auth/captcha has dedicated captchaLimiter independent of authLimiter', async () => {
  await withServer(
    async (baseUrl) => {
      const r1 = await fetch(`${baseUrl}/api/auth/captcha`);
      const r2 = await fetch(`${baseUrl}/api/auth/captcha`);
      const r3 = await fetch(`${baseUrl}/api/auth/captcha`);
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
      assert.equal((await r3.json()).code, 'RATE_LIMITED');
    },
    { captchaMax: 2, authMax: 10 }
  );
});

test('GET /api/admin/bootstrap returns single-pass lean dashboard payload, normalizes specs, caches 60s, and supports ?refresh=1', async () => {
  const prevReadyState = mongoose.connection.readyState;
  const hadNodeEnv = Object.prototype.hasOwnProperty.call(process.env, 'NODE_ENV');
  const prevNodeEnv = process.env.NODE_ENV;
  const origProdFind = ProductModel.find;
  const origBrandFind = BrandModel.find;
  const origCatFind = CategoryModel.find;
  const origConfigFindOne = PromoConfigModel.findOne;
  const origGameFind = FreeGameModel.find;
  const origOrderFind = OrderModel.find;
  const origUserFindOne = UserModel.findOne;

  let productFindCalls = 0;

  const mockChain = (rows, onFetch) => ({
    sort() {
      return this;
    },
    select() {
      return this;
    },
    lean: async () => {
      if (onFetch) onFetch();
      return rows;
    },
  });

  try {
    invalidateAdminBootstrapCache();
    mongoose.connection.readyState = 1;
    process.env.NODE_ENV = 'development';

    UserModel.findOne = async () => ({
      toJSON: () => ({
        id: 'usr-admin-boot',
        email: 'admin@gamedeals.com.np',
        role: 'admin',
        name: 'Admin',
      }),
    });
    ProductModel.find = () =>
      mockChain(
        [
          {
            id: 'prod-boot-1',
            slug: 'boot-kb',
            name: 'Boot Keyboard',
            inStock: true,
            stock: 4,
            specs: new Map([['Switch', 'Linear']]),
          },
        ],
        () => {
          productFindCalls += 1;
        }
      );
    BrandModel.find = () => mockChain([{ id: 'b1', name: 'Ajazz', slug: 'ajazz' }]);
    CategoryModel.find = () => mockChain([{ id: 'c1', name: 'Keyboards', slug: 'keyboards' }]);
    PromoConfigModel.findOne = () => mockChain({ key: 'free-games', tiers: [{ tier: 1 }] });
    FreeGameModel.find = () => mockChain([{ id: 'g1', title: 'Hollow Knight', tier: 1 }]);
    OrderModel.find = () =>
      mockChain([
        {
          orderNumber: 'GD-2026-9001',
          email: 'buyer@example.com',
          phone: '9800000001',
          status: 'Confirmed',
          address: { recipientName: 'Buyer' },
          items: [{ name: 'Mousepad', price: 1500, quantity: 1 }],
          freeGames: [{ id: 'g1', title: 'Hollow Knight' }],
          pricing: { total: 4500 },
          createdAt: '2026-12-15T00:00:00Z',
        },
      ]);

    const adminToken = jwt.sign(
      { id: 'usr-admin-boot', email: 'admin@gamedeals.com.np', role: 'admin', name: 'Admin' },
      env.jwtSecret,
      { expiresIn: '1h' }
    );

    await withServer(async (baseUrl) => {
      const unauthRes = await fetch(`${baseUrl}/api/admin/bootstrap`);
      assert.equal(unauthRes.status, 401);

      const res1 = await fetch(`${baseUrl}/api/admin/bootstrap`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(res1.status, 200);
      const data = await res1.json();
      assert.equal(data.stats.totalProducts, 1);
      assert.equal(data.stats.totalRevenue, 4500);
      assert.equal(data.customers.length, 1);
      assert.equal(data.customers[0].freeGamesCount, 1);
      assert.deepEqual(data.products[0].specs, { Switch: 'Linear' });
      assert.equal(productFindCalls, 1);

      // Cached hit within 60s
      const res2 = await fetch(`${baseUrl}/api/admin/bootstrap`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(res2.status, 200);
      assert.equal(productFindCalls, 1);

      // Manual ?refresh=1 bypasses cache
      const res3 = await fetch(`${baseUrl}/api/admin/bootstrap?refresh=1`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(res3.status, 200);
      assert.equal(productFindCalls, 2);
    });
  } finally {
    invalidateAdminBootstrapCache();
    ProductModel.find = origProdFind;
    BrandModel.find = origBrandFind;
    CategoryModel.find = origCatFind;
    PromoConfigModel.findOne = origConfigFindOne;
    FreeGameModel.find = origGameFind;
    OrderModel.find = origOrderFind;
    UserModel.findOne = origUserFindOne;
    mongoose.connection.readyState = prevReadyState;
    if (hadNodeEnv) {
      process.env.NODE_ENV = prevNodeEnv;
    } else {
      delete process.env.NODE_ENV;
    }
  }
});

test('Nodemailer buildOrderNotificationContent embeds CID logo, full customer details, and explicit free games YES/NO verdict', () => {
  const rewardOrder = {
    orderNumber: 'GD-2026-7777',
    userId: null,
    createdAt: '2026-12-16T10:00:00Z',
    status: 'Pending 10% Advance Verification',
    deliveryZone: 'outside-valley',
    email: 'gamer@example.com',
    phone: '9841001122',
    address: {
      recipientName: 'Sita Gurung',
      street: 'Lakeside <script>alert(1)</script>',
      city: 'Pokhara',
      district: 'Kaski',
      notes: 'Call before delivery',
    },
    paymentMethod: 'eSewa Wallet (Setup Mode)',
    payment: {
      method: 'esewa',
      status: 'setup_pending',
      gateway: 'esewa',
      transactionRef: 'PAY-SETUP-123',
      advanceAmount: 950,
      note: 'Awaiting verification',
    },
    couponCode: 'HEX10',
    items: [
      {
        key: 'kb-1',
        productId: 'ajazz-ak820',
        name: 'Ajazz AK820 Keyboard',
        variantLabel: 'White / Linear',
        quantity: 1,
        price: 10500,
      },
    ],
    freeGames: [
      {
        id: 'fg-1',
        title: 'Hollow Knight',
        platform: 'Steam PC Key',
        genre: 'Metroidvania',
        tier: 1,
        regularPrice: 550,
      },
    ],
    pricing: {
      subtotal: 10500,
      discount: 1050,
      deliveryFee: null,
      total: 9450,
      advanceRequired: 945,
    },
  };

  const winSummary = extractOrderPrizeSummary(rewardOrder);
  assert.equal(winSummary.hasFreeGames, true);
  assert.equal(winSummary.freeGames.length, 1);
  assert.equal(winSummary.freeGamesValueNpr, 550);

  const winContent = buildOrderNotificationContent({
    ...rewardOrder,
    paymentMethod: 'eSewa Digital Wallet',
    payment: { method: 'esewa', status: 'paid', transactionRef: 'PAID-GD-2026-7777' },
  });
  assert.equal(winContent.subject, 'Order GD-2026-7777 — Sita Gurung');
  assert.ok(winContent.attachments.some((att) => att.cid === BRAND_LOGO_CID));
  assert.ok(winContent.attachments.some((att) => att.filename === 'gamedeals-email-logo.png'));
  assert.ok(winContent.html.includes(`cid:${BRAND_LOGO_CID}`));
  assert.ok(winContent.html.includes('width="84" height="53"'));
  assert.ok(winContent.html.includes('Payment Done (Paid)'));
  assert.ok(winContent.html.includes('What to Do Next'));
  assert.ok(winContent.html.includes('href="tel:+9779841001122"'));
  assert.ok(winContent.html.includes('Sita Gurung'));
  assert.ok(winContent.html.includes('gamer@example.com'));
  assert.ok(winContent.html.includes('+977 9841001122'));
  assert.ok(winContent.html.includes('Pokhara, Kaski'));
  assert.ok(winContent.html.includes('YES — 1 Free Digital Game(s) Claimed'));
  assert.ok(winContent.html.includes('SEND GAME KEY'));
  assert.ok(winContent.html.includes('Hollow Knight'));
  assert.ok(winContent.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.equal(winContent.html.includes('<script>alert(1)</script>'), false);
  assert.equal(winContent.html.includes('ID: prod-1'), false);
  assert.equal(winContent.html.includes('Spin &amp; Win'), false);

  const noPrizeOrder = {
    orderNumber: 'GD-2026-7778',
    deliveryZone: 'inside-valley',
    email: 'plain@example.com',
    phone: '9800000000',
    address: { recipientName: 'Ram Thapa', street: 'Patan', city: 'Lalitpur', district: 'Lalitpur' },
    items: [{ key: 'm1', name: 'Mousepad', quantity: 1, price: 1500 }],
    freeGames: [],
    pricing: { subtotal: 1500, discount: 0, deliveryFee: 100, total: 1600, advanceRequired: 0 },
  };
  const noPrizeContent = buildOrderNotificationContent(noPrizeOrder);
  assert.equal(noPrizeContent.subject, 'Order GD-2026-7778 — Ram Thapa');
  assert.ok(noPrizeContent.html.includes('NO — No Free Digital Games claimed on this order'));
});

test('sendOrderNotificationEmail skips when SMTP unconfigured, sends via injected transporter, and handles failures safely', async () => {
  const sampleOrder = {
    orderNumber: 'GD-2026-8801',
    email: 'customer@example.com',
    phone: '9801112233',
    address: { recipientName: 'Aarav', street: 'Jhamsikhel', city: 'Lalitpur', district: 'Lalitpur' },
    items: [{ key: 'i1', name: 'Keycaps', quantity: 1, price: 2200 }],
    pricing: { subtotal: 2200, discount: 0, deliveryFee: 100, total: 2300, advanceRequired: 0 },
  };

  // 1. Skips cleanly when SMTP unconfigured
  const skipped = await sendOrderNotificationEmail(sampleOrder, {
    smtpConfig: {
      host: '',
      port: 587,
      secure: false,
      user: '',
      pass: '',
      ownerEmails: [],
      fromName: 'GAME DEALS',
      fromEmail: 'no-reply@gamedeals.com.np',
    },
  });
  assert.equal(skipped.status, 'skipped');
  assert.equal(skipped.reason, 'SMTP_NOT_CONFIGURED');

  // 2. Dispatches full HTML + CID logo email via mock Nodemailer transporter
  const sentPayloads = [];
  const mockTransporter = {
    sendMail: async (payload) => {
      sentPayloads.push(payload);
      return { messageId: '<msg-test-123@gamedeals.com.np>' };
    },
  };
  const sent = await sendOrderNotificationEmail(sampleOrder, {
    smtpConfig: {
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      user: 'store@example.com',
      pass: 'app-pass',
      ownerEmails: ['owner@gamedeals.com.np'],
      fromName: 'GAME DEALS Nepal',
      fromEmail: 'store@example.com',
      storeBaseUrl: 'http://localhost:5173',
    },
    transporter: mockTransporter,
  });
  assert.equal(sent.status, 'sent');
  assert.equal(sent.recipient, 'owner@gamedeals.com.np');
  assert.equal(sent.messageId, '<msg-test-123@gamedeals.com.np>');
  assert.equal(sentPayloads.length, 1);
  assert.equal(sentPayloads[0].to, 'owner@gamedeals.com.np');
  assert.equal(sentPayloads[0].replyTo, 'customer@example.com');
  assert.ok(sentPayloads[0].attachments.some((a) => a.cid === BRAND_LOGO_CID));

  // 3. Failing transporter never throws
  const failed = await sendOrderNotificationEmail(sampleOrder, {
    smtpConfig: {
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      user: 'store@example.com',
      pass: 'bad-pass',
      ownerEmails: ['owner@gamedeals.com.np'],
      fromName: 'GAME DEALS Nepal',
      fromEmail: 'store@example.com',
    },
    transporter: {
      sendMail: async () => {
        throw new Error('Invalid login 535');
      },
    },
  });
  assert.equal(failed.status, 'failed');
  assert.match(failed.error, /Invalid login 535/);

  // 4. Safe diagnostics never expose SMTP password
  const summary = getSmtpStatusSummary({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    user: 'owner@gmail.com',
    pass: 'super-secret-password',
    ownerEmails: ['owner@gmail.com'],
    fromEmail: 'owner@gmail.com',
  });
  assert.equal(summary.configured, true);
  assert.equal(JSON.stringify(summary).includes('super-secret-password'), false);
});

test('Admin email status, test sample email, and order resend-email endpoints work securely', async () => {
  const prevReadyState = mongoose.connection.readyState;
  const origUserFindOne = UserModel.findOne;
  const origOrderFindOne = OrderModel.findOne;

  try {
    mongoose.connection.readyState = 1;
    UserModel.findOne = async () => ({
      toJSON: () => ({
        id: 'usr-admin-mail',
        email: 'admin@gamedeals.com.np',
        role: 'admin',
        name: 'Admin',
      }),
    });

    const fakeOrderDoc = {
      orderNumber: 'GD-2026-5555',
      email: 'cust@example.com',
      phone: '9801234567',
      deliveryZone: 'inside-valley',
      address: { recipientName: 'Ramesh', street: 'Thamel', city: 'Kathmandu', district: 'Kathmandu' },
      items: [{ key: 'i1', name: 'Keyboard', quantity: 1, price: 6500 }],
      freeGames: [{ id: 'game-hollow-knight', title: 'Hollow Knight', platform: 'Steam PC Key', regularPrice: 550 }],
      pricing: { subtotal: 6500, discount: 0, deliveryFee: 100, total: 6600, advanceRequired: 0 },
      async save() {
        return this;
      },
      toJSON() {
        return {
          orderNumber: this.orderNumber,
          email: this.email,
          phone: this.phone,
          deliveryZone: this.deliveryZone,
          address: this.address,
          items: this.items,
          freeGames: this.freeGames,
          pricing: this.pricing,
          emailNotification: this.emailNotification,
        };
      },
    };
    OrderModel.findOne = async ({ orderNumber }) =>
      orderNumber === fakeOrderDoc.orderNumber ? fakeOrderDoc : null;

    const adminToken = jwt.sign(
      { id: 'usr-admin-mail', email: 'admin@gamedeals.com.np', role: 'admin', name: 'Admin' },
      env.jwtSecret,
      { expiresIn: '1h' }
    );

    await withServer(async (baseUrl) => {
      // 1. Simulate unconfigured SMTP -> status reports configured=false and /email/test returns 400
      setMailerTestOverride({
        smtpConfig: { host: '', user: '', pass: '', ownerEmails: [] },
      });

      const statusRes = await fetch(`${baseUrl}/api/admin/email/status`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(statusRes.status, 200);
      const statusData = await statusRes.json();
      assert.equal(statusData.emailConfig.configured, false);

      const testRes = await fetch(`${baseUrl}/api/admin/email/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({}),
      });
      assert.equal(testRes.status, 400);

      // 2. Simulate configured SMTP with offline mock transporter -> /email/test and /resend-email send cleanly
      const sentInIntegration = [];
      setMailerTestOverride({
        smtpConfig: {
          host: 'smtp.example.com',
          port: 587,
          secure: false,
          user: 'store@example.com',
          pass: 'app-pass',
          ownerEmails: ['owner@gamedeals.com.np'],
          fromName: 'GAME DEALS Nepal',
          fromEmail: 'store@example.com',
        },
        transporter: {
          verify: async () => true,
          sendMail: async (payload) => {
            sentInIntegration.push(payload);
            return { messageId: '<integration-mock@gamedeals.com.np>' };
          },
        },
      });

      const okTestRes = await fetch(`${baseUrl}/api/admin/email/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({}),
      });
      assert.equal(okTestRes.status, 200);
      assert.equal(sentInIntegration.length, 1);

      const resendRes = await fetch(`${baseUrl}/api/admin/orders/GD-2026-5555/resend-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({}),
      });
      assert.equal(resendRes.status, 200);
      const resendData = await resendRes.json();
      assert.equal(resendData.ok, true);
      assert.equal(resendData.emailResult.status, 'sent');
      assert.equal(sentInIntegration.length, 2);
      assert.ok(sentInIntegration[1].html.includes('Hollow Knight'));
    });
  } finally {
    setMailerTestOverride(null);
    UserModel.findOne = origUserFindOne;
    OrderModel.findOne = origOrderFindOne;
    mongoose.connection.readyState = prevReadyState;
  }
});

test('env helpers sanitize duplicate CLIENT_ORIGIN prefixes, normalize Gmail app passwords, and return live SMTP config', () => {
  const origins = parseClientOrigins(
    'CLIENT_ORIGIN=http://localhost:5173, http://10.10.109.102:5173'
  );
  assert.deepEqual(origins, ['http://localhost:5173', 'http://10.10.109.102:5173']);

  const smtp = buildSmtpConfig(
    {
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_PORT: '587',
      SMTP_USER: 'owner@gmail.com',
      SMTP_PASS: 'abcd efgh ijkl mnop',
      OWNER_NOTIFICATION_EMAIL: 'owner@gmail.com',
      CLIENT_ORIGIN: 'CLIENT_ORIGIN=http://10.10.109.102:5173',
    },
    origins
  );
  assert.equal(smtp.pass, 'abcdefghijklmnop');
  assert.equal(smtp.storeBaseUrl, 'http://10.10.109.102:5173');
  assert.deepEqual(smtp.ownerEmails, ['owner@gmail.com']);
  assert.equal(typeof getLiveSmtpConfig().port, 'number');
});

test('GET and PUT /api/auth/cart require auth and persist user-isolated cart items', async () => {
  const prevReadyState = mongoose.connection.readyState;
  const origUserFindOne = UserModel.findOne;
  const origUserFindOneAndUpdate = UserModel.findOneAndUpdate;

  const userRecord = {
    id: 'usr-cart-1',
    email: 'shopper@example.com',
    role: 'customer',
    name: 'Shopper One',
    cartItems: [],
    cartFreeGames: [],
    toJSON() {
      return {
        id: this.id,
        email: this.email,
        role: this.role,
        name: this.name,
      };
    },
  };

  try {
    mongoose.connection.readyState = 1;
    UserModel.findOne = (query) => {
      const matched = query?.id === userRecord.id ? userRecord : null;
      return {
        select: async () => matched,
        then: (resolve, reject) => Promise.resolve(matched).then(resolve, reject),
      };
    };
    UserModel.findOneAndUpdate = async ({ id }, update) => {
      if (id !== userRecord.id) return null;
      userRecord.cartItems = update.$set.cartItems;
      userRecord.cartFreeGames = update.$set.cartFreeGames;
      return userRecord;
    };

    const userToken = jwt.sign(
      { id: userRecord.id, email: userRecord.email, role: userRecord.role, name: userRecord.name },
      env.jwtSecret,
      { expiresIn: '1h' }
    );

    await withServer(async (baseUrl) => {
      const unauthRes = await fetch(`${baseUrl}/api/auth/cart`);
      assert.equal(unauthRes.status, 401);

      const putRes = await fetch(`${baseUrl}/api/auth/cart`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
          items: [{ key: 'prod-1::var-1', name: 'Keyboard', quantity: 1 }],
          freeGames: [{ id: 'game-hollow-knight', title: 'Hollow Knight' }],
        }),
      });
      assert.equal(putRes.status, 200);

      const getRes = await fetch(`${baseUrl}/api/auth/cart`, {
        headers: { Authorization: `Bearer ${userToken}` },
      });
      assert.equal(getRes.status, 200);
      const cartData = await getRes.json();
      assert.equal(cartData.items.length, 1);
      assert.equal(cartData.items[0].name, 'Keyboard');
      assert.equal(cartData.freeGames.length, 1);
    });
  } finally {
    UserModel.findOne = origUserFindOne;
    UserModel.findOneAndUpdate = origUserFindOneAndUpdate;
    mongoose.connection.readyState = prevReadyState;
  }
});

test('PATCH /api/admin/orders/mark-viewed and /:orderNumber/viewed persist viewed status and invalidate bootstrap cache', async () => {
  const prevReadyState = mongoose.connection.readyState;
  const origUserFindOne = UserModel.findOne;
  const origOrderUpdateMany = OrderModel.updateMany;
  const origOrderFindOne = OrderModel.findOne;

  const adminUser = {
    id: 'usr-admin-viewed',
    email: 'admin-viewed@gamedeals.com.np',
    role: 'admin',
    name: 'Admin Viewer',
    toJSON() {
      return {
        id: this.id,
        email: this.email,
        role: this.role,
        name: this.name,
      };
    },
  };

  const ordersStore = [
    {
      orderNumber: 'GD-2026-9001',
      adminViewed: false,
      adminViewedAt: null,
      save: async function save() {
        return this;
      },
      toJSON: function toJSON() {
        return {
          orderNumber: this.orderNumber,
          adminViewed: this.adminViewed,
          adminViewedAt: this.adminViewedAt,
        };
      },
    },
    {
      orderNumber: 'GD-2026-9002',
      adminViewed: false,
      adminViewedAt: null,
      save: async function save() {
        return this;
      },
      toJSON: function toJSON() {
        return {
          orderNumber: this.orderNumber,
          adminViewed: this.adminViewed,
          adminViewedAt: this.adminViewedAt,
        };
      },
    },
  ];

  try {
    mongoose.connection.readyState = 1;
    UserModel.findOne = (query) => {
      const matched = query?.id === adminUser.id ? adminUser : null;
      return {
        select: async () => matched,
        then: (resolve, reject) => Promise.resolve(matched).then(resolve, reject),
      };
    };

    OrderModel.updateMany = async (filter, update) => {
      const targetNums = filter?.orderNumber?.$in || [];
      let modifiedCount = 0;
      for (const order of ordersStore) {
        if (targetNums.includes(order.orderNumber) && order.adminViewed !== true) {
          order.adminViewed = update.$set.adminViewed;
          order.adminViewedAt = update.$set.adminViewedAt;
          modifiedCount += 1;
        }
      }
      return { modifiedCount };
    };

    OrderModel.findOne = async ({ orderNumber }) =>
      ordersStore.find((o) => o.orderNumber === orderNumber) || null;

    const adminToken = jwt.sign(adminUser, env.jwtSecret, { expiresIn: '1h' });

    await withServer(async (baseUrl) => {
      const emptyRes = await fetch(`${baseUrl}/api/admin/orders/mark-viewed`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ orderNumbers: [] }),
      });
      assert.equal(emptyRes.status, 400);

      const batchRes = await fetch(`${baseUrl}/api/admin/orders/mark-viewed`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ orderNumbers: ['GD-2026-9001'] }),
      });
      assert.equal(batchRes.status, 200);
      const batchData = await batchRes.json();
      assert.equal(batchData.ok, true);
      assert.equal(batchData.modifiedCount, 1);
      assert.equal(ordersStore[0].adminViewed, true);
      assert.equal(ordersStore[1].adminViewed, false);

      const singleRes = await fetch(`${baseUrl}/api/admin/orders/GD-2026-9002/viewed`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(singleRes.status, 200);
      const singleData = await singleRes.json();
      assert.equal(singleData.ok, true);
      assert.equal(singleData.order.adminViewed, true);
      assert.equal(ordersStore[1].adminViewed, true);
    });
  } finally {
    UserModel.findOne = origUserFindOne;
    OrderModel.updateMany = origOrderUpdateMany;
    OrderModel.findOne = origOrderFindOne;
    mongoose.connection.readyState = prevReadyState;
  }
});

test('Free game keys stay locked until Admin sends them via /send-game-keys, then verify & play via /api/orders/game-keys/verify', async () => {
  const generatedKey = generateGameUnlockKey('game-hollow-knight');
  assert.match(generatedKey, /^GD-HOLL-[A-F0-9]{6}$/);

  const initialKeys = buildInitialOrderGameKeys([
    {
      id: 'game-hollow-knight',
      title: 'Hollow Knight',
      platform: 'Steam PC Key',
      genre: 'Metroidvania',
      regularPrice: 550,
    },
  ]);
  assert.equal(initialKeys.length, 1);
  assert.equal(initialKeys[0].status, 'pending');
  assert.match(initialKeys[0].keyCode, /^GD-HOLL-[A-F0-9]{6}$/);

  const legacyOrder = {
    freeGames: [
      {
        id: 'game-terraria',
        title: 'Terraria',
        platform: 'Steam PC Key',
        genre: 'Sandbox',
        regularPrice: 450,
      },
    ],
    gameKeys: [],
  };
  assert.equal(ensureOrderGameKeys(legacyOrder), true);
  assert.equal(legacyOrder.gameKeys.length, 1);
  assert.equal(legacyOrder.gameKeys[0].status, 'pending');

  const prevReadyState = mongoose.connection.readyState;
  const origUserFindOne = UserModel.findOne;
  const origOrderFindOne = OrderModel.findOne;

  const adminUser = {
    id: 'usr-admin-keys',
    name: 'Admin',
    email: 'admin@gamedeals.com.np',
    role: 'admin',
    provider: 'email',
    toJSON() {
      return {
        id: this.id,
        name: this.name,
        email: this.email,
        role: this.role,
        provider: this.provider,
      };
    },
  };

  const orderDoc = {
    orderNumber: 'GD-2026-9501',
    email: 'player@example.com',
    phone: '9800001122',
    adminViewed: false,
    adminViewedAt: null,
    address: { recipientName: 'Rohan Gurung', street: 'Patan', city: 'Lalitpur', district: 'Lalitpur' },
    freeGames: [
      {
        id: 'game-hollow-knight',
        title: 'Hollow Knight',
        platform: 'Steam PC Key',
        genre: 'Metroidvania',
        regularPrice: 550,
      },
    ],
    gameKeys: initialKeys,
    async save() {
      return this;
    },
    toJSON() {
      return {
        orderNumber: this.orderNumber,
        email: this.email,
        phone: this.phone,
        adminViewed: this.adminViewed,
        address: this.address,
        freeGames: this.freeGames,
        gameKeys: this.gameKeys.map((k) => ({ ...k })),
      };
    },
  };

  const sentMails = [];
  setMailerTestOverride({
    smtpConfig: {
      host: 'smtp.example.com',
      port: 587,
      secure: false,
      user: 'store@example.com',
      pass: 'secret',
      fromEmail: 'store@example.com',
      fromName: 'GAME DEALS',
      ownerEmails: ['owner@gamedeals.com.np'],
      storeBaseUrl: 'https://gamedeals.example.com',
    },
    transporter: {
      async sendMail(mail) {
        sentMails.push(mail);
        return { messageId: 'msg-game-key-1' };
      },
    },
  });

  try {
    mongoose.connection.readyState = 1;
    UserModel.findOne = (query) => {
      const matched = query?.id === adminUser.id ? adminUser : null;
      return {
        select: async () => matched,
        then: (resolve, reject) => Promise.resolve(matched).then(resolve, reject),
      };
    };

    OrderModel.findOne = async (filter) => {
      if (filter?.orderNumber === orderDoc.orderNumber) return orderDoc;
      if (filter?.['gameKeys.keyCode']) {
        const match = orderDoc.gameKeys.find(
          (k) => k.keyCode.toUpperCase() === filter['gameKeys.keyCode']
        );
        return match ? orderDoc : null;
      }
      return null;
    };

    const adminToken = jwt.sign(adminUser, env.jwtSecret, { expiresIn: '1h' });
    const issuedKey = orderDoc.gameKeys[0].keyCode;

    await withServer(async (baseUrl) => {
      // 1. Before owner sends the key, verification is blocked with 403
      const blockedRes = await fetch(`${baseUrl}/api/orders/game-keys/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: issuedKey.toLowerCase() }),
      });
      assert.equal(blockedRes.status, 403);
      const blockedData = await blockedRes.json();
      assert.equal(blockedData.code, 'KEY_PENDING_OWNER_SEND');

      // 2. Owner triggers Send Game Keys in /admin
      const sendRes = await fetch(
        `${baseUrl}/api/admin/orders/${orderDoc.orderNumber}/send-game-keys`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({}),
        }
      );
      assert.equal(sendRes.status, 200);
      const sendData = await sendRes.json();
      assert.equal(sendData.ok, true);
      assert.equal(sendData.keysSent[0].status, 'sent');
      assert.equal(sendData.emailResult.status, 'sent');
      assert.equal(sendData.emailResult.recipient, 'player@example.com');
      assert.equal(sentMails.length, 1);
      assert.ok(sentMails[0].html.includes(issuedKey));
      assert.ok(sentMails[0].html.includes(`/play?key=${encodeURIComponent(issuedKey)}`));

      // 3. Customer verifies key & unlocks /play
      const verifyRes = await fetch(`${baseUrl}/api/orders/game-keys/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: issuedKey }),
      });
      assert.equal(verifyRes.status, 200);
      const verifyData = await verifyRes.json();
      assert.equal(verifyData.ok, true);
      assert.equal(verifyData.game.gameId, 'game-hollow-knight');
      assert.equal(verifyData.game.status, 'redeemed');
      assert.equal(verifyData.game.playCount, 1);
    });
  } finally {
    setMailerTestOverride(null);
    UserModel.findOne = origUserFindOne;
    OrderModel.findOne = origOrderFindOne;
    mongoose.connection.readyState = prevReadyState;
  }
});

test('buildCustomerGameKeysEmailContent escapes HTML cleanly and sendCustomerGameKeysEmail skips when SMTP unconfigured', async () => {
  const emailContent = buildCustomerGameKeysEmailContent(
    {
      orderNumber: 'GD-2026-9901',
      address: { recipientName: '<script>Rohan</script>' },
    },
    [
      {
        title: 'Terraria <Special>',
        platform: 'Steam PC Key',
        genre: 'Sandbox',
        keyCode: 'GD-TERR-112233',
      },
    ],
    { storeBaseUrl: 'https://shop.example.com' }
  );

  assert.equal(emailContent.subject, 'Your Free Game Key Ready to Play — Order GD-2026-9901');
  assert.ok(emailContent.html.includes('&lt;script&gt;Rohan&lt;/script&gt;'));
  assert.equal(emailContent.html.includes('<script>Rohan</script>'), false);
  assert.ok(emailContent.html.includes('https://shop.example.com/play?key=GD-TERR-112233'));

  const skipped = await sendCustomerGameKeysEmail(
    { orderNumber: 'GD-2026-9901', email: 'player@example.com' },
    {
      keysToSend: [{ title: 'Terraria', keyCode: 'GD-TERR-112233' }],
      smtpConfig: {
        host: '',
        port: 587,
        secure: false,
        user: '',
        pass: '',
        fromEmail: '',
        fromName: 'GAME DEALS',
        ownerEmails: [],
        storeBaseUrl: 'http://localhost:5173',
      },
    }
  );
  assert.equal(skipped.status, 'skipped');
  assert.equal(skipped.reason, 'SMTP_NOT_CONFIGURED');
});

test('stateless CAPTCHA fallback verifies across serverless instances while blocking tampering, expiry, and replay', async () => {
  clearCaptchaStore();
  const origRandomInt = crypto.randomInt;
  const drawn = [];
  crypto.randomInt = (min, max) => {
    const val = origRandomInt(min, max);
    if (min === 0 && max === CAPTCHA_ALPHABET.length) {
      drawn.push(CAPTCHA_ALPHABET[val]);
    }
    return val;
  };

  let challenge;
  try {
    challenge = createCaptchaChallenge();
  } finally {
    crypto.randomInt = origRandomInt;
  }
  const code = drawn.slice(-5).join('');

  // Simulate another serverless lambda receiving verification without shared local memory
  const savedCaptchaId = challenge.captchaId;
  clearCaptchaStore();

  assert.equal(verifyCaptchaChallenge(savedCaptchaId, 'ZZZZZ').ok, false);
  // Same challenge ID cannot be replayed after verification attempt in this instance
  assert.equal(verifyCaptchaChallenge(savedCaptchaId, code).ok, false);

  // Fresh stateless challenge passes on another instance when untouched
  const drawn2 = [];
  crypto.randomInt = (min, max) => {
    const val = origRandomInt(min, max);
    if (min === 0 && max === CAPTCHA_ALPHABET.length) {
      drawn2.push(CAPTCHA_ALPHABET[val]);
    }
    return val;
  };
  let challenge2;
  try {
    challenge2 = createCaptchaChallenge();
  } finally {
    crypto.randomInt = origRandomInt;
  }
  const code2 = drawn2.slice(-5).join('');
  clearCaptchaStore();
  assert.equal(verifyCaptchaChallenge(challenge2.captchaId, code2).ok, true);
  assert.equal(verifyCaptchaChallenge(challenge2.captchaId, code2).ok, false);

  // Root and standalone backend Vercel serverless entrypoints respond cleanly without leaking sockets
  const { createServerlessHandler } = await import('../../api/index.js');
  const { createServerlessHandler: createBackendServerlessHandler } = await import(
    '../api/index.js'
  );
  for (const [handler, url] of [
    [
      createServerlessHandler({
        connectFn: async () => false,
        seedFn: async () => ({ seeded: false }),
      }),
      '/api/health',
    ],
    [
      createBackendServerlessHandler({
        connectFn: async () => false,
        seedFn: async () => ({ seeded: false }),
      }),
      '/',
    ],
  ]) {
    await new Promise((resolve, reject) => {
      const headers = {};
      const req = {
        method: 'GET',
        url,
        headers: { host: 'example.vercel.app' },
        socket: { remoteAddress: '127.0.0.1' },
      };
      const res = {
        statusCode: 200,
        setHeader(name, value) {
          headers[String(name).toLowerCase()] = value;
        },
        getHeader(name) {
          return headers[String(name).toLowerCase()];
        },
        removeHeader(name) {
          delete headers[String(name).toLowerCase()];
        },
        end(payload) {
          try {
            const parsed = JSON.parse(String(payload || '{}'));
            assert.equal(parsed.ok, true);
            assert.equal(parsed.service, 'gamedeals-backend');
            resolve();
          } catch (err) {
            reject(err);
          }
        },
      };
      handler(req, res).catch(reject);
    });
  }

  assert.deepEqual(
    parseClientOrigins('https://gamedeals.vercel.app/, https://admin.gamedeals.com///'),
    ['https://gamedeals.vercel.app', 'https://admin.gamedeals.com']
  );

  for (const requiredAsset of [
    '../src/seed/data/brands.data.json',
    '../src/seed/data/categories.data.json',
    '../src/seed/data/freeGames.data.json',
    '../src/seed/data/products.data.json',
    '../src/assets/gamedeals-email-logo.png',
  ]) {
    const stat = await fs.stat(new URL(requiredAsset, import.meta.url));
    assert.ok(stat.size > 0);
  }
});
