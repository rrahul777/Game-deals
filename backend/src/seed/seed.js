/**
 * @file backend/src/seed/seed.js
 * @description Idempotent MongoDB Atlas seeder importing initial catalog JSON data, free game tiers, sample order, and Admin user.
 */

import bcrypt from 'bcryptjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { BrandModel } from '../models/brand.model.js';
import { CategoryModel } from '../models/category.model.js';
import { FreeGameModel } from '../models/free-game.model.js';
import { OrderModel } from '../models/order.model.js';
import { ProductModel } from '../models/product.model.js';
import { PromoConfigModel } from '../models/promo-config.model.js';
import { UserModel } from '../models/user.model.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDataDir = path.resolve(__dirname, '..', '..', '..', 'frontend', 'src', 'data');
const localSeedDataDir = path.resolve(__dirname, 'data');

async function readJsonFile(filename) {
  for (const dir of [frontendDataDir, localSeedDataDir]) {
    const candidate = path.join(dir, filename);
    try {
      const raw = await fs.readFile(candidate, 'utf8');
      return JSON.parse(raw);
    } catch (err) {
      if (err?.code !== 'ENOENT') throw err;
    }
  }
  throw new Error(`Seed data file not found: ${filename}`);
}

/**
 * Seeds brands, categories, products, free games, promo config, admin user, and sample order when missing.
 * @param {{ forceCatalogOverwrite?: boolean }} [options={}] - Optional seed behavior.
 * @returns {Promise<{ seeded: boolean, counts: Record<string, number> }>} Seed summary.
 */
export async function seedDatabase({ forceCatalogOverwrite = false } = {}) {
  const [brands, categories, products, freeGamesData] = await Promise.all([
    readJsonFile('brands.data.json'),
    readJsonFile('categories.data.json'),
    readJsonFile('products.data.json'),
    readJsonFile('freeGames.data.json'),
  ]);

  if (forceCatalogOverwrite || (await BrandModel.countDocuments()) === 0) {
    for (const brand of brands) {
      await BrandModel.findOneAndUpdate(
        { id: brand.id },
        { $setOnInsert: brand },
        { upsert: true, new: true }
      );
    }
  }

  if (forceCatalogOverwrite || (await CategoryModel.countDocuments()) === 0) {
    for (const category of categories) {
      await CategoryModel.findOneAndUpdate(
        { id: category.id },
        { $setOnInsert: category },
        { upsert: true, new: true }
      );
    }
  }

  if (forceCatalogOverwrite || (await ProductModel.countDocuments()) === 0) {
    for (const prod of products) {
      await ProductModel.findOneAndUpdate(
        { id: prod.id },
        {
          $setOnInsert: {
            ...prod,
            inStock: Number(prod.stock) > 0,
          },
        },
        { upsert: true, new: true }
      );
    }
  }

  if (forceCatalogOverwrite || (await PromoConfigModel.countDocuments()) === 0) {
    await PromoConfigModel.findOneAndUpdate(
      { key: 'free-games' },
      { $set: { key: 'free-games', tiers: freeGamesData.tiers || [] } },
      { upsert: true, new: true }
    );
  }

  if (forceCatalogOverwrite || (await FreeGameModel.countDocuments()) === 0) {
    for (const game of freeGamesData.games || []) {
      await FreeGameModel.findOneAndUpdate(
        { id: game.id },
        { $setOnInsert: { ...game, active: true } },
        { upsert: true, new: true }
      );
    }
  }

  // Ensure initial Admin account exists and matches configured environment credentials
  const adminEmail = env.adminSeed.email;
  const adminPasswordHash = await bcrypt.hash(env.adminSeed.password, 12);
  const existingAdmin = await UserModel.findOne({
    $or: [{ id: 'usr-admin-seed' }, { email: adminEmail }],
  });
  if (!existingAdmin) {
    await UserModel.create({
      id: 'usr-admin-seed',
      name: env.adminSeed.name,
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: 'admin',
      provider: 'email',
    });
    console.log(`[Seed] Created Admin account: ${adminEmail}`);
  } else {
    existingAdmin.name = env.adminSeed.name;
    existingAdmin.email = adminEmail;
    existingAdmin.passwordHash = adminPasswordHash;
    existingAdmin.role = 'admin';
    await existingAdmin.save();
    console.log(`[Seed] Synced Admin account: ${adminEmail}`);
  }

  const counts = {
    brands: await BrandModel.countDocuments(),
    categories: await CategoryModel.countDocuments(),
    products: await ProductModel.countDocuments(),
    freeGames: await FreeGameModel.countDocuments(),
    orders: await OrderModel.countDocuments(),
    users: await UserModel.countDocuments(),
  };

  return { seeded: true, counts };
}

// Run standalone CLI execution when invoked directly
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  connectDatabase()
    .then(async (connected) => {
      if (!connected) {
        process.exitCode = 1;
        return;
      }
      const result = await seedDatabase();
      console.log('[Seed] Completed:', result.counts);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
