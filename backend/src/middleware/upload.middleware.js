/**
 * @file backend/src/middleware/upload.middleware.js
 * @description Secure Multer file-upload middleware saving up to 6 raster images cleanly into brand/item folders under `frontend/public/images/products/`.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { optimizeUploadedImage } from '../utils/image-optimizer.util.js';
import { slugify } from '../utils/slugify.util.js';
import { MAX_PRODUCT_IMAGES } from '../utils/url.util.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const isServerlessRuntime = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NOW_REGION
);
const serverlessImagesBase = path.join(os.tmpdir(), 'gamedeals-images');

export const uploadsDir = isServerlessRuntime
  ? path.join(os.tmpdir(), 'gamedeals-uploads')
  : path.resolve(__dirname, '..', '..', 'uploads');
export const frontendPublicImagesDir = path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  'frontend',
  'public',
  'images'
);
export const frontendProductsImagesDir = isServerlessRuntime
  ? path.join(serverlessImagesBase, 'products')
  : path.join(frontendPublicImagesDir, 'products');
export const frontendGamesImagesDir = isServerlessRuntime
  ? path.join(serverlessImagesBase, 'games')
  : path.join(frontendPublicImagesDir, 'games');

function safeMkdirSync(dirPath) {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
  } catch (err) {
    if (err?.code !== 'EROFS' && err?.code !== 'EACCES') {
      throw err;
    }
  }
}

safeMkdirSync(uploadsDir);
if (!isServerlessRuntime) {
  safeMkdirSync(frontendProductsImagesDir);
  safeMkdirSync(frontendGamesImagesDir);
}

const ALLOWED_MIME_EXTENSIONS = Object.freeze({
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
});

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB per image

/**
 * Safely creates and returns `frontend/public/images/products/<brandSlug>/`.
 * @param {string} rawBrandSlug - Brand name or slug.
 * @returns {string} Absolute directory path on disk.
 */
export function ensureBrandFolder(rawBrandSlug) {
  const brandSlug = slugify(rawBrandSlug);
  if (!brandSlug) {
    throw new Error('A valid brand slug is required to create a brand image folder.');
  }
  const targetDir = path.join(frontendProductsImagesDir, brandSlug);
  safeMkdirSync(targetDir);
  return targetDir;
}

/**
 * Safely creates and returns `frontend/public/images/products/<brandSlug>/<itemSlug>/`.
 * @param {string} rawBrandSlug - Brand name or slug.
 * @param {string} rawItemSlug - Product name or slug.
 * @returns {string} Absolute directory path on disk.
 */
export function ensureProductFolder(rawBrandSlug, rawItemSlug) {
  const brandDir = ensureBrandFolder(rawBrandSlug);
  const itemSlug = slugify(rawItemSlug);
  if (!itemSlug) {
    throw new Error('A valid product item name or slug is required to create an item folder.');
  }
  const targetDir = path.join(brandDir, itemSlug);
  safeMkdirSync(targetDir);
  return targetDir;
}

function resolveUploadTarget(req) {
  const type = String(req.query?.type || '').toLowerCase();
  const brandSlug = slugify(req.query?.brandSlug || '');
  const itemSlug = slugify(req.query?.itemSlug || '');

  if (type === 'product' && (!brandSlug || !itemSlug)) {
    return {
      ok: false,
      error: 'Please select a Brand (Step 1) and enter an Item Name (Step 2) before uploading.',
    };
  }

  if (type === 'brand' && !brandSlug) {
    return {
      ok: false,
      error: 'Please enter a valid Brand name before uploading a brand logo.',
    };
  }

  if (isServerlessRuntime) {
    safeMkdirSync(uploadsDir);
    return {
      ok: true,
      dir: uploadsDir,
      urlBase: '/uploads',
    };
  }

  if (type === 'product') {
    return {
      ok: true,
      dir: ensureProductFolder(brandSlug, itemSlug),
      urlBase: `/images/products/${brandSlug}/${itemSlug}`,
    };
  }

  if (type === 'brand') {
    return {
      ok: true,
      dir: ensureBrandFolder(brandSlug),
      urlBase: `/images/products/${brandSlug}`,
    };
  }

  if (type === 'game') {
    safeMkdirSync(frontendGamesImagesDir);
    return {
      ok: true,
      dir: frontendGamesImagesDir,
      urlBase: '/images/games',
    };
  }

  safeMkdirSync(uploadsDir);
  return {
    ok: true,
    dir: uploadsDir,
    urlBase: '/uploads',
  };
}

