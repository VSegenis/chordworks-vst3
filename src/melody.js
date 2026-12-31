// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* ChordWorks — melody & arpeggio generator (pure functions). Events are [startBeat, durBeats, pitch, velocity]. */
'use strict';
const _E = (typeof Engine !== 'undefined') ? Engine : require('./engine.js');

const RATES = [['1/4.',1.5],['1/4',1],['1/8.',0.75],['1/8',0.5],['1/8T',1/3],['1/16.',0.375],['1/16',0.25],['1/16T',1/6],['1/32',0.125]];
const RATE = Object.fromEntries(RATES);
const ARP_PATTERNS = [
  ['up','Up'],['down','Down'],['updown','Up-down'],['downup','Down-up'],['converge','Converge'],['diverge','Diverge'],
  ['thumb','Thumb (low pedal)'],['pinky','Pinky (top pedal)'],['broken','Broken 3rds'],['alberti','Alberti'],
  ['walk','Random walk'],['random','Random'],['chord','Chord stabs'],['bassstab','Bass + stabs'],
];
const CONTOURS = [['arch','Arch'],['rise','Rise'],['fall','Fall'],['wave','Wave'],['valley','Valley'],['free','Free']];
const MEL_STYLES = [['sparse','Sparse'],['straight','Straight'],['syncopated','Syncopated'],['busy','Busy']];

const MEL_DEFAULTS = {
  mode: 'melody', playChords: true, playBass: true, playMel: false, touched: false, keysArp: false, seed: 1,
  arp: {pattern: 'up', rate: '1/16', octaves: 1, gate: 0.8, swing: 0, source: 'voicing', rhythm: 'straight',
        eHits: 5, eSteps: 8, eRot: 0, accent: true, human: 0.1, oct: 0, restart: true, vel: 96, steps: null},
  mel: {feel: 'straight', swing: 0, pickup: 0, locks: null, lockSig: null, style: 'straight', density: 0.55, contour: 'arch', low: 67, high: 84, leap: 0.3, chordTone: 0.75,
        repeat: 0.5, rests: 0.2, phrase: 2, vel: 96, human: 0.1},   // + rsrc 'grid' and grid {g, s} once the rhythm grid is used (not stored before), + scale once a melody scale is chosen
};
// the melody's own scale, on the section's root. pent / blues: major or minor, whichever matches the key
const MEL_SCALES = [['', 'Same as section'], ['pent', 'Pentatonic (matches the key)'], ['blues', 'Blues (matches the key)'],
  ['majpent', 'Major pentatonic'], ['minpent', 'Minor pentatonic'], ['majblues', 'Major blues'], ['minblues', 'Minor blues']];
const MEL_SCALE_ID = {majpent: 'majpent', minpent: 'minpent', majblues: 'majblues', minblues: 'blues'};
/* → null (the section's scale) or {id, pcs, blue}. blue: pitch classes that are only passed through (short, off the strong beats) */
function melScale(key, m) {
  let id = m && m.scale;
  if (!id || !MEL_SCALES.some(x => x[0] === id)) return null;
  const sec = new Set(_E.scalePcs(key)), has = i => sec.has(_E.mod12(key.root + i));
  if (id === 'pent' || id === 'blues') {
    const minor = has(3) !== has(4) ? has(3) : has(10);   // both thirds or none: the minor 7th decides
    id = (minor ? 'min' : 'maj') + id;
  }
  const pcs = new Set(_E.scalePcs(Object.assign({}, key, {scale: _E.SCALE_BY_ID[MEL_SCALE_ID[id]]})));
  // a minor scale over a major key: its ♭3, 4th and ♭7 rub against the major chords, so they pass through like the blue notes
  const blue = id === 'majblues' ? [3] : (id === 'minblues' ? [6] : []).concat(id !== 'majpent' && !has(3) ? [3, 5].concat(has(10) ? [] : [10]) : []);
  return {id, pcs, blue: new Set(blue.map(i => _E.mod12(key.root + i)))};
}

function mrng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; }; }
function euclid(hits, steps, rot) {
  const out = [];
  for (let i = 0; i < steps; i++) out.push(Math.floor(((i + 1) * hits) / steps) !== Math.floor((i * hits) / steps));
  // rotate so the first hit lands on step 0, then apply user rotation
  const first = out.indexOf(true);
  const base = first > 0 ? out.slice(first).concat(out.slice(0, first)) : out;
  const r = ((rot % steps) + steps) % steps;
  return base.slice(steps - r).concat(base.slice(0, steps - r));
}
function slotStarts(slots) { const s = []; let t = 0; for (const sl of slots) { s.push(t); t += sl.beats; } return {starts: s, total: t}; }

/* ------------------------------------------------------------------ arpeggiator */
function arpOrder(n, pattern, r) {
  const idx = [...Array(n).keys()];
  switch (pattern) {
    case 'down': return idx.reverse().map(i => [i]);
    case 'updown': return (n > 2 ? idx.concat(idx.slice(1, -1).reverse()) : idx).map(i => [i]);
    case 'downup': { const d = idx.slice().reverse(); return (n > 2 ? d.concat(d.slice(1, -1).reverse()) : d).map(i => [i]); }
    case 'converge': { const o = []; let a = 0, b = n - 1; while (a <= b) { o.push(a); if (a !== b) o.push(b); a++; b--; } return o.map(i => [i]); }
    case 'diverge': { const o = []; let m = Math.floor((n - 1) / 2), k = 0; while (o.length < n) { const i = m + (k % 2 ? Math.ceil(k / 2) : -Math.ceil(k / 2)); if (i >= 0 && i < n && !o.includes(i)) o.push(i); k++; if (k > 4 * n) break; } return o.map(i => [i]); }
    case 'thumb': { const o = []; for (let i = 1; i < n; i++) o.push(0, i); return (o.length ? o : [0]).map(i => [i]); }
    case 'pinky': { const o = []; for (let i = 0; i < n - 1; i++) o.push(n - 1, i); return (o.length ? o : [0]).map(i => [i]); }
    case 'broken': { if (n < 4) return [0, n - 1, Math.min(1, n - 1), n - 1].map(i => [i]); const o = []; for (let i = 0; i + 2 < n; i++) o.push(i, i + 2); return o.map(i => [i]); }
    case 'alberti': return n >= 3 ? [0, n - 1, Math.floor((n - 1) / 2), n - 1].map(i => [i]) : idx.map(i => [i]);
    case 'chord': return [idx];
    case 'bassstab': return [[0], idx.slice(1)];
    case 'walk': case 'random': return null; // chosen per step
    default: return idx.map(i => [i]);
  }
}
function arpPool(sl, v, a, key) {
  let base;
  if (a.source === 'tones') {
    // chord tones spread in close position from the chord root around C3
    const iv = _E.chordIv(sl.ch).map(i => i % 12);
    const r = 48 + _E.mod12(sl.ch.root - 48);
    base = [...new Set(iv)].map(i => r + i).sort((x, y) => x - y);
  } else {
    base = (a.source === 'bass' ? v.notes : v.upper).slice();
  }
  const pool = [];
  for (let o = 0; o < Math.max(1, a.octaves); o++) for (const n of base) pool.push(n + 12 * (o + (a.oct || 0)));
  return [...new Set(pool)].filter(n => n >= 0 && n <= 127).sort((x, y) => x - y);
}
/* ---- guitar picking over the chord shapes of 🎸 Guitar. The page hands in a._gs = {plan: a shape per chord, tag} (two strings picked together start together here;
   the page spreads them for a plugin with string keys after swing and push, so that Push moves both);
   without it (or with Euclidean or stepped rhythms) these patterns play as "Up". One bar's picks start again at each bar and each chord. */
const GTR_PICKS = [   // id, name, the rate it is written for, shape, position, rings
  ['g:travis', 'Travis picking', '1/8', 'full', 'auto', 1], ['g:pima', 'Ballad picking', '1/8', 'full', 'auto', 1], ['g:skip', 'String skipping', '1/16', 'full', 'auto', 0],
  ['g:pedal', 'Pedal riff', '1/16', 'power', 'auto', 0], ['g:sweep', 'Sweep', '1/16T', 'full', 'high', 0]];
const gtrPick = id => GTR_PICKS.find(x => x[0] === id) || null;
function pickOrder(id, n) {   // strings of the shape per step, 0 the lowest; [] a rest
  const a = Math.min(n - 1, n >= 6 ? 2 : 1), q = i => Math.max(0, i);   // the thumb's other string: the 4th under a six-string chord, the next one up otherwise (C: 5th and 4th string)
  if (id === 'g:travis') return [[0, n - 1], [], [a], [q(n - 2)], [0], [n - 1], [a], [q(n - 2)]];
  if (id === 'g:pima') return [0, q(n - 3), q(n - 2), n - 1, q(n - 2), q(n - 3), q(n - 2), n - 1].map(i => [i]);
  if (id === 'g:skip') return [0, 2, 1, 3, 2, 4, 3, 5].filter(i => i < n).map(i => [i]);
  const l = [...Array(n).keys()]; return l.concat(l.slice(1, -1).reverse()).map(i => [i]);   // sweep
}
function pickEvents(slots, a, seed, meter) {
  const {plan, tag} = a._gs, id = a.pattern, P = gtrPick(id), mt = _E.meterOf(meter), step = RATE[a.rate] || 0.25, r = mrng((seed || 1) * 7919 + 13), out = [];
  const ring = P[5] && a.ring !== false, trip = /T/.test(a.rate), gate = a.gate == null ? 0.8 : a.gate; let t = 0;
  slots.forEach((sl, si) => {
    const sh = plan[si], end = t + sl.beats, ns = sh.notes, mine = [], cyc = id === 'g:pedal' ? 8 : 0, order = cyc ? null : pickOrder(id, ns.length); let k = 0;
    for (let x = Math.ceil(t / step - 1e-6); x * step < end - 1e-6; x++, k++) {
      const at = x * step, from = id === 'g:sweep' ? t : Math.max(t, Math.floor(at / mt.bar + 1e-6) * mt.bar), i = Math.floor((at - from) / step + 1e-6);
      let picks, mute = false, up = 0;
      if (cyc) { const u = [0, 0, 1, 0, 0, 2, 0, 1][i % 8]; mute = !u && i > 0 || !u && k > 0; picks = [k === 0 ? ns[0] : u ? ns[Math.min(u, ns.length - 1)] : sh.ped]; up = u; }
      else picks = order[i % order.length].map(j => ns[j]);
      if ((seed || 1) !== 1 && k > 0 && picks.length === 1) { const u = r(); if (u < 0.05 && !_E.accentAt(meter, at)) continue; if (u > 0.86 && !mute && picks[0] !== ns[0]) picks = [ns[1 + Math.floor(r() * (ns.length - 1))]]; }   // other seeds: a rest or another string here and there
      const start = at + (!trip && mt.beat === 1 && x % 2 !== 0 && step <= 0.5 ? (a.swing || 0) * step * 0.5 : 0); if (start >= end - 0.02) continue;
      const beat = _E.accentAt(meter, at), vel = (a.vel || 96) + (up ? 10 : mute ? -8 : a.accent ? (beat ? 14 : -6) : 0) - (id === 'g:travis' && ns.indexOf(picks[0]) <= 2 ? 4 : 0);
      [...new Set(picks)].forEach(q => { const s = start, v = Math.round(vel + (r() * 2 - 1) * 20 * (a.human || 0));
        if (s < end - 0.02) mine.push([s, Math.max(0.03, Math.min(step * (ring ? 1 : Math.min(gate, 0.95)), end - s - 0.01)), q.p, Math.max(1, Math.min(127, v)), 1, tag(mute ? 1 : 0, q.s, 0, 0)]); });
    }
    if (ring) mine.forEach((e, i) => { const n = mine.find((f, j) => j > i && (f[5] & 7) === (e[5] & 7)); e[1] = Math.max(0.03, Math.min(2 * mt.bar, (n ? n[0] : end) - e[0] - 0.01)); });   // a string rings until it is picked again
    out.push(...mine); t = end;
  });
  return out;
}
function arpEvents(slots, voicings, key, a, seed, meter) {
  if (a._gs && a.rhythm === 'straight' && gtrPick(a.pattern) && a._gs.plan.length === slots.length) return pickEvents(slots, a, seed, meter);
  if (a.rhythm === 'steps') return stepArpEvents(slots, voicings, key, a, seed, meter);
  const beatLen = _E.meterOf(meter).beat === 1 ? 1 : 0;   // swing only where the beat is a quarter
  const r = mrng(seed * 7919 + 13);
  const step = RATE[a.rate] || 0.25;
  const eu = a.rhythm === 'euclid' ? euclid(Math.max(1, Math.min(a.eHits, a.eSteps)), Math.max(1, a.eSteps), a.eRot || 0) : null;
  const out = [];
  let idx = 0, walk = 0, t = 0, gstep = 0, lastP = null;
  const vr = mrng((seed || 1) * 2654435761 % 4294967291 + 99), vOn = (seed || 1) !== 1;
  const vary = {on: vOn, off: vOn ? Math.floor(vr() * 8) : 0, rest: vOn ? 0.03 + vr() * 0.12 : 0, rep: vOn ? vr() * 0.15 : 0, oct: vOn ? vr() * 0.14 : 0};
  slots.forEach((sl, si) => {
    const pool = arpPool(sl, voicings[si], a, key);
    if (!pool.length) { t += sl.beats; return; }
    const order = arpOrder(pool.length, a.pattern, r);
    if (a.restart) { idx = 0; walk = 0; }
    lastP = null;   // a repeated note is one of this chord, also where the rhythm leaves its first steps out
    const end = t + sl.beats;
    // steps sit on the song's grid (x · step), so chord lengths that aren't a multiple of the rate stay in time
    for (let x = Math.ceil(t / step - 1e-6), k = 0; x * step < end - 1e-6; x++, k++) {
      gstep = x;
      if (eu && !eu[gstep % eu.length]) continue;
      let pitches;
      if (a.pattern === 'random') pitches = [pool[Math.floor(r() * pool.length)]];
      else if (a.pattern === 'walk') { walk = Math.max(0, Math.min(pool.length - 1, walk + (r() < 0.5 ? -1 : 1) * (r() < 0.2 ? 2 : 1))); pitches = [pool[walk]]; }
      else pitches = order[(idx + vary.off) % order.length].map(i => pool[Math.min(i, pool.length - 1)]);
      idx++;
      // seeds other than 1 vary the pattern: rests, repeated notes and octave jumps (seed 1 = the plain pattern)
      if (vary.on && a.pattern !== 'random' && a.pattern !== 'walk' && k > 0) {
        const u = r();
        if (u < vary.rest) continue;
        if (u < vary.rest + vary.rep) pitches = lastP || pitches;
        else if (u < vary.rest + vary.rep + vary.oct) pitches = pitches.map(p => p + 12 <= 127 ? p + 12 : p);
      }
      lastP = pitches;
      const triplet = Math.abs(step * 3 - Math.round(step * 3)) < 1e-6 && Math.abs(step * 2 - Math.round(step * 2)) > 1e-6;
      const swing = (!triplet && beatLen === 1 && x % 2 === 1 && step <= 0.5) ? (a.swing || 0) * step * 0.5 : 0;   // swing doesn't apply to triplets
      const start = x * step + swing;
      if (start >= end - 0.02) continue;
      const onBeat = _E.accentAt(meter, x * step);
      let vel = (a.vel || 96) + (a.accent && onBeat ? 14 : 0) - (a.accent && !onBeat ? 6 : 0);
      vel += Math.round((r() * 2 - 1) * 20 * (a.human || 0));
      const dur = Math.max(0.03, Math.min(step * (a.gate == null ? 0.8 : a.gate), end - start - 0.01));   // never past the chord (or the loop end)
      for (const p of pitches) out.push([start, dur, p, Math.max(1, Math.min(127, vel))]);
    }
    t += sl.beats;
  });
  return out;
}
/* ---------------------------------------------------------- arp step sequencer
   A step: {on: 1 play · 2 tie (holds the previous note) · 0 rest, n: 'p' next note of the Order pattern · 1..6 chord tone
   from the bottom · 'c' whole chord, o: octave −1..+2, v: 0 soft · 1 normal · 2 accent, x: ratchet 1..4, p: probability %}. */
