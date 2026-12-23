import { BOOKS, WATCHES, byId } from '../engine/books.js';
import { Composer } from '../engine/composer.js';
import { Automaton } from '../engine/automaton.js';
import { check } from '../engine/checker.js';
import { SOURCES } from '../engine/sources.js';
import { letter, SHORT, noteText, parseLine } from '../engine/notes.js';
import { Performer, centsOf, DT } from '../audio/perform.js';
import { Sound } from './sound.js';
import { Stage } from './stage.js';
import { PAL, watchOf } from './palette.js';
import { sign } from './signs.js';
import { learn } from './rooms.js';
import { build, decode } from './build.js';

const $ = s => document.querySelector(s), wait = s => new Promise(r => setTimeout(r, s * 1000));
export const app = {
  $, wait, stage: new Stage($('#stage')), sound: new Sound(), book: null, seed: 1, size: 1, mode: 'listen', leave: null, live: null, show: null,
  text(t) { const e = $('#say'); if (e.textContent !== t) e.textContent = t || ''; }, room: $('#room'),
};
const { stage, sound } = app;
const css = i => { const p = PAL[i], s = document.documentElement.style; for (const k of ['frame', 'strip', 'ink', 'on', 'trim', 'sky', 'wall', 'shut', 'lit']) s.setProperty('--' + k, p[k]); s.setProperty('--big', p.night > .2 ? p.on : p.ink); document.querySelector('meta[name=theme-color]').content = p.frame; stage.setPalette(i, !stage.fadeReady); stage.fadeReady = true; };

app.range = b => (b.register === 'low' ? { lo: -12, hi: 17 } : b.register === 'high' ? { lo: -8, hi: 19 } : { lo: -8, hi: 17 });
app.setBook = (b, o = {}) => {
  app.book = b; app.watch = o.watch ?? watchOf(b.hours[0]); css(app.watch);
  $('#deva').textContent = b.deva; $('#latin').textContent = b.name;
  const r = o.range || app.range(b); stage.setBook(b, { ...r, all: o.all }); app.A = new Automaton(b, r); sound.setBook(b); stage.cur = null; stage.setOpen(app.A.notes);
  document.querySelectorAll('#day button').forEach((e, i) => e.setAttribute('aria-pressed', i === app.watch)); $('#stage').dataset.raga = b.id;
};

// --- a show: anything the band plays while the palace follows --------------------------------------
const CAP = { alap: 'Waking up', jor: 'A pulse', tune: 'The tune', vistar: 'Wandering', antara: 'Upstairs', taan: 'Running', taan4: 'Running faster', tihai: 'Three times, then home' };
app.play = (parts, { captions = false, drone = true, onNote } = {}) => {
  if (app.show) app.show.done(false);
  const b = app.book, pf = new Performer(b, sound.voice), chunks = [], notes = [], beats = [], secs = [];
  for (const s of parts) {
    const c = pf.add(s.notes); chunks.push({ ...c, tabla: s.tabla, drone: s.drone });
    s.notes.forEach((n, i) => notes.push({ ...n, c: centsOf(b, n.p), sec: s.section })); secs.push({ t: s.notes.length ? s.notes[0].t : s.sam, s });
    for (const k of s.tabla || []) beats.push(k);
    for (const k of s.drone || []) beats.push({ ...k, bol: 'chik' });
  }
  beats.sort((x, y) => x.t - y.t);
  const last = notes[notes.length - 1], end = Math.max(last ? last.t + last.d : 0, beats.length ? beats[beats.length - 1].t + .5 : 0) + (captions ? 2.5 : .15);
  // the drawing needs one entry per stroke, with the note it belongs to
  const hits = pf.hits.map(h => { const n = notes[h.i]; return { ...h, p: n.p, c: n.c, d: n.d, tihai: n.tihai }; });
  stage.track = { t: 0, at: t => pf.at(t), hits }; stage.asleep = false;
  if (drone && !sound.droneOn) sound.drone(true);
  sound.play(chunks);
  return new Promise(res => { app.show = { notes, beats, secs, end, chunks, i: 0, b: 0, s: 0, captions, onNote, wall: performance.now(), done: ok => { app.show = null; sound.stop(); stage.lamps = null; res(ok); } }; });
};
function follow(S) {
  const t = sound.time(); if (t < 0) return;
  stage.track.t = t;
  while (S.s < S.secs.length && S.secs[S.s].t <= t) { const s = S.secs[S.s++].s; if (S.captions) app.text(CAP[s.label || s.section] || ''); if (s.sam != null) { S.sam = s.sam; S.beat = s.beat; } if (s.tihai) S.tihai = s; }
  let n = null;
  while (S.i < S.notes.length && S.notes[S.i].t <= t) {
    n = S.notes[S.i++]; const nx = S.notes[S.i]; stage.light(n.p, true); stage.setOpen(nx && nx.doors && nx.doors.length ? nx.doors : app.A.next([n.p]).map(e => e.p)); stage.pluckPulse = 1;
    if (S.onNote) S.onNote(n);
    if (S.i === S.notes.length && S.tihai) { stage.burst(n.p, 60); stage.pop3 = 0; }
    if (n.tihai && S.tihai) app.three = n.tihai;
  }
  while (S.b < S.beats.length && S.beats[S.b].t <= t) { const b = S.beats[S.b++].bol; if (b === 'chik') stage.pluckPulse = Math.max(stage.pluckPulse, .6); else { if (/dh|gh|ka/.test(b)) stage.bayan = 1; if (b !== 'ghe') stage.beatPulse = 1; } }
  if (S.sam != null) stage.lamps = { beat: ((t - S.sam) / S.beat % 16 + 16) % 16 + 1, all: S.tihai && S.i >= S.notes.length };
  if (t >= S.end) S.done(true);
}

