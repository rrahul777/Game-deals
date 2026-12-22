/**
 * @file backend/src/utils/image-optimizer.util.js
 * @description Shared Sharp-based WebP image optimizer and SSRF-hardened remote image fetcher for Admin uploads and pasted URLs.
 */

import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isServerlessRuntime = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NOW_REGION
);
const defaultUploadsDir = isServerlessRuntime
  ? path.join(os.tmpdir(), 'gamedeals-uploads')
  : path.resolve(__dirname, '..', '..', 'uploads');
const defaultOptimizedDir = path.join(defaultUploadsDir, 'optimized');

const MAX_REMOTE_DOWNLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const REMOTE_FETCH_TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;

const BLOCKED_HOSTNAMES = new Set(['localhost', 'ip6-localhost', 'ip6-loopback']);
const CLIENT_ORIGIN_HOSTS = new Set(
  env.clientOrigins
    .map((origin) => {
      try {
        return new URL(origin).hostname.replace(/^\[|\]$/g, '').toLowerCase();
      } catch {
        return '';
      }
    })
    .filter(Boolean)
);

function isLoopbackHost(hostname) {
  const clean = String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase();
  return clean === 'localhost' || clean === '127.0.0.1' || clean === '::1';
}

function isLocalMediaPath(pathname) {
  return pathname.startsWith('/images/') || pathname.startsWith('/uploads/');
}

function isPrivateOrReservedIpv4(ip) {
  const parts = String(ip).split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function expandIpv6Words(ip) {
  const clean = String(ip).split('%')[0].toLowerCase();
  const [leftRaw, rightRaw] = clean.split('::');
  if (clean.split('::').length > 2) return null;

  const parseSegmentList = (part) => {
    if (!part) return [];
    const tokens = part.split(':');
    const words = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        if (i !== tokens.length - 1) return null;
        const octets = tok.split('.').map(Number);
        if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
          return null;
        }
        words.push((octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        words.push(parseInt(tok, 16));
      }
    }
    return words;
  };

  const left = parseSegmentList(leftRaw);
  const right = rightRaw !== undefined ? parseSegmentList(rightRaw) : [];
  if (!left || !right) return null;

  if (rightRaw === undefined) {
    return left.length === 8 ? left : null;
  }

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array(missing).fill(0), ...right];
}

function isPrivateOrReservedIp(rawIp) {
  const clean = String(rawIp || '')
    .replace(/^\[|\]$/g, '')
    .split('%')[0]
    .trim();
  const ipVersion = net.isIP(clean);
  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(clean);
  }
  if (ipVersion !== 6) {
    return true;
  }

  const words = expandIpv6Words(clean);
  if (!words) return true;

  // Unspecified :: or Loopback ::1
  const firstSevenZero = words.slice(0, 7).every((w) => w === 0);
  if (firstSevenZero && (words[7] === 0 || words[7] === 1)) {
    return true;
  }

  // IPv4-mapped (::ffff:0:0/96) or IPv4-compatible (::/96)
  if (
    words.slice(0, 5).every((w) => w === 0) &&
    (words[5] === 0xffff || words[5] === 0x0000)
  ) {
    const ipv4 = [
      (words[6] >> 8) & 0xff,
      words[6] & 0xff,
      (words[7] >> 8) & 0xff,
      words[7] & 0xff,
    ].join('.');
    return isPrivateOrReservedIpv4(ipv4);
  }

  // Unique local fc00::/7
  if ((words[0] & 0xfe00) === 0xfc00) return true;
  // Link-local fe80::/10
  if ((words[0] & 0xffc0) === 0xfe80) return true;
  // Multicast ff00::/8
  if ((words[0] & 0xff00) === 0xff00) return true;

  return false;
}

function createSsrfError(message) {
  const err = new Error(message);
  err.status = 400;
  err.code = 'UNSAFE_IMAGE_URL';
  return err;
}

function assertSafeRemoteSyntax(parsedUrl) {
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw createSsrfError('Only http(s) image URLs are allowed.');
  }

  const host = parsedUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !host ||
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw createSsrfError('Blocked local or internal image URL.');
  }

  if (net.isIP(host) !== 0 && isPrivateOrReservedIp(host)) {
    throw createSsrfError('Blocked private, loopback, or link-local IP image URL.');
  }

  return host;
}

function looksLikeSvg(filePathOrBuffer, options = {}) {
  if (String(options.mimeType || '').toLowerCase().includes('svg')) return true;
  if (
    typeof filePathOrBuffer === 'string' &&
    path.extname(filePathOrBuffer).toLowerCase() === '.svg'
  ) {
    return true;
  }
  if (options.originalFilename && path.extname(options.originalFilename).toLowerCase() === '.svg') {
    return true;
  }
  if (Buffer.isBuffer(filePathOrBuffer)) {
    const head = filePathOrBuffer.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
    return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
  }
  return false;
}