const ST = (on, n, o, v, x, p) => ({on, n: n == null ? 'p' : n, o: o || 0, v: v == null ? 1 : v, x: x || 1, p: p == null ? 100 : p});
const fromStr = (str, f) => str.split('').map((c, i) => f ? f(c, i) : ST(c === '.' ? 0 : c === '-' ? 2 : 1, 'p', 0, c === 'X' ? 2 : 1));
const STEP_PRESETS = [
  ['straight', 'Straight', () => fromStr('Xxxxxxxxxxxxxxxx')],
  ['gate', 'Trance gate', () => fromStr('X.xx.xx.X.xx.xx.')],
  ['pluck', 'Pluck & hold', () => fromStr('X-.x-x.xX-.x-xx.')],
  ['octbounce', 'Octave bounce', () => fromStr('XxXxXxXx', (c, i) => ST(1, 'p', i % 2, c === 'X' ? 2 : 1))],
  ['climb', 'Climb the octaves', () => [0, 0, 1, 1, 2, 2, 1, 1].map((o, i) => ST(1, 'p', o, i % 4 === 0 ? 2 : 1))],
  ['ratchet', 'Rolling ratchets', () => [1, 1, 2, 1, 1, 3, 1, 2].map((x, i) => ST(1, 'p', 0, i % 4 === 0 ? 2 : 1, x))],
  ['rootpump', 'Root pump + stabs', () => [ST(1, 1, -1, 2), ST(1, 1, 0, 0), ST(1, 'c', 0, 1), ST(1, 1, 0, 0), ST(1, 1, -1, 2), ST(1, 1, 0, 0), ST(1, 'c', 0, 1), ST(0)]],
  ['bassarp', 'Bass + arp', () => fromStr('Xxxxxxxx', (c, i) => i % 4 === 0 ? ST(1, 1, -1, 2) : ST(1, 'p'))],
  ['broken', 'Broken stabs', () => [ST(1, 'c', 0, 2), ST(0), ST(1, 'p'), ST(1, 'p'), ST(1, 'c', 0, 1), ST(0), ST(1, 'p'), ST(1, 'p', 1)]],
  ['sparkle', 'Sparkle (probability)', () => fromStr('XxxxXxxxXxxxXxxx', (c, i) => ST(1, 'p', i % 3 === 2 ? 1 : 0, c === 'X' ? 2 : 1, 1, i % 4 === 0 ? 100 : 60))],
];
const stepPreset = id => { const p = STEP_PRESETS.find(x => x[0] === id) || STEP_PRESETS[0]; return p[2](); };
// small musical edits: 2–3 cells change (step 1 always plays)
function stepMutate(steps, seed) {
  const r = mrng(seed * 48271 + 11), out = steps.map(s => Object.assign({}, s)), L = out.length;
  const k = 2 + Math.floor(r() * 2);
  for (let m = 0; m < k; m++) {
    const i = Math.floor(r() * L), s = out[i], u = r();
    if (u < 0.22 && i > 0) s.on = s.on === 1 ? (r() < 0.5 ? 0 : 2) : 1;
    else if (u < 0.45) s.n = s.n === 'p' ? 1 + Math.floor(r() * 4) : (r() < 0.25 ? 'c' : 'p');
    else if (u < 0.65) s.o = Math.max(-1, Math.min(2, s.o + (r() < 0.5 ? -1 : 1)));
    else if (u < 0.8) s.x = s.x > 1 ? 1 : 2 + Math.floor(r() * 2);
    else if (u < 0.92) s.v = (s.v + 1 + Math.floor(r() * 2)) % 3;
    else s.p = s.p === 100 ? 60 : 100;
    if (s.on === 0 && i === 0) s.on = 1;
  }
  return out;
}
function stepRandom(len, seed) {
  const r = mrng(seed * 69621 + 5), out = [];
  for (let i = 0; i < len; i++) {
    const strong = i % 4 === 0, u = r();
    const on = i === 0 ? 1 : u < 0.12 ? 0 : u < 0.2 ? 2 : 1;
    const nu = r(), n = nu < 0.6 ? 'p' : nu < 0.92 ? 1 + Math.floor(r() * 4) : 'c';
    const ou = r(), o = ou < 0.75 ? 0 : ou < 0.93 ? 1 : -1;
    out.push(ST(on, n, o, strong ? 2 : r() < 0.2 ? 0 : 1, r() < 0.08 ? 2 + Math.floor(r() * 2) : 1, r() < 0.1 ? 60 : 100));
  }
  return out;
}
function stepArpEvents(slots, voicings, key, a, seed, meter) {
  const steps = a.steps && a.steps.length ? a.steps : stepPreset('straight');
  const r = mrng(seed * 7919 + 13), step = RATE[a.rate] || 0.25, L = steps.length;
  const beatLen = _E.meterOf(meter).beat === 1 ? 1 : 0;   // swing only where the beat is a quarter
  const triplet = Math.abs(step * 3 - Math.round(step * 3)) < 1e-6 && Math.abs(step * 2 - Math.round(step * 2)) > 1e-6;
  const out = [];
  let t = 0, g = 0, idx = 0, walk = 0;
  slots.forEach((sl, si) => {
    const pool = arpPool(sl, voicings[si], a, key), end = t + sl.beats;
    const base = a.source === 'tones' ? arpPool(sl, voicings[si], Object.assign({}, a, {octaves: 1}), key)
      : (a.source === 'bass' ? voicings[si].notes : voicings[si].upper).map(n => n + 12 * (a.oct || 0));
    const order = pool.length ? arpOrder(pool.length, a.pattern, r) : null;
    if (a.restart) { idx = 0; walk = 0; }
    const x0 = Math.ceil(t / step - 1e-6);
    for (let x = x0; x * step < end - 1e-6; x++) {
      g = x;   // the step index comes from the song position, like the playhead
      const st = steps[g % L], ps = r();   // always draw, so probability doesn't shift the rest of the sequence
      const on = st.on === 2 && x === x0 ? 1 : st.on;   // a tie right at a chord change has nothing to hold: it plays
      if (!pool.length || on !== 1 || ps * 100 >= (st.p == null ? 100 : st.p)) continue;
      let pitches;
      if (st.n === 'c') pitches = base.length ? base : pool;
      else if (typeof st.n === 'number') { const i = st.n - 1, B = base.length ? base : pool; pitches = [B[i % B.length] + 12 * Math.floor(i / B.length)]; }
      else if (a.pattern === 'random') pitches = [pool[Math.floor(r() * pool.length)]];
      else if (a.pattern === 'walk') { walk = Math.max(0, Math.min(pool.length - 1, walk + (r() < 0.5 ? -1 : 1))); pitches = [pool[walk]]; }
      else { pitches = order[idx % order.length].map(i => pool[Math.min(i, pool.length - 1)]); idx++; }
      pitches = pitches.map(p => p + 12 * (st.o || 0)).filter(p => p >= 0 && p <= 127);
      // ties after this step hold it (never past the chord's end)
      let ties = 0; while ((x + 1 + ties) * step < end - 1e-6 && steps[(g + 1 + ties) % L].on === 2) ties++;
      const t0 = x * step + ((!triplet && beatLen === 1 && g % 2 === 1 && step <= 0.5) ? (a.swing || 0) * step * 0.5 : 0);
      if (t0 >= end - 0.02) continue;
      const onBeat = _E.accentAt(meter, x * step);
      let vel = (a.vel || 96) * [0.72, 1, 1.16][st.v == null ? 1 : st.v] + (a.accent && onBeat ? 8 : 0);
      vel += (r() * 2 - 1) * 20 * (a.human || 0);
      // a swung (late) step ratchets inside what is left of it, not into the next step (fewer repeats if they would be under ~15 ms)
      const room = step - (t0 - x * step), rx = Math.max(1, Math.min(4, st.x || 1, Math.floor(room / 0.03 + 1e-6)));
      if (rx > 1 && !ties) {
        const sub = room / rx;
        for (let j = 0; j < rx; j++) { const ts = t0 + j * sub; if (ts >= end - 0.02) break;
          for (const p of pitches) out.push([ts, Math.max(0.02, Math.min(sub * 0.8, end - ts - 0.01)), p, Math.max(1, Math.min(127, Math.round(vel * (j ? 0.85 : 1))))]); }
      } else {
        const dur = Math.min(ties ? (1 + ties) * step - 0.01 : step * (a.gate == null ? 0.8 : a.gate), end - t0 - 0.01);
        for (const p of pitches) out.push([t0, Math.max(0.03, dur), p, Math.max(1, Math.min(127, Math.round(vel)))]);
      }
    }
    t = end;
  });
  return out;
}

// one looping bar of arp for a single chord (used for live arp on MIDI keys)
function arpLoopForChord(ch, v, key, a, beats, meter) {
  return arpEvents([{ch, beats: beats || 4}], [v], key, Object.assign({}, a, {restart: true}), 1, meter);
}

/* ------------------------------------------------------------------ rhythm grid (bass and melody)
   The user says WHEN notes play; the generators still choose WHICH notes. A grid is {g, s, n}:
   g  step size: '16' 16ths · '8T' 8th triplets · '16T' 16th triplets (the triplet grids exist in 4/4 only, like the chord Rhythm view);
   s  one character a step, one or two bars long: 'X' accented hit · 'x' hit · '-' tie (holds the note before it, also over a bar line) · '.' rest;
   n  bass only, one character a step: 'a' Auto · 'R' root · '5' fifth · '8' octave · '3' third · 'A' approach into the next chord.
   Nothing here trusts what is stored: sgNorm() turns anything into a valid grid for the meter. */
const SG_STEP = {'16': 0.25, '8T': 1 / 3, '16T': 1 / 6};
const SG_ROLES = 'aR583A';
const SG_ROLE_NAMES = {a: 'Auto', R: 'Root', '5': '5th', '8': 'Octave', '3': '3rd', A: 'Approach'};
// the bar of a meter on a grid: N steps of st beats; pulses = where the beats are (group starts in x/8 meters); e8 = the 8th-note positions
function sgInfo(meter, g) {
  const id = _E.METERS[meter] ? meter : '4/4', mt = _E.meterOf(id);
  g = id === '4/4' && SG_STEP[g] ? g : '16';
  const st = SG_STEP[g], N = Math.round(mt.bar / st);
  const gst = _E.groupStarts(id).map(x => Math.round(x / st));
  const pulses = mt.beat < 1 ? gst : Array.from({length: Math.round(mt.bar / mt.beat)}, (_, i) => Math.round(i * mt.beat / st));
  const e8 = []; for (let k = 0; k < N; k++) if (g === '16' ? k % 2 === 0 : g === '8T' ? k % 3 !== 1 : k % 3 === 0) e8.push(k);
  return {meter: id, g, st, N, bar: mt.bar, pulses, groups: gst, e8, odd: !!mt.odd};
}
// preset builders: (I) → {s, n} for one bar (or two)
function sgBuild(I, f, bars) {
  const L = I.N * (bars || 1), s = new Array(L).fill('.'), n = new Array(L).fill('a');
  for (let b = 0; b < (bars || 1); b++) f({
    hit: (k, len, role, acc) => { k = b * I.N + k; if (k < 0 || k >= L) return; s[k] = acc ? 'X' : 'x'; n[k] = role || 'a'; for (let j = 1; j < (len || 1) && k + j < (b + 1) * I.N; j++) { s[k + j] = '-'; n[k + j] = role || 'a'; } },
    segs: I.pulses.map((p, i) => [p, (i + 1 < I.pulses.length ? I.pulses[i + 1] : I.N) - p, i]),
    next8: k => { const x = I.e8.find(e => e > k); return x == null ? I.N : x; }, b}, I);
  return {s: s.join(''), n: n.join('')};
}
const sgFixed = (I, s, n) => (I.meter === '4/4' && I.g === '16') ? {s, n: (n || '').replace(/\./g, 'a') || 'a'.repeat(s.length)} : null;
const sgEighths = (role, offRole, offOnly) => I => sgBuild(I, h => I.e8.forEach(k => { const on = I.pulses.includes(k); if (offOnly && on) return; h.hit(k, h.next8(k) - k, on ? role : offRole, on && !offOnly); }));
const sgHalf = (r2) => I => sgBuild(I, h => { const n = h.segs.length, mid = Math.ceil(n / 2); if (n < 2) return h.hit(0, I.N, 'R', true); h.hit(0, h.segs[mid][0], 'R', true); h.hit(h.segs[mid][0], I.N - h.segs[mid][0], r2, false); });
const SG_BASS_PRESETS = [
  ['straight8', 'Straight 8ths', sgEighths('R', 'R')],
  ['pump8', 'Pumping 8ths (off-beat octave)', sgEighths('R', '8')],
  ['root1', 'Root on 1', I => sgBuild(I, h => h.hit(0, I.N, 'R', true))],
  ['dembow', 'Dembow 3-3-2', I => sgFixed(I, 'X--x--x-X--x--x-', 'R..R..5.R..R..5.') || sgBuild(I, h => h.segs.forEach(([p, len]) => { const l8 = I.e8.filter(e => e > p && e < p + len).pop(); if (l8 == null) return h.hit(p, len, 'R', true); h.hit(p, l8 - p, 'R', true); h.hit(l8, p + len - l8, '5', false); }))],
  ['offbeat', 'Offbeat house', sgEighths('R', 'R', true)],
  ['walk', 'Walking quarters', I => sgBuild(I, h => h.segs.forEach(([p, len, i]) => { const n = h.segs.length; h.hit(p, len, i === 0 ? 'R' : i === n - 1 ? 'A' : i % 2 ? '3' : '5', i === 0); }))],
  ['funk16', 'Funk 16ths', I => sgFixed(I, 'X..x..x.X..x.x.x', 'R..8..R.a..5.8.A') || sgBuild(I, h => h.segs.forEach(([p, len, i]) => { const n = h.segs.length; h.hit(p, 1, i === 0 ? 'R' : 'a', true); if (len > 1) h.hit(p + len - 1, 1, i === n - 1 ? 'A' : i % 2 ? '5' : '8', false); }))],
  ['half', 'Half-time', sgHalf('a')],
];
const SG_MEL_PRESETS = [
  ['quarter', 'Quarter pulse', I => sgBuild(I, h => h.segs.forEach(([p, len, i]) => h.hit(p, len, 'a', i === 0)))],
  ['eighths', 'Straight 8ths', I => sgBuild(I, h => I.e8.forEach(k => h.hit(k, h.next8(k) - k, 'a', k === 0)))],
  ['syncpop', 'Syncopated pop', I => sgFixed(I, 'X--x--x-..x-x---') || sgBuild(I, h => h.segs.forEach(([p, len, i]) => { const o8 = I.e8.find(e => e > p && e < p + len); if (i % 2 === 0 || o8 == null) h.hit(p, len, 'a', i === 0); else h.hit(o8, p + len - o8, 'a', false); }))],
  ['callans', 'Call & answer (2 bars)', I => sgBuild(I, h => { const n = h.segs.length, mid = Math.min(n - 1, Math.ceil(n / 2)), m0 = h.segs[mid][0];
    if (n < 2 || !m0) { if (h.b === 0) h.hit(0, I.N, 'a', true); else { const k = h.next8(0); if (k < I.N) h.hit(k, I.N - k, 'a', false); } return; }
    I.e8.forEach(k => { if (k < m0 && !(h.b === 1 && k === 0)) h.hit(k, Math.min(h.next8(k), m0) - k, 'a', k === 0); }); h.hit(m0, I.N - m0, 'a', true); }, 2)],
  ['longshort', 'Long-short', I => sgBuild(I, h => h.segs.forEach(([p, len, i]) => { if (len < 3) return h.hit(p, len, 'a', i === 0); const sh = len === 3 || len === 4 ? 1 : 2; h.hit(p, len - sh, 'a', i === 0); h.hit(p + len - sh, sh, 'a', false); }))],
  ['dotted', 'Dotted', I => sgBuild(I, h => { const u = I.g === '8T' ? 4 : I.g === '16T' ? 9 : _E.meterOf(I.meter).beat === 1.5 ? 3 : 6; for (let k = 0; k < I.N; k += u) h.hit(k, Math.min(u, I.N - k), 'a', k === 0); })],
  ['long', 'Long notes', sgHalf('a')],
];
const sgPresets = kind => kind === 'bass' ? SG_BASS_PRESETS : SG_MEL_PRESETS;
function sgPreset(kind, id, meter, g) {
  const I = sgInfo(meter, g), L = sgPresets(kind), p = L.find(x => x[0] === id) || L[0], o = p[2](I);
  return kind === 'bass' ? {g: I.g, s: o.s, n: o.n} : {g: I.g, s: o.s};
}
// any stored value → a valid grid for this meter (pattern tiled / cut to one or two bars, unknown characters become rests / Auto)
function sgNorm(grid, meter, kind) {
  const ok = grid && typeof grid === 'object' && !Array.isArray(grid) && typeof grid.s === 'string' && grid.s.length > 0;
  const I = sgInfo(meter, ok ? grid.g : null);
  if (!ok) { const p = sgPreset(kind, kind === 'bass' ? 'straight8' : 'syncpop', meter, '16'); return Object.assign(sgInfo(meter, '16'), {s: p.s, n: p.n || null, bars: 1}); }
  let s = grid.s.slice(0, I.N * 2).replace(/[^Xx.\-]/g, '.');
  const L = s.length <= I.N ? I.N : I.N * 2;
  if (s.length !== L) s = s.repeat(Math.ceil(L / s.length)).slice(0, L);
  let n = null;
  if (kind === 'bass') {
    n = (typeof grid.n === 'string' ? grid.n : '').slice(0, L).split('').map(c => SG_ROLES.includes(c) ? c : 'a').join('');
    if (n.length < L) n = n.length && L % n.length === 0 ? n.repeat(L / n.length) : n + 'a'.repeat(L - n.length);
  }
  return Object.assign(I, {s, n, bars: L / I.N});
}
const sgOut = (G, kind) => kind === 'bass' ? {g: G.g, s: G.s, n: G.n} : {g: G.g, s: G.s};
// the notes of a grid over `total` beats: [{k step, t beats, dur beats, acc, role}] — ties extend a hit (also across the bar line / the pattern's loop point)
function sgCells(G, total) {
  const L = G.s.length, out = [];
  for (let k = 0; k * G.st < total - 1e-6; k++) {
    const c = G.s[k % L]; if (c !== 'x' && c !== 'X') continue;
    let ties = 0; while ((k + 1 + ties) * G.st < total - 1e-6 && G.s[(k + 1 + ties) % L] === '-') ties++;
    out.push({k, t: k * G.st, dur: Math.min((1 + ties) * G.st, total - k * G.st), ties, acc: c === 'X', role: G.n ? G.n[k % L] : 'a'});
  }
  return out;
}
function sgShift(grid, meter, kind, d) {
  const G = sgNorm(grid, meter, kind), L = G.s.length, k = ((Math.round(d) % L) + L) % L, rot = x => x == null ? x : x.slice(L - k) + x.slice(0, L - k);
  return sgOut(Object.assign(G, {s: rot(G.s), n: rot(G.n)}), kind);
}
function sgSetBars(grid, meter, kind, bars) {
  const G = sgNorm(grid, meter, kind), L = (bars === 2 ? 2 : 1) * G.N, fit = x => x == null ? x : x.repeat(2).slice(0, L);
  return sgOut(Object.assign(G, {s: fit(G.s), n: fit(G.n)}), kind);
}
// move a pattern to another step size: every note goes to the nearest step of the new grid and keeps its length as well as it can
function sgRegrid(grid, meter, kind, g) {
  const G = sgNorm(grid, meter, kind), I = sgInfo(meter, g);
  if (I.g === G.g) return sgOut(G, kind);
  const L = I.N * G.bars, s = new Array(L).fill('.'), n = new Array(L).fill('a');
  sgCells(Object.assign({}, G, {s: G.s, n: G.n}), G.bars * G.bar).forEach(c => {
    const k = Math.min(L - 1, Math.round(c.t / I.st)); if (s[k] !== '.') return;
    s[k] = c.acc ? 'X' : 'x'; n[k] = c.role;
    const e = Math.min(L, Math.round((c.t + c.dur) / I.st)); for (let j = k + 1; j < e; j++) { s[j] = '~'; n[j] = c.role; }
  });
  for (let j = 0; j < L; j++) if (s[j] === '~') s[j] = '-';
  return sgOut(Object.assign(I, {s: s.join(''), n: n.join('')}), kind);
}
// a chord rhythm pattern (Rhythm view) as a grid; null = sustain = one note a bar
function sgFromPattern(str, g, meter, kind) {
  const I = sgInfo(meter, g);
  const s = typeof str === 'string' && /^[Xx.\-]+$/.test(str) ? str : 'X' + '-'.repeat(I.N - 1);
  return sgOut(sgNorm({g: I.g, s, n: ''}, meter, kind), kind);
}
const sgClear = (grid, meter, kind) => { const G = sgNorm(grid, meter, kind); return sgOut(Object.assign(G, {s: '.'.repeat(G.s.length), n: G.n && 'a'.repeat(G.s.length)}), kind); };
// small musical edits: 2–3 steps change (a hit moves, appears, disappears, ties, gets an accent; the bass may change a step's note)
function sgMutate(grid, meter, kind, seed) {
  const G = sgNorm(grid, meter, kind), L = G.s.length, s = G.s.split(''), n = G.n ? G.n.split('') : null;
  const r = mrng((seed >>> 0) * 48271 + 17), k = 2 + Math.floor(r() * 2);
  for (let m = 0; m < k; m++) {
    const i = Math.floor(r() * L), u = r(), c = s[i];
    if (c === '.') s[i] = 'x';
    else if (c === '-') s[i] = u < 0.5 ? 'x' : '.';
    else if (u < 0.3) s[i] = c === 'X' ? 'x' : 'X';
    else if (u < 0.5 && s[(i + 1) % L] === '.') s[(i + 1) % L] = '-';
    else if (u < 0.7 && n) n[i] = SG_ROLES[Math.floor(r() * SG_ROLES.length)];
    else if (s.filter(x => x === 'x' || x === 'X').length > 1) s[i] = '.';
    else s[i] = c === 'X' ? 'x' : 'X';
  }
  if (!s.some(x => x === 'x' || x === 'X')) s[0] = 'X';
  return sgOut(Object.assign(G, {s: s.join(''), n: n && n.join('')}), kind);
}
// one step edited: lane 's' (value one of X x - .) or lane 'n' (a role)
function sgSetStep(grid, meter, kind, lane, i, v) {
  const G = sgNorm(grid, meter, kind), L = G.s.length; i = Math.max(0, Math.min(L - 1, i | 0));
  if (lane === 'n' && G.n) { if (SG_ROLES.includes(v)) G.n = G.n.slice(0, i) + v + G.n.slice(i + 1); }
  else if ('Xx-.'.includes(v) && String(v).length === 1) G.s = G.s.slice(0, i) + v + G.s.slice(i + 1);
  return sgOut(G, kind);
}

