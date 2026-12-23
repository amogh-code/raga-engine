// The band: sitar or flute, sympathetic strings, drone, tabla, rhythm strings and the room.
// Plain JavaScript with no browser calls, so the same code runs in the page, in tests and when saving a file.
import { BridgeString } from './string.js';
import { Biquad } from './biquad.js';
import { DRONE_GAP } from './kit.js';
import { DT } from './perform.js';

// a string nobody touches: it rings when the bridge shakes at its own pitch
class Free {
  constructor(fs, f, t60) {
    const D = fs / f - .5; this.n = Math.floor(D - .1); this.fr = D - this.n; this.buf = new Float32Array(this.n + 2); this.i = 0; this.z = 0; this.ap = 0; this.px = 0;
    this.c = (1 - this.fr) / (1 + this.fr); this.g = 10 ** (-3 / (f * t60));
  }
  run(x) {
    const y = this.buf[this.i], a = this.c * (y - this.ap) + this.px; this.px = y; this.ap = a;
    this.z = .5 * (a + this.z0 || a); this.z0 = a;
    this.buf[this.i] = x + this.g * this.z; if (++this.i >= this.n) this.i = 0;
    return a;
  }
}
class Room {
  constructor(fs) {
    const ms = [29.7, 37.1, 41.1, 43.7, 53.3, 59.9, 67.3, 73.1];
    this.d = ms.map(m => new Float32Array(Math.round(m * fs / 1000))); this.i = ms.map(() => 0); this.z = new Float64Array(8);
    this.g = ms.map(m => 10 ** (-3 * m / 1000 / 2.1)); this.pre = new Float32Array(Math.round(.017 * fs)); this.pi = 0; this.lp = 1 - Math.exp(-2 * Math.PI * 4200 / fs); this.o = new Float64Array(8); this.L = 0; this.R = 0;
  }
  run(x) {
    const p = this.pre[this.pi]; this.pre[this.pi] = x; if (++this.pi >= this.pre.length) this.pi = 0;
    const o = this.o; let s = 0;
    for (let k = 0; k < 8; k++) { o[k] = this.d[k][this.i[k]]; s += o[k]; }
    s *= -.25;
    for (let k = 0; k < 8; k++) { this.z[k] += this.lp * ((o[k] + s) * this.g[k] + p * (k & 1 ? .5 : -.5) - this.z[k]); this.d[k][this.i[k]] = this.z[k]; if (++this.i[k] >= this.d[k].length) this.i[k] = 0; }
    this.L = o[0] - o[2] + o[4] - o[6]; this.R = o[1] - o[3] + o[5] - o[7];
  }
}

// the wooden body and gourd, fitted to the average spectrum of a recorded sitar
export const BODY = [['hp', 190, .7, 0], ['peak', 640, .9, 6], ['peak', 2400, .8, 1.5], ['lp', 8200, .7, 0]];

