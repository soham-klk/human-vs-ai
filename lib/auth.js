import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { getDb } from './db.js';

const scrypt = promisify(scryptCallback);
const COOKIE = 'hob_session';
const SESSION_MS = 1000 * 60 * 60 * 24 * 30;

export const hashToken = value => createHash('sha256').update(value).digest('hex');
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}
export async function verifyPassword(password, encoded) {
  const [kind, salt, expectedHex] = String(encoded || '').split('$');
  if (kind !== 'scrypt' || !salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = await scrypt(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function cookieOptions(maxAge) {
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}
export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; ${cookieOptions(0)}`);
}
export function readCookie(req) {
  const raw = req.headers.cookie || '';
  const item = raw.split(';').map(x => x.trim()).find(x => x.startsWith(`${COOKIE}=`));
  return item ? decodeURIComponent(item.slice(COOKIE.length + 1)) : null;
}
export async function createSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_MS);
  const db = await getDb();
  await db.collection('sessions').insertOne({ tokenHash: hashToken(token), userId, createdAt: now, lastSeenAt: now, expiresAt });
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; ${cookieOptions(60 * 60 * 24 * 30)}`);
}
export async function getCurrentUser(req, touch = true) {
  const token = readCookie(req);
  if (!token) return null;
  const db = await getDb();
  const session = await db.collection('sessions').findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  if (touch) await db.collection('sessions').updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date() } });
  const user = await db.collection('users').findOne({ _id: session.userId }, { projection: { username: 1 } });
  return user ? { id: user._id.toString(), username: user.username } : null;
}
export async function destroySession(req) {
  const token = readCookie(req);
  if (!token) return;
  const db = await getDb();
  await db.collection('sessions').deleteOne({ tokenHash: hashToken(token) });
}
export function fail(res, status, message) { return res.status(status).json({ error: message }); }
export function databaseFailure(error, fallback) {
  const details = `${error?.name || ''} ${error?.message || ''}`;
  if (details.includes('MONGODB_URI is not configured')) {
    return 'Database is not configured for this deployment. Add MONGODB_URI to the Vercel environment variables, then redeploy.';
  }
  if (/MongoServerSelectionError|MongoNetworkError|querySrv|ETIMEOUT|ENOTFOUND|Authentication failed|bad auth/i.test(details)) {
    return 'Could not connect to MongoDB. Check the Vercel MONGODB_URI and Atlas Network Access settings.';
  }
  return fallback;
}
