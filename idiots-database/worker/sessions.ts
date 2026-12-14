import { COLORS, WORDS } from '../src/data/words';
import { averageShares, dominantColors, isValidSelection, scoreWords, toPercents, type Shares } from '../src/lib/scoring';
import type { Env } from './env';
import { HttpError, newId, newToken, sha256 } from './http';

const MAX_RATERS = 500;
/** Below this many raters, showing words would reveal who picked what. */
export const WORDS_UNLOCK_AT = 3;
const RELATIONS = ['self', 'partner', 'family', 'friend', 'coworker', 'other'];

export interface Session {
  id: string;
  kind: 'solo' | 'group';
  name: string | null;
  owner_hash: string;
  rev: number;
  raters: number;
  sum_red: number;
  sum_yellow: number;
  sum_green: number;
  sum_blue: number;
  emails_sent: number;
}

const notFound = () => new HttpError(404, 'not_found', 'That page does not exist, or it has been deleted.');

export async function getSession(env: Env, id: string, kind: Session['kind']): Promise<Session> {
  const session = await env.DB.prepare('SELECT * FROM sessions WHERE id = ? AND kind = ?').bind(id, kind).first<Session>();
  if (!session) throw notFound();
  return session;
}

export function cleanName(value: unknown): string {
  const name = typeof value === 'string' ? value.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim() : '';
  if (!name) throw new HttpError(400, 'name_missing', 'Enter a first name or nickname.');
  if ([...name].length > 40) throw new HttpError(400, 'name_long', 'Use 40 characters or fewer.');
  return name;
}

export async function createSession(env: Env, kind: Session['kind'], name: string | null) {
  const id = newId();
  const ownerToken = newToken();
  await env.DB.prepare('INSERT INTO sessions (id, kind, name, owner_hash) VALUES (?, ?, ?, ?)')
    .bind(id, kind, name, await sha256(ownerToken))
    .run();
  return { id, ownerToken };
}

/** Accepts the browser's random token and returns its hash, which is all we store. */
export async function voterHash(value: unknown): Promise<string> {
  if (typeof value !== 'string' || value.length < 16 || value.length > 100) {
    throw new HttpError(400, 'bad_request', 'Reload the page and try again.');
  }
  return sha256(value);
}

export async function addResponse(env: Env, session: Session, voter: string, body: Record<string, unknown>, country: string | null) {
  const { words, seed, relation, durationMs } = body;
  if (!isValidSelection(words)) throw new HttpError(400, 'bad_words', 'Pick at least 4 words.');
  if (!Number.isInteger(seed) || (seed as number) < 0 || (seed as number) > 0xffffffff) throw new HttpError(400, 'bad_request', 'Reload the page and try again.');
  if (relation != null && !RELATIONS.includes(relation as string)) throw new HttpError(400, 'bad_request', 'Reload the page and try again.');
  if (session.rev >= MAX_RATERS) throw new HttpError(409, 'full', `This group is full (${MAX_RATERS} people).`);

  const shares = scoreWords(words);
  const duration = Number.isFinite(durationMs) ? Math.max(0, Math.min(Math.round(durationMs as number), 86_400_000)) : null;
  // In a group, "This is me" is shown next to the average instead of being part of it.
  const counted = session.kind === 'solo' || relation !== 'self' ? 1 : 0;

  try {
    // A batch is one transaction: if the insert is refused, the totals stay untouched.
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO responses (session_id, voter_hash, relation, words, seed, red, yellow, green, blue, duration_ms, country)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(session.id, voter, relation ?? null, JSON.stringify(words), seed, shares.red, shares.yellow, shares.green, shares.blue, duration, country),
      env.DB.prepare(
        `UPDATE sessions SET rev = rev + 1, raters = raters + ?1, last_response_at = datetime('now'),
           sum_red = sum_red + ?1 * ?2, sum_yellow = sum_yellow + ?1 * ?3,
           sum_green = sum_green + ?1 * ?4, sum_blue = sum_blue + ?1 * ?5
         WHERE id = ?6`,
      ).bind(counted, shares.red, shares.yellow, shares.green, shares.blue, session.id),
    ]);
  } catch (error) {
    const message = String(error);
    if (message.includes('responses.session_id, responses.voter_hash')) {
      throw new HttpError(409, 'already_answered', 'You have already answered for this person.');
    }
    if (message.includes('UNIQUE')) {
      throw new HttpError(409, 'self_taken', 'Someone has already answered as "This is me". Pick a different option.');
    }
    if (message.includes('FOREIGN KEY')) throw notFound();
    throw error;
  }
}

