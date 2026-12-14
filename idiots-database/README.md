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

## Going live

1. **Cloudflare:** create a free account, then run `npx wrangler login`.
2. **Domain:** buy `theidiotsdatabase.com` in Cloudflare under Domain Registration.
3. **Database:** run `npx wrangler d1 create idiots-database`, paste the printed ID into `database_id` in `wrangler.jsonc`, then run `npm run db:remote`.
4. **Bot check:** in Cloudflare, open Turnstile and add a widget for the domain. Put the *site key* in a file called `.env`:
   ```
   PUBLIC_TURNSTILE_SITE_KEY=your-site-key
   ```
5. **Connect the domain:** add this to `wrangler.jsonc`:
   ```jsonc
   "routes": [{ "pattern": "theidiotsdatabase.com", "custom_domain": true }],
   ```
6. **Deploy:** `npm run deploy`
7. **Secrets:** run each line and paste the value when asked. Nothing can be created on the site until the first one is set.
   ```sh
   npx wrangler secret put TURNSTILE_SECRET   # the Turnstile *secret* key
   npx wrangler secret put RESEND_API_KEY     # after verifying the domain at resend.com
   npx wrangler secret put OWNER_EMAIL        # where removal requests are sent
   ```
8. **Contact address:** in Cloudflare Email Routing, forward `hello@theidiotsdatabase.com` to your inbox. The privacy page promises that someone reads it.
9. **Search engines:** add the site to Google Search Console and Bing Webmaster Tools, and submit `https://theidiotsdatabase.com/sitemap-index.xml`.

To try it on phones before buying the domain, skip steps 2 and 5, set `SITE_URL` in `wrangler.jsonc` to your `workers.dev` address, and add that address to the Turnstile widget.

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
