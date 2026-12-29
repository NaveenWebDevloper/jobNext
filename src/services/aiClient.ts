import { getAuthToken } from './http';

export async function callAiEndpoint<T>(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<T & { source: 'gemini' | 'mock' }> {
  const token = getAuthToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`/api/ai/${endpoint}`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    const err = contentType.includes('application/json')
      ? await res.json().catch(() => ({ error: 'AI service request failed' }))
      : { error: `AI service error (${res.status})` };
    throw new Error(err.error || 'AI service error');
  }
  if (!contentType.includes('application/json')) {
    throw new Error('Unexpected non-JSON response from AI service');
  }
  return res.json();
}
