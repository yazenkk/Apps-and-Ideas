/**
 * Exports anonymous answers for the report, and prints a first summary.
 *
 *   npm run export              the live database
 *   npm run export -- --local   your local test database
 *
 * The file has no nicknames, and no group IDs either: an ID is also the private
 * link, so it must never leave the database. Keep the CSV private and publish
 * combined numbers only.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { COLORS, WORDS, type Color } from '../src/data/words.ts';
import { averageShares, dominantColors, scoreWords, type Shares } from '../src/lib/scoring.ts';

interface Row {
  session_id: string; kind: 'solo' | 'group'; relation: string | null; words: string;
  duration_ms: number | null; country: string | null; day: string;
}

const target = process.argv.includes('--local') ? '--local' : '--remote';
const query = `SELECT r.session_id, s.kind, r.relation, r.words, r.duration_ms, r.country, date(r.created_at) AS day
               FROM responses r JOIN sessions s ON s.id = r.session_id ORDER BY r.id`;
const output = execFileSync('npx', ['wrangler', 'd1', 'execute', 'idiots-database', target, '--json', '--command', query], { encoding: 'utf8', maxBuffer: 1 << 30 });
const rows: Row[] = JSON.parse(output)[0].results;

// Shuffled numbers replace the IDs, so the order of creation isn't visible either.
const ids = [...new Set(rows.map((r) => r.session_id))].map((id) => ({ id, key: Math.random() })).sort((a, b) => a.key - b.key);
const personOf = new Map(ids.map(({ id }, i) => [id, i + 1]));

const header = ['person', 'kind', 'relation', 'red', 'yellow', 'green', 'blue', 'colors', 'words_picked', 'seconds', 'country', 'day', 'words'];
const people = new Map<number, { others: Shares[]; self: Shares | null }>();
const lines = rows.map((row) => {
  const words: number[] = JSON.parse(row.words);
  const shares = scoreWords(words);
  const person = personOf.get(row.session_id)!;
  const entry = people.get(person) ?? { others: [], self: null };
  if (row.relation === 'self') entry.self = shares; else entry.others.push(shares);
  people.set(person, entry);
  return [
    person, row.kind, row.relation ?? '', ...COLORS.map((c) => shares[c].toFixed(4)), dominantColors(shares).join('+'),
    words.length, row.duration_ms === null ? '' : Math.round(row.duration_ms / 1000), row.country ?? '', row.day, words.map((id) => WORDS[id].text).join('|'),
  ].join(',');
});

mkdirSync('exports', { recursive: true });
const file = `exports/responses-${new Date().toISOString().slice(0, 10)}.csv`;
writeFileSync(file, [header.join(','), ...lines.sort((a, b) => parseInt(a) - parseInt(b))].join('\n') + '\n');

const mean = (list: Shares[]): Shares =>
  averageShares(Object.fromEntries(COLORS.map((c) => [c, list.reduce((sum, s) => sum + s[c], 0)])) as Shares, list.length);
const tally = (labels: string[]) => {
  const counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([label, n]) => `  ${label.padEnd(24)}${String(n).padStart(6)}  ${((n / labels.length) * 100).toFixed(1)}%`).join('\n');
};
const inOrder = (colors: Color[]) => COLORS.filter((c) => colors.includes(c)).join('+');

// One profile per person: what others said, or their own answer if nobody else has rated them.
const profiles = [...people.values()].map((p) => dominantColors(p.others.length > 0 ? mean(p.others) : p.self!));
const both = [...people.values()].filter((p) => p.self && p.others.length > 0);

console.log(`Saved ${rows.length} answers about ${people.size} people to ${file}\n`);
if (people.size > 0) {
  console.log(`How many colors people have (the book says about 5% have one and 80% have two):\n${tally(profiles.map((p) => `${p.length}`))}\n`);
  console.log(`Strongest color:\n${tally(profiles.map((p) => p[0]))}\n`);
  const pairs = profiles.filter((p) => p.length === 2);
  if (pairs.length > 0) console.log(`Two-color pairs (the book says red+green is the rarest):\n${tally(pairs.map(inOrder))}\n`);
}
if (both.length > 0) {
  const self = mean(both.map((p) => p.self!));
  const others = mean(both.map((p) => mean(p.others)));
  console.log(`Self vs. others, ${both.length} people rated both ways:`);
  for (const c of COLORS) console.log(`  ${c.padEnd(8)} self ${(self[c] * 100).toFixed(1)}%   others ${(others[c] * 100).toFixed(1)}%`);
}
console.log('\nThese are visitors who chose to take part, not a random sample. Some Red words are unflattering, so people may pick fewer of them for friends.');
