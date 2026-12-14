import { execFileSync } from 'node:child_process';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { WORDS, type Color } from '../../src/data/words';

const sql = (command: string) =>
  JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'idiots-database', '--local', '--json', '--command', command], { encoding: 'utf8' }))[0].results;

const texts = (color: Color, count: number) => WORDS.filter((w) => w.color === color).slice(0, count).map((w) => w.text);

async function newPerson(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

/** Goes through all 8 screens, tapping the given words wherever they turn up. */
async function takeQuiz(page: Page, words: string[], finish: string) {
  const wanted = new Set(words);
  for (let screen = 1; screen <= 8; screen++) {
    await expect(page.getByText(`${screen} of 8`, { exact: true })).toBeVisible();
    for (const label of await page.locator('.words .word').allTextContents()) {
      if (wanted.delete(label)) await page.locator('.words').getByRole('button', { name: label, exact: true }).click();
    }
    if (screen < 8) await page.getByRole('button', { name: 'Next' }).click();
  }
  expect([...wanted]).toEqual([]);
  await page.getByRole('button', { name: finish }).click();
}

async function createGroup(page: Page, name: string): Promise<string> {
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: 'Rate a friend' }).click();
  await page.getByLabel('First name or nickname').fill(name);
  await page.getByRole('button', { name: 'Create the link' }).click();
  await page.waitForURL(/\/g\/[a-z2-9]{12}\/$/);
  return page.url();
}

