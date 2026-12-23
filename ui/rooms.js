// Twelve rooms, from "find home" to "write a concert". Each one is a small game with almost no words.
import { byId, BOOKS } from '../engine/books.js';
import { Composer, THEKA } from '../engine/composer.js';
import { LETTERS, SHORT, letter, parseLine, rng } from '../engine/notes.js';
import { centsOf } from '../audio/perform.js';
import { Stage } from './stage.js';
import { reply } from './main.js';

const P = {
  home: '<path d="M4 16h40M4 24q5-8 10 0t10 0 10 0 10 0"/>', ear: '<path d="M14 40V20a10 10 0 0120 0c0 9-10 8-10 15a5 5 0 01-10 0M20 22a4 4 0 018 0"/>', five: '<path d="M10 42V14q0-8 5-8t5 8v28zM28 42V14q0-8 5-8t5 8v28z"/>', way: '<path d="M16 42V8M8 16l8-9 8 9M34 6v34M26 32l8 9 8-9"/>',
  rest: '<path d="M14 28V12q0-8 10-8t10 8v16M6 30h36l-4 10H10zM16 30v10M24 30v10M32 30v10"/>', flag: '<path d="M12 44V4l24 9-24 9"/>', bend: '<path d="M4 12h10c14 0 8 26 22 26h8"/>', sign: '<path d="M4 38l9-12 8 7 9-20 7 9 7-15"/><circle cx="30" cy="13" r="3"/>',
  wheel: '<circle cx="24" cy="24" r="18"/><path d="M24 24V6M24 24l10 7"/><circle cx="24" cy="6" r="3"/>', three: '<path d="M4 34q6-14 10 0M18 34q6-14 10 0M32 34q6-14 10 0M42 34V8"/>', talk: '<path d="M4 6h26v16H14l-7 7v-7H4zM20 28h24v13h-4v6l-6-6H20z"/>', show: '<circle cx="24" cy="24" r="9"/><path d="M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5"/>',
};
const ROOMS = [['home', 'Find home', home], ['ear', 'Which window?', ear], ['five', 'Only five', five], ['way', 'One way', way], ['rest', 'Balconies', rest], ['flag', 'Two twins', twins], ['bend', 'Bend it', bend], ['sign', 'The signature', signature], ['wheel', 'Beat one', wheel], ['three', 'Three times', three], ['talk', 'Talk back', talk], ['show', 'Your concert', finale]];
const done = () => { try { return new Set(JSON.parse(localStorage.getItem('raga-rooms') || '[]')); } catch { return new Set(); } };
const mark = k => { const d = done(); d.add(k); try { localStorage.setItem('raga-rooms', JSON.stringify([...d])); } catch { /* private window */ } };
const TWELVE = { id: 'twelve', name: 'Twelve windows', deva: 'बारह', hours: [6, 9], notes: LETTERS.join(' '), vadi: 'S', samvadi: 'P', tanpura: 'P', register: 'mid', rest: 'S1', open: 'S1', rules: [], moves: Object.fromEntries(LETTERS.map((l, i) => { const o = LETTERS.map((_, k) => LETTERS[(i + k + 1) % 12]).join(' '); return [l, [o, o]]; })) };