/* ------------------------------------------------------------------ melody */
/* Rhythm grid per meter / feel: N steps a bar of `step` beats, metric weight W(s), 'sub' = finest subdivision
   (dropped by the plainer styles), 'off' = offbeat positions syncopation leans on. */
function melGrid(meter, feel) {
  const MT = _E.meterOf(meter);
  if (MT.odd) {   // odd meters: weight from the grouping
    const N = Math.round(MT.bar / 0.25), gst = new Set(_E.groupStarts(meter).map(g => Math.round(g / 0.25)));
    return {N, step: 0.25, bar: MT.bar, W: s => s === 0 ? 1 : gst.has(s) ? 0.75 : s % 2 === 0 ? 0.42 : 0.18, sub: s => s % 2 === 1, off: s => s % 2 === 0 && !gst.has(s)};
  }
  if (meter === '3/4') return {N: 12, step: 0.25, bar: 3, W: s => s === 0 ? 1 : s % 4 === 0 ? 0.62 : s % 2 === 0 ? 0.4 : 0.2, sub: s => s % 2 === 1, off: s => s % 4 === 2};
  if (meter === '6/8') return {N: 12, step: 0.25, bar: 3, W: s => s === 0 ? 1 : s === 6 ? 0.8 : s % 2 === 0 ? 0.5 : 0.18, sub: s => s % 2 === 1, off: s => s % 6 === 2 || s % 6 === 4};
  if (meter === '12/8') return {N: 24, step: 0.25, bar: 6, W: s => s === 0 ? 1 : s === 12 ? 0.8 : s % 6 === 0 ? 0.62 : s % 2 === 0 ? 0.45 : 0.15, sub: s => s % 2 === 1, off: s => s % 6 === 2 || s % 6 === 4};
  if (feel === 'triplet') return {N: 12, step: 1 / 3, bar: 4, W: s => s === 0 ? 1 : s === 6 ? 0.8 : s % 3 === 0 ? 0.62 : s % 3 === 2 ? 0.38 : 0.16, sub: s => s % 3 === 1, off: s => s % 3 === 2};
  return {N: 16, step: 0.25, bar: 4, W: s => s % 16 === 0 ? 1 : s % 8 === 0 ? 0.8 : s % 4 === 0 ? 0.62 : s % 2 === 0 ? 0.4 : 0.2, sub: s => s % 2 === 1, off: s => s % 4 === 2, straight16: true};
}
function barRhythm(m, r, G) {
  G = G || melGrid();
  const d = m.density, N = G.N;
  const W = [];
  for (let s = 0; s < N; s++) {
    let w = G.W(s);
    if (m.style === 'sparse') { if (G.sub(s)) w = 0; w *= 0.55; }
    else if (m.style === 'straight') { if (G.sub(s)) w = 0; }
    else if (m.style === 'syncopated') {
      if (G.straight16) { if (s % 4 === 2) w = 0.72; if (s % 8 === 3 || s % 8 === 7) w = 0.32; if (s === 8) w = 0.45; if (s % 4 === 1) w = 0.08; }
      else { if (G.off(s)) w = 0.7; else if (s && G.W(s) >= 0.62) w *= 0.55; if (G.sub(s)) w = Math.max(w, 0.22); }
    }
    else if (m.style === 'busy') { if (G.sub(s)) w = 0.5; }
    W.push(w);
  }
  const on = W.map((w, s) => r() < Math.min(0.97, w * (0.35 + d * 1.25)));
  if (r() > (m.rests || 0) * 0.6) on[0] = true;            // usually start on the downbeat
  if (!on.some(Boolean)) on[0] = true;
  const notes = [];
  for (let s = 0; s < N; s++) if (on[s]) {
    let e = s + 1; while (e < N && !on[e]) e++;
    let len = e - s;
    if (len > 1 && r() < (m.rests || 0)) len = Math.max(1, Math.round(len * (0.35 + r() * 0.3)));  // leave a rest
    notes.push([s, len]);
  }
  return notes;
}
function contourAt(kind, x, r, state) {
  switch (kind) {
    case 'rise': return 0.15 + 0.75 * x;
    case 'fall': return 0.9 - 0.75 * x;
    case 'wave': return 0.5 + 0.38 * Math.sin(x * Math.PI * 4);
    case 'valley': return 0.85 - 0.6 * Math.sin(x * Math.PI);
    case 'free': state.v = Math.max(0.1, Math.min(0.9, (state.v == null ? 0.5 : state.v) + (r() - 0.5) * 0.18)); return state.v;
    default: return 0.3 + 0.6 * Math.sin(x * Math.PI);
  }
}
// one melody note: every candidate is scored (step size, contour target, chord tone on strong positions, cadence) and one is drawn
function melChoose(cand, cs, o, r) {
  const {m, prev, lastInt, target, strength, lastOfPhrase, lastOfAll, rootPc, tonic, blue, bias} = o;
  let pick;
  const sc = cand.map(p => {
    const ct = cs.has(p % 12);
    let s = 0;
    if (prev != null) {
      const iv = Math.abs(p - prev);
      s -= iv <= 2 ? 0 : (iv - 2) * (1.1 * (1 - m.leap) + 0.12);
      if (iv > 9) s -= 3;
      if (iv === 0) s -= 1.4;
      if (Math.abs(lastInt) > 4) s += Math.sign(p - prev) === -Math.sign(lastInt) && iv <= 3 ? 1.6 : -1.5;   // gap fill
    }
    s -= Math.abs(p - target) * 0.14;
    if (ct) s += strength * 4 * m.chordTone; else if (strength >= 0.6) s -= 3 * m.chordTone;
    if (lastOfPhrase) s += ct ? 3 + ([0, 3, 4].includes(_E.mod12(p - rootPc)) ? 1.5 : 0) : -8;
    if (lastOfAll) s += p % 12 === tonic ? 5 : 0;
    if (blue && blue(p)) s -= 12;
    if (bias) s += bias(p);
    return s;
  });
  const mx = Math.max(...sc), T = 0.7;
  const w = sc.map(s => Math.exp((s - mx) / T));
  let u = r() * w.reduce((a, b) => a + b, 0);
  pick = cand[cand.length - 1];
  for (let i = 0; i < cand.length; i++) { u -= w[i]; if (u <= 0) { pick = cand[i]; break; } }
  return pick;
}
// the end of both melody generators: locked bars, no clash held into a new chord, swing
function melFinish(out, m, G, S, bars, meter) {
  const {starts, total, chordSets} = S;
  // locked bars: their stored notes replace whatever was generated there
  const locks = m.locks || {};
  const lockedBars = Object.keys(locks).map(Number).filter(b => b < bars && Array.isArray(locks[b]));
  if (lockedBars.length) {
    const isLocked = t => lockedBars.includes(Math.floor(t / G.bar + 1e-9));
    for (let i = out.length - 1; i >= 0; i--) {
      const e = out[i];
      if (isLocked(e[0])) out.splice(i, 1);
      else { const nb = Math.floor(e[0] / G.bar + 1e-9) + 1; if (lockedBars.includes(nb) && e[0] + e[1] > nb * G.bar) e[1] = Math.max(0.06, nb * G.bar - e[0] - 0.01); }
    }
    lockedBars.forEach(b => locks[b].filter(e => Array.isArray(e) && e.slice(0, 4).every(Number.isFinite)).forEach(e => { const t = b * G.bar + e[0]; if (t < total - 1e-9) out.push([t, Math.min(e[1], total - t), e[2], e[3]]); }));
    out.sort((x, y) => x[0] - y[0]);
    out.forEach((e, k) => { const n = out[k + 1]; if (n && e[0] + e[1] > n[0] + 1e-6) e[1] = Math.max(0.05, n[0] - e[0] - 0.02); });   // a locked note never rings over the next note (the melody is one voice)
  }
  out.sort((x, y) => x[0] - y[0]);
  // a note held across a chord change must not clash with the new chord (semitone against a chord tone)
  for (const e of out) {
    const pc = e[2] % 12, rubs = cs => !cs.has(pc) && (cs.has((pc + 1) % 12) || cs.has((pc + 11) % 12));
    const nb = starts.find((b, i) => b > e[0] + 1e-6 && b < e[0] + e[1] - 0.05 && rubs(chordSets[i]));   // (every change it is held over, not only the first)
    if (nb != null) e[1] = Math.max(0.06, nb - e[0] - 0.02);
  }
  // swing: offbeat 8ths (and 16ths) come late — straight grids in simple meters only
  const sw = +m.swing || 0;
  if (sw > 0 && G.step === 0.25 && _E.meterOf(meter).beat === 1) {
    for (const e of out) {
      const f = e[0] - Math.floor(e[0] + 1e-9);
      const sh = Math.abs(f - 0.5) < 1e-6 ? sw / 6 : (Math.abs(f - 0.25) < 1e-6 || Math.abs(f - 0.75) < 1e-6) ? sw / 12 : 0;
      if (sh) { e[0] += sh; e[1] = Math.max(0.05, e[1] - sh); }
    }
  }
  return out;
}


// what both melody generators need: where the chords are and which pitches each chord allows
function melSetup(slots, key, m, keys) {
  const {starts, total} = slotStarts(slots);
  const keyOf = si => (keys && keys[si]) || key;
  const scales = slots.map((sl, si) => new Set(_E.scalePcs(keyOf(si))));
  // respect the user's range exactly (swap if reversed); fall back to chord tones nearby only if nothing fits
  const lo = Math.min(m.low, m.high), hi = Math.max(m.high, m.low);
  const slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-9) i++; return i; };
  const chordSets = slots.map(sl => new Set(_E.chordPcs(sl.ch).concat(sl.ch.bass != null ? [sl.ch.bass] : [])));
  // usable pitches per chord: chord tones + scale tones that don't rub a half step above a chord tone
  const own = slots.map((sl, si) => melScale(keyOf(si), m));
  const avail = chordSets.map((cs, si) => {
    const scale = scales[si];
    const out = [];
    // a melody scale of its own: only its notes, unless the chord shares none of them (or none fits the range)
    const ms = own[si];
    if (ms && [...cs].some(pc => ms.pcs.has(pc))) {
      for (let p = lo; p <= hi; p++) {
        const pc = p % 12;
        if (!ms.pcs.has(pc)) continue;
        if (!cs.has(pc) && !ms.blue.has(pc) && (cs.has((pc + 11) % 12) || cs.has((pc + 1) % 12) && !(scale.has(pc) && scale.has((pc + 1) % 12)))) continue;
        out.push(p);
      }
      if (out.some(p => !ms.blue.has(p % 12) || cs.has(p % 12))) return out;
      out.length = 0;
    }
    for (let p = lo; p <= hi; p++) {
      const pc = p % 12;
      if (cs.has(pc)) { out.push(p); continue; }
      if (!scale.has(pc)) continue;
      if (cs.has((pc + 11) % 12) || cs.has((pc + 1) % 12) && !scale.has((pc + 1) % 12)) continue;  // avoid notes
      out.push(p);
    }
    if (out.length) return out;
    const ct = [...Array(hi - lo + 1).keys()].map(i => lo + i).filter(p => cs.has(p % 12));
    if (ct.length) return ct;
    // range too narrow for this chord: nearest chord tone to the range centre
    const c = Math.round((lo + hi) / 2); let best = c, bd = 99;
    for (let p = c - 6; p <= c + 6; p++) if (cs.has(((p % 12) + 12) % 12) && Math.abs(p - c) < bd) { bd = Math.abs(p - c); best = p; }
    return [best];
  });
  // a blue note is passed through, never held, put on a strong beat or left before a rest (dur: the time until the next note starts)
  const blueAt = (si, strength, dur) => { const ms = own[si]; return ms && ms.blue.size && (strength >= 0.6 || dur > 0.5 + 1e-6) ? p => ms.blue.has(p % 12) && !chordSets[si].has(p % 12) : null; };
  return {starts, total, keyOf, lo, hi, slotAt, chordSets, avail, blueAt};
}
function melPickups(out, m, G, S, bars, PH, meter) {
  const {total, slotAt, avail, blueAt} = S, N = G.N;
  // pickups: 1 note or a short stepwise run leading into each phrase (the first phrase's at the loop end)
  if (m.pickup && total >= G.bar) {
    const run = m.pickup >= 2, beat = G.bar === 4 || G.bar === 3 && meter === '3/4' ? 1 : 1.5;
    const fast = run && (m.style === 'busy' || m.style === 'syncopated' || m.style === 'soul' || m.style === 'synth') && G.step === 0.25;
    const n = run ? (fast ? 3 : 2) : 1, stepLen = fast ? 0.25 : G.step * 2 > 0.5 ? G.step : 0.5;
    for (let b = 0; b < bars; b += PH) {
      const T = b === 0 ? total : b * G.bar;
      const L = n * stepLen;
      if (T - L <= (b === 0 ? total - G.bar : (b - 1) * G.bar) + 1e-6) continue;
      const tgt = out.filter(e => e[0] >= (b === 0 ? 0 : T) - 1e-6).sort((x, y) => x[0] - y[0])[0];
      if (!tgt) continue;
      // clear the pickup window
      for (let i = out.length - 1; i >= 0; i--) {
        const e = out[i];
        if (e[0] >= T - L - 1e-6 && e[0] < T - 1e-6) out.splice(i, 1);
        else if (e[0] < T - L && e[0] + e[1] > T - L) e[1] = Math.max(0.06, T - L - e[0] - 0.01);
      }
      const before = out.filter(e => e[0] < T - L).sort((x, y) => y[0] - x[0])[0];
      const si = slotAt(Math.min(total - 1e-6, T - stepLen)), cand = avail[si];
      const ix = cand.reduce((bi, p, i) => Math.abs(p - tgt[2]) < Math.abs(cand[bi] - tgt[2]) ? i : bi, 0);
      const dir = before && before[2] > tgt[2] ? 1 : -1;   // come from the side the line was on
      for (let k = 0; k < n; k++) {
        const j = Math.max(0, Math.min(cand.length - 1, ix + dir * (n - k)));
        let p = cand[j];
        if (p === tgt[2]) p = cand[Math.max(0, Math.min(cand.length - 1, ix + dir))];
        const tk = T - L + k * stepLen, blue = blueAt(si, G.W(Math.round((tk - Math.floor(tk / G.bar + 1e-9) * G.bar) / G.step) % N), k < n - 1 ? stepLen : tgt[0] + (b === 0 ? total : 0) - tk);
        if (blue && blue(p)) { const d = x => Math.abs(x - p) + (x === tgt[2] ? 99 : 0), l = cand.filter(x => !blue(x)); if (l.length) p = l.reduce((a, x) => d(x) < d(a) ? x : a); }   // no blue note on a strong beat of the run
        out.push([tk, stepLen * 0.9, p, Math.max(1, Math.min(127, (m.vel || 96) - 10 + k * 4))]);
      }
    }
  }
}
/* ---- melody styles that are a kind of music (m.style is one of these ids): a tune made of phrases, not note by note.
   Rhythm: strings like the piano's, one character per 16th (x X a note, - held, . rest), few notes first: Density chooses among them.
   m[meter] = {o: bars inside a phrase, e: its last bar}; 12/8 is two bars of 6/8; p2 / p3: pieces of a quarter / a dotted quarter for the odd meters.
   form: one letter per phrase, the same letter is the same tune again. inner: how often the bars inside a phrase repeat its first bar.
   copy: 'same' the notes stay (moved only where the chord wants it), 'seq' the shape moves with the chord. */
