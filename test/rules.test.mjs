// The rule books must agree with themselves before anything is built on them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS } from '../engine/books.js';
import { SOURCES } from '../engine/sources.js';
import { Automaton, parseMoves, parseWeights } from '../engine/automaton.js';
import { check } from '../engine/checker.js';
import { parsePhrase } from '../engine/phrases.js';
import { parseLine, noteText, letter } from '../engine/notes.js';

for (const b of BOOKS) {
  const notes = b.notes.split(' '), A = new Automaton(b);
  test(`${b.name}: every rule cites a known source`, () => {
    for (const r of b.rules) { assert.ok(r.c.length > 0, r.t); for (const c of r.c) assert.ok(SOURCES[c], c); }
  });
  test(`${b.name}: moves, rests and one-way signs agree`, () => {
    assert.deepEqual(Object.keys(b.moves).sort(), [...notes].sort());
    for (const [a, [u, d]] of Object.entries(b.moves)) {
      for (const [dir, list] of [['up', parseMoves(u)], ['down', parseMoves(d)]]) for (const e of list) {
        assert.ok(notes.includes(e.l), `${a} ${dir} ${e.l}`);
        if (dir === 'up' && e.ok) {
          assert.ok(!(b.downOnly || '').includes(e.l), `${a} up to one-way ${e.l}`);
          assert.ok(!((b.downOnly || '') + (b.exitDown || '')).includes(a), `${a} should not lead up`);
        }
        if (dir === 'down' && e.ok) assert.ok(!(b.exitUp || '').includes(a), `${a} should not lead down`);
      }
    }
    for (const k of Object.keys(parseWeights(b.rest))) assert.ok(notes.includes(k));
    for (const r of b.rules) if (r.k === 'nostop') for (const l of r.on.split(' ').filter(Boolean))
      assert.ok(!(l in parseWeights(b.rest)) || (b.lean || '').includes(l), `${l} is both no-stop and a rest`);
    assert.ok(b.vadi.split('').every(l => l in parseWeights(b.rest)), 'the king note must be a resting note');
  });
  test(`${b.name}: known phrases, ascent and descent are legal, by engine and by checker`, () => {
    for (const src of b.phrases) {
      const ph = parsePhrase(src);
      let run = [];
      for (const n of ph.notes) { // each breath starts a new thought
        run.push(n);
        if (n.breath || n === ph.notes[ph.notes.length - 1]) {
          const line = run.map(x => x.p);
          assert.ok(A.follow(line) >= 0, `${src} -> ${line.map(noteText).join(' ')}`);
          const v = check(b, run.map((x, i) => ({ p: x.p, rest: i === run.length - 1 && x === ph.notes[ph.notes.length - 1] })));
          assert.deepEqual(v.map(x => x.text), [], src);
          run = [];
        }
      }
    }
    for (const s of [b.aroha, b.avaroha]) {
      const loose = new Automaton(b, { loose: true });
      assert.ok(loose.follow(parseLine(s)) >= 0, `${b.name} ${s}`);
    }
  });
  test(`${b.name}: no dead ends`, () => {
    for (const n of A.nodes) if (n.p > A.lo + 3 && n.p < A.hi - 3) assert.ok(n.out.length > 0, `stuck after ${n.h.map(noteText)}`);
  });
}