export function learn(app, arg) {
  const { room, stage } = app, d = done(), next = ROOMS.findIndex(r => !d.has(r[0]));
  app.sound.setVoice('sitar'); stage.voice = 'sitar'; stage.show.ribbon = false; app.sound.drone(true);
  room.innerHTML = `<div class="stairs">${ROOMS.map(([k, n], i) => `<button data-i="${i}" data-touch class="${d.has(k) ? 'done' : i === next ? 'next' : ''}"><svg viewBox="0 0 48 48">${P[k]}</svg>${n}</button>`).join('')}</div>`;
  room.querySelectorAll('.stairs button').forEach(b => (b.onclick = () => enter(app, +b.dataset.i)));
  stage.on.orb = () => enter(app, next < 0 ? 0 : next);
  if (arg != null) enter(app, arg);
}
function enter(app, i) {
  const { room, stage } = app; let alive = true; const back = app.book; room.innerHTML = ''; stage.show.ribbon = true; if (app.show) app.show.done(false);
  const bar = document.createElement('div'); bar.className = 'bar'; room.append(bar);
  const R = {
    app, bar, get on() { return alive; }, say: t => app.text(t), book: (b, o) => app.setBook(typeof b === 'string' ? byId(b) : b, o),
    dots: (n, k) => { let e = bar.querySelector('.dots'); if (!e) { e = document.createElement('div'); e.className = 'dots'; bar.prepend(e); } e.innerHTML = Array.from({ length: n }, (_, q) => `<i class="${q < k ? 'on' : ''}"></i>`).join(''); },
    pill: (t, f, hot) => { const b = document.createElement('button'); b.className = 'pill' + (hot ? ' hot' : ''); b.textContent = t; b.dataset.touch = ''; b.onclick = f; bar.append(b); return b; },
    win: async t => { if (!alive) return; mark(ROOMS[i][0]); app.handsOff(); app.text(t); stage.burst(stage.cur ?? 0, 46); bar.innerHTML = ''; stage.on.orb = nxt; if (i < ROOMS.length - 1) R.pill('Next room', nxt, true); R.pill('All rooms', () => app.go('learn')); },
  };
  const nxt = () => app.go('learn', i + 1);
  app.leave = () => { alive = false; app.sound.setVoice(stage.voice = 'sitar'); app.setBook(back === TWELVE || back.id === 'twelve' ? byId('yaman') : back); };
  stage.on.orb = () => app.go('learn', i);
  ROOMS[i][2](R);
}

