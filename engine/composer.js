// Plans a whole performance: alap (slow, no beat), jor (a pulse appears), gat (a tune over the 16-beat tala),
// taan (fast runs) and a tihai (one phrase three times, landing on beat one).
// Every melody note comes out of the automaton or the rule book's own phrases.
import { Automaton, parseWeights } from './automaton.js';
import { parsePhrase } from './phrases.js';
import { rng, letter, parseNote, pc } from './notes.js';

// 16-beat stroke patterns, in beats from the start of the tune's lead-in.
// masit: diri da diri da ra, da da ra, twice, starting on beat 12.
const GATS = [
  { name: 'masit', start: 12, slots: [[0, .5, 'di'], [.5, .5, 'ri'], [1, 1, 'da'], [2, .5, 'di'], [2.5, .5, 'ri'], [3, 1, 'da'], [4, 1, 'ra'], [5, 1, 'da'], [6, 1, 'da'], [7, 1, 'ra'],
    [8, .5, 'di'], [8.5, .5, 'ri'], [9, 1, 'da'], [10, .5, 'di'], [10.5, .5, 'ri'], [11, 1, 'da'], [12, 1, 'ra'], [13, 1, 'da'], [14, 1, 'da'], [15, 1, 'ra']] },
  { name: 'khali', start: 9, slots: [[0, 1, 'da'], [1, .5, 'di'], [1.5, .5, 'ri'], [2, 1, 'da'], [3, 1, 'ra'], [4, 1, 'da'], [5, .5, 'di'], [5.5, .5, 'ri'], [6, 1, 'da'], [7, 1, 'ra'],
    [8, 2, 'da'], [10, 1, 'da'], [11, 1, 'ra'], [12, 1.5, 'da'], [13.5, .5, 'ra'], [14, 1, 'da'], [15, 1, 'ra']] },
  { name: 'seven', start: 7, slots: [[0, .5, 'di'], [.5, .5, 'ri'], [1, .5, 'di'], [1.5, .5, 'ri'], [2, 1, 'da'], [3, 1, 'ra'], [4, 1, 'da'], [5, 1, 'da'], [6, 1.5, 'da'], [7.5, .5, 'ra'],
    [8, 1, 'da'], [9, 1, 'ra'], [10, 2, 'da'], [12, 1, 'da'], [13, .5, 'di'], [13.5, .5, 'ri'], [14, 1, 'da'], [15, 1, 'ra']] },
];
export const THEKA = ['dha', 'dhin', 'dhin', 'dha', 'dha', 'dhin', 'dhin', 'dha', 'dha', 'tin', 'tin', 'ta', 'ta', 'dhin', 'dhin', 'dha'];

export class Composer {
  constructor(book, { seed = 1, motif = null } = {}) {
    this.book = book; this.r = rng(seed); this.motif = motif;
    const hi = book.register === 'high' ? 19 : 17, lo = book.register === 'low' ? -12 : -8;
    this.A = new Automaton(book, { lo, hi });
    this.rest = parseWeights(book.rest); this.open = parseWeights(book.open);
    this.bank = book.phrases ? book.phrases.map(parsePhrase) : [];
    this.scale = book.notes.split(' ');
    this.t = 0; this.last = null; this.soft = 0; this.line = []; // line = the unbroken melody of the tune section, repeats left out
  }
  restW(p) { return this.rest[letter(p)] || 0; }
  node(p) { return this.A.index.get(String(p)); }
  nearest(l, p) { // pitch with letter l closest to p, inside the range
    let best = null;
    for (const q of this.A.notes) if (letter(q) === l && (best === null || Math.abs(q - p) < Math.abs(best - p))) best = q;
    return best;
  }
  startNote(around) {
    const ks = Object.keys(this.open).filter(k => this.node(parseNote(k)) !== undefined);
    const ws = ks.map(k => this.open[k] * Math.exp(-(((parseNote(k) - around) / 5) ** 2)) + 1e-6);
    return parseNote(this.r.pick(ks, ws));
  }

