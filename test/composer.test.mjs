// Every note of many whole performances is re-read by the separate checker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS } from '../engine/books.js';
import { Composer } from '../engine/composer.js';
import { check } from '../engine/checker.js';
import { noteText } from '../engine/notes.js';

const SEEDS = +(process.env.SEEDS || 6);
let total = 0;
for (const b of BOOKS) test(`${b.name}: ${SEEDS} performances obey the book`, () => {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const parts = [...new Composer(b, { seed }).perform(seed % 3 === 0 ? 2 : 1)];
    let lastT = -1, prevEnd = null;
    for (const s of parts) {
      assert.ok(s.notes.length > 0, 'empty section ' + (s.label || s.section));
      for (const n of s.notes) { assert.ok(n.t >= lastT - 1e-6, `time runs backwards in ${s.label || s.section} seed ${seed}`); assert.ok(n.d > 0); lastT = n.t; }
      // slow phrases: after a breath a new thought may start anywhere, so each one is read on its own.
      const v = check(b, s.notes);
      assert.deepEqual(v.map(x => `${x.text} [${s.label || s.section}] ${s.notes.slice(Math.max(0, x.i - 3), x.i + 1).map(n => noteText(n.p)).join(' ')}`), [], `seed ${seed}`);
      total += s.notes.length;
      prevEnd = s.notes[s.notes.length - 1];
    }
    // the tune section is one unbroken line from lead-in to tihai, so it is also read as one
    const gat = parts.filter(s => s.section === 'gat').flatMap(s => s.notes);
    assert.deepEqual(check(b, gat).map(x => `${x.text} ${gat.slice(Math.max(0, x.i - 3), x.i + 1).map(n => noteText(n.p)).join(' ')}`), [], `whole tune section, seed ${seed}`);
    const holes = gat.slice(1).filter((n, i) => n.t - gat[i].t - gat[i].d > .3 && !gat[i].tihai);
    assert.equal(holes.length, 0, 'no silent holes in the tune section');
    const tih = parts.at(-1).tihai, last = parts.at(-1).notes.at(-1), end = parts.at(-1);
    assert.ok(Math.abs(last.t - (end.sam + 16 * end.beat)) < 1e-6, 'the tihai lands on beat one');
    assert.equal(3 * tih.a + 2 * tih.g, 33);
  }
});
test('the same seed gives the same music', () => {
  const j = s => JSON.stringify([...new Composer(BOOKS[0], { seed: s }).perform(1)]);
  assert.equal(j(5), j(5)); assert.notEqual(j(5), j(6));
});
test('count', () => console.log('notes checked:', total));