export class Band {
  constructor(fs, { sa = 138.59 } = {}) {
    this.fs = fs; this.sa = sa; this.t = 0; this.n = 0;
    this.mix = { lead: 1, drone: .5, tabla: .8 }; this.now = { ...this.mix };
    this.voice = 'sitar'; this.kit = null; this.droneOn = false; this.droneT = 0; this.droneI = 0; this.play = [];
    this.string = new BridgeString(fs, { t60: 7, t60hi: 2.6, width: .042, curve: .45 });
    this.body = BODY.map(b => new Biquad(fs, ...b)); this.free = []; this.room = new Room(fs);
    this.hits = []; this.hi = 0; this.beats = []; this.bi = 0; this.curve = null; this.t0 = 0; this.paused = true;
    this.cents = NaN; this.live = NaN; this.hz = sa; this.env = .02; this.wind = 0; this.ph = 0; this.lim = 1; this.hp = [new Biquad(fs, 'hp', 28, .7), new Biquad(fs, 'hp', 28, .7)];
    this.ns = 1; this.br = new Biquad(fs, 'bp', 1500, .8); this.air = new Biquad(fs, 'lp', 5200, .7); this.gate = 0; this.level = 1; this.want = 1; this.hop = 0;
  }
  // cents of the notes in the raga: the free strings are tuned to them
  tune(list) { this.free = list.map((c, i) => ({ s: new Free(this.fs, this.sa * 2 ** (c / 1200), 3.2 - i * .1), pan: (i % 2 ? 1 : -1) * (.2 + .05 * i) })); }
  setKit(kit) { this.kit = kit; }
  start() { this.hits = []; this.beats = []; this.hi = this.bi = 0; this.curve = null; this.curveLen = 0; this.t = 0; this.n = 0; this.paused = false; this.string.on = false; this.string.N = 0; this.cents = NaN; this.live = NaN; this.play = this.play.filter(p => p.keep); this.want = 1; }
  push({ from, curve, hits, tabla, drone }) {
    const need = from + curve.length;
    if (!this.curve || this.curve.length < need) { const a = new Float32Array(Math.max(need, this.curve ? this.curve.length * 2 : 40000)).fill(NaN); if (this.curve) a.set(this.curve); this.curve = a; }
    this.curve.set(curve, from); this.curveLen = Math.max(this.curveLen, need);
    for (const h of hits || []) this.hits.push(h);
    for (const b of tabla || []) this.beats.push({ ...b, tabla: true });
    for (const d of drone || []) this.beats.push({ t: d.t, amp: d.amp, bol: 'chik' });
    this.beats.sort((a, b) => a.t - b.t);
  }
  swap({ curve, hits }) { // same music, other instrument, from this moment on
    this.curve = curve; this.curveLen = curve.length; this.hits = hits; this.hi = 0; this.string.on = false; this.string.N = 0;
  }
  curveAt(t) {
    const x = t / DT, i = x | 0;
    if (!this.curve || i < 0 || i >= this.curveLen) return NaN;
    const a = this.curve[i], b = i + 1 < this.curveLen ? this.curve[i + 1] : a;
    return b !== b ? a : a + (b - a) * (x - i);
  }
  pluck(cents, amp, top = cents, kind = 'da') {
    const s = this.string, f = this.sa * 2 ** (cents / 1200);
    s.grid(this.sa * 2 ** (Math.max(top, cents) / 1200) * 1.004);
    if (kind === 'touch') s.pluck(amp * 2.4, .24, 1.6);
    else s.pluck(1.5 + amp * 3.1, kind === 'ra' || kind === 'ri' ? .135 : .115, (kind === 'ra' || kind === 'ri' ? .3 : .24) + (1 - amp) * .35);
    this.hz = f;
  }
  // notes played by hand
  on(cents, amp = .8, top = cents + 500) { this.live = cents; if (this.voice === 'flute') { this.gate = amp; if (!(this.cents === this.cents)) this.cents = cents; } else { this.cents = cents; this.pluck(cents, amp, top); } }
  bend(cents) { this.live = cents; }
  off() { if (this.voice === 'flute') this.gate = 0; }
  hit(bol, amp = .8, at = this.t) { // tabla or rhythm strings
    const k = this.kit; if (!k) return;
    if (bol === 'chik') { this.add(k.one, amp * .26, -.25, 'lead'); this.add(k.two, amp * .16, -.1, 'lead', .011); return; }
    const x = k[bol]; if (!x) return;
    this.add(x, amp * .7, bol === 'ghe' || bol === 'ka' ? -.22 : bol === 'dha' || bol === 'dhin' ? 0 : .2, 'tabla');
  }
  add(x, g, pan, bus, delay = 0, rate = 1, keep = false) { this.play.push({ x, i: -delay * this.fs, g, l: Math.cos((pan + 1) * Math.PI / 4), r: Math.sin((pan + 1) * Math.PI / 4), bus, rate, keep }); }
  setDrone(on) { if (on && !this.droneOn) { this.droneT = this.clock || 0; this.droneI = 0; } this.droneOn = on; }

