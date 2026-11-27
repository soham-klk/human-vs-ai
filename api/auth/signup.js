import { getDb } from '../../lib/db.js';
import { createSession, databaseFailure, fail, hashPassword } from '../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');
  const email = String(req.body?.email || '').trim().toLowerCase();
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!/^[a-z0-9._+-]+@gmail\.com$/.test(email)) return fail(res, 400, 'Use a Gmail address ending in @gmail.com.');
  if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) return fail(res, 400, 'Username must be 3–16 letters, numbers, or underscores.');
  if (password.length < 6 || password.length > 128) return fail(res, 400, 'Password must be at least 6 characters.');
  try {
    const db = await getDb();
    const now = new Date();
    const user = { email, username, passwordHash: await hashPassword(password), createdAt: now, updatedAt: now };
    const result = await db.collection('users').insertOne(user);
    await createSession(res, result.insertedId);
    return res.status(201).json({ user: { id: result.insertedId.toString(), username } });
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, error.keyPattern?.email ? 'This Gmail is already registered. Log in instead.' : 'Username already taken. Choose another.');
    console.error('Signup failed:', error.name || 'Error', error.code || '');
    return fail(res, 500, databaseFailure(error, 'Could not create the account. Please try again.'));
  }
}