// --- playing by hand -------------------------------------------------------------------------------
app.hands = ({ onNote, onRest, free = false } = {}) => { // free: no rules checked
  const L = (app.live = { t0: performance.now(), curve: new Float32Array(1 << 16).fill(NaN), n: 0, hits: [], line: [], c: NaN, goal: NaN, off: 1e9, down: false, onNote, onRest, last: 0, rested: true });
  stage.track = { t: .01, at: t => { const i = Math.round(t / DT); return i >= 0 && i < L.n ? L.curve[i] : NaN; }, hits: L.hits }; stage.asleep = false; stage.cur = null; stage.setOpen(app.A.notes); for (const w of stage.wins) w.cur = false;
  L.press = (p, slide) => {
    const now = (performance.now() - L.t0) / 1000;
    if (!free) {
      if (now - L.last > 2.2 && !L.down) L.line = [];
      const v = check(app.book, [...L.line, p].map(q => ({ p: q }))).filter(x => x.i === L.line.length), bad = v.find(x => x.level === 'broken');
      if (bad) { stage.shake(p); sound.hit('ka', .9); L.bad = [...L.line, p]; ticket(bad, L.bad); return false; }
    }
    $('#slip').hidden = true; L.goal = centsOf(app.book, p); L.last = now; L.down = true; L.rested = false; L.off = 1e9;
    if (!(L.c === L.c) || !slide) L.c = L.goal;
    if (!slide || sound.voice === 'sitar') { sound.on(L.goal, .82); stage.pluckPulse = 1; } else sound.bend(L.goal);
    if (L.line[L.line.length - 1] !== p) L.line.push(p);
    L.hits.push({ t: now, amp: .85, p, c: L.goal, d: .4 }); stage.light(p, true); stage.setOpen(free ? app.A.notes : app.A.next(L.line).map(e => e.p)); if (L.onNote) L.onNote(p, L);
    return true;
  };
  L.up = () => { L.down = false; L.off = (performance.now() - L.t0) / 1000; const h = L.hits[L.hits.length - 1]; if (h) h.d = Math.max(.35, L.off - h.t); if (sound.voice === 'flute') sound.off(); };
  stage.on.press = p => L.press(p); stage.on.slide = p => L.press(p, true); stage.on.up = L.up;
  return L;
};
app.handsOff = () => { app.live = null; stage.on.press = stage.on.slide = stage.on.up = stage.on.sky = null; stage.keys = null; $('#slip').hidden = true; sound.off(); };
function hands(L, dt) {
  const now = (performance.now() - L.t0) / 1000, ring = sound.voice === 'flute' ? .06 : 1.1;
  L.c += (L.goal - L.c) * Math.min(1, dt * 34); const alive = L.c === L.c && (L.down || now - L.off < ring), end = Math.min(L.curve.length - 1, Math.floor(now / DT));
  for (; L.n <= end; L.n++) L.curve[L.n] = alive ? L.c : NaN;
  stage.track.t = now;
  if (!L.down && !L.rested && now - L.off > 1.15) { L.rested = true; const l = L.line; if (L.onRest) L.onRest(l.slice(), L); }
  if (L.n > L.curve.length - 9) { const o = L.onNote, r = L.onRest; app.hands({ onNote: o, onRest: r }); }
}
function ticket(v, line) {
  const e = $('#slip'), src = v.rule && SOURCES[v.rule.c[0]];
  e.innerHTML = `<header><span>चालान</span><span>Fine: ₹${[11, 21, 51, 101][line.length % 4]}</span></header>${sign(v.kind)}<p></p><div class="row"><button class="pill hot" data-touch>Hear it done right</button>${src ? `<a target="_blank" rel="noopener" href="${src.url}">${src.who}</a>` : ''}</div>`;
  e.querySelector('p').textContent = v.text; e.hidden = true; void e.offsetWidth; e.hidden = false;
  e.querySelector('button').onclick = async () => { const fix = app.A.repair(line).line, L = app.live, keep = { onNote: L && L.onNote, onRest: L && L.onRest }; e.hidden = true; await app.say(fix); if (app.live === L && L) app.hands(keep); };
}
app.ticket = ticket;
// turn a bare list of pitches into a sung phrase
app.say = (line, { u = .42, drone } = {}) => app.play([{ section: 'say', notes: line.map((p, i) => ({ t: .12 + i * u, d: i === line.length - 1 ? u * 3.2 : u, p, rest: i === line.length - 1, amp: .8, swing: !!(app.book.swing && app.book.swing[letter(p)]) })) }], { drone });
app.fingers = () => { // keys for the windows: home row = middle octave
  const m = new Map(), k = new Map(), rows = ['zxcvbnm', 'asdfghj', 'qwertyu'], sc = app.book.notes.split(' ').length, i0 = stage.wins.filter(w => !w.brick && w.p < 0).length;
  stage.wins.filter(w => !w.brick).forEach((w, i) => { const d = i - i0, r = Math.floor(d / sc) + 1, ch = (rows[r] || '')[((d % sc) + sc) % sc]; if (ch) { m.set(ch, w.p); k.set(w.p, ch.toUpperCase()); } });
  app.keymap = m; stage.keys = matchMedia('(hover:hover)').matches ? k : null;
};
addEventListener('keydown', e => {
  if (e.target.matches('input') || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
  if (e.key === ' ' && !e.target.matches('button') && app.mode === 'listen') { e.preventDefault(); orb(); return; }
  if (e.repeat || !app.live || !app.keymap) return; const p = app.keymap.get(e.key.toLowerCase()); if (p != null) { app.held = e.key; app.live.press(p); }
});
addEventListener('keyup', e => { if (app.live && app.held === e.key) app.live.up(); });

// --- rooms -----------------------------------------------------------------------------------------
app.go = async (mode, arg) => {
  if (app.leave) { const f = app.leave; app.leave = null; f(); }
  if (app.show) app.show.done(false); app.handsOff(); app.text(''); app.room.innerHTML = ''; stage.under = stage.over = null; stage.showBrickNames = false; stage.hideOrb = false; stage.small = mode !== 'listen'; stage.hideInst = false; stage.show = { arcs: true, labels: true, tower: true, ribbon: true };
  app.mode = mode; app.paused = false; document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.go === mode)); $('#big').classList.toggle('gone', mode !== 'listen' || !!app.woken);
  $('#tools').style.visibility = mode === 'listen' || mode === 'play' ? '' : 'hidden'; if (window.Amogh) Amogh.tuck(mode !== 'listen');
  if (mode !== 'listen') { app.woken = true; await sound.open(); }
  if (mode === 'learn') learn(app, arg); else if (mode === 'build') build(app, arg); else if (mode === 'play') playRoom(); else { stage.on.press = () => orb(); if (app.own && app.own !== app.book) app.setBook(app.own); }
};
document.querySelectorAll('nav button').forEach(b => (b.onclick = () => { if (b.dataset.go === 'listen' && app.mode === 'listen') orb(); else { app.go(b.dataset.go); if (b.dataset.go === 'listen') app.concert(); } }));

