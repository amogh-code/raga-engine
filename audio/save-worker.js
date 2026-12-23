// Plays the whole concert into a file, faster than real time.
import { Band } from './band.js';
import { drone, chik, tabla } from './kit.js';
onmessage = e => {
  const { fs, sa, first, voice, free, chunks, end, mix } = e.data, b = new Band(fs, { sa }), n = Math.ceil(end * fs / 128) * 128, out = new Int16Array(n * 2), L = new Float32Array(128), R = new Float32Array(128);
  b.voice = voice; Object.assign(b.mix, mix); Object.assign(b.now, mix); b.setKit({ ...drone(fs, sa, first), ...chik(fs, sa), ...tabla(fs, sa) }); b.tune(free); b.start(); for (const c of chunks) b.push(c); b.setDrone(true);
  const fade = fs * 4;
  for (let i = 0; i < n; i += 128) { b.process(L, R); for (let j = 0; j < 128; j++) { const g = Math.min(1, (n - i - j) / fade) * 32000; out[(i + j) * 2] = L[j] * g; out[(i + j) * 2 + 1] = R[j] * g; } if (i % (128 * 2000) === 0) postMessage({ part: i / n }); }
  const h = new DataView(new ArrayBuffer(44)), s = (o, t) => [...t].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0))), bytes = out.byteLength;
  s(0, 'RIFF'); h.setUint32(4, 36 + bytes, true); s(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true); h.setUint32(24, fs, true); h.setUint32(28, fs * 4, true); h.setUint16(32, 4, true); h.setUint16(34, 16, true); s(36, 'data'); h.setUint32(40, bytes, true);
  postMessage({ file: new Blob([h, out], { type: 'audio/wav' }) });
};
