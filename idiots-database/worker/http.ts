import type { Env } from './env';

/** An error that is safe to show to the visitor. `code` lets the page react to specific cases. */
export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > 10_000) throw new HttpError(413, 'too_large', 'That request was too large.');
  try {
    const body: unknown = JSON.parse(text || '{}');
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // Falls through to the error below.
  }
  throw new HttpError(400, 'bad_request', 'That request could not be read.');
}

const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'; // 32 characters, without the look-alikes l, o, 0 and 1

/** 12 random characters (60 bits): short enough for a QR code, far too many to guess. */
export function newId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((byte) => ID_ALPHABET[byte % 32]).join('');
}

export function newToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(24))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const isId = (value: string) => /^[a-z2-9]{12}$/.test(value);

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The IP address is only used here, in passing, to limit abuse. It is never written to the database. */
const ipOf = (request: Request) => request.headers.get('CF-Connecting-IP') ?? 'unknown';

export async function limit(limiter: RateLimit | undefined, request: Request): Promise<void> {
  if (!limiter) return;
  const { success } = await limiter.limit({ key: ipOf(request) });
  if (!success) throw new HttpError(429, 'slow_down', 'Too many requests. Wait a minute and try again.');
}

export async function verifyHuman(env: Env, request: Request, token: unknown): Promise<void> {
  if (!env.TURNSTILE_SECRET) throw new HttpError(503, 'not_configured', 'This is not set up yet.');
  if (typeof token !== 'string' || !token) throw new HttpError(403, 'not_verified', 'The "are you human" check did not finish. Try again.');

  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ipOf(request) }),
  });
  const result = (await response.json()) as { success: boolean };
  if (!result.success) throw new HttpError(403, 'not_verified', 'The "are you human" check did not pass. Try again.');
}