const MEL_KINDS = [
  {id: 'hook', name: 'Vocal hook', hint: 'Short and singable: a small phrase that comes back with little changes', form: 'AABA', inner: 0.5, copy: 'same', width: 0.6, leap: -0.1, again: 1.6, pent: 1.5,
    m: {'4/4': {o: ['x-----x-x-------', 'x---x-x-----x-..', 'x-x-x---x-x-....', '..x-x-x-x---x-..', 'x-xx--x-x-x---..', 'x-x-xxx-x-xx--..'], e: ['x-----x-----....', 'x---x-------....', 'x-x-x-------....', '..x-x-x-----....', 'x-x-xxx-----....']},
      '3/4': {o: ['x-------x---', 'x---x---x-..', 'x-x-x---x-..', 'x-x-x-x-x-..'], e: ['x-------....', 'x---x---....', 'x-x-x---....']},
      '6/8': {o: ['x-----x-----', 'x---x-x---..', 'x-x-x-x---..', 'x-x-x-x-x-..'], e: ['x-------....', 'x---x-----..', 'x-x-x-----..']}},
    p2: ['x---', 'x-x-'], p3: ['x-----', 'x---x-', 'x-x-x-']},
  {id: 'call', name: 'Call and answer', hint: 'One phrase asks and stays open, the next one replies and comes home', form: 'AB', inner: 0.25, copy: 'same', answer: true, width: 0.8, leap: 0, pent: 0.6,
    m: {'4/4': {o: ['x-----x-x-------', 'x---x-x-x-----..', '..x-x-x-x-x---..', 'x-x-x-x-x---x-..', 'x-xxx-x-x-x---..'], e: ['x---x---........', 'x-x-x-----......', '..x-x-x---......', 'x-xxx---........']},
      '3/4': {o: ['x---x---x---', 'x-x-x---x---', 'x-x-x-x-x---'], e: ['x-----......', 'x---x---....', 'x-x-x---....']},
      '6/8': {o: ['x-----x-x---', 'x---x-x---x-', 'x-x-x-x---x-'], e: ['x-----......', 'x---x---....', 'x-x-x---....']}},
    p2: ['x---', 'x-x-'], p3: ['x---x-', 'x-x-x-']},
  {id: 'soul', name: 'Soul / R&B', hint: 'Five-note runs, off the beat and a little late', form: 'ABAC', inner: 0.35, copy: 'same', late: 0.045, width: 0.9, leap: 0.05, pent: 3, run: true,
    m: {'4/4': {o: ['..x-----x-......', 'x--x----..x-x---', '..x--xx-x-----..', 'x--x--x-..x-xx--', '..xxx-x---xx--..', 'x-xx--xxx--x-x..'], e: ['x--x--x---......', '..xxx-x-----....', 'x--xxxxx----....', '..x-xxxxx---....']},
      '3/4': {o: ['..x-----x-..', 'x--x--x---..', 'x--x--xxx-..', '..xxx-x-xx..'], e: ['x--x----....', '..xxx---....', 'xxxxx---....']},
      '6/8': {o: ['..x---x-----', 'x--xx-x---..', 'x-xxx-x-xx..'], e: ['x--xx---....', 'x-xxxxx-....']}},
    p2: ['..x-', 'x--x', 'xxx-'], p3: ['x--xx-', '..xxx-']},
  {id: 'theme', name: 'Film / gothic theme', hint: 'Long notes, wide leaps that turn back, and a strong pull home', form: 'AABC', inner: 0.4, copy: 'seq', width: 1, leap: 0.35, jump: 2.2, swell: 12, pull: true,
    m: {'4/4': {o: ['x---------------', 'x-----------x---', 'x-------x-------', 'x-------x---x---', 'x-----x-x---x---'], e: ['x---------------', 'x---x-----------', 'x---x---x-------']},
      '3/4': {o: ['x-----------', 'x-------x---', 'x---x---x---', 'x-----x-x---'], e: ['x-----------', 'x---x-------']},
      '6/8': {o: ['x-----------', 'x-----x-----', 'x---x-x-----', 'x---x-x---x-'], e: ['x-----------', 'x---x-------']}},
    p2: ['----', 'x---'], p3: ['x-----', 'x---x-']},
  {id: 'synth', name: 'Synth lead', hint: 'A driving figure that repeats and moves with the chords', form: 'A', inner: 1, copy: 'figure', gate: 0.62, width: 0.7, leap: 0,
    m: {'4/4': {o: ['x..x..x.x..x..x.', 'x.x.x.x.x.x.x.x.', 'x.xx.xx.x.xx.xx.', 'x.xxx.xxx.xxx.xx', 'xxxxxxxxxxxxxxxx']},
      '3/4': {o: ['x..x..x..x..', 'x.x.x.x.x.x.', 'x.xxx.xxx.xx', 'xxxxxxxxxxxx']},
      '6/8': {o: ['x..x..x..x..', 'x.x.x.x.x.x.', 'x.xxx.x.xxx.', 'xxxxxxxxxxxx']}},
    p2: ['x..x', 'x.x.', 'x.xx', 'xxxx'], p3: ['x..x..', 'x.x.x.', 'x.xxx.', 'xxxxxx']},
  {id: 'folk', name: 'Folk tune', hint: 'Small steps and clear phrases, easy to remember', form: 'AABA', inner: 0.25, copy: 'same', width: 0.85, leap: -0.25, step: 1, pull: true,
    m: {'4/4': {o: ['x-------x---x---', 'x---x---x---x---', 'x---x-x-x---x---', 'x-x-x---x-x-x---', 'x-x-x-x-x-x-x---'], e: ['x-------x-------', 'x---x---x-------', 'x---x-x-x-------', 'x-x-x-x-x-------']},
      '3/4': {o: ['x-------x---', 'x---x---x---', 'x---x-x-x---', 'x-x-x-x-x---'], e: ['x-----------', 'x---x-------', 'x-x-x-------']},
      '6/8': {o: ['x---x-x---x-', 'x-x-x-x---x-', 'x-x-x-x-x-x-'], e: ['x---x-x-----', 'x-x-x-x-----']}},
    p2: ['x---', 'x-x-'], p3: ['x---x-', 'x-x-x-']},
  {id: 'jazz', name: 'Jazz line', hint: 'Running eighths that aim for the next chord. Best with Swing', form: 'ABAC', less: 0.5, inner: 0, copy: 'seq', width: 1.1, leap: 0, line: true,
    m: {'4/4': {o: ['....x-x-x-x-x-x-', '..x-x-x-x-x-x-x-', 'x---x-x-x-x-x-x-', 'x-x-x-x-x-x-x-x-', 'x-x-xxx-x-x-x-x-'], e: ['x-x-x-x---......', 'x-x-x-x-x---....', 'x-x-x-x-x-x---..']},
      '3/4': {o: ['..x-x-x-x-x-', 'x-x-x-x-x-x-', 'x-xxx-x-x-x-'], e: ['x-x-x---....', 'x-x-x-x---..']},
      '6/8': {o: ['..x-x-x-x-x-', 'x-x-x-x-x-x-', 'x-xxx-x-x-x-'], e: ['x-x-x---....', 'x-x-x-x---..']}},
    p2: ['x-x-'], p3: ['x-x-x-']},
];
/* ---- lead guitar: tunes a guitarist would play. Written like the styles above; which finger, string, bend and vibrato is worked out from the finished tune (rhythm.js, leadPlay).
   set: what choosing one sets in the melody's settings */
const LEAD_KINDS = [
  {id: 'lg:twin', name: 'Twin lead', hint: 'A singing metal melody that comes back and moves with the chords. Long notes get vibrato', form: 'AABA', inner: 0.35, copy: 'seq', width: 0.85, leap: -0.2, step: 1, pull: true, set: {low: 59, high: 76, phrase: 2, scale: '', density: 0.5},
    m: {'4/4': {o: ['x-------x---x---', 'x-----x-x---x---', 'x---x-x-x---x---', 'x---x-x-x-x-x---', 'x-x-x-x-x---x-x-', 'x-xxx-x-x-x-x-x-'], e: ['x---x-------....', 'x-----x-----....', 'x-x-x-------....', 'x---x-x-x-----..', 'x-x-x-x-x-----..']},
      '3/4': {o: ['x-------x---', 'x---x---x---', 'x---x-x-x---', 'x-x-x-x-x-x-'], e: ['x---------..', 'x---x-----..', 'x-x-x-----..']},
      '6/8': {o: ['x-----x-----', 'x---x-x-----', 'x---x-x---x-', 'x-x-x-x---x-', 'x-x-x-x-x-x-'], e: ['x-----x---..', 'x---x-----..', 'x-x-x-----..']}},
    p2: ['x---', 'x---', 'x-x-'], p3: ['x-----', 'x---x-', 'x-x-x-']},
  {id: 'lg:blues', name: 'Blues rock', hint: 'Short phrases that answer each other, with bends and room between them. Good with triplets or Swing', form: 'ABAC', inner: 0, less: 0.75, vary: 3.4, copy: 'same', answer: true, width: 0.95, leap: -0.3, step: 1, pent: 0, set: {low: 57, high: 77, phrase: 2, scale: 'blues', density: 0.5},
    m: {'4/4': {o: ['....x---x-------', '..x-x-------x---', 'x---------x-x-..', '..x-x-x-----x-x-', 'x-x-x-------..x-', '..x-x-x-x-x-----', '..xxx-x-----x-x-', 'x-x-xxx-x-------', '..x-xxx-x-x-x---'], e: ['x-------........', 'x-x-------......', '..x-x-------....', 'x-x-x-------....', '..x-x-x-----....', 'x-x-x-x-----....', 'x-xxx-x-----....']},
      '3/4': {o: ['....x---x---', '..x-x-----x-', '..x-x-x---x-', '..xxx-x---x-'], e: ['x-----......', 'x-x-----....', '..x-x-----..']},
      '6/8': {o: ['....x-x-----', '..x-x-x---x-', '..x-x-x-x-x-', 'x-xxx-x---x-'], e: ['x-----......', '..x-x-----..', 'x-x-x-----..']}},
    p2: ['x---', 'x-x-'], p3: ['x-----', '..x-x-', 'x-x-x-']},
];
// solos (solo: how much of it runs, and how fast it grows). Their slow bars are written like the tunes above, their fast ones by soloEvents. arc: how far the whole line climbs to its peak
LEAD_KINDS.push(
  {id: 'lg:shred', name: 'Metal solo', hint: 'Starts with a tune, grows into fast runs and patterns, and lands on a high bent note. Busy: more of it is fast. Triplets: runs in threes', form: 'ABAC', inner: 0.2, copy: 'seq', width: 0.5, leap: -0.2, step: 1, pull: true, arc: 0.6, again: -1.6, solo: {from: 0.3, gain: 0.8, fast: true}, set: {low: 60, high: 83, phrase: 2, scale: '', density: 0.6},
    m: LEAD_KINDS[0].m, p2: LEAD_KINDS[0].p2, p3: LEAD_KINDS[0].p3},
  {id: 'lg:ballad', name: 'Slow solo', hint: 'Long singing notes with slow bends, a few short runs, and one high point near the end. Good in slow songs', form: 'ABAC', inner: 0, copy: 'seq', width: 0.55, leap: -0.1, step: 1, pull: true, arc: 0.75, again: -1.6, solo: {from: 0.12, gain: 0.62, fast: false}, set: {low: 59, high: 81, phrase: 2, scale: '', density: 0.45},
    m: {'4/4': {o: ['x-----------x---', 'x-------x-------', '..x-----x---x---', 'x-----x-x-------', 'x-----x-x---x-x-', 'x---x-x-x-----x-'], e: ['x-----------....', 'x-------x---....', 'x---x-------....', 'x-x-x-------....']},
      '3/4': {o: ['x-------x---', 'x-----x-x---', 'x---x---x-x-'], e: ['x-------....', 'x---x---....', 'x-x-x---....']},
      '6/8': {o: ['x-----x-----', 'x---x-x-----', 'x-----x-x-x-'], e: ['x-------....', 'x---x---....', 'x-x-x---....']}},
    p2: ['x---', 'x---', 'x-x-'], p3: ['x-----', 'x---x-']});