app.concert = async motif => {
  app.woken = true; $('#big').classList.add('gone'); app.motif = motif || app.motif || null; await sound.open(); if (app.mode !== 'listen') await app.go('listen');
  const parts = [...new Composer(app.book, { seed: app.seed, motif: app.motif }).perform(app.size)]; app.parts = parts; app.paused = false; if (window.Amogh) Amogh.tuck();
  const ok = await app.play(parts, { captions: true });
  if (ok) { app.text('Again?'); stage.asleep = true; stage.setOpen(app.A.notes); sound.drone(false); if (window.Amogh) Amogh.tuck(false); }
};
async function orb() {
  if (app.mode !== 'listen') return;
  if (!app.show) return app.concert();
  app.paused = !app.paused; sound.pause(app.paused); stage.asleep = app.paused; if (window.Amogh) Amogh.tuck(!app.paused);
}
stage.on.orb = orb; stage.on.press = orb;
stage.on.inst = k => {
  sound.open();
  if (k === 'lead' && !stage.mute.lead && sound.voice === 'sitar') { sound.setVoice('flute'); stage.voice = 'flute'; swap(); return; }
  if (k === 'lead' && !stage.mute.lead) { stage.mute.lead = true; sound.setMix('lead', 0); return; }
  stage.mute[k] = !stage.mute[k]; sound.setMix(k, stage.mute[k] ? 0 : { lead: 1, drone: .5, tabla: .8 }[k]); if (k === 'lead') { sound.setVoice('sitar'); stage.voice = 'sitar'; swap(); }
};
function swap() { if (!app.show) return; /* the other instrument needs its own strokes from here on */ const S = app.show, t = Math.max(0, sound.time()), pf = new Performer(app.book, sound.voice), c = pf.add(S.notes); stage.track.at = x => pf.at(x); stage.track.hits = pf.hits.map(h => { const n = S.notes[h.i]; return { ...h, p: n.p, c: n.c, d: n.d, tihai: n.tihai }; }); S.chunks = S.chunks.map((k, i) => ({ ...k, ...(i ? { from: 0, curve: new Float32Array(0), hits: [] } : c) })); sound.send('swap', { ...c, hits: c.hits.filter(h => h.t > t) }); }

