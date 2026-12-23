// From notes to playing: works out when the string is struck and how its pitch moves between notes.
// The result is one pitch curve (cents above Sa, every 8 ms, NaN = silence) plus a list of strokes.
// The sound and the drawing on screen both use this same curve.
import { CENTS, letter, octave } from '../engine/notes.js';

export const DT = .008;
export const centsOf = (book, p) => 1200 * octave(p) + ((book.cents && book.cents[letter(p)]) ?? CENTS[letter(p)]);
const ease = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const dice = n => { const x = Math.sin(n * 12.9898 + 4.137) * 43758.5453; return x - Math.floor(x); };

export class Performer {
  constructor(book, voice = 'sitar') { this.book = book; this.voice = voice; this.curve = new Float32Array(4096).fill(NaN); this.len = 0; this.hits = []; this.n = 0; this.prev = null; this.lastHit = -9; }
  put(t, c) {
    const i = Math.round(t / DT);
    if (i < 0) return;
    if (i >= this.curve.length) { const a = new Float32Array(Math.max(i + 1, this.curve.length * 2)).fill(NaN); a.set(this.curve); this.curve = a; }
    this.curve[i] = c; if (i >= this.len) this.len = i + 1;
  }
  at(t) { const i = Math.round(t / DT); return i >= 0 && i < this.len ? this.curve[i] : NaN; }
  // Adds notes and returns what is new: { from, curve, hits }
  add(notes) {
    const flute = this.voice === 'flute', b = this.book, from = notes.length ? Math.round(notes[0].t / DT) : this.len, h0 = this.hits.length;
    notes.forEach((n, i) => {
      const nx = notes[i + 1], c = centsOf(b, n.p), prev = this.prev, k = this.n++;
      const touch = prev && n.t - prev.end < .06, near = touch && Math.abs(c - prev.c) < 620;
      const free = !n.stroke, d = n.d;
      const ring = nx ? Math.min(d + .02, nx.t - n.t) : d + (flute ? 0 : 1.6);
      const stop = flute ? (n.rest || !nx ? Math.min(ring, d * .9) : ring) : ring;
      let hit = true, start = c, glide = 0, wait = 0;
      if (n.slide && near) { // pull the string sideways into the next note
        start = prev.c; glide = Math.min(.36, Math.max(.09, d * .5)); hit = n.t - this.lastHit > .9 || !free; wait = hit ? Math.min(.09, d * .12) : 0;
      } else if (n.kan != null && d > .22) { start = centsOf(b, n.kan); glide = .032; wait = Math.min(.075, d * .2); }
      else if (free && near && !n.rest && d < .42 && dice(k) < .5) { start = prev.c; glide = .028; hit = false; } // hammer or pull off with the left hand
      if (flute && near) { hit = false; if (!glide) { start = prev.c; glide = .045; } }
      if (flute && !hit && !touch) hit = true;
      const sw = (n.swing && b.swing && b.swing[letter(n.p)]) || null, steps = Math.ceil(stop / DT);
      const sw0 = glide + wait + .06;
      for (let s = 0; s <= steps; s++) {
        const x = s * DT;
        let v = start + (c - start) * ease((x - wait) / (glide || 1e-6));
        if (sw && d > .3 && x > sw0) { // a slow swing, not a vibrato
          const [lo, hi, hz] = sw, grow = ease((x - sw0) / .25), ph = 2 * Math.PI * hz * (x - sw0);
          v += grow * ((lo + hi) / 2 * (1 - Math.cos(ph)) / 1 * .5 + (hi - lo) / 2 * Math.sin(ph));
        } else if (d > .9 && x > .55) v += (flute ? 11 : 5) * ease((x - .55) / .5) * Math.sin(2 * Math.PI * (flute ? 5.1 : 5.6) * (x - .55));
        this.put(n.t + x, v);
      }
      if (flute && (n.rest || !nx || nx.t - n.t - stop > .03)) for (let x = stop + DT; nx && n.t + x < nx.t - DT / 2; x += DT) this.put(n.t + x, NaN);
      if (hit) { this.hits.push({ t: n.t, amp: n.amp, k: n.stroke || (n.amp > .75 ? 'da' : 'ra'), i: k }); this.lastHit = n.t; }
      else this.hits.push({ t: n.t, amp: n.amp * .3, k: 'touch', i: k });
      this.prev = { c, end: n.t + d };
    });
    return { from, curve: this.curve.slice(from, this.len), hits: this.hits.slice(h0) };
  }
}
