import type { Env } from './env';
import { notifyOwnerOfRemoval, sendConfirmation, sendResults } from './email';
import { isValidSelection } from '../src/lib/scoring';
import { HttpError, isId, json, limit, newToken, readBody, verifyHuman } from './http';
import {
  addResponse, cleanName, cleanUp, createSession, deleteSession, getSession, groupResults,
  hasAnswered, hideName, soloResults, voterHash,
} from './sessions';

const MAX_EMAILS_PER_RESULT = 3;

const countryOf = (request: Request) => (request.cf?.country as string | undefined) ?? null;

async function api(request: Request, env: Env, ctx: ExecutionContext, path: string[]): Promise<Response> {
  const { method } = request;
  await limit(method === 'GET' ? env.READ_LIMITER : env.WRITE_LIMITER, request);

  const [resource, id, action] = path;
  const route = `${method} ${resource}${id ? '/:id' : ''}${action ? `/${action}` : ''}`;
  if (id && !isId(id)) throw new HttpError(404, 'not_found', 'That page does not exist, or it has been deleted.');

  switch (route) {
    case 'GET stats': {
      const people = await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE raters > 0').first<number>('n');
      return json({ people }, 200, { 'Cache-Control': 'public, max-age=300' });
    }

    case 'POST groups': {
      const body = await readBody(request);
      const name = cleanName(body.name);
      await verifyHuman(env, request, body.humanToken);
      return json(await createSession(env, 'group', name), 201);
    }

    case 'GET groups/:id': {
      const session = await getSession(env, id, 'group');
      const voter = request.headers.get('X-Voter');
      const answered = voter ? await hasAnswered(env, id, await voterHash(voter)) : false;
      const base = { name: session.name, rev: session.rev, raters: session.raters, answered };
      if (!answered) return json(base);
      // Polling sends the last version it saw. If nothing changed, skip the heavier queries.
      if (new URL(request.url).searchParams.get('rev') === String(session.rev)) return json({ ...base, unchanged: true });
      return json({ ...base, results: await groupResults(env, session) });
    }

    case 'POST groups/:id/responses': {
      const body = await readBody(request);
      const voter = await voterHash(request.headers.get('X-Voter'));
      await addResponse(env, await getSession(env, id, 'group'), voter, body, countryOf(request));
      return json({ ok: true }, 201);
    }

    case 'POST groups/:id/remove': {
      await getSession(env, id, 'group');
      if (await hideName(env, id)) {
        ctx.waitUntil(notifyOwnerOfRemoval(env, id).catch((error) => console.error(`Removal email failed for ${id}`, error)));
      }
      return json({ ok: true });
    }

    case 'DELETE groups/:id':
    case 'DELETE solo/:id':
      await deleteSession(env, id, request.headers.get('X-Owner'));
      return json({ ok: true });

    case 'POST solo': {
      const body = await readBody(request);
      if (!isValidSelection(body.words)) throw new HttpError(400, 'bad_words', 'Pick at least 4 words.');
      const voter = await voterHash(newToken());
      await verifyHuman(env, request, body.humanToken);
      const created = await createSession(env, 'solo', null);
      await addResponse(env, await getSession(env, created.id, 'solo'), voter, { ...body, relation: 'self' }, countryOf(request));
      return json(created, 201);
    }

    case 'GET solo/:id':
      return json(soloResults(await getSession(env, id, 'solo')));

    case 'POST solo/:id/email': {
      const body = await readBody(request);
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (email.length > 254 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email)) throw new HttpError(400, 'bad_email', 'Enter a valid email address.');
      const session = await getSession(env, id, 'solo');
      const { percents } = soloResults(session);
      await verifyHuman(env, request, body.humanToken);

      const claimed = await env.DB.prepare('UPDATE sessions SET emails_sent = emails_sent + 1 WHERE id = ? AND emails_sent < ?').bind(id, MAX_EMAILS_PER_RESULT).run();
      if (claimed.meta.changes === 0) throw new HttpError(429, 'email_repeat', 'These results have been emailed 3 times already. Save the link to this page instead.');
      try {
        await sendResults(env, email, id, percents);
      } catch (error) {
        await env.DB.prepare('UPDATE sessions SET emails_sent = emails_sent - 1 WHERE id = ?').bind(id).run();
        throw error;
      }

      // The results are already on their way, so a newsletter problem must not look like a failed send.
      let newsletter = false;
      if (body.newsletter === true) {
        newsletter = await subscribe(env, email).then(() => true, (error) => (console.error('Newsletter sign-up failed', error), false));
      }
      return json({ ok: true, newsletter });
    }

    case 'POST newsletter': {
      const body = await readBody(request);
      const token = String(body.token ?? '');
      const sql = body.action === 'unsubscribe' ? 'DELETE FROM subscribers WHERE token = ?' : 'UPDATE subscribers SET confirmed = 1 WHERE token = ?';
      const result = await env.DB.prepare(sql).bind(token).run();
      if (result.meta.changes === 0) throw new HttpError(404, 'bad_token', 'This link has expired or was already used.');
      return json({ ok: true });
    }

    default:
      throw new HttpError(404, 'not_found', 'There is nothing here.');
  }
}

/** Sends a confirmation link. Nobody is on the list until they click it. */
async function subscribe(env: Env, email: string): Promise<void> {
  const token = newToken();
  const result = await env.DB.prepare(
    `INSERT INTO subscribers (email, token) VALUES (?, ?)
     ON CONFLICT(email) DO UPDATE SET token = excluded.token WHERE confirmed = 0`,
  ).bind(email, token).run();
  if (result.meta.changes > 0) await sendConfirmation(env, email, token);
}

/** Serves the static page shell for a private link, with a link preview that suits it. */
async function privatePage(request: Request, env: Env, kind: 'g' | 'r', id: string): Promise<Response> {
  const shell = await env.ASSETS.fetch(new URL(`/${kind}/`, request.url));
  let title = 'Your color results';
  let description = 'A private results page on The Idiots Database.';
  let status = 200;

  if (kind === 'g') {
    const session = isId(id) ? await env.DB.prepare(`SELECT name FROM sessions WHERE id = ? AND kind = 'group'`).bind(id).first<{ name: string | null }>() : null;
    if (!session) status = 404;
    title = session?.name ? `What color is ${session.name}?` : 'What color are they?';
    description = 'Tap the words that fit. It takes about two minutes, and everyone\'s answers are combined.';
  }

  const page = new HTMLRewriter()
    .on('title', { element: (el) => void el.setInnerContent(title) })
    .on('meta[property="og:title"]', { element: (el) => void el.setAttribute('content', title) })
    .on('meta[name="description"], meta[property="og:description"]', { element: (el) => void el.setAttribute('content', description) })
    .transform(shell);

  const response = new Response(page.body, { status, headers: page.headers });
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  response.headers.set('Cache-Control', 'private, no-cache');
  response.headers.delete('ETag');
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const [root, ...path] = url.pathname.split('/').filter(Boolean);
    try {
      if (root === 'api') return await api(request, env, ctx, path);
      if ((root === 'g' || root === 'r') && path.length === 1) {
        if (!url.pathname.endsWith('/')) return Response.redirect(`${url.origin}${url.pathname}/${url.search}`, 301);
        return await privatePage(request, env, root, path[0]);
      }
      return await env.ASSETS.fetch(request);
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message, code: error.code }, error.status);
      console.error(error);
      return json({ error: 'Something broke on our side. Try again in a moment.', code: 'server_error' }, 500);
    }
  },

  async scheduled(_controller, env) {
    await cleanUp(env);
  },
} satisfies ExportedHandler<Env>;
