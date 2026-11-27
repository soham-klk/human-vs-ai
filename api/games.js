import { ObjectId } from 'mongodb';
import { getDb } from '../lib/db.js';
import { databaseFailure, fail, getCurrentUser } from '../lib/auth.js';

const modes = new Set(['human', 'pattern', 'captcha', 'trap', 'mixed']);
export default async function handler(req, res) {
  try {
    const db = await getDb();
    if (req.method === 'POST') {
      const user = await getCurrentUser(req);
      if (!user) return fail(res, 401, 'Log in to save your score.');
      const { mode, score, correct, wrong, accuracy, durationSeconds } = req.body || {};
      if (!modes.has(mode) || !Number.isInteger(score) || score < 0 || !Number.isInteger(correct) || correct < 0 || !Number.isInteger(wrong) || wrong < 0 || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100 || !Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > 90 || correct + wrong === 0) {
        return fail(res, 400, 'Invalid game result.');
      }
      await db.collection('games').insertOne({ userId: new ObjectId(user.id), mode, score, correct, wrong, accuracy, durationSeconds, playedAt: new Date() });
      return res.status(201).json({ ok: true });
    }
    if (req.method === 'GET') {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
      const rows = await db.collection('games').aggregate([
        { $sort: { score: -1, playedAt: 1 } },
        { $group: { _id: '$userId', best: { $first: '$$ROOT' } } },
        { $sort: { 'best.score': -1, 'best.playedAt': 1 } },
        { $limit: limit },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $unwind: '$user' },
        { $project: { _id: 0, username: '$user.username', score: '$best.score', acc: '$best.accuracy', time: '$best.durationSeconds', mode: '$best.mode' } }
      ]).toArray();
      return res.status(200).json({ leaderboard: rows });
    }
    return fail(res, 405, 'Method not allowed.');
  } catch (error) { console.error('Games request failed:', error.name || 'Error', error.code || ''); return fail(res, 500, databaseFailure(error, 'Could not load or save game data.')); }
}