async function rate(page: Page, url: string, relation: string | null, words: string[]) {
  await page.goto(url);
  if (relation) await page.getByRole('button', { name: relation, exact: true }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await takeQuiz(page, words, 'See results');
}

test('a group rates a friend together', async ({ browser }) => {
  const [creator, second, third, sara] = await Promise.all([1, 2, 3, 4].map(() => newPerson(browser)));
  const url = await createGroup(creator, 'Sara');
  const id = url.split('/').at(-2)!;
  await expect(creator.getByAltText(/QR code/)).toBeVisible();

  // Results stay hidden until you answer, in the page and in the data behind it.
  await second.goto(url);
  await expect(second).toHaveTitle('What color is Sara?');
  await expect(second.getByRole('heading', { name: 'What color is Sara?' })).toBeVisible();
  await expect(second.locator('.result')).toHaveCount(0);

  await rate(creator, url, 'Friend', [...texts('red', 13), ...texts('green', 11)]);
  await expect(creator.locator('.headline')).toHaveText(/54% Red\s*\/\s*46% Green/);
  await expect(creator.getByText('Rated by 1 person')).toBeVisible();
  const hidden = await (await second.request.get(`/api/groups/${id}`, { headers: { 'X-Voter': 'someone-who-has-not-answered' } })).json();
  expect(hidden).toEqual({ name: 'Sara', rev: 1, raters: 1, answered: false });

  // The creator's page updates by itself.
  await rate(second, url, null, texts('blue', 21));
  await expect(creator.getByText('Rated by 2 people')).toBeVisible({ timeout: 10_000 });
  await expect(creator.getByText('1 more person to unlock')).toBeVisible();

  await rate(third, url, 'Coworker', [...texts('red', 4), ...texts('blue', 4)]);
  await expect(creator.getByText('Words people agree on')).toBeVisible({ timeout: 10_000 });
  await expect(creator.locator('.top-words li').first()).toContainText('2 of 3');

  // "This is me" sits beside the average and doesn't change it.
  const before = await creator.locator('.headline').textContent();
  await rate(sara, url, 'This is me', texts('yellow', 8));
  await expect(sara.getByText('Sara own answer')).toHaveCount(0);
  await expect(creator.locator('.legend')).toContainText("Sara's own answer", { timeout: 10_000 });
  await expect(creator.locator('.headline')).toHaveText(before!);
  await expect(creator.locator('.bar-row.yellow .second .value')).toContainText('100%');
  await expect(creator.getByText('Rated by 3 people')).toBeVisible();

  // Coming back shows results, not a second go. The server refuses one too.
  await second.reload();
  await expect(second.locator('.result')).toBeVisible();
  const voter = await second.evaluate((key) => localStorage.getItem(key), `idb:voter:${id}`);
  const again = await second.request.post(`/api/groups/${id}/responses`, { headers: { 'X-Voter': voter! }, data: { words: [1, 2, 3, 4], seed: 1 } });
  expect(again.status()).toBe(409);
  expect((await again.json()).code).toBe('already_answered');
  const otherSelf = await second.request.post(`/api/groups/${id}/responses`, { headers: { 'X-Voter': 'a-brand-new-voter-token' }, data: { words: [1, 2, 3, 4], seed: 1, relation: 'self' } });
  expect((await otherSelf.json()).code).toBe('self_taken');

  // Refused answers must leave the totals alone, and no single answer may leak.
  const [row] = sql(`SELECT rev, raters, sum_red + sum_yellow + sum_green + sum_blue AS total FROM sessions WHERE id = '${id}'`);
  expect(row.rev).toBe(4);
  expect(row.raters).toBe(3);
  expect(row.total).toBeCloseTo(3, 9);
  const payload = await (await second.request.get(`/api/groups/${id}`, { headers: { 'X-Voter': voter! } })).json();
  expect(Object.keys(payload.results).sort()).toEqual(['others', 'self', 'topWords']);
  expect(JSON.stringify(payload)).not.toMatch(/voter|hash|coworker|seed|country/i);

  // Only the creator can delete.
  await expect(second.getByRole('button', { name: 'Delete this group' })).toHaveCount(0);
  expect((await second.request.delete(`/api/groups/${id}`, { headers: { 'X-Owner': 'nope' } })).status()).toBe(403);
  creator.on('dialog', (dialog) => dialog.accept());
  await creator.getByRole('button', { name: 'Delete this group' }).click();
  await expect(creator.getByRole('heading', { name: 'Deleted' })).toBeVisible();
  expect(sql(`SELECT COUNT(*) AS n FROM responses WHERE session_id = '${id}'`)[0].n).toBe(0);
  await expect(third.getByText('No file under that link')).toBeVisible({ timeout: 10_000 });
});

test('a name typed before the script loads is kept', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/_astro/*.js', async (route) => { await held; await route.continue(); });
  await page.goto('/rate/', { waitUntil: 'commit' });
  await page.getByLabel('First name or nickname').fill('Sara');
  release();
  await page.getByRole('button', { name: 'Create the link' }).click();
  await page.waitForURL(/\/g\/[a-z2-9]{12}\/$/);
  await expect(page).toHaveTitle('What color is Sara?');
});

test('someone can have their name removed', async ({ browser }) => {
  const [creator, sara] = await Promise.all([newPerson(browser), newPerson(browser)]);
  const url = await createGroup(creator, 'Sara');
  sara.on('dialog', (dialog) => dialog.accept());
  await sara.goto(url);
  await sara.getByRole('button', { name: 'This is about me, remove it' }).click();
  await expect(sara.getByRole('heading', { name: 'What color is this person?' })).toBeVisible();
  await creator.goto(url);
  await expect(creator).toHaveTitle('What color are they?');
  await expect(creator.getByRole('main')).not.toContainText('Sara');
});

test('solo quiz: progress is kept, results can be emailed and deleted', async ({ page }) => {
  await page.goto('/me/');
  await page.locator('.words .word').first().click();
  const first = await page.locator('.words .word').allTextContents();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.reload();
  await expect(page.getByText('2 of 8', { exact: true })).toBeVisible();
  await expect(page.getByText('1 picked')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  expect(await page.locator('.words .word').allTextContents()).toEqual(first);
  await page.locator('.words .word').first().click();
  await expect(page.getByText('0 picked')).toBeVisible();

  // Too few words is explained, not swallowed.
  await takeQuiz(page, [], 'See my results');
  await expect(page.getByRole('alert').filter({ hasText: 'Pick at least 4 more words' })).toBeVisible();
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: 'Back' }).click();

  await takeQuiz(page, texts('green', 6), 'See my results');
  await page.waitForURL(/\/r\/[a-z2-9]{12}\/$/);
  await expect(page.locator('.headline')).toHaveText(/100% Green/);

  await page.getByRole('button', { name: 'Email this to me' }).click();
  const newsletter = page.getByRole('checkbox');
  await expect(newsletter).not.toBeChecked();
  await page.getByLabel('Your email address').fill('not-an-email');
  await page.getByRole('button', { name: 'Send my results' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'valid email' })).toBeVisible();
  const address = `test-${Date.now()}@example.com`;
  await page.getByLabel('Your email address').fill(address);
  await newsletter.check();
  await page.getByRole('button', { name: 'Send my results' }).click();
  await expect(page.getByText(`Sent to ${address}`)).toBeVisible();

  const [subscriber] = sql(`SELECT token, confirmed FROM subscribers WHERE email = '${address}'`);
  expect(subscriber.confirmed).toBe(0);
  const other = await page.context().newPage();
  await other.goto(`/newsletter/?token=${subscriber.token}`);
  await other.getByRole('button', { name: 'Yes, sign me up' }).click();
  await expect(other.getByText('You are on the list')).toBeVisible();
  expect(sql(`SELECT confirmed FROM subscribers WHERE email = '${address}'`)[0].confirmed).toBe(1);
  await other.goto(`/newsletter/?token=${subscriber.token}&action=unsubscribe`);
  await other.getByRole('button', { name: 'Unsubscribe me' }).click();
  await expect(other.getByText('You are unsubscribed')).toBeVisible();

  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete these results' }).click();
  await expect(page.getByText('Your results are deleted')).toBeVisible();
});

test('the API refuses bad input', async ({ request }) => {
  const post = (path: string, data: unknown, headers = {}) => request.post(`/api/${path}`, { data: data as object, headers });
  expect((await post('groups', { name: '   ', humanToken: 't' })).status()).toBe(400);
  expect((await post('groups', { name: 'x'.repeat(41), humanToken: 't' })).status()).toBe(400);
  expect((await post('groups', { name: 'Sara' })).status()).toBe(403);
  expect((await post('solo', { words: [1, 2], seed: 1, humanToken: 't' })).status()).toBe(400);
  expect((await post('groups/aaaaaaaaaaaa/responses', { words: [1, 2, 3, 4], seed: 1 }, { 'X-Voter': 'x'.repeat(20) })).status()).toBe(404);
  expect((await request.get("/api/groups/' OR 1=1 --")).status()).toBe(404);
});

test('public pages can be indexed and private ones cannot', async ({ page, request }) => {
  for (const path of ['/', '/about/', '/privacy/', '/rate/', '/me/', '/color-combinations/', '/how-to-rate-your-friends/', '/colors/red/', '/colors/yellow/', '/colors/green/', '/colors/blue/']) {
    await page.goto(path);
    await expect(page.locator('meta[name=robots]')).toHaveCount(0);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://theidiotsdatabase.com${path}`);
    expect((await page.title()).length).toBeGreaterThan(10);
    if (path !== '/me/') await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} scrolls sideways`).toBe(true);
    const links = await page.locator('a[href^="/"]').evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute('href')!))]);
    for (const link of links) expect((await request.get(link)).status(), `${path} links to ${link}`).toBe(200);
  }
  for (const path of ['/g/aaaaaaaaaaaa/', '/r/aaaaaaaaaaaa/']) expect((await request.get(path)).headers()['x-robots-tag']).toContain('noindex');
  expect(await (await request.get('/sitemap-0.xml')).text()).not.toMatch(/\/(g|r|newsletter)\//);
});
