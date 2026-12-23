// Everything that can be worked out before the concert starts: the four drone strings,
// the two high rhythm strings and every tabla stroke. Runs in a background worker.
import { BridgeString } from './string.js';
import { Biquad } from './biquad.js';
import { CENTS } from '../engine/notes.js';

const noise = seed => { let a = seed | 0; return () => { a = Math.imul(a ^ (a << 13), 1597334677) + 12345 | 0; a ^= a >>> 17; return (a / 2147483648); }; };
const level = (x, to) => { let e = 0, n = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > e) e = v; } const g = to / (e || 1); for (let i = 0; i < x.length; i++) x[i] *= g; return x; };
const fadeEnd = (x, n) => { for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };

export function droneString(fs, f, sec) {
  const s = new BridgeString(fs, { os: f > 100 ? 2 : 1, t60: 15, t60hi: 6.5, width: .085, curve: .13 });
  s.grid(f * 1.004); s.pluck(3.2, .31, 2.6);
  const x = new Float32Array(Math.floor(sec * fs)), lp = 1 - Math.exp(-2 * Math.PI * 5200 / fs);
  let z = 0;
  for (let i = 0; i < x.length; i++) { const t = i / fs; z += lp * (s.tick(f * (1 + .0016 * Math.exp(-t * 6))) - z); x[i] = z; }
  for (let i = 0; i < 160; i++) x[i] *= i / 160;
  const body = [['hp', 300, .6, 0], ['peak', 560, .8, 6], ['peak', 1100, 1, 3], ['lp', 5600, .7, 0]].map(b => new Biquad(fs, ...b)); // the gourd
  for (let i = 0; i < x.length; i++) for (const b of body) x[i] = b.run(x[i]);
  return level(fadeEnd(even(x, fs, .5), fs * 1.2 | 0), .9);
}
export function chikari(fs, f, sec) {
  const s = new BridgeString(fs, { t60: 3.4, t60hi: 1.6, width: .05, curve: .25 });
  s.grid(f * 1.002); s.pluck(1.6, .1, .22);
  const x = new Float32Array(Math.floor(sec * fs));
  for (let i = 0; i < x.length; i++) x[i] = s.tick(f);
  return level(fadeEnd(x, fs * .3 | 0), .9);
}

// Tabla: a drum head loaded with paste rings in nearly whole-number partials (C. V. Raman, 1920).
// Partial levels and ring times were set from recordings of single strokes.
function drum(fs, sec, parts, { hit = .3, hitHz = 2600, hitMs = 5, seed = 7, glide = 0, glideT = .05, rise = 0 } = {}) {
  const n = Math.floor(sec * fs), x = new Float32Array(n), r = noise(seed);
  for (const [f, a, t60, ph = 0] of parts) {
    let p = ph;
    const k = Math.exp(-6.91 / (t60 * fs));
    let g = a;
    for (let i = 0; i < n; i++) { const t = i / fs; p += 2 * Math.PI * f * (1 + glide * Math.exp(-t / glideT) + rise * (1 - Math.exp(-t / .16))) / fs; x[i] += g * Math.sin(p) * Math.min(1, i / 24); g *= k; }
  }
  const c = 2 * Math.exp(-Math.PI * hitHz * .9 / fs) * Math.cos(2 * Math.PI * hitHz / fs), c2 = -Math.exp(-2 * Math.PI * hitHz * .9 / fs);
  let a1 = 0, a2 = 0;
  for (let i = 0; i < Math.min(n, fs * .09); i++) { const v = r() * Math.exp(-i / fs * 1000 / hitMs) + c * a1 + c2 * a2; a2 = a1; a1 = v; x[i] += hit * v * .4; }
  return fadeEnd(x, Math.min(n, 400));
}
// Evens out the first loud second against the long tail, as a sound engineer would.
export function even(x, fs, power) {
  let e = 0, top = 0;
  const up = 1 - Math.exp(-1 / (.004 * fs)), dn = 1 - Math.exp(-1 / (.12 * fs)), env = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); e += (v > e ? up : dn) * (v - e); env[i] = e; if (e > top) top = e; }
  for (let i = 0; i < x.length; i++) x[i] *= Math.pow(env[i] / top + .01, -power);
  return x;
}
const mix = (a, b, g = 1) => { const x = new Float32Array(Math.max(a.length, b.length)); x.set(a); for (let i = 0; i < b.length; i++) x[i] += b[i] * g; return x; };

export function tabla(fs, sa) { // the right drum rings at twice the Sa of the sitar's middle octave
  const f = sa * 2, k = {};
  const na = drum(fs, 1.1, [[f, .14, .8], [f * 2.003, .3, .75], [f * 3.0, 1, .85], [f * 4.01, .62, .5], [f * 5.03, .26, .34], [f * 6.1, .16, .2]], { hit: .75, hitHz: 3400, hitMs: 3, seed: 3 });
  const tin = drum(fs, 1.5, [[f, .95, 1.5], [f * 2.003, .55, .8], [f * 3.0, .22, .5], [f * 4.01, .1, .3]], { hit: .3, hitHz: 2400, hitMs: 4, seed: 5 });
  const ghe = drum(fs, 1.5, [[94, 1, 1.35], [94 * 1.93, .16, .35], [94 * 2.9, .06, .2]], { hit: .16, hitHz: 700, hitMs: 7, seed: 9, glide: .22, glideT: .035, rise: .1 });
  k.na = level(na, .8); k.ta = k.na; k.tin = level(tin, .72); k.ghe = level(ghe, .95);
  k.dha = level(mix(k.na, k.ghe, 1), .98); k.dhin = level(mix(k.tin, k.ghe, 1), .98);
  k.te = level(drum(fs, .16, [[f * 1.02, .5, .06], [f * 1.9, .4, .05], [210, .5, .05]], { hit: 1, hitHz: 1700, hitMs: 7, seed: 11 }), .5);
  k.ra = level(drum(fs, .13, [[f * 1.3, .4, .05], [310, .4, .04]], { hit: 1, hitHz: 2300, hitMs: 6, seed: 13 }), .42);
  k.ka = level(drum(fs, .14, [[150, .6, .06]], { hit: 1, hitHz: 900, hitMs: 9, seed: 17 }), .5);
  return k;
}
export const DRONE_GAP = 1.12; // seconds between drone strokes
export function drone(fs, sa, first) { // first string, two middle Sa strings, one low Sa: an 11 to 13 second loop
  const cents = { P: 702, m: 498, N: 1088 }[first] ?? CENTS.P;
  const lo = sa / 2, f1 = lo * 2 ** (cents / 1200);
  return { first: droneString(fs, f1, 9), mid: droneString(fs, sa, 9), low: droneString(fs, lo, 10) };
}
export const chik = (fs, sa) => ({ one: chikari(fs, sa * 2, 2.6), two: chikari(fs, sa * 4, 2) });