  // Which rule does this step show off? Used to light up the signs on screen.
  tag(line, i, rests) {
    const b = this.book, p = line[i], l = letter(p), prev = line[i - 1], tags = [];
    if (i > 0 && p > prev + 1) {
      const over = [];
      for (let q = prev + 1; q < p; q++) if (this.scale.includes(letter(q))) over.push(letter(q));
      if (over.length && p - prev < 6) tags.push({ k: 'skip', on: over });
    }
    if (i > 0 && p < prev && (b.downOnly || '').includes(l)) tags.push({ k: 'oneway', on: [l] });
    if (i > 0 && ((b.exitUp || '').includes(letter(prev)) || (b.exitDown || '').includes(letter(prev)))) tags.push({ k: 'oneway', on: [letter(prev)] });
    if (i > 1 && b.never && b.never.length && (p - prev) * (prev - line[i - 2]) < 0) tags.push({ k: 'detour', on: [letter(prev)] });
    if (b.swing && b.swing[l]) tags.push({ k: 'swing', on: [l] });
    if (rests && l === b.vadi) tags.push({ k: 'king', on: [l] });
    if (rests && l === 'S') tags.push({ k: 'home', on: ['S'] });
    return tags;
  }
  doors(line, i) { // what was open just before note i
    if (i === 0) return [];
    return this.A.next(line.slice(0, i)).map(e => e.p);
  }
  dress(p, prev) { // ornaments the raga asks for on this step
    const b = this.book, l = letter(p), o = {};
    if (prev != null && b.slide && b.slide.split(' ').includes(letter(prev) + '>' + l) && Math.abs(p - prev) < 8) o.slide = true;
    else if (b.kan && b.kan[l] && this.r.chance(.55)) { const k = this.nearest(b.kan[l], p + 2); if (k !== null && k !== p && Math.abs(k - p) < 6) o.kan = k; }
    if (b.swing && b.swing[l]) o.swing = true;
    return o;
  }

  // --- free-time phrases -------------------------------------------------------------------------
  say(line, dur, extra = {}) { // line of pitches + durations -> notes with times, starting at this.t
    const notes = [];
    let t = this.t, solo = [];
    line.forEach((p, i) => {
      if (solo[solo.length - 1] !== p) solo.push(p);
      const isRest = i === line.length - 1 || (extra.rests && extra.rests[i]);
      const o = extra.orn && extra.orn[i] ? extra.orn[i] : this.dress(p, i ? line[i - 1] : null);
      notes.push({ t, d: dur[i], p, rest: isRest, amp: extra.amp ? extra.amp[i] : .62 + .2 * this.r() + (isRest ? .12 : 0), ...o,
        stroke: extra.stroke ? extra.stroke[i] : null, tags: this.tag(solo, solo.length - 1, isRest), doors: this.doors(solo, solo.length - 1) });
      if (extra.breath && extra.breath[i]) { notes[notes.length - 1].breath = true; solo = []; }
      t += dur[i];
    });
    this.t = t; this.last = line[line.length - 1];
    return notes;
  }
  bankPhrase(ph, u, ambit) {
    const line = [], dur = [], rests = [], orn = [], breath = [];
    for (const n of ph.notes) {
      if (ambit && (n.p < ambit[0] || n.p > ambit[1])) return null;
      if (!this.A.notes.includes(n.p)) return null;
      const quick = !this.restW(n.p) && !n.hold;
      line.push(n.p); dur.push(u * ((quick ? .72 : .95) + n.hold * 1.15) * this.r.range(.92, 1.1) + (n.breath ? u * .9 : 0));
      rests.push(n.breath && this.restW(n.p) > 0); breath.push(n.breath && this.restW(n.p) > 0);
      orn.push({ ...(n.slide ? { slide: true } : {}), ...(n.kan !== null ? { kan: n.kan } : {}), ...(n.swing || (this.book.swing && this.book.swing[letter(n.p)]) ? { swing: true } : {}) });
    }
    dur[dur.length - 1] += u * 1.2;
    return this.say(line, dur, { rests, orn, breath });
  }
  drawPhrase({ from, to, ambit, u, len, end }) {
    const want = end || (p => (p === to ? 1 : 0)), mid = (from + (to ?? from)) / 2;
    const n0 = this.node(from);
    for (let tries = 0; tries < 8; tries++) {
      const L = len + (tries >> 1) * (tries % 2 ? 1 : -1);
      if (L < 2) continue;
      const line = this.A.draw(this.r, { from: n0, len: L, end: p => want(p), flow: 1.9,
        shape: (i, p) => (p < ambit[0] || p > ambit[1] ? 0 : Math.exp(-(((p - (from + (to ?? mid) * 0 + ((to ?? mid) - from) * (i / (L - 1)))) / 4.2) ** 2)) * (p === this.nearest(this.book.vadi, p) ? 1.35 : 1)) });
      if (!line) continue;
      const dur = line.map((p, i) => {
        const w = this.restW(p);
        if (i === L - 1) return u * this.r.range(4.4, 6.2);
        if (!w) return u * this.r.range(.62, .85);
        return u * (this.r.chance(.24) ? this.r.range(2, 2.9) : this.r.range(.8, 1.25));
      });
      return this.say(line, dur);
    }
    return null;
  }

