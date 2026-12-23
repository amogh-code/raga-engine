// Everything between the page and the band.
import { centsOf, DT } from '../audio/perform.js';
import { letter } from '../engine/notes.js';

export class Sound {
  constructor() { this.sa = 138.59; this.voice = 'sitar'; this.ready = null; this.info = null; this.kitId = 0; this.firsts = {}; this.queue = []; this.want = { drone: false }; this.mix = { lead: 1, drone: .5, tabla: .8 }; }
  open() {
    if (this.ready) { if (this.ctx.state !== 'running') this.ctx.resume(); return this.ready; }
    const C = window.AudioContext || window.webkitAudioContext;
    this.ctx = new C({ latencyHint: 'interactive' });
    this.ready = (async () => {
      await this.ctx.audioWorklet.addModule(new URL('../audio/worklet.js', import.meta.url));
      this.node = new AudioWorkletNode(this.ctx, 'band', { outputChannelCount: [2], processorOptions: { sa: this.sa } }); this.node.connect(this.ctx.destination);
      this.node.port.onmessage = e => { this.info = e.data; };
      const q = this.queue; this.queue = null; for (const m of q) this.node.port.postMessage(m);
      this.kit(); if (this.ctx.state !== 'running') await this.ctx.resume();
    })();
    return this.ready;
  }
  send(...m) { if (this.queue) this.queue.push(m); else this.node.port.postMessage(m); }
  kit() {
    if (!this.ctx) return; const id = ++this.kitId, first = this.first || 'P';
    this.worker ||= new Worker(new URL('../audio/kit-worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = e => { this.parts = { ...this.parts, ...e.data.k }; if (e.data.id === this.kitId) this.send('setKit', this.parts); };
    this.worker.postMessage({ id, fs: this.ctx.sampleRate, sa: this.sa, first, all: !this.parts });
  }
  setBook(b) {
    const list = []; for (let p = -5; p <= 16 && list.length < 11; p++) if (b.notes.split(' ').includes(letter(p))) list.push(centsOf(b, p));
    this.free = list; this.send('tune', list); if (this.first !== b.tanpura) { this.first = b.tanpura; if (this.ctx) this.kit(); }
  }
  setVoice(v) { this.voice = v; this.send('set', 'voice', v); }
  setMix(k, v) { this.mix[k] = v; this.send('mix', k, v); }
  drone(on) { this.droneOn = on; this.send('setDrone', on); }
  play(chunks) { this.send('start'); for (const c of chunks) this.send('push', c); this.info = null; }
  stop() { this.send('set', 'paused', true); this.send('set', 'live', NaN); this.send('set', 'gate', 0); }
  pause(on) { if (on) this.ctx.suspend(); else this.ctx.resume(); }
  // the moment you are hearing right now
  time() { if (!this.info || !this.info.run) return -1; const late = (this.ctx.outputLatency || this.ctx.baseLatency || .02); return this.info.t + Math.min(.2, this.ctx.currentTime - this.info.at) - late; }
  on(c, amp = .8) { this.send('set', 'paused', true); this.send('on', c, amp); }
  bend(c) { this.send('bend', c); }
  off() { this.send('off'); }
  hit(b, a = .8) { this.send('hit', b, a); }
}
export { DT };
