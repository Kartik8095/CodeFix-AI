import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getPool } from '../config/db.js';

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') {
    return { provided: false, token: null };
  }

  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return { provided: true, token: null };
  }

  return { provided: true, token: token.trim() };
}

async function resolveUserFromToken(token) {
  if (!env.jwt.configured) {
    const err = new Error('JWT authentication is not configured on the server.');
    err.status = 503;
    throw err;
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwt.secret);
  } catch {
    const err = new Error('Invalid or expired authentication token.');
    err.status = 401;
    throw err;
  }

  const userId = Number(decoded?.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    const err = new Error('Invalid authentication token payload.');
    err.status = 401;
    throw err;
  }

  const pool = getPool();
  const [rows] = await pool.query(
    'SELECT id, name, email, created_at FROM users WHERE id = ? LIMIT 1',
    [userId]
  );

  if (!rows.length) {
    const err = new Error('User account for this token no longer exists.');
    err.status = 401;
    throw err;
  }

  const row = rows[0];
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
  };
}

export async function requireAuth(req, _res, next) {
  try {
    const { provided, token } = extractBearerToken(req);
    if (!provided || !token) {
      const err = new Error('Authentication token is required.');
      err.status = 401;
      throw err;
    }

    req.user = await resolveUserFromToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const { provided, token } = extractBearerToken(req);
    if (!provided) {
      req.user = null;
      return next();
    }

    if (!token) {
      const err = new Error('Malformed Authorization header. Expected Bearer token.');
      err.status = 401;
      throw err;
    }

    req.user = await resolveUserFromToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}
