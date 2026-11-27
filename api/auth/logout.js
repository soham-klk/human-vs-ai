import { clearSessionCookie, destroySession, fail } from '../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');
  try { await destroySession(req); clearSessionCookie(res); return res.status(200).json({ ok: true }); }
  catch (error) { console.error('Logout failed:', error.message); clearSessionCookie(res); return fail(res, 500, 'Could not log out cleanly.'); }
}