function playRoom() {
  app.setBook(app.book); app.fingers(); app.text('Open windows only.'); stage.on.orb = orb;
  const bar = document.createElement('div'); bar.className = 'bar'; app.room.append(bar);
  bar.innerHTML = '<button class="pill" id="duet" aria-pressed="false" data-touch>Answer me</button><button class="pill hot" id="grow" data-touch hidden>Make it a concert</button>';
  const all = []; let duet = false; bar.querySelector('#duet').onclick = e => { duet = !duet; e.target.setAttribute('aria-pressed', duet); };
  const c = new Composer(app.book, { seed: Date.now() % 1e6 });
  const onRest = async line => {
    if (line.length >= 3) { all.length = 0; all.push(...line); bar.querySelector('#grow').hidden = false; app.text(line.map(p => SHORT[letter(p)]).join(' ')); }
    const w = stage.win(line[line.length - 1]); if (w && !w.rest && line.length > 1) { const v = check(app.book, line.map((p, i) => ({ p, rest: i === line.length - 1 }))).find(x => x.kind === 'nostop'); if (v) { ticket(v, line); return; } }
    if (duet && line.length > 1) { await reply(app, c, line); if (app.mode === 'play') app.hands({ onRest }); }
  };
  app.hands({ onRest }); sound.drone(true);
  bar.querySelector('#grow').onclick = () => { const m = app.A.repair(all).line; app.go('listen'); app.concert(m); };
  stage.on.orb = () => bar.querySelector('#duet').click();
}
export async function reply(app, c, line) { // answer with a legal phrase that starts near where you stopped
  const from = line[line.length - 1], r = c.r, L = Math.max(4, Math.min(9, line.length + r.int(-1, 2)));
  for (let k = 0; k < 20; k++) { const to = r.pick(c.A.notes.filter(p => c.restW(p) && Math.abs(p - from) < 8)); c.t = .3; const n = c.drawPhrase({ from, to, ambit: [Math.min(from, to) - 5, Math.max(from, to) + 5], u: .4, len: L }); if (n) return app.play([{ section: 'say', notes: n }]); }
}