/* plain: no bends, vibrato, slides or hammer-ons. ring: its notes sound on into each other. trem: long notes are tremolo-picked. straight: no triplets. solo.cell: its fast bars repeat three notes across the beat */
LEAD_KINDS.push(
  {id: 'lg:rock', name: 'Classic rock', hint: 'A solo on the five-note scale: tunes with bends, and small figures that repeat across the beat', form: 'ABAC', inner: 0.15, copy: 'same', width: 0.5, leap: -0.2, step: 1, arc: 0.6, again: -3, vary: 3, lifts: [0, 0.14, 0.28], solo: {from: 0.28, gain: 0.8, fast: true, cell: true}, set: {low: 59, high: 82, phrase: 2, scale: 'pent', density: 0.5},
    m: LEAD_KINDS[1].m, p2: LEAD_KINDS[1].p2, p3: LEAD_KINDS[1].p3},
  {id: 'lg:pop', name: 'Pop hook', hint: 'A short figure, easy to remember, that keeps coming back', form: 'AABA', inner: 0.75, copy: 'same', width: 0.5, leap: -0.1, step: 1, again: -0.4, pent: 1.4, set: {low: 62, high: 79, phrase: 2, scale: '', density: 0.5, repeat: 0.75},
    m: {'4/4': {o: ['x-----x-x-------', 'x--x--x-----x---', 'x-x-x---x--x----', 'x--x--x-x-x-----', 'x-x-x-x---x-x---', 'x-xxx-x-x-x-x---'], e: ['x-------........', 'x--x--------....', 'x-x-x-------....', 'x--x--x-x---....', 'x-x-x-x-x---....']},
      '3/4': {o: ['x---x-x-----', 'x-x-x---x---', 'x-x-x-x-x---'], e: ['x-------....', 'x-x-----....', 'x-x-x---....']},
      '6/8': {o: ['x---x-x-----', 'x-x-x-x-----', 'x-x-x-x---x-'], e: ['x-----......', 'x---x---....', 'x-x-x---....']}},
    p2: ['x---', 'x-x-', 'x-x-'], p3: ['x-----', 'x---x-', 'x-x-x-']},
  {id: 'lg:clean', name: 'Clean line', hint: 'A few notes that ring into each other, with room around them. For a clean sound with reverb', form: 'AABC', inner: 0.3, copy: 'same', width: 0.9, leap: 0.25, jump: 1.4, again: -4, move: true, vary: 2.8, plain: true, ring: true, set: {low: 64, high: 83, phrase: 2, scale: '', density: 0.4, chordTone: 0.85},
    m: {'4/4': {o: ['x-------x-------', 'x-----x-----x---', 'x---x-----x-----', 'x-x---x-----x---', 'x-x-x---x---x---', 'x-x-x-x---x-x---'], e: ['x---------------', 'x-------x-------', 'x-----x---------', 'x---x---x-------', 'x-x-x---x-------']},
      '3/4': {o: ['x-----x-----', 'x---x---x---', 'x-x---x---x-', 'x-x-x---x-x-'], e: ['x-----------', 'x---x-------', 'x-x-x-------']},
      '6/8': {o: ['x-----x-----', 'x---x-x-----', 'x-x-x-x-----', 'x-x-x-x-x---'], e: ['x-----------', 'x---x-------', 'x-x-x-------']}},
    p2: ['x---', 'x---', 'x-x-'], p3: ['x-----', 'x---x-', 'x-x-x-']},
  {id: 'lg:delay', name: 'Dotted line', hint: 'One figure on every chord, a note every dotted eighth. For electronic and pop; made for a delay', form: 'A', inner: 1, copy: 'figure', gate: 0.85, width: 0.7, leap: 0, plain: true, straight: true, figs: [[0, 2, 1, 2, 3, 2], [0, 3, 2, 1, 2, 1], [0, 1, 2, 3, 2, 1], [2, 1, 0, 1, 2, 3], [0, 2, 3, 2, 1, 2], [3, 2, 0, 2, 1, 2], [0, 3, 1, 3, 2, 3], [1, 3, 2, 0, 1, 2]], set: {low: 62, high: 81, phrase: 1, scale: '', density: 0.7},
    m: {'4/4': {o: ['x-----x-----x---', 'x--x--x-----x---', 'x--x--x--x--x---', 'x--x--x--x--x-x-']}, '3/4': {o: ['x-----x-----', 'x--x--x-----', 'x--x--x--x--']}, '6/8': {o: ['x-----x-----', 'x--x--x-----', 'x--x--x--x--']}},
    p2: ['x---', 'x---', 'x--x'], p3: ['x-----', 'x--x--', 'x--x--']},
  {id: 'lg:trem', name: 'Tremolo melody', hint: 'A slow tune with every long note picked as fast as it goes. For black metal, death metal and post-rock', form: 'AABA', inner: 0.2, copy: 'seq', width: 0.8, leap: -0.2, step: 1, pull: true, again: -5, move: true, plain: true, trem: true, set: {low: 63, high: 82, phrase: 2, scale: '', density: 0.45, chordTone: 0.35},
    m: {'4/4': {o: ['x---------------', 'x-------x-------', 'x-------x---x---', 'x---x---x-------', 'x---x---x---x---'], e: ['x---------------', 'x---------------', 'x-------x-------', 'x---x---x-------']},
      '3/4': {o: ['x-----------', 'x-------x---', 'x---x---x---'], e: ['x-----------', 'x---x-------']},
      '6/8': {o: ['x-----------', 'x-----x-----', 'x-----x---x-'], e: ['x-----------', 'x-----x-----']}},
    p2: ['x---'], p3: ['x-----']});
/* duo: notes held a while get a second one below, so many half tones away (the first that is in the chord). mute: short notes are palm-muted, long ones open. still: no vibrato. bends: like blues.
   twang: the major third of a chord is now and then hammered on from the minor one */
LEAD_KINDS.push(
  {id: 'lg:soul', name: 'Soul / R&B', hint: 'Short five-note phrases a little behind the beat, with double stops and hammer-ons. Good over sevenths and ninths', form: 'ABAC', inner: 0.35, copy: 'same', late: 0.045, width: 0.8, leap: 0, step: 1, again: -2, pent: 3, run: true, duo: [5, 8, 9, 4, 3], set: {low: 60, high: 79, phrase: 2, scale: 'pent', density: 0.45},
    m: {'4/4': {o: ['..x-----x-......', 'x-----x---......', 'x--x----..x-x---', '......x-x--x----', '..x--xx-x-----..', 'x-----..x-xx----', 'x-x-x-----x---..', '..xxx-x---x---..', 'x-xx--x---x--x..', '..x-x---..xxx---'], e: ['x-------........', 'x--x----........', '..xxx-----......', 'x--xx-x-----....', '..x-x-------....']},
      '3/4': {o: ['..x-----x-..', 'x--x----x-..', 'x---..xxx---', '..xxx-x---..'], e: ['x-----......', '..xxx---....', 'x--xx---....']},
      '6/8': {o: ['..x---x-----', 'x--xx-x---..', 'x---..x-xx..'], e: ['x-----......', 'x--xx---....']}},
    p2: ['..x-', 'x--x', 'x---'], p3: ['x--xx-', '..x---']},
  {id: 'lg:funk', name: 'Funk line', hint: 'A muted single-note figure in 16ths that hardly changes, with a few open notes. For funk, disco and house', form: 'AAAB', inner: 0.9, copy: 'same', gate: 0.92, vary: 4, width: 0.45, leap: -0.1, step: 1, again: 0, pent: 2, plain: true, mute: true, set: {low: 52, high: 69, phrase: 2, scale: 'pent', density: 0.5, repeat: 0.85},
    m: {'4/4': {o: ['x.....x.x--...x.', 'x..x..x.....x--.', 'x.x...xx..x--.x.', '..xx..x.x..x..x.', 'x..xx.x...xx.x--', 'x.xx..x--.x.x.x.', 'x.xx..x.xx.x..x.', 'x..x.xx..x.xx.x.', 'x.xx.xx.x.xx.xx.'], e: ['x..x..x--...x.x.', 'x.....x.x.x--...', 'x.xx..x--.xx....', 'x..x.xx.x--..xx.', 'x.xx.xx.x---..xx']},
      '3/4': {o: ['x.....x.x--.', 'x..x..x.x--.', 'x.xx..xx.x..'], e: ['x..x--......', 'x.xx..x--...']},
      '6/8': {o: ['x..x..x--...', 'x.xx..x.xx..', 'x.xxx.x.xxx.'], e: ['x..x--......', 'x.xx..x--...']}},
    p2: ['x...', 'x..x', 'x.xx'], p3: ['x..x..', 'x.xx..', 'x.xxx.']},
  {id: 'lg:jazz', name: 'Jazz line', hint: 'Running eighths that aim for the third or seventh of the next chord. Best with Swing and seventh chords', form: 'ABAC', less: 0.5, inner: 0, copy: 'seq', width: 0.95, leap: 0, line: true, chrom: true, still: true, again: -2, set: {low: 57, high: 77, phrase: 2, scale: '', density: 0.55},
    m: MEL_KINDS.find(k => k.id === 'jazz').m, p2: ['x-x-'], p3: ['x-x-x-']},
  {id: 'lg:country', name: 'Country', hint: 'Bright five-note licks with sixths, and thirds hammered on from below. Best in major keys', form: 'ABAC', inner: 0.2, copy: 'same', answer: true, width: 0.85, leap: 0, step: 1, again: -3, pent: 2, bends: true, twang: true, duo: [9, 8, 4, 3], set: {low: 61, high: 80, phrase: 2, scale: 'pent', density: 0.5},
    m: {'4/4': {o: ['x---x---x-------', 'x-x-x---x-----x-', 'x-x-x-x-x---x---', 'x-xxx-x-x---x-x-', '..x-x-x-x-x-x---', 'x-x-xxx-x-x-x-x-'], e: ['x-------........', 'x-x-x-------....', 'x-xxx-x-----....', 'x-x-x-x-x---....']},
      '3/4': {o: ['x---x---x---', 'x-x-x---x-x-', 'x-xxx-x-x---', 'x-x-x-x-x-x-'], e: ['x-------....', 'x-x-x---....', 'x-xxx---....']},
      '6/8': {o: ['x---x-x-----', 'x-x-x-x---x-', 'x-xxx-x-x-x-'], e: ['x-----......', 'x-x-x---....']}},
    p2: ['x---', 'x-x-', 'xxx-'], p3: ['x---x-', 'x-x-x-']});
// tap: its fast notes are three notes of the chord on one string. sweep: arpeggios across the strings. harm: in a minor key the raised seventh, where the chord allows it (leadHarm)
LEAD_KINDS.push(
  {id: 'lg:neo', name: 'Neoclassical', hint: 'Fast scale runs, patterns and sweeps over each chord, with the raised seventh of the minor key. Good over chords that change every bar', form: 'ABAC', inner: 0.2, copy: 'seq', width: 0.5, leap: -0.2, step: 1, pull: true, arc: 0.6, again: -1.6, harm: true, solo: {from: 0.46, gain: 0.8, fast: true, figs: ['sweep', 'sweep', 'seq', 'run', 'pedal']}, set: {low: 59, high: 84, phrase: 2, scale: '', density: 0.6},
    m: LEAD_KINDS[0].m, p2: LEAD_KINDS[0].p2, p3: LEAD_KINDS[0].p3},
  {id: 'lg:tap', name: 'Tapping', hint: 'Three notes of the chord on one string, tapped, pulled off and hammered on, between held notes. The speed follows the tempo and the guitar sound', form: 'ABAC', inner: 0.2, copy: 'seq', width: 0.5, leap: -0.2, step: 1, pull: true, arc: 0.6, again: -1.6, tap: true, solo: {from: 0.52, gain: 0.8, fast: true, figs: ['tap']}, set: {low: 62, high: 84, phrase: 2, scale: '', density: 0.55},
    m: LEAD_KINDS[0].m, p2: LEAD_KINDS[0].p2, p3: LEAD_KINDS[0].p3});
const leadKind = id => LEAD_KINDS.find(k => k.id === id) || null;
const melKind = id => MEL_KINDS.find(k => k.id === id) || leadKind(id);
// one bar's rhythm of a style: [[step, length]]; end: the last bar of a phrase
function melKindBar(K, m, G, meter, end, r) {
  const mt = _E.meterOf(meter), at = l => l[Math.max(0, Math.min(l.length - 1, Math.round((m.density == null ? 0.55 : m.density) * (l.length - 1) + (r() - 0.5) * (K.vary || 1.8))))], tab = K.m[meter === '12/8' ? '6/8' : meter];
  let s;
  if (K.straight && (mt.odd || !tab)) { const n = (m.density == null ? 0.55 : m.density) < 0.3 ? 6 : 3; s = Array.from({length: G.N}, (_, i) => i % n || G.N - i < 2 ? '-' : 'x').join(''); }   // (dotted 8ths from the start of the bar)
  else if (mt.odd || !tab) {
    const bits = []; (mt.odd ? mt.groups : [4, 4]).forEach(g => { let n = g; while (n > 0) { const k = n === 3 || n > 4 && n % 2 ? 3 : 2; bits.push(k); n -= k; } });
    s = bits.map(k => at(k === 3 ? K.p3 : K.p2)); if (!/x/i.test(s[0]) || !/^x/i.test(s[0]) && r() < 0.5) s[0] = 'x' + s[0].slice(1);
    if (end && tab0(K).e) { const q = Math.max(1, Math.ceil(bits.length / 2)); s = s.slice(0, q).concat(bits.slice(q).map((k, i) => (i ? '-' : 'x') + '-'.repeat(k * 2 - 1))); if (bits.length > 2 && !K.pull) s[s.length - 1] = '.'.repeat(bits[bits.length - 1] * 2); }
    s = s.join('');
  } else if (meter === '12/8') s = at(tab.o) + at(end && tab.e || tab.o);
  else s = at(end && tab.e || tab.o);
  let out = []; for (let i = 0; i < s.length; i++) if (/x/i.test(s[i])) { let k = i + 1; while (s[k] === '-') k++; out.push([i, k - i]); }
  if (G.N === 12 && G.bar === 4) {   // triplets: the off-beat goes to the last third of the beat
    const to = i => Math.floor(i / 4) * 3 + [0, 1, 2, 3][Math.min(3, Math.ceil(i % 4))] - (i % 4 === 3 ? 1 : 0), seen = new Set();
    out = out.map(([a, n]) => { const x = to(a), e = (a + n) % 4 ? to(a + n) : (a + n) / 4 * 3; return [x, Math.max(1, e - x)]; }).filter(c => !seen.has(c[0]) && seen.add(c[0]));
    out.forEach((c, i) => { if (out[i + 1]) c[1] = Math.min(c[1], out[i + 1][0] - c[0]); });
  }
  const rests = m.rests || 0;
  if (!K.gate) out = out.filter((c, i) => !i || i === out.length - 1 || G.W(c[0]) >= 0.6 || r() > rests * 0.4);   // Rests: weak notes go
  if (K.swell) out.forEach(c => { if (c[1] * G.step >= 1.5 && r() < rests) c[1] -= Math.max(1, Math.round(c[1] * 0.3)); });   // long notes: a breath after them
  if (rests < 0.05 && !K.gate) out.forEach((c, i) => { c[1] = (out[i + 1] ? out[i + 1][0] : G.N) - c[0]; });   // none at all: the notes join up
  return out;
}
const tab0 = K => K.m['4/4'];
function melodyKindEvents(slots, voicings, key, m, seed, keys, meter) {
  const K = melKind(m.style), G = melGrid(meter, m.feel), N = G.N; if (!slots.length) return [];
  const r = mrng(seed * 104729 + 7); r(); r();
  const S = melSetup(slots, key, m, keys), {starts, total, keyOf, lo, hi, slotAt, chordSets, avail, blueAt} = S;
  const bars = Math.ceil(total / G.bar - 1e-9), PH = Math.max(1, m.phrase || 2), rep = m.repeat == null ? 0.5 : +m.repeat, cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const M = Object.assign({}, m, {leap: cl((+m.leap || 0) + K.leap, 0, 1), chordTone: +m.chordTone || 0}), phrases = Math.ceil(bars / PH), again = cl(rep * 1.7, 0, 1);
  // the plan: which bar each bar repeats (-1: a new one), and how each phrase ends
  const plan = [], rh = [], figure = Array.from({length: 16}, (_, i) => i ? Math.floor(r() * 4) : 0), figs = K.figs && K.figs[Math.floor(r() * K.figs.length)]; if (figs) figure.forEach((_, i) => { figure[i] = figs[i % figs.length]; });
  for (let b = 0; b < bars; b++) {
    const ph = Math.floor(b / PH), pos = b - ph * PH, end = pos === PH - 1 && PH > 1 || b === bars - 1 || PH === 1 && b % 2 === 1, letter = K.form[ph % K.form.length];
    if (K.copy === 'figure' && b) { plan.push({src: 0, end, pos, ph}); rh.push(rh[0]); continue; }   // one figure all the way: Phrase has no say in it
    if (!pos) { let from = -1; for (let q = 0; q < ph && from < 0; q++) if (K.form[q % K.form.length] === letter) from = q; plan.copy = from >= 0 && r() < again * (K.less || 1) ? from : -1; }
    // the last phrase, every second one and every answer come home; the others stay open
    const home = ph === phrases - 1 || ph % 2 === 1;
    let src = plan.copy >= 0 && plan.copy * PH + pos < b ? plan.copy * PH + pos : pos > 0 && !end && r() < K.inner * (0.4 + again * 0.6) ? ph * PH : K.answer && ph % 2 && !pos && r() < again ? (ph - 1) * PH : -1;
    if (src >= 0 && plan[src].end !== end) src = -1;
    plan.push({src, end, home, pos, ph}); rh.push(src >= 0 ? rh[src] : melKindBar(K, m, G, meter, end, r));
  }
  const pentOf = si => { const k = keyOf(si), ms = K.pent && !m.scale ? melScale(k, {scale: 'pent'}) : null; return ms ? ms.pcs : null; };
  const pents = slots.map((_, i) => pentOf(i)), minor = i => _E.scalePcs(keyOf(i)).includes(_E.mod12(keyOf(i).root + 3));
  const mid = (lo + hi) / 2, out = [], picked = [], cstate = {}, tonic = keyOf(slots.length - 1).root;
  let prev = null, lastInt = 0, dir = 1, due = null, wasShort = false, same = 0, going = 0;
  for (let b = 0; b < bars; b++) {
    const P = plan[b], notes = picked[b] = [], cells = rh[b].filter(c => b * G.bar + c[0] * G.step < total - 1e-9), ref = P.src >= 0 ? picked[P.src] : null;
    for (let ci = 0; ci < cells.length; ci++) {
      const [s, len] = cells[ci], t = b * G.bar + s * G.step; if (t >= total - 1e-9) break;
      const dur = Math.min(len * G.step, total - t), si = slotAt(t), cs = chordSets[si], cand = avail[si], strength = G.W(s) * (Math.abs(t - starts[si]) < 1e-9 ? 1.2 : 1);
      const nc = cells[ci + 1], nt = nc ? b * G.bar + nc[0] * G.step : b + 1 < bars ? (b + 1) * G.bar + rh[b + 1][0][0] * G.step : total + rh[0][0][0] * G.step, blue = blueAt(si, strength, Math.max(dur, nt - t));
      const last = ci === cells.length - 1, lastOfPhrase = P.end && last, lastOfAll = lastOfPhrase && b === bars - 1, rootPc = _E.mod12(slots[si].ch.root), ct = p => cs.has(p % 12), ok = p => !blue || !blue(p);
      const near = (l, x) => l.length ? l.reduce((a, p) => Math.abs(p - x) < Math.abs(a - x) ? p : a) : null, tones = cand.filter(ct);
      const x = (P.pos * N + s) / (PH * N), w = (hi - lo) * Math.min(1, K.width), target = K.copy === 'figure' ? mid : cl(mid + (contourAt(m.contour, x, r, cstate) - 0.5) * w - (K.answer && P.ph % 2 ? (hi - lo) * 0.12 : 0) + (K.arc ? (soloArc(b, bars, seed).e - 0.6) * (hi - lo) * K.arc : 0), lo, hi);
      let pick = null;
      if (K.copy === 'figure') {   // the same figure on every chord, on its notes nearest to one place
        const l = tones.length ? tones : cand, base = l.indexOf(near(l, mid - (hi - lo) * 0.2)), turn = b % 4 === 3 && t >= (b + 0.5) * G.bar && r() < 0.5 ? 1 : 0; pick = l[cl(base + figure[ci % 16] + turn, 0, l.length - 1)]; if (figs && pick === prev) pick = l[cl(base + figure[ci % 16], 0, l.length - 1)];
      } else if (due != null && cand.includes(due) && ok(due)) { pick = due; due = null; }
      else if (K.arc && !ci) { const l = (tones.length ? tones : cand).filter(p => prev == null || p !== prev && Math.abs(p - prev) <= 9); if (l.length) pick = near(l, lo + (hi - lo) * (0.12 + (K.lifts ? K.lifts[seed % 3] * (1 - b / bars) : 0) + 0.8 * soloArc(b, bars, seed).e) + (r() - 0.5) * 8); }   // a solo climbs: every bar begins where its arc is by now
      else if (ref && ref[ci] != null && !(P.end && (last || cells.length > 3 && ci === cells.length - 2) && P.home !== plan[P.src].home) && !lastOfAll) {   // the tune comes back
        if (K.copy === 'same' || !ci || prev == null) { const to = ref[ci] + (K.arc && ci && ref[0] != null && notes[0] != null ? Math.round((notes[0] - ref[0]) / 12) * 12 : 0); pick = near(strength >= 0.6 && tones.length ? tones : cand, to); if (K.copy === 'seq' && !ci) pick = null; else if (Math.abs(pick - to) > 4) pick = null; }   // (a tune that comes back in a solo comes back where the arc is by then)
        else if (ref[ci - 1] != null) { const l = cand, i = l.indexOf(near(l, prev)), up = ref[ci] - ref[ci - 1], j = l.indexOf(near(l, prev + up)); pick = l[up && j === i ? cl(i + Math.sign(up), 0, l.length - 1) : j]; if (strength >= 0.8 && !ct(pick) && tones.length) pick = near(tones, pick); }
        if (pick != null && (!ok(pick) || lastOfPhrase && !ct(pick) || pick === prev && (same > 1 || ci && ref[ci - 1] != null && ref[ci] !== ref[ci - 1]))) pick = null;   // (and it does not turn into one note said over and over)
      }
      due = null;
      if (pick == null && K.run && !lastOfPhrase && wasShort && len === 1 && prev != null) {   // a run goes on the way it goes
        const l = cand.filter(p => ok(p) && (!pents[si] || pents[si].has(p % 12)) && (dir > 0 ? p > prev : p < prev)), q = dir > 0 ? l[0] : l[l.length - 1]; if (q != null && Math.abs(q - prev) <= 5) pick = q;
      }
      if (pick == null && K.line && prev != null && !lastOfPhrase) {   // the running line: by step, chord tones on the beat, turning at the edges
        if (r() < 0.16 && Math.abs(going) > 1 || prev >= hi - 2 && dir > 0 || prev <= lo + 2 && dir < 0) dir = prev >= hi - 2 ? -1 : prev <= lo + 2 ? 1 : -dir;
        const nsi = t + dur >= starts[si] + slots[si].beats - 1e-6 ? (si + 1) % slots.length : si, onBeat = nc && G.W(nc[0]) >= 0.62;
        if (nsi !== si && nt - t <= 0.5 + 1e-6 && nt < total - 1e-6) {   // the last note before a new chord: a half step (or a step) from the 3rd or 7th it lands on (with a melody scale of its own: only its notes)
          const iv = _E.chordIv(slots[nsi].ch).map(_E.mod12), aim = avail[nsi].filter(p => [3, 4, 10, 11].filter(i => iv.includes(i)).includes(_E.mod12(p - slots[nsi].ch.root))), to = near(aim, prev + dir);
          if (to != null && Math.abs(to - prev) <= 7) { const c = [to - 1, to + 1, to + 2, to - 2].filter(p => p !== prev && p >= lo && p <= hi && (cand.includes(p) || !m.scale && Math.abs(p - to) === 1)); const q = K.chrom && near(c.filter(p => Math.abs(p - to) === 1), prev) || near(c.filter(p => cand.includes(p)), prev) || near(c, prev); if (q != null) { pick = q; due = to; } }
        }
        if (pick == null) { const l = cand.filter(p => ok(p) && (dir > 0 ? p > prev : p < prev)); if (dir < 0) l.reverse(); const q = strength >= 0.6 ? l.find(p => ct(p) && Math.abs(p - prev) <= 5) : l[r() < 0.2 && l.length > 1 ? 1 : 0]; if (q != null && Math.abs(q - prev) <= 7) pick = q; }
      }
      if (pick == null) {
        const pn = pents[si], bias = p => (p !== prev ? 0 : same > 1 ? -2.5 * (same - 1) : same < 1 && K.again || 0) + (pn && !pn.has(p % 12) && !ct(p) ? -K.pent : 0) + (K.step && prev != null && Math.abs(p - prev) > 4 ? -2 : 0)
          + (K.jump && prev != null && strength >= 0.6 && Math.abs(lastInt) <= 4 && Math.abs(p - prev) >= 3 && Math.abs(p - prev) <= 9 ? K.jump : 0)
          + (lastOfPhrase && !P.home ? (p % 12 === tonic || p % 12 === rootPc ? -4 : 1) : lastOfPhrase && P.home && K.pull && p % 12 === tonic ? 3 : 0);
        const cad = lastOfPhrase && !P.home ? {lastOfPhrase: false, lastOfAll: false, strength: 1.2} : {lastOfPhrase, lastOfAll, strength: K.step && strength < 0.8 ? strength * 0.6 : strength};   // the folk tune steps through the weak beats
        pick = melChoose(cand, cs, Object.assign({m: M, prev, lastInt, target, rootPc, tonic, blue, bias}, cad), r);
      }
      if (K.move && pick === prev) { const l = (strength >= 0.6 && tones.length > 1 ? tones : cand).filter(p => p !== prev && Math.abs(p - prev) <= 5); if (l.length) pick = near(l, target); }   // (a long note is not said twice)
      lastInt = prev == null ? 0 : pick - prev; if (lastInt) { dir = Math.sign(lastInt); going = dir > 0 ? Math.max(going, 0) + 1 : Math.min(going, 0) - 1; }   // going: how many notes it has gone this way (a line does not turn at once again)
      same = prev === pick ? same + 1 : 0; prev = pick; notes[ci] = pick; wasShort = len === 1;
      if (last && !lastOfPhrase && K.copy !== 'figure' && dur > 2) wasShort = false;
      const vel = (m.vel || 96) + Math.round(strength * 14) - 7 + (K.swell ? Math.round((Math.sin(Math.min(1, x * 1.15) * Math.PI) - 0.5) * K.swell) : 0) + Math.round((r() * 2 - 1) * 16 * (m.human || 0));
      out.push([t, Math.max(0.06, dur * (K.gate || 0.95)), pick, Math.max(1, Math.min(127, vel))]);
    }
  }
  melPickups(out, m, G, S, bars, PH, meter);
  melFinish(out, m, G, S, bars, meter);
  return m._raw ? out : melLate(out, m);
}
/* ---- a solo: one shape for the whole of it. Energy and height grow to a peak at about 70 % and come down to a landing; long sections get one such arc for every eight bars or so.
   Each bar is cut into pieces: tune (from melodyKindEvents), hold, run, pattern, pedal, rest. The note each piece begins on is chosen first, a chord note; the fast pieces are then built so that they arrive there by step */
