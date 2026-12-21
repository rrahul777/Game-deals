/**
 * @file backend/src/routes/admin.routes.js
 * @description Role-protected Admin CRUD routes for Brands, Categories, Products (with image URLs & In-Stock/Out-of-Stock toggle), Free Games, Customers, and Orders.
 */

import { Router } from 'express';
import { requireAdmin, requireAuth, requireDatabase } from '../middleware/auth.middleware.js';
import {
  ensureBrandFolder,
  ensureProductFolder,
  handleAdminImageUpload,
} from '../middleware/upload.middleware.js';
import { BrandModel } from '../models/brand.model.js';
import { CategoryModel } from '../models/category.model.js';
import { FreeGameModel } from '../models/free-game.model.js';
import { OrderModel } from '../models/order.model.js';
import { ProductModel } from '../models/product.model.js';
import { PromoConfigModel } from '../models/promo-config.model.js';
import { importAndOptimizeImageUrl } from '../utils/image-optimizer.util.js';
import { ensureOrderGameKeys } from '../utils/game-keys.util.js';
import {
  getSmtpStatusSummary,
  sendCustomerGameKeysEmail,
  sendOrderNotificationEmail,
  sendTestNotificationEmail,
} from '../utils/mailer.util.js';
import { slugify } from '../utils/slugify.util.js';
import {
  MAX_PRODUCT_IMAGES,
  normalizeProductImages,
  sanitizeMediaUrl,
} from '../utils/url.util.js';

export const adminRouter = Router();

adminRouter.use(requireDatabase, requireAuth, requireAdmin);

const ADMIN_BOOTSTRAP_CACHE_TTL_MS = 60_000;
let adminBootstrapCache = null;
let adminBootstrapInFlight = null;
let adminCacheGeneration = 0;

/**
 * Invalidates the cached Admin dashboard bootstrap payload after any catalog or order mutation.
 * @returns {void}
 */
export function invalidateAdminBootstrapCache() {
  adminCacheGeneration += 1;
  adminBootstrapCache = null;
  adminBootstrapInFlight = null;
}

/**
 * Normalizes a lean product document so Map-typed `specs` match `toJSON` output.
 * @param {Record<string, any> | null | undefined} product - Lean product object.
 * @returns {Record<string, any> | null | undefined} Normalized product object.
 */
function normalizeLeanProduct(product) {
  if (!product) return product;
  if (product.specs instanceof Map) {
    return {
      ...product,
      specs: Object.fromEntries(product.specs),
    };
  }
  return product;
}

/**
 * Aggregates unique customer records with order totals and free games from order records.
 * @param {Array<Record<string, any>>} orders - Lean or JSON order records.
 * @returns {Array<Record<string, any>>} Deduplicated customer summaries.
 */
function buildAdminCustomersList(orders) {
  const customerMap = new Map();

  for (const order of orders) {
    const key = String(order.email || order.phone || order.orderNumber || '').toLowerCase();
    const existing = customerMap.get(key);
    const orderTotal = Math.max(0, Number(order.pricing?.total) || 0);
    const orderFreeGamesCount = Array.isArray(order.freeGames) ? order.freeGames.length : 0;
    const isUnread = order.adminViewed !== true;

    if (!existing) {
      customerMap.set(key, {
        key,
        recipientName: order.address?.recipientName || 'Customer',
        email: order.email,
        phone: order.phone,
        city: order.address?.city || '',
        district: order.address?.district || '',
        street: order.address?.street || '',
        orderCount: 1,
        unreadOrderCount: isUnread ? 1 : 0,
        totalSpent: orderTotal,
        freeGamesCount: orderFreeGamesCount,
        lastOrderAt: order.createdAt,
        latestOrderNumber: order.orderNumber,
        latestStatus: order.status,
      });
    } else {
      existing.orderCount += 1;
      existing.unreadOrderCount += isUnread ? 1 : 0;
      existing.totalSpent += orderTotal;
      existing.freeGamesCount += orderFreeGamesCount;
    }
  }

  return [...customerMap.values()];
}

/**
 * Computes Admin overview KPI stats from already-loaded collection lists without extra DB round-trips.
 * @param {{ products: Array<any>, brands: Array<any>, categories: Array<any>, freeGames: Array<any>, orders: Array<any> }} data - Loaded lists.
 * @returns {{ stats: Record<string, number>, recentOrders: Array<any> }} Overview KPI stats and latest 5 orders.
 */
function computeAdminStatsSummary({ products, brands, categories, freeGames, orders }) {
  const outOfStockProducts = products.filter(
    (p) => p.inStock === false || Number(p.stock) <= 0
  ).length;
  const totalOrders = orders.length;
  const pendingOrders = orders.filter(
    (o) =>
      !String(o.status).toLowerCase().includes('delivered') &&
      !String(o.status).toLowerCase().includes('cancelled')
  ).length;
  const totalRevenue = orders
    .filter((o) => !String(o.status).toLowerCase().includes('cancelled'))
    .reduce((sum, o) => sum + Math.max(0, Number(o.pricing?.total) || 0), 0);
  const uniqueCustomers = new Set(orders.map((o) => o.email || o.phone).filter(Boolean)).size;

  return {
    stats: {
      totalProducts: products.length,
      inStockProducts: Math.max(0, products.length - outOfStockProducts),
      outOfStockProducts,
      totalBrands: brands.length,
      totalCategories: categories.length,
      totalFreeGames: freeGames.length,
      totalOrders,
      pendingOrders,
      totalRevenue,
      uniqueCustomers,
    },
    recentOrders: orders.slice(0, 5),
  };
}