  process(L, R) {
    const n = L.length, fs = this.fs, S = this.string, dt = 1 / fs;
    this.clock = this.clock || 0;
    for (let i = 0; i < n; i++) {
      if ((this.hop++ & 63) === 0) { // slow things, about 700 times a second
        for (const k in this.mix) this.now[k] += .03 * (this.mix[k] - this.now[k]);
        this.level += .06 * (this.want - this.level);
        if (this.droneOn && this.kit && this.clock >= this.droneT) {
          const j = this.droneI++ % 4, d = 1 + (j === 2 ? .0006 : j === 1 ? -.0005 : 0);
          this.add(j === 0 ? this.kit.first : j === 3 ? this.kit.low : this.kit.mid, (j === 3 ? .78 : j === 0 ? .64 : .6), [-.4, .3, .5, -.12][j], 'drone', 0, d, true);
          this.droneT = this.clock + DRONE_GAP * (j === 3 ? 1.35 : 1);
        }
      }
      if (!this.paused) {
        const t = this.t;
        while (this.hi < this.hits.length && this.hits[this.hi].t <= t) {
          const h = this.hits[this.hi++], nx = this.hits[this.hi], c = this.curveAt(h.t + .001);
          if (this.voice === 'flute') { this.chiff = h.k === 'touch' ? .1 : .5; continue; }
          let top = -1e9;
          for (let q = h.t, e = Math.min(nx ? nx.t : h.t + 4, h.t + 6); q < e; q += DT) { const v = this.curveAt(q); if (v > top) top = v; }
          this.pluck(c, h.amp, top, h.k);
        }
        while (this.bi < this.beats.length && this.beats[this.bi].t <= t) { const b = this.beats[this.bi++]; this.hit(b.bol, b.amp); }
        this.cents = this.curveAt(t);
        this.t += dt;
      } else if (this.live === this.live) this.cents = this.cents === this.cents ? this.cents + .006 * (this.live - this.cents) : this.live;
      const c = this.cents, sounding = c === c;
      let dry = 0, l = 0, r = 0, send = 0;
      if (this.voice === 'flute') {
        const g = sounding ? (this.paused ? this.gate : .8) : 0;
        this.wind += (g > this.wind ? .0007 : .00045) * (g - this.wind);
        if (sounding) this.hz = this.sa * 2 * 2 ** (c / 1200);
        if (this.wind > 1e-4) {
          this.chiff = (this.chiff || 0) * .9996;
          this.ns = (Math.imul(this.ns, 1664525) + 1013904223) | 0;
          const nz = this.ns / 2147483648, f = this.hz, hi = Math.min(1, 520 / f);
          this.ph += f * dt; if (this.ph > 1) this.ph -= 1;
          const a = 2 * Math.PI * this.ph, w = this.wind, breath = this.br.run(nz) * (.1 + .5 * this.chiff);
          dry = this.air.run((Math.sin(a) + (.16 + .1 * hi) * w * Math.sin(2 * a + .3) + .11 * hi * Math.sin(3 * a + 1) + .035 * hi * Math.sin(4 * a)) * w * (1 + .05 * nz) + breath * w) * .2;
        }
      } else {
        if (sounding) this.hz = this.sa * 2 ** (c / 1200);
        let x = S.on ? S.tick(this.hz) * 4.2 : 0;
        const q = x < 0 ? -x : x;
        this.env += (q > this.env ? .004 : .00011) * (q - this.env);
        x *= .5 * Math.pow(this.env + .012, -.38);
        for (let k = 0; k < 4; k++) x = this.body[k].run(x);
        dry = x * 2.9;
      }
      dry *= this.now.lead;
      let fl = 0, fr = 0;
      for (let k = 0; k < this.free.length; k++) { const F = this.free[k], y = F.s.run(dry * .02); fl += y * (1 - F.pan); fr += y * (1 + F.pan); }
      const fg = this.voice === 'flute' ? .25 : .55;
      l = dry * .74 + fl * fg; r = dry * .7 + fr * fg; send = dry * .3 + (fl + fr) * .12;
      for (let k = 0; k < this.play.length; k++) {
        const p = this.play[k];
        if (p.i >= 0) {
          const j = p.i | 0;
          if (j + 1 >= p.x.length) { this.play.splice(k--, 1); continue; }
          const v = (p.x[j] + (p.x[j + 1] - p.x[j]) * (p.i - j)) * p.g * this.now[p.bus];
          l += v * p.l; r += v * p.r; send += v * (p.bus === 'drone' ? .22 : .16);
        }
        p.i += p.rate;
      }
      this.room.run(send);
      l = this.hp[0].run((l + this.room.L * .3) * this.level); r = this.hp[1].run((r + this.room.R * .3) * this.level);
      const pk = Math.max(Math.abs(l), Math.abs(r)); // limiter
      const w = pk > .84 ? .84 / pk : 1;
      this.lim += (w < this.lim ? .2 : .00006) * (w - this.lim);
      l *= this.lim; r *= this.lim;
      L[i] = l > .98 ? .98 : l < -.98 ? -.98 : l; R[i] = r > .98 ? .98 : r < -.98 ? -.98 : r;
      this.clock += dt;
    }
  }
}