// --- choosing, rules, sharing ----------------------------------------------------------------------
const dlg = $('#book'), open = h => { $('#pages').innerHTML = h; dlg.showModal(); dlg.scrollTop = 0; };
$('.x').onclick = () => dlg.close(); dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
const pickBook = b => { app.own = null; app.motif = null; app.seed = 1 + Math.floor(Math.random() * 99999); const m = app.mode; if (app.show) app.show.done(false); app.setBook(b); dlg.close(); if (m === 'play') app.go('play'); else { app.go('listen'); app.concert(); } };
app.pickBook = pickBook;
function picker(w) {
  const list = [...BOOKS].sort((a, b) => ((a.hours[0] + 18) % 24) - ((b.hours[0] + 18) % 24)).filter(b => w == null || watchOf(b.hours[0]) === w);
  open(`<h2>${w == null ? 'Pick an hour, pick a raga' : clock(w)}</h2><div class="pick">${list.map(b => { const p = PAL[watchOf(b.hours[0])]; return `<button data-id="${b.id}" style="background:${p.sky};color:${p.night > .2 ? p.cloud : p.ink}"><span>${b.deva}</span><small>${b.name}</small></button>`; }).join('')}</div>`);
  document.querySelectorAll('.pick button').forEach(b => (b.onclick = () => pickBook(byId(b.dataset.id))));
}
const h12 = h => `${((h + 11) % 12) + 1} ${h % 24 < 12 ? 'am' : 'pm'}`, clock = w => { const f = WATCHES[w].from; return `${h12(f)} to ${h12(f + 3)}`; };
$('#name').onclick = () => picker();
$('#day').innerHTML = PAL.map((p, i) => `<button style="background:${p.sky};color:${p.night > .2 ? p.cloud : p.ink}" aria-label="${clock(i)}" title="${clock(i)}"><i>${h12(WATCHES[i].from)}</i></button>`).join('');
document.querySelectorAll('#day button').forEach((b, i) => (b.onclick = () => (app.mode === 'build' && app.setWatch ? app.setWatch(i) : picker(i))));
new ResizeObserver(() => { const e = $('#say'); app.room.style.setProperty('--under', e.offsetTop + e.offsetHeight + 12 + 'px'); }).observe($('#say'));
document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-label', b.textContent.trim()));
$('#rules').onclick = () => {
  const b = app.book, tw = BOOKS.filter(x => x !== b && x.notes === b.notes), used = [...new Set(b.rules.flatMap(r => r.c))];
  open(`<h2>${b.deva} <span>${b.name}</span></h2><p>${b.line || ''}</p><div class="signs">${b.rules.map(r => `<div>${sign(r.k)}<p>${r.t}<br>${r.c.map(c => `<a href="${SOURCES[c].url}" target="_blank" rel="noopener">${SOURCES[c].who}</a>`).join('')}</p></div>`).join('')}</div>
  ${tw.length ? `<h3>Same windows, different raga</h3><div class="pick">${tw.map(x => { const p = PAL[watchOf(x.hours[0])]; return `<button data-id="${x.id}" style="background:${p.sky};color:${p.night > .2 ? p.cloud : p.ink}"><span>${x.deva}</span><small>${x.name}</small></button>`; }).join('')}</div>` : ''}
  <details><summary>How the engine works</summary><p>Each raga is a small rule book. The engine turns it into a map of every legal next note, then draws phrases only from that map. There is no recording and no trained model.</p><p>A second program, written separately, re-reads every note against the same rule book. In testing it read 2.2 million notes across all 28 ragas and found none that broke a rule.</p><p>The sitar and drone are a stretched string solved with physics, buzzing against a curved bridge. The tabla is built from the partials of a real drum.</p></details>
  <details><summary>Checked against old compositions</summary><p>116 tunes in three ragas, published by V. N. Bhatkhande about a century ago, were read by the checker. In Bhairav and Poorvi about 92 in 100 notes passed without a remark, in Todi 86. Outright rule breaks were near 1 in 100.</p><p>Asked to name the raga from the notes alone, out of 28, it was right for 111 of 116. Four of the five misses look like mislabelled files. Two rules were softened after seeing this data, so it is not a fully blind test.</p></details>
  <details><summary>What it can't do</summary><p>A raga is learned from a teacher, over years. This knows the grammar, not the poetry. Teachers and schools disagree, and these books follow the sources named above, not every tradition.</p><p>The other 25 ragas have been checked against their written rules, but not against a set of real compositions. No trained musician has reviewed the sound yet.</p></details>
  <now-you-know><p>A raga is a set of moves, not a scale.</p><p>Two ragas can share every note and still be strangers.</p><p>Three times a phrase plus two gaps can land you exactly on beat one.</p></now-you-know>`);
  document.querySelectorAll('.pick button').forEach(e => (e.onclick = () => pickBook(byId(e.dataset.id)))); used.length;
};
$('#again').onclick = () => { app.seed = 1 + Math.floor(Math.random() * 99999); app.motif = null; if (app.mode === 'listen') app.concert(); else app.go('listen').then(() => app.concert()); };
$('#long').onclick = e => { app.size = app.size === 1 ? 2 : 1; e.currentTarget.setAttribute('aria-pressed', app.size === 2); if (app.mode === 'listen' && app.woken) app.concert(); };
app.link = () => { const q = new URLSearchParams(); if (app.own) q.set('own', app.own.code); else q.set('r', app.book.id); q.set('s', app.seed); if (app.size === 2) q.set('long', 1); if (app.motif) q.set('m', app.motif.map(noteText).join('')); return location.origin + location.pathname + '?' + q; };
const blip = t => { app.text(t); setTimeout(() => { if ($('#say').textContent === t) app.text(''); }, 1800); };
$('#share').onclick = async () => { const u = app.link(); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: 'Raga Mahal', url: u }); else { await navigator.clipboard.writeText(u); blip('Link copied'); } } catch (e) { if (e.name !== 'AbortError') prompt('Copy this link', u); } };
$('#save').onclick = async () => {
  if (app.saving) return; await sound.open(); app.saving = true;
  const b = app.book, pf = new Performer(b, sound.voice), parts = [...new Composer(b, { seed: app.seed, motif: app.motif }).perform(app.size)], chunks = parts.map(s => ({ ...pf.add(s.notes), tabla: s.tabla, drone: s.drone })), z = parts[parts.length - 1].notes.at(-1), w = new Worker(new URL('../audio/save-worker.js', import.meta.url), { type: 'module' });
  w.onmessage = e => { if (e.data.part != null) app.text(`Writing ${Math.round(e.data.part * 100)}%`); else { const a = document.createElement('a'); a.href = URL.createObjectURL(e.data.file); a.download = `${b.name} ${app.seed}.wav`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); app.saving = false; blip('Saved'); w.terminate(); } };
  w.onerror = () => { app.saving = false; blip('Could not save'); };
  w.postMessage({ fs: 44100, sa: sound.sa, first: b.tanpura, voice: sound.voice, free: sound.free, chunks, end: z.t + z.d + 5, mix: sound.mix });
};