  // --- sections ----------------------------------------------------------------------------------
  *alap(size) {
    const b = this.book, u = b.register === 'low' ? .4 : .35, bank = this.bank;
    const sec = (notes, focus) => ({ section: 'alap', notes, focus });
    const sigs = bank.filter(p => p.role === 'sig'), rises = bank.filter(p => p.role === 'rise'), falls = bank.filter(p => p.role === 'fall'), lows = bank.filter(p => p.role === 'low');
    const gap = k => { this.t += u * k; };
    // Vistar: open the octave one resting note at a time. Never go more than one note past what has been heard.
    yield sec(this.say([0], [u * 5.5], { orn: [{}] }), 0); gap(.6);
    if (size > 1 && lows.length) { const n = this.bankPhrase(this.r.pick(lows), u); if (n) { yield sec(n, 0); gap(1); } }
    if (sigs.length) { yield { ...sec(this.bankPhrase(sigs[0], u), 0), sign: true }; gap(1.1); }
    const ladder = this.A.notes.filter(p => p > 0 && p <= (b.register === 'low' ? 9 : 12) && this.restW(p) > 0);
    let climb = ladder;
    if (size === 1) { // short form: king note, then the upper Sa
      const k = this.nearest(b.vadi, 5);
      climb = [...new Set([k > 0 && k < 12 ? k : ladder[0], 12])];
    }
    for (const f of climb) {
      const above = this.A.notes.find(p => p > f) ?? f, ambit = [this.A.lo, f === 12 ? 16 : above];
      const from = this.startNote(this.r.range(0, Math.min(f, 5)));
      const start = from >= ambit[0] && from <= ambit[1] && from !== f ? from : 0;
      const fit = rises.filter(p => p.notes[p.notes.length - 1].p === f && Math.max(...p.notes.map(n => n.p)) <= ambit[1]);
      const n = fit.length && this.r.chance(size === 1 ? .9 : .5) ? this.bankPhrase(this.r.pick(fit), u) : this.drawPhrase({ from: start, to: f, ambit, u, len: this.r.int(4, 7) });
      if (n) { yield sec(n, f); gap(this.r.range(.7, 1.2)); }
      if (size > 1) {
        const m = this.drawPhrase({ from: f, to: f, ambit, u, len: this.r.int(4, 7) });
        if (m) { yield sec(m, f); gap(1); }
        if (this.r.chance(.6)) { const c = this.drawPhrase({ from: f, to: 0, ambit, u, len: this.r.int(4, 8) }); if (c) { yield sec(c, 0); gap(1.2); } }
      }
    }
    const down = falls.filter(p => p.notes[p.notes.length - 1].p === 0), top = falls.filter(p => p.notes[0].p >= 9 && p.notes[p.notes.length - 1].p !== 0);
    if (top.length) { yield sec(this.bankPhrase(this.r.pick(top), u), 7); gap(.8); }
    const closing = sigs[1] && sigs[1].notes[sigs[1].notes.length - 1].p === 0 ? sigs[1] : this.r.pick(down.length ? down : [null]);
    const end = closing ? this.bankPhrase(closing, u) : this.drawPhrase({ from: this.last ?? 7, to: 0, ambit: [this.A.lo, 12], u, len: 6 });
    if (end) { yield sec(end, 0); gap(1.2); }
  }

