// A plucked string that leans on a gently curved bridge.
// The wave equation is solved point by point (finite differences). Near one end the string can touch
// a parabola; every time it slaps down on it, energy moves up into the high harmonics. That is the
// buzzing "jawari" of a sitar or tanpura. Nothing here is a recording.
export class BridgeString {
  constructor(fs, o = {}) {
    this.fs = fs; this.os = o.os || 2; this.k = 1 / (fs * this.os);
    this.t60 = o.t60 || 5;            // seconds, low partials
    this.t60hi = o.t60hi || 1.1;      // seconds at 3 kHz
    this.width = o.width || .035;     // bridge width as a part of the string length
    this.curve = o.curve || .9;       // depth of the parabola: y = -curve * x^2
    this.gap = o.gap || 0;            // lifts the string off the bridge a little
    this.thread = o.thread || 0;      // tanpura: position of the cotton thread
    this.G = o.hard || 1.4;               // how hard the bridge is
    this.max = 1400;
    this.y = new Float64Array(this.max); this.y1 = new Float64Array(this.max); this.y2 = new Float64Array(this.max);
    this.tmp = new Float64Array(this.max); this.b = new Float64Array(64); this.psi = new Float64Array(64);
    this.N = 0; this.f = 0; this.on = false; this.pl = 0;
    this.lx = 0; this.dc = 0;
  }
  // top: highest pitch (Hz) wanted before the next pluck. The grid is laid out for it.
  grid(top) {
    const N = Math.max(24, Math.min(this.max - 2, Math.floor(this.fs * this.os / (2 * top) * .99)));
    if (N === this.N) return;
    if (this.N && this.on) {
      for (const a of [this.y1, this.y2]) {
        for (let i = 0; i <= N; i++) { const x = i * this.N / N, j = Math.min(this.N - 1, x | 0), f = x - j; this.tmp[i] = a[j] * (1 - f) + a[j + 1] * f; }
        a.set(this.tmp.subarray(0, N + 1)); a[0] = 0; a[N] = 0;
      }
      this.psi.fill(0);
    } else { this.y1.fill(0); this.y2.fill(0); }
    this.N = N;
    this.nb = Math.max(3, Math.min(60, Math.round(this.width * N)));
    for (let i = 0; i <= this.nb; i++) { const x = i / N; this.b[i] = -this.curve * x * x - this.gap * x; }
    this.ti = this.thread ? Math.max(1, Math.round(this.thread * N)) : 0;
    const h = 1 / N;
    // loss: sigma0 for all, sigma1 grows with frequency squared (in wave number)
    const s = t => 6.91 / t, w3 = 3000;
    this.s0 = s(this.t60);
    this.s1w = Math.max(0, s(this.t60hi) - this.s0) / (w3 * w3);
    this.h = h;
  }
  pluck(amp, pos, ms = 1.1) { // a short push at `pos` (part of the length). amp = how far it moves, in thousandths of the length
    this.on = true; this.pa = amp * .0118; this.pp = pos; this.pn = Math.max(8, Math.round(ms * .001 * this.fs * this.os)); this.pl = this.pn;
  }
  mute(s) { this.damp = s; }
  // one output sample at pitch f (Hz)
  tick(f) {
    if (!this.on) return 0;
    const N = this.N, h = this.h, k = this.k, nb = this.nb, b = this.b;
    const c = 2 * f, lam = c * k / h;
    // loss is given per partial frequency and applied per wave number
    const s1 = this.s1w * c * c / (4 * Math.PI * Math.PI), s0k = (this.s0 + (this.damp || 0)) * k, d1 = Math.min(.2, 2 * s1 * k / (h * h)), l2 = Math.min(1 - 2 * d1 - 1e-4, lam * lam);
    const inv = 1 / (1 + s0k), a0 = (2 - 2 * l2 - 2 * d1) * inv, a1 = (l2 + d1) * inv, a2 = -(1 - s0k - 2 * d1) * inv, a3 = -d1 * inv;
    const G = this.G, G2 = G * G * .25, ic = 1 / (1 + G2 * inv), psi = this.psi;
    let out = 0;
    for (let o = 0; o < this.os; o++) {
      const y = this.y, y1 = this.y1, y2 = this.y2;
      for (let i = 1; i < N; i++) y[i] = a0 * y1[i] + a1 * (y1[i - 1] + y1[i + 1]) + a2 * y2[i] + a3 * (y2[i - 1] + y2[i + 1]);
      if (this.pl > 0) {
        const w = Math.sin(Math.PI * (1 - this.pl / this.pn)), P = this.pp * N, e = this.pa * w * w * k * 1.0;
        const half = Math.max(2, N * .012), i0 = Math.max(1, Math.floor(P - half)), i1 = Math.min(N - 1, Math.ceil(P + half));
        for (let i = i0; i <= i1; i++) { const u = (i - P) / half; if (u > -1 && u < 1) y[i] += e * (1 + Math.cos(Math.PI * u)) / half * N * .5; }
        this.pl--;
      }
      // contact: a stiff spring wherever the string is below the bridge. psi holds the root of the energy stored
      // in the spring, which keeps the total energy from ever growing (after Ducceschi, Bilbao and others).
      for (let i = 1; i <= nb; i++) {
        if (y1[i] < b[i] || psi[i] > 0) {
          y[i] = (y[i] + inv * (G * psi[i] + G2 * y2[i])) * ic;
          const q = psi[i] + G * .5 * (y2[i] - y[i]);
          psi[i] = q > 0 ? q : 0;
        } else psi[i] = 0;
      }
      if (this.ti) y[this.ti] *= .5;
      y[0] = 0; y[N] = 0;
      this.y2 = y1; this.y1 = y; this.y = y2;
      out += (y[nb + 1] - y[nb]) * N;     // slope where the string leaves the bridge = force on it
    }
    out /= this.os;
    this.dc += .0015 * (out - this.dc);
    return out - this.dc;
  }
}
