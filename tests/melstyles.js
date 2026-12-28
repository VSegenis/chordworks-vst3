// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// The seven melody styles that are a kind of music. node tests/melstyles.js [an older melody.js: Plain styles and the grid must be the same as there]
'use strict';
const path = require('path'), D = path.join(__dirname, '../src/'), E = require(D + 'engine.js'), M = require(D + 'melody.js'), OLD = process.argv[2] ? require(path.resolve(process.argv[2])) : null;
let ok = 0, bad = 0; const shown = {}, T = (c, m, x) => { if (c) ok++; else { bad++; if ((shown[m] = (shown[m] || 0) + 1) <= 4) console.log('FAIL', m, x || ''); } };
const METERS = Object.keys(E.METERS || {}).length ? Object.keys(E.METERS) : ['4/4', '3/4', '6/8', '12/8', '5/4 (3+2)', '7/8 (2+2+3)'];
const key = (root, sc) => ({root, scale: E.SCALE_BY_ID[sc], accidentals: 'auto'});
const SONGS = [['major', ['I', 'V', 'vi', 'IV', 'I', 'V', 'IV', 'I']], ['minor', ['i', 'bVI', 'bIII', 'V', 'i', 'iv', 'V', 'i']], ['major', ['ii7', 'V7', 'Imaj7', 'vi7', 'ii7', 'V7', 'Imaj7', 'Imaj7']], ['minor', ['i', 'bII', 'i', 'bV']], ['mixolydian', ['I7', 'IV7', 'I7']], ['phrygian', ['i']]];
const mel = o => Object.assign({}, M.MEL_DEFAULTS.mel, {human: 0}, o), rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), any = l => l[Math.floor(rnd() * l.length)];
const slotsOf = (rs, k, bt) => rs.map(r => ({ch: E.parseRoman(r, k), beats: bt})), run = (m, sl, k, seed, mt, L) => (L || M).melodyEvents(sl, null, k, m, seed, null, mt);
let n = 0;
for (const K of M.MEL_KINDS) for (const mt of METERS) for (let q = 0; q < 60; q++) {
  const [sc, rs] = any(SONGS), k = key(Math.floor(rnd() * 12), sc), bar = E.meterOf(mt).bar, bt = any([bar, bar, bar, bar / 2, bar * 2, bar * 1.5]), sl = slotsOf(rs, k, bt), total = rs.length * bt;
  const lo = any([48, 60, 67, 72]), hi = lo + any([3, 7, 12, 17, 24]), m = mel({style: K.id, feel: any(['straight', 'triplet']), density: rnd(), rests: any([0, 0.2, 0.6, 1]), repeat: any([0, 0.5, 1]), phrase: any([1, 2, 4]), pickup: any([0, 1, 2]), leap: rnd(), chordTone: any([0, 0.75, 1]), low: lo, high: hi, swing: any([0, 0.5]), contour: any(M.CONTOURS)[0], scale: any(['', '', 'pent', 'blues'])}), seed = 1 + Math.floor(rnd() * 1e6), at = [K.id, mt, sc, seed].join(' ');
  const ev = run(m, sl, k, seed, mt); n++;
  T(ev.length > 0, 'it plays', at); T(JSON.stringify(ev) === JSON.stringify(run(m, sl, k, seed, mt)), 'the same seed, the same melody', at);
  T(ev.every(e => e.every(Number.isFinite) && e[1] > 0 && e[0] >= -1e-9 && e[0] + e[1] <= total + 1e-6 && e[3] >= 1 && e[3] <= 127 && Number.isInteger(e[2])), 'notes are inside the loop', at);
  T(ev.every((e, i) => !ev[i + 1] || ev[i + 1][0] > e[0] + 0.03 && e[0] + e[1] <= ev[i + 1][0] + 0.09), 'one note at a time', at);
  T(ev.every(e => e[2] >= lo && e[2] <= hi || hi - lo < 7), 'inside the range', at);
  const cs = sl.map(x => new Set(E.chordPcs(x.ch).concat(x.ch.bass != null ? [x.ch.bass] : []))), scale = new Set(E.scalePcs(k));
  if (m.scale === '' && hi - lo >= 12) { const out = ev.filter(e => { const i = Math.min(sl.length - 1, Math.floor(e[0] / bt + 1e-6)), p = e[2] % 12; return !cs[i].has(p) && !scale.has(p); });
    T(K.line ? out.every(e => e[1] <= 0.55) : !out.length, 'notes of the chord or the scale (jazz: a short one may slide in)', at + ' ' + JSON.stringify(out.slice(0, 2))); }
  if (!m.pickup && hi - lo >= 12 && m.scale === '') { const l = ev[ev.length - 1], i = Math.min(sl.length - 1, Math.floor(l[0] / bt + 1e-6)); T(cs[i].has(l[2] % 12), 'the end rests on the chord', at); }
}
// what makes each style itself, over many seeds
const C = key(0, 'major'), POP = slotsOf(SONGS[0][1], C, 4), each = (id, o, f) => { let a = 0; for (let s = 1; s <= 150; s++) a += f(run(mel(Object.assign({style: id}, o)), POP, C, s, '4/4')); return a / 150; };
const per = l => l.length, leaps = l => { let a = 0; l.forEach((e, i) => { if (i && Math.abs(e[2] - l[i - 1][2]) >= 5) a++; }); return a / Math.max(1, l.length - 1); }, len = l => l.reduce((a, e) => a + e[1], 0) / l.length, off = l => l.filter(e => Math.abs(e[0] - Math.round(e[0])) > 0.08).length / l.length;
for (const K of M.MEL_KINDS) T(each(K.id, {density: 0.9}, per) > each(K.id, {density: 0.1}, per) * 1.2, 'Density gives more notes', K.id);
for (const K of M.MEL_KINDS) if (!K.gate) T(each(K.id, {rests: 1, density: 0.8}, per) < each(K.id, {rests: 0.05, density: 0.8}, per), 'Rests takes notes away', K.id);
const L = Object.fromEntries(M.MEL_KINDS.map(K => [K.id, {n: each(K.id, {}, per), leap: each(K.id, {}, leaps), len: each(K.id, {}, len), off: each(K.id, {}, off)}])); if (process.env.SHOW) console.log(L);
T(Object.keys(L).every(i => i === 'theme' || L.theme.len > L[i].len), 'the theme has the longest notes'); T(L.theme.leap > L.folk.leap * 2 && L.folk.leap < 0.12, 'the theme leaps, the folk tune steps');
T(L.soul.off > L.folk.off && L.synth.n > L.hook.n * 1.5 && L.jazz.n > L.hook.n, 'soul is off the beat, synth and jazz are busy');
const barsOf = (l, b) => l.filter(e => e[0] >= b * 4 - 1e-6 && e[0] < b * 4 + 4 - 1e-6).map(e => (e[0] - b * 4).toFixed(2)).join(' ');
T(each('hook', {repeat: 1}, l => barsOf(l, 0) === barsOf(l, 2) ? 1 : 0) > 0.95 && each('hook', {repeat: 0}, l => barsOf(l, 0) === barsOf(l, 2) ? 1 : 0) < 0.5, 'the hook comes back, with Motif repeat at 0 it is new');
T(each('synth', {}, l => [1, 2, 3, 4, 5, 6, 7].every(b => barsOf(l, b) === barsOf(l, 0)) ? 1 : 0) === 1, 'the synth figure repeats in every bar');
T(each('call', {}, l => { const e = l.filter(x => x[0] < 8 - 1e-6).pop(); return e[2] % 12 === 0 || e[2] % 12 === 7 ? 1 : 0; }) < 0.25, 'the call stays open'); T(each('call', {}, l => l[l.length - 1][2] % 12 === 0 ? 1 : 0) > 0.6, 'the last answer comes home');
{ const II = slotsOf(['ii7', 'V7', 'Imaj7', 'VI7'], C, 4); let hit = 0, all = 0; for (let s = 1; s <= 150; s++) { const l = run(mel({style: 'jazz', phrase: 4}), II, C, s, '4/4'); [4, 8, 12].forEach((t, i) => { const e = l.find(x => Math.abs(x[0] - t) < 0.01), b = l.filter(x => x[0] < t - 0.01).pop(); if (!e || !b || t - b[0] > 0.6) return; all++; if ([3, 4, 10, 11].includes(E.mod12(e[2] - II[i + 1].ch.root)) && Math.abs(e[2] - b[2]) <= 2) hit++; }); } T(all > 100 && hit / all > 0.6, 'the jazz line slides into the 3rd or 7th of the next chord', hit + ' of ' + all); }
// no slider without a job: Rests gives the theme breaths, Motif repeat brings the jazz line back
{ const held = l => l.reduce((a, e) => a + e[1], 0); T(each('theme', {rests: 1}, held) < each('theme', {rests: 0.05}, held) * 0.85, 'Rests lets the theme breathe');
  const back = q => each('jazz', {repeat: q}, l => barsOf(l, 0) === barsOf(l, 4) ? 1 : 0); T(back(1) > back(0) + 0.25, 'Motif repeat works in the jazz line', back(0) + ' ' + back(1)); }
