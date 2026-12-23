export async function callAiEndpoint<T>(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<T & { source: 'gemini' | 'mock' }> {
  const res = await fetch(`/api/ai/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'AI service request failed' }));
    throw new Error(err.error || 'AI service error');
  }
  return res.json();
}
