import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

let fallbackSecret = null;

export function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || '').trim();
  if (configured) return configured;

  if (!fallbackSecret) {
    console.warn('[auth] JWT_SECRET is not set. Using an ephemeral secret for this process.');
    fallbackSecret = crypto.randomBytes(32).toString('hex');
  }
  return fallbackSecret;
}

export function signAuthToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export async function requireAuth(req, res, next) {
  const authHeader = String(req.headers.authorization || '');
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ message: 'Authentication required.' });
    return;
  }

  let decoded;
  try {
    decoded = jwt.verify(match[1], getJwtSecret());
  } catch {
    res.status(401).json({ message: 'Invalid or expired session token.' });
    return;
  }

  const user = await User.findById(decoded.sub).select('-passwordHash');
  if (!user) {
    res.status(401).json({ message: 'User account not found.' });
    return;
  }

  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ message: 'Admin access required.' });
    return;
  }
  next();
}
