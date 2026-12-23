import mongoose from 'mongoose';
import { env } from './env';

interface CachedConnection {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

const globalWithMongoose = globalThis as typeof globalThis & {
  __mongooseCache?: CachedConnection;
};

const cached: CachedConnection = globalWithMongoose.__mongooseCache || {
  conn: null,
  promise: null,
};

globalWithMongoose.__mongooseCache = cached;

/**
 * Connects to MongoDB with connection caching so both long-running Node
 * servers and Vercel serverless functions reuse the same pool safely.
 */
export async function connectDb(): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose
      .connect(env.MONGODB_URI, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
      })
      .catch((err) => {
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

