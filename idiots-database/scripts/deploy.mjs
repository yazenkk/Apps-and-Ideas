// Builds with the live settings from deploy.env and publishes. Stops if test settings are still in place.
import { execFileSync } from 'node:child_process';

const { PUBLIC_SITE_URL: site = '', PUBLIC_TURNSTILE_SITE_KEY: key = '' } = process.env;
const problems = [];
if (!/^https:\/\/[^/]+$/.test(site)) problems.push('PUBLIC_SITE_URL must look like https://example.com, with no slash at the end.');
if (!key || /^[123]x0/.test(key)) problems.push('PUBLIC_TURNSTILE_SITE_KEY is missing or is a test key, so the site would have no bot protection.');
if (problems.length) {
  console.error(`Not deploying. Fix deploy.env first:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

const run = (...args) => execFileSync('npx', args, { stdio: 'inherit' });
run('astro', 'build');
run('wrangler', 'deploy', '--var', `SITE_URL:${site}`);
