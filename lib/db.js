import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is not configured');

const client = globalThis.__mongoClient || new MongoClient(uri);
if (process.env.NODE_ENV !== 'production') globalThis.__mongoClient = client;

export async function getDb() {
  if (!globalThis.__mongoConnect) globalThis.__mongoConnect = client.connect();
  await globalThis.__mongoConnect;
  return client.db(process.env.MONGODB_DB || 'human_or_bot');
}
