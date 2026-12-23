// The painting. A palace tower whose windows are the notes of a raga.
//   bricked window = the raga does not have this note      open shutters = you may go there next
//   balcony = you may stop here                             flag = the king note
// The melody leaves the window where it is sung and drifts off to the left as a ribbon.
import { letter, SHORT, DEVA } from '../engine/notes.js';
import { centsOf } from '../audio/perform.js';
import { parseWeights } from '../engine/automaton.js';
import { PAL } from './palette.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const dice = n => { const x = Math.sin(n * 91.345 + 47.85) * 47453.5453; return x - Math.floor(x); };
const mixHex = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join(''); };

export class Stage {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.wins = []; this.col = { ...PAL[0] }; this.goal = 0; this.pal = 0; this.book = null; this.lo = -8; this.hi = 17;
    this.track = { t: 0, at: () => NaN, hits: [], hi: 0 }; this.lamps = null; this.petals = []; this.marks = []; this.show = { arcs: true, labels: true, tower: true, ribbon: true };
    this.mute = { lead: false, drone: false, tabla: false }; this.voice = 'sitar'; this.beatPulse = 0; this.pluckPulse = 0; this.dronePulse = 0; this.asleep = true; this.orbR = 0; this.press = null; this.wob = 0; this.keys = null;
    this.on = {}; // press(p) slide(p) up() orb() inst(name) sky(x,y,phase)
    this.events();
    this.size();
    new ResizeObserver(() => this.size()).observe(canvas);
  }
  size() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    this.W = Math.max(280, r.width); this.H = Math.max(260, r.height); this.cv.width = Math.round(this.W * d); this.cv.height = Math.round(this.H * d); this.d = d; this.back = null;
    this.layout();
  }
  setPalette(i, now) { this.goal = i; this.from = { ...this.col }; this.fade = now || this.calm ? 1 : 0; if (now || this.calm) { this.col = { ...PAL[i] }; } this.back = null; }
  // book: a rule book. all: also show the notes this raga does not have, bricked up.
  setBook(book, { lo = -8, hi = 17, all = false } = {}) {
    this.book = book; this.lo = lo; this.hi = hi; this.all = all;
    const old = new Map(this.wins.map(w => [w.p, w])), has = new Set(book.notes.split(' ')), rest = parseWeights(book.rest), top = Math.max(...Object.values(rest));
    this.wins = [];
    for (let p = lo; p <= hi; p++) {
      const l = letter(p), inn = has.has(l);
      if (!inn && !all) continue;
      const o = old.get(p);
      this.wins.push({ p, l, brick: !inn, rest: inn ? (rest[l] || 0) / top : 0, king: inn && l === book.vadi, home: l === 'S', open: o ? o.open : 0, vo: 0, want: 0, lit: 0, glow: 0, shake: 0,
        down: (book.downOnly || '').includes(l), only: (book.exitUp || '').includes(l) ? 1 : (book.exitDown || '').includes(l) ? -1 : 0, c: centsOf(book, p), y: o ? o.y : null, sway: !!(book.swing && book.swing[l]) });
    }
    this.layout();
  }
  layout() {
    const { W, H } = this, tall = this.tall = W < 720;
    this.tw = tall ? clamp(W * .33, 108, 150) : clamp(W * .125, 112, 190);
    this.tx = tall ? W - this.tw - clamp(W * .045, 14, 40) : Math.round(W * .585);
    this.ground = H - (tall ? clamp(H * .17, 84, 130) : clamp(H * .1, 54, 90));
    this.pav = tall ? { x: 0, y: this.ground - 4, w: W, h: H - this.ground + 4 } : { x: this.tx + this.tw, y: this.ground - clamp(H * .3, 150, 260), w: Math.min(W - this.tx - this.tw - W * .025, 470), h: clamp(H * .3, 150, 260) };
    this.orb = tall ? { x: W * .3, y: H * .235, r: clamp(W * .11, 34, 60) } : { x: (this.tx + this.tw + W) / 2 + W * .01, y: H * .27, r: clamp(H * .095, 46, 96) };
    const top = clamp(H * .125, 62, 120), bot = this.ground - 16, n = this.wins.length;
    if (n) {
      const avg = (this.hi - this.lo) / Math.max(1, n - 1); let s = 0; const pos = [0];
      for (let i = 1; i < n; i++) { s += .72 + .28 * (this.wins[i].p - this.wins[i - 1].p) / avg; pos.push(s); }
      const hh = Math.min(58, (bot - top) / (s + 1)), y0 = bot - hh * .5, y1 = top + hh * .5;
      let gap = 1e9;
      this.wins.forEach((w, i) => { w.ty = y0 + (y1 - y0) * (s ? pos[i] / s : 0); if (w.y == null || this.calm) w.y = w.ty; if (i) gap = Math.min(gap, this.wins[i - 1].ty - w.ty); });
      this.wh = Math.min(gap * 1.5, 56); this.ww = Math.min(this.tw * .27, this.wh * .92 + 4);
      this.wins.forEach((w, i) => { w.side = i % 2 ? 1 : -1; w.x = this.tx + this.tw * (i % 2 ? .635 : .365); }); // two staggered columns, so every window is big enough to touch
    }
    this.wx = this.tx + this.tw * .5; this.px = this.tx - 1; this.speed = tall ? 74 : clamp(W * .1, 90, 165); this.top = top;
  }
  yOf(c) { // cents to height, through the middle of each window
    const w = this.wins, n = w.length;
    if (!n) return 0;
    let i = 0;
    while (i < n - 2 && w[i + 1].c < c) i++;
    const a = w[i], b = w[Math.min(n - 1, i + 1)];
    return a === b ? a.y : a.y + (b.y - a.y) * (c - a.c) / (b.c - a.c);
  }
  centsAt(y) { const w = this.wins; let i = 0; while (i < w.length - 2 && w[i + 1].y > y) i++; const a = w[i], b = w[i + 1]; return a.c + (b.c - a.c) * (y - a.y) / (b.y - a.y); }
  win(p) { return this.wins.find(w => w.p === p); }
  setOpen(list) { const s = new Set(list); for (const w of this.wins) w.want = s.has(w.p) ? 1 : 0; this.openSet = list; }
  light(p, hard) { for (const w of this.wins) w.cur = w.p === p; const w = this.win(p); if (w) { w.glow = 1; if (hard) w.pop = 1; } this.cur = p; }
  shake(p) { const w = this.win(p); if (w) w.shake = 1; }
  burst(p, n = 26) { const w = this.win(p) || this.wins[0]; if (this.calm) return; for (let i = 0; i < n; i++) { const a = Math.PI * (.5 + dice(i + this.track.t) * 1.0) , v = 90 + 240 * dice(i * 3.1); this.petals.push({ x: w.x || this.wx, y: w.y, vx: Math.cos(a) * v, vy: -Math.abs(Math.sin(a)) * v * .9 - 60, r: dice(i * 7) * 6, s: 4 + 5 * dice(i * 5), c: i % 3, a: 1 }); } }

  events() {
    const c = this.cv; let id = null, last = null, kind = null;
    const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pick = (x, y) => { if (!this.show.tower || x < this.tx - 26 || x > this.tx + this.tw + 14) return null; let b = null, bd = 1e9; for (const w of this.wins) { const d = Math.hypot((w.x - x) * .55, w.y - y); if (d < bd) { bd = d; b = w; } } return bd < this.wh * 1.1 ? b.p : null; };
    c.addEventListener('pointerdown', e => {
      const [x, y] = at(e), o = this.orb;
      if (Math.hypot(x - o.x, y - o.y) < o.r * 1.35 && this.on.orb && !this.hideOrb && !(this.tall && this.small)) { this.on.orb(); return; }
      const ins = this.instAt(x, y);
      if (ins && this.on.inst) { this.on.inst(ins); return; }
      const p = pick(x, y);
      if (p !== null && this.on.press) { id = e.pointerId; last = p; kind = 'win'; c.setPointerCapture(id); this.on.press(p, e); e.preventDefault(); return; }
      if (this.on.sky) { id = e.pointerId; kind = 'sky'; c.setPointerCapture(id); this.on.sky(x, y, 'down'); }
    });
    c.addEventListener('pointermove', e => {
      const [x, y] = at(e);
      if (id === null) { const p = pick(x, y), o = this.orb; c.style.cursor = (p !== null && this.on.press) || (!this.hideOrb && this.on.orb && Math.hypot(x - o.x, y - o.y) < o.r * 1.3) || (this.on.inst && this.instAt(x, y)) ? 'pointer' : 'default'; return; }
      if (e.pointerId !== id) return;
      if (kind === 'sky') { this.on.sky(x, y, 'move'); return; }
      const p = pick(clamp(x, this.tx, this.tx + this.tw), y);
      if (p !== null && p !== last) { last = p; this.on.slide && this.on.slide(p); }
    });
    const up = e => { if (e.pointerId !== id) return; id = null; if (kind === 'sky') { const [x, y] = at(e); this.on.sky && this.on.sky(x, y, 'up'); } else this.on.up && this.on.up(); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  instAt(x, y) { if (!this.insts || this.hideInst) return null; for (const i of this.insts) if (Math.abs(x - i.x) < i.w / 2 && y > i.y - i.h && y < i.y + 8) return i.k; return null; }

  // --- drawing -------------------------------------------------------------------------------------
  frame(dt) {
    this.dt = dt;
    const g = this.g, { W, H, d } = this, T = PAL[this.goal];
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / .7); const e = this.fade * this.fade * (3 - 2 * this.fade); for (const k in T) if (typeof T[k] === 'string') this.col[k] = mixHex(this.from[k] || T[k], T[k], e); this.col.night = lerp(this.from.night || 0, T.night || 0, e); this.back = null; }
    this.clock = (this.clock || 0) + dt;
    for (const w of this.wins) { // shutters are wood: they lag, overshoot and settle
      const want = w.cur ? 1 : w.want; w.vo += ((want - w.open) * 190 - w.vo * 17) * dt; w.open += w.vo * dt; if (this.calm) w.open = want;
      w.lit += ((w.cur ? 1 : 0) - w.lit) * Math.min(1, dt * 16); w.glow *= Math.exp(-dt * 2.2); w.pop = (w.pop || 0) * Math.exp(-dt * 6); w.shake *= Math.exp(-dt * 5); w.y += (w.ty - w.y) * Math.min(1, dt * 9);
    }
    this.pluckPulse *= Math.exp(-dt * 5); this.beatPulse *= Math.exp(-dt * 8); this.dronePulse *= Math.exp(-dt * 1.4); this.bayan = (this.bayan || 0) * Math.exp(-dt * 7);
    g.setTransform(d, 0, 0, d, 0, 0);
    if (!this.back) this.paintBack();
    g.drawImage(this.back, 0, 0, W, H);
    this.paintOrb(g);
    if (this.under) this.under(g, this);
    if (this.show.ribbon) this.paintRibbon(g);
    this.paintTower(g);
    this.paintInst(g);
    this.paintLamps(g);
    for (const p of this.petals) { p.vy += 330 * dt; p.vx *= 1 - dt * .8; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 5; p.a -= dt * .42; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = clamp(p.a * 2, 0, 1); g.fillStyle = [this.col.lit, this.col.trim, this.col.cloud][p.c]; g.beginPath(); g.ellipse(0, 0, p.s, p.s * .45, 0, 0, TAU); g.fill(); g.restore(); }
    this.petals = this.petals.filter(p => p.a > 0 && p.y < H + 20);
    if (this.over) this.over(g, this);
  }
  paintBack() {
    const { W, H, d, col: C } = this, cv = this.back || document.createElement('canvas'); cv.width = this.cv.width; cv.height = this.cv.height;
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = C.sky; g.fillRect(0, 0, W, H);
    const S = Math.min(W, H * 1.6);
    if ((C.night || 0) > .2) { g.fillStyle = C.cloud; for (let i = 0; i < 70; i++) { const x = dice(i) * W, y = dice(i + 99) * this.ground * .85, r = 1 + dice(i * 3) * 1.8; g.globalAlpha = C.night * (.35 + .6 * dice(i * 5)); g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, q = k % 2 ? r * .5 : r * 1.7; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } g.globalAlpha = 1; }
    // the curling cloud along the top edge of old paintings
    const n = Math.ceil(W / (S * .05)) + 1, cw = W / (n - 1); g.lineWidth = 1.5; g.strokeStyle = C.ink;
    for (const [dy, off, al] of [[S * .02, 0, 1], [0, .5, 1]]) { g.fillStyle = dy ? mixHex(C.cloud, C.sky, .45) : C.cloud; g.beginPath(); g.moveTo(-20, -20); g.lineTo(-20, dy + 4); for (let i = 0; i < n + 1; i++) { const x = (i - off) * cw, r = cw * (.42 + .24 * dice(i + dy)); g.arc(x, dy + S * .008, r, Math.PI, 0, true); } g.lineTo(W + 20, -20); g.closePath(); g.fill(); g.globalAlpha = .5; g.stroke(); g.globalAlpha = 1; }
    // hills
    const gy = this.ground, hill = (y, amp, c, ph) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, y - amp * (.5 + .5 * Math.sin(x / W * 5.2 + ph)) - amp * .25 * Math.sin(x / W * 13 + ph * 2)); g.lineTo(W, H); g.fill(); g.globalAlpha = .55; g.stroke(); g.globalAlpha = 1; };
    hill(gy - H * .035, H * .11, C.hill, 1.3); 
    const tree = (x, y, s, k) => { g.fillStyle = mixHex(C.ink, C.hill2, .35); g.fillRect(x - s * .05, y - s * .5, s * .1, s * .55); const rnd = k % 2; g.fillStyle = rnd ? C.hill2 : mixHex(C.hill, C.shut, .5); g.beginPath(); if (rnd) g.ellipse(x, y - s * .95, s * .42, s * .56, 0, 0, TAU); else { g.moveTo(x, y - s * 1.7); g.quadraticCurveTo(x + s * .36, y - s * .7, x + s * .2, y - s * .4); g.lineTo(x - s * .2, y - s * .4); g.quadraticCurveTo(x - s * .36, y - s * .7, x, y - s * 1.7); } g.fill(); g.globalAlpha = .7; g.stroke(); g.globalAlpha = 1; g.fillStyle = rnd ? C.trim : C.cloud; for (let i = 0; i < 26; i++) { const a = dice(i + k * 31) * TAU, r = Math.sqrt(dice(i * 2 + k)), px = x + Math.cos(a) * r * s * (rnd ? .34 : .16), py = y - s * (rnd ? .95 : .85) + Math.sin(a) * r * s * (rnd ? .46 : .42); g.beginPath(); g.arc(px, py, Math.max(1.2, s * .025), 0, TAU); g.fill(); } };
    const ts = clamp(H * .13, 50, 110);
    [[.05, 1, 1], [.13, .72, 2], [.3, .85, 3], [.36, 1.1, 2], [.47, .66, 1]].forEach(([x, s, k], i) => { if (this.tall && i > 2) return; tree(W * x, gy - H * .02 - (i % 2) * 6, ts * s, k); });
    hill(gy + H * .012, H * .02, C.hill2, 4);
    // terrace
    g.fillStyle = C.wall; g.fillRect(0, gy, W, H - gy); g.strokeStyle = C.ink; g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke();
    g.fillStyle = C.trim; g.fillRect(0, gy + 5, W, 4);
    const fy = H - 15; g.fillStyle = C.trim; g.fillRect(0, fy, W, 15); g.fillStyle = C.wall; for (let x = 8; x < W; x += 20) { g.beginPath(); g.moveTo(x, fy + 13); g.quadraticCurveTo(x - 7, fy + 7, x, fy + 2.5); g.quadraticCurveTo(x + 7, fy + 7, x, fy + 13); g.fill(); }
    if (!this.tall) this.paintPavilion(g);
    this.back = cv;
  }
  arch(g, x, y, w, h) { // pointed, slightly scalloped arch; x centre, y centre
    const l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2, s = t + h * .42;
    g.beginPath(); g.moveTo(l, b); g.lineTo(l, s); g.bezierCurveTo(l, t + h * .2, x - w * .28, t + h * .14, x - w * .17, t + h * .1); g.quadraticCurveTo(x - w * .05, t + h * .07, x, t); g.quadraticCurveTo(x + w * .05, t + h * .07, x + w * .17, t + h * .1); g.bezierCurveTo(x + w * .28, t + h * .14, r, t + h * .2, r, s); g.lineTo(r, b); g.closePath();
  }
  dome(g, x, y, w, h, fill) { const C = this.col; g.fillStyle = fill; g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - w * .44, y); g.bezierCurveTo(x - w * .68, y - h * .42, x - w * .3, y - h * .72, x, y - h); g.bezierCurveTo(x + w * .3, y - h * .72, x + w * .68, y - h * .42, x + w * .44, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = C.lit; g.beginPath(); g.arc(x, y - h - 3, 3, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - h - 6); g.lineTo(x, y - h - 14); g.stroke(); }
  paintPavilion(g) {
    const C = this.col, { x, y, w, h } = this.pav, b = y + h; g.lineWidth = 1.5; g.strokeStyle = C.ink;
    g.fillStyle = C.wall; g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h);
    g.fillStyle = C.trim; g.fillRect(x, y, w, 9); g.fillRect(x, y + 14, w, 2.5);
    g.fillStyle = C.wall; g.beginPath(); g.moveTo(x - 0, y); g.lineTo(x + w + 14, y); g.lineTo(x + w, y - 9); g.lineTo(x, y - 9); g.closePath(); g.fill(); g.stroke();
    const n = 3, aw = w / n; this.insts = [];
    const dw = w * .17; for (const dx of [.17, .5, .83]) { const cx = x + w * dx; g.fillStyle = C.wall; g.fillRect(cx - dw * .42, y - 9 - h * .1, dw * .84, h * .1); g.strokeRect(cx - dw * .42, y - 9 - h * .1, dw * .84, h * .1); this.dome(g, cx, y - 9 - h * .1, dw, h * .2, dx === .5 ? C.shut : C.trim); }
    for (let i = 0; i < n; i++) { const cx = x + aw * (i + .5), ah = h * .78; this.arch(g, cx, b - ah / 2, aw * .82, ah); g.fillStyle = [C.body, C.dark, C.shut][i]; g.fill(); g.stroke(); g.save(); g.clip(); g.globalAlpha = .16; g.fillStyle = C.cloud; for (let k = 0; k < 40; k++) { const px = cx - aw * .4 + (k % 6) * aw * .16 + (Math.floor(k / 6) % 2) * aw * .08, py = b - ah + Math.floor(k / 6) * ah / 6; g.beginPath(); g.moveTo(px, py - 4); g.lineTo(px + 3, py); g.lineTo(px, py + 4); g.lineTo(px - 3, py); g.fill(); } g.restore();
      this.insts.push({ k: ['lead', 'drone', 'tabla'][i], x: cx, y: b, w: aw * .8, h: ah }); }
  }
  paintOrb(g) {
    if (this.hideOrb || (this.tall && this.small)) return;
    const C = this.col, o = this.orb, night = (C.night || 0) > .6, p = this.asleep ? 1 + .025 * Math.sin(this.clock * 2.2) : 1 + .05 * this.beatPulse, r = o.r * p;
    g.save(); g.translate(o.x, o.y); g.strokeStyle = C.ink; g.lineWidth = 1.5; g.fillStyle = C.orb;
    if (!night) { g.rotate(this.calm ? 0 : this.clock * .05); g.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, q = i % 2 ? r * 1.05 : i % 4 ? r * 1.27 : r * 1.42; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); g.rotate(this.calm ? 0 : -this.clock * .05); }
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.strokeStyle = C.ink; g.lineCap = 'round'; const s = r / 60, blink = this.asleep || (this.clock % 4.3) < .13;
    if (night) { g.fillStyle = mixHex(C.orb, C.sky, .22); g.beginPath(); g.arc(0, 0, r - 1, Math.PI * .5, Math.PI * 1.5); g.quadraticCurveTo(r * .55, 0, 0, r - 1); g.fill(); g.fillStyle = C.ink; }
    g.lineWidth = 3 * s; for (const m of [-1, 1]) { g.beginPath(); g.moveTo(m * 9 * s, -17 * s); g.quadraticCurveTo(m * 22 * s, -27 * s, m * 34 * s, -15 * s); g.stroke(); g.beginPath(); if (blink) { g.moveTo(m * 13 * s, -6 * s); g.quadraticCurveTo(m * 22 * s, 0, m * 31 * s, -6 * s); g.stroke(); } else { g.ellipse(m * 22 * s, -6 * s, 10 * s, 5.5 * s, 0, 0, TAU); g.lineWidth = 2 * s; g.stroke(); g.beginPath(); g.arc(m * 22 * s - 2 * s, -6 * s, 4 * s, 0, TAU); g.fill(); g.lineWidth = 3 * s; } }
    g.lineWidth = 2.4 * s; g.beginPath(); g.moveTo(0, -4 * s); g.lineTo(-5 * s, 10 * s); g.lineTo(3 * s, 11 * s); g.stroke();
    g.beginPath(); g.moveTo(0, 19 * s); g.bezierCurveTo(12 * s, 10 * s, 22 * s, 24 * s, 36 * s, 11 * s); g.bezierCurveTo(28 * s, 31 * s, 10 * s, 27 * s, 0, 22 * s); g.bezierCurveTo(-10 * s, 27 * s, -28 * s, 31 * s, -36 * s, 11 * s); g.bezierCurveTo(-22 * s, 24 * s, -12 * s, 10 * s, 0, 19 * s); g.fill();
    g.beginPath(); const sing = this.asleep ? 0 : this.pluckPulse; g.ellipse(0, 32 * s, 8 * s, (1.6 + 6 * sing) * s, 0, 0, TAU); g.fill();
    g.restore();
  }
  paintTower(g) {
    const C = this.col, { tx, tw, ground: gy, wx, ww, wh } = this; if (!this.show.tower) return;
    const topY = (this.wins.length ? this.wins[this.wins.length - 1].ty : this.top) - wh * .5 - 20;
    g.lineWidth = 1.5; g.strokeStyle = C.ink;
    const dw = tw * .3; this.dome(g, tx + tw * .5, topY - 6, tw * .62, clamp(this.top * .52, 28, 60), C.trim); for (const k of [.08, .92]) this.dome(g, tx + tw * k, topY - 2, dw * .62, 17, C.shut);
    g.fillStyle = C.wall; g.fillRect(tx, topY, tw, gy - topY); g.strokeRect(tx, topY, tw, gy - topY);
    g.fillStyle = mixHex(C.wall, C.ink, .1); g.fillRect(tx + tw - 9, topY, 8, gy - topY);
    g.fillStyle = C.trim; g.fillRect(tx - 5, topY - 5, tw + 10, 8); g.strokeRect(tx - 5, topY - 5, tw + 10, 8);
    for (let x = tx + 3; x < tx + tw - 4; x += 11) { g.beginPath(); g.arc(x + 3, topY + 8, 3.4, 0, Math.PI); g.fill(); }
    // where can the melody go from here?
    if (this.show.arcs && this.cur != null && this.openSet) { const a = this.win(this.cur); if (a) for (const p of this.openSet) { const b = this.win(p); if (!b || b === a) continue; const o = clamp(b.open, 0, 1); if (o < .15) continue; const x0 = tx + tw - 4, bend = 10 + Math.abs(b.y - a.y) * .3; g.globalAlpha = o * .95; g.strokeStyle = C.night > .2 && !this.tall ? C.trim : C.trim; g.lineWidth = 2.5; g.setLineDash([1, 6]); g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, a.y); g.bezierCurveTo(x0 + bend, a.y, x0 + bend, b.y, x0 + 3, b.y); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(x0 - 1, b.y); g.lineTo(x0 + 7, b.y - 4.5); g.lineTo(x0 + 7, b.y + 4.5); g.fillStyle = C.trim; g.fill(); g.globalAlpha = 1; } }
    for (const w of this.wins) this.paintWindow(g, w);
  }
  paintWindow(g, w) {
    const C = this.col, { tx, tw, ww, wh } = this, sh = w.shake > .02 ? Math.sin(this.clock * 62) * 5 * w.shake : 0, x = w.x + sh, y = w.y, h = wh, W2 = ww;
    g.lineWidth = 1.5; g.strokeStyle = C.ink;
    if (w.brick) { this.arch(g, x, y, W2 * .8, h * .86); g.fillStyle = mixHex(C.wall, C.ink, .2); g.fill(); g.save(); g.clip(); g.globalAlpha = .4; g.beginPath(); const bh = Math.max(4, h / 5); for (let r = 0; r * bh < h; r++) { const yy = y - h / 2 + r * bh; g.moveTo(x - W2, yy); g.lineTo(x + W2, yy); for (let k = 0; k < 4; k++) { const xx = x - W2 / 2 + (k + (r % 2) * .5) * W2 / 3; g.moveTo(xx, yy); g.lineTo(xx, yy + bh); } } g.lineWidth = 1; g.stroke(); g.restore(); g.globalAlpha = .45; g.lineWidth = 1.2; this.arch(g, x, y, W2 * .8, h * .86); g.stroke(); g.globalAlpha = 1; if (this.showBrickNames) this.label(g, w, .5); return; }
    if (w.glow > .03) { g.globalAlpha = w.glow; g.strokeStyle = C.lit; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 13; i++) { const a = Math.PI * (1 + i / 12), r0 = W2 * .66, r1 = r0 + 5 + 9 * w.glow; g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .95); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * .95); } g.stroke(); g.globalAlpha = 1; g.strokeStyle = C.ink; g.lineWidth = 1.5; }
    this.arch(g, x, y, W2 + 6, h + 5); g.fillStyle = w.king ? C.lit : w.home ? C.trim : mixHex(C.wall, C.trim, .35); g.fill(); g.stroke();
    this.arch(g, x, y + 1, W2, h - 1); g.fillStyle = w.lit > .02 ? mixHex(C.dark, C.lit, w.lit) : C.dark; g.fill(); g.stroke();
    g.save(); g.clip();
    if (w.lit > .05) this.singer(g, x, y + h * .5 + (1 - Math.min(1, w.lit * 1.2)) * h * .6 - (w.pop || 0) * h * .1, h * .92);
    if (w.sway) { const s = Math.sin(this.clock * (w.cur ? 11 : 1.6)) * (w.cur ? 3.5 : 1.2); g.fillStyle = C.trim; g.globalAlpha = .92; for (const m of [-1, 1]) { g.beginPath(); g.moveTo(x + m * W2 * .5, y - h * .5); g.lineTo(x + m * W2 * .12, y - h * .5); g.quadraticCurveTo(x + m * W2 * .3 + s, y - h * .1, x + m * W2 * .46 + s, y + h * .16); g.lineTo(x + m * W2 * .5, y + h * .2); g.fill(); } g.globalAlpha = 1; }
    const sw = W2 / 2 * (1 - clamp(w.open, 0, 1.25)); // shutters turn on their hinges
    if (sw > .6) for (const m of [-1, 1]) { const x0 = x + m * W2 / 2, x1 = x0 - m * sw; g.fillStyle = C.shut; g.beginPath(); g.moveTo(x0, y - h / 2); g.lineTo(x1, y - h / 2 + (1 - sw / W2 * 2) * 3); g.lineTo(x1, y + h / 2 - (1 - sw / W2 * 2) * 3); g.lineTo(x0, y + h / 2); g.closePath(); g.fill(); g.stroke(); if (sw > W2 * .2) { g.globalAlpha = .5; g.strokeStyle = C.cloud; g.lineWidth = 1; const cx = (x0 + x1) / 2, q = sw * .28; for (const yy of [y - h * .12, y + h * .22]) { g.beginPath(); g.moveTo(cx, yy - h * .12); g.lineTo(cx + q, yy); g.lineTo(cx, yy + h * .12); g.lineTo(cx - q, yy); g.closePath(); g.stroke(); } g.globalAlpha = 1; g.strokeStyle = C.ink; g.lineWidth = 1.5; } }
    g.restore();
    if (w.rest > .12) { // balcony: a place to stop
      const bw = W2 * (.62 + .22 * w.rest), by = y + h * .5 + 1; g.fillStyle = C.wall; g.beginPath(); g.moveTo(x - bw, by - 1); g.lineTo(x + bw, by - 1); g.lineTo(x + bw * .82, by + 4.5); g.lineTo(x - bw * .82, by + 4.5); g.closePath(); g.fill(); g.stroke();
      g.lineWidth = 1.2; g.beginPath(); const rh = Math.min(8, h * .22); g.moveTo(x - bw, by - rh); g.lineTo(x + bw, by - rh); for (let k = 0; k <= 8; k++) { const xx = x - bw + k * bw / 4; g.moveTo(xx, by - rh); g.lineTo(xx, by - 1); } g.stroke(); g.lineWidth = 1.5; }
    if (w.king) { const fx = tx + 1, fl = this.calm ? 0 : Math.sin(this.clock * 3 + w.p) * 2.5; g.beginPath(); g.moveTo(fx, y + h * .4); g.lineTo(fx - 9, y - h * .55); g.stroke(); g.fillStyle = C.trim; g.beginPath(); g.moveTo(fx - 9, y - h * .55); g.quadraticCurveTo(fx - 18, y - h * .62 + fl, fx - 27, y - h * .4 + fl); g.lineTo(fx - 8, y - h * .15); g.closePath(); g.fill(); g.stroke(); }
    const mk = w.only || (w.down ? -1 : 0); if (mk) { const mx = x + w.side * (W2 * .5 + 12), my = y + h * .3; g.fillStyle = C.trim; g.beginPath(); g.moveTo(mx - 5, my + (mk < 0 ? -3 : 3)); g.lineTo(mx + 5, my + (mk < 0 ? -3 : 3)); g.lineTo(mx, my + (mk < 0 ? 5 : -5)); g.closePath(); g.fill(); }
    if (this.show.labels) this.label(g, w, 1);
  }
  label(g, w, a) {
    const C = this.col, s = clamp(this.wh * .36, 10.5, 16), x = w.x + w.side * (this.ww * .5 + (this.tall ? 5 : 7)), k = this.keys && this.keys.get(w.p); g.textAlign = w.side > 0 ? 'left' : 'right'; g.textBaseline = 'middle'; g.globalAlpha = a; g.fillStyle = C.ink; g.font = `${w.home || w.king ? 700 : 560} ${s}px Anek, sans-serif`; g.fillText(this.deva ? DEVA[w.l] : SHORT[w.l], x, w.y - this.wh * .04);
    if (k) { g.font = `600 ${s * .72}px Anek, sans-serif`; g.globalAlpha = a * .55; g.fillText(k, x, w.y - this.wh * .04 - s * .95); } g.globalAlpha = 1;
  }
  singer(g, x, b, h) { // whoever is singing runs from window to window
    const C = this.col, s = h / 40, m = this.pluckPulse; g.save(); g.translate(x, b); g.scale(s, s); g.lineWidth = 1.2; g.strokeStyle = C.ink;
    g.fillStyle = C.body; g.beginPath(); g.moveTo(-13, 2); g.quadraticCurveTo(-13, -13, 0, -14); g.quadraticCurveTo(13, -13, 13, 2); g.fill(); g.stroke();
    g.fillStyle = C.trim; g.beginPath(); g.moveTo(-3, -31); g.bezierCurveTo(12, -34, 13, -18, 12, 2); g.lineTo(5, 2); g.lineTo(3, -14); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#A5683F'; g.beginPath(); g.ellipse(-1.5, -20.5, 7, 8.4, 0, 0, TAU); g.fill(); g.stroke(); // face, looking left at the ribbon
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(-6.5, -25.5); g.bezierCurveTo(-5, -31, 6, -31, 7, -21); g.bezierCurveTo(4, -25, -2, -27, -6.5, -25.5); g.fill();
    g.beginPath(); g.ellipse(-4.6, -21, 2.1, 1, -.1, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-5.2, -15.6, 1.5, .7 + 2 * m, 0, 0, TAU); g.fill();
    g.fillStyle = C.lit; g.beginPath(); g.arc(4.2, -17, 1.5, 0, TAU); g.fill(); g.restore();
  }
  paintRibbon(g) {
    const C = this.col, tr = this.track, v = this.speed, now = tr.t, n = Math.floor(this.px / 2), xs = [], ys = [], ws = [], runs = [];
    if (now <= 0) return;
    let hi = tr.hits.length - 1; while (hi > 0 && tr.hits[hi].t > now) hi--;
    let run = null;
    for (let i = 0; i <= n; i++) {
      const x = this.px - i * 2, t = now - i * 2 / v; if (t < 0) break;
      const c = tr.at(t);
      if (c !== c) { run = null; continue; }
      while (hi > 0 && tr.hits[hi].t > t) hi--;
      const h = tr.hits[hi], age = h && h.t <= t ? t - h.t : 1, amp = h ? h.amp : .7, wd = (this.tall ? 1.6 : 2.2) + (this.tall ? 5 : 7.5) * amp * Math.exp(-age * 1.5) * Math.min(1, age * 40 + .35);
      if (!run) { run = { p: [] }; runs.push(run); }
      run.p.push([x, this.yOf(c) + this.wave(x), wd, h && h.tihai]);
    }
    for (const r of runs) { const p = r.p; if (p.length < 2) continue; g.beginPath(); g.moveTo(p[0][0], p[0][1] - p[0][2]); for (const q of p) g.lineTo(q[0], q[1] - q[2]); for (let i = p.length - 1; i >= 0; i--) g.lineTo(p[i][0], p[i][1] + p[i][2]); g.closePath(); g.fillStyle = C.rib; g.fill(); g.lineWidth = 1.25; g.strokeStyle = C.night > .2 ? C.dark : C.cloud; g.stroke(); }
    // names of the notes held long enough to read
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `600 ${this.tall ? 13 : 16}px Anek, sans-serif`;
    for (let i = tr.hits.length - 1; i >= 0; i--) { const h = tr.hits[i]; if (h.t > now) continue; const x = this.px - (now - h.t) * v; if (x < 14) break; if (h.p == null) continue; const y = this.yOf(h.c) + this.wave(x); if (h.d > .32 && x < this.px - 14) { g.fillStyle = C.night > .2 || C.sky === PAL[3].sky ? C.on : C.ink; g.globalAlpha = clamp((this.px - 14 - x) / 20, 0, 1) * clamp((x - 10) / 60, 0, 1); g.fillText(SHORT[letter(h.p)], x + 8, y - (this.tall ? 11 : 15)); g.globalAlpha = 1; } if (h.tihai) { g.fillStyle = [C.trim, C.shut, C.lit][h.tihai - 1]; g.beginPath(); g.arc(x, y, this.tall ? 4 : 6, 0, TAU); g.fill(); g.stroke(); } }
  }
  wave(x) { return this.calm ? 0 : Math.sin(x * .011 + this.clock * .9) * 5 * clamp((this.px - x) / 260, 0, 1); }
  paintLamps(g) {
    const L = this.lamps; if (!L) return;
    const C = this.col, n = 16, x0 = this.tall ? 16 : this.W * .03, x1 = this.tall ? this.W - 16 : this.tx - 30, y = this.tall ? this.ground - 4 : this.ground + (this.H - this.ground) * .52, s = this.tall ? .62 : 1;
    for (let i = 0; i < n; i++) { const x = lerp(x0, x1, i / (n - 1)), on = Math.floor(L.beat) === i + 1, f = on ? 1 - (L.beat % 1) * .75 : L.all ? .8 : 0, big = i === 0 ? 1.5 : i % 4 === 0 ? 1.15 : .9, q = big * s; g.lineWidth = 1.4; g.strokeStyle = C.ink; g.fillStyle = i === 8 ? C.wall : i === 0 ? C.lit : C.trim; g.beginPath(); g.moveTo(x - 9 * q, y); g.quadraticCurveTo(x, y + 13 * q, x + 9 * q, y); g.closePath(); g.fill(); g.stroke(); if (f > .02) { g.fillStyle = C.lit; g.beginPath(); g.moveTo(x, y - (22 * f + 6) * q); g.quadraticCurveTo(x + 7 * q, y - 5 * q, x, y - 1); g.quadraticCurveTo(x - 7 * q, y - 5 * q, x, y - (22 * f + 6) * q); g.fill(); g.stroke(); } }
  }
  paintInst(g) {
    if (this.hideInst) return;
    const C = this.col;
    if (this.tall) { const y = this.H - 20, w = this.W / 3; this.insts = ['lead', 'drone', 'tabla'].map((k, i) => ({ k, x: w * (i + .5), y, w: w * .9, h: this.H - this.ground - 20 })); }
    for (const i of this.insts || []) { const s = Math.min(i.h / 150, i.w / 104), off = this.mute[i.k]; g.save(); g.translate(i.x, i.y - 5 * s); g.scale(s, s); if (this.tall) g.scale(1.15, 1.15); g.globalAlpha = off ? .38 : 1; g.lineWidth = 1.6; g.strokeStyle = C.ink; g.lineJoin = 'round'; (i.k === 'tabla' ? this.tabla : i.k === 'drone' ? this.tanpura : this.voice === 'flute' ? this.flute : this.sitar).call(this, g, C); g.globalAlpha = 1; if (off) { g.strokeStyle = C.cloud; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-26, -70); g.lineTo(26, -14); g.stroke(); } g.restore(); }
  }
  lute(g, C, { lean, body, neck, frets, len, gourd, pulse }) {
    g.save(); g.rotate(lean + .02 * Math.sin(this.clock * 40) * pulse); g.fillStyle = neck; g.fillRect(-4.5, -len, 9, len - 30); g.strokeRect(-4.5, -len, 9, len - 30);
    if (frets) { g.strokeStyle = C.lit; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 11; k++) { const yy = -len + 14 + k * (len - 56) / 11; g.moveTo(-6, yy); g.quadraticCurveTo(0, yy - 3, 6, yy); } g.stroke(); g.strokeStyle = C.ink; g.lineWidth = 1.6; }
    g.fillStyle = C.lit; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(-8, -len + 6 + k * 9, 2.6, 0, TAU); g.arc(8, -len + 10 + k * 9, 2.6, 0, TAU); g.fill(); }
    if (gourd) { g.fillStyle = body; g.beginPath(); g.arc(0, -len + 34, 11, 0, TAU); g.fill(); g.stroke(); g.fillStyle = neck; g.fillRect(-4.5, -len + 22, 9, 26); }
    g.fillStyle = body; g.beginPath(); g.moveTo(-5, -44); g.bezierCurveTo(-34, -36, -32, 0, 0, 0); g.bezierCurveTo(32, 0, 34, -36, 5, -44); g.closePath(); g.fill(); g.stroke(); g.fillStyle = mixHex(body, '#F5E3B8', .72); g.beginPath(); g.ellipse(0, -20, 16, 15, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = C.cloud; g.fillRect(-8, -16, 16, 4); g.strokeRect(-8, -16, 16, 4);
    g.lineWidth = 1; for (const q of [-2.4, 0, 2.4]) { const a = pulse * 3.4 * Math.sin(this.clock * 90 + q); g.beginPath(); g.moveTo(q, -14); g.quadraticCurveTo(q + a, -len * .5, q, -len + 4); g.stroke(); }
    g.restore();
  }
  sitar(g, C) { this.lute(g, C, { lean: .3, body: '#B5532B', neck: '#7A2F1A', frets: true, gourd: true, len: 124, pulse: this.pluckPulse }); }
  tanpura(g, C) { this.lute(g, C, { lean: -.05, body: '#C98A2B', neck: '#8A4A1C', frets: false, len: 128, pulse: this.dronePulse }); }
  flute(g, C) { g.save(); g.translate(0, -44); g.rotate(-.5 + .03 * Math.sin(this.clock * 6) * this.pluckPulse); g.fillStyle = '#D8A441'; g.fillRect(-48, -5.5, 96, 11); g.strokeRect(-48, -5.5, 96, 11); g.fillStyle = C.trim; for (const x of [-46, -34, 30, 42]) g.fillRect(x, -5.5, 4, 11); g.fillStyle = C.ink; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-10 + k * 7, 0, 2, 0, TAU); g.fill(); } g.beginPath(); g.arc(-26, 0, 2.6, 0, TAU); g.fill(); g.strokeStyle = C.lit; g.lineWidth = 2; g.beginPath(); g.moveTo(46, 5); g.quadraticCurveTo(52, 22, 45, 34); g.stroke(); g.restore(); }
  tabla(g, C) {
    const b = this.bayan || 0, t = this.beatPulse; const drum = (x, w, h, col, p, bow) => { g.fillStyle = C.trim; g.beginPath(); g.ellipse(x, -2, w * .58, 5, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = col; g.beginPath(); if (bow) { g.moveTo(x - w * .5, -h); g.bezierCurveTo(x - w * .72, -h * .35, x - w * .4, -3, x, -3); g.bezierCurveTo(x + w * .4, -3, x + w * .72, -h * .35, x + w * .5, -h); } else { g.moveTo(x - w * .42, -h); g.lineTo(x - w * .54, -4); g.lineTo(x + w * .54, -4); g.lineTo(x + w * .42, -h); } g.closePath(); g.fill(); g.stroke(); g.strokeStyle = C.cloud; g.lineWidth = 1.1; g.beginPath(); for (let k = 0; k < 5; k++) { const u = x - w * .4 + k * w * .2; g.moveTo(u, -h + 3); g.lineTo(u + w * .05, -12); g.lineTo(u + w * .1, -h + 3); } g.stroke(); g.strokeStyle = C.ink; g.lineWidth = 1.6; g.fillStyle = '#F5E9CF'; const hy = -h - p * 5; g.beginPath(); g.ellipse(x, hy, w * (bow ? .5 : .42), 6.5, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = C.ink; g.beginPath(); g.ellipse(x + (bow ? w * .1 : 0), hy, w * .19, 3, 0, 0, TAU); g.fill(); if (p > .08) { g.globalAlpha *= p; g.strokeStyle = C.lit; g.lineWidth = 2.5; for (const r of [1, 1.5]) { g.beginPath(); g.ellipse(x, hy - 7 * r, w * .3 * r, 5 * r, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } g.globalAlpha = this.mute.tabla ? .38 : 1; g.strokeStyle = C.ink; g.lineWidth = 1.6; } };
    drum(-24, 44, 40, '#8FA3B0', b, true); drum(25, 36, 46, '#7A3B1E', t, false);
  }
}
