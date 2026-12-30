// Writes the table of all that sounds into docs/sound.md, with the lines where each is hooked in:  node tools/sound_table.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { ROWS } from './sound/rows.mjs';
const text = new Map(), at = (f, w) => { if (!text.has(f)) text.set(f, readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').split('\n')); return text.get(f).findIndex((l) => l.includes(w)) + 1; };
const line = ([area, thing, when, sounds, f, w, why]) => `| ${area} | ${thing} | ${when} | ${sounds.split(' ').filter(Boolean).map((s) => `\`${s}\``).join(' ') || '-'} | \`${f}:${at(f, w)}\` | ${why ? `left out: ${why}` : 'done'} |`;
const doc = new URL('../docs/sound.md', import.meta.url), old = readFileSync(doc, 'utf8'), [a, b] = ['<!-- table -->', '<!-- /table -->'], i = old.indexOf(a) + a.length, j = old.indexOf(b);
writeFileSync(doc, `${old.slice(0, i)}\n| Area | Thing | When | Sounds | Hook | Status |\n|---|---|---|---|---|---|\n${ROWS.map(line).join('\n')}\n${old.slice(j)}`);
console.log(`${ROWS.length} rows, ${ROWS.filter((r) => r[6]).length} of them left out with a reason`);
