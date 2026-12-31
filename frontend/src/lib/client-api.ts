import type { Session } from './types';

const BASE = process.env.NEXT_PUBLIC_API_URL!;
export const googleUrl = (next: string) => `${BASE}/auth/google?next=${encodeURIComponent(next)}`;

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

/** Kept in memory only: a script injected into the page cannot find it in storage. */
let accessToken: string | null = null;
let refreshing: Promise<Session> | null = null;

export const setAccessToken = (token: string | null) => { accessToken = token; };

async function send<R>(path: string, method: string, body?: unknown): Promise<R> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      // Cookies are only for /auth, and to open the API docs. Everything else uses the token.
      credentials: path.startsWith('/auth/') || path === '/admin/docs-session' ? 'include' : 'omit',
      headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...(accessToken && { authorization: `Bearer ${accessToken}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the site. Check your connection, then try again.');
  }
  const data = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
  if (res.ok) return data as R;
  const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
  if (res.status === 429 && !message?.startsWith('Too many attempts')) throw new ApiError(429, 'Too many tries in a short time. Wait a minute, then try again.');
  throw new ApiError(res.status, res.status >= 500 || !message ? 'Something went wrong on our side. Try again in a moment.' : message);
}

/** One refresh at a time, however many requests are waiting for it. */
export function refreshSession(): Promise<Session> {
  refreshing ??= send<Session>('/auth/refresh', 'POST', {})
    .then((s) => { accessToken = s.accessToken; return s; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function api<R>(path: string, method = 'GET', body?: unknown): Promise<R> {
  try {
    return await send<R>(path, method, body);
  } catch (error) {
    // An expired token is normal after 15 minutes. Sign-in calls answer 401 for other reasons.
    if (!(error instanceof ApiError && error.status === 401) || path.startsWith('/auth/')) throw error;
    await refreshSession();
    return send<R>(path, method, body);
  }
}
