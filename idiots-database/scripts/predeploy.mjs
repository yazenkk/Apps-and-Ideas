// Stops a deploy that would go live with test settings.
import { readFileSync } from 'node:fs';

const config = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
const problems = [];
if (config.includes('00000000-0000-0000-0000-000000000000')) problems.push('wrangler.jsonc still has the placeholder database_id.');
const key = process.env.PUBLIC_TURNSTILE_SITE_KEY ?? '';
if (!key || /^[123]x0/.test(key)) problems.push('PUBLIC_TURNSTILE_SITE_KEY is missing or is a test key, so the site would have no bot protection.');

if (problems.length) {
  console.error(`Not deploying:\n- ${problems.join('\n- ')}\nSee README.md, "Going live".`);
  process.exit(1);
}