// 1. A held note against the drone: two waves that stop fighting when you are home.
function home(R) {
  const { app } = R, { stage, sound } = app; R.book('bhoopali'); stage.show.tower = false; stage.hideOrb = true; sound.setVoice('flute'); stage.voice = 'flute'; sound.setMix('drone', .9);
  const goals = [[0, 'Drag until the wave goes still.'], [702, 'Good. Now its best friend.'], [1200, 'Home again, one floor up.']]; let k = 0, err = 400, hold = 0, y = .8, down = false; R.say(goals[0][1]); R.dots(3, 0);
  const cents = v => goals[k][0] - 430 + (1 - v) * 860 + [120, -90, 60][k];
  stage.on.sky = (x, yy, ph) => { y = Math.min(1, Math.max(0, yy / stage.H)); if (ph === 'down') { down = true; sound.on(cents(y), .8); } else if (ph === 'up') { down = false; sound.off(); } else sound.bend(cents(y)); err = cents(y) - goals[k][0]; };
  stage.over = (g, s) => {
    if (!R.on || k > 2) return; const C = s.col, m = s.H * .6, A = s.H * .07, e = down ? err : 400, a = Math.min(1, Math.abs(e) / 240), t = s.clock; g.lineWidth = 5; g.lineCap = 'round';
    for (const [w, c, q] of [[0, C.trim, 0], [1, C.rib, e]]) { g.strokeStyle = c; g.beginPath(); for (let x = 0; x <= s.W; x += 5) { const f = .016, wob = w ? a * Math.sin(x * .041 + t * 9) * A * .8 : 0, yy = m + Math.sin(x * f * (1 + q / 1400) + t * 1.6) * A + (w ? q * -s.H / 1900 : 0) + wob; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); }
    const hy = y * s.H, hx = s.W * .72; g.fillStyle = C.lit; g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(hx, hy, 24, 0, 7); g.fill(); g.stroke(); g.fillStyle = C.ink; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(hx - 7, hy + d * 5); g.lineTo(hx + 7, hy + d * 5); g.lineTo(hx, hy + d * 13); g.fill(); }
    if (down && Math.abs(err) < 13) { hold += s.dt; if (hold > .75) { hold = 0; k++; sound.hit('dhin', .9); R.dots(3, k); s.burst(0, 20); if (k > 2) { sound.off(); sound.setMix('drone', .5); s.show.tower = true; s.hideOrb = false; R.win('That still place is Sa. Home.'); } else { R.say(goals[k][1]); err = 400; down = false; sound.off(); } } } else hold = 0;
  };
}
// 2. Hear a note, find its window.
async function ear(R) {
  const { app } = R, { stage } = app; R.book(TWELVE, { watch: 1, range: { lo: 0, hi: 12 } }); const set = [0, 7, 12, 4, 9, 2], r = rng(Date.now()); let k = 0, cur, miss = 0; stage.show.arcs = false; R.dots(5, 0);
  const ask = async () => { R.say('Listen.'); app.handsOff(); stage.setOpen([]); await app.wait(.5); if (!R.on) return; cur = k ? r.pick(set.slice(0, 3 + k).filter(p => p !== cur)) : 7; await app.play([{ section: 'say', notes: [{ t: .1, d: .5, p: 0, amp: .7 }, { t: .8, d: 1.4, p: cur, rest: true, amp: .8, stroke: 'da' }] }], { hide: true }); if (!R.on) return; R.say('Which window was that?'); go(); };
  const go = () => app.hands({ free: true, onNote: async p => { if (p === cur) { k++; miss = 0; R.dots(5, k); app.sound.hit('na'); stage.burst(p, 12); await app.wait(.8); if (!R.on) return; k === 5 ? R.win('Twelve windows. That is all of music.') : ask(); } else if (++miss > 1) { stage.setOpen(app.A.notes.filter(q => Math.abs(q - cur) < 3)); R.say(p < cur ? 'Higher.' : 'Lower.'); } } });
  const pl = R.pill('Again', () => { if (!app.show) { app.play([{ section: 'say', notes: [{ t: .1, d: 1.4, p: cur, rest: true, amp: .8, stroke: 'da' }] }]).then(() => R.on && go()); } }); void pl; ask();
}
// 3. Five windows that cannot sound wrong.
function five(R) {
  const { app } = R; R.book('bhoopali', { all: true, range: { lo: 0, hi: 12 } }); R.say('Seven are bricked up. Run around.'); R.dots(12, 0); let n = 0; app.fingers();
  app.hands({ free: true, onNote: p => { if (!app.stage.win(p) || app.stage.win(p).brick) { app.stage.shake(p); app.sound.hit('ka'); return; } n++; R.dots(12, n); if (n === 12) { app.live.onNote = null; setTimeout(() => R.on && R.win('You just played raga Bhoopali.'), 700); } } });
  const L = app.live, pr = L.press; app.stage.on.press = p => (app.stage.win(p).brick ? (app.stage.shake(p), app.sound.hit('ka')) : pr(p)); app.stage.on.slide = p => app.stage.win(p).brick || pr(p, true);
}
// 4. Climb to the top and come home. The way down is not the way up.
function way(R) {
  const { app } = R; R.book('desh', { range: { lo: 0, hi: 12 } }); R.say('Climb to the top window.'); R.dots(2, 0); let up = false; app.fingers();
  app.hands({ onNote: (p, L) => { if (!up && p === 12 && L.line[0] === 0) { up = true; R.dots(2, 1); app.stage.burst(12, 16); R.say('Now come home. The stairs changed.'); } else if (up && p === 0) { R.dots(2, 2); R.win('Up by one Ni, down by the other.'); } else if (!up && L.line.length === 1 && p !== 0) R.say('Start at the bottom Sa.'); } });
  app.stage.setOpen([0]); const keep = app.live.press; app.stage.on.press = p => { if (app.live) app.live.last = performance.now(); keep(p); };
}
// 5. Stop only where there is a balcony.
function rest(R) {
  const { app } = R; R.book('bihag'); R.say('Wander. Stop only on a balcony.'); R.dots(3, 0); let k = 0; app.fingers();
  app.hands({ onRest: line => { if (line.length < 3) return; const w = app.stage.win(line[line.length - 1]); if (w.rest) { k++; app.sound.hit('dhin'); app.stage.burst(w.p, 12); R.dots(3, k); if (k === 3) R.win('Where you rest is half the raga.'); } else { app.stage.shake(w.p); R.say(`${SHORT[w.l]} has no balcony. Keep walking.`); } } });
}
function mini(b, w = 150, h = 170) { // a small still tower
  const c = document.createElement('canvas'); c.style.height = h + 'px'; c.dataset.raga = b.id; return c;
}
// 6. Same windows, different king.
async function twins(R, sets = [['bhoopali', 'deshkar'], ['bhoopali', 'deshkar'], ['marwa', 'puriya'], ['desh', 'khamaj'], ['puriya', 'sohni'], ['bageshri', 'bhimpalasi']], need = 4) {
  const { app } = R, { stage } = app, r = rng(Date.now()); let k = 0, n = 0; R.dots(need, 0);
  const box = document.createElement('div'); box.className = 'minis'; R.bar.append(box);
  const round = async () => {
    const two = sets[Math.min(n, sets.length - 1)].map(byId), ans = r.pick(two); n++; R.book(ans); stage.show.labels = false; stage.wins.forEach(w => { w.king = false; w.rest = 0; w.sway = false; w.down = false; w.only = 0; }); stage.show.arcs = false; R.say('Same windows. Who is singing?');
    box.innerHTML = ''; for (const b of two) { const e = document.createElement('button'); e.dataset.touch = ''; e.innerHTML = `${tower(b)}${b.name}`; e.onclick = async () => { if (e.disabled) return; box.querySelectorAll('button').forEach(q => { q.disabled = true; q.classList.add(q.dataset.id === ans.id ? 'yes' : 'no'); }); const ok = b === ans; if (ok) { k++; R.dots(need, k); app.sound.hit('dhin'); } else app.sound.hit('ka'); R.say(ok ? 'Yes.' : `No, ${ans.name}.`); await app.wait(1.5); if (!R.on) return; if (app.show) app.show.done(false); k === need ? R.win('Same notes. Different king.') : round(); }; e.dataset.id = b.id; box.append(e); }
    const parts = []; for (const s of new Composer(ans, { seed: r.int(1, 9999) }).perform(1)) { if (s.section !== 'alap') break; if (s.notes.length > 1) parts.push(s); } const t0 = parts[0].notes[0].t - .2; parts.forEach(s => s.notes.forEach(q => (q.t -= t0))); app.play(parts);
  };
  round();
}
function tower(b) { // which windows are sung most, as a picture: the king's window is the brightest
  const ls = b.notes.split(' '), rest = Object.fromEntries(b.rest.split(' ').map(t => [t[0], +t.slice(1) || 1])), top = Math.max(...Object.values(rest)), h = 15;
  return `<svg viewBox="0 0 60 ${ls.length * h + 14}" style="width:62%;display:block;margin:0 auto 6px"><path d="M8 ${ls.length * h + 14}V12L30 1l22 11v${ls.length * h + 2}z" fill="#1B6468"/>${ls.map((l, i) => { const y = (ls.length - 1 - i) * h + 12, w = rest[l] ? 10 + 22 * rest[l] / top : 6; return `<rect x="${30 - w / 2}" y="${y + 2}" width="${w}" height="${h - 4}" rx="4" fill="${l === b.vadi ? '#FFD23F' : rest[l] ? '#FFF6E0' : '#23070F'}"/>`; }).join('')}</svg>`;
}
// 7. Follow a bend with your finger.
function bend(R) {
  const { app } = R, { stage, sound } = app, tasks = [['yaman', [[0, 7], [.9, 7], [1.7, 2], [2.6, 2]], 'Hold the start. Then follow the road.'], ['kedar', [[0, 9], [.7, 9], [1.9, 5], [2.8, 5]], 'Slower, and longer.'], ['darbari', [[0, 3]], 'Darbari. This one sways.']]; let k = 0, run = 0, path, len, hist = [], cur = null, score = 0, cnt = 0, down = false;
  R.dots(3, 0);
  const load = () => { const [id, pts, t] = tasks[k]; R.book(id, { range: { lo: 0, hi: 12 } }); sound.setMix('drone', .5); const b = app.book, sw = b.swing && b.swing.g; path = k < 2 ? q => { let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < q) i++; const [a, c] = [pts[i], pts[i + 1]], u = Math.max(0, Math.min(1, (q - a[0]) / (c[0] - a[0]))), s = u * u * (3 - 2 * u); return centsOf(b, a[1]) * (1 - s) + centsOf(b, c[1]) * s; } : q => centsOf(b, 3) + (q > .8 ? 95 * Math.sin((q - .8) * Math.PI * 2 * .95) - 20 : 0); len = k < 2 ? pts.at(-1)[0] : 4.2; stage.show.arcs = false; stage.setOpen([]); R.say(t); hist = []; run = 0; };
  stage.show.ribbon = false; load();
  const X = q => stage.W * .06 + q / len * (stage.px - stage.W * .06 - 20);
  stage.on.sky = (x, y, ph) => {
    if (ph === 'down') { if (Math.hypot(x - X(0), y - stage.yOf(path(0))) > 80) return; down = true; run = 0; hist = []; score = cnt = 0; cur = path(0); sound.on(cur, .95, 0); stage.pluckPulse = 1; }
    if (!down) return; cur = stage.centsAt(y); if (ph === 'move') sound.bend(cur);
    if (ph === 'up') { down = false; sound.stop(); if (run < len * .92) { R.say('Hold on till the end.'); hist = []; } }
  };
  stage.over = (g, s) => {
    if (!R.on || k > 2) return; const C = s.col; g.lineCap = g.lineJoin = 'round'; const draw = (f, n, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= n; i++) { const [x, y] = f(i / n); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
    const road = u => [X(u * len), s.yOf(path(u * len))]; draw(road, 90, 47, C.ink); draw(road, 90, 44, C.cloud); g.setLineDash([2, 14]); draw(road, 90, 3, C.trim); g.setLineDash([]);
    if (hist.length > 1) { g.strokeStyle = C.rib === C.cloud ? C.trim : C.rib; g.lineWidth = 9; g.beginPath(); hist.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    const x = X(run), y = down ? s.yOf(cur) : s.yOf(path(0)); g.fillStyle = C.lit; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.arc(down ? x : X(0), y, down ? 15 : 19 + 3 * Math.sin(s.clock * 5), 0, 7); g.fill(); g.stroke();
    if (down) { run += s.dt; const e = Math.abs(cur - path(run)); score += Math.max(0, 1 - e / 130); cnt++; hist.push([x, y]); if (run >= len) { down = false; const q = Math.round(score / cnt * 100); if (q >= 55) { k++; R.dots(3, k); sound.hit('dhin'); setTimeout(() => { if (!R.on) return; sound.stop(); if (k > 2) { stage.show.ribbon = true; R.win('The music lives between the notes.'); } else load(); }, 700); R.say(`${q}% on the road.`); } else { R.say(`${q}%. Once more.`); setTimeout(() => sound.stop(), 500); } } }
  };
}
// 8. A raga's signature, one more note each time.
async function signature(R) {
  const { app } = R, { stage } = app, line = parseLine("S m g m d n d m g S"); R.book('malkauns', { range: { lo: -4, hi: 12 } }); let k = 3; const steps = [3, 4, 6, 8, 10]; let s = 0; R.dots(5, 0);
  const go = async () => { k = steps[s]; R.say('Watch.'); app.handsOff(); await app.say(line.slice(0, k), { u: .5 }); if (!R.on) return; await app.wait(.2); R.say('Your turn.'); let i = 0; app.fingers();
    app.hands({ free: true, onNote: async p => { if (p === line[i]) { i++; if (i === k) { s++; R.dots(5, s); app.live.onNote = null; app.sound.hit('na'); await app.wait(.9); if (!R.on) return; s === 5 ? R.win('That is the signature of Malkauns.') : go(); } } else if (i === 0 || p !== line[i - 1]) { app.stage.shake(p); app.live.onNote = null; R.say('Nearly. Watch again.'); await app.wait(.9); if (R.on) go(); } } }); };
  go();
}
// 9. Sixteen beats. Feel where the circle closes.
function wheel(R) {
  const { app } = R, { stage, sound } = app; R.book('yaman'); stage.show.ribbon = false; stage.show.arcs = false; stage.setOpen([]); const beat = .5, n = 16 * 14, tb = []; for (let i = 0; i < n; i++) tb.push({ t: .6 + i * beat, bol: THEKA[i % 16], amp: i % 16 === 0 ? 1 : .7 }); let k = 0, flash = 0, good = false; R.dots(4, 0); R.say('Hit the drum on the golden lamp.'); stage.hideOrb = true;
  app.play([{ section: 'say', notes: [], tabla: tb, sam: .6, beat }]).then(ok => { if (ok && R.on) app.go('learn', 8); });
  const hit = () => { const t = sound.time(), x = ((t - .6) / beat % 16 + 16) % 16, d = Math.min(x, 16 - x) * beat; good = d < .17; flash = 1; sound.hit(good ? 'dhin' : 'ka', 1); if (good) { k++; R.dots(4, k); stage.burst(0, 10); if (k === 4) { app.show.done(false); stage.lamps = null; stage.hideOrb = false; stage.show.ribbon = true; R.win('That is sam. Everyone lands there.'); return; } R.say(['', 'Yes.', 'Again.', 'Once more.'][k]); } else R.say(x > 8 ? 'Too soon.' : 'Too late.'); };
  stage.on.sky = (x, y, ph) => ph === 'down' && hit(); stage.on.press = hit; const key = e => { if (e.code === 'Space' && !e.repeat && R.on) { e.preventDefault(); hit(); } }; addEventListener('keydown', key); const lv = app.leave; app.leave = () => { removeEventListener('keydown', key); lv(); };
  stage.over = (g, s) => { if (!R.on || !s.lamps || k > 3) return; flash *= Math.exp(-s.dt * 4.5); const C = s.col, cx = s.tall ? s.W * .33 : s.W * .29, cy = s.H * .56, r = Math.min(s.W * (s.tall ? .27 : .2), s.H * .27), b = s.lamps.beat - 1; g.lineWidth = 1.5; g.strokeStyle = C.ink; g.fillStyle = C.wall; g.beginPath(); g.arc(cx, cy, r * 1.2, 0, 7); g.fill(); g.stroke(); g.fillStyle = flash > .05 ? (good ? C.lit : C.trim) : C.cloud; g.beginPath(); g.arc(cx, cy, r * (.62 + .08 * flash), 0, 7); g.fill(); g.stroke(); g.fillStyle = C.ink; g.beginPath(); g.arc(cx, cy, r * .24, 0, 7); g.fill();
    for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i / 16 * Math.PI * 2, on = Math.floor(b) === i, q = (i ? (i % 4 ? 6 : 9) : 16) * (on ? 1.5 : 1); g.fillStyle = i === 0 ? '#FFD23F' : i === 8 ? C.wall : C.trim; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, q, 0, 7); g.fill(); g.stroke(); } const a = -Math.PI / 2 + b / 16 * Math.PI * 2; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * .86, cy + Math.sin(a) * r * .86); g.stroke(); };
}
// 10. The sum inside every ending: three phrases and two gaps must fill 33 quarter-beats.
function three(R) {
  const { app } = R, { stage, sound } = app; R.book('hamsa'); let a = 7, g = 3, now = -1; stage.show.arcs = false; R.say('Make the third one land on the gold.');
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:18px;flex-wrap:wrap;align-items:center'; row.innerHTML = '<div class="step">Phrase<button data-k="a" data-d="-1" aria-label="Shorter phrase">−</button><output id="oa"></output><button data-k="a" data-d="1" aria-label="Longer phrase">+</button></div><div class="step">Gap<button data-k="g" data-d="-1" aria-label="Shorter gap">−</button><output id="og"></output><button data-k="g" data-d="1" aria-label="Longer gap">+</button></div>'; R.bar.append(row);
  const put = () => { row.querySelector('#oa').textContent = a; row.querySelector('#og').textContent = g; }; put(); row.querySelectorAll('button').forEach(b => (b.onclick = () => { if (b.dataset.k === 'a') a = Math.max(3, Math.min(11, a + +b.dataset.d)); else g = Math.max(0, Math.min(12, g + +b.dataset.d)); put(); sound.hit('te', .5); }));
  const line = parseLine("S R G P N S' N P G R S"); 
  R.pill('Play it', async () => { const u = .15, t0 = .4, notes = [], tb = []; for (let q = 0; q < 3; q++) for (let i = 0; i < a; i++) { const t = t0 + (q * (a + g) + i) * u, e = i === a - 1; notes.push({ t, d: e ? Math.max(1, g + 1) * u * (q === 2 ? 3 : 1) : u, p: line.slice(-a)[i], rest: e, amp: e ? 1 : .75, stroke: i % 2 ? 'ra' : 'da', tihai: q + 1 }); tb.push({ t, bol: e ? 'dha' : i % 2 ? 'te' : 'na', amp: e ? 1 : .5 }); } tb.push({ t: t0 + 32 * u, bol: 'dhin', amp: 1 }); for (let q = 0; q < 8; q++) tb.push({ t: t0 + q * 4 * u, bol: 'ghe', amp: .4 }); tb.sort((x, y) => x.t - y.t); now = t0; const ok = await app.play([{ section: 'say', notes, tabla: tb }]); now = -1; if (!ok || !R.on) return; const s = 3 * a + 2 * g; if (s === 33) R.win(`3 × ${a} + 2 × ${g} = 33. Musicians do this live.`); else R.say(s < 33 ? `Lands ${33 - s} early.` : `Lands ${s - 33} late.`); }, true);
  stage.over = (c, s) => { if (!R.on || !row.isConnected) return; const C = s.col, x0 = s.W * .045, w = (s.tall ? s.W * .6 : s.px - s.W * .075) / 40, y = s.H * (s.tall ? .47 : .56), h = s.tall ? 34 : 54; c.lineWidth = 1.5; c.strokeStyle = C.ink; c.fillStyle = C.wall; c.fillRect(x0, y, w * 33, h); c.strokeRect(x0, y, w * 33, h); for (let i = 0; i < 33; i += 4) { c.globalAlpha = .4; c.beginPath(); c.moveTo(x0 + i * w, y); c.lineTo(x0 + i * w, y + h); c.stroke(); c.globalAlpha = 1; } c.fillStyle = C.lit; c.fillRect(x0 + 32 * w, y - 26, w, h + 52); c.strokeRect(x0 + 32 * w, y - 26, w, h + 52);
    const t = s.track.t, p = app.show && now > 0 ? (t - now) / .15 : -1; for (let q = 0; q < 3; q++) for (let i = 0; i < a; i++) { const k = q * (a + g) + i, e = i === a - 1, on = p >= k && p < k + 1; c.fillStyle = [C.trim, C.shut, C.rib === C.cloud ? C.body : C.rib][q]; const up = on ? 8 : 0; c.fillRect(x0 + k * w + 1, y + (e ? 0 : h * .28) - up, w - 1.5, e ? h : h * .72); c.strokeRect(x0 + k * w + 1, y + (e ? 0 : h * .28) - up, w - 1.5, e ? h : h * .72); } };
}
// 11. Call and answer.
async function talk(R) {
  const { app } = R; R.book('durga'); const c = new Composer(app.book, { seed: Date.now() % 1e6 }); let k = 0; R.dots(3, 0); app.fingers(); R.say('Listen, then answer.');
  await reply(app, c, [0, 2, 5]); if (!R.on) return;
  const turn = () => { R.say('You.'); app.hands({ onRest: async line => { if (line.length < 3) { R.say('A little longer.'); return; } k++; R.dots(3, k); R.say('And I say…'); await reply(app, c, line); if (!R.on) return; k === 3 ? R.win('That was a real conversation.') : turn(); } }); }; turn();
}
// 12. One phrase of yours becomes the tune of a whole concert.
function finale(R) {
  const { app } = R; R.book('yaman'); R.say('Give me one phrase. Then stop.'); app.fingers();
  app.hands({ onRest: async line => { if (line.length < 4) { R.say('A few more notes.'); return; } const m = app.A.repair(line.slice(-8)).line; mark('show'); app.handsOff(); R.say('Now watch what it becomes.'); await app.wait(1.4); if (!R.on) return; const b = app.book; await app.go('listen'); app.setBook(b); app.seed = 1 + Math.floor(Math.random() * 99999); app.concert(m); } });
}
