import { MongoClient } from 'mongodb';

export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not configured');

  if (!globalThis.__mongoClient || globalThis.__mongoUri !== uri) {
    globalThis.__mongoClient = new MongoClient(uri);
    globalThis.__mongoUri = uri;
    globalThis.__mongoConnect = null;
  }
  if (!globalThis.__mongoConnect) {
    globalThis.__mongoConnect = globalThis.__mongoClient.connect().catch(error => {
      globalThis.__mongoConnect = null;
      throw error;
    });
  }
  await globalThis.__mongoConnect;
  return globalThis.__mongoClient.db(process.env.MONGODB_DB || 'human_or_bot');
}
