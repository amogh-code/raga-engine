// Reads a finished line of music and says which rules it breaks.
// Written against the raw rule book on purpose: it shares no code with automaton.js, so the two can catch each other out.
import { letter, NAMES } from './notes.js';

const has = (list, l) => (' ' + (list || '') + ' ').includes(' ' + l + ' ');

function allowed(book, from, to) { // 2 = listed, 1 = some teachers allow it, 0 = not listed
  const row = book.moves[letter(from)][to > from ? 0 : 1];
  for (const t of row.split(' ')) if (t && t[0] === letter(to)) return t.endsWith('?') ? 1 : 2;
  return 0;
}
function hits(never, line, i) { // does the pattern end at note i? repeated notes are ignored by the caller
  const t = never.q.split(' '), n = (t.length + 1) / 2;
  if (i - n + 1 < 0) return false;
  for (let k = 0; k < n; k++) {
    if (letter(line[i - n + 1 + k]) !== t[2 * k]) return false;
    if (k && (line[i - n + 1 + k] > line[i - n + k] ? '^' : 'v') !== t[2 * k - 1]) return false;
  }
  return true;
}
const ruleFor = (book, kinds, l) => {
  for (const k of kinds) { const r = book.rules.find(x => x.k === k && has(x.on, l)); if (r) return r; }
  return null;
};

// notes: [{ p, rest, breath }]  rest = the line stops here. breath = and a new thought starts after it.
// Returns [{ i, level: 'broken' | 'remark', kind, note, text, rule }]
export function check(book, notes) {
  const out = [], line = [], where = [];
  const add = (i, level, kind, note, text, kinds) => out.push({ i, level, kind, note, text, rule: ruleFor(book, kinds, note) });
  notes.forEach((n, i) => {
    const l = letter(n.p);
    if (!has(book.notes, l)) { add(i, 'broken', 'noentry', l, `${NAMES[l]} does not exist in ${book.name}.`, ['noentry', 'colour']); line.length = 0; where.length = 0; return; }
    const prev = line[line.length - 1];
    if (prev !== n.p) {
      line.push(n.p); where.push(i);
      if (prev !== undefined) {
        const a = letter(prev), up = n.p > prev;
        let bad = false;
        if (up && has(book.downOnly, l)) { bad = true; add(i, 'broken', 'oneway', l, `You went up into ${NAMES[l]}. In ${book.name} it is only for coming down.`, ['oneway', 'skip']); }
        else if (up && has(book.downOnly, a)) { bad = true; add(i, 'broken', 'oneway', a, `You turned back up from ${NAMES[a]}. In ${book.name} it only leads down.`, ['oneway', 'skip']); }
        else if (up && has(book.exitDown, a)) { bad = true; add(i, 'broken', 'oneway', a, `${NAMES[a]} only leads down in ${book.name}.`, ['oneway', 'colour', 'detour', 'skip']); }
        else if (!up && has(book.exitUp, a)) { bad = true; add(i, 'broken', 'oneway', a, `${NAMES[a]} only leads up in ${book.name}.`, ['oneway', 'colour', 'detour']); }
        for (const nv of book.never || []) if (hits(nv, line, line.length - 1)) {
          if (!nv.soft) bad = true;
          add(i, nv.soft ? 'remark' : 'broken', 'detour', l, nv.t, ['detour', 'skip', 'oneway']);
        }
        if (!bad) {
          const ok = allowed(book, prev, n.p);
          if (ok < 2 && !out.some(o => o.i === i)) add(i, 'remark', ok ? 'debated' : 'unusual', l,
            ok ? `${NAMES[a]} to ${NAMES[l]}: some teachers allow it, most players avoid it.` : `${NAMES[a]} to ${NAMES[l]} is an unusual jump here.`, ['skip', 'detour', 'oneway']);
        }
      }
    }
    if (n.rest && !book.rest.split(' ').some(t => t[0] === l)) add(i, 'broken', 'nostop', l, `You stopped on ${NAMES[l]}. ${book.name} only passes through it.`, ['nostop', 'king']);
    if (n.breath) { line.length = 0; where.length = 0; }
  });
  return out;
}

// How well does a line fit each raga? Used to name a tune, and to test that the rule books really differ.
export function fit(book, notes) {
  const v = check(book, notes);
  let cost = 0;
  for (const x of v) cost += x.level === 'broken' ? (x.kind === 'noentry' ? 2 : 1) : 0.35;
  return 1 - cost / Math.max(1, notes.length);
}
