import mongoose from 'mongoose';
import { env } from './env';

interface CachedConnection {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  listenersBound?: boolean;
  shutdownBound?: boolean;
}

const globalWithMongoose = globalThis as typeof globalThis & {
  __mongooseCache?: CachedConnection;
};

const cached: CachedConnection = globalWithMongoose.__mongooseCache || {
  conn: null,
  promise: null,
};

globalWithMongoose.__mongooseCache = cached;

function bindConnectionListeners() {
  if (!cached.listenersBound) {
    cached.listenersBound = true;
    mongoose.connection.on('disconnected', () => {
      cached.conn = null;
      cached.promise = null;
    });
    mongoose.connection.on('close', () => {
      cached.conn = null;
      cached.promise = null;
    });
    mongoose.connection.on('error', () => {
      if (mongoose.connection.readyState !== 1) {
        cached.conn = null;
        cached.promise = null;
      }
    });
  }

  if (env.IS_VERCEL && !cached.shutdownBound) {
    cached.shutdownBound = true;
    process.once('SIGTERM', () => {
      void closeDb().catch(() => {});
    });
  }
}

/**
 * Connects to MongoDB with bounded pooling and lifecycle recovery so Vercel
 * serverless instances and long-running Node servers stay well below Atlas M0
 * connection ceilings.
 */
export async function connectDb(): Promise<typeof mongoose> {
  bindConnectionListeners();

  const readyState = mongoose.connection.readyState;
  if (cached.conn && readyState === 1) {
    return cached.conn;
  }

  // Clear stale cached state if the socket dropped after an earlier connect.
  if (readyState === 0 || readyState === 3) {
    cached.conn = null;
    if (readyState === 0) {
      cached.promise = null;
    }
  }

  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    mongoose.set('autoIndex', env.NODE_ENV !== 'production');

    cached.promise = mongoose
      .connect(env.MONGODB_URI, {
        maxPoolSize: Math.max(1, env.MONGODB_MAX_POOL_SIZE),
        minPoolSize: 0,
        maxConnecting: 2,
        maxIdleTimeMS: Math.max(5000, env.MONGODB_MAX_IDLE_MS),
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        socketTimeoutMS: 20000,
        waitQueueTimeoutMS: 10000,
        heartbeatFrequencyMS: 10000,
      })
      .then((conn) => {
        cached.conn = conn;
        return conn;
      })
      .catch((err) => {
        cached.conn = null;
        cached.promise = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

export async function closeDb(): Promise<void> {
  cached.conn = null;
  cached.promise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getDbPoolDiagnostics() {
  return {
    readyState: mongoose.connection.readyState,
    configuredMaxPoolSize: Math.max(1, env.MONGODB_MAX_POOL_SIZE),
    configuredMaxIdleTimeMS: Math.max(5000, env.MONGODB_MAX_IDLE_MS),
  };
}
