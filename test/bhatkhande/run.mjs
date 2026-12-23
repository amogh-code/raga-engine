// Reads the compositions extracted by extract.py and compares them with the rule books.
// Usage: python3 extract.py path/to/sangeet && node run.mjs bhatkhande.json
// WRONG lists four files whose notes fit Khamaj, not the raga they are filed under. They are left out.
import fs from 'fs';
import { BOOKS, byId } from '../../engine/books.js';
import { check, fit } from '../../engine/checker.js';
const D = JSON.parse(fs.readFileSync(process.argv[2] || 'bhatkhande.json'));
const id = { Bhairav: 'bhairav', Todi: 'todi', Poorvi: 'poorvi' };
const WRONG = new Set(['Bhairav-35-216.xml', 'Todi-37-482.xml', 'Todi-38-485.xml', 'Todi-39-486.xml']);
for (const half of [0, 1]) for (const [rag, comps] of Object.entries(D)) {
  const b = byId(id[rag]); let n = 0, br = 0, re = 0;
  comps.forEach((c, k) => { if (k % 2 !== half || WRONG.has(c.file)) return;
    for (let i = 1; i < c.line.length; i++) if (c.line[i] !== c.line[i - 1]) n++;
    const v = check(b, c.line.map(p => ({ p }))); const B = new Set(v.filter(x => x.level === 'broken').map(x => x.i)); const R = new Set(v.filter(x => x.level !== 'broken' && !B.has(x.i)).map(x => x.i)); br += B.size; re += R.size; });
  console.log(half ? 'held out' : 'tuned on', rag, 'moves', n, 'broken', (100 * br / n).toFixed(1), 'remark', (100 * re / n).toFixed(1), 'clean', (100 - 100 * (br + re) / n).toFixed(1));
}
// baseline: other ragas' rule books on the same music
for (const [rag, comps] of Object.entries(D)) { const r = BOOKS.map(b => { let s = 0, k = 0; for (const c of comps) if (!WRONG.has(c.file)) { s += fit(b, c.line.map(p => ({ p }))); k++; } return [b.id, (s / k).toFixed(2)]; }).sort((a, b) => b[1] - a[1]).slice(0, 5); console.log(rag, r.map(x => x.join(' ')).join(', ')); }
let right = 0, tot = 0; for (const [rag, comps] of Object.entries(D)) for (const c of comps) { if (WRONG.has(c.file)) continue; const s = BOOKS.map(b => [fit(b, c.line.map(p => ({ p }))), b.id]).sort((a, b) => b[0] - a[0]); tot++; if (s[0][1] === id[rag]) right++; } console.log(right, tot);
