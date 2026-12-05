// One-time script: fills in cover_url for reviews that don't have one.
// Run from the project folder:  node scripts/backfill-covers.mjs
// It asks for your Supabase address and service key; neither is saved.
// Safe to run again: books that already have a cover are skipped.

import readline from 'node:readline';
import { Writable } from 'node:stream';
import { findCover } from '../lib/cover.js';

function ask(question, hidden = false) {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) { if (!muted) process.stdout.write(chunk, encoding); done(); }
  });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
  return new Promise(resolve => {
    rl.question(question, answer => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
    muted = hidden;
  });
}

const base = process.env.SUPABASE_URL || await ask('Supabase project URL: ');
const key = process.env.SUPABASE_SERVICE_ROLE || await ask('Service role key (stays hidden): ', true);
// Accept the project URL with or without /rest/v1, or the dashboard page address
const ref = base.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/)?.[1];
const origin = ref ? `https://${ref}.supabase.co` : new URL(base).origin;
console.log(`Connecting to ${origin}`);
const table = `${origin}/rest/v1/bookreviews`;
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

const res = await fetch(`${table}?select=*`, { headers });
if (!res.ok) throw new Error(`Could not read reviews: ${res.status} ${await res.text()}`);
const rows = await res.json();
if (rows.length && !('cover_url' in rows[0])) throw new Error('No cover_url column found.');

const pause = ms => new Promise(r => setTimeout(r, ms));
const missing = [];

for (const row of rows.filter(r => !r.cover_url)) {
  const name = row.title.trim();
  let cover = null;
  for (let attempt = 1; attempt <= 4 && !cover; attempt++) {
    try {
      cover = await findCover(name, 20000);
      if (!cover) break; // searched fine, there is just no cover
    } catch {
      await pause(3000 * attempt);
    }
  }
  if (cover) {
    const match = row.id !== undefined ? ['id', row.id] : ['created_at', row.created_at];
    const save = await fetch(`${table}?${new URLSearchParams({ [match[0]]: `eq.${match[1]}` })}`, {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({ cover_url: cover })
    });
    const saved = save.ok ? (await save.json()).length : 0;
    if (saved !== 1) cover = null;
  }
  console.log(`${cover ? 'saved  ' : 'MISSING'} ${name}`);
  if (!cover) missing.push(name);
  await pause(1500);
}

console.log(missing.length ? `\n${missing.length} still without a cover. Run again later.` : '\nAll reviews have covers.');