function soloArc(b, bars, seed) {
  const n = Math.max(1, bars > 12 ? Math.round(bars / 8) : 1), len = bars / n, i = Math.min(n - 1, Math.floor(b / len + 1e-9)), a = Math.round(i * len), z = Math.round((i + 1) * len), x = (b - a) / Math.max(1, z - a);
  return {e: x < 0.7 ? 0.25 + 0.75 * Math.pow(x / 0.7, 1.3) : 1 - 0.55 * (x - 0.7) / 0.3, peak: z - a > 2 && b === a + Math.min(z - a - 2, Math.round((z - a) * 0.7)) - (z - a > 6 && (seed + i) % 3 === 0 ? 1 : 0), last: b === z - 1};
}
function soloEvents(slots, voicings, key, m, seed, keys, meter) {
  const K = leadKind(m.style), Q = K.solo, G = melGrid(meter, m.feel); if (!slots.length) return [];
  const S = melSetup(slots, key, m, keys), {starts, total, keyOf, lo, hi, slotAt, chordSets, avail} = S, bars = Math.ceil(total / G.bar - 1e-9), r = mrng(seed * 7919 + 13); r(); r();
  const mt = _E.meterOf(meter), long = u => u * 60000 / (m._bpm || 120) >= 72, even = !mt.odd && mt.beat === 1, U = Math.abs(G.step - 1 / 3) < 1e-6 ? long(1 / 3) ? 1 / 3 : 0.5 : long(0.25 - Math.min(1, m._sw == null ? +m.swing || 0 : m._sw) / 12) ? 0.25 : even && long(1 / 3) ? 1 / 3 : 0.5,   // (a picked note needs 72 ms: too fast for 16ths, it plays triplets, then 8ths)
    pulses = mt.odd ? [].concat(...mt.groups.map(g => g > 3 ? Array(g >> 1).fill(1) : [g / 2])) : Array(Math.round(G.bar / mt.beat)).fill(mt.beat), np = pulses.length, at = [0]; pulses.forEach(p => at.push(at[at.length - 1] + p));
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), near = (l, x) => l.reduce((a, p) => Math.abs(p - x) < Math.abs(a - x) ? p : a), busy = m.density == null ? 0.55 : +m.density;
  const ladder = leadLadder(slots, m, S), narrow = Math.min(...ladder.map(l => l.length)) < 7;
  const base = melodyKindEvents(slots, voicings, key, Object.assign({}, m, {low: lo, high: narrow ? hi : Math.max(lo + 9, hi - 4), locks: null, lockSig: null, swing: 0, pickup: 0, _raw: true}), seed, keys, meter);
  const tones = t => { const i = slotAt(Math.min(t, total - 1e-6)), l = ladder[i].filter(p => chordSets[i].has(p % 12)); return l.length ? l : ladder[i]; };
  const height = e => lo + (hi - lo) * (0.22 + 0.48 * e), plan = [];
  for (let b = 0; b < bars; b++) {
    if (m._own && !m._own(b)) continue;   // (another player's turn)
    const A = soloArc(b, bars, seed); const over = !!m._own && b < bars - 1 && !m._own(b + 1);   // (the last bar of its turn)
    const e = A.e * (Q.from + Q.gain * busy) + (r() - 0.5) * 0.12, end = r() < 0.8 ? b % 2 === 1 : r() < 0.5, pick = l => l[Math.floor(r() * l.length)], fast = () => Q.figs ? pick(Q.figs) : Q.cell ? pick(['seq', 'seq', 'seq', 'run']) : Q.fast ? pick(['seq', 'seq', 'run', 'pedal']) : 'run', half = Math.max(1, np >> 1); let s;
    if (narrow) s = [A.last ? ['hold', np, 'home'] : ['tune', np]];
    else if (bars === 1) s = np > 1 && busy > 0.3 ? [[fast(), half], ['hold', np - half, 'home']] : [['hold', np, 'home']];
    else if (A.last) s = np > 1 && e > (Q.fast ? 0.35 : 0.25) ? pick([[['run', 1], ['hold', np - 1, 'home']], [['run', half], ['hold', np - half, 'home']], np > 2 ? [['hold', 1], ['run', 1], ['hold', np - 2, 'home']] : [['hold', np, 'home']]]) : [['hold', np, 'home']];
    else if (A.peak) s = np > 1 ? [[Q.fast && busy > 0.35 ? pick(['seq', 'run']) : 'run', Q.fast ? half : 1], ['hold', np - (Q.fast ? half : 1), 'peak']] : [['hold', 1, 'peak']];
    else if (!Q.fast && np > 1 && soloArc(b + 1, bars, seed).peak) s = [['tune', np - 1], ['run', 1]];
    else if (e < 0.33 || np < 2) s = [['tune', np]];
    else if (e < 0.55) s = end ? pick([[['hold', np - 1, 'breath'], ['run', 1]], [['tune', np]], [['run', 1], ['hold', np - 1, 'breath']], np > 2 ? [['tune', half], ['hold', np - half, 'breath']] : [['tune', np]]]) : pick([[['tune', np - 1], ['run', 1]], [['tune', half], ['run', np - half]], [['tune', np]]]);
    else if (e < 0.78) s = end ? pick([[[fast(), half], ['hold', np - half, 'breath']], [[fast(), np - 1], ['hold', 1, 'breath']], [['hold', 1], [fast(), np - 1]]]) : pick([[['hold', 1], [fast(), np - 1]], [['tune', half], [fast(), np - half]], [[fast(), half], ['tune', np - half]]]);
    else s = end ? pick([[[fast(), np - 1], ['hold', 1]], [[fast(), half], ['hold', np - half]]]) : pick([[['hold', 1], [fast(), np - 1]], [[fast(), np]], np > 2 ? [['run', half], [fast(), np - half]] : [[fast(), np]]]);
    if (over && np > 1 && !narrow && !A.peak && !A.last) { const go = np > 2 && r() < 0.5 ? np - 1 : half; s = [[e < 0.33 && r() < 0.6 ? 'tune' : fast(), go], ['hold', np - go, 'breath']]; }   // a turn ends on a note that is held, after some movement
    if (Q.figs && !narrow) { const quick = figUnit(m, 'tap', G, even, 1) < 0.5; s.forEach(x => { if (K.tap ? quick && (x[0] === 'run' || x[0] === 'seq') : x[0] === 'run' && r() < 0.5) x[0] = K.tap ? 'tap' : 'sweep'; if (K.tap && !quick && x[0] === 'tap') x[0] = 'run'; }); s = s.reduce((l, x) => { const y = l[l.length - 1]; if (x[0] === 'tap' && y && y[0] === 'tap') y[1] += x[1]; else l.push(x.slice()); return l; }, []); }   // (a tapping player who cannot tap that fast plays runs)
    let q = 0; s.forEach(([type, n, tag]) => { const t = b * G.bar + at[q], z = Math.min(total, b * G.bar + at[q + n]); q += n; if (t < total - 1e-6) plan.push({type, t, z, u: type === 'tap' || type === 'sweep' ? figUnit(m, type, G, even, A.e) : U, tag: tag || '', e: A.e, own: type === 'tune' ? base.filter(x => x[0] >= t - 1e-6 && x[0] < z - 1e-6) : null}); });
  }
  // (a tune of a very fast solo leaves out the 16ths nobody could pick; the note before them lasts longer)
  if (!long(0.25 - Math.min(1, m._sw == null ? +m.swing || 0 : m._sw) / 12)) plan.forEach(g => { if (g.own) g.own = g.own.reduce((l, x) => { const q = l[l.length - 1]; if (q && x[0] - q[0] < 0.26) q[1] = Math.max(q[1], x[0] + x[1] - q[0]); else l.push(x.slice()); return l; }, []); });
  plan.forEach(g => { if (g.own && !g.own.length) { g.type = 'hold'; g.own = null; } });
  // a held note after a run lands with the band: on its accent (m._acc) an 8th before or after, if there is none here
  const acc = m._acc || [], hits = t => acc.some(x => Math.abs(x - t) < 0.06);
  plan.forEach((g, i) => { const q = plan[i - 1]; if (g.type !== 'hold' || !q || q.own || q.type === 'hold' || hits(g.t)) return; const to = [g.t - 0.5, g.t + 0.5].find(t => hits(t) && t - q.t > 0.9 && g.z - t > 0.9 && (w => Math.abs((t - q.t) / w - Math.round((t - q.t) / w)) < 1e-6)(q.type === 'tap' ? q.u * tapSize(q.u, even, 0) : q.u)); if (to != null) q.z = g.t = to; });
  // where each piece begins
  const pk = plan.find(g => g.tag === 'peak'), high = pk ? tones(pk.t).slice(-2) : [hi], top = high.length > 1 && high[1] - high[0] < 4 && r() < 0.4 ? high[0] : high[high.length - 1]; let prev = null;
  plan.forEach((g, gi) => {
    const was = plan[gi - 1], runs = x => x && !x.own && x.type !== 'hold';
    if (g.own && prev != null) { const d = g.own[0][2] - prev, sh = d > 9 ? -12 : d < -9 ? 12 : 0; if (sh && g.own.every(x => x[2] + sh >= lo && x[2] + sh <= hi)) g.own = g.own.map(x => [x[0], x[1], x[2] + sh, x[3]]); }   // (a tune takes over near the note before it)
    if (runs(g) && prev != null && !runs(was)) { g.a = prev; return; }   // (it starts beside the note before: what it reaches is chosen next)
    if (g.own) { g.a = g.own[0][2]; prev = g.own[g.own.length - 1][2]; return; }
    const l = tones(g.t), root = keyOf(slotAt(g.t)).root % 12, reach = runs(was) && (was.z - was.t) / U < 5 ? 7 : 9, home = l.filter(p => p % 12 === root), use = g.tag === 'home' && home.length ? home : l.filter(p => p < top - 2).length && g.tag !== 'peak' ? l.filter(p => p < top - 2) : l, want = g.tag === 'peak' ? (g === pk ? top : near(tones(g.t), top)) : g.tag === 'home' && prev != null ? prev - 1 - r() * 9 : height(g.e) + (r() - 0.5) * 6;
    let a = near(use, g.tag === 'peak' || prev == null ? want : cl(want, prev - reach, prev + reach)); if (!g.tag && r() < 0.45) { const o = use.filter(p => p !== a && Math.abs(p - a) <= 5 && (prev == null || Math.abs(p - prev) <= reach)); if (o.length) a = o[Math.floor(r() * o.length)]; } if (a === prev && !g.tag) { const o = use.filter(p => p !== prev && Math.abs(p - prev) <= 7); if (o.length) a = near(o, want); } g.a = a; prev = a; });
  const out = []; let was = null;
  plan.forEach((g, gi) => {
    const nx = plan[gi + 1], loud = (m.vel || 96) - 4 + Math.round(g.e * 18), put = (t, d, p, v) => { out.push([t, d, p, cl(Math.round(v + (r() * 2 - 1) * 16 * (m.human || 0)), 1, 127)]); was = p; };
    if (g.own) return g.own.forEach(x => { put(x[0], Math.min(x[1], g.z - x[0]), x[2], x[3]); });
    if (g.type === 'hold') { const d = g.z - g.t; return put(g.t, d - (g.tag === 'breath' || g.tag === 'home' ? Math.min(1, d / 3) : 0.05), g.a, loud + (g.tag === 'peak' ? 10 : 4)); }
    if (g.type === 'tap') return tapLine({t: g.t, n: Math.round((g.z - g.t) / g.u), u: g.u, size: tapSize(g.u, even, Math.round((g.z - g.t) / g.u)), tones: x => { const c = tones(x), l = c.filter(p => p < top); return l.length > 3 ? l : c; }, steps: x => ladder[slotAt(x)].filter(p => p < top), want: height(g.e) + 5, was, to: nx ? nx.a : null, r}).forEach(x => put(x[0], g.u, x[1], loud - (at.some(a => Math.abs((x[0] % G.bar) - a) < 1e-6) ? 0 : 8)));
    const U = g.u, sweep = g.type === 'sweep', L = sweep ? tones(g.t) : ladder[slotAt(g.t)], ix = p => L.indexOf(near(L, p)), n = Math.round((g.z - g.t) / U), P0 = was == null ? ix(g.a) : ix(was), cap = Math.max(4, L.filter(p => p < top - (nx && nx.tag === 'peak' ? 0 : 2)).length - 1), Z = Math.min(cap + 1, ix(nx ? nx.a : was == null ? g.a : was)), inside = i => i >= 0 && i <= cap; let line = null;
    // a pattern: three or four notes, moved a step each time. Of all that fit the range and arrive next to the coming note: the one that begins nearest; six groups at most
    if (g.type === 'seq') { const sizes = Q.cell ? [G.step === U && U > 0.3 || mt.beat === 1.5 ? 4 : 3] : G.step === U && U > 0.3 || mt.beat === 1.5 ? [3] : [3, 4, 4]; let best = null;
      const size = sizes[Math.floor(r() * sizes.length)], figs = Q.cell && size === 3 ? [[0, 1, 2], [2, 1, 0], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [0, 1, 3], [3, 1, 0], [3, 2, 0], [0, 3, 2]] : size === 3 ? [[0, 1, 2], [2, 1, 0], [0, 2, 1]] : [[0, 1, 2, 3], [3, 2, 1, 0], [0, 2, 1, 3], [2, 1, 0, 1]];
      if (n / size <= 6) figs.forEach(f => (Q.cell ? [0] : [1, -1]).forEach(dir => (Q.cell ? [1, -1, 2, -2] : [1, -1]).forEach(side => { const l = []; for (let k = 0; k < n; k++) l.push(dir * Math.floor(k / size) + f[k % size]); const sh = Z + side - l[n - 1], q = l.map(i => i + sh); if (!q.every(inside) || q.some((i, k) => k && i === q[k - 1]) || q[0] === P0 || Math.abs(q[0] - P0) > 5) return; const c = Math.abs(q[0] - P0) + r() * (Q.cell ? 9 : 3); if (!best || c < best.c) best = {c, q}; })));
      if (best) line = best.q; }
    if (g.type === 'pedal') { const l = tones(g.t).filter(p => ix(p) + 3 <= cap), ped = l.length ? ix(near(l, was == null ? g.a : was - 2)) : -1, way = [[3, 2, 1, 2], [1, 2, 3, 2], [3, 2, 3, 1]][Math.floor(r() * 3)]; if (ped >= 0 && n <= 16 && n > 4 && Math.abs(ped + way[0] - P0) <= 5 && Math.abs(Z - ped) <= 5) line = Array.from({length: n}, (_, k) => k % 2 ? ped : ped + way[(k >> 1) % 4]); }
    // a run: steps only, one or two turns, next to the note before at its start and to the coming one at its end, better from the side it comes from
    if (!line) { const from = Math.min(P0, cap + 1), side = Math.sign(from - Z); let best = null;
      for (const s of [1, -1, 2, -2]) for (const z of [1, -1]) for (const d of [1, -1]) for (let k = 1; k <= n; k++) for (let j = k; j <= n; j++) {
        const q0 = from + s, e1 = q0 + d * (k - 1), e2 = e1 - d * (j - k), e3 = e2 + d * (n - j); if (e3 !== Z + z || ![q0, e1, e2, e3].every(inside)) continue;
        const c = (k < n ? 1 : 0) + (j < n ? 1.5 : 0) + (j < n && (j - k < 2 || n - j < 2) || k < n && (k < 2 || n - k < 2) ? 1.5 : 0) + (Math.abs(s) > 1 ? 0.5 : 0) + (z !== side ? 1 : 0) + r() * 1.6; if (!best || c < best.c) best = {c, q0, d, k, j}; }
      if (best) { line = []; let i = best.q0; for (let x = 0; x < n; x++) { line.push(i); i += x + 1 < best.k || x + 1 >= best.j ? best.d : -best.d; } }
      else if (sweep && cap > 1) { let far = null; for (const e of [1, -1]) for (const d0 of [1, -1]) { let i = Z + e, d = d0; if (!inside(i)) continue; const q = [i]; while (q.length < n) { if (!inside(i + d)) d = -d; i += d; q.unshift(i); } const c = Math.abs(q[0] - P0) + (q[0] === P0 ? 9 : 0); if (!far || c < far.c) far = {c, q}; } line = far ? far.q : Array.from({length: n}, (_, k) => k % 2); }   // (up and down the strings, to arrive beside the coming note)
      else if (Math.abs(Z - from) > n) line = Array.from({length: n}, (_, k) => cl(Math.round(from + (Z - from) * (k + 1) / (n + 1)), 0, cap));   // (too far for steps)
      else { let i = cl(from, 0, cap), d = Z >= i ? 1 : -1; line = []; for (let x = 0; x < n; x++) { if (!inside(i + d)) d = -d; i += d; line.push(i); } } }   // (hardly any room: up and down the ladder)
    line.forEach((i, k) => { const t = g.t + k * U, W = sweep ? tones(t) : ladder[slotAt(t)]; let p = near(W, L[cl(i, 0, L.length - 1)]); if (p === was) { const o = W.filter(x => x !== was && x < top); if (o.length) p = near(o, was + ((line[k + 1] == null ? i : line[k + 1]) >= i ? 1 : -1)); } if (t < total - 1e-6) put(t, Math.min(U, total - t), p, loud - (at.some(a => Math.abs((t % G.bar) - a) < 1e-6) ? 0 : 9)); });
  });
  melFinish(out, m, G, S, bars, meter);
  return out;
}
// natural minor with its seventh raised: not over a chord with the lowered one, nor over the major chord on the sixth (cs: the chord's pitch classes)
function leadHarm(key, cs) { const pcs = new Set(_E.scalePcs(key)), has = d => cs.has((key.root + d) % 12); return pcs.size === 7 && [2, 3, 7, 8, 10].every(d => pcs.has((key.root + d) % 12)) && !has(10) && !(has(3) && has(8)); }
// the ladder of each chord for the moving notes of a lead: the scale, with a chord note from outside it in place of its neighbour
function leadLadder(slots, m, S) {
  const {keyOf, lo, hi, chordSets, avail} = S, harm = (leadKind(m.style) || {}).harm, own = slots.map((_, i) => melScale(keyOf(i), m));
  return slots.map((_, i) => { const sc = own[i] ? own[i].pcs : new Set(_E.scalePcs(keyOf(i))), deg = d => (keyOf(i).root + d) % 12; if (harm && !own[i] && leadHarm(keyOf(i), chordSets[i])) { sc.delete(deg(10)); sc.add(deg(11)); } const out = [...chordSets[i]].filter(c => !sc.has(c)), l = [], root = keyOf(i).root, keep = c => [0, 7].includes((c - root + 12) % 12), gone = new Set(out.map(o => { const d = (o + 11) % 12, u = (o + 1) % 12; return sc.has(d) && !keep(d) || !sc.has(u) ? d : u; })); for (let p = lo; p <= hi; p++) { const c = p % 12; if (chordSets[i].has(c) || sc.has(c) && !gone.has(c)) l.push(p); } return l.length > 4 ? l : avail[i]; });
}
// how fast a sweep or a tapped figure goes, in beats: the fastest that the guitar sound still speaks (m._tapMs, m._sweepMs; Swing shortens every other 16th), one step slower where the solo is still quiet
function figUnit(m, type, G, even, e) {
  const min = (type === 'tap' ? m._tapMs || 70 : m._sweepMs || 80), trip = Math.abs(G.step - 1 / 3) < 1e-6, l = !even ? [0.25, 0.5] : trip ? [1 / 6, 1 / 3, 0.5] : [1 / 6, 0.25, 1 / 3, 0.5];
  const of = k => l.find(u => (u === 0.25 ? u - Math.min(2, m._sw || 0) / 24 : u) * 60000 / (m._bpm || 120) >= min * k) || 0.5, slow = of(1.35); return e < 0.45 && slow < 0.5 ? slow : of(1);
}
// notes in a tapped figure: four 16ths to a beat, otherwise three
const tapSize = (u, even, n) => (Math.abs(u - 0.25) < 1e-6 && (even || n % 3) ? 4 : 3);
// a tapped line: the two lower notes stay while the chord does, the tapped one moves every one or two figures, and after two beats the hand may take the chord's next shape. No note twice in a row, not at its ends either
function tapLine({t, n, u, size, tones, steps, want, was, to, r}) {
  const figs = size === 4 ? [[2, 0, 1, 0], [2, 1, 0, 1], [0, 1, 2, 1]] : [[2, 0, 1], [2, 0, 1], [0, 1, 2], [2, 1, 0]], first = Math.floor(r() * figs.length), turn = r() < 0.6 ? 1 : 2, long = Math.max(1, Math.round(2 / (u * size))) * size, out = []; let old = null;
  for (let k = 0; k < n;) { const x0 = t + k * u, c = tones(x0), key = c.join(); let z = k + 1; while (z < n && z - k < long && tones(t + z * u).join() === key) z++;
    const q = out.length ? out[out.length - 1][1] : was; let best = null;
    const add = (l, up, extra) => figs.forEach((f, fi) => { const p = []; for (let i = 0; i < z - k; i++) { const g = Math.floor(i / size); p.push(f[i % size] === 2 && up != null && Math.floor(g / turn) % 2 ? up : l[f[i % size]]); }
      const twice = p.filter((y, i) => y === (i ? p[i - 1] : q)).length + (z === n && p[p.length - 1] === to ? 1 : 0), cost = extra + twice * 30 + (z === n && to != null ? Math.max(0, Math.abs(p[p.length - 1] - to) - 7) * 0.7 : 0) + (fi === first || figs[fi] === figs[first] ? 0 : 2.5); if (!best || cost < best.cost) best = {cost, p, l}; });
    for (const a of c) for (const b of c) for (const h of c) { if (b - a < 3 || b - a > 5 || h - b < 3 || h - a > 12) continue; const up = c.find(p => p > h && p - a <= 14) || steps(x0).find(p => p > h && p - a <= 14);
      add([a, b, h], up, Math.abs(h - want) + (old ? Math.abs(a - old[0]) * 0.6 + (old.join() === [a, b, h].join() ? 3 : 0) : 0) + (h - a < 7 ? 2 : 0) + (q != null && !out.length && Math.abs(h - q) > 9 ? 4 : 0) + r()); }
    if (!best) add([c[0], c[c.length >> 1], c[c.length - 1]], null, 0);
    old = best.l; best.p.forEach((p, i) => out.push([x0 + i * u, p])); k = z; }
  return out;
}
/* ---- short phrases for a lead that answers or fills: one for each window [{t, z, land}] (straight beats). Each has a few moving notes that arrive by step at a note of the chord, which is held;
   land: it arrives on z, the start of the next bar. Every second phrase may come back with the same rhythm and shape, and comes home */
