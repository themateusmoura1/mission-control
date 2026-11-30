// The session cookie holds an HMAC of a fixed label, keyed by DASHBOARD_PASSWORD.
// Changing the password signs everyone out. Works in the edge middleware and in route handlers.
export const SESSION_COOKIE = 'aiko-dashboard-session';

export async function sessionValue(): Promise<string | null> {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) return null;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('aiko-dashboard-session-v1'));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, '0')).join('');
}
