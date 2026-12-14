import { COLORS } from '../src/data/words';
import { COLOR_INFO } from '../src/data/colors';
import type { Percents } from '../src/lib/scoring';
import type { Env } from './env';
import { HttpError } from './http';

interface Message {
  to: string;
  subject: string;
  text: string;
}

/**
 * Emails never contain anything a visitor typed, such as a nickname. Otherwise the
 * form could be used to send someone else's message to a stranger.
 */
async function send(env: Env, message: Message): Promise<void> {
  if (!env.RESEND_API_KEY) {
    if (env.DEV_MODE !== 'true') throw new HttpError(503, 'email_off', 'Email is not available right now. Save the link to this page instead.');
    console.log(`[email not sent: DEV_MODE]\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}`);
    return;
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, ...message }),
  });
  if (response.ok) return;

  console.error('Resend error', response.status, await response.text());
  if (response.status === 429) throw new HttpError(503, 'email_full', 'We have hit our email limit for today. Save the link to this page instead.');
  throw new HttpError(502, 'email_failed', 'The email could not be sent. Check the address, or save the link to this page instead.');
}

export function sendResults(env: Env, to: string, id: string, percents: Percents): Promise<void> {
  const lines = COLORS.map((color) => `${COLOR_INFO[color].name}: ${percents[color]}%`).join('\n');
  return send(env, {
    to,
    subject: 'Your color results',
    text: `Here are your results from The Idiots Database.\n\n${lines}\n\nSee them again: ${env.SITE_URL}/r/${id}/\n\nYou got this email because someone entered this address on our site. We only keep it if you also signed up for the newsletter.\n\nThe Idiots Database is an unofficial fan project inspired by "Surrounded by Idiots" by Thomas Erikson. It is for fun and is not a psychological assessment.`,
  });
}

export function sendConfirmation(env: Env, to: string, token: string): Promise<void> {
  return send(env, {
    to,
    subject: 'Confirm your newsletter sign-up',
    text: `Someone asked to send The Idiots Database newsletter to this address.\n\nIf that was you, confirm here: ${env.SITE_URL}/newsletter/?token=${token}\n\nIf not, ignore this email. We delete unconfirmed addresses after 30 days.`,
  });
}

export async function notifyOwnerOfRemoval(env: Env, id: string): Promise<void> {
  if (!env.OWNER_EMAIL) {
    console.warn(`Removal request for ${id}, but OWNER_EMAIL is not set`);
    return;
  }
  await send(env, {
    to: env.OWNER_EMAIL,
    subject: `Removal request: ${id}`,
    text: `Someone asked for this group to be removed. Its nickname is already hidden.\n\n${env.SITE_URL}/g/${id}/\n\nTo delete the group and all its answers, run this in the idiots-database folder:\n\nnpx wrangler d1 execute idiots-database --remote --command "DELETE FROM sessions WHERE id = '${id}'"`,
  });
}