function phraseEvents(slots, voicings, key, m, seed, keys, meter) {
  const K = leadKind(m.style), Q = K.solo || {}, G = melGrid(meter, m.feel); if (!slots.length) return [];
  const S = melSetup(slots, key, m, keys), {starts, total, keyOf, lo, hi, slotAt, chordSets, avail, blueAt} = S, ladder = leadLadder(slots, m, S).map((l, i) => { const c = K.ring || K.straight ? l.filter(p => chordSets[i].has(p % 12)) : l; return c.length > 4 ? c : l; }), beat = [3, 6].includes(G.bar) && meter !== '3/4' ? 1.5 : 1, bars = Math.ceil(total / G.bar - 1e-9), r = mrng(seed * 6151 + 29); r(); r();
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), near = (l, x) => l.reduce((a, p) => Math.abs(p - x) < Math.abs(a - x) ? p : a), long = u => u * 60000 / (m._bpm || 120) >= 72, busy = cl(m.density == null ? 0.5 : +m.density, 0, 1), sixteenth = long(0.25 - Math.min(1, +m._sw || 0) / 12);
  const trip = Math.abs(G.step - 1 / 3) < 1e-6, U = K.straight ? 0.75 : K.mute && !trip && sixteenth ? 0.25 : trip ? long(1 / 3) ? 1 / 3 : 0.5 : Q.fast && sixteenth ? 0.25 : 0.5, per = Math.max(1, Math.round((trip && U < 0.5 ? 1 : 0.5) / U)), out = [], W = [];
  // a long window is two phrases, or more
  m._wins.forEach(w => { const t = trip ? Math.ceil(w.t - 1e-6) : w.t, n = Math.max(1, Math.round((w.z - t) / 4)); for (let k = 0; k < n; k++) { const at = q => !q ? t : q === n ? w.z : Math.round(t + (w.z - t) * q / n), a = at(k), z = at(k + 1); if (z - a > 0.9) W.push({t: a, z, land: !!w.land && k === n - 1 && w.z < total - 0.5}); } });
  let last = null, prev = null, shape = null;
  W.forEach((w, wi) => {
    const room = Math.max(1, Math.floor(((w.land ? w.z : w.z - cl((w.z - w.t) * 0.4, 0.5, 2)) - w.t) / U + 1e-6)), again = shape && shape.room === room && r() < 0.6;
    let n = again ? shape.n : cl(Math.round((room * (0.35 + 0.65 * busy) + (r() - 0.5) * 1.5) / per) * per, Math.min(per, room), room); if (n % per) n = room;
    const a = w.land ? w.z - n * U : w.t, tl = a + n * U, si = slotAt(Math.min(tl, total - 1e-6)), L = ladder[si], tones = L.filter(p => chordSets[si].has(p % 12)), c = tones.length ? tones : L, root = keyOf(si).root % 12, homes = c.filter(p => p % 12 === root), home = (wi % 2 || wi === W.length - 1) && homes.length;
    const want = lo + (hi - lo) * (0.35 + (wi % 3 === 2 ? 0.3 : 0.1) + (r() - 0.5) * 0.35), end = near(home ? homes : c, last == null ? want : cl(want, last - 9, last + 9)), Z = L.indexOf(near(L, end));
    // the rhythm: a slow player leaves notes out and lets the one before ring, a busy one splits some 8ths
    const on = again ? shape.on : Array.from({length: n}, (_, i) => !i || U < 0.5 && !K.mute || K.straight || K.line && r() < 0.9 || r() < 0.45 + busy * 0.8), split = again ? shape.split : on.map(() => U === 0.5 && !trip && sixteenth && busy > 0.55 && r() < (busy - 0.45) * 0.7);
    if (K.tap) { const ne = beat, ev = beat === 1 && !_E.meterOf(meter).odd, u = figUnit(m, 'tap', G, ev, 1), len = Math.max(ne, Math.round((tl - w.t) * (0.45 + 0.55 * busy) / ne) * ne), s = Math.max(w.t, tl - len), size = tapSize(u, ev, Math.round((tl - s) / u)), k = Math.floor((tl - s) / u / size + 1e-6) * size; if (k > 2 && u < 0.5) { const o = out[out.length - 1]; if (o && Math.abs(o[0] - tl + k * u) < 0.05) out.pop(); const l = tapLine({t: tl - k * u, n: k, u, size, steps: x => ladder[slotAt(Math.min(x, total - 1e-6))], tones: x => { const j = slotAt(Math.min(x, total - 1e-6)), q = ladder[j].filter(p => chordSets[j].has(p % 12)); return q.length > 2 ? q : ladder[j]; }, want: want + 6, was: out.length ? out[out.length - 1][2] : null, to: end, r}).filter(x => x[0] >= w.t - 1e-6);
      l.forEach(x => out.push([x[0], u * 0.96, x[1], Math.round(cl((m.vel || 96) + (x[0] % 1 < 1e-6 ? 2 : -5), 1, 127))])); if (tl < total - 0.05) out.push([tl, Math.max(0.1, w.land ? Math.min(total, tl + 1) - tl : w.z - tl - 0.05), end, Math.min(127, (m.vel || 96) + 8)]); shape = null; last = prev = end; return; } }
    const write = q => { const notes = []; q.forEach((ix, i) => { if (!on[i]) return; const t = a + i * U, sj = slotAt(Math.min(t, total - 1e-6)); let x = i + 1; while (x < n && !on[x]) x++;
        const blue = blueAt(sj, !i || Math.abs(t / beat - Math.round(t / beat)) < 0.02 ? 1 : 0, (x - i) * U), A = ladder[sj].filter(p => !blue || !blue(p)), to = x < n ? L[q[x]] : end, p = near(A.length ? A : avail[sj], L[ix]); if (notes.length && notes[notes.length - 1][2] === p) return; notes.push([t, 0, p, 0]);
        if (split[i] && to !== p) { const mid = A.filter(y => y !== p && y !== to && Math.abs(y - p) <= 4); if (mid.length) notes.push([t + 0.25, 0, near(mid, to > p ? p + 2 : p - 2), 0]); } });
      while (notes.length && notes[notes.length - 1][2] === end) notes.pop(); return notes; };
    // the way there, in steps from the landing: down, up, over the top, from below and back, around it. A way with a leap in it is the last choice
    const back = i => n - 1 - i, half = Math.max(1, Math.ceil(n / 2)), turn = i => { const j = back(i); return j < half ? j + 1 : Math.max(1, 2 * half - 1 - j); }, ways = [i => back(i) + 1, i => -back(i) - 1, turn, i => -turn(i), i => (back(i) % 2 ? 2 : 1) * (back(i) % 4 < 2 ? 1 : -1)];
    let best = null; ways.forEach((f, k) => { const q = Array.from({length: n}, (_, i) => Z + f(i)); if (n > 7 && k < 2 || !q.every(i => i >= 0 && i < L.length)) return; const notes = write(q), wide = notes.concat([[0, 0, end]]).filter((e, i, l) => i && Math.abs(e[2] - l[i - 1][2]) > 5).length, jump = prev == null || !notes.length ? 0 : Math.abs(notes[0][2] - prev), cost = wide * 6 + (notes.length ? 0 : 3) + (again && k === shape.k ? -2 : 0) + (jump === 0 ? 1.5 : jump > 9 ? 4 : jump * 0.08) + (k === 4 ? 0.6 : 0) + r() * 1.6; if (!best || cost < best.cost) best = {cost, k, notes}; });
    if (!best) { let i = Z, d = Z > L.length / 2 ? -1 : 1; const q = []; for (let k = 0; k < n; k++) { if (i + d < 0 || i + d >= L.length) d = -d; i = cl(i + d, 0, L.length - 1); q.unshift(i); } best = {k: -1, notes: write(q)}; }
    if (K.line && best.notes.length > 1) { const l = best.notes, q = l[l.length - 1], w = l[l.length - 2][2], up = w > end ? 1 : -1, x = [end + up, end - up].find(p => p !== w && p >= lo && p <= hi); if (tl - q[0] <= 0.5 + 1e-6 && x != null) q[2] = x; }   // (into the landing by a half step)
    const notes = best.notes; shape = {room, n, k: best.k, on, split};
    notes.push([tl, 0, end, 1]); last = end; prev = end;
    notes.forEach((e, i) => { const x = notes[i + 1], z = x ? x[0] : w.land ? Math.min(total, tl + 1) : w.z; if (e[0] >= total - 0.05) return;
      out.push([e[0], Math.max(0.1, x ? (z - e[0]) * 0.96 : z - e[0] - 0.05), e[2], Math.round(cl((m.vel || 96) + (e[3] ? 8 : e[0] % 1 < 1e-6 ? 2 : -5) + (r() * 2 - 1) * 16 * (m.human || 0), 1, 127))]); });
  });
  for (let i = out.length - 1; i > 0; i--) if (Math.abs(out[i][0] - out[i - 1][0]) < 0.05) out.splice(i, 1);   // (a phrase that begins where the one before lands: the landing is its first note)
  melFinish(out, m, G, S, bars, meter);
  return out;
}
// behind the beat. Not when m._raw: locked bars are kept straight, like with Swing, and with Lock groove the page swings and pushes the straight line first
function melLate(out, m) {
  const K = m && m.rsrc !== 'grid' && melKind(m.style);
  if (K && K.late) out.forEach(e => { const d = Math.min(K.late, e[1] / 3); if (e[0] > 1e-6) { e[0] += d; e[1] -= d; } });
  return out;
}
function melodyEvents(slots, voicings, key, m, seed, keys, meter) {
  if (m && m.rsrc === 'grid') return melodyGridEvents(slots, voicings, key, m, seed, keys, meter);
  if (m && m._wins && leadKind(m.style)) return phraseEvents(slots, voicings, key, m, seed, keys, meter);
  if (m && (leadKind(m.style) || {}).solo) return soloEvents(slots, voicings, key, m, seed, keys, meter);
  if (m && melKind(m.style)) return melodyKindEvents(slots, voicings, key, m, seed, keys, meter);
  const G = melGrid(meter, m.feel), N = G.N;
  if (!slots.length) return [];
  const r = mrng(seed * 104729 + 7);
  const {starts, total, keyOf, lo, hi, slotAt, chordSets, avail, blueAt} = melSetup(slots, key, m, keys);
  const bars = Math.ceil(total / G.bar - 1e-9), PH = Math.max(1, m.phrase || 2);
  // rhythm with motif reuse: bar b may copy the first bar of its phrase, or the same bar of the previous phrase
  const rh = [], src = [];
  for (let b = 0; b < bars; b++) {
    const pos = b % PH;
    if (b >= PH && r() < m.repeat * 0.8) { rh.push(rh[b - PH]); src.push(b - PH); }
    else if (pos > 0 && pos !== PH - 1 && r() < m.repeat) { rh.push(rh[b - pos]); src.push(b - pos); }
    else { rh.push(barRhythm(m, r, G)); src.push(-1); }
  }
  const out = [], perBar = [];
  let prev = null, lastInt = 0;
  const cstate = {};
  const tonic = keyOf(slots.length - 1).root;
  for (let b = 0; b < bars; b++) {
    const notes = [];
    const phraseEnd = (b % PH === PH - 1) || b === bars - 1;
    let cells = rh[b].map(c => c.slice());
    if (phraseEnd) {   // cadence: let the last note of the phrase ring
      cells = cells.filter(c => c[0] <= N / 2 || c === cells[0]);
      if (cells.length) { const L = cells[cells.length - 1]; L[1] = N - L[0]; }
    }
    const reuse = src[b] >= 0 && perBar[src[b]] && r() < m.repeat ? perBar[src[b]] : null;
    cells.forEach((c, ci) => {
      const t = b * G.bar + c[0] * G.step;
      if (t >= total - 1e-9) return;
      const dur = Math.min(c[1] * G.step, total - t);
      const si = slotAt(t), cs = chordSets[si], cand = avail[si];
      const strength = G.W(c[0]) * (Math.abs(t - starts[si]) < 1e-9 ? 1.2 : 1);
      const nxt = cells[ci + 1] ? cells[ci + 1][0] : N + rh[(b + 1) % bars][0][0];   // the next onset (the loop start after the last bar)
      const blue = blueAt(si, strength, Math.max(dur, (nxt - c[0]) * G.step));
      const x = ((b % PH) * N + c[0]) / (PH * N);
      const target = lo + (hi - lo) * contourAt(m.contour, x, r, cstate);
      const lastOfPhrase = phraseEnd && ci === cells.length - 1;
      const lastOfAll = lastOfPhrase && b === bars - 1;
      let pick = null;
      // motif: follow the source bar's scale-step shape
      if (reuse && reuse[ci] != null && prev != null && ci > 0 && reuse[ci - 1] != null) {
        const dirStep = reuse[ci] - reuse[ci - 1];
        const ix = cand.indexOf(cand.reduce((a, p) => Math.abs(p - prev) < Math.abs(a - prev) ? p : a, cand[0]));
        let j = Math.max(0, Math.min(cand.length - 1, ix + dirStep));
        if (strength >= 0.6 && !cs.has(cand[j] % 12)) { const k = [j - 1, j + 1].find(q => q >= 0 && q < cand.length && cs.has(cand[q] % 12)); if (k != null) j = k; }
        pick = blue && blue(cand[j]) ? null : cand[j];
      }
      if (pick == null) {
        pick = melChoose(cand, cs, {m, prev, lastInt, target, strength, lastOfPhrase, lastOfAll, rootPc: slots[si].ch.root, tonic, blue}, r);
      }
      lastInt = prev == null ? 0 : pick - prev;
      prev = pick;
      notes[ci] = cand.indexOf(pick);
      let vel = (m.vel || 96) + Math.round(strength * 14) - 7 + Math.round((r() * 2 - 1) * 16 * (m.human || 0));
      out.push([t, Math.max(0.06, dur * 0.95), pick, Math.max(1, Math.min(127, vel))]);
    });
    perBar[b] = notes;
  }
  melPickups(out, m, G, {total, slotAt, avail, blueAt}, bars, PH, meter);
  return melFinish(out, m, G, {starts, total, chordSets}, bars, meter);
}
/* Melody on a rhythm grid (m.rsrc === 'grid'): the grid gives every onset, length and accent; the pitches come from the same
   contour / chord-tone / motif logic as the generated melody. Style, Density, Rests and Pickups are not used (the grid is the rhythm).
   A note tied across a chord change keeps sounding if it fits the new chord; if it would rub against it (a half step from a chord
   tone) it is struck again on the change with a new pitch. */