// soul is a little late; the notes a lock keeps are straight, and locked bars sound the same as before the lock
{ const m = mel({style: 'soul'}); for (let s = 1; s <= 60; s++) { const l = run(m, POP, C, s, '4/4'), raw = run(Object.assign({_raw: true}, m), POP, C, s, '4/4'); T(raw.every(e => Math.abs(e[0] * 4 - Math.round(e[0] * 4)) < 1e-6) && l.every((e, i) => e[0] - raw[i][0] <= 0.0451 && e[0] >= raw[i][0] - 1e-9), 'late by a hair, straight when stored');
    const lk = {2: raw.filter(e => e[0] >= 8 - 1e-6 && e[0] < 12 - 1e-6).map(e => [+(e[0] - 8).toFixed(4), e[1], e[2], e[3]])}, x = run(Object.assign({}, m, {locks: lk}), POP, C, s, '4/4'), f = q => q.filter(e => e[0] >= 8 - 1e-6 && e[0] < 12 - 1e-6).map(e => e[0].toFixed(3) + ':' + e[2]).join(' '); T(f(x) === f(l), 'a locked bar sounds the same'); } }
for (const id of [...M.MEL_STYLES.map(x => x[0]), 'nonsense', undefined]) T(run(mel({style: id}), POP, C, 5, '4/4').length > 0, 'plain and unknown styles play', id);
if (OLD) for (let q = 0; q < 4000; q++) { const [sc, rs] = any(SONGS), k = key(Math.floor(rnd() * 12), sc), mt = any(METERS), b = E.meterOf(mt).bar, sl = slotsOf(rs, k, any([b, b * 2, b / 2])), m = mel({style: any(M.MEL_STYLES)[0], density: rnd(), rests: rnd(), repeat: rnd(), phrase: any([1, 2, 4]), pickup: any([0, 1, 2]), feel: any(['straight', 'triplet']), swing: any([0, 0.4]), scale: any(['', 'pent', 'blues']), human: 0.3}), s = Math.floor(rnd() * 1e6);
  if (q % 4 === 0) { m.rsrc = 'grid'; m.style = any(M.MEL_KINDS).id; m.grid = M.SG.preset('mel', 'callans', mt, '16'); }
  T(JSON.stringify(run(m, sl, k, s, mt)) === JSON.stringify(run(m, sl, k, s, mt, OLD)), 'Plain styles and the grid as before', mt); }