export async function hasAnswered(env: Env, sessionId: string, voter: string): Promise<boolean> {
  return (await env.DB.prepare('SELECT 1 FROM responses WHERE session_id = ? AND voter_hash = ?').bind(sessionId, voter).first()) !== null;
}

const present = (shares: Shares) => ({ percents: toPercents(shares), dominant: dominantColors(shares) });

/** Everything the results page needs. Other people's individual answers are never included. */
export async function groupResults(env: Env, session: Session) {
  const self = await env.DB.prepare(`SELECT red, yellow, green, blue FROM responses WHERE session_id = ? AND relation = 'self'`)
    .bind(session.id)
    .first<Shares>();

  let topWords: { text: string; color: string; count: number }[] | null = null;
  if (session.raters >= WORDS_UNLOCK_AT) {
    // Ties are broken by a scrambled ID. Plain ID order would always list Red words first.
    const { results } = await env.DB.prepare(
      `SELECT j.value AS id, COUNT(*) AS count FROM responses r, json_each(r.words) j
       WHERE r.session_id = ? AND r.relation IS NOT 'self' GROUP BY j.value ORDER BY count DESC, (j.value * 37) % ${WORDS.length} LIMIT 10`,
    ).bind(session.id).all<{ id: number; count: number }>();
    // Only words at least two people agree on, so nobody's lone opinion is exposed.
    topWords = results.filter((row) => row.count >= 2).map((row) => ({ text: WORDS[row.id].text, color: WORDS[row.id].color, count: row.count }));
  }

  return {
    others: session.raters > 0 ? present(averageShares(sumsOf(session), session.raters)) : null,
    self: self ? present(self) : null,
    topWords,
  };
}

const sumsOf = (session: Session): Shares =>
  Object.fromEntries(COLORS.map((color) => [color, session[`sum_${color}`]])) as Shares;

export function soloResults(session: Session) {
  if (session.raters === 0) throw notFound();
  return present(averageShares(sumsOf(session), session.raters));
}

export async function deleteSession(env: Env, id: string, ownerToken: string | null): Promise<void> {
  const owner = await sha256(ownerToken ?? '');
  // Deletes the answers explicitly instead of relying on the foreign key setting.
  const [, removed] = await env.DB.batch([
    env.DB.prepare('DELETE FROM responses WHERE session_id = (SELECT id FROM sessions WHERE id = ? AND owner_hash = ?)').bind(id, owner),
    env.DB.prepare('DELETE FROM sessions WHERE id = ? AND owner_hash = ?').bind(id, owner),
  ]);
  if (removed.meta.changes === 0) throw new HttpError(403, 'not_owner', 'Only the person who created this can delete it.');
}

/** Returns false if the nickname was already gone, so repeat clicks don't send repeat emails. */
export async function hideName(env: Env, id: string): Promise<boolean> {
  const result = await env.DB.prepare('UPDATE sessions SET name = NULL, rev = rev + 1 WHERE id = ? AND name IS NOT NULL').bind(id).run();
  return result.meta.changes > 0;
}

export async function cleanUp(env: Env): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(`UPDATE sessions SET name = NULL WHERE name IS NOT NULL AND COALESCE(last_response_at, created_at) < datetime('now', '-90 days')`),
    env.DB.prepare(`DELETE FROM sessions WHERE last_response_at IS NULL AND created_at < datetime('now', '-90 days')`),
    env.DB.prepare(`DELETE FROM subscribers WHERE confirmed = 0 AND created_on < date('now', '-30 days')`),
  ]);
}
