# The Idiots Database

Friends tap the words that describe someone and get a color breakdown, such as 54% Red / 46% Green. An unofficial fan project inspired by *Surrounded by Idiots* by Thomas Erikson.

## Run it on your computer

```sh
npm install
cp .dev.vars.example .dev.vars
npm run dev          # http://localhost:8787
```

Emails are printed in the terminal instead of sent. After changing a page, run `npm run build` and reload.

| Command | What it does |
|---|---|
| `npm test` | Scoring, word list and shuffle tests |
| `npm run test:e2e` | Full browser tests (first time: `npx playwright install chromium`) |
| `npm run check` | Type checks |
| `npm run images` | Redraws the link-preview image and phone icon |
| `npm run export` | Anonymous CSV and first summary for the report (add `-- --local` for test data) |
| `npm run deploy` | Puts it live. Refuses if test settings are still in place. |

## The live site

Test address: https://idiots-database.idiots-database.workers.dev

After changing something, run `npm run deploy` to update it. The live settings are in `deploy.env`.

The test address is hidden from search engines, and email is switched off until there is a domain to send from. Until then, removal requests don't reach you by email. To list them:

```sh
npx wrangler d1 execute idiots-database --remote --command "SELECT id, created_at FROM sessions WHERE kind = 'group' AND name IS NULL"
```

Done already: the Cloudflare account, the online database, and the bot check (Turnstile) with its secret.

## Moving to theidiotsdatabase.com

1. **Domain:** buy it in Cloudflare under Domain Registration.
2. **Connect it:** add this to `wrangler.jsonc`. `workers_dev` keeps links people already shared working.
   ```jsonc
   "routes": [{ "pattern": "theidiotsdatabase.com", "custom_domain": true }],
   "workers_dev": true,
   ```
3. **Email:** create a Resend account, verify the domain there, then run each line and paste the value when asked.
   ```sh
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put OWNER_EMAIL        # where removal requests are sent
   ```
4. **Contact address:** in Cloudflare Email Routing, forward `hello@theidiotsdatabase.com` to your inbox. The privacy page promises that someone reads it.
5. **Settings:** in `deploy.env`, set `PUBLIC_SITE_URL=https://theidiotsdatabase.com` and `PUBLIC_EMAIL=on`, then run `npm run deploy`. The bot check already accepts this domain.
6. **Search engines:** add the site to Google Search Console and Bing Webmaster Tools, and submit `https://theidiotsdatabase.com/sitemap-index.xml`.

## How it is built

- `src/`: pages (Astro) and interactive parts (Preact), built into static files
- `worker/`: the API, private links, emails and the daily clean-up
- `migrations/`: the database
- `src/data/words.ts`: the 87 words. **Never reorder or delete them.** Answers are stored by position.
- `src/lib/scoring.ts`: the scoring rules

## Promises made on the privacy page

Check the page before changing any of these.

- No IP addresses in the database.
- Nicknames are deleted 90 days after the last answer, and unconfirmed newsletter addresses after 30 days.
- Emails for "send me my results" are not stored.
- One person's answer is never shown on its own, except "This is me", which says so first, and groups with one or two raters, which the page points out.
- A group's ID is also its private link, so IDs never go into exports.
