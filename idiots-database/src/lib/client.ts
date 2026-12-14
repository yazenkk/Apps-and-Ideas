/** Browser-side helpers: API calls and what this browser remembers. */
import type { Color } from '../data/words';
import type { Percents } from './scoring';

export interface Result {
  percents: Percents;
  dominant: Color[];
}

export interface GroupState {
  name: string | null;
  rev: number;
  raters: number;
  answered: boolean;
  unchanged?: boolean;
  results?: {
    others: Result | null;
    self: Result | null;
    topWords: { text: string; color: Color; count: number }[] | null;
  };
}

export interface Answers {
  words: number[];
  seed: number;
  durationMs: number;
}

export class ApiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export async function api<T>(method: string, path: string, options: { body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError('offline', 'No connection. Check your internet and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(data?.code ?? 'server_error', data?.error ?? 'Something broke on our side. Try again in a moment.');
  return data as T;
}

// Storage can be blocked (private browsing, strict settings). Then we keep going without memory.
const memory = new Map<string, string>();
export const store = {
  get(key: string): string | null {
    try { return localStorage.getItem(key) ?? memory.get(key) ?? null; } catch { return memory.get(key) ?? null; }
  },
  set(key: string, value: string) {
    memory.set(key, value);
    try { localStorage.setItem(key, value); } catch { /* memory only */ }
  },
  remove(key: string) {
    memory.delete(key);
    try { localStorage.removeItem(key); } catch { /* memory only */ }
  },
};

/** A different random token per group, so nobody can be followed from one group to another. */
export function voterToken(groupId: string): string {
  const key = `idb:voter:${groupId}`;
  let token = store.get(key);
  if (!token) {
    token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    store.set(key, token);
  }
  return token;
}

export const ownerToken = {
  get: (id: string) => store.get(`idb:owner:${id}`),
  set: (id: string, token: string) => store.set(`idb:owner:${id}`, token),
  remove: (id: string) => store.remove(`idb:owner:${id}`),
};

export const idFromPath = () => location.pathname.split('/').filter(Boolean)[1] ?? '';

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Try again.');