async function fetchFreshAdminBootstrapPayload() {
  const [rawProducts, brands, categories, configDoc, freeGames, orders] = await Promise.all([
    ProductModel.find().sort({ createdAt: -1 }).select('-_id -__v').lean(),
    BrandModel.find().sort({ featured: -1, name: 1 }).select('-_id -__v').lean(),
    CategoryModel.find().sort({ isPrimary: -1, name: 1 }).select('-_id -__v').lean(),
    PromoConfigModel.findOne({ key: 'free-games' }).select('-_id -__v').lean(),
    FreeGameModel.find().sort({ tier: 1, regularPrice: 1 }).select('-_id -__v').lean(),
    OrderModel.find().sort({ createdAt: -1 }).select('-_id -__v').lean(),
  ]);

  const products = rawProducts.map(normalizeLeanProduct);
  const { stats, recentOrders } = computeAdminStatsSummary({
    products,
    brands,
    categories,
    freeGames,
    orders,
  });

  return {
    stats,
    recentOrders,
    products,
    brands,
    categories,
    tiers: configDoc?.tiers || [],
    games: freeGames,
    orders,
    customers: buildAdminCustomersList(orders),
    emailConfig: getSmtpStatusSummary(),
  };
}

/**
 * Parses and validates an optional single image URL or `/uploads/...` path.
 * @param {unknown} rawValue - Raw URL string.
 * @param {string} fieldLabel - Human-readable field label for error reporting.
 * @returns {{ ok: boolean, url: string, error?: string }} Validation result.
 */
function parseOptionalMediaUrl(rawValue, fieldLabel) {
  const trimmed = String(rawValue ?? '').trim();
  if (!trimmed) return { ok: true, url: '' };
  const clean = sanitizeMediaUrl(trimmed);
  if (!clean) {
    return {
      ok: false,
      url: '',
      error: `${fieldLabel} must be a valid http(s) URL or uploaded /uploads image path.`,
    };
  }
  return { ok: true, url: clean };
}

/**
 * Memoizes URL optimization per request so shared primary/variant URLs are fetched once.
 * @param {import('express').Request} req - Express request.
 * @param {'product'|'brand'|'game'} kind - Entity type for resize limits.
 * @returns {(rawUrl: string) => Promise<string>} Async URL optimizer.
 */
function createUrlOptimizer(req, kind) {
  const requestHost = typeof req.get === 'function' ? req.get('host') || '' : '';
  const pending = new Map();
  return async (rawUrl) => {
    const trimmed = String(rawUrl ?? '').trim();
    if (!trimmed) return '';
    if (pending.has(trimmed)) return pending.get(trimmed);
    const task = importAndOptimizeImageUrl(trimmed, { kind, requestHost });
    pending.set(trimmed, task);
    return task;
  };
}

/* ==========================================================================
   Image Upload (up to 6 images per item)
   ========================================================================== */
adminRouter.post('/upload', handleAdminImageUpload, (req, res) => {
  const files = Array.isArray(req.files) ? req.files : [];
  if (files.length === 0) {
    res.status(400).json({
      error: 'Please select at least one valid image file (JPG, PNG, WEBP, GIF, or AVIF).',
    });
    return;
  }

  const base = req._uploadUrlBase || '/uploads';
  const urls = files.map((file) => `${base}/${file.filename}`);
  res.status(201).json({
    urls,
    count: urls.length,
    folderPath: base,
    maxImagesPerItem: MAX_PRODUCT_IMAGES,
    ...(req._uploadOptimization ? { optimization: req._uploadOptimization } : {}),
  });
});

adminRouter.post('/folders/item', (req, res) => {
  const brandSlug = slugify(req.body?.brandSlug || req.body?.brandName || '');
  const itemSlug = slugify(req.body?.itemSlug || req.body?.itemName || '');
  if (!brandSlug || !itemSlug) {
    res.status(400).json({ error: 'Both brand and item name are required to create item folder.' });
    return;
  }

  ensureProductFolder(brandSlug, itemSlug);
  res.status(201).json({
    ok: true,
    brandSlug,
    itemSlug,
    folderUrl: `/images/products/${brandSlug}/${itemSlug}`,
  });
});

/* ==========================================================================
   Combined Dashboard Bootstrap (single-pass DB load + 60s cache / dedup)
   ========================================================================== */
