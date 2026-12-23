// Pitch helpers. A pitch is an integer number of semitones above the middle Sa (0).
// Letters: S r R g G m M P d D n N. Lower case = komal (flat), except m = natural Ma, M = tivra (raised) Ma.
// In text, a leading dot is the lower octave (.N) and a trailing ' is the upper octave (S').

export const LETTERS = ['S', 'r', 'R', 'g', 'G', 'm', 'M', 'P', 'd', 'D', 'n', 'N'];
export const PC = Object.fromEntries(LETTERS.map((l, i) => [l, i]));

export const NAMES = {
  S: 'Sa', r: 'komal Re', R: 'Re', g: 'komal Ga', G: 'Ga', m: 'Ma', M: 'tivra Ma',
  P: 'Pa', d: 'komal Dha', D: 'Dha', n: 'komal Ni', N: 'Ni',
};
export const SHORT = { S: 'Sa', r: 're', R: 'Re', g: 'ga', G: 'Ga', m: 'ma', M: 'Ma', P: 'Pa', d: 'dha', D: 'Dha', n: 'ni', N: 'Ni' };
export const DEVA = { S: 'सा', r: 'रे', R: 'रे', g: 'ग', G: 'ग', m: 'म', M: 'म', P: 'प', d: 'ध', D: 'ध', n: 'नि', N: 'नि' };
export const KOMAL = new Set(['r', 'g', 'd', 'n']);

// Just intonation, in cents above Sa. Each raga can override single notes.
export const CENTS = { S: 0, r: 112, R: 204, g: 316, G: 386, m: 498, M: 590, P: 702, d: 814, D: 884, n: 996, N: 1088 };

export const pc = p => ((p % 12) + 12) % 12;
export const letter = p => LETTERS[pc(p)];
export const octave = p => Math.floor(p / 12);

export function parseNote(tok) {
  const m = /^(\.*)([SrRgGmMPdDnN])('*)$/.exec(tok);
  if (!m) throw new Error('bad note: ' + tok);
  return PC[m[2]] + 12 * (m[3].length - m[1].length);
}
export function noteText(p) {
  const o = octave(p);
  return (o < 0 ? '.'.repeat(-o) : '') + letter(p) + (o > 0 ? "'".repeat(o) : '');
}
export const parseLine = s => s.trim().split(/[\s,]+/).filter(Boolean).map(parseNote);

// A seeded random number generator, so that the same seed gives the same music.
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.pick = (list, w) => {
    if (!w) return list[Math.floor(next() * list.length)];
    let sum = 0;
    for (const x of w) sum += x;
    let r = next() * sum;
    for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0 && w[i] > 0) return list[i]; }
    return list[list.length - 1];
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.chance = p => next() < p;
  return next;
}
