import { databaseFailure, getCurrentUser, fail } from '../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return fail(res, 405, 'Method not allowed.');
  try { return res.status(200).json({ user: await getCurrentUser(req) }); }
  catch (error) { console.error('Session lookup failed:', error.name || 'Error', error.code || ''); return fail(res, 500, databaseFailure(error, 'Could not check the session.')); }
}