function normalizeUrlBase(urlBase) {
  const base = String(urlBase || '/uploads/optimized').trim() || '/uploads/optimized';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

/**
 * Optimizes an uploaded image file path or Buffer into a balanced WebP asset (leaving SVGs untouched).
 * @param {string|Buffer} filePathOrBuffer - Source file path on disk or raw image Buffer.
 * @param {object} [options={}] - Optimization target options.
 * @param {string} [options.targetDir] - Output directory path.
 * @param {string} [options.urlBase='/uploads/optimized'] - Public URL prefix for the output file.
 * @param {'product'|'brand'|'game'|string} [options.kind='product'] - Entity type controlling max dimensions (brand=600px, others=1000px).
 * @param {string} [options.filenamePrefix='img'] - Filename prefix when input is a Buffer.
 * @param {string} [options.originalFilename] - Original upload filename if available.
 * @param {string} [options.mimeType] - Optional MIME type hint.
 * @param {number} [options.maxDimension] - Optional explicit max width/height override.
 * @returns {Promise<{ url: string, filename: string, originalBytes: number, optimizedBytes: number, width: number|null, height: number|null }>} Optimization result.
 */
export async function optimizeUploadedImage(filePathOrBuffer, options = {}) {
  const isPathInput = typeof filePathOrBuffer === 'string';
  const inputBuffer = isPathInput ? await fs.readFile(filePathOrBuffer) : filePathOrBuffer;
  if (!Buffer.isBuffer(inputBuffer)) {
    throw new Error('optimizeUploadedImage requires a file path or Buffer.');
  }

  const originalBytes = inputBuffer.length;
  const targetDir =
    options.targetDir || (isPathInput ? path.dirname(filePathOrBuffer) : defaultOptimizedDir);
  await fs.mkdir(targetDir, { recursive: true });
  const urlBase = normalizeUrlBase(options.urlBase);
  const prefix = options.filenamePrefix || (options.kind === 'brand' ? 'brand-logo' : 'img');

  if (looksLikeSvg(filePathOrBuffer, options)) {
    let filename = isPathInput
      ? path.basename(filePathOrBuffer)
      : `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.svg`;
    if (!filename.toLowerCase().endsWith('.svg')) {
      filename = `${path.parse(filename).name}.svg`;
    }
    const outPath = path.join(targetDir, filename);
    if (!isPathInput || path.resolve(filePathOrBuffer) !== path.resolve(outPath)) {
      await fs.writeFile(outPath, inputBuffer);
      if (isPathInput) {
        await fs.rm(filePathOrBuffer, { force: true });
      }
    }
    return {
      url: `${urlBase}/${filename}`,
      filename,
      originalBytes,
      optimizedBytes: originalBytes,
      width: null,
      height: null,
    };
  }

  const maxDim =
    Number(options.maxDimension) > 0
      ? Number(options.maxDimension)
      : options.kind === 'brand'
        ? 600
        : 1000;

  const { data, info } = await sharp(inputBuffer)
    .rotate()
    .resize({
      width: maxDim,
      height: maxDim,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({
      quality: 82,
      effort: 5,
      alphaQuality: 90,
    })
    .toBuffer({ resolveWithObject: true });

  const baseName = isPathInput
    ? path.parse(filePathOrBuffer).name
    : `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const filename = `${baseName}.webp`;
  const outputPath = path.join(targetDir, filename);

  await fs.writeFile(outputPath, data);

  if (isPathInput && path.resolve(filePathOrBuffer) !== path.resolve(outputPath)) {
    await fs.rm(filePathOrBuffer, { force: true });
  }

  return {
    url: `${urlBase}/${filename}`,
    filename,
    originalBytes,
    optimizedBytes: data.length,
    width: info.width || null,
    height: info.height || null,
  };
}

async function readResponseWithSizeCap(response, maxBytes) {
  const contentLength = Number(response.headers.get('content-length'));
  if (!Number.isNaN(contentLength) && contentLength > maxBytes) {
    throw new Error(`Remote image exceeds ${Math.round(maxBytes / (1024 * 1024))}MB limit.`);
  }

  if (!response.body || typeof response.body.getReader !== 'function') {
    const ab = await response.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new Error(`Remote image exceeds ${Math.round(maxBytes / (1024 * 1024))}MB limit.`);
    }
    return Buffer.from(ab);
  }

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`Remote image exceeds ${Math.round(maxBytes / (1024 * 1024))}MB limit.`);
      }
      chunks.push(Buffer.from(value));
    }
  }

  return Buffer.concat(chunks, total);
}

/**
 * Validates, downloads, and WebP-optimizes an external image URL into `/uploads/optimized/`,
 * skipping local paths, SVGs, and `NODE_ENV === 'test'` remote fetches while blocking SSRF targets.
 * @param {string} rawUrl - Raw pasted image URL or local `/images|/uploads` path.
 * @param {object} [options={}] - Import options.
 * @param {'product'|'brand'|'game'} [options.kind='product'] - Entity type controlling resize dimensions.
 * @param {string} [options.requestHost=''] - Incoming request `Host` header for same-host detection.
 * @returns {Promise<string>} Local `/uploads/...` URL or unchanged safe URL.
 */
export async function importAndOptimizeImageUrl(rawUrl, options = {}) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/')
  ) {
    return trimmed;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw createSsrfError('Invalid image URL format.');
  }

  const reqHostname = String(options.requestHost || '')
    .replace(/^\[([^\]]+)\](?::\d+)?$/, '$1')
    .split(':')[0]
    .toLowerCase();
  const parsedHostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();

  const isSameHostLocalMedia =
    isLocalMediaPath(parsed.pathname) &&
    ((reqHostname &&
      (parsedHostname === reqHostname ||
        (isLoopbackHost(parsedHostname) && isLoopbackHost(reqHostname)))) ||
      CLIENT_ORIGIN_HOSTS.has(parsedHostname));

  if (isSameHostLocalMedia) {
    return trimmed;
  }

  assertSafeRemoteSyntax(parsed);

  if (process.env.NODE_ENV === 'test') {
    return parsed.toString();
  }

  let currentUrl = parsed.toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const hopUrl = new URL(currentUrl);
    const host = assertSafeRemoteSyntax(hopUrl);

    if (net.isIP(host) === 0) {
      let records;
      try {
        records = await dns.lookup(host, { all: true });
      } catch (dnsErr) {
        console.warn(`[ImageOptimizer] DNS lookup failed for ${host}: ${dnsErr.message}`);
        return trimmed;
      }

      if (!Array.isArray(records) || records.length === 0) {
        console.warn(`[ImageOptimizer] No DNS records resolved for ${host}`);
        return trimmed;
      }

      for (const rec of records) {
        if (isPrivateOrReservedIp(rec.address)) {
          throw createSsrfError('Blocked remote image URL resolving to private/internal IP.');
        }
      }
    }

    let response;
    try {
      response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(REMOTE_FETCH_TIMEOUT_MS),
        headers: {
          Accept: 'image/*',
          'User-Agent': 'GameDeals-ImageOptimizer/1.0',
        },
      });
    } catch (fetchErr) {
      console.warn(`[ImageOptimizer] Could not fetch remote image (${currentUrl}): ${fetchErr.message}`);
      return trimmed;
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      response.body?.cancel?.().catch(() => {});
      if (!location || hop >= MAX_REDIRECTS) {
        console.warn(`[ImageOptimizer] Too many or empty redirects for ${currentUrl}`);
        return trimmed;
      }
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    if (!response.ok) {
      console.warn(
        `[ImageOptimizer] Remote image returned HTTP ${response.status} for ${currentUrl}`
      );
      return trimmed;
    }

    const contentType = String(response.headers.get('content-type') || '')
      .split(';')[0]
      .trim()
      .toLowerCase();

    if (!contentType.startsWith('image/')) {
      console.warn(
        `[ImageOptimizer] Ignoring non-image Content-Type "${contentType || 'unknown'}" for ${currentUrl}`
      );
      return trimmed;
    }

    if (contentType === 'image/svg+xml') {
      response.body?.cancel?.().catch(() => {});
      return trimmed;
    }

    if (isServerlessRuntime) {
      response.body?.cancel?.().catch(() => {});
      return currentUrl;
    }

    try {
      const buffer = await readResponseWithSizeCap(response, MAX_REMOTE_DOWNLOAD_BYTES);
      if (looksLikeSvg(buffer, { mimeType: contentType })) {
        return trimmed;
      }
      const optimized = await optimizeUploadedImage(buffer, {
        targetDir: defaultOptimizedDir,
        urlBase: '/uploads/optimized',
        kind: options.kind || 'product',
        filenamePrefix: options.kind || 'remote',
        mimeType: contentType,
      });
      return optimized.url;
    } catch (optErr) {
      console.warn(`[ImageOptimizer] Remote optimization fallback for ${currentUrl}: ${optErr.message}`);
      return trimmed;
    }
  }

  return trimmed;
}
