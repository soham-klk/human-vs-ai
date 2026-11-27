import 'dotenv/config';
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || 'human_or_bot';

if (!uri) {
  console.error('Missing MONGODB_URI. Configure it in the server environment before initializing the database.');
  process.exit(1);
}

const definitions = {
  users: {
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['email', 'username', 'passwordHash', 'createdAt'],
        properties: {
          email: { bsonType: 'string', description: 'Normalized email address' },
          username: { bsonType: 'string', minLength: 3, maxLength: 16 },
          passwordHash: { bsonType: 'string', description: 'Password hash only; never store plaintext passwords' },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' }
        }
      }
    },
    indexes: [
      { key: { email: 1 }, unique: true, name: 'users_email_unique' },
      { key: { username: 1 }, unique: true, name: 'users_username_unique', collation: { locale: 'en', strength: 2 } }
    ]
  },
  sessions: {
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['tokenHash', 'userId', 'createdAt', 'lastSeenAt', 'expiresAt'],
        properties: {
          tokenHash: { bsonType: 'string' },
          userId: { bsonType: 'objectId' },
          createdAt: { bsonType: 'date' },
          lastSeenAt: { bsonType: 'date' },
          expiresAt: { bsonType: 'date' }
        }
      }
    },
    indexes: [
      { key: { tokenHash: 1 }, unique: true, name: 'sessions_token_hash_unique' },
      { key: { userId: 1, expiresAt: 1 }, name: 'sessions_user_expiry' },
      { key: { expiresAt: 1 }, expireAfterSeconds: 0, name: 'sessions_expiry_ttl' }
    ]
  },
  games: {
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['userId', 'mode', 'score', 'correct', 'wrong', 'accuracy', 'durationSeconds', 'playedAt'],
        properties: {
          userId: { bsonType: 'objectId' },
          mode: { enum: ['human', 'pattern', 'captcha', 'trap', 'mixed'] },
          score: { bsonType: ['int', 'long', 'double'], minimum: 0 },
          correct: { bsonType: ['int', 'long'], minimum: 0 },
          wrong: { bsonType: ['int', 'long'], minimum: 0 },
          accuracy: { bsonType: ['int', 'long', 'double'], minimum: 0, maximum: 100 },
          durationSeconds: { bsonType: ['int', 'long'], minimum: 0 },
          playedAt: { bsonType: 'date' }
        }
      }
    },
    indexes: [
      { key: { userId: 1, playedAt: -1 }, name: 'games_user_recent' },
      { key: { score: -1, playedAt: 1 }, name: 'games_leaderboard' },
      { key: { playedAt: -1 }, name: 'games_recent' }
    ]
  }
};

const client = new MongoClient(uri);

try {
  await client.connect();
  const db = client.db(databaseName);
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(x => x.name));

  for (const [name, definition] of Object.entries(definitions)) {
    if (!existing.has(name)) {
      await db.createCollection(name, { validator: definition.validator, validationLevel: 'strict' });
      console.log(`Created collection: ${name}`);
    }
    await db.collection(name).createIndexes(definition.indexes);
    console.log(`Ensured indexes: ${name}`);
  }

  console.log(`Database ready: ${databaseName}`);
} catch (error) {
  console.error('Database initialization failed:', error.message);
  process.exitCode = 1;
} finally {
  await client.close();
}
