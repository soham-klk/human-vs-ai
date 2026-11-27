import { getDb } from '../../lib/db.js';
import { fail } from '../../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return fail(res, 405, 'Method not allowed.');
  const username = String(req.query.username || '').trim();
  if (username.length < 3 || username.length > 16) return res.status(200).json({ taken: false });
  try {
    const taken = await (await getDb()).collection('users').findOne({ username: { $regex: `^${username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }, { projection: { _id: 1 } });
    return res.status(200).json({ taken: !!taken });
  } catch (error) { console.error('Username check failed:', error.message); return fail(res, 500, 'Could not check the username.'); }
}