  *jor(bars) { // a pulse, no tabla yet: melody on the beat, drone strings in the cracks
    const q = .3;
    let from = 0;
    const tops = bars > 2 ? [5, 7, 9, 12, 14, 12] : [this.nearest(this.book.vadi, 5), 12, 7];
    for (let k = 0; k < bars; k++) {
      const top = tops[k % tops.length], last = k === bars - 1;
      const line = this.A.draw(this.r, { from: this.node(from), len: 12, flow: 2.2, end: p => this.restW(p) * (last ? (p === 0 ? 1 : 0) : 1),
        shape: (i, p) => Math.exp(-(((p - top * Math.sin(Math.PI * Math.min(1, (i + 1) / (last ? 11 : 13)))) / 3.6) ** 2)) });
      if (!line) { from = 0; continue; }
      const dur = [], amp = [], stroke = [], drone = [];
      let t = this.t;
      line.forEach((p, i) => {
        const long = i === 11 ? 4 : i % 4 === 3 ? 2 : 1;
        dur.push(q * long); amp.push(i % 4 === 0 ? .86 : .68); stroke.push(i % 2 ? 'ra' : 'da');
        for (let j = 1; j < long; j++) drone.push({ t: t + q * j, amp: .3 });
        t += q * long;
      });
      yield { section: 'jor', notes: this.say(line, dur, { amp, stroke, orn: line.map(p => (this.book.swing && this.book.swing[letter(p)] ? {} : {})) }), drone, focus: top };
      from = line[line.length - 1];
      if (this.node(from) === undefined) from = 0;
    }
  }

  // Fill `slots` with a legal line. `strong(i)` marks slots where the line leans on a note, so it has to be a resting note.
  //   hist : what was just played, so the join is legal too
  //   then : what comes next, for the same reason (several continuations may be given)
  fill(slots, { hist = null, first = null, target, strong = () => 0, then = [], sigma = 3, flow = 2, repeats = 0, endW = null }) {
    const A = this.A, n = slots.length, moves = [];
    for (let i = 1; i < n; i++) moves.push(!(slots[i][2] === 'ri' || (repeats && !strong(i) && this.r.chance(repeats))));
    const at = [0]; moves.forEach((m, i) => { if (m) at.push(i + 1); });
    const len = at.length;
    const shape = (k, p) => Math.exp(-(((p - target(at[k] / (n - 1))) / sigma) ** 2)) * (strong(at[k]) ? (this.restW(p) + this.soft) * (letter(p) === this.book.vadi ? 2 : 1) : 1);
    let starts;
    if (hist && hist.length) {
      const h = A.follow(this.recent(hist));
      starts = h < 0 ? [] : [h, ...A.nodes[h].out.map(e => e.to)];
    } else starts = A.notes.filter(p => Math.abs(p - target(0)) < 5).map(p => this.node(p));
    if (first !== null) starts = starts.filter(s => A.nodes[s].p === first);
    const ws = starts.map(s => shape(0, A.nodes[s].p) + 1e-9);
    const end = (p, node) => (then.every(t => A.walk(node, t) >= 0) ? 1 : 0) * (endW ? endW(p) : 1) * shape(len - 1, p);
    while (starts.length) {
      const s = this.r.pick(starts, ws), line = A.draw(this.r, { from: s, len, flow, shape, end });
      if (line) {
        const out = [];
        let c = 0;
        for (let i = 0; i < n; i++) { if (i && moves[i - 1]) c++; out.push(line[c]); }
        return out;
      }
      const k = starts.indexOf(s); starts.splice(k, 1); ws.splice(k, 1);
    }
    return null;
  }
  recent(line) { return line.filter((p, i) => !i || p !== line[i - 1]).slice(-this.A.depth - 1); }
  joins(a, b) { return this.A.follow([...this.recent(a), ...b]) >= 0; }
  // Repeated notes are one move for the rules, so tags and doors are worked out on the line without repeats.
  place(line, slots, t0, beat, { amp = 1, section, rests = [], extra = {} } = {}) {
    const notes = [], solo = this.line;
    line.forEach((p, i) => {
      const same = solo.length && p === solo[solo.length - 1];
      if (!same) solo.push(p);
      const j = solo.length - 1, [b, d, s] = slots[i], fast = d * beat < .16;
      const o = fast || s === 'di' || s === 'ri' || same ? {} : this.dress(p, j ? solo[j - 1] : null);
      if (d * beat < .5) delete o.swing;
      if (d * beat < .3) delete o.kan;
      notes.push({ t: t0 + b * beat, d: d * beat, p, rest: !!rests[i], stroke: s, amp: amp * (s === 'da' ? .84 : s === 'ra' ? .7 : .6) + .06 * this.r(), ...o,
        tags: same ? [] : this.tag(solo, j, rests[i]), doors: this.doors(solo, j), ...extra });
    });
    this.last = line[line.length - 1];
    return { section, notes };
  }

