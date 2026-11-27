import { getDb } from '../lib/db.js';
import { databaseFailure, fail } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return fail(res, 405, 'Method not allowed.');
  try {
    const db = await getDb();
    const [players, games, top] = await Promise.all([
      db.collection('users').countDocuments(),
      db.collection('games').countDocuments(),
      db.collection('games').aggregate([
        { $sort: { score: -1, playedAt: 1 } }, { $limit: 1 },
        { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } }, { $unwind: '$user' },
        { $project: { _id: 0, username: '$user.username', score: 1 } }
      ]).next()
    ]);
    return res.status(200).json({ players, games, top: top || null });
  } catch (error) { console.error('Stats request failed:', error.name || 'Error', error.code || ''); return fail(res, 500, databaseFailure(error, 'Could not load game stats.')); }
}
