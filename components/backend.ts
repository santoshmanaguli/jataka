'use client';
/** True where the host signs people in, so the app needs no passphrase of its own. */
export const managed = false;
export async function api<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const r = await fetch('/api/' + path, { method, headers: body === undefined ? undefined : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
    .catch(() => { throw new Error('No connection. Check your internet and try again.'); });
  const data = await r.json().catch(() => ({ error: 'Something failed on the server. Try again.' }));
  if (r.status === 401 && path !== 'login') window.dispatchEvent(new Event('signed-out'));
  if (!r.ok) throw new Error(data.error ?? 'Something failed. Try again.');
  return data as T;
}
export async function saveFile(name: string, text: string) {
  const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
  a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