// ---- more cases
// a pickup on a range of one note that is a blue note there (it threw, in the Plain styles too)
{ let thr = 0; for (const sc of Object.keys(E.SCALE_BY_ID)) for (const rs of [['I', 'IV', 'V', 'I'], ['i', 'iv', 'i', 'iv']]) for (let lo = 60; lo < 72; lo++) for (const pk of [1, 2]) for (const st of ['straight', 'hook']) { const k = key(0, sc), sl = slotsOf(rs, k, 4); if (sl.some(x => !x.ch)) continue;
    try { run(mel({style: st, low: lo, high: lo, pickup: pk, scale: 'blues'}), sl, k, 3, '4/4'); } catch (e) { thr++; } } T(!thr, 'a pickup where the only note is a blue note', thr); }
// no tune is one note said over and over; the folk tune steps through the weak beats
const runOf = l => { let a = 1, mx = 1; l.forEach((e, i) => { if (i) mx = Math.max(mx, a = e[2] === l[i - 1][2] ? a + 1 : 1); }); return mx; }, sameOf = l => l.filter((e, i) => i && e[2] === l[i - 1][2]).length / l.length;
for (const K of M.MEL_KINDS) if (K.copy !== 'figure') T(each(K.id, {}, l => runOf(l) >= 5 ? 1 : 0) < 0.04, 'never five times the same note', K.id);
{ const h = each('hook', {}, sameOf), f = each('folk', {}, sameOf); T(h > 0.2 && h < 0.45, 'the hook says a note again, but not all the time', h); T(f < 0.3, 'the folk tune moves', f); }
// the jazz line does not rock between two notes, and with a melody scale of its own it plays only that
{ const trill = l => l.filter((e, i) => i > 2 && e[2] === l[i - 2][2] && l[i - 1][2] === l[i - 3][2] && e[2] !== l[i - 1][2]).length / l.length, v = each('jazz', {low: 60}, trill); T(v < 0.025, 'the jazz line goes on its way', v);
  let out = 0; for (let s = 1; s <= 200; s++) { const k = key(s % 12, s % 2 ? 'major' : 'minor'), sl = slotsOf(SONGS[2][1], k, 4), m = mel({style: 'jazz', scale: s % 3 ? 'pent' : 'blues'}), pcs = M.melScale(k, m).pcs; out += run(m, sl, k, s, '4/4').filter(e => { const x = sl[Math.min(7, Math.floor(e[0] / 4 + 1e-6))].ch; return !pcs.has(e[2] % 12) && !E.chordPcs(x).includes(e[2] % 12); }).length; } T(!out, 'jazz with a melody scale: no notes from outside', out); }