adminRouter.get('/bootstrap', async (req, res, next) => {
  try {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const isTest = process.env.NODE_ENV === 'test';
    const now = Date.now();

    if (!forceRefresh && !isTest && adminBootstrapCache && adminBootstrapCache.expiresAt > now) {
      res.json(adminBootstrapCache.data);
      return;
    }

    if (!forceRefresh && adminBootstrapInFlight) {
      const payload = await adminBootstrapInFlight;
      res.json(payload);
      return;
    }

    const generation = adminCacheGeneration;
    const task = fetchFreshAdminBootstrapPayload()
      .then((payload) => {
        if (generation === adminCacheGeneration && !isTest) {
          adminBootstrapCache = {
            data: payload,
            expiresAt: Date.now() + ADMIN_BOOTSTRAP_CACHE_TTL_MS,
          };
        }
        return payload;
      })
      .finally(() => {
        if (adminBootstrapInFlight === task) {
          adminBootstrapInFlight = null;
        }
      });

    if (!forceRefresh) {
      adminBootstrapInFlight = task;
    }

    const payload = await task;
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

/* ==========================================================================
   Overview Stats
   ========================================================================== */
adminRouter.get('/stats', async (_req, res, next) => {
  try {
    const [
      totalProducts,
      outOfStockProducts,
      totalBrands,
      totalCategories,
      totalFreeGames,
      orders,
    ] = await Promise.all([
      ProductModel.countDocuments(),
      ProductModel.countDocuments({ $or: [{ inStock: false }, { stock: { $lte: 0 } }] }),
      BrandModel.countDocuments(),
      CategoryModel.countDocuments(),
      FreeGameModel.countDocuments(),
      OrderModel.find().sort({ createdAt: -1 }).select('-_id -__v').lean(),
    ]);

    const totalOrders = orders.length;
    const pendingOrders = orders.filter(
      (o) => !String(o.status).toLowerCase().includes('delivered') && !String(o.status).toLowerCase().includes('cancelled')
    ).length;
    const totalRevenue = orders
      .filter((o) => !String(o.status).toLowerCase().includes('cancelled'))
      .reduce((sum, o) => sum + Math.max(0, Number(o.pricing?.total) || 0), 0);
    const uniqueCustomers = new Set(orders.map((o) => o.email || o.phone).filter(Boolean)).size;

    res.json({
      stats: {
        totalProducts,
        inStockProducts: Math.max(0, totalProducts - outOfStockProducts),
        outOfStockProducts,
        totalBrands,
        totalCategories,
        totalFreeGames,
        totalOrders,
        pendingOrders,
        totalRevenue,
        uniqueCustomers,
      },
      recentOrders: orders.slice(0, 5),
    });
  } catch (err) {
    next(err);
  }
});

/* ==========================================================================
   Brands CRUD
   ========================================================================== */
adminRouter.get('/brands', async (_req, res, next) => {
  try {
    const brands = await BrandModel.find().sort({ featured: -1, name: 1 }).select('-_id -__v').lean();
    res.json({ brands });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/brands', async (req, res, next) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Brand name must be at least 2 characters.' });
      return;
    }

    const slug = slugify(req.body?.slug || name);
    if (!slug) {
      res.status(400).json({ error: 'Valid brand slug is required.' });
      return;
    }

    const existing = await BrandModel.findOne({ slug });
    if (existing) {
      res.status(409).json({ error: `A brand with slug "${slug}" already exists.` });
      return;
    }

    const logoCheck = parseOptionalMediaUrl(req.body?.logoUrl, 'Brand logo URL');
    if (!logoCheck.ok) {
      res.status(400).json({ error: logoCheck.error });
      return;
    }

    const optimizeBrandUrl = createUrlOptimizer(req, 'brand');
    const optimizedLogoUrl = logoCheck.url ? await optimizeBrandUrl(logoCheck.url) : '';

    ensureBrandFolder(slug);

    const brand = await BrandModel.create({
      id: `brand-${slug}`,
      slug,
      name,
      origin: String(req.body?.origin || 'Gaming Hardware').trim(),
      tagline: String(req.body?.tagline || '').trim(),
      logoUrl: optimizedLogoUrl,
      featured: Boolean(req.body?.featured),
    });

    res.status(201).json({
      brand: brand.toJSON(),
      folderUrl: `/images/products/${slug}`,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/brands/:id', async (req, res, next) => {
  try {
    const brand = await BrandModel.findOne({ id: req.params.id });
    if (!brand) {
      res.status(404).json({ error: 'Brand not found.' });
      return;
    }

    const prevSlug = brand.slug;
    const nextName = req.body?.name !== undefined ? String(req.body.name).trim() : brand.name;
    const nextSlug =
      req.body?.slug !== undefined ? slugify(req.body.slug || nextName) : brand.slug;

    if (nextName.length < 2 || !nextSlug) {
      res.status(400).json({ error: 'Valid brand name and slug are required.' });
      return;
    }

    if (nextSlug !== prevSlug) {
      const conflict = await BrandModel.findOne({ slug: nextSlug, id: { $ne: brand.id } });
      if (conflict) {
        res.status(409).json({ error: `Another brand already uses slug "${nextSlug}".` });
        return;
      }
    }

    brand.name = nextName;
    brand.slug = nextSlug;
    if (req.body?.origin !== undefined) brand.origin = String(req.body.origin).trim();
    if (req.body?.tagline !== undefined) brand.tagline = String(req.body.tagline).trim();
    if (req.body?.logoUrl !== undefined) {
      const logoCheck = parseOptionalMediaUrl(req.body.logoUrl, 'Brand logo URL');
      if (!logoCheck.ok) {
        res.status(400).json({ error: logoCheck.error });
        return;
      }
      const optimizeBrandUrl = createUrlOptimizer(req, 'brand');
      brand.logoUrl = logoCheck.url ? await optimizeBrandUrl(logoCheck.url) : '';
    }
    if (req.body?.featured !== undefined) brand.featured = Boolean(req.body.featured);

    await brand.save();

    if (nextName || nextSlug !== prevSlug) {
      await ProductModel.updateMany(
        { brandSlug: prevSlug },
        { $set: { brand: brand.name, brandSlug: brand.slug } }
      );
    }

    res.json({ brand: brand.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/brands/:id', async (req, res, next) => {
  try {
    const deleted = await BrandModel.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      res.status(404).json({ error: 'Brand not found.' });
      return;
    }
    res.json({ ok: true, deletedId: deleted.id });
  } catch (err) {
    next(err);
  }
});

/* ==========================================================================
   Categories CRUD
   ========================================================================== */
adminRouter.get('/categories', async (_req, res, next) => {
  try {
    const categories = await CategoryModel.find().sort({ isPrimary: -1, name: 1 }).select('-_id -__v').lean();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/categories', async (req, res, next) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Category name must be at least 2 characters.' });
      return;
    }
    const slug = slugify(req.body?.slug || name);
    const existing = await CategoryModel.findOne({ slug });
    if (existing) {
      res.status(409).json({ error: `Category "${slug}" already exists.` });
      return;
    }

    const category = await CategoryModel.create({
      id: `cat-${slug}`,
      slug,
      name,
      iconName: String(req.body?.iconName || 'Package').trim(),
      description: String(req.body?.description || '').trim(),
      isPrimary: req.body?.isPrimary !== undefined ? Boolean(req.body.isPrimary) : true,
    });
    res.status(201).json({ category: category.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/categories/:id', async (req, res, next) => {
  try {
    const category = await CategoryModel.findOne({ id: req.params.id });
    if (!category) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    if (req.body?.name !== undefined) category.name = String(req.body.name).trim();
    if (req.body?.description !== undefined) {
      category.description = String(req.body.description).trim();
    }
    if (req.body?.iconName !== undefined) category.iconName = String(req.body.iconName).trim();
    if (req.body?.isPrimary !== undefined) category.isPrimary = Boolean(req.body.isPrimary);
    await category.save();
    res.json({ category: category.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/categories/:id', async (req, res, next) => {
  try {
    const deleted = await CategoryModel.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    res.json({ ok: true, deletedId: deleted.id });
  } catch (err) {
    next(err);
  }
});

/* ==========================================================================
   Products CRUD + Stock / Image URL Management
   ========================================================================== */
adminRouter.get('/products', async (_req, res, next) => {
  try {
    const products = await ProductModel.find().sort({ createdAt: -1 }).select('-_id -__v').lean();
    res.json({ products: products.map(normalizeLeanProduct) });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/products', async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = String(body.name ?? '').trim();
    const brandName = String(body.brand ?? '').trim();
    const categoryName = String(body.category ?? '').trim();
    const price = Number(body.price);

    if (name.length < 2 || !brandName || !categoryName || Number.isNaN(price) || price < 0) {
      res.status(400).json({
        error: 'Product name, brand, category, and valid NPR price are required.',
      });
      return;
    }

    const baseSlug = slugify(body.slug || name);
    let slug = baseSlug || `product-${Date.now()}`;
    const existingSlug = await ProductModel.findOne({ slug });
    if (existingSlug) {
      slug = `${slug}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const brandSlug = slugify(body.brandSlug || brandName);
    const categorySlug = slugify(body.categorySlug || categoryName);
    const imageCheck = normalizeProductImages(body.images, body.image);
    if (imageCheck.invalidUrls.length > 0) {
      res.status(400).json({
        error:
          'Product images must be valid http(s) URLs or /images /uploads image paths.',
      });
      return;
    }
    if (imageCheck.exceedsLimit) {
      res.status(400).json({
        error: `A maximum of ${MAX_PRODUCT_IMAGES} images is allowed per product.`,
      });
      return;
    }
    ensureProductFolder(brandSlug, slug);
    const optimizeProductUrl = createUrlOptimizer(req, 'product');
    const galleryImages = [
      ...new Set(await Promise.all(imageCheck.urls.map((url) => optimizeProductUrl(url)))),
    ];
    const resolvedPrimaryImage = galleryImages[0] || '';

    const rawStock = Math.max(0, Number(body.stock) || 0);
    const inStock = body.inStock !== undefined ? Boolean(body.inStock) && rawStock > 0 : rawStock > 0;
    const finalStock = inStock ? Math.max(1, rawStock) : 0;

    let variants;
    if (Array.isArray(body.variants) && body.variants.length > 0) {
      variants = [];
      for (let idx = 0; idx < body.variants.length; idx += 1) {
        const v = body.variants[idx];
        const varCheck = normalizeProductImages(v.images, v.image || resolvedPrimaryImage);
        if (varCheck.invalidUrls.length > 0) {
          res.status(400).json({
            error:
              'Product variant images must be valid http(s) URLs or /images /uploads image paths.',
          });
          return;
        }
        if (varCheck.exceedsLimit) {
          res.status(400).json({
            error: `A maximum of ${MAX_PRODUCT_IMAGES} images is allowed per product variant.`,
          });
          return;
        }
        const varUrls = [
          ...new Set(await Promise.all(varCheck.urls.map((url) => optimizeProductUrl(url)))),
        ].slice(0, MAX_PRODUCT_IMAGES);
        variants.push({
          id: v.id || `var-${slug}-${idx + 1}`,
          label: String(v.label || 'Standard Edition').trim(),
          colorHex: String(v.colorHex || '#7C5CFF').trim(),
          stock: inStock ? Math.max(0, Number(v.stock ?? finalStock)) : 0,
          priceDelta: Number(v.priceDelta) || 0,
          image: varUrls[0] || resolvedPrimaryImage,
          images: varUrls,
        });
      }
    } else {
      variants = [
        {
          id: `var-${slug}-std`,
          label: 'Standard Edition',
          colorHex: '#181A20',
          stock: finalStock,
          priceDelta: 0,
          image: resolvedPrimaryImage,
          images: galleryImages,
        },
      ];
    }

    const oldPriceVal =
      body.oldPrice !== null && body.oldPrice !== undefined && body.oldPrice !== ''
        ? Number(body.oldPrice)
        : null;

    const created = await ProductModel.create({
      id: `prod-${slug}`,
      slug,
      sku: String(body.sku || `GD-${brandSlug.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}`).trim(),
      name,
      brand: brandName,
      brandSlug,
      category: categoryName,
      categorySlug,
      price,
      oldPrice: oldPriceVal && oldPriceVal > price ? oldPriceVal : null,
      specs: body.specs && typeof body.specs === 'object' ? body.specs : { Brand: brandName, Category: categoryName },
      keyFeatures: Array.isArray(body.keyFeatures)
        ? body.keyFeatures.map((f) => String(f).trim()).filter(Boolean)
        : [],
      description: String(body.description || '').trim(),
      highlightTitle: String(body.highlightTitle || '').trim(),
      highlightBody: String(body.highlightBody || '').trim(),
      variants,
      stock: finalStock,
      inStock,
      isNew: Boolean(body.isNew),
      isTopGear: Boolean(body.isTopGear),
      isDeal: Boolean(body.isDeal) || (oldPriceVal !== null && oldPriceVal > price),
      rating: Number(body.rating) || 4.8,
      reviewCount: Number(body.reviewCount) || 0,
      visualTheme: String(body.visualTheme || 'violet-keyboard').trim(),
      image: resolvedPrimaryImage,
      images: galleryImages,
      imageFit: body.imageFit === 'cover' ? 'cover' : 'contain',
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ product: created.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/products/:id', async (req, res, next) => {
  try {
    const product = await ProductModel.findOne({ id: req.params.id });
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const body = req.body || {};
    if (body.name !== undefined) product.name = String(body.name).trim();
    if (body.sku !== undefined) product.sku = String(body.sku).trim();
    if (body.brand !== undefined) {
      product.brand = String(body.brand).trim();
      product.brandSlug = slugify(body.brandSlug || product.brand);
    }
    if (body.category !== undefined) {
      product.category = String(body.category).trim();
      product.categorySlug = slugify(body.categorySlug || product.category);
    }
    if (body.price !== undefined) product.price = Math.max(0, Number(body.price) || 0);
    if (body.oldPrice !== undefined) {
      const parsedOld = body.oldPrice === null || body.oldPrice === '' ? null : Number(body.oldPrice);
      product.oldPrice = parsedOld && parsedOld > product.price ? parsedOld : null;
    }
    if (body.description !== undefined) product.description = String(body.description).trim();
    if (body.highlightTitle !== undefined) product.highlightTitle = String(body.highlightTitle).trim();
    if (body.highlightBody !== undefined) product.highlightBody = String(body.highlightBody).trim();
    if (body.visualTheme !== undefined) product.visualTheme = String(body.visualTheme).trim();
    if (body.imageFit !== undefined) {
      product.imageFit = body.imageFit === 'cover' ? 'cover' : 'contain';
    }
    if (body.isNew !== undefined) product.isNew = Boolean(body.isNew);
    if (body.isTopGear !== undefined) product.isTopGear = Boolean(body.isTopGear);
    if (body.isDeal !== undefined) product.isDeal = Boolean(body.isDeal);
    if (body.keyFeatures !== undefined && Array.isArray(body.keyFeatures)) {
      product.keyFeatures = body.keyFeatures.map((f) => String(f).trim()).filter(Boolean);
    }
    if (body.specs !== undefined && typeof body.specs === 'object') {
      product.specs = body.specs;
    }

    const optimizeProductUrl = createUrlOptimizer(req, 'product');

    if (body.image !== undefined || body.images !== undefined) {
      const primary = body.image !== undefined ? body.image : product.image;
      const rawGallery = body.images !== undefined ? body.images : product.images;
      const imageCheck = normalizeProductImages(rawGallery, primary);
      if (imageCheck.invalidUrls.length > 0) {
        res.status(400).json({
          error: 'Product images must be valid http(s) URLs or /images /uploads image paths.',
        });
        return;
      }
      if (imageCheck.exceedsLimit) {
        res.status(400).json({
          error: `A maximum of ${MAX_PRODUCT_IMAGES} images is allowed per product.`,
        });
        return;
      }
      const gallery = [
        ...new Set(await Promise.all(imageCheck.urls.map((url) => optimizeProductUrl(url)))),
      ];
      product.image = gallery[0] || '';
      product.images = gallery;
      if (Array.isArray(product.variants) && product.variants.length > 0 && body.syncVariantImages !== false) {
        product.variants[0].image = product.image;
        product.variants[0].images = gallery;
      }
    }

    if (body.variants !== undefined && Array.isArray(body.variants)) {
      const nextVariants = [];
      for (const v of body.variants) {
        const varCheck = normalizeProductImages(v?.images, v?.image);
        if (varCheck.invalidUrls.length > 0) {
          res.status(400).json({
            error:
              'Product variant images must be valid http(s) URLs or /images /uploads image paths.',
          });
          return;
        }
        if (varCheck.exceedsLimit) {
          res.status(400).json({
            error: `A maximum of ${MAX_PRODUCT_IMAGES} images is allowed per product variant.`,
          });
          return;
        }
        const varUrls = [
          ...new Set(await Promise.all(varCheck.urls.map((url) => optimizeProductUrl(url)))),
        ].slice(0, MAX_PRODUCT_IMAGES);
        nextVariants.push({
          ...v,
          image: varUrls[0] || '',
          images: varUrls,
        });
      }
      product.variants = nextVariants;
    }

    if (body.inStock !== undefined || body.stock !== undefined) {
      const desiredInStock =
        body.inStock !== undefined ? Boolean(body.inStock) : Number(body.stock) > 0;
      const desiredStock =
        body.stock !== undefined
          ? Math.max(0, Number(body.stock) || 0)
          : desiredInStock
            ? Math.max(1, Number(product.stock) || 5)
            : 0;

      product.inStock = desiredInStock && desiredStock > 0;
      product.stock = product.inStock ? Math.max(1, desiredStock) : 0;

      if (Array.isArray(product.variants) && product.variants.length > 0) {
        if (!product.inStock) {
          product.variants.forEach((v) => {
            v.stock = 0;
          });
        } else {
          const allVariantsZero = product.variants.every((v) => Number(v.stock) <= 0);
          if (allVariantsZero) {
            product.variants[0].stock = product.stock;
          }
        }
      }
    }

    await product.save();
    res.json({ product: product.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/products/:id/stock', async (req, res, next) => {
  try {
    const product = await ProductModel.findOne({ id: req.params.id });
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const inStock = Boolean(req.body?.inStock);
    const requestedStock =
      req.body?.stock !== undefined ? Math.max(0, Number(req.body.stock) || 0) : null;

    if (!inStock || requestedStock === 0) {
      product.inStock = false;
      product.stock = 0;
      if (Array.isArray(product.variants)) {
        product.variants.forEach((v) => {
          v.stock = 0;
        });
      }
    } else {
      const nextStock = requestedStock && requestedStock > 0 ? requestedStock : Math.max(5, product.stock || 5);
      product.inStock = true;
      product.stock = nextStock;
      if (Array.isArray(product.variants) && product.variants.length > 0) {
        const allZero = product.variants.every((v) => Number(v.stock) <= 0);
        if (allZero) {
          product.variants[0].stock = nextStock;
        }
      }
    }

    await product.save();
    res.json({ product: product.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/products/:id', async (req, res, next) => {
  try {
    const deleted = await ProductModel.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({ ok: true, deletedId: deleted.id });
  } catch (err) {
    next(err);
  }
});

/* ==========================================================================
   Free Games CRUD + Pasted Cover Image URL
   ========================================================================== */
adminRouter.get('/free-games', async (_req, res, next) => {
  try {
    const [configDoc, games] = await Promise.all([
      PromoConfigModel.findOne({ key: 'free-games' }).select('-_id -__v').lean(),
      FreeGameModel.find().sort({ tier: 1, regularPrice: 1 }).select('-_id -__v').lean(),
    ]);
    res.json({
      tiers: configDoc?.tiers || [],
      games,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/free-games', async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = String(body.title ?? '').trim();
    const platform = String(body.platform ?? '').trim();
    const tier = Number(body.tier);
    const regularPrice = Number(body.regularPrice);

    if (
      title.length < 2 ||
      !platform ||
      ![1, 2, 3].includes(tier) ||
      Number.isNaN(regularPrice) ||
      regularPrice < 0
    ) {
      res.status(400).json({
        error: 'Game title, platform, tier (1, 2, or 3), and valid regularPrice are required.',
      });
      return;
    }

    const baseSlug = slugify(title);
    let id = `game-${baseSlug || Date.now()}`;
    const conflict = await FreeGameModel.findOne({ id });
    if (conflict) {
      id = `${id}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const coverCheck = parseOptionalMediaUrl(body.coverImage, 'Cover image URL');
    if (!coverCheck.ok) {
      res.status(400).json({ error: coverCheck.error });
      return;
    }

    const optimizeGameUrl = createUrlOptimizer(req, 'game');
    const optimizedCoverUrl = coverCheck.url ? await optimizeGameUrl(coverCheck.url) : '';

    const game = await FreeGameModel.create({
      id,
      title,
      platform,
      genre: String(body.genre || 'Digital Game').trim(),
      tier,
      regularPrice,
      coverImage: optimizedCoverUrl,
      accentColor: String(body.accentColor || '#7C5CFF').trim(),
      description: String(body.description || '').trim(),
      active: body.active !== undefined ? Boolean(body.active) : true,
    });

    res.status(201).json({ game: game.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/free-games/:id', async (req, res, next) => {
  try {
    const game = await FreeGameModel.findOne({ id: req.params.id });
    if (!game) {
      res.status(404).json({ error: 'Free game not found.' });
      return;
    }

    const body = req.body || {};
    if (body.title !== undefined) game.title = String(body.title).trim();
    if (body.platform !== undefined) game.platform = String(body.platform).trim();
    if (body.genre !== undefined) game.genre = String(body.genre).trim();
    if (body.tier !== undefined && [1, 2, 3].includes(Number(body.tier))) {
      game.tier = Number(body.tier);
    }
    if (body.regularPrice !== undefined) {
      game.regularPrice = Math.max(0, Number(body.regularPrice) || 0);
    }
    if (body.coverImage !== undefined) {
      const coverCheck = parseOptionalMediaUrl(body.coverImage, 'Cover image URL');
      if (!coverCheck.ok) {
        res.status(400).json({ error: coverCheck.error });
        return;
      }
      const optimizeGameUrl = createUrlOptimizer(req, 'game');
      game.coverImage = coverCheck.url ? await optimizeGameUrl(coverCheck.url) : '';
    }
    if (body.accentColor !== undefined) game.accentColor = String(body.accentColor).trim();
    if (body.description !== undefined) game.description = String(body.description).trim();
    if (body.active !== undefined) game.active = Boolean(body.active);

    await game.save();
    res.json({ game: game.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/free-games/:id', async (req, res, next) => {
  try {
    const deleted = await FreeGameModel.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      res.status(404).json({ error: 'Free game not found.' });
      return;
    }
    res.json({ ok: true, deletedId: deleted.id });
  } catch (err) {
    next(err);
  }
});

/* ==========================================================================
   Orders & Specific Customer Order Inspection
   ========================================================================== */
adminRouter.get('/orders', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') {
      filter.status = String(req.query.status).trim();
    }
    if (req.query.customerEmail) {
      filter.email = String(req.query.customerEmail).trim().toLowerCase();
    }
    if (req.query.phone) {
      filter.phone = String(req.query.phone).trim();
    }
    if (req.query.q) {
      const escaped = String(req.query.q)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (escaped) {
        const regex = new RegExp(escaped, 'i');
        filter.$or = [
          { orderNumber: regex },
          { email: regex },
          { phone: regex },
          { 'address.recipientName': regex },
          { 'address.city': regex },
          { 'address.district': regex },
        ];
      }
    }

    const orders = await OrderModel.find(filter).sort({ createdAt: -1 }).select('-_id -__v').lean();
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/orders/:orderNumber', async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({ orderNumber: req.params.orderNumber });
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order: order.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/orders/mark-viewed', async (req, res, next) => {
  try {
    const rawNumbers = Array.isArray(req.body?.orderNumbers) ? req.body.orderNumbers : [];
    const orderNumbers = [...new Set(rawNumbers.map((num) => String(num || '').trim()).filter(Boolean))];
    if (orderNumbers.length === 0) {
      res.status(400).json({ error: 'At least one orderNumber is required.' });
      return;
    }

    const viewedAt = new Date().toISOString();
    const result = await OrderModel.updateMany(
      { orderNumber: { $in: orderNumbers }, adminViewed: { $ne: true } },
      { $set: { adminViewed: true, adminViewedAt: viewedAt } }
    );
    invalidateAdminBootstrapCache();

    res.json({
      ok: true,
      orderNumbers,
      modifiedCount: Number(result?.modifiedCount) || 0,
      viewedAt,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/orders/:orderNumber/viewed', async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({ orderNumber: req.params.orderNumber });
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (order.adminViewed !== true) {
      order.adminViewed = true;
      order.adminViewedAt = new Date().toISOString();
      await order.save();
    }
    invalidateAdminBootstrapCache();

    res.json({ ok: true, order: order.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/orders/:orderNumber/status', async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({ orderNumber: req.params.orderNumber });
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    if (req.body?.status !== undefined) {
      order.status = String(req.body.status).trim();
    }
    if (req.body?.paymentStatus !== undefined && order.payment) {
      order.payment.status = String(req.body.paymentStatus).trim();
    }
    if (req.body?.paymentNote !== undefined && order.payment) {
      order.payment.note = String(req.body.paymentNote).trim();
    }
    if (order.adminViewed !== true) {
      order.adminViewed = true;
      order.adminViewedAt = new Date().toISOString();
    }

    await order.save();
    invalidateAdminBootstrapCache();
    res.json({ order: order.toJSON() });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/customers', async (_req, res, next) => {
  try {
    const orders = await OrderModel.find().sort({ createdAt: -1 }).select('-_id -__v').lean();
    res.json({ customers: buildAdminCustomersList(orders) });
  } catch (err) {
    next(err);
  }
});

/* ==========================================================================
   SMTP Nodemailer Status, Test Email & Order Notification Resend
   ========================================================================== */
adminRouter.get('/email/status', (_req, res) => {
  res.json({ emailConfig: getSmtpStatusSummary() });
});

adminRouter.post('/email/test', async (req, res, next) => {
  try {
    const toEmail = typeof req.body?.toEmail === 'string' ? req.body.toEmail.trim() : '';
    const result = await sendTestNotificationEmail({
      toEmail,
      triggeredBy: req.user?.email || 'Admin',
    });

    if (result.status === 'skipped') {
      res.status(400).json({
        ok: false,
        error: result.error || 'SMTP credentials are not configured in backend/.env.',
        result,
        emailConfig: getSmtpStatusSummary(),
      });
      return;
    }

    if (result.status === 'failed') {
      res.status(502).json({
        ok: false,
        error: result.error || 'SMTP test email failed to send.',
        result,
        emailConfig: getSmtpStatusSummary(),
      });
      return;
    }

    res.json({
      ok: true,
      result,
      emailConfig: getSmtpStatusSummary(),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/orders/:orderNumber/resend-email', async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({ orderNumber: req.params.orderNumber });
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const toEmail = typeof req.body?.toEmail === 'string' ? req.body.toEmail.trim() : '';
    const emailResult = await sendOrderNotificationEmail(order.toJSON(), { toEmail });

    order.emailNotification = {
      status: emailResult.status,
      recipient: emailResult.recipient,
      messageId: emailResult.messageId,
      sentAt: emailResult.sentAt,
      error: emailResult.error || '',
    };
    await order.save();
    invalidateAdminBootstrapCache();

    if (emailResult.status === 'skipped') {
      res.status(400).json({
        ok: false,
        error: emailResult.error || 'SMTP credentials are not configured yet in backend/.env.',
        order: order.toJSON(),
        emailResult,
      });
      return;
    }

    if (emailResult.status === 'failed') {
      res.status(502).json({
        ok: false,
        error: emailResult.error || 'Could not deliver order notification email.',
        order: order.toJSON(),
        emailResult,
      });
      return;
    }

    res.json({
      ok: true,
      order: order.toJSON(),
      emailResult,
    });
  } catch (err) {
    next(err);
  }
});

/* ==========================================================================
   Free Digital Game Key Generation, Activation & Email Delivery to Customer
   ========================================================================== */
adminRouter.post('/orders/:orderNumber/send-game-keys', async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({ orderNumber: req.params.orderNumber });
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    ensureOrderGameKeys(order);
    const allKeys = Array.isArray(order.gameKeys) ? order.gameKeys : [];
    if (allKeys.length === 0) {
      res.status(400).json({ error: 'This order does not have any claimed free digital games.' });
      return;
    }

    const targetGameId = typeof req.body?.gameId === 'string' ? req.body.gameId.trim() : '';
    const targetKeys = targetGameId
      ? allKeys.filter((k) => k.gameId === targetGameId)
      : allKeys;

    if (targetKeys.length === 0) {
      res.status(404).json({ error: 'Requested free game key not found on this order.' });
      return;
    }

    const now = new Date().toISOString();
    for (const entry of targetKeys) {
      if (entry.status !== 'redeemed') {
        entry.status = 'sent';
      }
      entry.sentAt = entry.sentAt || now;
    }

    if (order.adminViewed !== true) {
      order.adminViewed = true;
      order.adminViewedAt = now;
    }

    await order.save();
    invalidateAdminBootstrapCache();

    const toEmail = typeof req.body?.toEmail === 'string' ? req.body.toEmail.trim() : '';
    const emailResult = await sendCustomerGameKeysEmail(order.toJSON(), {
      keysToSend: targetKeys,
      toEmail,
    });

    res.json({
      ok: true,
      order: order.toJSON(),
      keysSent: targetKeys,
      emailResult,
    });
  } catch (err) {
    next(err);
  }
});
