import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { getPool } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { createIpRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const registerRateLimiter = createIpRateLimiter({
  windowMs: env.rateLimit.authWindowMs,
  maxRequests: env.rateLimit.authMax,
  limitMessage: 'Too many registration attempts.',
});

const loginRateLimiter = createIpRateLimiter({
  windowMs: env.rateLimit.authWindowMs,
  maxRequests: env.rateLimit.authMax,
  limitMessage: 'Too many login attempts.',
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;

function signAccessToken(user) {
  if (!env.jwt.configured) {
    const err = new Error('JWT authentication is not configured on the server.');
    err.status = 503;
    throw err;
  }

  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
      name: user.name,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

router.post('/register', registerRateLimiter, async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Name must be between 2 and 100 characters.',
      });
    }

    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!EMAIL_REGEX.test(normalizedEmail) || normalizedEmail.length > 255) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Please enter a valid email address.',
      });
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Password must be between 8 and 128 characters.',
      });
    }

    const pool = getPool();
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        error: 'ConflictError',
        message: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const trimmedName = name.trim();

    const [insertResult] = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [trimmedName, normalizedEmail, passwordHash]
    );

    const [createdRows] = await pool.query(
      'SELECT id, name, email, created_at FROM users WHERE id = ? LIMIT 1',
      [insertResult.insertId]
    );

    const userRow = createdRows[0];
    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      createdAt: userRow.created_at,
    };

    const token = signAccessToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'ConflictError',
        message: 'An account with this email already exists.',
      });
    }
    return next(err);
  }
});

router.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};

    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!EMAIL_REGEX.test(normalizedEmail) || typeof password !== 'string' || !password) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Email and password are required.',
      });
    }

    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT id, name, email, password_hash, created_at FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    if (!rows.length) {
      return res.status(401).json({
        error: 'AuthenticationError',
        message: 'Invalid email or password.',
      });
    }

    const userRow = rows[0];
    const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        error: 'AuthenticationError',
        message: 'Invalid email or password.',
      });
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      createdAt: userRow.created_at,
    };

    const token = signAccessToken(user);
    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