function sgMelGrid(meter, G) {
  if (G.g === '8T') return melGrid('4/4', 'triplet');
  if (G.g === '16T') return {N: 24, step: 1 / 6, bar: 4, W: s => s === 0 ? 1 : s === 12 ? 0.8 : s % 6 === 0 ? 0.62 : s % 6 === 3 ? 0.4 : s % 2 === 0 ? 0.3 : 0.16};
  return melGrid(G.meter, 'straight');
}
function melodyGridEvents(slots, voicings, key, m, seed, keys, meter) {
  if (!slots || !slots.length) return [];
  const SGN = sgNorm(m.grid, meter, 'mel'), G = sgMelGrid(meter, SGN), N = G.N;
  const r = mrng(seed * 104729 + 7);
  const {starts, total, keyOf, lo, hi, slotAt, chordSets, avail, blueAt} = melSetup(slots, key, m, keys);
  const bars = Math.ceil(total / G.bar - 1e-9), PH = Math.max(1, m.phrase || 2), rep = +m.repeat || 0;
  const byBar = Array.from({length: bars}, () => []);
  sgCells(SGN, total).forEach(c => { const b = Math.min(bars - 1, Math.floor(c.t / G.bar + 1e-9)); byBar[b].push({t: c.t, dur: c.dur, acc: c.acc, s: c.k - b * N, tied: c.ties > 0}); });
  // motif: a bar may follow the pitch shape of the first bar of its phrase, or of the same bar one phrase earlier (when both have the same rhythm)
  const src = [];
  for (let b = 0; b < bars; b++) {
    const pos = b % PH; let q = -1;
    if (b >= PH && r() < rep * 0.8) q = b - PH; else if (pos > 0 && pos !== PH - 1 && r() < rep) q = b - pos;
    src.push(q >= 0 && (b - q) % SGN.bars === 0 ? q : -1);
  }
  const clash = (p, si) => { const cs = chordSets[si], pc = ((p % 12) + 12) % 12; return !cs.has(pc) && (cs.has((pc + 1) % 12) || cs.has((pc + 11) % 12)); };
  const out = [], perBar = [], cstate = {}, tonic = keyOf(slots.length - 1).root;
  let prev = null, lastInt = 0;
  for (let b = 0; b < bars; b++) {
    const notes = [], cells = byBar[b], phraseEnd = (b % PH === PH - 1) || b === bars - 1;
    const reuse = src[b] >= 0 && perBar[src[b]] && r() < rep ? perBar[src[b]] : null;
    for (let ci = 0; ci < cells.length; ci++) {
      const c = cells[ci], t = c.t, si = slotAt(t), cs = chordSets[si], cand = avail[si];
      const strength = (c.re ? 0.8 : G.W(((c.s % N) + N) % N)) * (Math.abs(t - starts[si]) < 1e-9 ? 1.2 : 1);
      const nxt = cells[ci + 1] || (byBar.slice(b + 1).find(q => q.length) || [])[0], first = (byBar.find(q => q.length) || [c])[0];
      const blue = blueAt(si, strength, Math.max(c.dur, nxt ? nxt.t - t : total - t + first.t));
      const x = Math.max(0, Math.min(1, ((b % PH) * N + c.s) / (PH * N)));
      const target = lo + (hi - lo) * contourAt(m.contour, x, r, cstate);
      const lastOfPhrase = phraseEnd && ci === cells.length - 1, lastOfAll = lastOfPhrase && b === bars - 1;
      let pick = null;
      if (reuse && reuse[ci] != null && prev != null && ci > 0 && reuse[ci - 1] != null && !c.re) {
        const ix = cand.indexOf(cand.reduce((a, p) => Math.abs(p - prev) < Math.abs(a - prev) ? p : a, cand[0]));
        let j = Math.max(0, Math.min(cand.length - 1, ix + reuse[ci] - reuse[ci - 1]));
        if (strength >= 0.6 && !cs.has(cand[j] % 12)) { const k = [j - 1, j + 1].find(q => q >= 0 && q < cand.length && cs.has(cand[q] % 12)); if (k != null) j = k; }
        pick = blue && blue(cand[j]) ? null : cand[j];
      }
      if (pick == null) pick = melChoose(cand, cs, {m, prev, lastInt, target, strength, lastOfPhrase, lastOfAll, rootPc: slots[si].ch.root, tonic, blue}, r);
      lastInt = prev == null ? 0 : pick - prev; prev = pick; notes[ci] = cand.indexOf(pick);
      // held into the next chord: fine if it fits there, else struck again on the change
      let dur = c.dur, cut = false;
      const nb = starts.find((q, qi) => q > t + 1e-6 && q < t + dur - 0.05 && clash(pick, qi));
      if (nb != null) {
        const nbar = Math.min(bars - 1, Math.floor(nb / G.bar + 1e-9)), rest = {t: nb, dur: t + dur - nb, acc: false, re: true, s: Math.round((nb - nbar * G.bar) / G.step), tied: true};
        if (nbar === b) cells.splice(ci + 1, 0, rest); else byBar[nbar].unshift(rest);
        dur = nb - t; cut = true;
      }
      const vel = (m.vel || 96) + (c.acc ? 14 : c.re ? -6 : 0) + Math.round(strength * 6) - 3 + Math.round((r() * 2 - 1) * 16 * (m.human || 0));
      out.push([t, Math.max(0.05, cut ? dur - 0.02 : dur * 0.95), pick, Math.max(1, Math.min(127, vel))]);
    }
    perBar[b] = notes;
  }
  return melFinish(out, m, G, {starts, total, chordSets}, bars, meter);
}

/* ------------------------------------------------------------------ assembly */
function chordEvents(slots, voicings, vel) {
  const out = []; let t = 0;
  slots.forEach((sl, i) => { for (const p of voicings[i].notes) out.push([t, sl.beats, p, vel || 100]); t += sl.beats; });
  return out;
}
function lineEvents(slots, voicings, key, M, keys, meter) {
  if (M.mode === 'arp') return arpEvents(slots, voicings, key, M.arp, M.seed, meter);
  return melodyEvents(slots, voicings, key, M.mel, M.seed, keys, meter);
}

const Melody = {leadHarm, GTR_PICKS, gtrPick, SG: {STEP: SG_STEP, ROLES: SG_ROLES, ROLE_NAMES: SG_ROLE_NAMES, BASS_PRESETS: SG_BASS_PRESETS, MEL_PRESETS: SG_MEL_PRESETS, info: sgInfo, presets: sgPresets, preset: sgPreset, norm: sgNorm, out: sgOut, cells: sgCells, shift: sgShift, setBars: sgSetBars, regrid: sgRegrid, fromPattern: sgFromPattern, clear: sgClear, mutate: sgMutate, setStep: sgSetStep}, melodyGridEvents, melGrid, STEP_PRESETS, stepPreset, stepMutate, stepRandom, RATES, RATE, ARP_PATTERNS, CONTOURS, MEL_STYLES, MEL_KINDS, LEAD_KINDS, leadKind, melKind, melLate, MEL_SCALES, melScale, MEL_DEFAULTS, euclid, arpEvents, arpLoopForChord, melodyEvents, chordEvents, lineEvents, slotStarts};
if (typeof module !== 'undefined') module.exports = Melody;
