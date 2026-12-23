// Build a raga that nobody has heard: brick up windows, close stairs, hang balconies, raise the flag.
import { BOOKS } from '../engine/books.js';
import { Composer } from '../engine/composer.js';
import { Automaton } from '../engine/automaton.js';
import { LETTERS, SHORT, letter } from '../engine/notes.js';

// code: notes.up-only.down-only.balconies.flag.watch.name
export const encode = o => [o.notes.join(''), o.up.join('') || '-', o.down.join('') || '-', o.rest.join('') || '-', o.king, o.watch, encodeURIComponent(o.name || '')].join('.');
export function decode(code) {
  const [n, up, down, rest, king, watch, name] = String(code).split('.'), pick = s => LETTERS.filter(l => (s || '').includes(l)), notes = pick(n);
  if (notes.length < 4 || !notes.includes('S')) return null;
  let nm = ''; try { nm = decodeURIComponent(name || '').slice(0, 24); } catch { /* leave it unnamed */ }
  return toBook({ notes, up: pick(up).filter(l => notes.includes(l) && l !== 'S'), down: pick(down).filter(l => notes.includes(l) && l !== 'S'), rest: pick(rest).filter(l => notes.includes(l)), king: notes.includes(king) ? king : 'S', watch: Math.max(0, Math.min(7, +watch || 0)), name: nm });
}
export function toBook(o) {
  const N = o.notes, k = N.length, moves = {}, upT = l => !o.down.includes(l), dnT = l => !o.up.includes(l);
  N.forEach((l, i) => {
    const up = [], dn = [];
    if (!o.down.includes(l)) for (let q = 1; q < k && up.length < 2; q++) { const t = N[(i + q) % k]; if (upT(t)) up.push(t + (up.length ? 2 : 8)); }
    if (!o.up.includes(l)) for (let q = 1; q < k && dn.length < 2; q++) { const t = N[(i - q + k) % k]; if (dnT(t)) dn.push(t + (dn.length ? 2 : 8)); }
    moves[l] = [up.join(' '), dn.join(' ')];
  });
  const rest = [...new Set(['S', o.king, ...o.rest])];
  return { id: 'own', own: true, code: encode(o), spec: o, name: o.name || 'Yours', deva: 'आपका', thaat: '', hours: [(6 + o.watch * 3) % 24, 0], watch: o.watch, when: '', line: 'Built by hand, window by window.', notes: N.join(' '), aroha: '', avaroha: '', vadi: o.king, samvadi: 'S', tanpura: N.includes('P') ? 'P' : N.includes('m') ? 'm' : N.includes('N') ? 'N' : 'P', register: 'mid', moves, downOnly: o.down.join(' '), exitUp: o.up.join(' '), rest: rest.map(l => l + (l === o.king ? 7 : l === 'S' ? 5 : 3)).join(' '), open: 'S4 ' + (o.king === 'S' ? '' : o.king + 3), phrases: [], rules: [] };
}
const tidy = n => (n < 1e6 ? Math.round(n).toLocaleString('en-IN') : n < 1e9 ? (n / 1e6).toFixed(1) + ' million' : (n / 1e9).toFixed(1) + ' billion');
const TOOLS = [['brick', 'Brick', 'M3 6h10v7H3zM15 6h10v7H15zM3 15h5v7H3zM10 15h10v7H10zM22 15h3v7h-3z'], ['up', 'Up only', 'M14 24V6M6 13l8-8 8 8'], ['down', 'Down only', 'M14 4v18M6 15l8 8 8-8'], ['rest', 'Balcony', 'M8 14V8q0-5 6-5t6 5v6M3 15h22l-3 9H6z'], ['king', 'King', 'M7 25V3l16 6-16 6']];

