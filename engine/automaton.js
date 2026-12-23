// Turns a rule book into a finite automaton and draws phrases from it.
// A state is the last few notes. An edge exists only if every rule allows the next note,
// so anything drawn here is legal by construction. checker.js re-reads the result separately.
import { letter } from './notes.js';

export function parseMoves(str) {
  return (str || '').split(/\s+/).filter(Boolean).map(tok => {
    const m = /^([SrRgGmMPdDnN])(\d+)?(\?)?$/.exec(tok);
    if (!m) throw new Error('bad move: ' + tok);
    return { l: m[1], w: m[2] ? +m[2] : 1, ok: !m[3] };
  });
}
export function parseWeights(str) {
  const out = {};
  for (const tok of (str || '').split(/\s+/).filter(Boolean)) {
    const m = /^(\.?)([SrRgGmMPdDnN])('?)(\d+)?$/.exec(tok);
    if (!m) throw new Error('bad weight: ' + tok);
    out[m[1] + m[2] + m[3]] = m[4] ? +m[4] : 1;
  }
  return out;
}
export function parseNever(q) {
  const t = q.trim().split(/\s+/), notes = [], dirs = [];
  t.forEach((x, i) => (i % 2 ? dirs.push(x === '^' ? 1 : -1) : notes.push(x)));
  return { notes, dirs };
}

export function stepTo(p, l, dir) {
  for (let k = 1; k <= 12; k++) if (letter(p + dir * k) === l) return p + dir * k;
  return null;
}

export class Automaton {
  // loose = true also keeps the moves some teachers allow ('?' and soft patterns).
  constructor(book, { lo = -12, hi = 19, loose = false } = {}) {
    this.book = book; this.lo = lo; this.hi = hi; this.loose = loose;
    this.moves = Object.fromEntries(Object.entries(book.moves).map(([k, v]) => [k, { up: parseMoves(v[0]), down: parseMoves(v[1]) }]));
    this.never = (book.never || []).map(n => ({ ...n, ...parseNever(n.q) }));
    this.depth = Math.max(1, ...this.never.map(n => n.notes.length - 1));
    this.nodes = []; this.index = new Map();
    this.notes = [];
    const set = new Set(book.notes.split(' '));
    for (let p = lo; p <= hi; p++) if (set.has(letter(p))) this.notes.push(p);
    for (const p of this.notes) this.node([p]);
    for (let i = 0; i < this.nodes.length; i++) this.expand(i); // the list grows while we walk it
  }
  node(hist) {
    const h = hist.slice(-this.depth), key = h.join(',');
    let i = this.index.get(key);
    if (i === undefined) { i = this.nodes.length; this.index.set(key, i); this.nodes.push({ h, p: h[h.length - 1], out: null }); }
    return i;
  }
  matches(hist, pat) {
    const n = pat.notes.length;
    if (hist.length < n) return false;
    const tail = hist.slice(-n);
    for (let i = 0; i < n; i++) if (letter(tail[i]) !== pat.notes[i]) return false;
    for (let i = 1; i < n; i++) if (Math.sign(tail[i] - tail[i - 1]) !== pat.dirs[i - 1]) return false;
    return true;
  }
  expand(i) {
    const nd = this.nodes[i], out = [];
    const mv = this.moves[letter(nd.p)];
    for (const [dir, list] of [[1, mv.up], [-1, mv.down]]) {
      for (const e of list) {
        if (!e.ok && !this.loose) continue;
        const q = stepTo(nd.p, e.l, dir);
        if (q === null || q < this.lo || q > this.hi) continue;
        const hist = [...nd.h, q];
        const hit = this.never.find(n => this.matches(hist, n));
        if (hit && !(hit.soft && this.loose)) continue;
        out.push({ to: this.node(hist), p: q, w: e.w, dir });
      }
    }
    nd.out = out;
  }
  // The node reached after playing these notes, or -1 if they are not legal.
  follow(line) {
    let cur = this.index.get(String(line[0]));
    if (cur === undefined) return -1;
    for (let k = 1; k < line.length; k++) {
      if (line[k] === line[k - 1]) continue;
      const e = this.nodes[cur].out.find(x => x.p === line[k]);
      if (!e) return -1;
      cur = e.to;
    }
    return cur;
  }
  next(line) {
    const n = this.follow(line);
    return n < 0 ? [] : this.nodes[n].out;
  }
  // Keep walking from a node. Returns the node reached, or -1.
  walk(cur, notes) {
    for (const p of notes) {
      if (cur < 0) return -1;
      if (this.nodes[cur].p === p) continue;
      const e = this.nodes[cur].out.find(x => x.p === p);
      cur = e ? e.to : -1;
    }
    return cur;
  }
  // How many different legal phrases of `len` notes run from one note to another?
  count(from, to, len) {
    let cur = new Map([[this.index.get(String(from)), 1]]);
    for (let k = 1; k < len; k++) {
      const nx = new Map();
      for (const [i, c] of cur) for (const e of this.nodes[i].out) nx.set(e.to, (nx.get(e.to) || 0) + c);
      cur = nx;
    }
    let sum = 0;
    for (const [i, c] of cur) if (this.nodes[i].p === to) sum += c;
    return sum;
  }
  // Average number of open doors over all states a phrase can be in.
  openness() {
    let s = 0;
    for (const n of this.nodes) s += n.out.length;
    return s / this.nodes.length;
  }

  // Draw one phrase of `len` notes at random from all legal ones.
  //   from  : node index to start on
  //   end   : (pitch, node) => weight of ending there (0 = not allowed)
  //   shape : (i, pitch) => weight of being on that pitch at step i
  //   flow  : how much more likely it is to keep going the same way than to turn back
  // A backward pass first works out, for every state, how much weight still leads to a legal ending;
  // the forward pass then never walks into a dead end.
  draw(rand, { from, len, end, shape = () => 1, flow = 1.6 }) {
    const N = this.nodes.length;
    const B = new Array(len);
    B[len - 1] = new Float64Array(N);
    for (let i = 0; i < N; i++) B[len - 1][i] = end(this.nodes[i].p, i);
    for (let k = len - 2; k >= 0; k--) {
      const b = (B[k] = new Float64Array(N)), nxt = B[k + 1];
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (const e of this.nodes[i].out) if (nxt[e.to] > 0) s += this.weight(i, e, flow) * shape(k + 1, e.p) * nxt[e.to];
        b[i] = s;
      }
      let mx = 0;
      for (let i = 0; i < N; i++) if (b[i] > mx) mx = b[i];
      if (mx > 0) for (let i = 0; i < N; i++) b[i] /= mx;
    }
    if (!(B[0][from] > 0)) return null;
    const line = [this.nodes[from].p];
    let cur = from;
    for (let k = 1; k < len; k++) {
      const outs = this.nodes[cur].out;
      const ws = outs.map(e => this.weight(cur, e, flow) * shape(k, e.p) * B[k][e.to]);
      const e = rand.pick(outs, ws);
      cur = e.to; line.push(e.p);
    }
    return line;
  }
  weight(i, e, flow) {
    const h = this.nodes[i].h;
    if (h.length < 2) return e.w;
    const was = Math.sign(h[h.length - 1] - h[h.length - 2]);
    if (was === e.dir) return e.w * flow;
    return h[h.length - 2] === e.p ? e.w * 0.55 : e.w; // going straight back to where you came from is dull
  }

  // The legal phrase closest to what somebody played: fewest notes changed, added or dropped.
  repair(line, { endOnRest = true } = {}) {
    const N = this.nodes.length, L = line.length;
    const rest = parseWeights(this.book.rest);
    const restOk = p => letter(p) in rest;
    const cost = new Array((L + 1) * N).fill(Infinity), back = new Array((L + 1) * N).fill(null);
    const at = (i, n) => i * N + n;
    const sub = (a, b) => (a === b ? 0 : 0.9 + 0.12 * Math.abs(a - b));
    for (const p of this.notes) {
      const n = this.index.get(String(p));
      cost[at(1, n)] = sub(line[0], p); back[at(1, n)] = [0, -1, p];
    }
    for (let i = 1; i <= L; i++) {
      // extra notes put in without using up one of the player's (relax a few times)
      for (let r = 0; r < 3; r++) for (let n = 0; n < N; n++) {
        const c = cost[at(i, n)];
        if (c === Infinity) continue;
        for (const e of this.nodes[n].out) if (c + 0.75 < cost[at(i, e.to)] - 1e-9) { cost[at(i, e.to)] = c + 0.75; back[at(i, e.to)] = [i, n, e.p]; }
      }
      if (i === L) break;
      const want = line[i];
      for (let n = 0; n < N; n++) {
        const c = cost[at(i, n)];
        if (c === Infinity) continue;
        const stay = this.nodes[n].p === want ? 0 : 1; // drop the player's note, or repeat the same one
        if (c + stay < cost[at(i + 1, n)]) { cost[at(i + 1, n)] = c + stay; back[at(i + 1, n)] = [i, n, stay ? null : want]; }
        for (const e of this.nodes[n].out) {
          const v = c + sub(want, e.p);
          if (v < cost[at(i + 1, e.to)]) { cost[at(i + 1, e.to)] = v; back[at(i + 1, e.to)] = [i, n, e.p]; }
        }
      }
    }
    let best = -1, bc = Infinity;
    for (let n = 0; n < N; n++) {
      const c = cost[at(L, n)] + (endOnRest && !restOk(this.nodes[n].p) ? 5 : 0);
      if (c < bc) { bc = c; best = n; }
    }
    const out = [];
    let i = L, n = best;
    while (n >= 0) {
      const b = back[at(i, n)];
      if (!b) break;
      if (b[2] !== null) out.push(b[2]);
      [i, n] = b;
    }
    return { line: out.reverse(), cost: bc };
  }
}
