/**
 * @file backend/src/routes/auth.routes.js
 * @description Unified authentication routes (/api/auth) serving both Customers and Admin from the same login endpoint.
 */

import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { requireAuth, requireDatabase } from '../middleware/auth.middleware.js';
import { UserModel } from '../models/user.model.js';
import { createCaptchaChallenge, verifyCaptchaChallenge } from '../utils/captcha.util.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sendCaptchaError(res, reason) {
  if (reason === 'missing') {
    res.status(400).json({
      error: 'Please enter the 5-character security verification code.',
      code: 'CAPTCHA_REQUIRED',
      captchaRequired: true,
    });
    return;
  }
  if (reason === 'expired') {
    res.status(400).json({
      error: 'Security verification code expired. Please enter the new code.',
      code: 'CAPTCHA_EXPIRED',
      captchaRequired: true,
    });
    return;
  }
  res.status(400).json({
    error: 'Incorrect security verification code. Please try again.',
    code: 'CAPTCHA_INVALID',
    captchaRequired: true,
  });
}

/**
 * Issues a signed JWT containing user identity and role.
 * @param {{ id: string, email: string, name: string, role: string }} user - User payload.
 * @returns {string} Signed JWT token.
 */
function signAuthToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export const authRouter = Router();

authRouter.get('/captcha', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(createCaptchaChallenge({ theme: req.query.theme }));
});

authRouter.post('/register', requireDatabase, async (req, res, next) => {
  try {
    const rawName = req.body?.name;
    const rawEmail = req.body?.email;
    const rawPassword = req.body?.password;
    const rawPhone = req.body?.phone;

    if (
      typeof rawName !== 'string' ||
      typeof rawEmail !== 'string' ||
      typeof rawPassword !== 'string'
    ) {
      res.status(400).json({ error: 'Name, email, and password must be text values.' });
      return;
    }

    const name = rawName.trim();
    const email = rawEmail.trim().toLowerCase();
    const password = rawPassword;
    const phone = typeof rawPhone === 'string' ? rawPhone.trim() : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters long.' });
      return;
    }

    const existing = await UserModel.findOne({ email });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await UserModel.create({
      id: `usr-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      name,
      email,
      passwordHash,
      role: 'customer',
      provider: 'email',
      phone,
    });

    const user = created.toJSON();
    const token = signAuthToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', requireDatabase, async (req, res, next) => {
  try {
    const rawEmail = req.body?.email;
    const rawPassword = req.body?.password;

    if (typeof rawEmail !== 'string' || typeof rawPassword !== 'string') {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const email = rawEmail.trim().toLowerCase();
    const password = rawPassword;

    if (!EMAIL_PATTERN.test(email) || !password || password.length > 128) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const explicitCaptchaRequired =
      req.body?.portal === 'admin' || req.body?.requireCaptcha === true;
    const captchaId = req.body?.captchaId;
    const captchaAnswer = req.body?.captchaAnswer;
    let captchaAlreadyVerified = false;

    if (explicitCaptchaRequired) {
      const captchaCheck = verifyCaptchaChallenge(captchaId, captchaAnswer);
      if (!captchaCheck.ok) {
        sendCaptchaError(res, captchaCheck.reason);
        return;
      }
      captchaAlreadyVerified = true;
    }

    const userDoc = await UserModel.findOne({ email });
    if (!userDoc) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (userDoc.role === 'admin' && !captchaAlreadyVerified) {
      const adminCaptchaCheck = verifyCaptchaChallenge(captchaId, captchaAnswer);
      if (!adminCaptchaCheck.ok) {
        sendCaptchaError(res, adminCaptchaCheck.reason);
        return;
      }
    }

    const validPassword = await bcrypt.compare(password, userDoc.passwordHash);
    if (!validPassword) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = userDoc.toJSON();
    const token = signAuthToken(user);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireDatabase, requireAuth, (req, res) => {
  res.json({ user: req.user });
});

authRouter.get('/cart', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const userDoc = await UserModel.findOne({ id: req.user.id }).select('cartItems cartFreeGames');
    res.json({
      items: Array.isArray(userDoc?.cartItems) ? userDoc.cartItems : [],
      freeGames: Array.isArray(userDoc?.cartFreeGames) ? userDoc.cartFreeGames : [],
    });
  } catch (err) {
    next(err);
  }
});

authRouter.put('/cart', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const rawFreeGames = Array.isArray(req.body?.freeGames) ? req.body.freeGames : [];
    const cartItems = rawItems.slice(0, 50);
    const cartFreeGames = rawFreeGames.slice(0, 20);

    await UserModel.findOneAndUpdate(
      { id: req.user.id },
      { $set: { cartItems, cartFreeGames } },
      { new: true }
    );

    res.json({
      ok: true,
      items: cartItems,
      freeGames: cartFreeGames,
    });
  } catch (err) {
    next(err);
  }
});
