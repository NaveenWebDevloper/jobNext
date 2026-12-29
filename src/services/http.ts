const TOKEN_KEY = 'jobznext_token';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

let refreshInFlight: Promise<string | null> | null = null;
const inFlightGets = new Map<string, Promise<unknown>>();

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        setAuthToken(null);
        return null;
      }
      const data = await res.json();
      if (data?.token) {
        setAuthToken(data.token);
        return String(data.token);
      }
      setAuthToken(null);
      return null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

async function executeApiRequest<T>(
  path: string,
  options: RequestInit = {},
  _retried = false
): Promise<T> {
  const token = getAuthToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const url = path.startsWith('/api') ? path : `/api/v1${path}`;
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (
    res.status === 401 &&
    !_retried &&
    !path.includes('/auth/refresh') &&
    !path.includes('/auth/login')
  ) {
    const refreshedToken = await tryRefreshAccessToken();
    if (refreshedToken) {
      return executeApiRequest<T>(path, options, true);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const snippet = (await res.text().catch(() => '')).slice(0, 120);
    throw new Error(
      `API ${path} returned HTTP ${res.status} (${contentType || 'unknown'}): ${snippet || res.statusText}`
    );
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }

  return res.json() as Promise<T>;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  _retried = false
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  if (method === 'GET' && !options.body && !options.signal && !_retried) {
    const token = getAuthToken();
    const url = path.startsWith('/api') ? path : `/api/v1${path}`;
    const dedupeKey = `${token || 'anon'}:${url}`;
    const pending = inFlightGets.get(dedupeKey);
    if (pending) {
      return pending as Promise<T>;
    }
    const promise = executeApiRequest<T>(path, options, false).finally(() => {
      inFlightGets.delete(dedupeKey);
    });
    inFlightGets.set(dedupeKey, promise);
    return promise;
  }

  return executeApiRequest<T>(path, options, _retried);
}