const storage = multer.diskStorage({
  destination(req, _file, cb) {
    const dir = req._uploadFolderDir || uploadsDir;
    safeMkdirSync(dir);
    cb(null, dir);
  },
  filename(req, file, cb) {
    const ext = ALLOWED_MIME_EXTENSIONS[file.mimetype] || '.jpg';
    const typePrefix = req.query?.type === 'brand' ? 'brand-logo' : 'img';
    const randomSuffix = crypto.randomBytes(6).toString('hex');
    cb(null, `${typePrefix}-${Date.now()}-${randomSuffix}${ext}`);
  },
});

const uploader = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_PRODUCT_IMAGES,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_EXTENSIONS[file.mimetype]) {
      const err = new Error('Only JPG, PNG, WEBP, GIF, and AVIF image files are allowed.');
      err.status = 400;
      cb(err);
      return;
    }
    cb(null, true);
  },
});

/**
 * Express middleware handling up to 6 uploaded images cleanly inside brand/item folders.
 * Converts validation & Multer errors into clean 400 JSON responses.
 * @param {import('express').Request} req - Express request.
 * @param {import('express').Response} res - Express response.
 * @param {import('express').NextFunction} next - Express next callback.
 * @returns {void}
 */
export function handleAdminImageUpload(req, res, next) {
  const target = resolveUploadTarget(req);
  if (!target.ok) {
    res.status(400).json({ error: target.error });
    return;
  }

  req._uploadFolderDir = target.dir;
  req._uploadUrlBase = target.urlBase;

  uploader.array('images', MAX_PRODUCT_IMAGES)(req, res, async (err) => {
    if (!err) {
      const files = Array.isArray(req.files) ? req.files : [];
      const rawType = String(req.query?.type || '').toLowerCase();
      const kind = rawType === 'brand' || rawType === 'game' ? rawType : 'product';
      const targetDir = req._uploadFolderDir || uploadsDir;
      const urlBase = req._uploadUrlBase || '/uploads';

      let totalOriginalBytes = 0;
      let totalOptimizedBytes = 0;
      const optimizedFilesMeta = [];

      for (const file of files) {
        const origBytes = Number(file.size) || 0;
        try {
          const opt = await optimizeUploadedImage(file.path, {
            targetDir,
            urlBase,
            kind,
            originalFilename: file.originalname,
            mimeType: file.mimetype,
          });
          file.filename = opt.filename;
          file.path = path.join(targetDir, opt.filename);
          file.size = opt.optimizedBytes;
          if (opt.filename.toLowerCase().endsWith('.webp')) {
            file.mimetype = 'image/webp';
          }
          totalOriginalBytes += opt.originalBytes;
          totalOptimizedBytes += opt.optimizedBytes;
          optimizedFilesMeta.push(opt);
        } catch (optErr) {
          console.warn(
            `[Upload] Optimization fallback for ${file.filename}: ${optErr.message}`
          );
          totalOriginalBytes += origBytes;
          totalOptimizedBytes += origBytes;
        }
      }

      if (files.length > 0) {
        req._uploadOptimization = {
          originalBytes: totalOriginalBytes,
          optimizedBytes: totalOptimizedBytes,
          savedBytes: Math.max(0, totalOriginalBytes - totalOptimizedBytes),
          files: optimizedFilesMeta,
        };
      }

      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        res.status(400).json({
          error: `You can upload at most ${MAX_PRODUCT_IMAGES} images per item.`,
        });
        return;
      }
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Each uploaded image must be 5MB or smaller.' });
        return;
      }
      res.status(400).json({ error: err.message || 'Image upload failed.' });
      return;
    }

    res.status(err.status || 400).json({ error: err.message || 'Invalid image upload.' });
  });
}
