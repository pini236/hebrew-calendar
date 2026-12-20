#!/usr/bin/env node
/**
 * Checks the design contract: every ID in FEATURES.md must appear in every direction document.
 *
 *   node design/v2/check-coverage.mjs
 *
 * An ID is a table row in FEATURES.md that starts with "| T-07 |". In a direction document an ID counts when it
 * is written out (T-07) or falls inside a range written with an en dash (T-13–T-19). The script also lists IDs
 * a direction mentions that do not exist in FEATURES.md (typos), and exits with 1 when anything is missing.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const features = readFileSync(join(here, 'FEATURES.md'), 'utf8');
const all = [...features.matchAll(/^\|\s*([A-Z]{1,2}-\d{2})\s*\|/gm)].map((m) => m[1]);
const known = new Set(all);
if (known.size !== all.length) {
  const seen = new Set();
  const twice = all.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
  console.error(`FEATURES.md: duplicate IDs: ${twice.join(', ')}`);
  process.exit(1);
}

const pad = (n) => String(n).padStart(2, '0');
function mentioned(text) {
  const out = new Set();
  for (const m of text.matchAll(/([A-Z]{1,2})-(\d{2})(?:\s*–\s*(?:\1-)?(\d{2}))?/g)) {
    const [, prefix, from, to] = m;
    const a = Number(from);
    const b = to === undefined ? a : Number(to);
    for (let n = a; n <= b; n++) out.add(`${prefix}-${pad(n)}`);
  }
  return out;
}

const dir = join(here, 'directions');
const files = readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
let failed = false;
console.log(`FEATURES.md: ${known.size} IDs`);
for (const f of files) {
  const got = mentioned(readFileSync(join(dir, f), 'utf8'));
  const missing = all.filter((id) => !got.has(id));
  const unknown = [...got].filter((id) => !known.has(id));
  if (missing.length || unknown.length) failed = true;
  console.log(`${f}: ${missing.length ? `MISSING ${missing.length}: ${missing.join(', ')}` : 'all IDs covered'}${unknown.length ? ` | unknown: ${unknown.join(', ')}` : ''}`);
}
if (!files.length) {
  console.error('no direction documents found');
  failed = true;
}
process.exit(failed ? 1 : 0);