export function build(app) {
  const { stage, sound, room } = app; let tool = 'brick', o;
  if (app.own) o = structuredClone(app.own.spec); else { const pre = [...'SGMDN']; o = { notes: pre, up: [], down: [], rest: ['G'], king: 'D', watch: (app.watch + 1) % 8, name: '' }; }
  const bar = document.createElement('div'); bar.className = 'bar'; room.append(bar);
  bar.innerHTML = `<div class="num" id="count"></div>${TOOLS.map(([k, n, d]) => `<button class="pill" data-tool="${k}" data-touch aria-pressed="${k === tool}" style="display:flex;gap:7px;align-items:center"><svg viewBox="0 0 28 28" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4">
<path d="${d}"/></svg>${n}</button>`).join('')}<span style="flex-basis:100%"></span><button class="pill hot" id="hear" data-touch>Hear it</button><button class="pill" id="roll" data-touch>Surprise me</button><input class="pill" id="nm" maxlength="24" placeholder="Name it" aria-label="Name your raga">`;
  bar.querySelectorAll('[data-tool]').forEach(b => (b.onclick = () => { tool = b.dataset.tool; bar.querySelectorAll('[data-tool]').forEach(q => q.setAttribute('aria-pressed', q === b)); app.text({ brick: 'Tap windows to brick them up.', up: 'Tap a window you may only climb from.', down: 'Tap a window you may only fall from.', rest: 'Tap where a song may stop.', king: 'Tap the king.' }[tool]); }));
  const nm = bar.querySelector('#nm'); nm.value = o.name; nm.oninput = () => { o.name = nm.value.trim(); draw(true); };
  const draw = quiet => {
    const b = toBook(o); app.own = b; app.setBook(b, { all: true, watch: o.watch, range: { lo: 0, hi: 12 } }); stage.showBrickNames = true; stage.setOpen(app.A.notes);
    const one = new Automaton(b, { lo: 0, hi: 12 }), n = one.count(0, 0, 12), same = BOOKS.filter(x => x.notes === b.notes);
    bar.querySelector('#count').innerHTML = `${tidy(n)}<small>${n ? 'songs of 12 notes fit in this palace' : 'no way home. Open a window.'}<br>${same.length ? 'Same windows as ' + same.map(x => x.name).join(', ') : 'None of my 28 ragas has these windows'}</small>`;
    bar.querySelector('#hear').disabled = !n; if (!quiet) history.replaceState(null, '', '?own=' + b.code);
  };
  const flip = (list, l) => { const i = list.indexOf(l); if (i < 0) list.push(l); else list.splice(i, 1); };
  stage.on.press = p => {
    if (app.show) { app.show.done(false); draw(true); return; } const l = letter(p), inn = o.notes.includes(l);
    if (tool === 'brick') { if (l === 'S') { stage.shake(p); app.text('Sa is home. It stays open.'); sound.hit('ka'); return; } if (inn && o.notes.length <= 4) { stage.shake(p); app.text('Four windows at least.'); sound.hit('ka'); return; } flip(o.notes, l); o.notes = LETTERS.filter(x => o.notes.includes(x)); for (const k of ['up', 'down', 'rest']) o[k] = o[k].filter(x => o.notes.includes(x)); if (!o.notes.includes(o.king)) o.king = 'S'; }
    else if (!inn) { stage.shake(p); sound.hit('ka'); return; }
    else if (tool === 'king') o.king = l; else if (l === 'S') { stage.shake(p); sound.hit('ka'); return; }
    else if (tool === 'rest') flip(o.rest, l); else { const other = tool === 'up' ? 'down' : 'up'; o[other] = o[other].filter(x => x !== l); flip(o[tool], l); }
    sound.hit('te', .6); draw(); if (o.notes.includes(l)) { sound.on(stage.win(p).c, .7); stage.light(p, true); setTimeout(() => { if (app.mode === 'build' && !app.show) { stage.light(null); stage.setOpen(app.A.notes); } }, 500); }
  };
  app.setWatch = i => { o.watch = i; draw(); };
  stage.on.orb = () => { o.watch = (o.watch + 1) % 8; draw(); };
  bar.querySelector('#roll').onclick = () => { const r = Math.random, free = LETTERS.slice(1).sort(() => r() - .5).slice(0, 4 + Math.floor(r() * 3)); o.notes = LETTERS.filter(l => l === 'S' || free.includes(l)); const q = o.notes.slice(1).sort(() => r() - .5); o.king = q[0]; o.rest = [q[1]]; o.down = r() < .6 ? [q[2]] : []; o.up = r() < .3 && q[3] ? [q[3]] : []; o.watch = Math.floor(r() * 8); draw(); bar.querySelector('#hear').click(); };
  bar.querySelector('#hear').onclick = async () => {
    let parts; try { parts = [...new Composer(app.own, { seed: 1 + Math.floor(Math.random() * 9999) }).perform(1)].filter(s => s.section !== 'jor'); } catch { app.text('Too many walls. Open something.'); return; }
    const w = o.watch; app.setBook(app.own, { watch: w }); const ok = await app.play(parts, { captions: true }); if (ok) { draw(true); app.text(`${o.name || 'Your raga'}. Copy the address to share it.`); }
  };
  app.leave = () => { history.replaceState(null, '', location.pathname); app.setWatch = null; app.own = null; app.setBook(BOOKS.find(x => x.id === 'yaman')); };
  draw(!app.own); app.text('Tap windows to brick them up.'); sound.drone(true);
}
