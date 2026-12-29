interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 250;
const store = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

function evictIfNeeded(incomingKey: string) {
  if (store.has(incomingKey) || store.size < MAX_CACHE_ENTRIES) return;
  const oldestKey = store.keys().next().value;
  if (oldestKey !== undefined) {
    store.delete(oldestKey);
  }
}

export const ttlCache = {
  async getOrSet<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const hit = store.get(key);
    if (hit && hit.expiresAt > now) {
      return hit.value as T;
    }

    const pending = inFlight.get(key);
    if (pending) {
      return pending as Promise<T>;
    }

    const promise = loader()
      .then((value) => {
        evictIfNeeded(key);
        store.set(key, { value, expiresAt: Date.now() + ttlMs });
        return value;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    return promise;
  },

  invalidate(keyOrPrefix: string) {
    for (const key of Array.from(store.keys())) {
      if (key === keyOrPrefix || key.startsWith(keyOrPrefix)) {
        store.delete(key);
      }
    }
    for (const key of Array.from(inFlight.keys())) {
      if (key === keyOrPrefix || key.startsWith(keyOrPrefix)) {
        inFlight.delete(key);
      }
    }
  },

  clear() {
    store.clear();
    inFlight.clear();
  },
};