// the theme keeps its long notes in the odd meters
for (const mt of ['5/4 (3+2)', '7/4 (4+3)']) { let a = 0; const k = key(9, 'minor'), sl = slotsOf(SONGS[1][1], k, E.meterOf(mt).bar); for (let s = 1; s <= 100; s++) a += len(run(mel({style: 'theme', phrase: 4}), sl, k, s, mt)); T(a / 100 > 1.25, 'long notes in ' + mt, a / 100); }
// the synth figure: the settings the page hides there change nothing
for (let s = 1; s <= 40; s++) for (const mt of ['4/4', '6/8', '7/8 (2+2+3)']) { const k = key(s % 12, 'minor'), sl = slotsOf(SONGS[1][1], k, E.meterOf(mt).bar), f = o => JSON.stringify(run(mel(Object.assign({style: 'synth'}, o)), sl, k, s, mt)); T(f({}) === f({phrase: 1 + s % 2 * 3, repeat: s % 3 / 2, contour: any(M.CONTOURS)[0], rests: s % 2, leap: s % 2, chordTone: s % 3 / 2}), 'Phrase, Motif repeat, Contour, Rests, Leaps, Chord tones: not for the synth figure', mt); }
// melLate: what the page does itself after its own swing (Lock groove)
for (const id of ['soul', 'hook', 'straight']) { const m = mel({style: id}), raw = run(Object.assign({_raw: true}, m), POP, C, 9, '4/4'), was = JSON.stringify(raw); T(JSON.stringify(M.melLate(raw, m)) === JSON.stringify(run(m, POP, C, 9, '4/4')) && (id === 'soul') === (JSON.stringify(raw) !== was), 'late is a step of its own', id);
  T(JSON.stringify(M.melLate(JSON.parse(was), Object.assign({rsrc: 'grid'}, m))) === was, 'never on the grid', id); }
console.log(`${n} melodies; ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