  makeTune() {
    const g = this.r.pick(GATS), b = this.book;
    const beatOf = i => ((g.start - 1 + g.slots[i][0]) % 16) + 1;
    const strong = i => { const x = beatOf(i); return x === 1 || x === 5 || x === 13 ? 1 : 0; };
    const mid = b.register === 'high' ? 9 : b.register === 'low' ? 2 : 4.5;
    const king = this.nearest(b.vadi, mid + 1), samAt = g.slots.findIndex((s, i) => beatOf(i) === 1);
    const lead = samAt / (g.slots.length - 1);
    let tune = null, anta = null;
    const round = (line, i) => this.joins(line, line.slice(0, i));       // can it follow itself?
    if (this.motif && this.motif.length > 1) {                           // somebody's own phrase becomes the lead-in
      const own = this.spread(this.motif, samAt);
      for (let k = 0; k < 60 && !tune; k++) {
        const tail = this.fill(g.slots.slice(samAt), { hist: own, target: x => king * (1 - x) + own[0] * x, strong: i => strong(i + samAt), then: [own], repeats: .15, sigma: 3 + k / 10 });
        if (tail) tune = [...own, ...tail];
      }
    }
    for (let k = 0; k < 400 && !tune; k++) {
      const s = this.startNote(mid - 2), y = this.r.range(-1.5, 2);
      const line = this.fill(g.slots, { first: this.node(s) === undefined ? 0 : s, target: x => (x < lead ? s + (king - s) * (x / lead) : king + y * 2 * Math.sin((x - lead) / (1 - lead) * Math.PI * 1.5) - (king - s) * ((x - lead) / (1 - lead)) * .8),
        strong, repeats: .18, sigma: 2.9 + Math.min(k / 12, 6) }); if (k === 200) this.soft = .02; // a home-made raga may not reach its resting notes in time
      if (line && round(line, samAt) && new Set(line).size >= Math.min(5 - k / 20, this.scale.length)) tune = line;
    }
    for (let k = 0; k < 200 && !anta; k++) {
      const line = this.fill(g.slots, { hist: tune, target: x => (x < lead ? 5 + 7 * (x / lead) : 12 + 2.4 * Math.sin((x - lead) / (1 - lead) * Math.PI) - 5 * Math.max(0, x - .75) * 4), strong: i => (beatOf(i) === 1 ? 1 : 0), then: [tune.slice(0, samAt)], sigma: 2.6 + Math.min(k / 16, 6), repeats: .15 });
      if (line && round(line, samAt)) anta = line;
    }
    anta = anta || tune;
    return { g, tune, anta, beatOf, samAt };
  }
  spread(m, n) { // stretch or trim a phrase to n slots by repeating notes, never by inventing any
    if (m.length >= n) return m.slice(m.length - n);
    const out = [];
    for (let i = 0; i < n; i++) out.push(m[Math.min(m.length - 1, Math.floor(i * m.length / n))]);
    return out;
  }

