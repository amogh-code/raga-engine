import { Band } from './band.js';
class BandNode extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.b = new Band(sampleRate, o.processorOptions); this.k = 0;
    this.port.onmessage = e => { const [m, ...a] = e.data, b = this.b; if (m === 'set') b[a[0]] = a[1]; else if (m === 'mix') b.mix[a[0]] = a[1]; else b[m](...a); this.k = 0; };
  }
  process(_, out) {
    const L = out[0][0], R = out[0][1] || L; this.b.process(L, R);
    if (this.k-- <= 0) { this.k = 12; this.port.postMessage({ t: this.b.t, at: currentTime, run: !this.b.paused }); }
    return true;
  }
}
registerProcessor('band', BandNode);