// --- start -----------------------------------------------------------------------------------------
const q = new URLSearchParams(location.search), hour = new Date().getHours(), now = BOOKS.filter(b => watchOf(b.hours[0]) === watchOf(hour)), own = q.get('own') && decode(q.get('own'));
app.seed = +q.get('s') || 1 + Math.floor(Math.random() * 99999); if (q.get('long')) { app.size = 2; $('#long').setAttribute('aria-pressed', true); }
if (own) app.own = own; app.setBook(own || byId(q.get('r')) || now[Math.floor(Math.random() * now.length)], own ? { watch: own.watch } : {});
if (q.get('m')) { const m = parseLine(q.get('m').replace(/(\.*[SrRgGmMPdDnN]'*)/g, '$1 ')).slice(0, 12); if (m.length > 1 && m.every(p => p >= app.A.lo && p <= app.A.hi)) app.motif = app.A.repair(m).line; }
document.querySelector('nav button').setAttribute('aria-current', true); document.fonts.load('60px Jaini', 'सा').catch(() => {});
let last = performance.now();
(function frame(now) { const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (app.show && !app.paused) follow(app.show); if (app.live) hands(app.live, dt); if (sound.droneOn) stage.dronePulse = Math.max(stage.dronePulse, .5 + .4 * Math.sin(now / 560)); stage.frame(dt); requestAnimationFrame(frame); })(last);
window.mahal = app;