  *gat(plan, bpm0) {
    const tn = this.makeTune(), g = tn.g, lead = 17 - g.start; // beats from lead-in to beat one
    let bpm = bpm0, beat = 60 / bpm;
    let sam = this.t + lead * beat;                           // time of the next beat one
    const mukhda = g.slots.filter(s => s[0] < lead), nM = mukhda.length;
    const tabla = (t0, from, to, style) => {                  // theka from beat `from` up to `to` (1-based)
      const out = [];
      for (let k = from; k < to; k++) {
        const bol = THEKA[(k - 1) % 16], t = t0 + (k - 1) * beat;
        out.push({ t, bol, beat: ((k - 1) % 16) + 1, amp: k === 1 ? 1 : k % 4 === 1 ? .86 : .7 });
        if (style === 'fill' && k >= 13 && k < 17) for (const [o, x] of [[.25, 'te'], [.5, k % 2 ? 'ghe' : 'ra'], [.75, 'te']]) out.push({ t: t + o * beat, bol: x, amp: .42 });
        else if (this.r.chance(.24)) out.push({ t: t + .5 * beat, bol: k > 8 && k < 13 ? 'ta' : this.r.pick(['ghe', 'na', 'te']), amp: .36 });
      }
      return out;
    };
    const sitarRests = i => tn.beatOf(i) === 1;
    // lead-in, before the tabla enters
    yield { ...this.place(tn.tune.slice(0, nM), g.slots.slice(0, nM), sam - lead * beat, beat, { section: 'gat' }), tabla: [], sam: null, bpm, label: 'tune' };
    for (let c = 0; c < plan.length; c++) {
      const what = plan[c], nextWhat = plan[c + 1];
      const back = g.start - 1;                               // beats before the lead-in returns
      const t0 = sam;
      const lineOf = nextWhat === 'antara' ? tn.anta : tn.tune;
      let notes = [], label = what, info = null;
      const bodySlots = g.slots.slice(nM).map(s => [s[0] - lead, s[1], s[2]]);
      const leadIn = () => this.place(lineOf.slice(0, nM), g.slots.slice(0, nM), t0 + back * beat, beat, { section: 'gat' }).notes;
      if (what === 'tune' || what === 'antara') {
        const src = what === 'antara' ? tn.anta : tn.tune;
        notes = this.place(src.slice(nM), bodySlots, t0, beat, { section: 'gat', rests: bodySlots.map((s, i) => sitarRests(i + nM) && this.restW(src[i + nM]) > 0) }).notes;
        if (nextWhat) notes = notes.concat(leadIn());
      } else if (what === 'vistar' || what === 'taan' || what === 'taan4') {
        const per = what === 'taan4' ? 4 : 2, n = back * per, slots = [];
        for (let i = 0; i < n; i++) slots.push([i / per, 1 / per, i % 2 ? 'ra' : 'da']);
        const startP = lineOf[0], waves = what === 'taan4' ? 2.5 : 1.5, up = this.r.range(8, 12), base = this.r.range(-1, 2);
        let line = null;
        for (let k = 0; k < 12 && !line; k++) line = this.fill(slots, { hist: this.line, then: [lineOf.slice(0, nM)], flow: what === 'vistar' ? 1.8 : 5, sigma: (what === 'vistar' ? 3 : 2.6) + k,
          target: x => { const w = Math.abs(((x * waves + .02) % 1) * 2 - 1); return x > .94 ? startP : base + up * (1 - w) * (.62 + .38 * x) + (startP - base) * Math.max(0, (x - .8) * 5) * .6; } });
        if (line) notes = this.place(line, slots, t0, beat, { section: 'gat', amp: what === 'taan4' ? .86 : .95 }).notes;
        notes = notes.concat(leadIn());
      } else if (what === 'tihai') {
        // three times the phrase, two gaps, and the last stroke is beat one: 3a + 2g = 33 quarter-beats from beat 9
        const [a, gp] = this.r.pick([[9, 3], [7, 6], [9, 3]]);
        const pre = [];
        for (let i = 0; i < 16; i++) pre.push([i / 2, .5, i % 2 ? 'ra' : 'da']);
        const land = this.restW(0) ? (this.book.register === 'high' ? 12 : 0) : this.nearest(this.book.vadi, 4);
        const slots = [];
        for (let i = 0; i < a; i++) slots.push([i / 4, 1 / 4, i % 2 ? 'ra' : 'da']);
        let ph = null, run = null;
        for (let k = 0; k < 60 && !run; k++) {
          ph = this.fill(slots, { target: x => land + (this.book.register === 'high' ? -1 : 1) * 7 * Math.sin(Math.PI * Math.min(1, x * 1.02 + .12)), endW: p => (p === land ? 1 : 0), flow: 3, sigma: 3 + k / 12 });
          if (!ph || !this.joins(ph, ph)) continue;                // it is played three times, so it must be able to follow itself
          run = this.fill(pre, { hist: this.line, then: [ph], target: x => 5 + 6 * Math.sin(x * Math.PI * 2), flow: 4, sigma: 3 + k / 12 });
        }
        notes = this.place(run, pre, t0, beat, { section: 'gat' }).notes;
        for (let k = 0; k < 3; k++) {
          const s0 = 8 + k * (a + gp) / 4;
          const sl = slots.map((s, i) => [s0 + s[0], i === a - 1 ? (k === 2 ? 8 : (gp + 1) / 4) : .25, s[2]]);
          notes = notes.concat(this.place(ph, sl, t0, beat, { section: 'gat', amp: 1 + k * .08, rests: sl.map((s, i) => i === a - 1), extra: { tihai: k + 1 } }).notes);
        }
        info = { a, g: gp, from: t0 + 8 * beat, unit: beat / 4, land };
      }
      let tb;
      if (what === 'tihai') {
        tb = tabla(t0, 1, 9, '');
        const { a, g: gp } = info;
        for (let k = 0; k < 3; k++) for (let i = 0; i < a; i++) tb.push({ t: info.from + (k * (a + gp) + i) * info.unit, bol: i === a - 1 ? 'dha' : i % 2 ? 'te' : i % 4 ? 'na' : 'ghe', amp: i === a - 1 ? 1 : .55, tihai: k + 1 });
      } else tb = tabla(t0, 1, 17, what.startsWith('taan') || nextWhat === 'tihai' ? 'fill' : '');
      yield { section: 'gat', label, notes, tabla: tb, sam: t0, beat, bpm, tihai: info, cycle: c };
      sam += 16 * beat;
      this.t = sam;
      if (what !== 'tihai' && c > 0 && c % 2 === 1 && c < plan.length - 2) { bpm *= 1.05; beat = 60 / bpm; }
    }
    this.t = sam + 3.2;
  }

  // size 1: about two minutes. size 2: six or seven.
  *perform(size = 1) {
    this.t = .6;
    yield* this.alap(size);
    this.t += .2;
    yield* this.jor(size === 1 ? 3 : 8);
    this.t += .5;
    const plan = size === 1 ? ['tune', 'vistar', 'antara', 'tune', 'taan', 'taan4', 'tune', 'tihai']
      : ['tune', 'tune', 'vistar', 'tune', 'vistar', 'antara', 'antara', 'tune', 'taan', 'tune', 'taan', 'antara', 'taan4', 'tune', 'taan4', 'taan4', 'tune', 'tihai'];
    yield* this.gat(plan, size === 1 ? 126 : 108);
  }
}
export { pc };
