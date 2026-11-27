import { getDb } from '../../lib/db.js';
import { createSession, databaseFailure, fail, hashPassword, verifyPassword } from '../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return fail(res, 400, 'Enter your Gmail and game password.');
  try {
    const db = await getDb();
    const user = await db.collection('users').findOne({ email });
    // Perform a hash operation on unknown email too, avoiding a fast account-existence timing check.
    const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyPassword(password, await hashPassword('invalid-login-check'));
    if (!user || !ok) return fail(res, 401, 'Wrong Gmail or game password.');
    await createSession(res, user._id);
    return res.status(200).json({ user: { id: user._id.toString(), username: user.username } });
  } catch (error) {
    console.error('Login failed:', error.name || 'Error', error.code || '');
    return fail(res, 500, databaseFailure(error, 'Could not log in. Please try again.'));
  }
}
