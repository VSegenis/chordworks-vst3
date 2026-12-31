// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* ChordWorks — chord rhythm engine. Patterns are step strings:
   'X' accented hit · 'x' hit · '-' tie (extends the previous hit) · '.' rest.
   Entry: [id, name, steps, category, meter ('4/4' '3/4' '6/8' '12/8' or '*'), grid ('16' 16ths · '8T' 8th triplets · '16T' 16th triplets)].
   A pattern is 1 or 2 bars of its meter on its grid. */
'use strict';
const _RE = (typeof Engine !== 'undefined') ? Engine : require('./engine.js');
const _RM = (typeof Melody !== 'undefined') ? Melody : require('./melody.js');

const RHYTHMS = [
  ['sustain', 'Sustain', null, 'Basic'],
  ['bars', 'Whole notes', 'X---------------', 'Basic'],
  ['halves', 'Half notes', 'X-------x-------', 'Basic'],
  ['quarters', 'Quarters', 'X---x---x---x---', 'Basic'],
  ['eighths', 'Straight 8ths', 'X-x-x-x-X-x-x-x-', 'Basic'],
  ['dotted', 'Dotted quarters', 'X-----x-----x---', 'Pop'],
  ['poppush', 'Pop drive', 'X-x---x-x-x---x-', 'Pop'],
  ['ballad', 'Ballad 1 · 2& · 4', 'X-----x-x---x---', 'Pop'],
  ['tresillo', 'Tresillo 3-3-2', 'X--x--x-X--x--x-', 'Latin'],
  ['habanera', 'Habanera', 'X--xx-x-X--xx-x-', 'Latin'],
  ['bossa', 'Bossa comp', 'X--x--x---x--x--x--x--x---x--x--', 'Latin'],
  ['clave32', 'Son clave 3-2', 'X-----x-----x-------X---x-------', 'Latin'],
  ['charleston', 'Charleston', 'X-----x.........', 'Jazz'],
  ['jazzcomp', 'Jazz comp', '......X-.....x-.', 'Jazz'],
  ['offbeat', 'Offbeat stabs', '..X...X...X...X.', 'Dance'],
  ['house', 'House piano', 'X..X..X...X..X..', 'Dance'],
  ['reggae', 'Reggae skank', '....X.......X...', 'Dance'],
  ['deepstab', 'Deep house stabs', '...X..X....X..x.', 'Dance'],
  ['technostab', 'Techno stab', 'X..x..x.........', 'Dance'],
  ['trancegate', 'Trance gate', 'X.xx.xx.X.xx.xx.', 'Dance'],
  ['tranceoff', 'Rave stabs (3-3-2)', 'X..X..X.X..X..X.', 'Dance'],
  ['garagestab', '2-step garage', '...X..x-...X-.x.', 'Dance'],
  ['liquid', 'Liquid drum & bass', 'X-----x---------..x---X-----x---', 'Dance'],
  ['futurebass', 'Future bass', 'X-----X-----XxX-X-----X---x-xxXx', 'Dance'],
  ['trappad', 'Trap: long + pickup', 'X-----------x-x-', 'Hip-hop'],
  ['trapbell', 'Trap 3-3-2', 'X-----x-----x---X-----x---x-x---', 'Hip-hop'],
  ['boombapchop', 'Boom bap chop', 'X--x......X-....', 'Hip-hop'],
  ['lofichop', 'Lo-fi chop', 'X-----..x---..x-X---..x-----....', 'Hip-hop'],
  ['funk', 'Funk 16ths', 'X..x..x.x..x.x..', 'Funk/Soul'],
  ['gospel', 'Gospel shuffle', 'X--x--x-X-x-x--x', 'Funk/Soul'],
  ['strum8', 'Strum D DU UDU', 'X---x-x--xx-x-x-', 'Guitar'],
  ['strum16', 'Strum 16ths', 'X-xxx-xxX-xxx-xx', 'Guitar'],
  // 4/4 triplet feel (8th-triplet grid: 12 steps a bar)
  ['trip8', 'Triplet 8ths', 'XxxXxxXxxXxx', 'Triplets', '4/4', '8T'],
  ['shuffle', 'Shuffle comp', 'X.xX.xX.xX.x', 'Triplets', '4/4', '8T'],
  ['trip4', 'Quarter triplets', 'X-x-x-X-x-x-', 'Triplets', '4/4', '8T'],
  ['gospeltrip', 'Gospel triplets', 'X.xx.xX.xx.x', 'Triplets', '4/4', '8T'],
  ['backtrip', 'Backbeat triplets', '...XxxX.x.xx', 'Triplets', '4/4', '8T'],
  ['halfshuf', 'Half-time shuffle', 'X.x..xX.xx.x', 'Triplets', '4/4', '8T'],
  ['trip16', 'Triplet 16ths', 'Xxx.xxXxx.xxXxx.xxXxx.xx', 'Triplets', '4/4', '16T'],
  // 3/4
  ['waltz', 'Waltz 1 2 3', 'X---x---x---', 'Waltz 3/4', '3/4'],
  ['waltzpah', 'Oom-pah-pah (2 & 3)', '....X---x---', 'Waltz 3/4', '3/4'],
  ['waltz8', 'Waltz 8ths', 'X-x-x-x-x-x-', 'Waltz 3/4', '3/4'],
  ['jazzwaltz', 'Jazz waltz', 'X-----x-..x-', 'Waltz 3/4', '3/4'],
  ['waltzbar', 'Dotted half', 'X-----------', 'Waltz 3/4', '3/4'],
  ['gate34', 'Gate', 'X.xxx.xxx.xx', 'Waltz 3/4', '3/4'],
  // 6/8 (16th grid: 12 steps a bar, beats on 1 and 4)
  ['six8', 'Six 8ths', 'X-x-x-X-x-x-', '6/8', '6/8'],
  ['six8dot', 'Dotted quarters (1 · 4)', 'X-----X-----', '6/8', '6/8'],
  ['six8lilt', 'Lilt (long-short)', 'X---x-X---x-', '6/8', '6/8'],
  ['siciliano', 'Siciliano', 'X--xx-X--xx-', '6/8', '6/8'],
  ['six8ballad', 'Rock ballad 6/8', 'X-x-x-X-xxx-', '6/8', '6/8'],
  ['six8off', 'Offbeats', '..x-x-..x-x-', '6/8', '6/8'],
  ['gate68', 'Gate', 'X.xx.xX.xx.x', '6/8', '6/8'],
  // 12/8 (16th grid: 24 steps a bar, four dotted-quarter beats)
  ['twelve8', 'Triplet pulse', 'X-x-x-X-x-x-X-x-x-X-x-x-', '12/8', '12/8'],
  ['shuffle128', 'Shuffle 12/8', 'X---x-X---x-X---x-X---x-', '12/8', '12/8'],
  ['slowblues', 'Slow blues', 'X-----x-x-x-X-----x-x-x-', '12/8', '12/8'],
  ['doowop', 'Doo-wop', 'X-x-x-x-x-x-X-x-x-x-x-x-', '12/8', '12/8'],
  ['dot128', 'Dotted quarters', 'X-----X-----X-----X-----', '12/8', '12/8'],
  ['gate128', 'Gate', 'X.xx.xX.xx.xX.xx.xX.xx.x', '12/8', '12/8'],
  ['custom', 'Custom', null, 'Custom'],
];
const GRIDS = {'16': 0.25, '8T': 1 / 3, '16T': 1 / 6};
const R_METERS = _RE.METERS, rMeterOf = _RE.meterOf;
const patMeter = r => (r && r[4]) || '4/4';
// odd meters: patterns built from the bar's grouping (16th grid, 2 steps per 8th)
const ODD_KINDS = [
  ['pulse', 'Group pulse', g => 'X' + '-'.repeat(g * 2 - 1)],
  ['eighths', 'Group 8ths', g => 'X-' + 'x-'.repeat(g - 1)],
  ['stabs', 'Group stabs', g => 'X.' + '..'.repeat(g - 1)],
  ['push', 'Push (last 8th)', g => '..'.repeat(g - 1) + 'x.'],
  ['longshort', 'Long + 8ths', (g, i) => i === 0 ? 'X' + '-'.repeat(g * 2 - 1) : 'X-' + 'x-'.repeat(g - 1)],
  ['drive', 'Driving 16ths', g => 'X' + 'x'.repeat(g * 2 - 1)],
];
const oddCache = {};
function oddRhythms(meter) {
  if (oddCache[meter]) return oddCache[meter];
  const gs = rMeterOf(meter).groups;
  return (oddCache[meter] = ODD_KINDS.map(([k, name, f]) => {
    const r = ['odd:' + k + ':' + meter, name, gs.map((g, i) => f(g, i)).join(''), 'Odd meter ' + meter.split(' ')[0], meter, '16'];
    RHYTHM_BY_ID[r[0]] = r; return r;
  }));
}
// patterns usable in a meter (sustain / custom always)
function rhythmsFor(meter) { meter = meter || '4/4'; const base = RHYTHMS.filter(r => !r[2] || patMeter(r) === meter); return rMeterOf(meter).odd ? base.slice(0, 1).concat(oddRhythms(meter), base.slice(1)) : base; }
function patternGrid(id, R) { if (id === 'custom') return (R && R.grid) || '16'; if (typeof id === 'string' && id.startsWith('odd:')) return '16'; const r = RHYTHM_BY_ID_(id); return (r && r[5]) || '16'; }
function RHYTHM_BY_ID_(id) { return RHYTHM_BY_ID[id]; }
const RHYTHM_BY_ID = Object.assign(Object.create(null), Object.fromEntries(RHYTHMS.map(r => [r[0], r])));
const BASS_MODES = [['gen', 'Generated line (𝄢 Bass tab)'], ['with', 'With chord'], ['sustain', 'Sustain'], ['half', 'Roots 1 & 3'], ['root5', 'Root – 5th'], ['oct8', 'Octave 8ths'], ['pump8', 'Pump 8ths']];
const R_DEFAULTS = {pattern: 'sustain', custom: 'X-x-..x-X-x-..x-', gate: 0.85, swing: 0, strum: 0, strumUp: true,
  push: 0, bass: 'with', human: 0.08, accent: 0.6, target: 'all', grid: '16', bassGen: null};

function patternString(id, R) {
  if (typeof id === 'string' && id.startsWith('odd:') && !RHYTHM_BY_ID[id]) oddRhythms(id.split(':').slice(2).join(':'));
  if (id === 'custom') return (R.custom && /^[Xx\-.]+$/.test(R.custom)) ? R.custom : R_DEFAULTS.custom;
  const r = RHYTHM_BY_ID[id]; return r ? r[2] : null;
}
function hrand(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100003) / 100003; }; }
function bassPitchFor(sl, v) {
  if (v.notes.length > v.upper.length) return v.notes[0];
  const pc = sl.ch.bass != null ? sl.ch.bass : sl.ch.root;
  let x = 31 + _RE.mod12(pc - 31);
  while (x >= v.upper[0] - 2 && x - 12 >= 26) x -= 12;
  return x;
}

// Events for one chord slot starting at t0. Returns {upper:[], bass:[]} event lists ([t, d, p, v, part]);
// part 0 = chord, 2 = bass (the separate bass line, or the voicing's own bass note)
function slotRhythm(sl, v, t0, R, bpm, base, r) {
  const pid = sl.rh || R.pattern;
  const pat = (sl.rh === 'custom' && sl.rhCustom && /^[Xx\-.]+$/.test(sl.rhCustom)) ? sl.rhCustom : patternString(pid, R);
  const grid = (sl.rh === 'custom' && sl.rhCustom) ? (sl.rhGrid || '16') : patternGrid(pid, R), st = GRIDS[grid] || 0.25, per = Math.round(1 / st);   // steps per quarter
  const mt = rMeterOf(R.meter), beatSteps = Math.round(mt.beat / st), barSteps = Math.round(mt.bar / st);
  const sepBass = R.bass && R.bass !== 'with';
  const chordNotes = sepBass ? v.upper : v.notes;
  const bassNote = !sepBass && v.notes.length > v.upper.length ? v.notes[0] : null;
  const up = [], bass = [], hits = [];
  const jitter = () => (r() * 2 - 1) * (R.human || 0) * 0.03;
  const vj = () => Math.round((r() * 2 - 1) * (R.human || 0) * 22);
  const spread = (R.strum || 0) / 1000 * (bpm || 120) / 60;   // beats between strummed notes
  const hit = (t, d, accent, dir) => {
    let ns = chordNotes.slice().sort((a, b) => a - b);
    let vel = base + (accent ? Math.round(18 * (R.accent == null ? 0.6 : R.accent) / 0.6) : 0);
    if (spread > 0 && dir === 'U' && R.strumUp !== false) { ns = ns.reverse(); if (ns.length > 3) ns = ns.slice(0, ns.length - 1); vel -= 10; }
    const tt = t + jitter();
    if (tt < t0 + sl.beats - 0.02) hits.push(Math.max(t0, tt));   // where this hit is (its strummed strings come later)
    ns.forEach((p, k) => {
      const off = spread > 0 ? k * spread : 0;
      if (tt + off >= t0 + sl.beats - 0.02) return;   // a strummed note past the chord's end would spill into the next chord (or the loop start)
      const st0 = Math.max(t0, tt + off);
      up.push([st0, Math.max(0.03, Math.min(d - off, t0 + sl.beats - st0)), p, Math.max(1, Math.min(127, vel + vj() - (spread > 0 ? k : 0))), p === bassNote ? 2 : 0]);   // a humanized (late) note still ends with its chord
    });
  };
  if (!pat) hit(t0, sl.beats, true, 'D');
  else {
    const L = pat.length, steps = Math.round(sl.beats / st), g0 = Math.round(t0 / st);   // global step: 2-bar patterns run across chords
    for (let s = 0; s < steps; s++) {
      let c = pat[(g0 + s) % L];
      // a chord change that lands on a tie, or that would wait a beat or more for its first hit, sounds on the change
      if (s === 0 && c !== 'x' && c !== 'X') {
        let k = 1; while (k < steps && !/[xX]/.test(pat[(g0 + k) % L])) k++;
        if (c === '-' || k >= steps) c = 'X';   // tie at the change, or the chord would stay silent
      }
      if (c !== 'x' && c !== 'X') continue;
      let ties = 0; while (s + 1 + ties < steps && pat[(g0 + s + 1 + ties) % L] === '-') ties++;
      let d = (1 + ties) * st;
      d *= ties ? Math.max(R.gate, 0.95) : R.gate;
      let t = t0 + s * st;
      const gs = g0 + s;   // position in the song's grid
      if (grid === '16' && mt.beat === 1) { if (gs % 4 === 2) t += (R.swing || 0) / 6; else if (gs % 2 === 1) t += (R.swing || 0) / 12; }   // swing: straight 16th grids only
      const dir = grid === '16' ? (mt.beat === 1 ? (gs % 4 < 2 ? 'D' : 'U') : (gs % 2 ? 'U' : (gs % beatSteps) % 4 === 2 ? 'U' : 'D')) : grid === '8T' ? (gs % 3 === 1 ? 'U' : 'D') : (gs % 2 ? 'U' : 'D');
      hit(t, Math.min(d, t0 + sl.beats - t), c === 'X' || (gs % barSteps === 0 && !pat.includes('X')), dir);
    }
  }
  if (sepBass) {
    const bp = bassPitchFor(sl, v), bv = base + 4;
    const end = t0 + sl.beats;
    const B = (t, d, p, vv) => { const st0 = Math.max(t0, t + jitter() * 0.5); bass.push([st0, Math.max(0.05, Math.min(d, end - st0)), p, Math.max(1, Math.min(127, (vv || bv) + vj())), 2]); };
    if (R.bass === 'sustain') B(t0, sl.beats * 0.98, bp);
    else if ((R.bass === 'half' || R.bass === 'root5') && mt.odd) {   // odd meters: a bass note on every group start
      const gs = _RE.groupStarts(R.meter), pos = [];
      for (let b = Math.floor(t0 / mt.bar) * mt.bar; b < end - 1e-6; b += mt.bar) gs.forEach(g => { const p = b + g; if (p >= t0 - 1e-6 && p < end - 1e-6) pos.push(p); });
      if (!pos.length || pos[0] > t0 + 1e-6) pos.unshift(t0);
      pos.forEach((p, k) => B(p, ((pos[k + 1] != null ? pos[k + 1] : end) - p) * 0.9, R.bass === 'root5' && k % 2 ? bp + 7 : bp, k % 2 ? bv - 6 : bv));
    }
    else if (R.bass === 'half' || R.bass === 'root5') for (let t = t0, k = 0, hs = mt.beat === 1 ? 2 : mt.beat * (mt.bar === 3 ? 1 : 2); t < end - 1e-6; t += hs, k++) B(t, Math.min(hs, end - t) * 0.9, R.bass === 'root5' && k % 2 ? bp + 7 : bp, k % 2 ? bv - 6 : bv);
    else if (R.bass === 'oct8' || R.bass === 'pump8') for (let t = t0, k = 0; t < end - 1e-6; t += 0.5, k++) B(t, 0.42, R.bass === 'oct8' && k % 2 ? bp + 12 : bp, k % 2 ? bv - 10 : bv);
  }
  return {upper: up, bass, hits};
}

/* ------------------------------------------------------------------ bass line generator
   Each style makes one bar of hits with a role: R root · 5 fifth · 8 octave · 3 third · C chord tone ·
   A approach into the next chord · N next chord's root (anticipation) · W walking tone · g ghost note.
   Roles become pitches per chord (slash bass counts as the root), inside the bass range. */
const BASS_STYLES = [['root', 'Root quarters'], ['rock8', 'Rock 8ths'], ['root5', 'Root – 5th'], ['octave', 'Disco octaves'], ['walk', 'Walking'],
  ['groove', 'Pop groove'], ['funk', 'Funk 16ths'], ['reggae', 'Reggae one-drop'], ['tumbao', 'Latin tumbao'], ['pedal', 'Pedal + pickup'], ['arp', 'Arpeggio']];
const BASS_DEFAULTS = {style: 'groove', density: 0.5, approach: 0.5, oct: 0.15, ghost: 0.15, gate: 0.85, low: 28, high: 52, seed: 1, follow: false, locks: null, lockSig: null};
// bassGen.rsrc ('grid': the rhythm grid below; anything else: the styles) and bassGen.grid are stored only once the grid is used,
// so Sets that never use it are stored exactly as before
const BASS_TPL = {   // 4/4 templates, 16 steps; '-' extends the previous note
  groove: ['R..R..5.R.....A.', 'R.....R.5...R.A.', 'R..R....R..R5.A.', 'R...R.5.R..R..A.'],
  funk: ['R.g8..R.gR.5g8.A', 'R..gR.8.g.R.5g8.', 'Rg.R.8gR..5.R.gA'],
  reggae: ['..R.R.5.....R.3.', '....R-5-..R.3.5.', '..R---5.R...3-..'],
  tumbao: ['......5.....N---', '...5..5.....N---'],
};
function bassBar(style, mt, meter, r, dens) {
  const bar = mt.bar, hits = [], beatLen = mt.odd ? null : mt.beat;
  const beats = mt.odd ? _RE.groupStarts(meter) : Array.from({length: Math.round(bar / beatLen)}, (_, i) => i * beatLen);
  const H = (t, role, d) => hits.push({t, role, d});
  const fromTpl = tpl => { tpl.split('').forEach((c, i) => { if (c !== '.' && c !== '-') { let k = i + 1; while (tpl[k] === '-') k++; H(i * 0.25, c, (tpl[k] === undefined || tpl[k] === '-' || k > i + 1 && tpl[i + 1] === '-') ? (k - i) * 0.25 : null); } }); };
  const four = bar === 4 && !mt.odd && beatLen === 1;
  if (Object.prototype.hasOwnProperty.call(BASS_TPL, style) && four) fromTpl(BASS_TPL[style][Math.floor(r() * BASS_TPL[style].length)]);
  else switch (style) {
    case 'root': beats.forEach(t => H(t, 'R')); break;
    case 'rock8': for (let t = 0; t < bar - 1e-6; t += 0.5) H(t, 'R'); break;
    case 'root5': beats.forEach((t, i) => H(t, i % 2 ? '5' : 'R')); break;
    case 'octave': for (let t = 0, k = 0; t < bar - 1e-6; t += 0.5, k++) H(t, k % 2 ? '8' : 'R'); break;
    case 'walk': beats.forEach(t => H(t, 'W')); break;
    case 'pedal': H(0, 'R', bar); break;
    case 'arp': { const cyc = ['R', '3', '5', '8', '5', '3']; for (let t = 0, k = 0; t < bar - 1e-6; t += 0.5, k++) H(t, cyc[k % cyc.length]); break; }
    default: {   // groove / funk / reggae / tumbao outside 4/4: accents on beats / groups, syncopated 8ths, approach at the end
      beats.forEach((t, i) => H(t, i === 0 ? 'R' : (r() < 0.5 ? '5' : 'R')));
      for (let t = 0.5; t < bar - 1e-6; t += 1) if (!beats.some(b => Math.abs(b - t) < 1e-6) && r() < 0.35 + dens * 0.4) H(t, style === 'funk' ? '8' : 'C');
      const lastI = hits.findIndex(h => Math.abs(h.t - (bar - 0.5)) < 1e-6);   // one note on the last 8th, never two
      if (lastI >= 0) hits[lastI].role = 'A'; else H(bar - 0.5, 'A');
    }
  }
  // density: thin out or add 8ths (never the downbeat)
  const sk = ['root', 'pedal', 'walk'].includes(style);
  if (!sk && dens < 0.5) for (let i = hits.length - 1; i > 0; i--) if (hits[i].t > 0 && hits[i].role !== 'A' && hits[i].role !== 'N' && r() < (0.5 - dens) * 1.4) hits.splice(i, 1);
  if (!sk && dens > 0.5) for (let t = 0.5; t < bar - 1e-6; t += 0.5) if (!hits.some(h => Math.abs(h.t - t) < 0.2) && r() < (dens - 0.5) * 1.1) hits.push({t, role: r() < 0.5 ? 'C' : 'R'});
  if (style === 'pedal' && dens > 0.4) { hits[0].d = bar - 0.5; hits.push({t: bar - 0.5, role: 'A'}); }
  return hits.sort((a, b) => a.t - b.t);
}
/* Electronic and hip-hop basses: loops, not a player's line. A phrase is four bars: the loop three times, then an ending (also in the last bar of the progression).
   One character a 16th: R root · 5 fifth · 8 octave · 7 the flat seventh under the root · A leads into the next chord · '-' holds · '.' rest; r q o a: the same notes (root, fifth, octave, lead), but only from some Density on.
   open: the beat is left to the kick, so a chord may begin with a rest, and no ghost note falls on a beat · ring: notes hold until the next one · lead: Approach may also turn an ordinary last note into a lead-in · off: the accents are between the beats
   What a step does (octave, ghost, busier note) is drawn per step of the loop, so it comes back in every bar. odd: a group of g 8ths (i: which one, end: the last group of an ending) */
const BASS_SYNTHS = [
  {id: 'sub808', name: '808 / Trap', ring: true, lead: true, m: {
    '4/4': {o: ['R-------r-R-----', 'R-----r---R---r-', 'R---------R---q-', 'R---------r-R-------R-----r-R---'], e: ['R-------R---8-A-', 'R-----5-----8-A-']},
    '3/4': {o: ['R-------r---', 'R-----r-R---'], e: ['R-----8---A-']},
    '6/8': {o: ['R-----r-----', 'R-------R-r-'], e: ['R-----8---A-']},
    '12/8': {o: ['R-----------R---r-------', 'R-------R---------r-----'], e: ['R-----------R-----8---A-']}},
    odd: (g, i, end) => (end ? '8-' + '--'.repeat(g - 2) + 'A-' : (i === 0 ? 'R' : i % 2 ? 'r' : 'R') + '-'.repeat(g * 2 - 1))},
  {id: 'boombap', name: 'Boom bap', lead: true, m: {
    '4/4': {o: ['R--R..r.R-..5-..', 'R-..r..RR-....q.', 'R--...5.R--r....', 'R-R...r...R-5-..'], e: ['R--R..5.8-..5.A.', 'R-..R..RR-..8.A.']},
    '3/4': {o: ['R--R..r.5-..', 'R-..r..RR-..'], e: ['R--R..5.8.A.']},
    '6/8': {o: ['R---r.R-..5.', 'R-..R.r-R-..'], e: ['R---R.8-..A.']},
    '12/8': {o: ['R---r.R-....R---5.r-....', 'R-..R.r-R-..R-..5.....r.'], e: ['R---R.5-....R---8.R-..A.']}},
    odd: (g, i, end) => (end ? '5-' + '..'.repeat(g - 2) + 'A.' : i === 0 ? 'R--' + '.'.repeat(g * 2 - 4) + 'R' : (i % 2 ? '5-' : 'R-') + '..'.repeat(g - 2) + 'r.')},
  {id: 'deephouse', name: 'House', open: true, off: true, m: {
    '4/4': {o: ['..R-..R-..R-..o.', '..R..rR-..R..R8.', 'R..R..R...R..r8.', '..R-.r8-..R-.R..'], e: ['..R-..R-..R..5A.', '..R..RR-..8..RA.']},
    '3/4': {o: ['..R-..R-..o.', '..R..rR-..8.'], e: ['..R-..R..5A.']},
    '6/8': {o: ['..R-R-..R-o.', '..R-r...R-8.'], e: ['..R-R-..5-A.']},
    '12/8': {o: ['..R-R-..R-r...R-R-..R-8.', '..R-r...R-8...R-r...R-R.'], e: ['..R-R-..R-R...R-R-..5-A.']}},
    odd: (g, i, end) => (g > 3 ? (end ? '..R-'.repeat(g / 2 - 1) + '..A.' : '..R-' + '.rR-'.repeat(g / 2 - 1)) : '..' + (end ? 'R.'.repeat(g - 2) + 'A.' : 'R-' + 'r.'.repeat(g - 2)))},
  {id: 'techno', name: 'Techno', open: true, off: true, m: {
    '4/4': {o: ['.RrR.RrR.RrR.RrR', '..RR..RR..RR.rRR', '.RrR.RR7.RrR.RR8', '..R..rR...R..RR7'], e: ['.RrR.RrR.RrR.R7A', '..RR..RR..R7.RRA']},
    '3/4': {o: ['.RrR.RrR.RrR', '..RR..RR.rR7'], e: ['.RrR.RrR.R7A']},
    '6/8': {o: ['.RRrRR.RRrRR', '..RrR7..RrRR'], e: ['.RRrRR.RRR7A']},
    '12/8': {o: ['.RRrRR.RRrRR.RRrRR.RRrRR', '..RrR7..RrRR..RrR7..RrR8'], e: ['.RRrRR.RRrRR.RRrRR.RRR7A']}},
    odd: (g, i, end) => (g > 3 ? '.RrR'.repeat(g / 2 - 1) + (end ? '.R7A' : '.RrR') : '.R' + (end ? 'RR'.repeat(g - 2) + '7A' : 'rR'.repeat(g - 1)))},
  {id: 'trance', name: 'Trance', open: true, off: true, m: {
    '4/4': {o: ['..R..rR...R..rR.', '..RR..Rr..RR..R8', '..R8..R8..Rr..Ro', '..R-..R-..R-.rR-'], e: ['..R...R..rR..5.A', '..RR..RR..R8..5A']},
    '3/4': {o: ['..R..rR...R.', '..RR..Rr..R8'], e: ['..R...R..5.A']},
    '6/8': {o: ['..R.Rr..R.R.', '..R.R8..RrR8'], e: ['..R.R...R.5A']},
    '12/8': {o: ['..R.Rr..R.R...R.Rr..R.R.', '..R.R8..R.R8..RrR8..R.R8'], e: ['..R.R...R.R...R.R...R.5A']}},
    odd: (g, i, end) => (g > 3 ? '..R.'.repeat(g / 2 - 1) + (end ? '..5A' : '..Rr') : '..' + (end ? 'R.'.repeat(g - 2) + '5A' : 'R.'.repeat(g - 2) + 'Rr'))},
  {id: 'dnb', name: 'Drum & bass', ring: true, lead: true, m: {
    '4/4': {o: ['R---------R-------r---R---5---r-', 'R-----r---R-----', 'R--R--....r-8-..', 'R-----------r-R-----R---R-----q-'], e: ['R-----R---5---A-', 'R--R--8---5---A-']},
    '3/4': {o: ['R-----r-R---', 'R--R--..r-8-'], e: ['R-----5---A-']},
    '6/8': {o: ['R-----r-R---', 'R---R---r-8-'], e: ['R---R---5-A-']},
    '12/8': {o: ['R---------r-R-------5---', 'R---R-------r---R---8---'], e: ['R---R-------8---5-----A-']}},
    odd: (g, i, end) => (end ? '5-' + '--'.repeat(g - 2) + 'A-' : i === 0 ? 'R--R' + '-'.repeat(g * 2 - 4) : 'R-' + '--'.repeat(g - 2) + 'r-')},
  {id: 'garage2', name: 'UK garage', lead: true, off: true, m: {
    '4/4': {o: ['R..r..R-...R..8.', 'R.....R..r.R-...', 'R..R..r-..r8..R.', 'R..8..R....R-.r.'], e: ['R..R..5-...8..A.', 'R..8..R..R.5..A.']},
    '3/4': {o: ['R..r..R-..8.', 'R..R..r8..R.'], e: ['R..R..5-..A.']},
    '6/8': {o: ['R..R..r-8...', 'R...r.R..8..'], e: ['R..R..5-..A.']},
    '12/8': {o: ['R..R..r-8...R..R....8.r.', 'R...r.R..8..R...R....R..'], e: ['R..R..R-8...R..R..5-..A.']}},
    odd: (g, i, end) => (end ? '8.' + '..'.repeat(g - 2) + 'A.' : i % 2 ? '...R' + '.'.repeat(g * 2 - 4) : 'R..r' + '.'.repeat(g * 2 - 4))},
];
const BASS_SYNTH = Object.assign(Object.create(null), Object.fromEntries(BASS_SYNTHS.map(x => [x.id, x])));
const BASS_OPT = {r: 'R', q: '5', o: '8', a: 'A'};
function bassSynthEvents(slots, R, B, vel) {
  const st = BASS_SYNTH[B.style], mt = rMeterOf(R.meter), N = Math.round(mt.bar * 4), num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d), un = (x, d) => Math.max(0, Math.min(1, num(x, d)));
  const lo = Math.max(12, Math.min(108, Math.min(num(B.low, 28), num(B.high, 52)))), hi = Math.max(12, Math.min(108, Math.max(num(B.low, 28), num(B.high, 52))));
  const dens = un(B.density, 0.5), appr = un(B.approach, 0.5), octP = un(B.oct, 0.15), ghP = un(B.ghost, 0.15), hold = Math.min(1, 0.3 + 0.8 * un(B.gate, 0.85));
  const starts = []; let total = 0; slots.forEach(sl => { starts.push(total); total += sl.beats; });
  const slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-6) i++; return i; }, endOf = i => (i + 1 < starts.length ? starts[i + 1] : total);
  const after = R._after || null, keys = R._keys || [], bars = Math.ceil(total / mt.bar - 1e-9), r = hrand(((B.seed || 1) * 977 + 5) >>> 0); r(); r();
  const draw = (k, salt) => { const q = hrand((Math.imul(((+B.seed || 1) * 977 + 5) | 0, 0x9E3779B1) + k * 40503 + salt * 7919) >>> 0); q(); q(); return q(); };   // one number per step of the loop
  // the loop and its ending, a list of bars each
  const cut = p => Array.from({length: p.length / N}, (_, b) => p.slice(b * N, (b + 1) * N)), u1 = r(), u2 = r(), of = (l, u) => l[Math.floor(u * l.length)];
  const row = mt.odd ? null : st.m[Object.prototype.hasOwnProperty.call(st.m, R.meter) ? R.meter : '4/4'], gs = mt.odd ? mt.groups : null;   // (a meter nobody knows plays as 4/4, as everywhere)
  const odd = end => [gs.map((g, i) => st.odd(g, i, end && i === gs.length - 1)).join('')];
  const loop = row ? cut(of(row.o, u1)) : odd(false), tail = row ? cut(of(row.e, u2)) : odd(true);
  // when: [time, role, length, step of the loop]
  const opt = []; loop.concat(tail).forEach((b, i) => [...b].forEach((c, k) => { if (BASS_OPT[c]) opt.push(i * N + k); }));
  const rank = {}; opt.map(k => [k, draw(k, 1)]).sort((a, b) => a[1] - b[1]).forEach(([k], i) => { rank[k] = 0.15 + 0.75 * (i + 0.5) / opt.length; });   // the busier notes come in one by one, evenly over the slider
  let hits = [];
  for (let b = 0, on = null; b < bars; b++) {
    const end = bars > 1 && (b % 4 === 3 && b !== bars - 2 || b === bars - 1), i = end ? loop.length : b % loop.length, p = end ? tail[0] : loop[i];
    for (let k = 0; k < N; k++) {
      const c = p[k], cell = i * N + k, t = b * mt.bar + k * 0.25; if (t >= total - 1e-6) break;
      if (c === '-') { if (on) on.d += 0.25; continue; }
      if (c === '.') { on = null; continue; }
      if (BASS_OPT[c] && dens < rank[cell]) { if (on && on.d > 0.25) on.d += 0.25; else on = null; continue; }   // left out: a held note holds on, a short one stays short
      hits.push(on = {t, role: BASS_OPT[c] || c, d: 0.25, cell});
    }
  }
  if (R._fill && total >= mt.bar) {   // fill: the last beat runs in 16ths into what comes next
    const from = total - mt.beat; hits = hits.filter(h => h.t < from - 1e-6); hits.forEach(h => { h.d = Math.min(h.d, from - h.t); });
    for (let k = 0, n = Math.round(mt.beat * 4); k < n; k++) hits.push({t: from + k * 0.25, role: k === n - 1 ? 'A' : k === n - 2 ? '8' : 'R', d: 0.25, cell: 9000 + k, fill: true});
  }
  // chords: nothing rings into the next one, and every chord is heard on its root: on the change, or (open) with its first note after the kick
  slots.forEach((sl, i) => {
    const a = starts[i], z = endOf(i); let own = hits.filter(h => h.t >= a - 1e-6 && h.t < z - 1e-6); const held = hits.find(h => h.t < a - 1e-6 && h.t + h.d > a + 1e-6), rest = held ? held.t + held.d - a : 0;
    if (held) held.d = a - held.t;
    if (!own.length || own[0].t > a + (st.open && !held ? 0.75 : 0) + 1e-6) { const h = {t: a, role: 'R', d: 0, cell: Math.round((a % mt.bar) * 4)}, nx = own.length ? own[0].t : z; h.d = Math.min(nx - a, st.ring ? nx - a : Math.max(0.25, rest || 0.5)); hits.push(h); own = [h].concat(own); hits.sort((x, y) => x.t - y.t); }
    own[0].role = 'R'; own[0].first = true;
  });
  const place = (pc, near) => { let best = null; for (let p = lo - 12; p <= hi + 12; p++) if (_RE.mod12(p) === _RE.mod12(pc) && p >= lo && p <= hi) if (best == null || Math.abs(p - near) < Math.abs(best - near)) best = p; return best == null ? lo + _RE.mod12(pc - lo) : best; };
  const rootOf = ch => place(ch.bass != null ? ch.bass : ch.root, lo + 5), above = (p, pc) => { const q = p + (_RE.mod12(pc - p) || 12); return q > hi && q - 12 >= lo ? q - 12 : q > hi ? p : q; };
  const out = []; let prev = null;
  const put = (t, d, p, v) => { const f = t - Math.floor(t + 1e-9), sw = (R.swing || 0) > 0 && mt.beat === 1 ? (Math.abs(f - 0.5) < 1e-6 ? R.swing / 6 : Math.abs(f - 0.25) < 1e-6 || Math.abs(f - 0.75) < 1e-6 ? R.swing / 12 : 0) : 0; out.push([t + sw, Math.max(0.05, d - sw), p, Math.max(1, Math.min(127, Math.round(v))), 2]); };
  hits.forEach((h, k) => {
    const i = slotAt(h.t), ch = slots[i].ch, z = endOf(i), nh = hits[k + 1], nxt = i + 1 < slots.length ? slots[i + 1].ch : after, root = rootOf(ch), T = bassChordTones(ch), plain = !(ch.bass != null && _RE.mod12(ch.bass) !== _RE.mod12(ch.root));
    const last = !h.first && !!nxt && (!nh || nh.t >= z - 1e-6) && z - h.t <= 1 + 1e-6, to = nxt ? rootOf(nxt) : root;
    let role = h.role;
    if (role === 'A' ? !(last && to !== root && (h.fill || draw(h.cell, 2) < appr * 1.6)) : last && st.lead && to !== root && draw(h.cell, 2) < appr * 0.5) role = role === 'A' ? 'R' : 'A';
    if (role === 'R' && !h.first && !_RE.accentAt(R.meter, h.t) && draw(h.cell, 3) < octP * 0.7) role = '8';
    let p = root;
    if (role === '5') p = above(root, T.fifthPc);
    else if (role === '8') p = root + 12 <= hi ? root + 12 : root - 12 >= lo ? root - 12 : root;
    else if (role === '7') { const has = plain && (_RE.chordIv(ch).some(x => x % 12 === 10) || !_RE.chordIv(ch).some(x => x % 12 === 11) && keys[i] && _RE.scalePcs(keys[i]).some(x => _RE.mod12(x) === _RE.mod12(root + 10))); p = !has ? root : root - 2 >= lo ? root - 2 : root + 10 <= hi ? root + 10 : root; }
    else if (role === 'A') {   // into the next root: from below by a half step, from above by the step of the scale
      const sc = new Set(keys[i] ? _RE.scalePcs(keys[i]).map(_RE.mod12) : _RE.chordPcs(nxt)), up = to - 1, dn = [to + 1, to + 2].find(x => sc.has(_RE.mod12(x))) || to + 1, l = ((prev == null ? root : prev) > to ? [dn, up] : [up, dn]).filter(x => x >= lo && x <= hi && x !== prev);
      p = l.length ? l[0] : root;
    }
    const gap = (nh ? nh.t : total) - h.t, d = Math.min((st.ring && h.d > 0.25 ? Math.max(h.d, Math.min(gap, h.d + 0.25)) : h.d) * hold, z - h.t - 0.01, gap - 0.02), hard = h.first || (st.off && mt.beat === 1 ? Math.abs(h.t % 1 - 0.5) < 1e-6 : _RE.accentAt(R.meter, h.t));
    const kick = t => { const q = (t % mt.bar) / mt.beat; return mt.beat < 1 ? _RE.accentAt(R.meter, t) : Math.abs(q - Math.round(q)) < 1e-6; };
    const gh = nh && nh.t < z - 1e-6 && gap >= 0.5 - 1e-6 && !h.fill && !(st.open && kick(nh.t - 0.25)) && draw(nh.cell, 4) < ghP;   // a soft short note right before the next one
    put(h.t, gh ? Math.min(d, gap - 0.27) : d, p, (vel || 100) + (hard ? 8 : -6));
    if (gh) put(nh.t - 0.25, 0.12, role === 'A' ? root : p, (vel || 100) * 0.45);
    prev = p;
  });
  return bassLocks(out, B, R, mt, total);
}
function bassLineEvents(slots, voicings, R, vel) {
  const B = Object.assign({}, BASS_DEFAULTS, R.bassGen), r = hrand((B.seed || 1) * 977 + 5), mt = rMeterOf(R.meter);
  const lo = Math.min(B.low, B.high), hi = Math.max(B.low, B.high);
  const starts = []; let total = 0; slots.forEach(sl => { starts.push(total); total += sl.beats; });
  if (!slots.length) return [];
  if (bassMine(B, R.meter)) return bassRiffEvents(slots, R, B, vel, R._bpm);   // your own riff: what you painted, nothing else
  if (B.kind === 'player') return bassLocks(bassPlayerEvents(slots, R, B, vel, R._heard || [], R._bpm), B, R, mt, total);
  if (B.rsrc === 'grid') { const G = _RM.SG.norm(B.grid, R.meter, 'bass'); return bassLocks(bassGridEvents(slots, R, B, vel, G), B, R, mt, total, G.g === '16'); }
  if (BASS_SYNTH[B.style] && !(B.follow && Array.isArray(R._chordHits) && R._chordHits.length)) return bassSynthEvents(slots, R, B, vel);   // (following the chords' rhythm, the style has no say)
  const slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-6) i++; return i; };
  const nextChange = t => { const i = slotAt(t); return i + 1 < starts.length ? starts[i + 1] : total; };
  // hits over the whole progression
  let hits = [];
  const after = R._after || null;   // the chord that follows the end (loop start, next pass or next section)
  if (B.follow && Array.isArray(R._chordHits) && R._chordHits.length) {   // play where the chords play
    const cyc = ['R', '5', 'R', '8', 'C'];
    R._chordHits.forEach((t, k) => { if (t < total - 1e-6) hits.push({t, role: cyc[k % cyc.length]}); });
  } else for (let b = 0; b * mt.bar < total - 1e-6; b++) bassBar(B.style, mt, R.meter, r, B.density).forEach(h => { const t = b * mt.bar + h.t; if (t < total - 1e-6) hits.push({t, role: h.role, d: h.d}); });
  if (R._fill && total >= mt.bar) {   // fill: the last half bar walks up (8ths, 16ths in the last beat) into what comes next
    const from = total - Math.max(1, mt.bar / 2);
    hits = hits.filter(h => h.t < from - 1e-6 || starts.some(st => Math.abs(st - h.t) < 1e-6));
    for (let t = from; t < total - 1e-6; t += (mt.beat === 1 && t >= total - 1 - 1e-6) ? 0.25 : 0.5) if (!hits.some(h => Math.abs(h.t - t) < 1e-6)) hits.push({t, role: 'W'});
  }
  // every chord change gets a note on it (except styles that leave the "one" open on purpose)
  if (!['reggae', 'tumbao'].includes(B.style)) starts.forEach(st => { const near = hits.find(h => Math.abs(h.t - st) < 0.05) || (B.follow && (R.swing || 0) > 0 && mt.beat === 1 ? hits.find(h => h.t > st && h.t - st < 0.18) : null); if (near) near.t = st; else hits.push({t: st, role: 'R'}); });
  hits.sort((a, b) => a.t - b.t);
  // a chord change always lands on its root (walking lines start on it too); only an anticipation 'N' is left alone
  hits = hits.filter((h, k) => !(k > 0 && Math.abs(h.t - hits[k - 1].t) < 1e-6));   // one note per time
  hits.forEach(h => { if (Math.abs(h.t - starts[slotAt(h.t)]) < 1e-6 && h.role !== 'N') { h.role = h.role === 'W' ? 'W' : 'R'; if (h.d != null && h.d < 0.2) h.d = null; } });
  // 3: lead-ins only make sense right before a chord change; elsewhere they become chord notes
  hits.forEach(h => { if ((h.role === 'A' || h.role === 'N') && (nextChange(h.t) - h.t > 1 + 1e-6 || (nextChange(h.t) >= total - 1e-6 && !after))) h.role = h.role === 'N' ? '5' : (r() < 0.5 ? '5' : 'R'); });
  // approach notes: the last hit before a chord change (within a beat) leads into the next root
  if (B.style !== 'walk') hits.forEach((h, k) => {
    const nc = nextChange(h.t), nh = hits[k + 1];
    if ((nc < total || after) && nc - h.t <= 1 + 1e-6 && (!nh || nh.t >= nc - 1e-6) && Math.abs(h.t - starts[slotAt(h.t)]) > 1e-6 && h.role !== 'N' && h.role !== 'W' && r() < B.approach) h.role = 'A';
  });
  const keys = R._keys || [];
  const place = (pc, near) => { let best = null; for (let p = lo - 12; p <= hi + 12; p++) if (_RE.mod12(p) === _RE.mod12(pc) && p >= lo - 2 && p <= hi + 2) if (best == null || Math.abs(p - near) < Math.abs(best - near)) best = p; return best == null ? lo + _RE.mod12(pc - lo) : best; };
  const out = []; let prev = null;
  hits.forEach((h, k) => {
    const i = slotAt(h.t), ch = slots[i].ch, rootPc = ch.bass != null ? ch.bass : ch.root;
    const cpcs = _RE.chordPcs(ch), key = keys[i], scale = key ? new Set(_RE.scalePcs(key)) : new Set(cpcs);
    const anchor = lo + 5;   // roots stay in the low register; octave jumps don't drag the line upward
    const rootP = place(rootPc, anchor);
    const nc = nextChange(h.t), ni = nc < total ? slotAt(nc) : -1;
    const nxt = ni >= 0 ? slots[ni].ch : after, hasNext = !!nxt;   // at the end: whatever comes next
    const nextRoot = hasNext ? place(nxt.bass != null ? nxt.bass : nxt.root, anchor) : rootP;
    const third = _RE.chordIv(ch).map(x => x % 12).find(x => x === 3 || x === 4);
    let p;
    switch (h.role) {
      case '5': p = rootP + 7 <= hi ? rootP + 7 : (rootP - 5 >= lo ? rootP - 5 : rootP + 7); break;
      case '8': p = rootP + 12 <= hi + 7 ? rootP + 12 : rootP; break;
      case '3': p = rootP + (third != null ? third : 7); break;
      case 'C': { const c = cpcs.map(pc => place(pc, rootP + 5)); p = c[Math.floor(r() * c.length)]; break; }
      case 'N': p = nextRoot; break;
      case 'g': p = prev == null ? rootP : prev; break;
      case 'A': p = hasNext ? (r() < 0.6 ? nextRoot + (r() < 0.5 ? -1 : 1) : (() => { const dir = (prev == null ? rootP : prev) <= nextRoot ? -1 : 1; let q = nextRoot + dir; while (!scale.has(_RE.mod12(q)) && Math.abs(q - nextRoot) < 3) q += dir; return q; })()) : rootP + 7; break;
      case 'W': {
        if (Math.abs(h.t - starts[i]) < 1e-6 || prev == null) { p = rootP; break; }
        const isLast = !hits[k + 1] || hits[k + 1].t >= nc - 1e-6;
        if (isLast && hasNext) { p = nextRoot + (r() < 0.5 ? -1 : 1); break; }
        const target = hasNext ? nextRoot : rootP, dir = target > prev ? 1 : target < prev ? -1 : (r() < 0.5 ? 1 : -1);
        let q = prev + dir; while (!scale.has(_RE.mod12(q)) && Math.abs(q - prev) < 3) q += dir;
        if (Math.abs(h.t - Math.round(h.t)) < 1e-6 && r() < 0.5) {   // strong beats may land on a chord tone, still heading for the target
          const ct = cpcs.map(pc => place(pc, q)).filter(x => x !== prev && Math.sign(x - prev) === dir && Math.abs(x - prev) <= 4).sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev));
          if (ct.length) q = ct[0];
        }
        p = q; break;
      }
      default: p = rootP;
    }
    // octave jumps (not on the chord's first note, not ghosts / approaches)
    let jumped = false;
    if (k > 0 && B.style !== 'octave' && ['R', '5', 'C'].includes(h.role) && Math.abs(h.t - starts[i]) > 1e-6 && r() < B.oct && p + 12 <= hi) { p += 12; jumped = true; }
    while (p > hi && p - 12 >= lo - 0) p -= 12;   // fold into the range (an octave lower / higher keeps the note name)
    while (p < lo && p + 12 <= hi) p += 12;
    const nh = hits[k + 1], gap = (nh ? nh.t : total) - h.t;
    let d = h.d != null ? h.d : gap;
    d = Math.min(d, nc - h.t, gap - 0.02);   // never ring into the next chord or the next bass note
    d = h.role === 'g' ? Math.min(0.12, d) : Math.max(0.06, d * (h.d != null ? 0.97 : B.gate));
    const strong = _RE.accentAt(R.meter, h.t);
    let v = (vel || 100) + (strong ? 10 : -6);
    if (h.role === 'g') v = Math.round((vel || 100) * 0.45);
    let t = h.t;
    if ((R.swing || 0) > 0 && mt.beat === 1) { const f = t - Math.floor(t + 1e-9); if (Math.abs(f - 0.5) < 1e-6) t += R.swing / 6; else if (Math.abs(f - 0.25) < 1e-6 || Math.abs(f - 0.75) < 1e-6) t += R.swing / 12; }
    out.push([t, Math.max(0.05, d - (t - h.t)), p, Math.max(1, Math.min(127, Math.round(v))), 2]);
    if (h.role !== 'g') prev = jumped ? p - 12 : p;
    // ghost notes: a muted repeat a 16th later when there's room
    if (h.role !== 'g' && B.ghost > 0 && gap >= 0.5 - 1e-6 && mt.beat !== 1.5 && h.t + 0.25 < nc - 0.05 && r() < B.ghost) {
      const main = out[out.length - 1]; main[1] = Math.min(main[1], h.t + 0.23 - main[0]);
      out.push([h.t + 0.25, 0.1, p, Math.round((vel || 100) * 0.42), 2]);
    }
  });
  return bassLocks(out, B, R, mt, total);
}
// locked bars keep their stored notes
function bassLocks(out, B, R, mt, total, canSwing) {
  const L = B.locks || {}, lockedBars = Object.keys(L).map(Number).filter(b => Array.isArray(L[b]) && b * mt.bar < total - 1e-6);
  if (lockedBars.length) {
    const barOf = t => Math.floor(t / mt.bar + 1e-9);
    const kept = out.filter(e => !lockedBars.includes(barOf(e[0])));
    kept.forEach(e => { const nb = barOf(e[0]) + 1; if (lockedBars.includes(nb) && e[0] + e[1] > nb * mt.bar) e[1] = Math.max(0.05, nb * mt.bar - e[0] - 0.01); });
    const swingOf = t => { if (!(canSwing !== false && (R.swing || 0) > 0 && mt.beat === 1)) return 0; const f = t - Math.floor(t + 1e-9); return Math.abs(f - 0.5) < 1e-6 ? R.swing / 6 : (Math.abs(f - 0.25) < 1e-6 || Math.abs(f - 0.75) < 1e-6) ? R.swing / 12 : 0; };
    lockedBars.forEach(b => L[b].forEach(e => { const t0 = b * mt.bar + e[0]; if (t0 < total - 1e-6) { const sw = swingOf(t0); kept.push([t0 + sw, Math.max(0.05, Math.min(e[1], total - t0) - sw), e[2], e[3], 2].concat(bassMark(e[4]) ? [e[4]] : [])); } }));   // same swing as the rest
    kept.sort((a, b) => a[0] - b[0]);
    kept.forEach((e, k) => { const n = kept[k + 1]; if (n && e[0] + e[1] > n[0] - 0.01) e[1] = Math.max(0.05, n[0] - e[0] - 0.02); });   // nothing rings over the next note
    return kept;
  }
  return out;
}
/* ------------------------------------------------------------------ bass on a rhythm grid (bassGen.rsrc === 'grid')
   The grid (see melody.js) says when the bass plays; each hit's role says which note, and it is worked out per chord at play time:
     R  root = the chord's bass note: the slash bass or the inversion's bass note when there is one, else the chord root
     5  the chord's own fifth (♭5 of a diminished chord, ♯5 of an augmented one), counted from the real root even under a slash bass
     3  the chord's third (the 4th or 2nd of a sus chord, the fifth of a power chord)
        — a 5 or 3 that is the bass note already (C/G, C/E) gives the chord's real root instead, so the step still adds another chord tone
     8  the bass note an octave up
     A  approach: only as the last note before a chord change; a half step below the next chord's bass note when the line comes from
        below (or from the same note), the scale step above it when the line comes from above. Anywhere else an A plays the fifth
        (the root when it is the first note of its chord).
     a  Auto: the first note of each chord is its root; the last note within a beat of a chord change may approach it (Approach
        slider); the rest are roots, fifths, octaves (Octave jumps slider) and now and then a third. Seeded per step, so editing
        one step never changes what the others play, and 🎲 changes Auto steps only.
   A tie that runs over a chord change is struck again on the change with the same role on the new chord (Auto and Approach: its
   root) — unless that is the same pitch, which simply keeps sounding. The grid is the whole rhythm: no note is added on chord changes, no ghosts, no fills. */
function bassChordTones(ch) {
  const iv = _RE.chordIv(ch).map(x => _RE.mod12(x)), has = x => iv.includes(x);
  const fifth = has(7) ? 7 : has(6) ? 6 : has(8) ? 8 : 7;
  const third = has(4) ? 4 : has(3) ? 3 : has(5) ? 5 : has(2) ? 2 : fifth;
  const bassPc = _RE.mod12(ch.bass != null ? ch.bass : ch.root);
  const tone = x => { const pc = _RE.mod12(ch.root + x); return pc === bassPc ? _RE.mod12(ch.root) : pc; };
  return {bassPc, fifthPc: tone(fifth), thirdPc: tone(third)};
}
function bassGridEvents(slots, R, B, vel, G) {
  const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
  const rng = x => Math.max(12, Math.min(108, Math.round(x)));
  const lo = rng(Math.min(num(B.low, 28), num(B.high, 52))), hi = rng(Math.max(num(B.low, 28), num(B.high, 52))), mt = rMeterOf(R.meter);
  const starts = []; let total = 0; slots.forEach(sl => { starts.push(total); total += sl.beats; });
  const slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-6) i++; return i; };
  const after = R._after || null, keys = R._keys || [];
  const place = (pc, near) => { let best = null; for (let p = lo - 12; p <= hi + 12; p++) if (_RE.mod12(p) === _RE.mod12(pc) && p >= lo - 2 && p <= hi + 2) if (best == null || Math.abs(p - near) < Math.abs(best - near)) best = p; return best == null ? lo + _RE.mod12(pc - lo) : best; };
  const anchor = lo + 5;
  const above = (rootP, pc) => { let p = rootP + (_RE.mod12(pc - rootP) || 12); if (p > hi && p - 12 >= lo) p -= 12; return p; };
  const fold = p => { while (p > hi && p - 12 >= lo) p -= 12; while (p < lo && p + 12 <= hi) p += 12; return p; };
  const rootOf = ch => fold(place(ch.bass != null ? ch.bass : ch.root, anchor));   // where a chord's bass note sits: low in the range
  const cells = _RM.SG.cells(G, total), gate = Math.max(0.05, Math.min(1, num(B.gate, 0.85))), base = vel || 100, appr = Math.max(0, Math.min(1, num(B.approach, 0.5))), octP = Math.max(0, Math.min(1, num(B.oct, 0)));
  const out = []; let prev = null, lastSlot = -1;
  // the pitch of one role on one chord; nxt = the chord an approach leads into (null: none)
  const pitch = (role, ch, si, nxt) => {
    const rootP = rootOf(ch), T = bassChordTones(ch);
    switch (role) {
      case '5': return fold(above(rootP, T.fifthPc));
      case '3': return fold(above(rootP, T.thirdPc));
      case '8': return rootP + 12 <= hi + 7 ? rootP + 12 : rootP;
      case 'A': {
        if (!nxt) return fold(above(rootP, T.fifthPc));
        const tgt = rootOf(nxt), from = prev == null ? rootP : prev;
        const scale = new Set(keys[si] ? _RE.scalePcs(keys[si]) : _RE.chordPcs(nxt));
        const up = tgt - 1, down = scale.has(_RE.mod12(tgt + 1)) ? tgt + 1 : scale.has(_RE.mod12(tgt + 2)) ? tgt + 2 : tgt + 1;
        let c = from > tgt ? [down, up] : [up, down];
        if (c.some(p => p >= lo && p <= hi)) c = c.filter(p => p >= lo && p <= hi);   // inside the range if either side is
        return c.find(p => p !== prev) != null ? c.find(p => p !== prev) : c[0];   // not the note just played: come from the other side
      }
      default: return rootP;
    }
  };
  cells.forEach((c, ci) => {
    const si = slotAt(c.t), ch = slots[si].ch, end = c.t + c.dur;
    const nc = si + 1 < starts.length ? starts[si + 1] : total, nxtCh = si + 1 < slots.length ? slots[si + 1].ch : after;
    const nh = cells[ci + 1], leads = !!nxtCh && (!nh || nh.t >= nc - 1e-6) && Math.abs(c.t - starts[si]) > 1e-6;   // the last note before the change
    let role = c.role;
    if (role === 'a') {
      const rr = hrand((Math.imul(((+B.seed || 1) * 977 + 5) | 0, 0x9E3779B1) + c.k * 40503) >>> 0); rr(); rr();
      const u1 = rr(), u2 = rr(), u3 = rr();
      if (si !== lastSlot) role = 'R';
      else if (leads && nc - c.t <= 1 + 1e-6 && u1 < appr) role = 'A';
      else if (c.acc || _RE.accentAt(R.meter, c.t)) role = u2 < 0.7 ? 'R' : u2 < 0.92 ? '5' : '8';
      else role = u3 < octP ? '8' : u2 < 0.55 ? 'R' : u2 < 0.87 ? '5' : '3';
    }
    if (role === 'A' && !leads) role = Math.abs(c.t - starts[si]) < 1e-6 ? 'R' : '5';
    lastSlot = si;
    let p = pitch(role, ch, si, nxtCh);
    // pieces: the note itself, and one more for each chord change a tie carries it over (when the pitch has to change)
    const pieces = [[c.t, p, false]];
    for (let j = si + 1; j < slots.length && starts[j] < end - 1e-6; j++) {
      const q = pitch(role === 'A' || c.role === 'a' ? 'R' : role, slots[j].ch, j, null);
      if (q !== pieces[pieces.length - 1][1]) pieces.push([starts[j], q, true]);
      lastSlot = j;
    }
    pieces.forEach((pc, k) => {
      const t0 = pc[0], t1 = k + 1 < pieces.length ? pieces[k + 1][0] : end, last = k === pieces.length - 1;
      let d = last ? (t1 - t0) * (c.ties || pieces.length > 1 ? Math.max(gate, 0.95) : gate) : t1 - t0 - 0.01;
      let t = t0;
      if (G.g === '16' && (R.swing || 0) > 0 && mt.beat === 1) { const f = t - Math.floor(t + 1e-9); const sh = Math.abs(f - 0.5) < 1e-6 ? R.swing / 6 : (Math.abs(f - 0.25) < 1e-6 || Math.abs(f - 0.75) < 1e-6) ? R.swing / 12 : 0; t += sh; d -= sh; }
      out.push([t, Math.max(0.05, Math.min(d, total - t - 0.005)), Math.max(0, Math.min(127, pc[1])), Math.max(1, Math.min(127, Math.round(base + (pc[2] ? -8 : c.acc ? 12 : -4)))), 2]);
      prev = pc[1];
    });
  });
  return out;
}
/* ------------------------------------------------------------------ bass guitar: a player (bassGen.kind === 'player')
   It listens to the other part (the guitar's riff, or the chords / piano), and for each phrase of four bars takes one way of playing:
     lock    the riff's rhythm and its notes    fat   long notes or a steady pulse on the root, whatever the guitar mutes or leaves out
     groove  a pattern of its own               The feel is a row of data: which way for which kind of bar, and the details.
   bassGen.play auto | lock | fat | groove, bassGen.feel auto | an id below. Nothing here is used, or stored, while the kind is not 'player'.
   All positions are straight ones: swing goes on at the end, Push and locks after that, as with every bass line.
   Bars: line a moving single-note riff · chug dense, muted, on one note · stabs few hits with gaps · wall long chords, tremolo · strum dense chords · chop short off-beat hits, scratches
   pulse (Fat) and its busier step: bar, half, beat, 8th · end: what the last bar of a phrase does (lock onto the riff, lead into the next chord, hold)
   fast: the shortest distance in ms it still doubles: straight 16ths, and the short pairs of a gallop */
// sixth element of a bass note: what a bass plugin with keys plays differently. Any other sound gets the short soft note as it is
const BASS_GHOST = 2, BASS_DEAD = 3, BASS_SLAP = 4, BASS_POP = 5,
  BASS_SLIDE = 6, BASS_HAM = 7, BASS_PULL = 8, BASS_FALL = 9, BASS_HARM = 10, BASS_MUTE = 11, bassMark = x => Number.isInteger(x) && x >= BASS_GHOST && x <= BASS_MUTE;   // 6 to 11 only from a riff of your own. 6, 7, 8 mark the second note, the one slid, hammered or pulled to
const BASS_PLAYS = [['auto', 'Auto'], ['lock', 'Lock'], ['fat', 'Fat and long'], ['groove', 'Groove around it'], ['riff', 'Own riff']];
const BASS_FEELS = [
  {id: 'rock', name: 'Rock', line: 'lock', chug: 'fat', stabs: 'lock', wall: 'fat', strum: 'fat', chop: 'groove', pulse: '8th', tpl: 'groove', end: 'lock', fast: [110, 85], ghost: 0.3, dead: 0.15, step: 0.7},
  {id: 'metal', name: 'Metal', line: 'lock', chug: 'lock', stabs: 'lock', wall: 'fat', strum: 'lock', chop: 'lock', pulse: '8th', tpl: 'groove', end: 'lock', fast: [90, 70], ghost: 0, dead: 0},
  {id: 'pop', name: 'Pop', line: 'lock', chug: 'fat', stabs: 'groove', wall: 'groove', strum: 'groove', chop: 'groove', pulse: 'beat', tpl: 'groove', end: 'lead', fast: [120, 100], ghost: 0.5, dead: 0.12, step: 0.5},
  {id: 'funk', name: 'Funk', line: 'lock', chug: 'groove', stabs: 'groove', wall: 'groove', strum: 'groove', chop: 'groove', pulse: 'beat', tpl: 'funk', end: 'lead', fast: [110, 90], ghost: 1, dead: 0.35, slap: true},
  {id: 'reggae', name: 'Reggae', line: 'groove', chug: 'groove', stabs: 'groove', wall: 'groove', strum: 'groove', chop: 'groove', pulse: 'half', tpl: 'reggae', end: 'hold', fast: [120, 100], ghost: 0, dead: 0, open: true},
  {id: 'ballad', name: 'Ballad', line: 'fat', chug: 'fat', stabs: 'fat', wall: 'fat', strum: 'fat', chop: 'fat', pulse: 'bar', tpl: 'root5', end: 'lead', fast: [120, 100], ghost: 0, dead: 0},
  // set: the bass has a part of its own there, which does not look for gaps: the seed picks the pattern
  // step (Fat): how often the last note before a new chord is a step of the key on the way to it, at Approach 100 %
  {id: 'disco', name: 'Disco / House', line: 'lock', chug: 'groove', stabs: 'groove', wall: 'groove', strum: 'groove', chop: 'groove', pulse: '8th', tpl: 'disco', end: 'lead', fast: [110, 90], ghost: 0, dead: 0},
  {id: 'soul', name: 'Soul / R&B', line: 'lock', chug: 'groove', stabs: 'groove', wall: 'groove', strum: 'groove', chop: 'groove', pulse: 'beat', tpl: 'soul', end: 'lead', fast: [120, 100], ghost: 0.7, dead: 0.2},
  {id: 'blues', name: 'Blues', line: 'lock', chug: 'groove', stabs: 'groove', wall: 'groove', strum: 'groove', chop: 'groove', pulse: 'beat', tpl: 'blues', end: 'lead', fast: [120, 100], ghost: 0.2, dead: 0},
  {id: 'jazz', name: 'Jazz', line: 'groove', chug: 'groove', stabs: 'groove', wall: 'groove', strum: 'groove', chop: 'groove', pulse: 'half', tpl: 'walk', end: 'lead', fast: [120, 100], ghost: 0, dead: 0},
  {id: 'latin', name: 'Latin', line: 'lock', chug: 'groove', stabs: 'groove', wall: 'groove', strum: 'groove', chop: 'groove', pulse: 'half', tpl: 'latin', set: true, end: 'lead', fast: [120, 100], ghost: 0, dead: 0},
  {id: 'country', name: 'Country', line: 'lock', chug: 'groove', stabs: 'lock', wall: 'groove', strum: 'groove', chop: 'groove', pulse: 'half', tpl: 'country', set: true, end: 'lead', fast: [120, 100], ghost: 0, dead: 0}];
// the player's own groove patterns, beside those of the bass line (BASS_TPL); letters as in bassBar. A meter that is not here gets bassBar's
/* W a walking note (walkNote) · N the root of the next chord, played early, where the pattern leaves the next one open · U A two steps of the key up or down into the next chord.
   A pattern that begins with a rest leaves the one empty */
const BASS_PTPL = {
  walk: {'4/4': ['W-------W-------', 'W...W...W...W...', 'W...W.g.W...W...', 'W...W...W...W.g.', 'W...W.g.W...W.g.'], '3/4': ['W-------W---', 'W...W...W...', 'W...W.g.W...', 'W...W...W.g.', 'W.g.W...W.g.']},
  latin: {'4/4': ['R-----5-8-----5-', 'R-----R-5-----5-', 'R-----5-5-----A-', 'R-----5-----8---', 'R-----5-8---A---', '......5.....N---', '......5.8...N---', '...5..5.....N---'], '3/4': ['R-----5-8---', 'R-----5---A-', 'R---5---5-A-'], '6/8': ['R-----5-8---', 'R---5-8---A-', 'R-----5---A-']},
  country: {'4/4': ['R-------5-------', 'R-------U---A---', 'R-----R-5-------', 'R---5---U---A---', 'R-------U---A---', 'R-----R-U---A---'], '3/4': ['R-------5---', 'R---5---5---', 'R---U---A---'], '6/8': ['R-----5-----', 'R-----U---A-', 'R---R-5-----'], '12/8': ['R-----5-----R-----5-----', 'R-----5-----U-----A-----', 'R---R-5-----R---R-5-----']},
  groove: {'4/4': BASS_TPL.groove.concat(['R.....R.R...5.A.', 'R...R..R..R...A.', 'R..R..R...5...A.', 'R-----R-..5.R.A.', 'R.R...5.R.R...A.', 'R-----..R-----A.', 'R...5.R...R.5.A.', 'R..R.R....R.R.A.', 'R.......R.R.5.A.']),
    '3/4': ['R...5...R.A.', 'R-----R...A.', 'R..R..5...A.', 'R...R.5...A.'], '6/8': ['R-----5---A-', 'R---R-R---A-', 'R-----R-5-A-', 'R---R-5---A-'], '12/8': ['R-----5-----R---5-8---A-', 'R---R-R-----5---R-R---A-', 'R-----R---R-5-----R---A-']},
  funk: {'4/4': BASS_TPL.funk.concat(['R..g..R.g.8R..A.', 'R.R.g..R..g5..8.', 'R..R.g8...R.g.A.', 'R...g.8R..gR..A.', 'Rg..R..8.gR.5.A.', 'R.gR..g.R..8..gA'])},
  disco: {'4/4': ['R.8.R.8.R.8.R.A.', 'R..R..8.R..R8.A.', 'R.8...R.8...5.A.', 'R.R.8.R.R.8.5.A.', 'R...8.R...8.R.A.'], '3/4': ['R.8.R.8.R.A.', 'R..R..8.5.A.', 'R...8.R.8.A.']},
  soul: {'4/4': ['R...R.3.5...R.A.', 'R..R..5...5.R.A.', 'R..g..R.5..g..A.', 'R...5.R.8...5.A.', 'R.R...3...5.R.A.'], '3/4': ['R..R..5...A.', 'R...R.3.5.A.', 'R..g..R.5.A.']},
  blues: {'4/4': ['R...3...5...A...', 'R.R.3.3.5.5.A.A.', 'R...5...R.5.A...', 'R...R.3.5...A...', 'R...5...8...A...'], '3/4': ['R...3...A...', 'R.R.5.5.A.A.', 'R...5...A...']}};
/* Own riff: the bass leads. One bar, or two; 16ths (3/4 takes the first three beats). R 3 5 the chord's notes, 8 the octave, 2 4 6 7 steps of the key above the root, b the step below it,
   A leads into the next chord · - held · . rest · g ghost. end: the last two beats of a phrase. All written for ChordWorks, simple first */
const BASS_RIFFS = {
  rock: {bars: ['R-------5---7---', 'R-----R-5-----7-', 'R---7-R-----5-7-', 'R---R-R---5-7-8-', 'R-R---R-4-5---7-', 'R--R--R-5-5-7-5-', 'R-R-3-4-5---4-3-', 'R-R-8-R-R-7-5-R-', 'R-R-R-R-R-R-5-7-', 'R-----R-5-----7- 8-----7-5---4---', 'R--R--R---3-4--- R--R--R---4-3-R-', 'R-R-R-R-3-3-4-4- R-R-R-R-7-7-5-5-'],
    end: ['5-5-7-7-', '4-3-R-A-', '5---A---', '8-7-5-A-', 'R-R-b-A-', '3-4-5-A-']},
  metal: {bars: ['R-------3---2---', 'R-----R-----2-3-', 'R---R-R-3---2---', 'R-R-R-R-2-R-R-R-', 'R-R-5-R-R-4-R-3-', 'R-R-2-R-R-3-R-2-', 'R-RRR-R-3-R-2-R-', 'RRR-RRR-RRR-3-2-', 'R-RRR-RRR-RR3-2-', 'R-R-R-R-R-R-3-2- R-R-R-R-R-R-b-R-', 'R-RRR-RRR-RRR-R- 3-333-333-2-222-'],
    end: ['3-3-2-2-', 'R-R-b-b-', '3-2-b-A-', '5-4-3-2-', 'R---A---']},
  pop: {bars: ['R-------5-------', 'R-----R-5---8---', 'R-----5-6---5---', 'R-----5-R---3-5-', 'R---3---5-6-5---', 'R--R----R--R5-6-', 'R--8--R---5-6-5-', 'R--R--R-5--5--6-', 'R-R---R-5-6-8---', 'R-----R-3---5--- R-----R-5---3-2-'],
    end: ['5-6-5-A-', '3-2-b-A-', '5---A---', '6-5-3-A-', 'R---3-A-']},
  funk: {bars: ['R-......8-..g.7.', 'R-....R.5-......', 'R-..g.R.8.......', 'R-..g.8.R.g.7.5.', 'R.R.g.7.8...g.5-', 'RR..g.8...7.5.7.', 'R..R..8.g.R.7-5-', 'R-.g..R.8.g.7-8-', 'R-.R.g5.7-.8.g..', 'R.g.R.8.7.5.g.7.', 'R.RR..8.R.R.7.5.', 'R.R.8.RR..7.5.R.', 'R-..g.R.8.g.7.8. R-..g.R.5.7.g.b.', 'R...g.R.7.8...g. R...g.R.5.4.3.b.'],
    end: ['7.8.g.A.', '5.7.8-A.', '8.7.5.A.', 'R.g.b.A.', '4.3.R.A.']},
  reggae: {bars: ['....R-----------', 'R-------....5---', '....R-------5---', '....R---3---5---', 'R-R-....5-5-....', 'R---..3-5-..R---', '..R-R-..5---3---', '....R-R---5-R---', '..5-R---..5-R---', '....R---..5-3-R-', 'R-----..3-5-6-5-', 'R-R-3-5-..5-3-5-', 'R-..R-3-5-..3-R-', 'R---3-5---..5-3- R-------........'],
    end: ['R-------', '5---3---', '3-2-R---', '5-----..', '....5-A-']},
  ballad: {bars: ['R---------------', 'R-----------5-6-', 'R-------5-----3-', 'R-------3---5---', 'R-------5---8---', 'R-----5-8-------', 'R-----2-3---5---', 'R---5---8---5---', 'R-----------5--- R-------6---5---'],
    end: ['5-----A-', '5---3---', '3---A---', '6---5---', '8-------']},
  disco: {bars: ['..R-..R-..R-..R-', '..R-..8-..R-..5-', 'R-..R-8-..R-7-8-', 'R--R--R---5-7-8-', 'R-8-..R-8-..7-5-', 'R..R..8-R..R8-7-', 'R-R-8-R-R-7-8-5-', 'R-8-R-8-5-8-7-8-', 'R-8-R-8-R-8-R-8-', 'R-8-R-8-R-8-7-8- 5-8-5-8-6-8-7-8-'],
    end: ['7-8-5-A-', 'R-8-A-8-', '5-5-7-7-', '8-7-5-A-', 'R-8-b-8-']},
  soul: {bars: ['R--R----5---6---', 'R-..R-3-5---....', 'R-R-..R-5-..3-5-', 'R-..R-3-5-..5-6-', 'R-..5-6-8-..6-5-', 'R-.R..5-8-..6-5-', 'R---g.R-3-4-5-..', 'R--R..5-6-5-3-R-', 'R--g..R-5--g6-5-', 'R--R-5-6-8-.6-5-', 'R-..R-..3-4-5--- R-..R-..6-5-3-2-'],
    end: ['6-5-3-A-', '5-6-8-A-', '3-2-R-A-', 'R-..5-A-', '3-4-5-A-']},
  blues: {bars: ['R-------5---6---', 'R---3---5---6---', 'R---5---6---5---', '8---6---5---3---', 'R-----R-3---5---', 'R---3-4-5---8---', 'R-..R-..3-5-6-5-', 'R-R-3-3-5-5-6-5-', 'R-R-5-5-6-6-5-5-', 'R-3-5-6-8-6-5-3-', 'R---3---5---6--- 8---6---5---3---'],
    end: ['5---A---', 'R---b-A-', '3-2-R-A-', '6-5-3-A-', '5-5-3-A-']},
  jazz: {bars: ['R-------3-------', 'R---2---3---5---', 'R---3---5---8---', 'R---5---3---2---', '8---7---6---5---', 'R---3---4---5---', 'R-------7---5---', 'R---2---3-5-6---', 'R-..3-..5---7-5-', 'R-3-5---7-6-5---', 'R-2-3-5-8-7-5-3-', 'R---3---5---7--- 8---7---5---3---', 'R---2-3-4---3-2- 5---4-3-2---3-4-'],
    end: ['5---b---', '3---A---', '6---A---', '4---3---', '7---5---']},
  latin: {bars: ['R-----5---------', 'R-----5-8-----8-', 'R-----5-----8---', 'R-----5-5-----R-', 'R--R--5---------', 'R--5--8---5-----', '......5-....8---', 'R--R--5-R--R--5-', '..R-..5-..8-5---', 'R-----5-8-----5- R-----5-6-----5-', '......5-....R--- ......5-5-..8---'],
    end: ['5-----A-', '5---A---', '8--5--A-', '..5-..A-', '5---8---']},
  country: {bars: ['R-------5-----5-', 'R-------5---3---', 'R---5---R---5---', 'R-----R-5-----5-', 'R---R---5---5---', 'R---3---5---3---', 'R-------5---2-3-', 'R-3-5---6-5-3---', 'R-5-3-5-R-5-6-5-', 'R-------5------- R-------3---2---', 'R---5---R---5--- R---2---3---5---'],
    end: ['5---5---', '2---3---', '3---2---', '5---6---', 'R-2-3-A-']}};
// Auto: the feel from what the section plays
const BASS_FEEL_OF = {guitar: {strum: 'pop', funk16: 'funk', funkline: 'funk', soul: 'soul', soul3: 'soul', postrock: 'ballad', skank: 'reggae', ballad: 'ballad', indie8: 'pop', indieoct: 'pop', popmute: 'pop', country: 'country', country6: 'country', four: 'jazz', shuffle: 'blues', slowblues: 'blues', pickintro: 'ballad', pickdark: 'ballad', pickflow: 'ballad', pickfolk: 'country', pickmute: 'pop', pickfifth: 'ballad'}, piano: {ballad: 'ballad', cinema: 'ballad', reggae: 'reggae', boogie: 'blues', gospel: 'soul', neosoul: 'soul', lofi: 'soul', house: 'disco', jazz: 'jazz', montuno: 'latin', gothic: 'ballad', organ: 'ballad', rock: 'rock', synth: 'rock'},
  pattern: {sustain: 'ballad', bars: 'ballad', halves: 'ballad', ballad: 'ballad', six8ballad: 'ballad', reggae: 'reggae', funk: 'funk', tresillo: 'latin', habanera: 'latin', bossa: 'latin', clave32: 'latin', charleston: 'jazz', jazzcomp: 'jazz', jazzwaltz: 'jazz',
    offbeat: 'disco', house: 'disco', deepstab: 'disco', technostab: 'disco', trancegate: 'disco', tranceoff: 'disco', garagestab: 'disco', gate34: 'disco', gate68: 'disco', gate128: 'disco', liquid: 'soul', trapbell: 'ballad', boombapchop: 'soul', lofichop: 'soul', trappad: 'ballad', gospel: 'soul', gospeltrip: 'soul', shuffle: 'blues', shuffle128: 'blues', slowblues: 'blues'}};
function bassFeel(R) {   // → {row, from}: from is the name of what decided it, '' when you chose it
  const B = R.bassGen || {}, own = BASS_FEELS.find(f => f.id === B.feel); if (own) return {row: own, from: '', id: ''};
  const G = guitarNorm(R.guitar, R.meter), P = G ? null : pianoNorm(R.piano), by = id => BASS_FEELS.find(f => f.id === id), of = (t, k) => Object.prototype.hasOwnProperty.call(t, k) ? t[k] : null;
  if (G && G.style !== 'pattern') { const s = GUITAR_STYLES.find(x => x.id === G.style); return {row: by(of(BASS_FEEL_OF.guitar, s.id) || (s.fam === 'metal' ? 'metal' : 'rock')), from: s.name, id: s.id}; }
  if (P && P.style !== 'pattern') return {row: by(of(BASS_FEEL_OF.piano, P.style) || 'pop'), from: PIANO_STYLE[P.style].name, id: P.style};
  const p = RHYTHM_BY_ID[R.pattern]; return {row: by(of(BASS_FEEL_OF.pattern, R.pattern) || 'pop'), from: p ? p[1] : 'the chords', id: p ? p[0] : ''};
}
// what it listens to: the strokes of the other part on the straight grid. The guitar's come from its riff (gRiffData); chords and piano: notes that start together
function bassHears(slots, voicings, R, bpm, vel, seed) {
  const riff = guitarNorm(R.guitar) ? [] : null, push = R._push != null ? R._push : R.push;   // (Push stays known: the guitar places its fills by it)
  const ev = rhythmEvents(slots, voicings, Object.assign({}, R, {_straight: true, push, swing: 0, human: 0, strum: 0, bass: 'sustain', bassGen: null, _keepBass: true, _gend: null, _gtr2: null, _riff: riff || undefined}), bpm, vel, seed);   // (_gend: an ending is put on the bass afterwards, gEndBass)
  if (riff) return riff;
  const out = []; let at = 0, si = 0;
  ev.filter(e => e[4] !== 2).forEach(e => {
    while (si + 1 < slots.length && at + slots[si].beats <= e[0] + 0.03) at += slots[si++].beats;
    const h = out[out.length - 1];
    if (h && e[0] - h.t < 0.06) { h.n++; h.v = Math.max(h.v, e[3]); h.d = Math.max(h.d, e[0] + e[1] - h.t); h.p = Math.min(h.p, e[2]); }
    else out.push({t: Math.round(e[0] * 24) / 24, d: e[1], p: e[2], n: 1, v: e[3], slot: si, c: 'P', kind: 'open', step: 0}); });
  const top = Math.max(0, ...out.map(h => h.v)), low = Math.min(127, ...out.map(h => h.v)); out.forEach(h => { h.acc = top - low >= 8 && h.v >= top - 4; });
  return out;
}
// one bar's strokes → what kind of bar it is (null: silent)
function bassBarKind(l, from, len, meter) {
  const hit = l.filter(h => h.c !== 'X'), n = hit.length; if (!l.length) return null;
  const share = f => hit.filter(f).length / Math.max(1, n), short = h => h.d <= 0.55, strong = h => _RE.accentAt(meter, h.t);
  if (l.length - n >= l.length * 0.25 || !n) return 'chop';
  if (share(short) > 0.6 && (share(h => h.c === 'H') >= 0.5 || !hit.some(strong))) return 'chop';
  { const mb = rMeterOf(meter).beat, off = h => { const x = (h.t - from) / mb; return Math.abs(x - Math.round(x)) > 0.05; };   // the one left empty, most strokes between the beats: off-beat chords, also in 6/8
    if (!hit.some(h => h.t - from < 0.1) && share(off) >= 0.5) return 'chop'; }
  const cover = f => hit.filter(f).reduce((a, h) => a + Math.min(h.d, from + len - h.t), 0) / len;
  if (cover(h => h.d >= 1.4 || h.kind === 'trem') >= 0.55) return 'wall';
  if (share(h => h.step || h.c === 'N' || /slide|hammer|pull/.test(h.kind)) >= 0.5) return 'line';
  if (n / len >= 1.4 && share(h => h.c === 'C' || /^(pm|pmc|dead)$/.test(h.kind)) >= 0.5) return 'chug';
  return n / len < 1.4 || cover(() => true) < 0.6 ? 'stabs' : 'strum';
}
// where a bass player's notes sit: from the lowest to the highest of Range (an octave at least: every note has a place), the home note of a chord as low as it goes
function bassHand(slots, R, B) {
  const num = (x, d, a, z) => Math.max(a, Math.min(z, typeof x === 'number' && isFinite(x) ? x : d)), lo = num(Math.min(B.low, B.high), 28, 12, 108), hi = Math.max(lo + 11, num(Math.max(B.low, B.high), 52, 12, 108));
  const after = R._after || null, keys = R._keys || [], nextCh = i => i + 1 < slots.length ? slots[i + 1].ch : after;
  const m12 = _RE.mod12, fold = p => { while (p > hi) p -= 12; while (p < lo) p += 12; return p; };
  const root = ch => lo + m12((ch.bass != null ? ch.bass : ch.root) - lo), above = (p, pc) => fold(p + (m12(pc - p) || 12));   // the home note: low
  const lead = (i, prev) => { const c = nextCh(i), to = root(c), sc = new Set(keys[i] ? _RE.scalePcs(keys[i]) : _RE.chordPcs(c)), dn = to - 1, up = sc.has(m12(to + 1)) ? to + 1 : to + 2, l = (prev > to ? [up, dn] : [dn, up]).filter(p => p >= lo && p <= hi && p !== prev); return l.length ? l[0] : fold(up); };
  return {lo, hi, m12, fold, root, above, lead, nextCh, keys, after};
}
function bassPlayerEvents(slots, R, B, vel, heard, bpm) {
  const num = (x, d, a, z) => Math.max(a, Math.min(z, typeof x === 'number' && isFinite(x) ? x : d)), base = vel || 100, mt = rMeterOf(R.meter), meter = R.meter, bar = mt.bar;
  const {lo, hi, m12, fold, root, above, lead, nextCh, keys, after} = bassHand(slots, R, B);
  const dens = num(B.density, 0.5, 0, 1), gate = num(B.gate, 0.85, 0.05, 1), appr = num(B.approach, 0.5, 0, 1), oct = num(B.oct, 0.15, 0, 1), ghost = num(B.ghost, 0.15, 0, 1), seed = Number.isFinite(+B.seed) ? +B.seed : 1;
  const starts = []; let total = 0; slots.forEach(sl => { starts.push(total); total += sl.beats; });
  const eq = (a, b) => Math.abs(a - b) < 1e-4, slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-4) i++; return i; }, endOf = i => i + 1 < starts.length ? starts[i + 1] : total;
  const {row, from, id: part} = bassFeel(R);
  // one independent random number per position: what you change in one bar leaves the others alone
  const rnd = (pos, salt) => { const r = hrand((Math.imul(seed + 17, 2654435761) ^ Math.imul(Math.round(pos * 48) + 101, 1597334677) ^ Math.imul(salt + 7, 3812015801)) >>> 0); r(); r(); return r(); };
  const pedal = i => { const k = keys[i], u = heard.find(h => h.slot === i && h.ped && !h.step), pc = k ? k.root : u ? u.base : null; return pc == null ? root(slots[i].ch) : lo + m12(pc - lo); };   // the note of a pedal riff: the key's, low, the same under every chord
  // n steps of the key away from a note, on the side the line comes from (the other side where Range ends)
  // a note of the key a half tone under the major third of the chord that sounds (G under E major in A minor) rubs: there the chord's own third is the step
  const rubs = (i, p) => { const ch = slots[i].ch, T = bassChordTones(ch); return m12(T.thirdPc - ch.root) === 4 && m12(p + 1) === T.thirdPc && _RE.chordPcs(ch).map(m12).includes(T.thirdPc); },   // (a chord that has that third: not a bare fifth)
  clear = (i, p) => rubs(i, p) ? p + 1 : p;
  const stepTo = (i, to, from, n) => { const d = from > to ? 1 : -1, p = clear(i, bassWalk({m12, keys}, i, slots, to, d * n)), q = clear(i, bassWalk({m12, keys}, i, slots, to, -d * n)); return p >= lo && p <= hi && p !== to ? p : q >= lo && q <= hi && q !== to ? q : fold(p); };
  const PULSE = ['bar', 'half', 'beat', '8th'], pk = PULSE.indexOf(row.pulse), beatOf = dens < 0.3 ? null : PULSE[Math.min(3, dens > 0.7 ? pk + 1 : pk)];   // what Fat plays
  /* ---- the plan: phrases of four bars, a rest of one bar belongs to the one before. The first three bars decide */
  const nb = Math.max(1, Math.ceil(total / bar - 1e-6)), phrases = []; for (let b = 0; b < nb; b += 4) { if (b && nb - b < 2) phrases[phrases.length - 1].to = nb; else phrases.push({from: b, to: Math.min(nb, b + 4)}); }
  const inBar = b => heard.filter(h => h.t >= b * bar - 1e-4 && h.t < (b + 1) * bar - 1e-4), hand = B.play === 'riff' ? (bassRiffMeter(meter) ? 'riff' : 'groove') : ['lock', 'fat', 'groove'].includes(B.play) ? B.play : null;   // (its own riffs are written for 4/4 and 3/4; elsewhere it grooves)
  phrases.forEach(q => { const n = {}, l = []; for (let b = q.from; b < Math.min(q.to, q.from + 3); b++) { const k = bassBarKind(inBar(b), b * bar, Math.min(bar, total - b * bar), meter); if (k) { n[k] = (n[k] || 0) + 1; if (!l.includes(k)) l.push(k); } }
    q.kind = l.sort((a, b) => n[b] - n[a])[0] || 'wall'; q.way = hand || row[q.kind]; });
  /* slapped bars (a feel with slap): whole phrases, for the hand changes its place. bassGen.slap: absent some of them, 'all', 'off'.
     Some: about one phrase in three, at least one; a section of a single phrase slaps its second half, as an answer. Never while it plays fat */
  const slaps = []; if (row.slap && B.slap !== 'off') {
    const can = phrases.filter(q => q.way !== 'fat'), half = q => q.from + Math.floor((q.to - q.from) / 2);
    if (B.slap === 'all') can.forEach(q => slaps.push([q.from, q.to]));
    else if (phrases.length < 2) can.forEach(q => slaps.push([half(q), q.to]));
    else if (can.length) { const l = can.filter(q => rnd(q.from * bar, 13) < 0.33); (l.length ? l : [can[Math.min(can.length - 1, Math.floor(rnd(0, 14) * can.length))]]).forEach(q => slaps.push([q.from, q.to])); } }
  const slapped = t => slaps.some(s => t >= s[0] * bar - 1e-4 && t < s[1] * bar - 1e-4);
  if (Array.isArray(R._plan)) R._plan.push({feel: row.id, from, slaps}, ...phrases.map(q => ({from: q.from, to: q.to, kind: q.kind, way: q.way, pulse: beatOf})));
  /* ---- notes: {t, d (null: up to the next one), p, v: how it is meant (1 accent, 0 normal, -1 ghost, -2 dead note), i: its chord} */
  const out = [], add = (t, p, o) => { if (t < total - 0.04) out.push(Object.assign({t, p, i: slotAt(t), v: 0, d: null}, o)); };
  const lock = (a, z) => {   // the strokes from a to z
    const l = heard.filter(h => h.t >= a - 1e-4 && h.t < z - 1e-4 && h.c !== 'X' && (h.c !== 'H' || eq(h.t, starts[h.slot]))), ms = 60000 / (bpm || 120);
    const keep = l.filter((h, k) => {
      if (eq(h.t, starts[h.slot])) return true;
      const e = h.t * 2; if (!eq(e, Math.round(e))) {   // between the 8ths: only as fast as a bass player would double it
        const gap = Math.min(k ? h.t - l[k - 1].t : 9, k + 1 < l.length ? l[k + 1].t - h.t : 9) * ms, b = Math.floor(h.t + 1e-4), full = l.filter(x => x.t >= b - 1e-4 && x.t < b + 1 - 1e-4).length > 3;
        if (gap < row.fast[full ? 0 : 1]) return false; }
      return dens >= 0.3 || h.acc || h.d >= 0.9 || eq(h.t / bar, Math.round(h.t / bar)); });
    // the riff's own home note in a chord: the lowest it plays of that name. A step is up or down from there, however it was written (on a 7th or 8th string My riff counts up from an octave below)
    const homes = {}, homeOf = (h, ref) => { const k = h.slot + ':' + m12(ref); if (!(k in homes)) homes[k] = Math.min(...heard.filter(x => x.slot === h.slot && x.base != null && !/[XHZ]/.test(x.c) && m12(x.base - ref) === 0).map(x => x.base)); return homes[k]; };
    keep.forEach((h, k) => {
      const home = root(slots[h.slot].ch), low = h.n === 1 && !/[PMHTZ]/.test(h.c) || h.step, g = h.base != null ? h.base : h.p, ref = h.ped ? pedal(h.slot) : home; let p = home;   // (a step of a pedal riff is a step away from the pedal, not from the chord)
      if (low) { const up = m12(g - ref); const at = h.base != null ? homeOf(h, ref) : Infinity; p = !up ? ref : (isFinite(at) ? g < at : h.step < 0 || !h.step && up > 6) ? ref + up - 12 : ref + up; }   // a moved note goes the way the riff goes
      const long = h.kind === 'trem' || h.kind === 'pinch', nx = keep[k + 1];
      add(h.t, fold(p), {v: h.acc ? 1 : 0, d: long || k + 1 < keep.length && l.indexOf(nx) - l.indexOf(h) > 1 ? null : h.d * gate / 0.85, upTo: z}); });
    // the guitar scratches: now and then a ghost with it, where a bass player has the time
    if (ghost > 0 && row.ghost > 0) heard.filter(h => h.c === 'X' && h.t >= a - 1e-4 && h.t < z - 1e-4).forEach(h => { const n = l.filter(x => Math.abs(x.t - h.t) < 1), p = keep.filter(x => x.t < h.t && x.slot === h.slot).pop(); if (p && n.every(x => Math.abs(x.t - h.t) * ms >= row.fast[1]) && !out.some(x => x.v < 0 && h.t - x.t < 0.45) && rnd(h.t, 11) < ghost * row.ghost * 2) add(h.t, root(slots[h.slot].ch), {v: -1}); });
    // a chord the riff says nothing low about still gets its root, unless the riff is silent there
    // … and where chords or a piano (not a riff, whose silences are meant) leave the one empty for a beat or longer, the bass holds it down, unless you chose Lock yourself
    const comp = heard.length > 0 && heard.every(h => h.base == null);
    starts.forEach((s, i) => { if (s < a - 1e-4 || s >= z - 1e-4) return; const mine = keep.filter(h => h.slot === i);
      if (mine.length) { if (comp && !hand && mine[0].t - s >= 1 - 1e-4) add(s, root(slots[i].ch), {v: 1, d: (mine[0].t - s) * gate}); return; }
      if (heard.some(h => h.slot === i)) add(s, root(slots[i].ch), {v: 1}); });
  };
  const grid = kind => {   // the positions of a pulse in one bar
    const beats = mt.odd ? _RE.groupStarts(meter) : Array.from({length: Math.round(bar / mt.beat)}, (_, k) => k * mt.beat);
    return kind === 'bar' ? [0] : kind === 'half' ? beats.filter((_, k) => k % 2 === 0) : kind === 'beat' ? beats : Array.from({length: Math.round(bar * 2)}, (_, k) => k / 2); };
  const fat = (a, z, q) => {
    const pulse = beatOf && grid(beatOf), T = [], put = (t, v) => { if (t < a - 1e-4 || t >= z - 1e-4) return; const x = T.find(y => eq(y.t, t)); if (x) x.v = Math.max(x.v, v); else T.push({t, v}); };
    starts.forEach(s => put(s, 1)); if (pulse) for (let b = Math.floor(a / bar + 1e-6); b * bar < z - 1e-4; b++) pulse.forEach(t => put(b * bar + t, 0));
    // the guitar's big hits land together with it, where they stand out: not when nearly every stroke is one
    const big = heard.filter(h => h.t >= q.from * bar - 1e-4 && h.t < q.to * bar - 1e-4 && h.n > 1 && !/^(pm|pmc|dead)$/.test(h.kind) && !/[XH]/.test(h.c)), acc = big.filter(h => h.acc), all = heard.filter(h => h.t >= q.from * bar - 1e-4 && h.t < q.to * bar - 1e-4).length;
    if (dens >= 0.3 && acc.length && (acc.length <= all * 0.5 || q.kind === 'wall')) acc.forEach(h => { if (T.some(x => x.v > 0 && Math.abs(x.t - h.t) > 1e-4 && Math.abs(x.t - h.t) < 0.45)) return; for (let j = T.length - 1; j >= 0; j--) if (!T[j].v && Math.abs(T[j].t - h.t) < 0.45 && !eq(T[j].t, h.t)) T.splice(j, 1); put(h.t, 1); });
    T.sort((x, y) => x.t - y.t).forEach((x, k) => { const i = slotAt(x.t), l = heard.filter(h => h.slot === i), ped = l.filter(h => h.ped), on = heard.find(h => eq(h.t, x.t)), nx = T[k + 1], here = root(slots[i].ch), to = nextCh(i) && root(nextCh(i));
      if (row.step && !x.v && (beatOf === 'beat' || beatOf === '8th') && nx && eq(nx.t, endOf(i)) && nx.t - x.t <= 1 + 1e-4 && to != null && to !== here && rnd(x.t, 15) < appr * row.step) return add(x.t, stepTo(i, to, here, 1), {long: true});   // now and then a step into the next chord
      add(x.t, ped.length > l.length / 2 && !(on && on.n > 1) ? pedal(i) : root(slots[i].ch), {v: x.v, long: true}); });
  };
  // where the other part plays in a bar of this phrase, 16th by 16th: how often (its first three bars), and how often as an accent
  const plays = q => { const w = {}, n = Math.max(1, Math.min(3, q.to - q.from)); heard.forEach(h => { const b = Math.floor(h.t / bar + 1e-4); if (h.c === 'X' || b < q.from || b >= q.from + n) return; const k = Math.round((h.t - b * bar) * 4), x = w[k] = w[k] || {n: 0, acc: 0}; x.n += 1 / n; if (h.acc) x.acc += 1 / n; }); return w; };
  /* The groove fits around the other part: of the feel's patterns, thinned or filled by Density, it takes the one whose hits fall most into the other part's
     gaps and on its few accents. The one is shared. The seed adds a little, so 🎲 finds the next best ones. The last bar begins like the others and ends like the runner-up */
  const grooves = q => {
    const w = plays(q), at = t => w[Math.round(t * 4)] || {n: 0, acc: 0}, few = Object.values(w).reduce((a, x) => a + x.acc, 0) <= Object.values(w).reduce((a, x) => a + x.n, 0) * 0.4, own = (BASS_PTPL[row.tpl] || {})[meter], P = [];
    const seq = salt => { let k = 0; return () => rnd(q.from * bar, salt * 100 + k++); };
    if (own) own.forEach((s, j) => { const u = seq(j + 10); let l = [];
      [...s].forEach((c, i) => { if (c === '.' || c === '-') return; let k = i + 1; while (s[k] === '-') k++; l.push({t: i * 0.25, role: c, d: k > i + 1 ? (k - i) * 0.25 : null}); });
      if (row.tpl === 'walk') { if (dens < 0.3 ? j === 0 : dens < 0.7 ? j > 0 && j < 4 : j > 1) P.push(l); return; }   // simpler: two notes a bar. Busier: more ghosts between the beats
      if (dens < 0.5) l = l.filter(h => h.t < 0.01 || /[ANU]/.test(h.role) || u() >= (0.5 - dens) * (at(h.t).n > 0.5 ? 1.7 : 1.1));   // simpler: what falls on the other part goes first
      if (dens > 0.5) for (let t = 0.5; t < bar - 1e-6; t += 0.5) if (!l.some(h => h.t < t + 0.2 && h.t + (h.d || 0.25) > t - 0.2) && u() < (dens - 0.5) * (at(t).n > 0.5 ? 0.7 : 1.7)) l.push({t, role: u() < 0.6 ? 'R' : 'C', d: null});
      P.push(l.sort((x, y) => x.t - y.t)); });
    else for (let j = 0; j < 6; j++) P.push(bassBar(row.tpl, mt, meter, seq(j + 10), dens));
    // Latin: most patterns stand on the one, some leave it open and play the next chord early: mostly with a montuno or the clave. Never one after the other
    if (row.tpl === 'latin' && own) { const late = rnd(q.from * bar, 21) < (/^(montuno|clave32)$/.test(part) ? 0.7 : /^(bossa|habanera|tresillo)$/.test(part) ? 0 : 0.15), l = P.filter(x => (x.length > 0 && x[0].t > 0.01) === late); if (l.length) P.splice(0, P.length, ...l); }
    const S = P.map((l, j) => { if (row.set) return {l, s: rnd(q.from * bar, 60 + j)}; const h = l.filter(x => x.t > 0.01 && x.role !== 'g'); return {l, s: h.reduce((a, x) => { const y = at(x.t); return a + y.n - (few ? y.acc * 1.5 : 0); }, 0) / Math.max(1, h.length) + rnd(q.from * bar, 60 + j) * 0.35}; }).sort((x, y) => x.s - y.s);
    const cut = mt.odd ? bar : Math.round(bar / mt.beat / 2) * mt.beat, a = S[0].l, b = (S[1] || S[0]).l;
    return {first: a, last: a.filter(h => h.t < cut - 1e-4).map(h => h.d != null && h.t + h.d > cut ? Object.assign({}, h, {d: cut - h.t}) : h).concat(b.filter(h => h.t >= cut - 1e-4)), at};
  };
  /* a walking line: the chord's root on its first beat, near the note before; the last beat leads into the next root; between them steps and chord notes in a small arch, chord notes on the strong beats */
  const near = (ch, p) => { const r = root(ch); return r + 12 <= Math.min(hi, lo + 17) && Math.abs(r + 12 - p) < Math.abs(r - p) ? r + 12 : r; };   // (the root an octave up only as far as a sixth above the middle of the neck: with two chords a bar the line climbed to the top of Range and stayed)
  const walkNote = (i, t, one, last1) => {   // last1: nothing more is struck before the next chord
    const ch = slots[i].ch, last = out.filter(x => x.v >= 0).slice(-2), prev = last.length ? last[last.length - 1].p : null, was = last.length > 1 ? last[0].p : null; if (one || prev == null) return prev == null ? root(ch) : near(ch, prev);
    const c = nextCh(i), to = c ? near(c, prev) : null, left = Math.round((endOf(i) - t) / mt.beat), tones = new Set(_RE.chordPcs(ch).map(m12)), key = new Set(keys[i] ? _RE.scalePcs(keys[i]) : [...tones]), strong = _RE.accentAt(meter, t);
    if (left <= 1 && to != null && rnd(t, 17) < 0.35 + appr * 1.3) { const l = [last1 ? lead(i, prev) : null, bassWalk({m12, keys}, i, slots, to, 1), bassWalk({m12, keys}, i, slots, to, -1)].map(p => p == null ? p : clear(i, p)).filter((p, k, a) => p != null && p >= lo && p <= hi && p !== prev && a.indexOf(p) === k && Math.abs(p - to) <= 2 && p !== to &&   // (only notes My riff can write down)
      Math.abs(p - prev) <= 7).sort((x, y) => Math.abs(x - prev) - Math.abs(y - prev)); if (l.length) { const c = lead(i, prev), y = rnd(t, 18); return l.includes(c) && y < 0.5 ? c : l[Math.floor(y * Math.min(2, l.length))]; } }
    const X = bassChordTones(ch), own = [above(root(ch), X.thirdPc), above(root(ch), X.fifthPc)], mid = (lo + Math.min(hi, lo + 24)) / 2, up = prev < mid - 5 || prev <= mid + 5 && (was == null || was === prev ? rnd(t, 19) < 0.6 : prev > was), far = 2 + Math.floor(rnd(t, 22) * 5), goal = to != null && left <= 2 ? to + (rnd(t, 23) < 0.5 ? 4 : -4) : prev + (up ? far : -far); let best = root(ch), c0 = Infinity;
    for (let p = Math.max(lo, prev - 7); p <= Math.min(hi, prev + 7); p++) { const pc = m12(p), tone = tones.has(pc); if (p === prev || rubs(i, p) || !key.has(pc) && !own.includes(p) && pc !== m12(root(ch))) continue; const s = Math.abs(p - goal) * 0.5 + (tone ? 0 : strong ? 3 : 0.6) + (p === was ? 2.5 : 0) + (Math.abs(p - prev) > 4 ? 1 : 0) + rnd(t * 16 + p, 20) * 2.4; if (s < c0) { c0 = s; best = p; } }
    return best; };
  const groove = (a, z, q) => {
    const {first, last, at} = grooves(q), extra = {}; let l = [];
    for (let b = Math.floor(a / bar + 1e-6); b * bar < z - 1e-4; b++) (q.to - q.from > 1 && b === q.to - 1 ? last : first).forEach(h => { const t = b * bar + h.t; if (t >= a - 1e-4 && t < z - 1e-4) l.push({t, role: h.role, d: h.d}); });
    const late = !!first.length && first[0].t > 0.01;   // (a pattern that leaves the one open: only a chord inside the bar gets its root there)
    if (!row.open) starts.forEach(s => { if (s >= a - 1e-4 && s < z - 1e-4 && !(late && eq(s / bar, Math.round(s / bar))) && !l.some(h => eq(h.t, s))) l.push({t: s, role: 'R', d: null}); });
    l.sort((x, y) => x.t - y.t);
    l.forEach((h, k) => {
      const i = slotAt(h.t), ch = slots[i].ch, home = root(ch), T = bassChordTones(ch), one = eq(h.t, starts[i]), nx = l[k + 1], end = endOf(i), prev = out.length ? out[out.length - 1].p : home;
      let role = one && h.role !== 'W' ? 'R' : h.role; const leads = !one && !!nextCh(i) && end - h.t <= 1 + 1e-4 && (!nx || nx.t >= end - 1e-4);
      if (role === 'g') { const b = Math.floor(h.t / bar + 1e-4);   // a pattern's own ghosts follow the slider too: under half of them at 15 %, all from 50 %. The same ones in every bar of the phrase
        if (ghost > 0 && rnd(q.from * bar + (h.t - b * bar), 12) < 0.2 + ghost * 1.6) add(h.t, prev, {v: -1}); return; }
      if (role === 'W') { add(h.t, walkNote(i, h.t, one, !nx || nx.t >= end - 1e-4), {d: h.d, v: one ? 1 : 0}); return; }
      if (role === 'N') { if (leads) { add(h.t, root(nextCh(i)), {d: h.d, v: 1}); return; } role = 'R'; }
      if (role === 'U' || role === 'A' && l[k - 1] && l[k - 1].role === 'U') {   // the two together, or neither
        const u = role === 'U', to = nextCh(i) && root(nextCh(i)), last = u ? nx && nx.role === 'A' && (!l[k + 2] || l[k + 2].t >= end - 1e-4) && nx.t < end - 1e-4 : leads;
        if (last && to != null && to !== home && rnd(end, 16) < 0.1 + appr * 0.9) { add(h.t, stepTo(i, to, home, u ? 2 : 1), {d: h.d}); return; } role = u ? '5' : 'R'; if (!u && !one) { add(h.t, home, {d: h.d}); return; } }
      if (!row.open && leads && (role === 'A' || rnd(h.t, 3) < appr * 0.6)) role = rnd(h.t, 4) < appr * 1.4 ? 'A' : 'R'; else if (role === 'A') role = rnd(h.t, 5) < 0.5 ? '5' : 'R';
      let p = role === '5' ? above(home, T.fifthPc) : role === '3' ? above(home, T.thirdPc) : role === 'C' ? above(home, rnd(h.t, 6) < 0.6 ? T.fifthPc : T.thirdPc) : role === '8' ? (home + 12 <= hi ? home + 12 : home) : role === 'A' ? lead(i, prev) : home;
      if (!one && role === 'R' && rnd(h.t, 7) < oct && p + 12 <= hi) p += 12;
      add(h.t, p, {d: h.d, v: one ? 1 : 0});
      const gap = Math.min(nx ? nx.t : z, end) - h.t;
      if (role !== 'A' && gap >= 0.5 - 1e-4 && h.d == null && mt.beat !== 1.5 && (!one || row.ghost === 1)) {
        // extras stay few: outside Funk one a bar. A ghost a 16th later, where the other part is silent; or a dead note on the 8th in the middle of a longer gap
        const b = Math.floor(h.t / bar + 1e-4), free = t => at(t - b * bar).n < 0.34; if (row.ghost < 1 && extra[b]) return;
        if (rnd(h.t, 8) < ghost * row.ghost && free(h.t + 0.25)) { add(h.t + 0.25, p, {v: -1}); extra[b] = 1; }
        else if (gap >= 0.75 - 1e-4 && rnd(h.t, 10) < Math.min(1, ghost * 4) * row.dead && free(h.t + 0.5)) { add(h.t + 0.5, p, {v: -2}); extra[b] = 1; } } });
  };
  /* Its own riff: one motif for the whole section, moving with the chords; the last bar of every phrase turns round. Density picks among simpler or busier ones, the seed which.
     bassGen.move: absent the notes as written, 'chord' chord notes only, 'root' roots and octaves */
  const riffs = () => { const D = BASS_RIFFS[row.id] || BASS_RIFFS.rock, n = s => s.replace(/[-.g ]/g, '').length / s.split(' ').length, l = D.bars.map((s, k) => ({s, k, n: n(s)})).sort((x, y) => x.n - y.n || x.k - y.k), w = Math.min(5, l.length), at = Math.round(dens * (l.length - w));
    return {bars: l[at + Math.min(w - 1, Math.floor(rnd(0, 70) * w))].s.split(' '), end: D.end}; };
  const riffNote = (c, i, prev, leads) => {
    const ch = slots[i].ch, home = root(ch), T = bassChordTones(ch), step = n => bassWalk({m12, keys}, i, slots, home, n), up = n => step(n) - home, mv = B.move === 'root' || B.move === 'chord' ? B.move : !keys[i] || new Set(_RE.scalePcs(keys[i])).size !== 7 ? 'chord' : null;   // (the steps are those of a seven-note scale)
    if (c === 'A') return mv !== 'root' && leads && rnd(starts[i], 71) < appr * 1.6 ? lead(i, prev) : mv === 'root' ? home : above(home, T.fifthPc);
    if (c === '8') return home + 12 <= hi ? home + 12 : home; if (c === 'R' || mv === 'root') return home;
    if (mv) c = {2: '3', 4: '5', 6: '5', 7: '8', b: 'R'}[c] || c; else {   // a step of the key that would rub against the chord: its neighbour
      if (c === '7' && up(6) === 11) c = '6'; if (c === '6' && up(5) !== 9) c = up(6) === 10 ? '7' : '5'; if (c === '4' && up(3) !== 5) c = '5'; if (c === '2' && up(1) !== 2 && row.id !== 'metal') c = '3'; }
    if (c === 'b' && step(-1) < lo) { const hiN = fold(step(-1)), up1 = step(1); return Math.abs(up1 - prev) < Math.abs(hiN - prev) ? up1 : hiN; }   // below the lowest note there is nothing: the same step an octave up where the line is up there, else the neighbour above
    return c === '8' ? (home + 12 <= hi ? home + 12 : home) : c === 'R' ? home : c === '3' ? above(home, T.thirdPc) : c === '5' ? above(home, T.fifthPc) : fold(c === 'b' ? step(-1) : step(+c - 1)); };
  const ownRiff = (a, z, q) => {
    const {bars, end} = riffs(), n16 = Math.round(bar * 4), l = [], quick = 0.25 * 60000 / (bpm || 120) < row.fast[1];
    for (let b = q.from; b < q.to; b++) {
      let s = bars[(b - q.from) % bars.length].slice(0, n16); if (q.to - q.from > 1 && b === q.to - 1) s = s.slice(0, n16 - 8) + end[Math.min(end.length - 1, Math.floor(rnd(b * bar, 72) * end.length))];
      const h = []; [...s].forEach((c, i) => { if (c === '-') { const x = h[h.length - 1]; if (x && !x.off) x.d += 0.25; } else if (c === '.') { if (h.length) h[h.length - 1].off = 1; } else h.push({t: b * bar + i * 0.25, c, d: 0.25}); });
      h.forEach((x, k) => { if (quick && k && x.t * 2 % 1 > 0.01 && (x.t - h[k - 1].t < 0.3 || h[k + 1] && h[k + 1].t - x.t < 0.3)) { if (x.c !== 'g') h[k - 1].d = Math.max(h[k - 1].d, x.t + x.d - h[k - 1].t); return; } if (x.t < z - 1e-4) l.push(x); }); }   // too fast for a bass player: 8ths
    starts.forEach((s, i) => { if (s < a - 1e-4 || s >= z - 1e-4 || l.some(h => h.c !== 'g' && eq(h.t, s))) return; const over = l.find(h => h.t < s && h.t + h.d > s + 1e-4), mine = l.some(h => h.c !== 'g' && h.t > s && h.t < endOf(i) - 1e-4);
      if (over && !eq(s / bar, Math.round(s / bar)) || !mine) l.push({t: s, c: 'R', d: over ? over.t + over.d - s : Math.min(1, endOf(i) - s)}); });   // a chord that comes while a note rings, or would pass without one: its root
    l.sort((x, y) => x.t - y.t); const first = {}; l.forEach(h => { const i = slotAt(h.t); if (h.c !== 'g' && first[i] == null) first[i] = h.t; });   // a chord that comes in during a rest: the first note in it is its bass note (Reggae keeps its pick-ups)
    l.forEach((h, k) => {
      const i = slotAt(h.t), one = eq(h.t, starts[i]) || !row.open && eq(h.t, first[i]) && !eq(starts[i] / bar, Math.round(starts[i] / bar)), nx = l.slice(k + 1).find(x => x.c !== 'g'), prev = out.length ? out[out.length - 1].p : root(slots[i].ch), leads = !one && !!nextCh(i) && endOf(i) - h.t <= 1 + 1e-4 && (!nx || nx.t >= endOf(i) - 1e-4);
      if (h.c === 'g') { const b = Math.floor(h.t / bar + 1e-4); if (ghost > 0 && rnd(h.t - b * bar, 73) < 0.2 + ghost * 1.6) add(h.t, prev, {v: -1}); return; }
      const d = Math.min(h.d, endOf(i) - h.t); add(h.t, riffNote(one && h.c !== '8' ? 'R' : h.c, i, prev, leads), {v: one || eq(h.t / bar, Math.round(h.t / bar)) ? 1 : 0, d: Math.max(0.1, d - (1 - gate) * 0.6 * Math.min(1, d))}); });
  };
  phrases.forEach(q => {
    const a = q.from * bar, z = Math.min(total, q.to * bar), W = {lock, fat, groove, riff: ownRiff}, tail = Math.max(a, z - bar / 2), i = slotAt(z - 0.05), riff = heard.some(h => h.t >= tail - 1e-4 && h.t < z - 1e-4 && h.c !== 'X' && h.c !== 'H');
    if (q.way === 'fat' && row.end === 'lock' && !hand && riff && z - a > bar + 1e-4) { fat(a, tail, q); lock(tail, z); }   // the riff's ending together
    else W[q.way](a, z, q);
    if (q.way === 'fat' && row.end === 'lead' && nextCh(i) && root(nextCh(i)) !== root(slots[i].ch) && z - starts[i] > 1 + 1e-4 && dens >= 0.3 && rnd(z, 9) < appr) {   // one short step into the next phrase
      const t = z - 0.5; for (let k = out.length - 1; k >= 0; k--) if (out[k].t > t - 0.2) out.splice(k, 1); add(t, lead(i, root(slots[i].ch)), {}); }
  });
  if (R._fill && total >= bar) {   // a song's Fill: steps up or down into what comes next
    const a = total - Math.max(1, bar / 2); for (let k = out.length - 1; k >= 0; k--) if (out[k].t > a - 1e-4) out.splice(k, 1);
    const T = []; for (let t = a; t < total - 1e-4; t += mt.beat === 1 && t >= total - 1 - 1e-4 ? 0.25 : 0.5) T.push(t); const i = slots.length - 1, to = root(after || slots[i].ch); let p = to;
    const sc = new Set(keys[i] ? _RE.scalePcs(keys[i]) : _RE.chordPcs(slots[i].ch)), dir = to - lo >= 7 ? -1 : 1; T.reverse().forEach(t => { let g = 0; do p += dir; while (!sc.has(m12(p)) && ++g < 4); add(t, fold(p), {}); }); }
  /* ---- one player, one note at a time: lengths, loudness, swing */
  out.sort((x, y) => x.t - y.t || y.v - x.v); const l = out.filter((x, k) => !k || x.t - out[k - 1].t > 0.05);
  /* the guitar on a note outside the key (Riff notes: Darker: the half tone above home, the tritone): a bass note that begins under it is that note, for as long as the guitar has it.
     The chord's own bass note stays: a low pedal under such a step is the sound of it. (Lock has the guitar's note already) */
  const gq = guitarNorm(R.guitar, R.meter), gst = gq && GUITAR_STYLES.find(q => q.id === (gq.src === 'riff' && gq.riff && gq.riff.from || gq.style)), heavy = !!gst && (gst.fam === 'rock' || gst.fam === 'metal');   // (a rock or metal riff, a style's or your own: a country lick's passing notes are the guitar's alone)
  const dark = !heavy ? [] : heard.filter(h => h.step && h.base != null && !/[XH]/.test(h.c) && keys[h.slot] && !_RE.scalePcs(keys[h.slot]).map(m12).includes(m12(h.base)));
  if (dark.length) l.forEach(x => { if (x.v < 0 || m12(x.p - root(slots[x.i].ch)) === 0) return; const h = dark.find(h => h.t <= x.t + 0.01 && h.t + h.d > x.t + 0.01), k = h ? m12(h.base - x.p) : 0; if (!k) return; const p = [k <= 6 ? x.p + k : x.p + k - 12, k <= 6 ? x.p + k - 12 : x.p + k].find(p => p >= lo && p <= hi); if (p != null) { x.p = p; x.cut = h.t + h.d - x.t; } });
  return l.map((x, k) => {
    const nx = l[k + 1], room = Math.min(nx ? nx.t : total, endOf(x.i)) - x.t; let d;
    if (x.v < 0) d = x.v === -2 ? 40 * (bpm || 120) / 60000 : 0.12; else if (x.d != null) d = x.d; else d = x.long ? room - (1 - gate) * 0.6 * Math.min(1, room) : room * gate;
    if (x.cut >= 0.12) d = Math.min(d, x.cut); d = Math.max(0.05, Math.min(d, room - 0.02)); const strong = _RE.accentAt(meter, x.t); let sw = 0;
    if ((R.swing || 0) > 0 && mt.beat === 1) { const f = x.t - Math.floor(x.t + 1e-9); sw = eq(f, 0.5) ? R.swing / 6 : eq(f, 0.25) || eq(f, 0.75) ? R.swing / 12 : 0; }
    return [x.t + sw, Math.max(0.05, d - sw), x.p, Math.max(1, Math.min(127, Math.round(x.v === -2 ? base * 0.7 : x.v < 0 ? base * 0.42 : base + (x.v > 0 ? 10 : strong ? 4 : -4)))), 2].concat(x.v < 0 ? [x.v === -2 ? BASS_DEAD : BASS_GHOST] : slapped(x.t) ? [x.p - root(slots[x.i].ch) >= 10 ? BASS_POP : BASS_SLAP] : []); });   // the thumb the low notes, a finger pops the octaves
}
/* ---- a bass riff of your own: bassGen.mine 1 and bassGen.riff {bars: 1, 2, 4 or 8 strings of beats, 4 characters (16ths) or 3 (triplets); nt: the same shape, which note each hit plays}
   N note, G ghost, X dead note, S slap, P pop, M muted, L slid into, H hammer-on, D pull-off, F slides off at its end, Z harmonic (capitals: accented) · - held · . rest
   Notes follow the chord: R its bass note, 3, 5, 8 the octave, > leads into the next chord; a to g one to seven steps of the key down, h to t one to thirteen up */
const BASS_KINDS = [['N', 'Note'], ['G', 'Ghost'], ['X', 'Dead note'], ['S', 'Slap'], ['P', 'Pop'], ['M', 'Muted'], ['L', 'Slide'], ['H', 'Hammer-on'], ['D', 'Pull-off'], ['F', 'Slide off'], ['Z', 'Harmonic'], ['-', 'Hold'], ['.', 'Rest']];
const BASS_NOTE_NAMES = {R: 'Root', 3: '3rd', 5: '5th', 8: 'Octave', '>': 'Lead'}, BASS_CELL = /^[NnGgXxSsPpMmLlHhDdFfZz.-]$/, BASS_NOTE = /^[R358>a-t]$/;
const bassStep = c => c >= 'a' && c <= 'g' ? 96 - c.charCodeAt(0) : c >= 'h' && c <= 't' ? c.charCodeAt(0) - 103 : null, bassStepChar = n => n < 0 ? String.fromCharCode(96 + Math.min(7, -n)) : n > 0 ? String.fromCharCode(103 + Math.min(13, n)) : 'R';
const bassHit = c => c !== '-' && c !== '.';
const bassRiffBeats = (bar, n) => { if (Array.isArray(n)) return riffFit(String(bar).split(' ').filter(Boolean), n, x => [...x].every(c => BASS_CELL.test(c))).map((x, k) => x || '.'.repeat(n[k])); const l = String(bar).split(' ').filter(Boolean).slice(0, 4).map(x => (x.length === 3 || x.length === 4) && [...x].every(c => BASS_CELL.test(c)) ? x : '....'); while (l.length < n) l.push('....'); return l; };
const bassRiffNotes = (bar, nt, n) => { const l = typeof nt === 'string' ? nt.split(' ') : []; return bassRiffBeats(bar, n || 3).map((b, k) => [...b].map((c, i) => bassHit(c) && l[k] && l[k].length === b.length && BASS_NOTE.test(l[k][i]) ? l[k][i] : 'R').join('')); };
/* the bar of a riff outside 4/4 and 3/4: cells of 4 sixteenths (a quarter) or 6 (a dotted quarter, or a group of three 8ths). Such a riff says its bar in m, and each has a place of its own beside the one for 4/4 and 3/4: riffs {m: riff}.
   The two ways to count 5/4 share a bar; the three of 7/8 do not */
const RIFF_BARS = {__proto__: null}; Object.keys(R_METERS).forEach(k => { const m = R_METERS[k], id = m.beat === 1 ? m.sig.join('/') : k; if (k !== '4/4' && k !== '3/4') RIFF_BARS[id] = m.beat === 1 ? Array(m.bar).fill(4) : m.groups.map(g => g * 2); });
const riffBarOf = meter => { const m = rMeterOf(meter), id = m.beat === 1 ? m.sig.join('/') : meter; return RIFF_BARS[id] ? id : ''; };   // '': 4/4 or 3/4
const riffShape = (q, n) => q && RIFF_BARS[q.m] || n;   // the cells of a riff's bar; 4/4 and 3/4: n, the beats
const riffIn = (P, meter) => { const m = riffBarOf(meter), q = P && (m ? P.riffs && typeof P.riffs === 'object' && Object.prototype.hasOwnProperty.call(P.riffs, m) ? P.riffs[m] : P.riff && P.riff.m === m ? P.riff : null : P.riff);   /* (… or the one already picked for this bar: settings that were read once, as the held keys pass them on) */ return !q || typeof q !== 'object' ? null : m ? Object.assign({}, q, {m}) : q.m ? null : q; };   // the stored riff for a time signature
const riffInto = (P, q) => q.m ? {riffs: Object.assign({}, P && P.riffs, {[q.m]: q})} : {riff: q};
const riffCells = (n, mt) => { let at = 0; return (Array.isArray(n) ? n : Array(n == null ? Math.round(mt.bar) : n).fill(4)).map(w => { const c = {w, at, len: w / 4}; at += c.len; return c; }); };   // where each cell begins and how long it is, in quarters
const riffFit = (l, shape, ok) => shape.map((w, k) => l[k] && ok(l[k]) && (l[k].length === w || w === 4 && l[k].length === 3) ? l[k] : null);
function bassRiffNorm(q) {
  if (!q || typeof q !== 'object' || !Array.isArray(q.bars) || !q.bars.length || !q.bars.every(x => typeof x === 'string')) return null;
  const n = RIFF_LEN.filter(x => x <= q.bars.length).pop(), sh = riffShape(q, 3), bars = q.bars.slice(0, n).map(b => bassRiffBeats(b, sh).join(' ')); return {bars, nt: bars.map((b, i) => bassRiffNotes(b, Array.isArray(q.nt) ? q.nt[i] : null, sh).join(' ')), ...(RIFF_BARS[q.m] ? {m: q.m} : null)};
}
// one step: what it is and, where something is struck, which note (left out: the one it had) · 16ths ↔ triplet in one beat · the length · one bar onto the others
function bassRiffSet(q, bar, beat, i, c, note, n) {
  const o = bassRiffNorm(q); if (!o || !o.bars[bar] || !(c == null || BASS_CELL.test(c))) return o; const sh = riffShape(o, n || 4), l = bassRiffBeats(o.bars[bar], sh), w = bassRiffNotes(l.join(' '), o.nt[bar], riffShape(o)); if (!l[beat] || !(i >= 0 && i < l[beat].length)) return o;
  const put = (s, x) => s.slice(0, i) + x + s.slice(i + 1); if (c != null) l[beat] = put(l[beat], c); if (note != null && BASS_NOTE.test(note)) w[beat] = put(w[beat], note); o.bars[bar] = l.join(' '); o.nt[bar] = w.join(' '); return bassRiffNorm(o);
}
function bassRiffTrip(q, bar, beat, n) {
  const o = bassRiffNorm(q); if (!o || !o.bars[bar]) return o; const sh = riffShape(o, n || 4), l = bassRiffBeats(o.bars[bar], sh), w = bassRiffNotes(l.join(' '), o.nt[bar], riffShape(o)), b = l[beat], x = w[beat]; if (!b || b.length > 4) return o;
  if (b.length === 4) { const p = bassHit(b[1]) || !bassHit(b[2]) ? 1 : 2, s = bassHit(b[3]) || !bassHit(b[2]) || p === 2 ? 3 : 2; l[beat] = b[0] + b[p] + b[s]; w[beat] = x[0] + x[p] + x[s]; }
  else { l[beat] = b[0] + (b[0] === '.' ? '.' : '-') + b[1] + b[2]; w[beat] = x[0] + 'R' + x[1] + x[2]; }
  o.bars[bar] = l.join(' '); o.nt[bar] = w.join(' '); return bassRiffNorm(o);
}
const bassRiffSize = (q, n) => { const o = bassRiffNorm(q); if (o && RIFF_LEN.includes(n)) { const L = o.bars.length, f = l => Array.from({length: n}, (_, i) => l[i % L]); o.bars = f(o.bars); o.nt = f(o.nt); } return o; };
const bassRiffCopy = (q, bar, to) => { const o = bassRiffNorm(q); if (o && o.bars[bar]) { const f = l => l.map((b, i) => to === 'all' || i === to ? l[bar] : b); o.bars = f(o.bars); o.nt = f(o.nt); } return o; };
const bassRiffMeter = m => m === '4/4' || m === '3/4', bassMine = (B, meter) => B && B.kind === 'player' && B.mine ? bassRiffNorm(riffIn(B, meter)) : null;   // (bassRiffMeter: where the player writes riffs of its own)
// n steps of the key from pitch p
function bassWalk(H, i, slots, p, n) { const set = new Set(H.keys[i] ? _RE.scalePcs(H.keys[i]) : _RE.chordPcs(slots[i].ch)), d = n < 0 ? -1 : 1; for (let k = Math.abs(n), g = 0; k > 0 && g < 40; g++) { p += d; if (set.has(H.m12(p))) k--; } return p; }
function bassRiffPitch(H, slots, i, c, prev, last) {   // last: nothing is struck between this one and the next chord
  const ch = slots[i].ch, home = H.root(ch), T = bassChordTones(ch), s = bassStep(c);
  if (s != null) return H.fold(bassWalk(H, i, slots, home, s));
  return c === '5' ? H.above(home, T.fifthPc) : c === '3' ? H.above(home, T.thirdPc) : c === '8' ? (home + 12 <= H.hi ? home + 12 : home) : c === '>' ? (last && H.nextCh(i) ? H.lead(i, prev == null ? home : prev) : H.above(home, T.fifthPc)) : home;
}
function bassRiffEvents(slots, R, B, vel, bpm) {
  const q = bassMine(B, R.meter), H = bassHand(slots, R, B), meter = R.meter, mt = rMeterOf(meter), bar = mt.bar, base = vel || 100, ms = (bpm || 120) / 60000, gate = Math.max(0.05, Math.min(1, typeof B.gate === 'number' && isFinite(B.gate) ? B.gate : 0.85));
  const starts = []; let total = 0; slots.forEach(sl => { starts.push(total); total += sl.beats; }); const slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-4) i++; return i; }, endOf = i => i + 1 < starts.length ? starts[i + 1] : total;
  // the steps → what is struck and for how long
  let hits = [], cur = null; const nb = Math.ceil(total / bar - 1e-6), sh = riffShape(q), cells = riffCells(sh, mt), rows = q.bars.map((b, i) => { const l = bassRiffBeats(b, sh || bar), w = bassRiffNotes(b, q.nt[i], sh); return [].concat(...cells.map((g, k) => [...l[k]].map((c, j) => ({c, nt: (w[k] || '')[j] || 'R', at: g.at + j * g.len / l[k].length, len: g.len / l[k].length})))); });
  { const tail = [].concat(...rows).reverse().find(x => x.c !== '-'); if (tail && bassHit(tail.c)) cur = {held: true, nt: tail.nt}; }   // it begins with a hold: the last note comes over the loop and is struck again
  for (let b = 0; b < nb; b++) rows[b % rows.length].forEach(x => { const t = b * bar + x.at; if (t >= total - 0.02) return; const end = Math.min(total, t + x.len);
    if (bassHit(x.c)) hits.push(cur = {t, end, c: x.c, nt: x.nt}); else if (x.c === '.') cur = null; else if (cur) { if (cur.held) hits.push(cur = {t, end, c: 'n', nt: cur.nt}); else cur.end = end; } });
  // a note held into a new chord is struck again there, unless it stays the same
  hits = [].concat(...hits.map(h => { const l = [h]; if (/[GXMgxm]/.test(h.c)) return l; let s = slotAt(h.t), was = bassRiffPitch(H, slots, s, h.nt, null, false); while (endOf(s) < h.end - 1e-4) { const at = endOf(s++), p = bassRiffPitch(H, slots, s, h.nt, null, false); if (p === was) continue; was = p; const x = l[l.length - 1]; l.push({t: at, end: x.end, c: 'n', nt: h.nt === '>' ? 'R' : h.nt, re: true}); x.end = at; } return l; }));
  const out = []; let prev = null;
  hits.forEach((h, k) => {
    const i = slotAt(h.t), nx = hits[k + 1], C = h.c.toUpperCase(), acc = h.c === C, len = h.end - h.t, p = bassRiffPitch(H, slots, i, h.nt, prev, !nx || nx.t >= endOf(i) - 1e-4), v = x => Math.max(1, Math.min(127, Math.round(x)));
    const f = h.t - Math.floor(h.t + 1e-9), eq = (a, b) => Math.abs(a - b) < 1e-4, sw = (R.swing || 0) > 0 && mt.beat === 1 && !h.re ? eq(f, 0.5) ? R.swing / 6 : eq(f, 0.25) || eq(f, 0.75) ? R.swing / 12 : 0 : 0;   // (struck again at a chord change: it stands on the change, which may fall inside a triplet)
    const loud = v(base + (acc ? 10 : _RE.accentAt(meter, h.t) ? 4 : -4)), t = h.t + sw; let d = Math.max(0.05, len - (1 - gate) * 0.6 * Math.min(1, len) - sw); if (nx) d = Math.min(d, nx.t - h.t - 0.02 - sw); d = Math.max(0.05, d); prev = p;
    const ev = (t, d, p, v, m) => out.push([t, d, p, v, 2].concat(m ? [m] : []));
    if (C === 'G') return ev(t, Math.min(d, 0.12), p, v(base * (acc ? 0.52 : 0.42)), BASS_GHOST);
    if (C === 'X') return ev(t, Math.min(d, 40 * ms), p, v(base * (acc ? 0.8 : 0.7)), BASS_DEAD);
    if (C === 'M') return ev(t, Math.min(d, 110 * ms), p, v(loud * 0.88), BASS_MUTE);
    if (C === 'S' || C === 'P') return ev(t, d, p, loud, C === 'S' ? BASS_SLAP : BASS_POP);
    // two notes for one hit, where there is time to hear them: below 240 ms a slide, below 180 ms a hammer-on or pull-off is the plain note
    if (C === 'L' && d >= 240 * ms) { const g = Math.max(0.06, 80 * ms); let from = bassWalk(H, i, slots, p, -2); if (from < H.lo) from = bassWalk(H, i, slots, p, 2); if (from > H.hi) from = p + 2 <= H.hi ? p + 2 : p - 2; ev(t, g - 0.01, from, loud); return ev(t + g, d - g, p, loud, BASS_SLIDE); }   // from two steps of the key below; at the bottom of the neck from above
    if ((C === 'H' || C === 'D') && d >= 180 * ms && bassWalk(H, i, slots, p, 1) <= H.hi) { const up = bassWalk(H, i, slots, p, 1), g = Math.max(90 * ms, Math.min(d / 2, 0.5)); ev(t, g - 0.01, C === 'H' ? p : up, loud); return ev(t + g, d - g, C === 'H' ? up : p, v(loud - 6), C === 'H' ? BASS_HAM : BASS_PULL); }   // (on the top note of Range there is no next note to hammer: the plain note)
    if (C === 'F' && d >= 300 * ms) return ev(t, d, p, loud, BASS_FALL);
    if (C === 'Z') return ev(t, d, p + 12, loud, BASS_HARM);
    ev(t, d, p, loud); });
  return out;
}
// the riff that plays → one of your own: evs [t, d, p, v, mark] on the straight grid, of the whole progression. At most eight bars
function bassRiffFrom(evs, slots, R, B, vel) {
  const H = bassHand(slots, R, B), mt = rMeterOf(R.meter), bar = mt.bar, m0 = riffBarOf(R.meter), base = vel || 100, gate = Math.max(0.05, Math.min(1, typeof B.gate === 'number' && isFinite(B.gate) ? B.gate : 0.85)), starts = []; let total = 0; slots.forEach(sl => { starts.push(total); total += sl.beats; });
  if (!slots.length) return null;
  const slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-4) i++; return i; }, endOf = i => i + 1 < starts.length ? starts[i + 1] : total, nb = Math.min(8, Math.max(1, Math.ceil(total / bar - 1e-6))), l = evs.slice().sort((a, b) => a[0] - b[0]);
  const cells = riffCells(RIFF_BARS[m0], mt), nc = cells.length, beats = Array.from({length: nb * nc}, (_, q) => { const g = cells[q % nc], at = Math.floor(q / nc) * bar + g.at, n = l.filter(e => e[0] >= at - 0.02 && e[0] < at + g.len - 0.02).map(e => e[0] - at), off = m => n.reduce((a, x) => a + Math.abs(x * m - Math.round(x * m)) / m, 0), z = g.w === 4 && off(3) < off(4) - 1e-3 ? 3 : g.w; return {at, len: g.len, c: Array(z).fill('.'), n: Array(z).fill('R')}; });
  let prev = null; l.forEach((e, k) => {
    const b0 = beats.findIndex(g => e[0] >= g.at - 0.02 && e[0] < g.at + g.len - 0.02), x = beats[b0]; if (!x) return; const z = x.c.length, at = Math.min(z - 1, Math.max(0, Math.round((e[0] - x.at) * z / x.len))), i = slotAt(e[0]), nx = l[k + 1], room = Math.min(nx ? nx[0] : total, endOf(i)) - e[0], p = e[2]; if (bassHit(x.c[at])) return;
    const m = {[BASS_GHOST]: 'g', [BASS_DEAD]: 'x', [BASS_SLAP]: 's', [BASS_POP]: 'p'}[e[4]] || 'n', last = !nx || nx[0] >= endOf(i) - 1e-4;
    x.c[at] = e[3] >= Math.min(127, base + 10) && m !== 'g' && m !== 'x' ? m.toUpperCase() : m;
    let note = ['R', '5', '3', '8'].find(c => bassRiffPitch(H, slots, i, c, prev, last) === p); if (note == null && last && bassRiffPitch(H, slots, i, '>', prev, true) === p) note = '>';
    if (note == null) { const s = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, 9, 10, 11, 12, 13], dist = n => Math.abs(H.fold(bassWalk(H, i, slots, H.root(slots[i].ch), n)) - p); note = bassStepChar(s.reduce((a, n) => dist(n) < dist(a) ? n : a, 1)); }
    x.n[at] = note; prev = p;
    // held as far as it rings, step by step
    /* held as far as it rings: of the steps up to the next note or chord, as many as bring the length it will then play (see bassRiffEvents: the painted length less the Gate's gap)
       nearest to the one heard. A ghost, a dead note and what the next note cuts short take one step */
    const t0 = x.at + at * x.len / z, cells = []; { let b = b0, j = at; for (;;) { if (++j >= beats[b].c.length) { j = 0; if (++b >= beats.length) break; } const at2 = beats[b].at + j * beats[b].len / beats[b].c.length; if (at2 >= e[0] + room - 0.03) break; cells.push([b, j, at2]); } }
    const dOf = L => { let d = Math.max(0.05, L - (1 - gate) * 0.6 * Math.min(1, L)); if (nx) d = Math.min(d, nx[0] - e[0] - 0.02); return Math.max(0.05, d); }, lenOf = k => (k < cells.length ? cells[k][2] : Math.min(e[0] + room, nb * bar)) - t0;
    let best = 0; if (m === 'n' || m === 's' || m === 'p') for (let k = 1; k <= cells.length; k++) if (Math.abs(dOf(lenOf(k)) - e[1]) < Math.abs(dOf(lenOf(best)) - e[1]) - 1e-6) best = k;
    for (let k = 0; k < best; k++) beats[cells[k][0]].c[cells[k][1]] = '-'; });
  const bars = [], nt = []; for (let b = 0; b < nb; b++) { const s = beats.slice(b * nc, b * nc + nc); bars.push(s.map(x => x.c.join('')).join(' ')); nt.push(s.map(x => x.n.join('')).join(' ')); }
  const n = RIFF_LEN.find(L => bars.every((x, b) => b % L >= nb || x === bars[b % L] && nt[b] === nt[b % L])) || 8;
  return bassRiffNorm({bars: Array.from({length: n}, (_, b) => bars[b % nb]), nt: Array.from({length: n}, (_, b) => nt[b % nb]), m: m0});
}
/* ---- a line of your own for a lead: lead.mine 1 and lead.riff (riffs {m} for the other bars) {bars: 1 to 16 strings of cells; a quarter has 4 letters (16ths), 3 (a triplet) or 6 (a fast triplet), a dotted quarter 6; nt: the same shape, numbers with commas; from: the style it is played in; even: never swung, while it has triplets}
   N note, B bend, V vibrato, S slid into, H hammered on or pulled off, G a grace note from a half tone below, D double stop, M muted, T tremolo (capitals: accented) · - held · . rest
   A note is written as steps of the key from the chord's root, and quarters for half tones on top (3.25: the third step up and a half tone), so the line follows the chords */
const LEAD_MARKS = [['N', 'Note'], ['B', 'Bend'], ['V', 'Vibrato'], ['S', 'Slide'], ['H', 'Hammer / pull'], ['G', 'Grace note'], ['D', 'Double stop'], ['M', 'Muted'], ['T', 'Tremolo'], ['-', 'Hold'], ['.', 'Rest']], LEAD_LEN = [1, 2, 4, 8, 12, 16], LEAD_CELL = /^[NnBbVvSsHhGgDdMmTt.-]+$/;
const lineShape = q => RIFF_BARS[q && q.m] || [4, 4, 4, 4];
const lineBeats = (bar, sh) => { const l = String(bar).split(' ').filter(Boolean); return sh.map((w, k) => (l[k] && LEAD_CELL.test(l[k]) && (l[k].length === w || w === 4 && (l[k].length === 3 || l[k].length === 6)) ? l[k] : '.'.repeat(w))); };
const lineNotes = (bar, nt, sh) => { const l = typeof nt === 'string' ? nt.split(' ') : []; return lineBeats(bar, sh).map((b, k) => { const x = (l[k] || '').split(','); return [...b].map((c, i) => { const v = x.length === b.length && bassHit(c) && x[i] !== '' ? +x[i] : 0; return Number.isFinite(v) && Math.abs(v) <= 60 ? Math.round(v * 4) / 4 : 0; }); }); };
const lineText = rows => rows.map(b => b.join(',')).join(' ');
function leadLineNorm(q) {
  if (!q || typeof q !== 'object' || !Array.isArray(q.bars) || !q.bars.length || !q.bars.every(x => typeof x === 'string')) return null;
  const sh = lineShape(q), n = LEAD_LEN.filter(x => x <= q.bars.length).pop(), bars = q.bars.slice(0, n).map(b => lineBeats(b, sh).join(' '));
  return {bars, nt: bars.map((b, i) => lineText(lineNotes(b, Array.isArray(q.nt) ? q.nt[i] : null, sh))), ...(RIFF_BARS[q.m] ? {m: q.m} : null), ...(typeof q.from === 'string' ? {from: q.from} : null), ...(q.even && bars.some(b => b.split(' ').some(x => x.length === 3)) ? {even: 1} : null)};
}
// the pitch of a written note over a chord, and back. home: the chord's root, a fourth below to a tritone above the key's own note
const lineHome = (ch, key) => 57 + _RE.mod12(key.root - 9) + _RE.mod12(ch.root - key.root + 5) - 5;
function linePitch(ch, key, v, lo, hi) {
  const set = new Set(_RE.scalePcs(key)), n = Math.floor(v), d = n < 0 ? -1 : 1; let p = lineHome(ch, key); for (let k = Math.abs(n), g = 0; k > 0 && g < 200; g++) { p += d; if (set.has(_RE.mod12(p))) k--; }
  p += Math.round((v - n) * 4); if (lo != null) { while (p < lo) p += 12; while (p > hi) p -= 12; } return p;
}
function lineStep(ch, key, p) {
  const set = new Set(_RE.scalePcs(key)), h = lineHome(ch, key); let n = 0, at = h;
  if (p >= h) for (let x = h + 1; x <= p; x++) { if (set.has(_RE.mod12(x))) { n++; at = x; } } else for (let x = h - 1; at > p && x > -40; x--) if (set.has(_RE.mod12(x))) { n--; at = x; }
  return n + Math.min(3, p - at) / 4;
}
// one step: its mark and, where something is struck, its note (left out: the one it had) · the division of one beat · the length · one bar onto the others
function leadLineSet(q, bar, beat, i, c, note) {
  const o = leadLineNorm(q); if (!o || !o.bars[bar] || !(c == null || c.length === 1 && LEAD_CELL.test(c))) return o; const sh = lineShape(o), l = lineBeats(o.bars[bar], sh), w = lineNotes(o.bars[bar], o.nt[bar], sh); if (!l[beat] || !(i >= 0 && i < l[beat].length)) return o;
  if (c != null) l[beat] = l[beat].slice(0, i) + c + l[beat].slice(i + 1); if (Number.isFinite(note)) w[beat][i] = note; o.bars[bar] = l.join(' '); o.nt[bar] = lineText(w); return leadLineNorm(o);
}
function leadLineTrip(q, bar, beat) {
  const o = leadLineNorm(q), sh = lineShape(o); if (!o || !o.bars[bar] || sh[beat] !== 4) return o; const l = lineBeats(o.bars[bar], sh), w = lineNotes(o.bars[bar], o.nt[bar], sh), b = l[beat], x = w[beat], z = {4: 3, 3: 6, 6: 4}[b.length];
  const to = Array.from({length: z}, (_, k) => { const c = b[Math.floor(k * b.length / z + 1e-6)]; return bassHit(c) ? '-' : c; }), nt = Array(z).fill(0); [...b].forEach((c, i) => { if (!bassHit(c)) return; let k = Math.min(z - 1, Math.round(i * z / b.length)); if (bassHit(to[k]) && k + 1 < z && Math.abs((k + 1) / z - i / b.length) < 0.2) k++; if (!bassHit(to[k])) { to[k] = c; nt[k] = x[i]; } });
  l[beat] = to.join(''); w[beat] = nt; o.bars[bar] = l.join(' '); o.nt[bar] = lineText(w); return leadLineNorm(o);
}
const leadLineSize = (q, n) => { const o = leadLineNorm(q); if (o && LEAD_LEN.includes(n)) { const L = o.bars.length, f = l => Array.from({length: n}, (_, i) => l[i % L]); o.bars = f(o.bars); o.nt = f(o.nt); } return o; };
const leadLineCopy = (q, bar, to) => { const o = leadLineNorm(q); if (o && o.bars[bar]) { const f = l => l.map((b, i) => to === 'all' || i === to ? l[bar] : b); o.bars = f(o.bars); o.nt = f(o.nt); } return o; };
// what it plays, on the straight grid: [t, d, pitch, velocity, –, mark]; at: the step each comes from. A note held over a chord change stays; one held over the end of the line goes on into its next pass
function leadLineEvents(q, slots, keys, meter, o) {
  const mt = rMeterOf(meter), sh = lineShape(q), cells = riffCells(RIFF_BARS[q.m], mt), out = []; let total = 0, cur = null; const starts = slots.map(s => { const t = total; total += s.beats; return t; }), slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-4) i++; return i; };
  const rows = q.bars.map((b, i) => { const l = lineBeats(b, sh), w = lineNotes(b, q.nt[i], sh); return [].concat(...cells.map((g, k) => [...l[k]].map((c, j) => ({c, n: w[k][j], beat: k, i: j, at: g.at + j * g.len / l[k].length, len: g.len / l[k].length})))); });
  for (let b = 0; b < Math.ceil(total / mt.bar - 1e-6); b++) rows[b % rows.length].forEach(x => { const t = b * mt.bar + x.at; if (t >= total - 0.02) return; const end = Math.min(total, t + x.len);
    if (x.c === '.') cur = null; else if (x.c === '-') { if (cur) cur[1] = end - cur[0]; } else { const i = slotAt(t), v = (o.vel || 96) + (x.c < 'a' ? 10 : -3); cur = [t, end - t, linePitch(slots[i].ch, keys[i], x.n, o.lo, o.hi), Math.max(1, Math.min(127, v)), undefined, x.c.toLowerCase()]; out.push(cur); if (o.at) o.at.push({bar: b, beat: x.beat, i: x.i}); } });
  out.forEach(e => { e[1] = Math.max(0.03, e[1] - 0.04 * Math.min(1, e[1])); }); return out;
}
// the line that plays → one of your own. list: {t, d, p, v, m (its mark)} on the straight grid. At most sixteen bars
function leadLineFrom(list, slots, keys, meter, vel) {
  const mt = rMeterOf(meter), bar = mt.bar, m0 = riffBarOf(meter), cells = riffCells(RIFF_BARS[m0], mt), nc = cells.length; let total = 0; const starts = slots.map(s => { const t = total; total += s.beats; return t; }), slotAt = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-4) i++; return i; }; if (!slots.length) return null;
  const nb = Math.min(16, Math.max(1, Math.ceil(total / bar - 1e-6))), l = list.slice().sort((a, b) => a.t - b.t);
  const beats = Array.from({length: nb * nc}, (_, q) => { const g = cells[q % nc], at = Math.floor(q / nc) * bar + g.at, n = l.filter(e => e.t >= at - 0.02 && e.t < at + g.len - 0.02).map(e => (e.t - at) / g.len); let z = g.w; if (z === 4) { const off = k => n.reduce((a, x) => a + Math.abs(x * k - Math.round(x * k)) / k, 0) + (n.length - new Set(n.map(x => Math.round(x * k))).size); z = [4, 3, 6].reduce((a, k) => (off(k) < off(a) - 1e-3 ? k : a)); } return {at, len: g.len, c: Array(z).fill('.'), n: Array(z).fill(0)}; });
  l.forEach((e, k) => {
    const b0 = beats.findIndex(g => e.t >= g.at - 0.02 && e.t < g.at + g.len - 0.02), x = beats[b0]; if (!x) return; const z = x.c.length, at = Math.min(z - 1, Math.max(0, Math.round((e.t - x.at) * z / x.len))); if (bassHit(x.c[at])) return; const i = slotAt(e.t), nx = l[k + 1], room = (nx ? nx.t : total) - 0.02;
    x.c[at] = e.v >= (vel || 96) + 6 ? e.m.toUpperCase() : e.m; x.n[at] = lineStep(slots[i].ch, keys[i], e.p);
    // held for as many steps as come nearest to its length
    let end = x.at + (at + 1) * x.len / z; for (let b = b0, j = at; ;) { if (++j >= beats[b].c.length) { j = 0; if (++b >= beats.length) break; } const s = beats[b].len / beats[b].c.length, t = beats[b].at + j * s; if (t >= room || e.t + e.d - t < s * 0.5 - 1e-6) break; beats[b].c[j] = '-'; end = t + s; } });
  const bars = [], nt = []; for (let b = 0; b < nb; b++) { const s = beats.slice(b * nc, b * nc + nc); while (s.length < lineShape({m: m0}).length) s.push({c: ['.', '.', '.', '.'], n: [0, 0, 0, 0]}); bars.push(s.map(x => x.c.join('')).join(' ')); nt.push(lineText(s.map(x => x.n))); }
  const n = LEAD_LEN.find(L => bars.every((x, b) => b % L >= nb || x === bars[b % L] && nt[b] === nt[b % L])) || 16;
  return leadLineNorm({bars: Array.from({length: n}, (_, b) => bars[b % nb]), nt: Array.from({length: n}, (_, b) => nt[b % nb]), m: m0});
}
/* ------------------------------------------------------------------ piano: the chords played with two hands
   R.piano {on, style, lh, rh, amt, seed}; absent until first used. Both hands are part 0; left-hand notes carry a 6th element 1.
   Roles, one character per 16th ('-' held, '.' rest).
   Left: R low root, O octave, F root + 5th, W root-5th-10th, S shell, K mid chord, 5 8 T one tone, l m h close triad, A approach, B root + 6th (boogie), N the next chord's root, a beat early (montuno).
   Right: C chord, 2 top two notes, 1 top note, 8 top note in octaves, H next inversion up, l m h single tones, u d the chord with its top note moved a step of the scale up or down. */
const PIANO_STYLES = [
  {id: 'pattern', name: 'Your pattern'},
  {id: 'ballad', name: 'Pop ballad', roll: 14, thumb: true, m: {
    '4/4': {l: ['O-------5---8---', 'O-----5-8---5---', 'W-------8---5---'], r: ['C---2---C---2-1-', 'C-----2-C---2---', 'C---2-1-C---H---']},
    '3/4': {l: ['O---5---8---', 'W-------5---'], r: ['C---2---2---', 'C---2---1-2-']},
    '6/8': {l: ['O-5-8-5-8-5-', 'R-5-8-T-8-5-'], r: ['C-----2-----', 'C-----2---1-']},
    '12/8': {l: ['O-5-8-5-8-5-R-5-8-5-8-5-', 'W-----8-----O-----5-----'], r: ['C-----2-----C-----2---1-', 'C-----2-----H-----2-----']}},
    odd: {l: (g, i) => (i ? '5' : 'O') + '-'.repeat(g * 2 - 1), r: (g, i) => (i ? '2' : 'C') + '-'.repeat(g * 2 - 1)}},
  {id: 'gospel', name: 'Gospel', m: {
    '4/4': {l: ['O-----R-O-----A-', 'O---5-R-O---5-A-'], r: ['C--C--2-C--2--H-', 'C--H--C-2--C--H-', 'C-2C--H-C-2C--2-']},
    '3/4': {l: ['O---5---8-A-', 'O-----R-5-A-'], r: ['C--2--C-2-H-', 'C--C--H-C-2-']},
    '6/8': {l: ['O---5-O---A-', 'O-5-8-O-5-A-'], r: ['C-2-C-H-C-2-', 'C---C-H---2-']},
    '12/8': {l: ['O---5-O---R-O---5-O---A-', 'O-----5---R-O-----5---A-'], r: ['C-2-C-H---C-C-2-C-H---2-', 'C---C-H-C-2-C---C-H-C-2-']}},
    odd: {l: g => 'O-' + '--'.repeat(g - 2) + '5-', r: g => 'C-' + '2-'.repeat(g - 2) + 'H-'}},
  {id: 'house', name: 'House', gate: 0.6, m: {
    '4/4': {l: ['O.....O...O.....', 'O..O..O...O..O..'], r: ['C..C..C...C..C..', 'C..C..H...C..2..', 'C..H..C...H..C..']},
    '3/4': {l: ['O.....O.....', 'O..O..O.....'], r: ['C..C..C..C..', 'C..C..H..2..']},
    '6/8': {l: ['O.....O.....', 'O...O.O...O.'], r: ['C..C..C..C..', 'C.2.C.H.2.C.']},
    '12/8': {l: ['O.....O.....O.....O.....', 'O...O.O...O.O...O.O...O.'], r: ['C...C.C...C.C...C.H...C.', 'C.....C...C.C.....H...C.']}},
    odd: {l: g => 'O.' + '..'.repeat(g - 1), r: g => 'C.' + '..'.repeat(g - 2) + 'C.'}},
  {id: 'neosoul', name: 'Neo-soul', rootless: true, late: 0.03, roll: 18, thumb: true, m: {
    '4/4': {l: ['R-----5-T-------', 'R-------5-----A-', 'S---------R-5---'], r: ['..C-----.C--2---', 'C-----2-..H---1-', '..C---1-2--C----']},
    '3/4': {l: ['R-----5-T---', 'S-------5-A-'], r: ['..C----2--1-', 'C-----H---2-']},
    '6/8': {l: ['R---5-T-----', 'S-----R---A-'], r: ['..C---..2-1-', 'C---2-..H---']},
    '12/8': {l: ['R---5-T-----R---5-T---A-', 'S-----R---5-S-----R---A-'], r: ['..C---..2-1-..C---..H---', 'C---2-..H---C---2-..1-2-']}},
    odd: {l: (g, i) => (i ? '5' : 'R') + '-'.repeat(g * 2 - 1), r: g => '..' + 'C' + '-'.repeat(g * 2 - 3)}},
  {id: 'jazz', name: 'Jazz comping', rootless: true, m: {
    '4/4': {l: ['S-----S.........', 'S.......S-------', 'S-------5---A---'], r: ['......C-.....C-.C-----C.........', 'C-----C.......C-..C-......H-....', '......C.........C-....C.....C-..']},
    '3/4': {l: ['S-------....', 'S-----5---A-'], r: ['C-----C-..C-', '......C---..C-----H-....']},
    '6/8': {l: ['S-----5-----', 'S-----....A-'], r: ['....C---C-..', 'C---C-....H-']},
    '12/8': {l: ['S-----5-----S-----5---A-', 'S-----------S-----5-----'], r: ['....C-......C---C-......', 'C---C-....H-....C-..C-..']}},
    odd: {l: (g, i) => (i ? '5' : 'S') + '-'.repeat(g * 2 - 1), r: g => '..'.repeat(g - 1) + 'C.'}},
  {id: 'alberti', name: 'Alberti', m: {
    '4/4': {l: ['l-h-m-h-l-h-m-h-'], r: ['2---------------', '2-------1---2---', '1-------2-------']},
    '3/4': {l: ['l-h-m-h-m-h-', 'l-m-h-m-h-m-'], r: ['2-----------', '2-------1---']},
    '6/8': {l: ['l-m-h-l-m-h-', 'l-h-m-l-h-m-'], r: ['2-----------', '2-----1-----']},
    '12/8': {l: ['l-m-h-l-m-h-l-m-h-l-m-h-'], r: ['2-----------1-----2-----', '2-----------------------']}},
    odd: {l: g => 'l-' + 'h-m-h-'.slice(0, (g - 1) * 2), r: (g, i) => (i ? '1' : '2') + '-'.repeat(g * 2 - 1)}},
  // ring: the pedal holds the right hand until the chord changes; swell: grows over four bars; fill: how often it fills the end of a bar (pianoFill);
  // chop: the off-beat chops are the style, so Simple keeps them, and a bass that plays elsewhere does not bring the right hand onto the one
  {id: 'flow', name: 'Pop arpeggio', ring: true, spelled: true, fill: 0.2, m: {
    '4/4': {l: ['O-------5-------', 'O-------8---5---', 'W-------8-------'], r: ['l-m-h-m-l-m-h-m-', 'l-m-h-m-h-m-l-m-', 'l-h-m-h-l-h-m-h-', 'C---h-m-l-m-h-m-']},
    '3/4': {l: ['O-------5---', 'W-----------'], r: ['l-m-h-m-h-m-', 'l-h-m-h-l-m-']},
    '6/8': {l: ['O-----5-----', 'W-----8-----'], r: ['l-m-h-m-h-m-', 'l-m-h-l-m-h-']},
    '12/8': {l: ['O-----------5-----------', 'O-----5-----8-----5-----'], r: ['l-m-h-m-h-m-l-m-h-m-h-m-', 'l-m-h-l-m-h-l-m-h-m-h-m-']}},
    odd: {l: (g, i) => (i ? '5' : 'O') + '-'.repeat(g * 2 - 1), r: g => 'l-m-h-m-h-m-h-m-'.slice(0, g * 2)}},
  {id: 'lofi', name: 'Lo-fi', rootless: true, late: 0.06, roll: 24, soft: 16, fill: 0.35, m: {
    '4/4': {l: ['R---------5-----', 'S---------------', 'R-----T---------'], r: ['C---------2-----', 'C-----2---------', '..C-------..1-2-', 'C-------------H-']},
    '3/4': {l: ['R-------5---', 'S-----------'], r: ['C-------2---', '..C-----..1-']},
    '6/8': {l: ['R-----5-----', 'S-----------'], r: ['C-------2---', '..C-----..1-']},
    '12/8': {l: ['R-----------5-----------', 'S-----------T-----------'], r: ['C-------2---C-------....', '..C---------C-------1-2-']}},
    odd: {l: (g, i) => (i ? '5' : 'R') + '-'.repeat(g * 2 - 1), r: (g, i) => (i ? '..2-' : 'C---') + '-'.repeat(g * 2 - 4)}},
  {id: 'montuno', name: 'Latin montuno', gate: 0.7, fill: 0.15, m: {
    '4/4': {l: ['R.....5---..N---', 'R.....5-----8-A-'], r: ['C.8.2.8..8.2.8..C.8..2.8.2.8..2.', 'C..8.2.8..8.2.8.C..8..2.8.2.8.2.', 'C.8..8.2.8..8.2.']},
    '3/4': {l: ['R.....5-N---', 'R...5...8-A-'], r: ['C.8.2.8..8.2', 'C..8.2.8..8.']},
    '6/8': {l: ['R...5-..N---', 'R-..5-..8-A-'], r: ['C.8.2.8.2.8.', 'C..8..8.2.8.']},
    '12/8': {l: ['R-..5-..8---R-..5-..N---', 'R...5---8---R...5---A-..'], r: ['C.8.2.8...8.2.8.2.8...8.', 'C...8.2.8.8.C...8.2.8.2.']}},
    odd: {l: (g, i) => (i ? '5' : 'R') + '-' + '..'.repeat(g - 1), r: (g, i) => (i ? '8.' : 'C.') + '2.8.2.8.2.8.2.'.slice(0, (g - 1) * 2)}},
  {id: 'cinema', name: 'Cinematic', ring: true, swell: 14, roll: 24, m: {
    '4/4': {l: ['O---------------', 'O-------5-------'], r: ['C---------------C-------H-------', 'C-------H-------', 'C-----------2---H-------8-------']},
    '3/4': {l: ['O-----------', 'O-------5---'], r: ['C-----------H-----------', 'C-------H---']},
    '6/8': {l: ['O-----------', 'O-----5-----'], r: ['C-----------H-----------', 'C-----H-----']},
    '12/8': {l: ['O-----------------------', 'O-----------5-----------'], r: ['C-----------H-----------', 'C-----------------H-----']}},
    odd: {l: (g, i) => (i ? '-' : 'O') + '-'.repeat(g * 2 - 1), r: (g, i) => (i ? 'H' : 'C') + '-'.repeat(g * 2 - 1)}},
  {id: 'boogie', name: 'Blues / boogie', swing: 0.8, fill: 0.5, blues: true, m: {
    '4/4': {l: ['F-F-B-B-F-F-B-B-', 'F-F-B-F-F-F-B-F-'], r: ['C---..2-C-....2-', 'C-..C-....C-2-..', 'C-....C-..2-C---']},
    '3/4': {l: ['F-F-B-B-F-F-', 'F-F-B-F-B-F-'], r: ['C---..2-C-..', 'C-..C-..2-..']},
    '6/8': {l: ['F-..F-B-..B-', 'F-F-F-B-B-B-'], r: ['C---..C---2-', 'C-....2-C-..']},
    '12/8': {l: ['F-..F-B-..B-F-..F-B-..B-', 'F-F-F-B-B-B-F-F-F-B-B-B-'], r: ['C---..C---2-C-....2-C-..', 'C-....2-C-..C---2-C---..']}},
    odd: {l: g => 'F-' + 'B-F-B-F-B-F-B-'.slice(0, (g - 1) * 2), r: g => 'C-' + '..'.repeat(g - 2) + '2-'}},
  {id: 'reggae', name: 'Reggae / dub', gate: 0.4, fill: 0.15, chop: true, m: {
    '4/4': {l: ['R-----5-........', 'R---....5-8-....', 'R---......5---..'], r: ['....C.......C...', '....C.C.....C...', '....C.......C.2.', '..C...C...C...C.']},
    '3/4': {l: ['R---....5-..', 'R-----5-....'], r: ['....C...C...', '..C...C...C.']},
    '6/8': {l: ['R-----5-....', 'R---..5---..'], r: ['....C.....C.', '....C...C.C.']},
    '12/8': {l: ['R-----5-....R-....5-....', 'R---..5---..R-----8-....'], r: ['....C.....C.....C.....C.', '......C...........C...C.']}},
    odd: {l: (g, i) => (i ? '5-' : 'R-') + '..'.repeat(g - 1), r: g => '..'.repeat(g - 1) + 'C.'}},
  // ceil: how high the right hand sits; split: Busy divides the slow notes of the broken chord; steady: a pulse without random holes (Simple plays it on the beats);
  // deep: octaves go down where the right hand is in the way of the upper one; tie: a note the next chord also has is held over (pianoTie)
  {id: 'gothic', name: 'Gothic piano', ring: true, swell: 10, ceil: 74, deep: true, split: true, m: {
    '4/4': {l: ['O---------------', 'O-------O-------', 'O-----------5---'], r: ['l---m---h---m---', 'h---m---l---m---', 'l---m---h---m---l---m---8---m---', 'C-------m---h---']},
    '3/4': {l: ['O-----------', 'O-------5---'], r: ['l---m---h---', 'h---m---l---']},
    '6/8': {l: ['O-----------', 'O-----O-----'], r: ['l---m-h---m-', 'h---m-l---m-']},
    '12/8': {l: ['O-----------------------', 'O-----------O-----------'], r: ['l---m-h---m-l---m-8---m-', 'h---m-l---m-h---m-l-----']}},
    odd: {l: (g, i) => (i ? '-' : 'O') + '-'.repeat(g * 2 - 1), r: (g, i) => (i % 2 ? 'h---m---l---m---' : 'l---m---h---m---').slice(0, g * 2)}},
  {id: 'rock', name: 'Rock piano', deep: true, steady: true, m: {
    '4/4': {l: ['O-------O-------', 'O-----O-O-------', 'O---O---O---O---'], r: ['C-C-C-C-C-C-C-C-', 'C-C-C-C---C-C-C-', 'C-C-C-C-C-C-C-C-C-C-C-C---C-C-C-', 'C-C-C-C-C-C-H-H-']},
    '3/4': {l: ['O-------O---', 'O---O---O---'], r: ['C-C-C-C-C-C-', 'C-C-C---C-C-']},
    '6/8': {l: ['O-----O-----', 'O-----5-----'], r: ['C-C-C-C-C-C-', 'C---C-C-C-C-']},
    '12/8': {l: ['O-----O-----O-----O-----', 'O-----------O-----5-----'], r: ['C-C-C-C-C-C-C-C-C-C-C-C-', 'C---C-C-C-C-C---C-C-C-C-']}},
    odd: {l: (g, i) => (i ? '5' : 'O') + '-'.repeat(g * 2 - 1), r: g => 'C-'.repeat(g)}},
  {id: 'synth', name: 'Synthwave keys', deep: true, gate: 0.9, chop: true, steady: true, m: {
    '4/4': {l: ['O-O-O-O-O-O-O-O-', 'R-R-R-O-R-R-R-O-', 'R-RRR-RRR-RRR-RR'], r: ['..C...C...C...C.', '..C...C...C.C.C.', 'C-------..C...C.', '..C...C...C...C.C---..C...C...C.']},
    '3/4': {l: ['O-O-O-O-O-O-', 'R-RRR-RRR-RR'], r: ['..C...C...C.', 'C---..C...C.']},
    '6/8': {l: ['O-R-R-O-R-R-', 'R-R-R-R-R-O-'], r: ['..C.C...C.C.', 'C---C.C---C.']},
    '12/8': {l: ['O-R-R-O-R-R-O-R-R-O-R-R-', 'R-R-R-R-R-O-R-R-R-R-R-O-'], r: ['..C.C...C.C...C.C...C.C.', 'C---C.C---C...C.C...C.C.']}},
    odd: {l: g => 'O-' + 'R-'.repeat(g - 1), r: g => '..C...C...C...C.'.slice(0, g * 2)}},
  {id: 'indie', name: 'Sad indie', soft: 10, steady: true, m: {
    '4/4': {l: ['O---------------', 'O-------5-------', 'R-----5-8-------'], r: ['C---C---u---C---', 'C---C---C---C---C---C---u---d---', 'C-C-C-C-u-u-C-C-', 'C-C-C-C-C-C-C-C-C-C-C-C-d-d-d-d-']},
    '3/4': {l: ['O-----------', 'O-------5---'], r: ['C---C---u---', 'C-C-u-u-C-C-', 'C---C---C---C---d---C---']},
    '6/8': {l: ['O-----------', 'O-----5-----'], r: ['C-C-C-u-u-u-', 'C-C-C-C-C-C-C-C-C-d-d-d-']},
    '12/8': {l: ['O-----------------------', 'O-----------5-----------'], r: ['C-C-C-C-C-C-u-u-u-C-C-C-', 'C-C-C-C-C-C-C-C-C-d-d-d-']}},
    odd: {l: (g, i) => (i ? '-' : 'O') + '-'.repeat(g * 2 - 1), r: (g, i) => (i % 2 ? 'u-' : 'C-').repeat(g)}},
  {id: 'organ', name: 'Organ / pad', swell: 6, tie: true, m: {
    '4/4': {l: ['R---------------', 'R---------------R-------5-------'], r: ['C---------------', 'C-------H-------', 'C---------------C-------u-------', 'C-------u-------']},
    '3/4': {l: ['R-----------'], r: ['C-----------', 'C-------u---', 'C-----------H-----------']},
    '6/8': {l: ['R-----------'], r: ['C-----------', 'C-----u-----', 'C-----------H-----------']},
    '12/8': {l: ['R-----------------------', 'R-----------5-----------'], r: ['C-----------------------', 'C-----------H-----------', 'C-----------u-----------']}},
    odd: {l: (g, i) => (i ? '-' : 'R') + '-'.repeat(g * 2 - 1), r: (g, i) => (i ? '-' : 'C') + '-'.repeat(g * 2 - 1)}},
];
const PIANO_STYLE = Object.assign(Object.create(null), Object.fromEntries(PIANO_STYLES.map(s => [s.id, s])));
const PIANO_LH = [['auto', 'From the style'], ['root', 'Single root'], ['octave', 'Octaves'], ['fifth', 'Root + 5th'], ['tenth', 'Root – 5th – 10th'], ['broken', 'Broken chord'], ['stride', 'Stride'], ['off', 'Off']];
const PIANO_RH = [['auto', 'From the style'], ['C', 'Full chord'], ['2', 'Top two notes'], ['1', 'Top note'], ['8', 'Top note in octaves'], ['H', 'Next inversion up']];
const PIANO_FILL = [['auto', 'From the style'], ['off', 'None'], ['some', 'Some'], ['lots', 'Every bar']];
const PIANO_DEFAULTS = {on: true, style: 'pattern', lh: 'auto', rh: 'auto', fill: 'auto', amt: 0.4, seed: 1};
// whatever was stored → valid settings (null: Block)
function pianoNorm(P) {
  if (!P || typeof P !== 'object' || !P.on) return null;
  const has = (l, v, d) => l.some(x => x[0] === v) ? v : d, a = typeof P.amt === 'number' && Number.isFinite(P.amt) ? P.amt : PIANO_DEFAULTS.amt;
  return {on: true, style: typeof P.style === 'string' && PIANO_STYLE[P.style] ? P.style : 'pattern', lh: has(PIANO_LH, P.lh, 'auto'), rh: has(PIANO_RH, P.rh, 'auto'), fill: has(PIANO_FILL, P.fill, 'auto'),
    amt: Math.max(0, Math.min(1, a)), seed: Number.isFinite(P.seed) ? Math.floor(Math.abs(P.seed)) % 1e9 || 1 : 1};
}
// a left-hand figure for any meter, from its beats (odd meters: from its groups)
function pianoFigure(kind, meter) {
  const mt = rMeterOf(meter), bar = Math.round(mt.bar * 4), hold = c => c + '-'.repeat(bar - 1);
  if (kind === 'root') return hold('R'); if (kind === 'fifth') return hold('F'); if (kind === 'tenth') return hold('W');
  const gs = mt.odd ? mt.groups.map(g => g * 2) : Array.from({length: Math.round(mt.bar / mt.beat)}, () => Math.round(mt.beat * 4));
  if (kind === 'broken') { const c = 'R585', e = mt.beat === 1.5 || mt.odd ? null : bar / 2; return e ? Array.from({length: e}, (_, i) => c[i % 4] + '-').join('') : gs.map(g => 'R-5-8-5-8-5-'.slice(0, g)).join(''); }
  if (kind === 'stride') return mt.odd || mt.beat !== 1 ? gs.map(g => 'O-' + (mt.odd ? 'K-'.repeat(g / 2 - 1) : '--K-')).join('') : gs.map((g, i) => (meter === '3/4' ? !i : i % 2 === 0) ? 'O---' : 'K-..').join('');
  if (kind === 'octave') { let s = ''; gs.forEach((g, i) => { s += (mt.odd || (meter === '3/4' ? !i : i % 2 === 0) ? 'O' : '-') + '-'.repeat(g - 1); }); return s; }
  // 'under': below your own pattern: the root in octaves on the bar, single tones on the other strong beats
  let s = ''; gs.forEach((g, i) => { s += (i === 0 ? 'O' : mt.odd || gs.length < 4 || i === 2 ? (i % 2 ? '5' : gs.length > 2 && !mt.odd && i !== 2 ? '8' : '5') : '-') + '-'.repeat(g - 1); }); return s;
}
// what is shared by all chords of a section: hand positions, the strings of this variation, the melody to stay clear of
function pianoSetup(slots, voicings, R, bpm, vel) {
  const P = pianoNorm(R.piano), st = PIANO_STYLE[P.style], meter = R.meter || '4/4', mt = rMeterOf(meter), m12 = _RE.mod12;
  const keyOf = i => (R._keys && R._keys[i]) || null;
  // one independent random number per position, so that editing one chord never changes the others
  const rnd = (pos, salt) => { const r = hrand((Math.imul(P.seed + 11, 2654435761) ^ Math.imul(pos + 101, 1597334677) ^ Math.imul(salt + 7, 3812015801)) >>> 0); r(); r(); return r(); };
  const pickS = (list, salt) => list[Math.floor(rnd(0, salt) * list.length) % list.length];
  let L = null, H = null;
  if (P.style !== 'pattern') {
    if (mt.odd) { L = mt.groups.map(st.odd.l).join(''); H = mt.groups.map(st.odd.r).join(''); }
    else { const d = st.m[meter] || st.m['4/4']; L = pickS(d.l, 1); H = pickS(d.r, 2); }
  } else L = pianoFigure('under', meter);
  if (P.lh === 'off') L = null; else if (P.lh !== 'auto') L = pianoFigure(P.lh, meter);
  const mel = (R._mel || []).filter(e => e && e.length > 2);
  // the bass plays elsewhere (a generated line, or the bass on its own track): the left hand stays above it
  const keep = R.bass === 'gen' || !!R._keepBass;
  const pools = slots.map((sl, i) => pianoPool(sl, voicings[i], st, !!L || keep, keep && R.bass !== 'gen'));
  const ceil = mel.length ? Math.max(72, Math.min(84, (R._melLow || 67) + 5, st.ceil || 84)) : st.ceil || 84, floor = keep ? 57 : 55;
  let shift = 0, best = Infinity;
  for (const sh of [0, 12, -12, 24]) { let c = 0; pools.forEach(p => { if (p.custom || !p.rh.length) return; c += Math.max(0, floor - p.rh[0] - sh) * 2 + Math.max(0, p.rh[p.rh.length - 1] + sh - ceil) * 1.5; }); if (c < best - 1e-9) { best = c; shift = sh; } }
  pools.forEach(p => { if (!p.custom) p.rh = p.rh.map(x => { x += shift; while (x > 108) x -= 12; while (x < 36) x += 12; return x; }).sort((a, b) => a - b); });
  // left-hand roots: each one as near as possible to the one before
  const rootAt = (ch, prev) => { let b = 33 + m12((ch.bass != null ? ch.bass : ch.root) - 33); if (b + 12 <= 47 && Math.abs(b + 12 - prev) < Math.abs(b - prev)) b += 12; return b; };
  let prev = 40; const roots = slots.map(sl => (prev = rootAt(sl.ch, prev)));
  const after = R._after ? rootAt(R._after, 40) : null;   // where the next section's (or the loop's) first root will be
  let sum = 0; const ends = slots.map(sl => (sum += sl.beats));
  return {P, st, L, H, meter, mt, rnd, mel, keep, pools, roots, after, keyOf, ceil, bpm: bpm || 120, vel, R, slotEnd: i => ends[i]};
}
// the right hand's notes for one chord (and, in a hand-made voicing, the left hand's)
function pianoPool(sl, v, st, covered, bassOut) {
  if (v.custom) {   // played exactly as written: split at the widest gap in the low half
    const n = [...new Set(v.notes)].sort((a, b) => a - b); let at = -1, w = 4;
    for (let i = 0; i + 1 < n.length; i++) if (n[i] < 60 && n[i + 1] - n[i] > w) { w = n[i + 1] - n[i]; at = i; }
    return covered && at >= 0 ? {custom: true, lh: n.slice(0, at + 1), rh: n.slice(at + 1)} : {custom: true, lh: [], rh: n};
  }
  let n = [...new Set(v.upper)].sort((a, b) => a - b);
  while (n.length > 1 && n[n.length - 1] - n[0] > 14) n = [...new Set(n.slice(1).concat(n[0] + 12))].sort((a, b) => a - b);   // folded from below: the top note stays
  const m12 = _RE.mod12, iv = _RE.chordIv(sl.ch), root = m12(sl.ch.root), top = n[n.length - 1];
  if ((st.rootless || n.length > 4) && covered && new Set(n.map(m12)).size >= 4 && n.some(p => m12(p) !== root)) n = n.filter(p => m12(p) !== root || p === top);
  while (n.length > 5) { let j = 0, w = Infinity; n.forEach((p, i) => { if (p === top) return; const q = _RE.toneWeight(sl.ch, m12(p - root), iv, covered); if (q < w) { w = q; j = i; } }); n.splice(j, 1); }
  return {custom: false, lh: [], rh: n};
}
// the next inversion up is playable: within reach, under the ceiling, no semitone against the note that moves up
const pianoUp = (rh, ceil) => rh.length > 1 && rh[0] + 12 <= ceil && rh[0] + 12 - rh[1] <= 14 && !rh.some(q => Math.abs(q - rh[0] - 12) === 1);
// a fill: two to four single notes (steps of the scale, or the chord's own) that end a step from the note the next hit has on top
function pianoFill(a, e, i, sl, X, low) {
  const {P, rnd, keyOf, ceil, st, bpm} = X, m12 = _RE.mod12, key = keyOf(i), pos = Math.round((e - 1) * 24), rh = X.pools[i].rh, top = rh[rh.length - 1];
  const same = e < X.slotEnd(i) - 1e-6, nx = same ? X.pools[i] : X.pools[i + 1] || X.pools[0], n1 = nx.rh, own = _RE.chordPcs(sl.ch);
  const c = P.rh !== 'auto' ? P.rh : P.style !== 'pattern' && X.H ? X.H[Math.round((same || i + 1 < X.pools.length ? e : 0) * 4) % X.H.length] : 'C';   // what the right hand plays there
  const to = !n1.length || nx.custom ? top : c === 'l' ? n1[0] : c === 'm' ? n1[n1.length >> 1] : c === 'H' && pianoUp(n1, ceil) ? n1[0] + 12 : n1[n1.length - 1];
  const mel = key && st.blues && _RM ? _RM.melScale(key, {scale: 'blues'}) : null, sc0 = key ? (mel ? [...mel.pcs] : _RE.scalePcs(key)) : own;
  // a chord from outside the scale: its own notes go in, and the scale note each of them replaces (the one below a raised note, above a lowered one) stays out
  const ivs = own.map(p => m12(p - sl.ch.root)), rootIn = sc0.includes(m12(sl.ch.root)), dim = ivs.includes(3) && ivs.includes(6);
  const raised = q => { const iv = m12(q - sl.ch.root); return rootIn ? [2, 4, 7, 9, 11].includes(iv) || iv === 8 && ivs.includes(4) : dim; };
  const from = c === 'l' ? rh[0] : top, out = own.filter(p => !sc0.includes(p)), drop = out.map(q => m12(q + (raised(q) ? -1 : 1))), sc = sc0.filter(p => own.includes(p) || !drop.includes(p)).concat(out);
  const line = pcs => { const o = []; for (let p = Math.max(low, 55); p <= ceil + 5; p++) if (pcs.includes(m12(p))) o.push(p); return o; };
  const all = [];
  [[sc0.length > 7 ? own : sc, 2], [own, 1]].forEach(([pcs, w]) => { const l = line(pcs);
    for (const dir of [1, -1]) for (const n of [2, 3, 4]) { if (n === 4 && bpm > 138) continue;
      const near = l.filter(p => dir > 0 ? p < to : p > to), q = dir > 0 ? near.slice(-n) : near.slice(0, n).reverse();   // walks up (or down) to the next top note
      if (q.length < n || !own.includes(m12(q[0])) || Math.abs(q[n - 1] - to) > 4 || Math.abs(q[0] - from) > 9) continue;
      for (let z = 0; z < w; z++) all.push(q); } });
  if (!all.length) return null;
  const q = all[Math.floor(rnd(pos, 14) * all.length) % all.length], n = q.length;
  const at = n === 2 ? [0, 0.5] : n === 4 ? [0, 0.25, 0.5, 0.75] : st.swing && X.mt.beat === 1 ? [0, 1 / 3, 2 / 3] : rnd(pos, 15) < 0.5 ? [0, 0.5, 0.75] : [0, 0.25, 0.5];   // triplets only in a shuffle
  return q.map((p, k) => ({t: a + at[k], d: (k + 1 < n ? at[k + 1] : 1) - at[k], c: 'n', n: [p], held: true, run: true}));
}
// one chord slot → {upper, bass, hits}, like slotRhythm
function pianoSlot(i, sl, t0, X, slots) {
  const {P, st, mt, rnd, R, keep, mel} = X, pool = X.pools[i], m12 = _RE.mod12, end = t0 + sl.beats, up = [], hits = [];
  const human = R.human || 0, acc = (R.accent == null ? 0.6 : R.accent) / 0.6, key = X.keyOf(i), lead = key ? m12(key.root + 11) : -1;
  const rh = pool.rh, top = rh[rh.length - 1], ownPat = !!sl.rh || P.style === 'pattern';
  // the right hand's string: the style's, or this chord's own rhythm
  let rs = X.H, rst = 0.25;
  if (ownPat) {
    const own = sl.rh === 'custom' && sl.rhCustom && /^[Xx\-.]+$/.test(sl.rhCustom), pid = sl.rh || R.pattern;
    rs = own ? sl.rhCustom : patternString(pid, R); rst = GRIDS[own ? (sl.rhGrid || '16') : patternGrid(pid, R)] || 0.25;
  }
  const swing = t => { if (mt.beat !== 1) return 0; const f = t - Math.floor(t + 1e-9), s = R.swing || 0; return Math.abs(f - 0.5) < 1e-4 ? s / 6 : Math.abs(f - 0.25) < 1e-4 || Math.abs(f - 0.75) < 1e-4 ? s / 12 : 0; };
  const rsw = t => rst === 0.25 ? swing(t) : 0;   // triplet grids are never swung
  const posOf = t => Math.round(t * 24);
  // the hits of a string inside this chord: [{t, d, c}]; force: the chord must be played on its first step
  const walk = (str, step, force) => {
    if (str == null) return [{t: t0, d: sl.beats, c: 'C', held: true}];
    const n = Math.max(1, Math.round(sl.beats / step)), g0 = Math.round(t0 / step), Lp = str.length, at = s => str[(g0 + s) % Lp], out = [], on = c => c !== '-' && c !== '.';
    for (let s = 0; s < n; s++) {
      let c = at(s), forced = false;
      if (s === 0 && !on(c)) { let k = 1; while (k < n && !on(at(k))) k++; if (c === '-' || k >= n || force) { c = '!'; forced = true; } }
      if (!on(c)) continue;
      let k = 1; while (s + k < n && (forced ? !on(at(s + k)) : at(s + k) === '-')) k++;
      out.push({t: t0 + s * step, d: Math.min(k * step, end - t0 - s * step), c, held: k > 1});
      if (sl.beats < 1 - 1e-6) break;   // a very short chord: just its first hit
    }
    return out;
  };
  const accented = t => _RE.accentAt(X.meter, t), first = t => Math.abs(t - t0) < 1e-6;
  // ---- right hand: which form of the chord each hit plays
  const chop = !!st.chop && !ownPat, steady = !!st.steady && !ownPat, tie = !!st.tie && !ownPat, onBeat = t => accented(t) || !mt.odd && Math.abs(t / mt.beat - Math.round(t / mt.beat)) < 1e-6;
  let R1 = rh.length ? walk(rs, rst, (!X.L || keep) && !(chop && keep)) : [];
  const forms = ['C', '2', 'H', 'C', '1'];
  R1.forEach((h, k) => {
    const x = rnd(posOf(h.t), 3), strong = first(h.t) || accented(h.t);
    if (h.c === 'X' || h.c === 'x' || h.c === '!') { h.big = h.c === 'X'; h.c = first(h.t) || h.c === 'X' && strong || x > 0.25 + P.amt * 0.75 ? 'C' : forms[Math.floor(rnd(posOf(h.t), 4) * 5) % 5]; }
    else if (steady) { if (h.c === 'C' && k && !strong && P.amt > 0.3 && x < (P.amt - 0.3) * 0.7) h.c = '2'; }   // a pulse: only lighter here and there
    else if (!strong && x < 0.1 + P.amt * 0.4) h.c = ({C: 'H2', 2: '1C', 1: '2l', H: 'C2'}[h.c] || h.c)[Math.floor(rnd(posOf(h.t), 5) * 2) % 2] || h.c;   // the same figure, turned a little differently
    if (first(h.t) && /[218]/.test(h.c) && !/l/.test(X.L || '')) h.c = 'C';   // a new chord is stated whole, unless the left hand spells it out
    if (/[ud]/.test(h.c) && first(h.t)) h.c = 'C';
    if (P.rh !== 'auto') h.c = P.rh;
    if (R._fill && sl.rh) h.c = first(h.t) ? 'C' : (posOf(h.t) / 24 - t0) / sl.beats > 0.5 ? 'H' : 'C';
  });
  if (P.amt < 0.3 && steady && !chop) R1 = R1.filter((h, k) => !k || first(h.t) || onBeat(h.t));
  else if (P.amt < 0.3 && !chop) R1 = R1.filter((h, k) => !k || first(h.t) || accented(h.t) || rnd(posOf(h.t), 6) > (0.3 - P.amt) / 0.3);   // simple: the off-beats go first
  if (st.split && !ownPat && P.amt > 0.5) {   // busy: the slow notes of the broken chord divide
    R1.slice().forEach(h => { const t = h.t + 0.5; if (!/[lmh]/.test(h.c) || h.d < 1 - 1e-6 || t > end - 0.5 + 1e-6 || rnd(posOf(t), 16) > (P.amt - 0.5) * 1.6) return; R1.push({t, d: h.d - 0.5, c: h.c === 'm' ? 'l' : 'm', held: true}); h.d = 0.5; });
    R1.sort((p, q) => p.t - q.t);
  }
  if (!R1.length && rh.length && (!X.L || keep)) R1 = [{t: t0, d: sl.beats, c: 'C', held: true}];
  if (rh.length > 3) { let k = 0; R1.forEach(h => { if (h.c === 'm') h.n = [rh[1 + k++ % (rh.length - 2)]]; }); }   // a broken chord of four or five notes takes its inner notes in turn
  if (st.split && !ownPat && R1.length && P.rh === 'auto') {   // a slow broken chord with no time for all its notes (a short chord, a 7th in 3/4) begins with the whole chord
    const n = Math.min(sl.beats, mt.bar), k = c => R1.filter(h => h.c === c && h.t < t0 + n - 1e-6).length; if (!k('l') || !(k('h') + k('8')) || k('m') < rh.length - 2) R1[0].c = 'C', delete R1[0].n;
  }
  R1.forEach(h => hits.push(h.t + rsw(h.t)));   // what a bass that follows the chords locks to (before the melody thins them)
  // a busy melody: the right hand leaves room
  const melIn = (a, b) => mel.filter(e => e[0] >= a - 1e-6 && e[0] < b - 1e-6).length;
  if (mel.length) R1 = R1.filter(h => { const b = Math.floor(h.t / mt.beat + 1e-6) * mt.beat; if (melIn(b, b + mt.beat) < 2) return true; if (!first(h.t) && !accented(h.t)) return false; if (h.c === 'C' && !first(h.t)) h.c = '2'; return true; });
  const seventh = _RE.chordIv(sl.ch).map(m12).filter(x => x === 10 || x === 11).map(x => m12(sl.ch.root + x));
  const two = () => { let j = rh.length - 2; while (j > 0 && top - rh[j] < 3) j--; return j >= 0 ? [rh[j], top] : [top]; };
  // the top note a step up or down (then back): never a chord tone's neighbour by a semitone, or it would clash with it.
  // Its own tone may still sound below (lower in this hand, or the root or the 5th in the left hand or the bass): then not the semitone above it either, a minor 9th
  const moved = c => {
    if (!key || pool.custom || rh.length < 2) return rh;
    const bt = bassChordTones(sl.ch), below = P.lh !== 'auto' || keep || rh.slice(0, -1).some(q => m12(q - top) === 0) || [bt.bassPc, m12(sl.ch.root), bt.fifthPc].includes(m12(top));
    const sc = _RE.scalePcs(key), rest = _RE.chordPcs(sl.ch).filter(p => p !== m12(top)), away = p => Math.min(m12(p), m12(-p)), ok = p => sc.includes(m12(p)) && p <= X.ceil + 3 && p > rh[rh.length - 2] + 1 && p - rh[0] <= 14 && rest.every(q => away(p - q) >= 2) && !(below && m12(p - top) === 1);
    const up = [1, 2, 3].map(k => top + k).find(ok), dn = [1, 2, 3].map(k => top - k).find(ok), p = c === 'u' ? up || dn : dn || up;
    return p ? rh.slice(0, -1).concat(p) : rh;
  };
  const form = c => {
    if (c === 'u' || c === 'd') return moved(c);
    if (c === '1' || c === 'h') return [top];
    if (c === 'l') return [rh[0]]; if (c === 'm') return [rh[Math.floor(rh.length / 2)]];
    if (c === '2') return two();
    if (c === '8') return pool.custom || m12(top) === lead || seventh.includes(m12(top)) || top - 12 < 48 ? two() : [top - 12, top];   // never doubles a leading tone or a 7th
    if (c === 'H' && !pool.custom && pianoUp(rh, X.ceil)) return [...new Set(rh.slice(1).concat(rh[0] + 12))].sort((a, b) => a - b);
    return rh;
  };
  const rhLow = Math.min(...R1.map(h => Math.min(...form(h.c))), ...(rh.length ? [rh[0]] : [128]));
  // ---- fills: the last beat of a bar runs into the next chord (a pushed chord comes early, and so does the fill)
  const fp = P.fill === 'lots' ? 1 : P.fill === 'some' ? 0.45 : P.fill === 'off' ? 0 : ownPat ? 0 : (st.fill || 0) * (0.4 + P.amt * 1.5); let cut = null;
  if (fp > 0 && rh.length > 1 && !pool.custom && !sl.rh) {
    for (let b = Math.floor(t0 / mt.bar + 1e-6) * mt.bar; b < end - 1e-6; b += mt.bar) {
      const e = Math.min(end, b + mt.bar), a = e - 1 - (e > end - 1e-6 && i + 1 < slots.length ? Math.max(0, +R.push || 0) : 0); if (a < t0 + 1 - 1e-6 || a < b + mt.bar / 2 - 1e-6 || rnd(posOf(b), 13) >= fp || mel.some(m => m[0] < e - 1e-6 && m[0] + m[1] > a + 1e-6)) continue;
      const f = pianoFill(a, e, i, sl, X, Number.isFinite(rhLow) && rhLow < 128 ? rhLow : 55); if (!f) continue;
      R1 = R1.filter(h => h.t < a - 1e-6 || h.t >= e - 1e-6); R1.forEach(h => { if (h.t < a && h.t + h.d > a) h.d = a - h.t; });
      R1.push(...f); (cut = cut || []).push(a);
    }
    R1.sort((p, q) => p.t - q.t);
  }
  // ---- answers: a little figure in the gap at the end of a bar, more often the busier it is
  if (P.amt > 0.5 && P.fill === 'auto' && !st.fill && !st.swell && P.rh === 'auto' && rh.length > 1 && !pool.custom && !sl.rh) {
    const nx = X.pools[i + 1] || X.pools[0], ext = [...new Set(rh.concat(rh.map(p => p + 12)))].filter(p => p <= X.ceil + 5).sort((a, b) => a - b), ti = ext.indexOf(top);
    for (let b = Math.floor(t0 / mt.bar + 1e-6) * mt.bar; b < end - 1e-6; b += mt.bar) {
      const e = Math.min(end, b + mt.bar), a = e - 1; if (a < t0 + 1 - 1e-6 || a < b + mt.bar / 2 - 1e-6) continue;
      if (R1.some(h => h.t > a - 0.3 && h.t < e - 1e-6) || rnd(posOf(b), 8) > (P.amt - 0.5) * 1.8 || mel.some(m => m[0] < e && m[0] + m[1] > a)) continue;
      const dir = rnd(posOf(b), 9) < 0.5 ? 1 : -1, j1 = Math.max(0, Math.min(ext.length - 1, ti + dir));
      const near = [j1 - 1, j1 + 1, ti].filter(j => j >= 0 && j < ext.length && j !== j1).map(j => ({j, d: nx && nx.rh.length ? Math.min(...nx.rh.map(q => Math.abs(q - ext[j]))) : 0})).sort((p, q) => p.d - q.d);   // leads to the next chord
      R1.push({t: a, d: 0.5, c: 'n', n: [ext[j1]], held: true}); if (near.length) R1.push({t: a + 0.5, d: 0.5, c: 'n', n: [ext[near[0].j]], held: true});
    }
    R1.sort((p, q) => p.t - q.t);
  }
  // busy: the thumb rocks on the off-beat under a held chord
  if (P.amt > 0.6 && st.thumb && !ownPat && P.rh === 'auto' && rh.length > 2 && !pool.custom) {
    R1.slice().forEach(h => { const t = h.t + 0.5; if (!h.held || h.c === 'n' || h.d < 1 - 1e-6 || t > end - 0.5 + 1e-6 || rnd(posOf(t), 12) > (P.amt - 0.6) * 2.5) return;
      if (R1.some(q => Math.abs(q.t - t) < 0.26) || mel.some(m => m[0] < t + 0.5 - 1e-6 && m[0] + m[1] > t + 1e-6)) return;
      R1.push({t, d: 0.5, c: 'l', soft: true, held: true}); });
    R1.sort((p, q) => p.t - q.t);
  }
  if (tie || steady && P.amt < 0.3 && !chop) R1.forEach((h, k) => { h.d = (R1[k + 1] ? R1[k + 1].t : end) - h.t; });   // no holes where a hit was left out
  const note = (t, d, p, v, hand) => { const s = Math.max(t0, t); if (s >= end - 0.02) return; const e = [s, Math.max(0.03, Math.min(d - (s - t), end - s)), p, Math.max(1, Math.min(127, Math.round(v))), 0]; if (hand) e.push(1); up.push(e); };
  const spread = ms => ms / 1000 * X.bpm / 60, jit = (t, salt) => (rnd(posOf(t), salt) * 2 - 1) * human * 0.03, vj = (t, p) => (rnd(posOf(t), 40 + p) * 2 - 1) * human * 22;
  const swell = t => st.swell ? ((t / mt.bar % 4) / 4 - 0.6) * st.swell : 0;
  R1.forEach(h => {
    let ns = h.n || form(h.c);
    if (mel.length && !pool.custom) {   // stay out of the melody's way
      const snd = mel.filter(m => m[0] < h.t + h.d - 1e-6 && m[0] + m[1] > h.t + 1e-6).map(m => m[2]), clear = ns.filter(p => !snd.some(q => Math.abs(p - q) <= 2));   // a third under the melody stays: it is the harmony
      ns = clear.length ? clear : first(h.t) ? ns.slice(0, 1).filter(p => !snd.includes(p)) : [];
    }
    if (!ns.length) return;
    const t = h.t + rsw(h.t) + jit(h.t, 11) + (st.late && !first(h.t) && !ownPat && !h.run ? st.late : 0), g = !ownPat && st.gate ? Math.min(st.gate, R.gate) : R.gate;
    const d = h.d * (tie ? 1 : h.held ? Math.max(g, 0.95) : g), sp = Math.min(spread(R.strum || (!ownPat && ns.length > 2 && st.roll) || 0), h.d * 0.5 / ns.length);
    const v = X.vel + (accented(h.t) || h.big ? 12 * acc : 0) - (h.c === 'n' || h.soft ? 8 : 0) - (!ownPat && st.soft || 0) + (!ownPat ? swell(h.t) : 0);
    ns.forEach((p, k) => note(t + k * sp, d - k * sp, p, v + (ns.length > 1 ? (p === ns[ns.length - 1] ? 6 : -4) : 2) + vj(h.t, p), 0));
  });
  if (st.ring && !ownPat && (!mel.length || st.split)) up.forEach(e => { const c = cut && cut.find(x => x > e[0] + 1e-6); if (cut && cut.some(x => e[0] >= x - 0.05 && e[0] < x + 1)) return; const m = mel.find(q => q[0] > e[0] + 1e-6 && Math.abs(q[2] - e[2]) <= 2);   // (Gothic piano keeps the pedal under a melody, but for the notes the melody comes close to)
    e[1] = Math.max(m ? 0.03 : e[1], Math.min(c || end, m ? m[0] : end) - e[0] - 0.03); });   // the pedal (lifted for a fill)
  // ---- left hand
  if (X.L) {
    const b = X.roots[i], T = bassChordTones(sl.ch), lim = rhLow, floor = keep ? 48 : 0, thirdPc = T.thirdPc;
    const above = pc => m12(pc - b), low = p => p < lim && p >= floor;
    const five = () => { const x = above(T.fifthPc) || 12; return [b + x, b + x + 12, b + 12].find(p => (p - b >= 7 || p >= 48 && p - b >= 5) && p - b <= 16) || b + 12; };
    const ten = () => { const x = above(thirdPc) || 12; const p = [b + x + 12, b + x].find(q => q - b <= 16 && q - b >= 7 && q >= 50); return p == null || p >= lim || thirdPc === lead && rh.some(q => m12(q) === lead) ? five() : p; };
    const mid = k => { const iv = _RE.chordIv(sl.ch).map(m12), sv = iv.find(x => x === 10 || x === 11), pcs = [thirdPc, sv != null ? m12(sl.ch.root + sv) : T.fifthPc].concat(k > 2 ? [T.fifthPc, sv == null ? T.bassPc : T.fifthPc] : []); const c = []; for (let p = Math.min(65, lim - 1); p >= 50 && c.length < k; p--) if (pcs.includes(m12(p)) && !c.some(q => m12(q) === m12(p) || q - p < 2)) c.push(p); return c.reverse(); };
    const lift = p => { while (p < floor) p += 12; return p; };
    const close = () => { const tones = [T.bassPc, thirdPc, T.fifthPc].filter((x, k, a) => a.indexOf(x) === k), off = tones.map(pc => m12(pc - T.bassPc)).sort((p, q) => p - q), sp = off[off.length - 1]; let l = 36 + T.bassPc; while (l + 12 <= 53 && l + 12 + sp < lim) l += 12; if (l + sp >= lim) l -= 12; return off.map(o => lift(l + o)).sort((p, q) => p - q); };
    const custom = pool.custom && pool.lh.length ? pool.lh : null; let turn = 0;
    const nb = i + 1 < slots.length ? X.roots[i + 1] : X.after, nextPc = nb == null ? null : m12(nb);
    const L1 = walk(X.L, 0.25, true);
    const role = (h, last) => {
      let c = h.c; if (c === '!') c = /O/.test(X.L) ? 'O' : 'R';
      if (first(h.t) && !/[ROFWSBl]/.test(c)) c = 'R';
      if (custom) return /[ROFWSKB]/.test(c) ? custom : [custom[turn++ % custom.length]];
      if (c === 'N') { if (last && !keep && nb != null && nb < lim && end - h.t <= 1 + 1e-6) return [nb]; c = '8'; }
      if (c === 'A') {   // steps into the next chord, only right before it
        if (last && !keep && nextPc != null && nextPc !== m12(b) && end - h.t <= 1 + 1e-6) {
          const sc = key ? _RE.scalePcs(key) : [];
          const a = nb > b ? nb - 1 : sc.includes(m12(nb + 2)) || !sc.includes(m12(nb + 1)) ? nb + 2 : nb + 1; if (a < lim) return [a];
        }
        c = '5';
      }
      if (/[lmh]/.test(c)) { const q = close(); return [c === 'l' ? q[0] : c === 'h' ? q[q.length - 1] : q[Math.min(1, q.length - 1)]]; }
      if (keep) return /[ROFWSKB]/.test(c) ? mid(c === 'K' ? 3 : 2) : [lift(c === '5' ? five() : c === 'T' ? ten() : b + 12)];
      switch (c) {
        case 'R': return [b]; case 'O': return st.deep && b + 12 >= lim && b - 12 >= 28 ? [b - 12, b] : [b, b + 12]; case 'F': return [b, five()];
        case 'B': { const sc = key && m12(b - sl.ch.root) === 0 ? _RE.scalePcs(key) : [], pcs = _RE.chordPcs(sl.ch), x = [9, 10].find(q => sc.includes(m12(b + q)) && b + q < lim && !pcs.includes(m12(b + q + (q === 9 ? -1 : 1)))); return [b, x ? b + x : five()]; }   // the 6th (or the ♭7) of the scale, over a root, and never a semitone from the chord's ♯5 or major 7th
        case 'W': { const f = five(), x = ten(); return f < x ? [b, f, x] : [b, f]; }
        case 'S': { const sv = seventh.map(pc => b + above(pc)).find(p => p - b >= 7 && p >= 50); return [b, sv != null && sv < lim ? sv : five()]; }
        case 'K': { const k = mid(3); return k.length > 1 ? k : [b + 12]; }
        case '8': return [b + 12]; case 'T': { const x = ten(); return [x === five() && b + 12 < lim ? b + 12 : x]; }   // not the 5th twice
        default: return [five()];
      }
    };
    L1.forEach((h, k) => {
      if (P.amt < 0.3 && !steady && !tie && !first(h.t) && P.lh === 'auto' && rnd(posOf(h.t), 21) < (0.3 - P.amt) / 0.3 && !accented(h.t)) return;
      let c = h.c;
      if (P.lh === 'auto' && P.amt > 0.55 && c === '5' && !first(h.t) && k === L1.length - 1 && rnd(posOf(h.t), 22) < (P.amt - 0.5)) h.c = 'A';
      if (R._fill && sl.rh && !first(h.t) && accented(h.t)) h.c = 'O';
      let ns = [...new Set(role(h, k === L1.length - 1))].filter(p => custom || low(p)).sort((p, q) => p - q);
      if (!ns.length && !custom && !keep && first(h.t)) { let p = b; while (p >= lim) p -= 12; if (p >= 21) ns = [p]; }
      const nxt = L1[k + 1], roll = ns.length > 2 && !custom ? Math.min(spread(20), h.d * 0.1) : 0, t = h.t + swing(h.t) + jit(h.t, 31);
      const d = Math.min(h.held ? h.d * (st.tie && P.lh === 'auto' ? 1 : 0.97) : h.d * Math.max(0.5, Math.min(R.gate, st.gate || 1)), nxt ? nxt.t + swing(nxt.t) - h.t : 99);
      ns.forEach((p, q) => note(t + q * roll, d - q * roll, p, X.vel - 6 - (st.soft || 0) + swell(h.t) + (accented(h.t) ? 8 * acc : 0) - (q ? 3 : 0) + vj(h.t, p), 1));
    });
  }
  // one hand never strikes a key it is still holding
  up.sort((a, b) => a[0] - b[0]);
  const last = {}; const out = up.filter(e => { const q = last[e[2]]; if (q && q[0] + q[1] > e[0] - 0.005) { if (e[0] - q[0] < 0.04) return false; q[1] = Math.max(0.03, e[0] - q[0] - 0.01); } last[e[2]] = e; return true; });
  return {upper: out, bass: [], hits, tie, tieL: !!st.tie && P.lh === 'auto'};
}
// organ and pads: a note that the next chord has too stays down, and only the others move. Every four bars all notes are played anew (a start in the middle is soon whole again)
// push: how much earlier a chord change comes; roll: how far Strum spreads a chord's notes (a rolled note still joins the one it continues)
function pianoTie(per, meter, push, roll) {
  const ph = rMeterOf(meter).bar * 4, down = {}, pu = push || 0, tol = 0.3 + (roll || 0) + pu, hand = e => e[5] === 1;
  per.forEach(q => { const all = q.upper.slice().sort((a, b) => a[0] - b[0]), gone = new Set();
    all.forEach(e => { const k = e[2] + (hand(e) ? 'l' : 'r'), p = down[k], own = hand(e) ? q.tieL : q.tie, line = Math.floor((e[0] + pu + 0.05) / ph) * ph;   // line: the last four-bar line before this note (a pushed chord is struck ahead of it)
      if (p && own && p.tie && p.e[0] + p.e[1] > e[0] - tol && !(line > 0 && p.e[0] < line - pu - 0.05)) { p.e[1] = Math.max(p.e[1], e[0] + e[1] - p.e[0]); gone.add(e); }
      else down[k] = {e, tie: own}; });
    if (gone.size) q.upper = q.upper.filter(e => !gone.has(e)); });
  // a change that swing moved later: the notes that end there are held until the new ones sound (never onto their own key struck again; Humanize's few milliseconds stay)
  const was = [];   // the notes of the chords before, with whether they are held ones
  per.forEach(q => {
    for (const l of [false, true]) { if (!(l ? q.tieL : q.tie) || !was.length) continue;
      const nw = q.upper.filter(e => hand(e) === l), s = Math.min(...nw.map(e => e[0])); if (!nw.length) continue;
      was.forEach(([e, t]) => { const z = e[0] + e[1]; if (t && hand(e) === l && z < s - 0.04 && z > s - 0.3 && !q.upper.some(f => f[2] === e[2] && f[0] < s + 0.05)) e[1] = s - e[0]; }); }
    q.upper.forEach(e => was.push([e, hand(e) ? q.tieL : q.tie])); });
}
// the bass that keeps playing on its own track while the piano's left hand plays above it
function pianoBass(sl, v, t0, R, bpm, base, r) { const q = slotRhythm(sl, v, t0, R, bpm, base, r); return q.bass.concat(q.upper.filter(e => e[4] === 2)); }

/* ------------------------------------------------------------------ guitar
   Chords and riffs for one six-string guitar. Every note is placed on a string and a fret (gPlan), so that the hand stays in one position.
   The notes carry a tag as sixth element (articulation, string, stroke); only gRender, at the output, turns tags into the keys of a guitar plugin.
   Pitches here are the sounding ones (low E = 40). */
const GTR_TUNINGS = [   // strings 6 … 1
  ['std', 'Standard E', [40, 45, 50, 55, 59, 64]], ['eb', 'E♭ (half step down)', [39, 44, 49, 54, 58, 63]], ['d', 'D standard', [38, 43, 48, 53, 57, 62]],
  ['dropd', 'Drop D', [38, 45, 50, 55, 59, 64]], ['dropcs', 'Drop C♯', [37, 44, 49, 54, 58, 63]], ['dropc', 'Drop C', [36, 43, 48, 53, 57, 62]],
  // seven and eight strings: the same six, and below them the 7th (and the 8th). Chords stay on the six; the low strings are for what a riff plays below them
  ['7b', '7 strings: B standard', [40, 45, 50, 55, 59, 64], [35]], ['7a', '7 strings: Drop A', [40, 45, 50, 55, 59, 64], [33]],
  ['8fs', '8 strings: F♯ standard', [40, 45, 50, 55, 59, 64], [35, 30]], ['8e', '8 strings: Drop E', [40, 45, 50, 55, 59, 64], [35, 28]]];
const GTR_OPEN = id => (GTR_TUNINGS.find(x => x[0] === id) || GTR_TUNINGS[0])[2], GTR_DROP = ['7a', '8e'], GTR_DEEP = id => (GTR_TUNINGS.find(x => x[0] === id) || [])[3] || [];   // GTR_DEEP: the open 7th and 8th string, if there are any
const gOpenAt = (X, s) => s > 6 ? X.deep[s - 7] : X.open[6 - s];   // (undefined: no such string)
/* Riffs: one character per 16th, read by the position in the song. Upper case = accent.
   P the shape, open · M its two lowest notes, palm-muted · C chug, one muted low note · X scratch · T tremolo on the two lowest notes, Y on one ·
   H the three highest strings · R the lowest note, open · '-' hold · '.' rest */
const GUITAR_STYLES = [
  {id: 'pattern', name: 'Your pattern', fam: '', shape: 'full', strum: 14},
  // ---- rock
  {id: 'rock8', name: 'Driving 8ths', fam: 'rock', shape: 'power', chug: 'root', down: true, fill: 0.25, m: {
    '4/4': ['M-m-m-m-M-m-m-m-', 'P-m-m-m-P-m-m-m-', 'P-m-m-P-m-m-P-m-'],
    '3/4': ['M-m-m-m-m-m-', 'P-m-m-m-P-m-'],
    '6/8': ['M-m-m-M-m-m-', 'P-m-m-M-m-m-'],
    '12/8': ['M-m-m-M-m-m-M-m-m-M-m-m-', 'P-m-m-M-m-m-P-m-m-M-m-m-']},
    odd: (g, i) => (i ? 'M-' : 'P-') + 'm-'.repeat(g - 1)},
  {id: 'open8', name: 'Open 8ths', fam: 'rock', shape: 'power', chug: 'root', strum: 6, fill: 0.25, m: {
    '4/4': ['P-p-p-p-P-p-p-p-', 'P-p-p-p-P-p-P-p-', 'P-p-P-p-p-P-p-p-'],
    '3/4': ['P-p-p-p-p-p-', 'P-p-p-p-P-p-'],
    '6/8': ['P-p-p-P-p-p-', 'P-p-p-P-p-P-'],
    '12/8': ['P-p-p-P-p-p-P-p-p-P-p-p-', 'P-p-p-p-p-p-P-p-p-P-p-P-']},
    odd: g => 'P-' + 'p-'.repeat(g - 1)},
  {id: 'arena', name: 'Arena chords', fam: 'rock', shape: 'power', chug: 'root', strum: 10, ring: true, fill: 0.15, m: {
    '4/4': ['P---------------', 'P-----------P---', 'P---------P-----'],
    '3/4': ['P-----------', 'P-------P---'],
    '6/8': ['P-----------', 'P-----P-----'],
    '12/8': ['P-----------------------', 'P-----------P-----------']},
    odd: (g, i) => (i ? '-' : 'P') + '-'.repeat(g * 2 - 1)},
  {id: 'punk', name: 'Punk downstrokes', fam: 'rock', shape: 'power', chug: 'root', down: true, gate: 0.92, fill: 0.2, m: {
    '4/4': ['P-P-P-P-P-P-P-P-', 'P-p-P-p-P-p-P-p-', 'P-P-P-P-P-P-PPPP'],
    '3/4': ['P-P-P-P-P-P-', 'P-p-P-p-P-p-'],
    '6/8': ['P-P-P-P-P-P-', 'P-p-p-P-p-p-'],
    '12/8': ['P-P-P-P-P-P-P-P-P-P-P-P-', 'P-p-p-P-p-p-P-p-p-P-p-p-']},
    odd: g => 'P-'.repeat(g)},
  {id: 'stabs', name: 'Hard-rock stabs', fam: 'rock', shape: 'power', chug: 'root', gate: 0.9, fill: 0.2, m: {
    '4/4': ['P--P--P-..P-P---', 'P-..P-..P--P--P-', 'P---..P-P---..P-'],
    '3/4': ['P--P--P-..P-', 'P-..P-P---..'],
    '6/8': ['P-..P-P-..P-', 'P---P-P-....'],
    '12/8': ['P-..P-P-..P-P-..P-P-----', 'P---P-P-....P---P-P-....']},
    odd: g => 'P-' + '..'.repeat(g - 2) + 'P-'},
  {id: 'verse', name: 'Muted verse + accents', fam: 'rock', shape: 'power', chug: 'root', down: true, fill: 0.25, m: {
    '4/4': ['m-m-P-m-m-m-P-m-', 'm-m-m-P-m-m-P-m-', 'M-m-m-m-m-m-P-P-'],
    '3/4': ['m-m-P-m-m-m-', 'M-m-m-m-P-m-'],
    '6/8': ['M-m-m-P-m-m-', 'm-m-m-P-m-P-'],
    '12/8': ['M-m-m-P-m-m-M-m-m-P-m-m-', 'M-m-m-m-m-m-P-m-m-P-m-P-']},
    odd: (g, i) => (i % 2 ? 'P-' : 'M-') + 'm-'.repeat(g - 1)},
  // ---- metal
  {id: 'chug8', name: 'Chugs + accents', fam: 'metal', shape: 'power', chug: 'root', down: true, fill: 0.3, m: {
    '4/4': ['c-c-P-c-c-c-P-c-', 'P-c-c-P-c-c-P-c-', 'c-c-c-c-P---c-c-'],
    '3/4': ['c-c-P-c-c-c-', 'P-c-c-P-c-c-'],
    '6/8': ['P-c-c-c-c-c-', 'P-c-c-P-c-c-'],
    '12/8': ['P-c-c-c-c-c-P-c-c-c-c-c-', 'P-c-c-P-c-c-P-c-c-P-c-c-']},
    odd: g => 'P-' + 'c-'.repeat(g - 1)},
  {id: 'chug16', name: '16th chugs', fam: 'metal', shape: 'power', chug: 'root', fill: 0.3, m: {
    '4/4': ['CcccccccP-ccCccc', 'CcccCcccCcccP-cc', 'P-ccccccP-cccccc'],
    '3/4': ['CcccccccP-cc', 'P-ccccccCccc'],
    '6/8': ['CcccccP-cccc', 'P-ccccP-cccc'],
    '12/8': ['CcccccP-ccccCcccccP-cccc', 'P-ccccccccccP-cccccccccc']},
    odd: (g, i) => (i ? 'Cc' : 'P-') + 'cc'.repeat(g - 1)},
  {id: 'gallop', name: 'Gallop', fam: 'metal', shape: 'power', chug: 'root', fill: 0.3, m: {
    '4/4': ['C-ccC-ccC-ccC-cc', 'P-ccC-ccP-ccC-cc', 'C-ccC-ccP---C-cc'],
    '3/4': ['C-ccC-ccC-cc', 'P-ccC-ccC-cc'],
    '6/8': ['C-ccc-C-ccc-', 'P-ccc-C-ccc-'],
    '12/8': ['C-ccc-C-ccc-C-ccc-C-ccc-', 'P-ccc-C-ccc-P-ccc-C-ccc-']},
    odd: (g, i) => (i ? 'C-cc' : 'P-cc') + 'c-'.repeat(g - 2)},
  {id: 'rgallop', name: 'Reverse gallop', fam: 'metal', shape: 'power', chug: 'root', fill: 0.3, m: {
    '4/4': ['ccP-ccC-ccC-ccC-', 'ccP-ccC-ccP-ccC-', 'ccC-ccC-ccP-P---'],
    '3/4': ['ccP-ccC-ccC-', 'ccP-ccC-ccP-'],
    '6/8': ['ccc-P-ccc-C-', 'ccc-P-ccc-P-'],
    '12/8': ['ccc-P-ccc-C-ccc-C-ccc-C-', 'ccc-P-ccc-C-ccc-P-ccc-C-']},
    odd: (g, i) => 'cc' + (i ? 'C-' : 'P-') + 'c-'.repeat(g - 2)},
  {id: 'trip', name: 'Triplet chugs', fam: 'metal', shape: 'power', chug: 'root', fill: 0.3, m: {
    '4/4': ['P-----c-c-c-c-c-'], '3/4': ['P---c-c-c-c-'], '6/8': ['P-----c-c-c-', 'c-c-c-P-----'], '12/8': ['P-----c-c-c-c-c-c-c-c-c-', 'c-c-c-c-c-c-c-c-c-P-----']},
    odd: (g, i) => (i ? 'c-' : 'P-') + 'c-'.repeat(g - 1)},
  {id: 'build', name: 'Building riff', fam: 'metal', shape: 'power', chug: 'root', fill: 0.3, m: {
    '4/4': ['P---c-c-c-c-c-c-'], '3/4': ['P---c-c-c-c-'], '6/8': ['P-----c-c-c-', 'c-c-ccP-----'], '12/8': ['P-----c-c-c-c-c-c-c-c-c-', 'c-c-c-c-c-ccP-----------']},
    odd: (g, i) => (i ? 'c-' : 'P-') + 'c-'.repeat(g - 1)},
  {id: 'trem', name: 'Tremolo', fam: 'metal', shape: 'power', chug: 'root', fill: 0, m: {
    '4/4': ['T---------------', 'T-------T-------', 'Y-------T-------'],
    '3/4': ['T-----------', 'T-------T---'],
    '6/8': ['T-----------', 'T-----T-----'],
    '12/8': ['T-----------------------', 'T-----------T-----------']},
    odd: g => 'T' + '-'.repeat(g * 2 - 1)},
  {id: 'tremline', name: 'Tremolo line', fam: 'metal', shape: 'single', chug: 'root', fill: 0, m: {   // (gLine gives its strokes their notes)
    '4/4': ['T---T---T---T---', 'T-------T---T---'],
    '3/4': ['T---T---T---', 'T-------T---'],
    '6/8': ['T-----T-----', 'T---T---T---'],
    '12/8': ['T-----T-----T-----T-----', 'T-----------T-----T-----']},
    odd: g => 'T' + '-'.repeat(g * 2 - 1)},
  {id: 'synco', name: 'Syncopated riff', fam: 'metal', shape: 'power', chug: 'root', fill: 0.3, m: {
    '4/4': ['C-cP-cC-cP-cC-P-', 'C-C-P-ccC-P-C-c-', 'P-ccC-P-ccC-P-P-'],
    '3/4': ['C-cP-cC-cP-c', 'C-ccP-C-P-cc'],
    '6/8': ['C-cP-cC-cP-c', 'P-ccP-C-ccP-'],
    '12/8': ['C-cP-cC-cP-cC-cP-cC-ccP-', 'P-ccP-C-ccP-P-ccP-C-ccC-']},
    odd: g => 'C-cP-cC-cP-c'.repeat(2).slice(0, g * 2)},
  {id: 'break', name: 'Half-time breakdown', fam: 'metal', shape: 'power', chug: 'root', down: true, fill: 0.2, m: {
    '4/4': ['C-C-c-C-P-------', 'C--c--C-P---C-cc', 'P-------C-C-C-c-'],
    '3/4': ['C-C-P-------', 'C--c--P-----'],
    '6/8': ['C-C-P-------', 'P-----C-C-C-'],
    '12/8': ['C-C-c-C-C-c-P-----------', 'C--c--C--c--P-----C-C-C-']},
    odd: (g, i) => i ? 'P-' + '--'.repeat(g - 1) : 'C-' + 'c-'.repeat(g - 1)},
  // ---- modern metal: chugs on the key's note
  {id: 'synco2', name: 'Modern syncopation', fam: 'metal', modern: true, shape: 'power', chug: 'pedal', fill: 0.3, m: {
    '4/4': ['c-cP-.c-cP-.c-P-', 'cc.cc.P-.cc.P-c.', 'P-.c.cc.c.P-c.c.'],
    '3/4': ['c-cP-.c-cP-.', 'cc.cc.P-.cP-'],
    '6/8': ['c-cP-.c-cP-.', 'P-.cc.P-.cc.'],
    '12/8': ['c-cP-.c-cP-.c-cP-.cc.P-.', 'P-.cc.P-.cc.P-.cc.c.cP-.']},
    odd: g => 'c-cP-.c.cc.c'.repeat(2).slice(0, g * 2)},
  {id: 'break2', name: 'Modern breakdown', fam: 'metal', modern: true, shape: 'power', chug: 'pedal', mute: 'pmc', down: true, fill: 0.2, m: {
    '4/4': ['c-c-..c-P-----..', 'c..c..c.P---..cc', 'P---....c.c.c...'],
    '3/4': ['c-c-..P-----', 'c..c..P---..'],
    '6/8': ['c-c-..P-----', 'P---..c.c.c.'],
    '12/8': ['c-c-..c-c-..P---------..', 'c..c..c..c..P-----..c.c.']},
    odd: (g, i) => i ? 'P-' + '--'.repeat(g - 2) + '..' : 'c-'.repeat(g - 1) + '..'},
  // ---- clean
  {id: 'strum', name: 'Open strumming', fam: 'clean', shape: 'full', strum: 8, gate: 0.95, fill: 0.2, m: {
    '4/4': ['P---p-p---p-p-p-', 'P---p-p-p-p-p-p-', 'P-p-p-pp-pp-p-pp'],
    '3/4': ['P---p-p-p-p-', 'P---p-p---p-'],
    '6/8': ['P-p-p-P-p-p-', 'P---p-P-p-p-'],
    '12/8': ['P-p-p-P-p-p-P-p-p-P-p-p-', 'P---p-P-p-p-P---p-P-p-p-']},
    odd: g => 'P-' + 'p-'.repeat(g - 1)},
  {id: 'funk16', name: 'Funk 16ths', fam: 'clean', shape: 'high', strum: 6, gate: 0.85, fill: 0.15, m: {
    '4/4': ['p.xpx.p.pxxp.px.', 'pxxpxxp.xxpxp.xx', 'P.xxp.xpx.p.xpx.'],
    '3/4': ['p.xpx.p.pxxp', 'pxxpxxp.xxpx'],
    '6/8': ['p.xp.xp.xp.x', 'pxxp.xpxxp.x'],
    '12/8': ['p.xp.xp.xp.xp.xp.xp.xp.x', 'pxxp.xpxxp.xpxxp.xpxxp.x']},
    odd: g => 'p.xpx.px'.repeat(3).slice(0, g * 2)},
  {id: 'skank', name: 'Reggae skank', fam: 'clean', shape: 'high', gate: 0.3, down: true, chop: true, fill: 0.1, m: {
    '4/4': ['....h.......h...', '....h.h.....h.h.', '..h...h...h...h.'],
    '3/4': ['....h...h...', '..h...h...h.'],
    '6/8': ['....h.....h.', '..h.h...h.h.'],
    '12/8': ['....h.....h.....h.....h.', '..h.h...h.h...h.h...h.h.']},
    odd: g => '..'.repeat(g - 1) + 'h.'},
  {id: 'ballad', name: 'Ballad', fam: 'clean', shape: 'full', strum: 22, ring: true, fill: 0.2, m: {
    '4/4': ['r---p---h---p-h-', 'r-----p-r---p---', 'r---h---r---p---'],
    '3/4': ['r---p---h---', 'r---h---p-h-'],
    '6/8': ['r-----p-----', 'r---h-p---h-'],
    '12/8': ['r-----p-----r-----h-----', 'r---h-p---h-r---h-p-----']},
    odd: (g, i) => (i ? 'p-' : 'r-') + '--'.repeat(g - 1)},
  // ---- pop and indie, blues and country (grp: their place in the menu; fam: how they are played). swing: choosing the style turns Swing up; alt: every second low note is the chord's fifth
  {id: 'indie8', name: 'Indie 8ths', fam: 'clean', grp: 'pop', shape: 'high', strum: 5, gate: 0.9, down: true, fill: 0.1, m: {
    '4/4': ['P-p-p-p-p-p-p-p-', 'P-p-p-p-P-p-p-p-', 'P--p--p-p-p-p-p-'],
    '3/4': ['P-p-p-p-p-p-', 'P-p-p-p-P-p-'],
    '6/8': ['P-p-p-P-p-p-', 'P-p-p-p-p-p-'],
    '12/8': ['P-p-p-P-p-p-P-p-p-P-p-p-', 'P-p-p-p-p-p-P-p-p-p-p-p-']},
    odd: g => 'P-' + 'p-'.repeat(g - 1)},
  {id: 'indieoct', name: 'Indie octaves', fam: 'clean', grp: 'pop', shape: 'octave', strum: 4, gate: 0.9, down: true, fill: 0.1, m: {   // (downstrokes: the way octave lines are played, and no change of stroke key on every note)
    '4/4': ['P--p--p-p--p--p-', 'P-p-p-p-P-p-p-p-'],
    '3/4': ['P--p--p-p-p-', 'P-p-P-p-p-p-'],
    '6/8': ['P-p-p-P-p-p-', 'P---p-P-p-p-'],
    '12/8': ['P-p-p-P-p-p-P-p-p-P-p-p-', 'P---p-P-p-p-P---p-P-p-p-']},
    odd: g => 'P-' + 'p-'.repeat(g - 1)},
  {id: 'popmute', name: 'Pop mutes', fam: 'clean', grp: 'pop', shape: 'full', strum: 5, gate: 0.9, fill: 0.1, m: {
    '4/4': ['C-c-h-c-c-c-h-c-', 'C-c-c-h-c-c-h-c-'],
    '3/4': ['C-c-h-c-h-c-', 'C-c-c-c-h-c-'],
    '6/8': ['C-c-c-h-c-c-', 'C-c-h-c-c-h-'],
    '12/8': ['C-c-c-h-c-c-C-c-c-h-c-c-', 'C-c-h-c-c-h-C-c-h-c-c-h-']},
    odd: (g, i) => (i ? 'h-' : 'C-') + 'c-'.repeat(g - 1)},
  {id: 'shuffle', name: 'Blues shuffle', fam: 'rock', grp: 'roots', shape: 'boogie', chug: 'root', down: true, gate: 0.92, swing: 0.8, fill: 0.15, m: {
    '4/4': ['P-p-p-p-P-p-p-p-', 'M-m-m-m-M-m-m-m-', 'M-m-m-m-P-p-p-p-'],
    '3/4': ['P-p-p-p-p-p-', 'M-m-m-m-m-m-'],
    '6/8': ['P-p-p-P-p-p-', 'M-m-m-M-m-m-'],
    '12/8': ['P-p-p-P-p-p-P-p-p-P-p-p-', 'M-m-m-M-m-m-M-m-m-M-m-m-', 'P---p-P---p-P---p-P---p-']},
    odd: g => 'P-' + 'p-'.repeat(g - 1)},
  {id: 'slowblues', name: 'Slow blues', fam: 'clean', grp: 'roots', shape: 'full', strum: 10, gate: 0.85, swing: 0.8, fill: 0.2, m: {
    '4/4': ['r---h-h-r---h-h-', 'r---h---r-h-h---'],
    '3/4': ['r---h-h-h---', 'r---h---h-h-'],
    '6/8': ['r-----h---h-', 'r---h-h-----'],
    '12/8': ['r-----h---h-r-----h---h-', 'r---h-h-----r---h-h---h-']},
    odd: (g, i) => (i ? 'h-' : 'r-') + '--'.repeat(g - 1)},
  {id: 'country', name: 'Country boom-chick', fam: 'clean', grp: 'roots', shape: 'full', strum: 5, gate: 0.8, alt: true, fill: 0.2, m: {
    '4/4': ['r---h---r---h---', 'r---h-h-r---h-h-'],
    '3/4': ['r---h---h---', 'r---h-h-h---'],
    '6/8': ['r---h-r---h-', 'r-h-h-r-h-h-'],
    '12/8': ['r---h-r---h-r---h-r---h-', 'r-h-h-r-h-h-r-h-h-r-h-h-']},
    odd: g => 'r-' + '--'.repeat(g - 2) + 'h-'},
  {id: 'country6', name: 'Country sixths', fam: 'clean', grp: 'roots', shape: 'sixth', strum: 3, gate: 0.92, alt: true, down: true, fill: 0.1, m: {
    '4/4': ['r---p-p-r---p-p-', 'P--p--p-r---p-p-'],
    '3/4': ['r---p-p-p---', 'r---p---p-p-'],
    '6/8': ['r---p-p-----', 'r-p-p-p---p-'],
    '12/8': ['r---p-p-----r---p-p-----', 'r-p-p-p---p-r-p-p-p---p-']},
    odd: (g, i) => (i ? 'p-' : 'r-') + '--'.repeat(g - 1)},
  // ---- funk and soul, post-rock. lead: a line of its own above the chugs: the octave its home note is in, unless Position or Chords say otherwise; wide: its steps go further than the hand's own strings. After | the steps of the key, as in the phrases
  {id: 'funkline', name: 'Funk line', fam: 'clean', grp: 'soul', shape: 'single', lead: [45, 56], wide: true, gate: 0.75, fill: 0.1, m: {
    '4/4': ['C-c..cc.C-c.p.c.|0000007000004020'],
    '3/4': ['C-c..cc.p.c.|000000704020'],
    '6/8': ['C-cc.cC-c.p.|000007000040', 'C-c.p.C-cc.c|000070000004'],
    '12/8': ['C-cc.cC-c.p.C-cc.cC-p.c.|000007000040000007004020', 'C-c.p.C-cc.cC-c.p.C-cc.c|000070000004000070000002']},
    odd: (g, i) => i ? 'C-c.p.c.'.repeat(2).slice(0, g * 2) + '|' + '00004020'.repeat(2).slice(0, g * 2) : 'C-cc.c..'.repeat(2).slice(0, g * 2) + '|' + '00000700'.repeat(2).slice(0, g * 2)},
  {id: 'soul', name: 'Soul backbeat', fam: 'clean', grp: 'soul', shape: 'full', strum: 5, gate: 0.7, down: true, fill: 0.1, m: {
    '4/4': ['r---h-..--r-h-..', 'r---h-..r-r-h---'],
    '3/4': ['r---h-..h-..', 'r---h---r-h.'],
    '6/8': ['r-----h-..r-', 'r---r-h-----'],
    '12/8': ['r-----h-..r-r-----h-..x.', 'r---r-h---x.r---r-h---r-']},
    odd: (g, i) => i % 2 ? 'h-' + '..'.repeat(g - 1) : 'r-' + '--'.repeat(g - 1)},
  {id: 'soul3', name: 'Soul double stops', fam: 'clean', grp: 'soul', shape: 'third', strum: 3, gate: 0.95, down: true, fill: 0.1, m: {
    '4/4': ['r---p-p-r---p---', 'r---..p-p---p-p-'],
    '3/4': ['r---p-p-p---', 'r-----p-p---'],
    '6/8': ['r-----p-p-p-|000000001000', 'r---p-p-----|000010000000'],
    '12/8': ['r-----p-p-p-r-----p-----|000000001000000000000000', 'r---p-p-----r---p-p-p---|000010000000000010002000']},
    odd: (g, i) => (i ? 'p-' : 'r-') + '--'.repeat(g - 1)},
  // ---- jazz: a short chord of three notes on every beat, all downstrokes, a little stronger on two and four
  {id: 'four', name: 'Four to the bar', fam: 'clean', grp: 'jazz', shape: 'shell', strum: 4, gate: 0.6, down: true, swing: 0.8, fill: 0.1, m: {
    '4/4': ['p---P---p---P---', 'p---P---p---P-p-'],
    '3/4': ['p---P---P---', 'p---P---P-p-'],
    '6/8': ['p-----P-----', 'p---p-P-----'],
    '12/8': ['p-----P-----p-----P-----', 'p-----P-----p-----P---p-']},
    odd: (g, i) => g > 3 ? 'p---P---'.repeat(3).slice(0, g * 2) : (i % 2 ? 'P-' : 'p-') + '--'.repeat(g - 1)},   // (groups of quarters: every beat)
  {id: 'postrock', name: 'Post-rock tremolo', fam: 'clean', grp: 'post', shape: 'single', lead: [57, 68], wide: true, fill: 0, m: {
    '4/4': ['T-------T-------|0000000020000000'],
    '3/4': ['T-------T---|000000002000'],
    '6/8': ['T-----T-----|000000200000', 'T-----T-----|000000400000'],
    '12/8': ['T-----------T-----T-----|000000000000200000100000', 'T-----T-----T-----------|000000400000200000000000']},
    odd: (g, i) => 'T' + '-'.repeat(g * 2 - 1) + '|' + '024'[i % 3] + '0'.repeat(g * 2 - 1)},
  // ---- picked: one string after another, the notes ringing into each other. r the chord's low note, á é í ó its four upper strings (RIFF_STRING). pick: a new chord begins with its low note. mut: its low notes are muted. rub: a step of a half tone is meant, and one low string keeps coming back
  {id: 'pickintro', name: 'Clean intro', fam: 'clean', grp: 'picked', pick: true, shape: 'full', strum: 22, ring: true, fill: 0, m: {
    '4/4': ['r-é-í-ó-í-é-í-é-', 'r-é-í-ó-r-é-í-ó-'],
    '3/4': ['r-é-í-ó-í-é-', 'r-í-é-ó-í-é-'],
    '6/8': ['r-é-í-ó-í-é-', 'r-í-é-ó-í-é-'],
    '12/8': ['r-é-í-ó-í-é-r-é-í-ó-í-é-', 'r-é-í-ó-í-é-r-í-é-ó-í-é-']},
    odd: (g, i) => (i ? i % 2 ? 'ó-í-é-í-' : 'é-í-é-í-' : 'r-é-í-é-').repeat(2).slice(0, g * 2).replace(/^(.{4,})r-/, '$1í-')},
  {id: 'pickdark', name: 'Dark intro', fam: 'clean', grp: 'picked', pick: true, rub: true, shape: 'full', strum: 22, ring: true, fill: 0, m: {
    '4/4': ['r-á-í-á-í-á-é-á-|0000000010000000', 'r-á-é-í-é-á-é-á-'],
    '3/4': ['r-á-í-á-í-á-|000000001000', 'r-á-é-í-é-á-'],
    '6/8': ['r-á-é-í-é-á-', 'r-á-é-í-é-á-|000000100000'],
    '12/8': ['r-á-é-í-é-á-r-á-é-í-é-á-|000000000000000000100000', 'r-á-é-í-é-á-r-á-é-í-é-á-']},
    odd: (g, i) => (i ? i % 2 ? 'í-á-é-á-' : 'é-á-í-á-' : 'r-á-é-á-').repeat(2).slice(0, g * 2) + (i === 1 ? '|1'.padEnd(g * 2 + 1, '0') : '')},
  {id: 'pickflow', name: 'Flowing 16ths', fam: 'clean', grp: 'picked', pick: true, shape: 'full', strum: 22, ring: true, fill: 0, m: {
    '4/4': ['réíóíéíéréíóíéíé', 'réíóréíóréíóíóíé'],
    '3/4': ['réíóíéíóíéíé', 'réíóíéíéóíéí'],
    '6/8': ['réíóíéréíóíé', 'réíóíéíóíéíé'],
    '12/8': ['réíóíéréíóíéréíóíéréíóíé', 'réíóíéíóíéíéréíóíéíóíéíé']},
    odd: (g, i) => (i ? 'éíóíéíóí' : 'réíóíéíó').repeat(2).slice(0, g * 2)},
  {id: 'pickfolk', name: 'Fingerpicking', fam: 'clean', grp: 'picked', pick: true, shape: 'full', strum: 18, ring: true, fill: 0, m: {   // (the thumb goes back and forth between two low strings, the fingers play between its notes)
    '4/4': ['r-ó-á-í-r-ó-á-í-', 'r---á-ó-r-í-á-ó-'],
    '3/4': ['r-ó-á-í-á-ó-', 'r---á-ó-á-í-'],
    '6/8': ['r-í-ó-á-í-ó-', 'r-ó-í-á-ó-í-'],
    '12/8': ['r-í-ó-á-í-ó-r-í-ó-á-í-ó-', 'r-ó-í-á-ó-í-r-í-ó-á-í-ó-']},
    odd: (g, i) => (i % 2 ? 'á-' : 'r-') + 'ó-í-'.repeat(4).slice(0, g * 2 - 2)},
  {id: 'pickmute', name: 'Muted picking', fam: 'clean', grp: 'picked', pick: true, mut: true, shape: 'full', strum: 5, ring: true, fill: 0, m: {
    '4/4': ['C-í-c-ó-c-í-c-ó-', 'C-c-í-c-c-ó-c-í-'],
    '3/4': ['C-í-c-ó-c-í-', 'C-c-í-c-ó-í-'],
    '6/8': ['C-í-ó-c-í-ó-', 'C-c-í-c-c-ó-'],
    '12/8': ['C-í-ó-c-í-ó-C-í-ó-c-í-ó-', 'C-c-í-c-c-ó-C-c-í-c-c-ó-']},
    odd: (g, i) => (i ? 'c-' : 'C-') + 'í-ó-'.repeat(4).slice(0, g * 2 - 2)},
  {id: 'pickfifth', name: 'Fifths and ninths', fam: 'clean', grp: 'picked', pick: true, shape: 'power', strum: 10, ring: true, fill: 0, m: {   // (the octave of a power chord goes one step up and comes back)
    '4/4': ['r-í-ó-í-ó-í-ó-í-|0000000010000000', 'r-í-ó-ó-í-ó-í-ó-|0000001000000010'],
    '3/4': ['r-í-ó-í-ó-í-|000000001000', 'r-í-ó-ó-í-ó-|000000100000'],
    '6/8': ['r-í-ó-ó-í-ó-|000000100000', 'r-í-ó-í-ó-í-'],
    '12/8': ['r-í-ó-ó-í-ó-r-í-ó-í-ó-í-|000000100000000000000000', 'r-í-ó-ó-í-ó-r-í-ó-ó-í-ó-|000000100000000000100000']},
    odd: (g, i) => (i ? 'ó-í-ó-í-' : 'r-í-ó-í-').repeat(2).slice(0, g * 2) + (i === 1 ? '|1'.padEnd(g * 2 + 1, '0') : '')},
];
const GUITAR_STYLE = Object.assign(Object.create(null), Object.fromEntries(GUITAR_STYLES.map(s => [s.id, s])));
/* ---- phrases (4/4 and 3/4): four bars, A A' A B. A bar is beats of 4 characters (16ths) or 3 (triplets); k K = a muted note, P p chord, - held.
   Written from the player's hands: the palm goes down for a whole run and lifts at most once in a bar, a chord rings for a beat or longer before the
   next mute, a riff has no silence in it, and the fourth bar comes to rest. a: ideas, b: endings, bars: a fixed four-bar phrase */
const GUITAR_PH = {
  rock8: {a: ['K-k- k-k- K-k- k-k-', 'P--- --k- k-k- k-k-', 'P--- ---- K-k- k-k-', 'K-k- k-k- K-k- P---'], b: ['K-k- k-k- P--- ----', 'k-k- k-k- P-P- P---', 'P--- ---- P--- ----']},
  open8: {a: ['P-p- p-p- P-p- p-p-', 'P--- p-p- P--- p-p-', 'P-p- P-p- p-P- p-p-', 'P--P --P- p-p- p-p-'], b: ['P-p- p-p- P--- ----', 'P--- P--- P-p- p-p-', 'P--P --P- ---- P---']},
  arena: {a: ['P--- ---- ---- ----', 'P--- ---- P--- ----', 'P--- ---- ---- P---', 'P--- --P- ---- ----'], b: ['P--- ---- P--- P---', 'P--- P--- P--- ----', 'P--- ---- P--P --P-']},
  punk: {a: ['P-P- P-P- P-P- P-P-', 'P-p- P-p- P-p- P-p-', 'P--- P-P- P-P- P-P-', 'P-P- P--- P-P- P---'], b: ['P-P- P-P- P--- ----', 'P-P- P-P- P-P- P-PP', 'P-P- P-P- P--P --P-']},
  stabs: {a: ['P--- --P- ---- P---', 'P--P --P- ---- ----', 'P--- ---- P--P --P-', 'P--- P--- --P- ----'], b: ['P--P --P- P--- ----', 'P--- P--- P--- ----', 'P--P --P- ---- P-P-']},
  verse: {a: ['k-k- k-k- k-k- P---', 'K-k- k-k- K-k- k-k-', 'k-k- k-k- k-P- ----', 'P--- --k- k-k- k-k-'], b: ['k-k- k-k- P--- ----', 'k-k- k-k- P-P- P---', 'k-k- P--- ---- ----']},
  chug8: {a: ['P--- --k- k-k- k-k-', 'P--- k-k- K-k- k-k-', 'K-k- k-k- K-k- P---', 'K-k- K-k- k-P- ----'], b: ['K-k- k-k- P--- ----', 'K-k- P--- P--- ----', 'K-k- k-k- P--- P---']},
  chug16: {a: ['P--- kkkk Kkkk Kkkk', 'Kkkk Kkkk Kkkk P---', 'P--- ---- Kkkk Kkkk', 'Kkkk K-kk Kkkk K-kk'], b: ['Kkkk Kkkk P--- ----', 'Kkkk Kkkk P--- P---', 'Kkkk P--- P--- ----']},
  gallop: {a: ['P--- --kk K-kk K-kk', 'K-kk K-kk K-kk P---', 'P--- ---- K-kk K-kk', 'P--- K-kk K-kk K-kk'], b: ['K-kk K-kk P--- ----', 'K-kk K-kk P--- P---', 'K-kk P--- P--- ----']},
  rgallop: {a: ['P--- kkK- kkK- kkK-', 'kkK- kkK- kkK- P---', 'P--- ---- kkK- kkK-', 'kkK- kkK- kkP- ----'], b: ['kkK- kkK- P--- ----', 'kkK- kkK- P--- P---', 'kkK- P--- P--- ----']},
  trip: {a: ['P--- ---- Kkk Kkk', 'P--- Kkk Kkk Kkk', 'Kkk Kkk Kkk P---', 'K-k K-k Kkk Kkk'], b: ['Kkk Kkk P--- ----', 'Kkk Kkk Kkk P---', 'Kkk Kkk P--- P---']},
  build: {bars: [['P--- k-k- k-k- k-k-', 'P--- K-kk K-kk K-kk', 'P--- Kkk Kkk Kkkk', 'K-k- k-k- P--- ----'], ['P--- ---- k-k- k-k-', 'P--- ---- K-kk K-kk', 'P--- Kkk Kkk Kkkk', 'Kkkk Kkkk P--- P---'],
    ['K-k- k-k- k-k- P---', 'K-kk K-kk K-kk P---', 'Kkk Kkk Kkkk P---', 'K-kk K-kk P--- ----']]},
  trem: {a: ['T--- ---- ---- ----', 'T--- ---- T--- ----', 'Y--- ---- T--- ----'], b: ['T--- ---- T--- T---', 'T--- ---- P--- ----']},
  tremline: {a: ['T--- T--- ---- T---', 'T--- T--- T--- T---', 'T--- ---- T--- T---', 'T--- T--- T--- ----'], b: ['T--- T--- T--- ----', 'T--- ---- T--- T---', 'T--- T--- T--- T---']},
  synco: {a: ['K--k --k- P--- ----', 'P--- ---- K--k --k-', 'K--k --P- ---- ----', 'K-kk -k-k P--- ----'], b: ['K--k --k- P--- P---', 'K--k --P- ---- P---', 'K-k- k-k- P--- ----']},
  break: {a: ['P--- ---- K-K- k-K-', 'K-K- k-K- P--- ----', 'P--- ---- ---- K-kk', 'K--k --K- P--- ----'], b: ['K--k --K- P--- ----', 'P--- ---- P--- ----', 'K-K- P--- P--- ----']},
  synco2: {a: ['K--k --kk K--k P---', 'K--k --P- ---- --kk', 'kk-k k-kk -kk- P---', 'K--k --k- -k-- k-kk'], b: ['K--k --k- P--- ----', 'kk-k k-kk P--- ----', 'K--k --P- ---- P---']},
  break2: {a: ['K--- k--k P--- ----', 'P--- ---- K--k --K-', 'K--k --K- K--- P---', 'K--k --k- -K-- P---'], b: ['K--k --K- P--- ----', 'P--- ---- P--- ----', 'K--- K--- P--- ----']},
  strum: {a: ['P--- p-p- --p- p-p-', 'P--- p-p- p-p- p-p-', 'P-p- p-pp -pp- p-pp', 'P--- p-pp -pp- p-p-'], b: ['P--- p-p- P--- ----', 'P--- P--- P-p- p-p-', 'P-p- p-pp P--- ----']},
  // (measured on six real players: six or seven short chords a bar, spread over all the sixteenths; the hand never stops, so scratches fill in between)
  funk16: {a: ['P.px xpx. pxpx xxp.', 'P-xp x.px xxpp .xp.', 'Pxpx .pxp xxpx .pp.', 'P.xx pxp. xpxp .xpx', 'P-p. xxpp .xpx px.p'], b: ['P.px xpx. P--- .xpp', 'P-xp x.pp .xp. P---', 'Pxpx .px. pxpp P---']},
  four: {a: ['p--- P--- p--- P---'], b: ['p--- P--- p-p- P---', 'p--- P--- p--- P-p-', 'p--- P--- P--- ----'], a3: ['p--- P--- P---'], b3: ['p--- P-p- P---', 'p--- P--- P-p-', 'p--- P--- ----']},
  skank: {a: ['.... h... .... h...', '..h- ..h- ..h- ..h-', '.... h.x. .... h.x.'], b: ['.... h... ..h. h...', '..h- ..h- .... h---', '.... h.x. ..h. h---']},
  ballad: {a: ['r--- p--- h--- p-h-', 'r--- --p- r--- p---', 'r--- h--- r--- p---', 'r--- p--- h--- p---'], b: ['r--- p--- P--- ----', 'r--- h--- p--- h---', 'P--- ---- r--- p---']},
  // after | the steps of the key each stroke is away from the chord, as in a riff of your own (only for shapes that can move). a3, b3: written for 3/4
  indie8: {a: ['P-p- p-p- p-p- p-p-', 'P-p- p-p- P-p- p-p-', 'P--p --p- p-p- p-p-', 'P-p- P-p- p-P- p-p-'], b: ['P-p- p-p- P--- ----', 'P-p- p-p- P--p --P-', 'P--- P--- P-p- p-p-']},
  indieoct: {a: ['P--p --p- P--p --p-|0000 0000 2002 0010', 'P-pp p-pp P-pp p-pp|0000 0000 2022 1011', 'P-p- p-p- P-p- p-p-|0000 0000 2020 1010', 'P--- p-p- P--- p-p-|0000 2020 4000 2010', 'Pxpx pxpx Pxpx pxpx|0000 0000 2020 1010'],
    b: ['P--p --p- P--- ----|0000 0000 2000 0000', 'P-p- p-p- P--- P---|0000 2020 4000 2000', 'P--p --p- P--- ----']},
  popmute: {a: ['K-k- h-k- k-k- h-k-', 'K-k- k-h- k-k- h-k-', 'H-k- k-h- k-k- h-k-', 'K-k- k-k- h--- k-k-'], b: ['K-k- h-k- P--- ----', 'K-k- h-k- P--- h---', 'K-k- k-k- P--- ----']},
  shuffle: {a: ['P-p- p-p- P-p- p-p-', 'K-k- k-k- K-k- k-k-', 'K-k- k-k- P-p- p-p-', 'P-p- p-p- P-p- P-p-'], b: ['P-p- p-p- P--- ----', 'K-k- k-k- P--- ----', 'P-p- p-p- P--- P---', 'K-k- k-k- P--- P---']},
  slowblues: {a: ['r--- h-h- r--- h-h-', 'r--- h--- r-h- h---', 'r--- --h- h--- --h-', 'P--- --h- h--- --h-'], b: ['r--- h-h- P--- ----', 'P--- h--- P--- h---', 'r-h- h--- P--- ----'], a3: ['r--- h-h- h---', 'r--- h--- h-h-', 'P--- --h- h---'], b3: ['r--- h--- P---', 'P--- h--- h---']},
  country: {a: ['r--- h--- r--- h---', 'r--- h-h- r--- h-h-', 'r--- h-h- r--- h---', 'r--- hhh- r--- h-h-'], b: ['r--- h-h- P--- ----', 'r--- h--- P--- ----', 'r--- r--- P--- ----'], a3: ['r--- h--- h---', 'r--- h-h- h---', 'r--- h-h- h-h-'], b3: ['r--- P--- ----', 'P--- ---- h---']},
  country6: {a: ['r--- p-p- r--- p-p-|0000 1000 0000 a000', 'P--p --p- r--- p-p-|0001 0000 0000 a000', 'r-p- p-p- r-p- p-p-|0000 1000 0000 a000', 'r--- P--- r-p- p---|0000 0000 0010 0000'], b: ['r--- p-p- P--- ----|0000 1000 0000 0000', 'P--- p--- P--- ----|0000 1000 0000 0000', 'r--- p-p- r--- P---|0000 a000 0000 0000'],
    a3: ['r--- p-p- p---|0000 1000 0000', 'r--- p--- p-p-|0000 0000 1000'], b3: ['r--- p-p- P---|0000 1000 0000', 'r--- p--- P---|0000 a000 0000']},
  // one muted note after another, short and in the holes of the beat; the notes that jump out (fifth, octave) come off the beat, and it goes home on the one
  funkline: {a: ['K-k. .kk. K-k. p-k.|0000 0070 0000 4020', 'K-kk .k-k .kk- p-.k|0000 0204 0700 4002', 'Kkk- .kP- .kk- k-kk|0000 0040 0020 4020', 'K-.k k-.k p-k- .kk-|0000 7000 4020 0010', 'K-k- kk.k -kk- p-k-|0000 0207 0040 7040'],
    b: ['K-k. .kk. p-k- P---|0000 0070 4020 0000', 'K-kk .k-k P--- ..kk|0000 0402 0000 0012', 'Kkk- .kP- k-k- P---|0000 0070 4020 0000']},
  soul: {a: ['r--- h-.. --r- h-..', 'r--- h-.. r-r- h---', 'r--- h.x. --r- h-..', 'r-r- h--- --r- h-..'], b: ['r--- h-.. r--- h-h-', 'r--- h--- P--- ----', 'r-r- h-.. r--- h---'], a3: ['r--- h-.. h-..', 'r--- h--- r-h.', 'r-r- h-.. h---'], b3: ['r--- h-h- h---', 'r--- --h- P---']},
  soul3: {a: ['r--- p-p- --p- p---|0000 0010 0000 2000', 'r--- p-pp p--- p---|0000 0012 1000 0000', 'r--p p--- r--- p-p-|0001 0000 0000 2010', 'r--- --p- p-p- p---|0000 0020 1010 0000'], b: ['r--- p-p- P--- ----|0000 2010 0000 0000', 'r--p p--- P--- ----|0002 1000 0000 0000', 'r--- p-p- p--- P---|0000 2010 a000 0000'],
    a3: ['r--- p-p- p---|0000 0010 0000', 'r--- p-pp p---|0000 0012 1000'], b3: ['r--- p-p- P---|0000 2010 0000', 'r--p p--- P---|0002 1000 0000']},
  // a slow melody, picked fast: chord tones on the beats, the steps between them only in passing
  postrock: {a: ['T--- ---- T--- ----|0000 0000 2000 0000', 'T--- ---- T--- T---|0000 0000 4000 2000', 'T--- T--- T--- ----|0000 1000 2000 0000', 'T--- ---- ---- T---|0000 0000 0000 4000', 'T--- T--- ---- T---|0000 4000 0000 3000'], b: ['T--- ---- T--- ----|0000 0000 4000 0000', 'T--- T--- T--- ----|0000 4000 7000 0000', 'T--- ---- ---- ----'],
    a3: ['T--- ---- T---|0000 0000 2000', 'T--- T--- ----|0000 2000 0000', 'T--- T--- T---|0000 1000 2000'], b3: ['T--- T--- ----|0000 4000 0000', 'T--- ---- ----']},
  // picked chords: the same figure bar after bar, and in the fourth one something rings on
  pickintro: {a: ['r-é- í-ó- í-é- í-é-', 'r-é- í-ó- r-é- í-ó-', 'r-í- é-ó- í-é- ó-í-', 'r-é- í-ó- é-í- ó-í-'], b: ['r-é- í-ó- í--- é---', 'r-é- í-ó- í-é- r---', 'r-é- í-ó- é--- ----'],
    a3: ['r-é- í-ó- í-é-', 'r-í- é-ó- í-é-', 'r-é- ó-í- é-í-'], b3: ['r-é- í-ó- é---', 'r-é- í-ó- í---']},
  pickdark: {a: ['r-á- í-á- í-á- é-á-|0000 0000 1000 0000', 'r-á- é-í- é-á- é-á-', 'r-á- é-í- í-é- á-é-|0000 0010 0000 0000', 'r--- á-é- í--- é-á-|0000 0000 1000 0000'], b: ['r-á- í-á- í--- ----|0000 0000 1000 0000', 'r-á- é-í- í--- é---|0000 0010 0000 0000', 'r--- á--- é--- í---'],
    a3: ['r-á- í-á- í-á-|0000 0000 1000', 'r-á- é-í- é-á-', 'r--- á-é- í-é-|0000 0000 1000'], b3: ['r-á- é-í- í---|0000 0010 0000', 'r--- á--- í---']},
  pickflow: {a: ['réíó éíóé íóéí óíéí', 'réíó íéíó réíó íéíó', 'réíó réíó réíó íóíé', 'réíé óéíé réíé óéíé'], b: ['réíó éíóé ó--- ----', 'réíó éíóé íóéí ó---', 'réíó íéíó í-é- r---'],
    a3: ['réíó íéíó íéíé', 'réíó éíóé íóéí', 'réíé óéíé óéíé'], b3: ['réíó éíóé ó---', 'réíó í-é- r---']},
  pickfolk: {a: ['r-ó- á-í- r-ó- á-í-', 'r--- á-ó- r-í- á-ó-', 'r-í- á-ó- r--ó á-í-', 'r--ó á-í- r-ó- á-í-'], b: ['r-ó- á-í- r--- ó---', 'r--- á-ó- r--- ----', 'r-ó- á-í- r-é- í-ó-'],
    a3: ['r-ó- á-í- á-ó-', 'r--- á-ó- á-í-', 'r-í- á-ó- á-í-'], b3: ['r-ó- á-í- ó---', 'r--- á-ó- ----']},
  pickmute: {a: ['K-í- k-ó- k-í- k-ó-', 'K-k- í-k- k-ó- k-í-', 'K-í- k-k- ó-k- í-k-', 'K-k- ó-k- í-k- ó-k-'], b: ['K-í- k-ó- k-í- ó---', 'K-k- í-k- ó--- í---', 'K-í- k-ó- r--- ----'],
    a3: ['K-í- k-ó- k-í-', 'K-k- í-k- ó-k-', 'K-k- ó-k- í-k-'], b3: ['K-í- k-ó- í---', 'K-k- í--- ó---']},
  pickfifth: {a: ['r-í- ó-í- ó-í- ó-í-|0000 0000 1000 0000', 'r-í- ó-ó- í-ó- í-ó-|0000 0010 0000 0010', 'r-í- ó-í- r-í- ó-í-|0000 0000 0000 1000', 'r-ó- í-ó- ó-í- ó-í-|0000 0000 1000 0000'], b: ['r-í- ó-ó- ó--- ----|0000 0010 0000 0000', 'r-í- ó-í- ó--- í---|0000 0000 1000 0000', 'r-í- ó--- r-í- ó---|0000 1000 0000 0000'],
    a3: ['r-í- ó-í- ó-í-|0000 0000 1000', 'r-í- ó-ó- í-ó-|0000 0010 0000'], b3: ['r-í- ó-ó- ó---|0000 0010 0000', 'r-í- ó--- ----']}};
/* the hand leans on the highest string it picks, once in each half of a bar (3/4: once in the bar): there the letter is a capital */
const gLean = (x, n) => { const [a, z] = x.split('|'), l = [...a], at = l.map((c, i) => i).filter(i => l[i] !== ' '); for (let k = 0; k < at.length; k += n) { const q = at.slice(k, k + n).filter((_, j) => !z || z[at[k + j]] === '0'), c = 'óíéá'.split('').find(c => q.some(i => l[i] === c)); if (c) { const i = q.find(i => l[i] === c); l[i] = c.toUpperCase(); } } return l.join('') + (z == null ? '' : '|' + z); };
GUITAR_STYLES.filter(s => s.pick).forEach(s => { const o = s.odd, G = GUITAR_PH[s.id]; Object.keys(s.m).forEach(m => { s.m[m] = s.m[m].map(x => gLean(x, {'4/4': 8, '3/4': 12}[m] || 6)); }); s.odd = (g, i) => gLean(o(g, i), g * 2); Object.keys(G).forEach(k => { G[k] = G[k].map(x => gLean(x, k.endsWith('3') ? 12 : 8)); }); });
const GUITAR_CELL = {'8': ['K-k-'], '16': ['Kkkk'], gallop: ['K-kk'], trip: ['Kkk'], mixed: ['K-k-', 'K-kk', 'Kkkk', 'Kkk']}, GUITAR_NEXT = {'K-k-': 'K-kk', 'k-k-': 'K-kk', 'K-kk': 'Kkkk', 'Kkkk': 'K-kk', 'kkK-': 'Kkkk', 'Kkk': 'Kkkk', 'p-p-': 'p-pp', 'P-p-': 'P-pp', 'P-P-': 'P-PP'};
// bar b of the phrase → its beats (nt: the notes of those beats, where the phrase has them)
function guitarBar(st, P, b, beats, rnd) {
  const G = GUITAR_PH[st.id], ph = beats === 3 && G.a3 ? {a: G.a3, b: G.b3} : G, n = b % 4, half = Math.floor(b / 4) % 2, pick = (l, salt) => l[Math.floor(rnd(0, salt) * l.length) % l.length], muted = x => /^[Kk][Kk-]*$/.test(x);
  let s;
  if (ph.bars) s = pick(ph.bars, 1)[P.amt < 0.15 ? 0 : n];
  else if (P.amt < 0.15) s = pick(ph.a, 1);
  else if (n === 3) s = pick(ph.b, 2 + half);
  else { s = pick(ph.a, 1); if (P.amt >= 0.7 && half && n === 2) s = pick(ph.a, 4); }
  let c = s.split('|')[0].split(' '); const nt = (s.split('|')[1] || '').split(' '); if (beats === 3 && c.length > 3) { const j = c.lastIndexOf('----'), k = j > 0 ? j : 1; c.splice(k, 1); nt.splice(k, 1); }   // 3/4: a held beat goes, never the one that moves
  // A': the same bar with a small change in its last beat that can take one
  if (!ph.bars && !st.swing && n !== 3 && (P.amt >= 0.35 && n === 1 || P.amt >= 0.7 && n === 2)) {
    let i = c.length - 1; while (i > 0 && !GUITAR_NEXT[c[i]]) i--;
    if (i > 0) c[i] = GUITAR_NEXT[c[i]]; else if (c[c.length - 1] === '----' && c[c.length - 2] === 'P---') c[c.length - 1] = 'P---';   // … or strikes its held chord again
  }
  // the busy end of a picked style: a quick note between the two of a beat, on a string neither of them is on
  if (st.pick && P.amt >= 0.7 && n) (n > 1 ? [1, c.length - 1] : [c.length - 1]).forEach(i => { const x = /^([ráéíók])-([áéíó])-$/i.exec(c[i]); if (x) c[i] = x[1] + ['í', 'é', 'ó'].find(q => q !== x[1].toLowerCase() && q !== x[2].toLowerCase()) + x[2] + '-'; });
  if (P.sub !== 'auto' && (st.fam === 'rock' || st.fam === 'metal')) c = c.map((x, i) => muted(x) && (!c[i + 1] || c[i + 1][0] !== '-') ? P.sub === 'mixed' ? GUITAR_CELL.mixed[Math.floor(rnd(n + half * 4, 30 + (i > 1 ? 1 : 0)) * 4) % 4] : GUITAR_CELL[P.sub][0] : x);
  if (nt[0]) c.nt = nt; return c;
}
const gPickShape = v => /^(auto|power|full)$/.test(v);   // the shapes a picked style can take: one or two notes cannot be picked one after another
const gShapeOf = P => (GUITAR_STYLE[P.style] || {}).pick && !gPickShape(P.shape) ? 'auto' : P.shape;   // (the choice itself stays, for the next style)
const GUITAR_SHAPE = [['auto', 'From the style'], ['power', 'Power chords'], ['octave', 'Octaves'], ['full', 'Full chords'], ['single', 'Single notes'], ['third', 'Thirds'], ['sixth', 'Sixths'], ['boogie', 'Blues shuffle (5–6)']];
const GUITAR_MUTE = [['auto', 'From the style'], ['pm', 'Loose'], ['pmc', 'Tight'], ['dead', 'Dead']];
const GUITAR_FILL = PIANO_FILL;
const GUITAR_SUB = [['auto', 'From the style'], ['8', '8ths'], ['16', '16ths'], ['gallop', 'Gallop'], ['trip', 'Triplets'], ['mixed', 'Mixed']];
const GUITAR_POS = [['auto', 'Auto'], ['low', 'Low'], ['mid', 'Middle'], ['high', 'High']];
const GUITAR_PED = [['auto', 'From the style'], ['key', 'Key note (pedal)'], ['chord', 'Chord root']];
const GUITAR_PICK = [['auto', 'From the style'], ['down', 'Downstrokes'], ['alt', 'Alternate']];
const GUITAR_MOVE = [['auto', 'Move around the chord'], ['dark', 'Darker'], ['off', 'Stay on one note']];
// slides, hammer-ons, pull-offs and squeals in the built-in rock and metal riffs: rare (in the riffs that come with Odin there are none), at the end of a phrase
const GUITAR_TECH = [['auto', 'A few'], ['off', 'None'], ['more', 'More']];
// own: a guitar that plays beside the chords (a guitar without it was saved when it still played instead of them: ui.js turns it into this one)
const GUITAR_DEFAULTS = {on: true, own: 1, move: 'auto', tech: 'auto', style: 'pattern', shape: 'auto', mute: 'auto', fill: 'auto', pos: 'auto', ped: 'auto', sub: 'auto', pick: 'auto', amt: 0.5, seed: 1};
/* ---- your own riff: {from: the style that lends its feel, bars: 1, 2, 4 or 8 strings of beats, 4 characters (16ths) or 3 (triplets)}
   C a muted note, M a muted chord, P chord, R low note, H top strings, T Y tremolo, X scratch, on the low note: S slid into, U hammer-on, D pull-off, Z pinch harmonic (capitals: accented) · - held · . rest
   What you paint yourself: tremolo I one note, B a power chord (Y: the older one note, each step struck by itself), E F the same two muted with the plugin's own muted tremolo (without one: as V W), V W muted with single strokes (T is what the styles write: one note with a plugin's own tremolo, else two);
   G slide, J hammer-on, L pull-off from the note before (S U D: from a neighbour in the key);
   a muted note or chord with a palm mute of its own, whatever the Palm mute menu says: A Æ O the note loose, tight, dead, Q N Ø the chord (not k: the styles' own phrases use it);
   Á É Í Ó one of the chord's four upper strings, from the lowest to the highest, picked and left to ring */
/* (steps on a chord that is held or strong are 2 and 4, the chord's own third and fifth, or the octave: they fit under any chord of any song. 1 and 3 only pass by. Each bar begins on its chord's own note, except a held melody note that is a chord note) */
/* ready-made riffs to start from (all written for ChordWorks): [name, the style that lends its feel and shapes, the time signature, bars: letters | steps of the key]. They follow the chords like any riff of your own */
const GUITAR_READY = [
  ['Rock', [
    ['Stop and answer', 'rock8', '4/4', ['P-.. P-c- C-c- P-P-|0000 0000 0000 2030', 'P-.. P-c- R-R- r---|0000 0000 4030 2000']],
    ['Low talk', 'verse', '4/4', ['C-c- R-c- C-R- c-R-|0000 2000 0030 0020', 'C-c- R-c- P--- P---|0000 2000 4000 2000']],
    ['Late push', 'stabs', '4/4', ['P--P --P- ..c- P-P-|0000 0020 0000 3020', 'P--P --P- ---- P-..|0004 0020 0000 a000']],
    ['Climbing chords', 'open8', '4/4', ['P-p- p-p- P-p- p-p-|0000 0000 2020 2020', 'P-p- p-p- P-p- P-P-|0000 2020 4040 2010']],
    ['Three-step march', 'rock8', '3/4', ['P--- c-c- C-c-|0000 0000 0000', 'P--- c-c- P-P-|0000 0000 2010']],
    ['Rolling six', 'open8', '6/8', ['P-c-c- P-c-c-|000000 200000', 'P-c-c- P-P-P-|000000 402010']]]],
  ['Metal', [
    ['Iron steps', 'chug8', '4/4', ['C-c- c-c- P--- c-c-|0000 0000 2000 0000', 'C-c- c-c- P--- P---|0000 0000 4000 2000']],
    ['Runaway gallop', 'gallop', '4/4', ['C-cc c-cc C-cc P---|0000 0000 0000 1000', 'C-cc c-cc P--- P---|0000 0000 2000 1000']],
    ['Broken machine', 'synco2', '4/4', ['C--c --c- C--c P---', 'C--c --c- -cc- P---|0000 0000 0000 1000']],
    ['Slow hammer', 'break', '4/4', ['P--- ---- C--c --c-', 'P--- ---- C-c- P---|0000 0000 0000 1000']],
    ['Cold ascent', 'trem', '4/4', ['I--- ---- I--- ----|0000 0000 2000 0000', 'I--- ---- I--- I---|0000 0000 2000 4000']],
    ['Limping gallop', 'gallop', '7/8 (2+2+3)', ['C-cc C-cc P---c-|0000 0000 000000', 'C-cc C-cc P-P-P-|0000 0000 201000']],
    ['Six-step chug', 'chug8', '6/8', ['P-c-c- C-c-c-', 'P-c-c- P-c-P-|000000 200010']]]],
  ['Funk and soul', [
    ['Pocket line', 'funkline', '4/4', ['C-c. .cc. P-c. .c.c|0000 0070 4020 0000', 'C-c. .cP- C-.c P-..|0000 0040 2001 0000']],
    ['Octave hiccup', 'funkline', '4/4', ['C.cP .c.P C.cP .cc.|0007 0007 0004 0020', 'C.cP .c.P C-c- P---|0007 0007 4020 0000']],
    ['Sunday chops', 'soul', '4/4', ['r--- h-.. --r- h-..', 'r-r- h.x. r--- h-h-']],
    ['Velvet pairs', 'soul3', '4/4', ['r--- p-p- --p- p---|0000 0010 0000 2000', 'r--- p-p- p-p- p---|0000 2010 0010 0000']],
    ['Slow velvet', 'soul3', '6/8', ['r----- p-p-p-|000000 001020', 'r---p- p-----|000020 100000']]]],
  ['Pop and indie', [
    ['Bright octaves', 'indieoct', '4/4', ['P--p --p- P--p --p-|0000 0020 4004 0020', 'P--p --p- P--- P---|0000 0020 2000 1000']],
    ['Window seat', 'indieoct', '4/4', ['P-p- p-p- P-p- p-p-|0000 1010 2020 1010', 'P-p- p-p- P--- ----|0000 1010 4000 0000']],
    ['Quiet engine', 'popmute', '4/4', ['C-c- h-c- C-c- h-c-', 'C-c- c-h- C-c- h---']],
    ['Paper boat', 'popmute', '6/8', ['C-c-h- C-c-h-', 'C-c-h- h-----']]]],
  ['Blues and country', [
    ['Back porch', 'shuffle', '4/4', ['P-p- p-p- P-p- p-p-', 'P-p- p-p- R-R- P---|0000 0000 2010 0000']],
    ['Empty bar', 'slowblues', '4/4', ['r--- h-h- r--- --h-', 'r-r- r-h- P--- ----|0020 1000 0000 0000']],
    ['Gravel road', 'country', '4/4', ['r--- h-h- r--- h-h-|0000 0000 c000 0000', 'r--- h--- r-r- h---|0000 0000 a0b0 0000']],
    ['Fence line', 'country6', '4/4', ['r--- p-p- r--- p-p-|0000 1000 0000 2010', 'r--- p-p- p--- P---|0000 2010 a000 0000']]]],
  ['Post-rock', [
    ['First light', 'postrock', '4/4', ['T--- ---- T--- ----|0000 0000 4000 0000', 'T--- ---- T--- T---|2000 0000 1000 2000']],
    ['Long horizon', 'postrock', '4/4', ['T--- ---- ---- T---|4000 0000 0000 2000', 'T--- ---- ---- ----', 'T--- ---- ---- T---|4000 0000 0000 7000', 'T--- ---- ---- ----|4000 0000 0000 0000']],
    ['Tide', 'postrock', '6/8', ['T----- T-----|000000 200000', 'T----- T-----|400000 200000']]]],
  ['Picked', [
    ['Empty hall', 'pickintro', '4/4', ['r-é- í-ó- í-ó- é-í-', 'r-í- é-ó- í-é- r---']],
    ['Cellar door', 'pickdark', '4/4', ['r-á- é-í- í-é- á-é-|0000 0010 0000 0000', 'r-á- é-í- é--- á---']],
    ['Glass rain', 'pickflow', '4/4', ['réíó éíóí réíó éíóí', 'réíó éíóí réíó í---']],
    ['Tall windows', 'pickfifth', '4/4', ['r-í- ó-í- ó-í- ó-í-|0000 0000 1000 0000', 'r-í- ó-ó- ó-í- ó---|0000 0010 0000 0000']],
    ['Night bus', 'pickmute', '4/4', ['C-c- í-c- ó-c- í-c-', 'C-c- í-c- ó--- í---']],
    ['Slow turn', 'pickintro', '3/4', ['r-é- í-ó- í-é-', 'r-í- é-ó- é---']],
    ['Low lantern', 'pickdark', '6/8', ['r-á-é- í-é-á-|000000 100000', 'r-á-é- í-----']]]]];
const guitarReady = meter => GUITAR_READY.map(([g, l]) => [g, l.filter(q => q[2] === meter).map(q => q[0])]).filter(x => x[1].length);
const guitarReadyRiff = (name, meter) => { for (const [, l] of GUITAR_READY) for (const q of l) if (q[0] === name && q[2] === meter) { const w = q[3].map(x => x.split('|')), m = riffBarOf(meter); return riffNorm({from: q[1], bars: w.map(x => x[0]), nt: w.map(x => x[1] || ''), ...(m ? {m} : null)}); } return null; };
// one string of a chord, left ringing: the number of its upper string, 1 the lowest of four, 4 the highest
const RIFF_STRING = {Á: 1, É: 2, Í: 3, Ó: 4};
const RIFF_PALM = {A: ['C', 'pm'], Æ: ['C', 'pmc'], O: ['C', 'dead'], Q: ['M', 'pm'], N: ['M', 'pmc'], Ø: ['M', 'dead']};
const RIFF_KINDS = [['P', 'Chord'], ['C', 'Muted'], ['M', 'Muted chord'], ['R', 'Low note'], ['H', 'Top strings'], ['Á', 'One string'], ['T', 'Tremolo'], ['X', 'Scratch'], ['S', 'Slide'], ['U', 'Hammer-on'], ['D', 'Pull-off'], ['Z', 'Squeal'], ['-', 'Hold'], ['.', 'Rest']], RIFF_LEN = [1, 2, 4, 8];
const riffBeats = (bar, n) => { if (Array.isArray(n)) { const w = String(bar).split(' ').filter(Boolean); return riffFit(w, n, x => /^[PpCcMmRrHhTYXxSsUuDdZzBIVWEFGgJjLlAaÆæOoQqNnØøÁáÉéÍíÓó.-]+$/.test(x)).map((x, k) => x || (w.length ? '-' : '.').repeat(n[k])); } const l = String(bar).split(' ').filter(Boolean).slice(0, 4).map(x => /^[PpCcMmRrHhTYXxSsUuDdZzBIVWEFGgJjLlAaÆæOoQqNnØøÁáÉéÍíÓó.-]{3,4}$/.test(x) ? x : '----'); while (l.length < n) l.push(l.length ? '----' : '....'); return l; };
/* nt, beside bars: which note a step plays, in steps of the key from the chord's own: 0 its own, 1 to 9 and A B C up to twelve up, a to g one to seven down. The same steps and a half tone more: h to n, q to z, D E F.
   Only where something is struck, and left out while every step is 0. As a number a half tone more is .5 (4.5: four steps up and a sharp).
   wide: the numbers were set by hand, so every note goes to the string where it has room; without it (what a style wrote, older riffs) a note stays on its string and jumps an octave where that ends */
const RIFF_NOTES = 'gfedcba0123456789ABC', RIFF_SHARP = 'nmlkjihqrstuvwxyzDEF', RIFF_LOW = -7, RIFF_TOP = 12, riffStep = c => { const a = c ? RIFF_NOTES.indexOf(c) : -1, b = c ? RIFF_SHARP.indexOf(c) : -1; return a >= 0 ? a + RIFF_LOW : b >= 0 ? b + RIFF_LOW + 0.5 : 0; };
const riffNoteChar = m => { const n = Math.floor(m); return (m > n ? RIFF_SHARP : RIFF_NOTES)[n - RIFF_LOW] || '0'; }, riffIsNote = c => RIFF_NOTES.includes(c) || RIFF_SHARP.includes(c), riffPitched = c => /^[PpCcMmRrTYSsUuDdZzBIVWEFGgJjLlAaÆæOoQqNnØøÁáÉéÍíÓó]$/.test(c);
// the kind a letter belongs to on the page and for whoever plays along: T for all tremolos, S U D for all slides, hammer-ons and pull-offs
const riffKind = c => ({Y: 'T', I: 'T', B: 'T', V: 'T', W: 'T', E: 'T', F: 'T', G: 'S', J: 'U', L: 'D', A: 'C', Æ: 'C', O: 'C', Q: 'M', N: 'M', Ø: 'M', É: 'Á', Í: 'Á', Ó: 'Á'})[c.toUpperCase()] || c.toUpperCase();
const riffNotes = (bar, nt, n) => { const l = typeof nt === 'string' ? nt.split(' ') : []; return riffBeats(bar, n || 3).map((b, k) => [...b].map((c, i) => riffPitched(c) && l[k] && l[k].length === b.length && riffIsNote(l[k][i]) ? l[k][i] : '0').join('')); };
const riffWith = (o, nt) => { const l = o.bars.map((b, i) => riffNotes(b, Array.isArray(nt) ? nt[i] : null, riffShape(o)).join(' ')), w = o.wide; delete o.wide; if (l.some(x => /[^0 ]/.test(x))) o.nt = l; else delete o.nt; if (o.nt && (w || l.some(x => /[^0-5ab ]/.test(x)))) o.wide = 1; return o; };   // (wide always after nt: the same riff is the same text, however often it is read)
function riffNorm(q) {
  if (!q || typeof q !== 'object' || !Array.isArray(q.bars) || !q.bars.length || !q.bars.every(x => typeof x === 'string')) return null;
  const n = RIFF_LEN.filter(x => x <= q.bars.length).pop(); return riffWith({from: typeof q.from === 'string' && Object.prototype.hasOwnProperty.call(GUITAR_PH, q.from) ? q.from : 'rock8', bars: q.bars.slice(0, n).map(b => riffBeats(b, riffShape(q, 3)).join(' ')), ...(RIFF_BARS[q.m] ? {m: q.m} : null), ...(q.wide ? {wide: 1} : null)}, q.nt);
}
const riffPut = (q, bar, f, n) => { const o = riffNorm(q); if (!o || !o.bars[bar]) return o; o.bars[bar] = f(riffBeats(o.bars[bar], riffShape(o, n || 4))).join(' '); return riffWith(o, o.nt); };
// give a step its note (m: steps of the key, .5: a half tone more) · one step up or down
const riffNoteSet = (q, bar, beat, i, m) => { const o = riffNorm(q); if (!o || !o.bars[bar]) return o; const l = riffNotes(o.bars[bar], o.nt && o.nt[bar], riffShape(o)), b = l[beat], c = (riffBeats(o.bars[bar], riffShape(o, 3))[beat] || '')[i]; if (!b || !c || !riffPitched(c) || !Number.isFinite(m)) return o;
  l[beat] = b.slice(0, i) + riffNoteChar(Math.max(RIFF_LOW, Math.min(RIFF_TOP + 0.5, Math.round(m * 2) / 2))) + b.slice(i + 1); o.wide = 1; return riffWith(o, o.bars.map((x, k) => k === bar ? l.join(' ') : o.nt ? o.nt[k] : '')); };
const riffNoteAt = (q, bar, beat, i) => { const o = riffNorm(q); return o && o.bars[bar] ? riffStep((riffNotes(o.bars[bar], o.nt && o.nt[bar], riffShape(o))[beat] || '')[i]) : 0; };
const riffNote = (q, bar, beat, i, up) => { const m = riffNoteAt(q, bar, beat, i), to = m + (up ? 1 : -1); return riffNoteSet(q, bar, beat, i, to < RIFF_LOW || to >= RIFF_TOP + 1 ? m : to); };
// one step · 16ths ↔ triplet in one beat (K-kk ↔ kkk) · the length (longer: the riff repeats) · one bar onto the others
const riffSet = (q, bar, beat, i, c, n) => riffPut(q, bar, l => { const b = l[beat]; if (b && i >= 0 && i < b.length && /^[PpCcMmRrHhTYXxSsUuDdZzBIVWEFGgJjLlAaÆæOoQqNnØøÁáÉéÍíÓó.-]$/.test(c)) l[beat] = b.slice(0, i) + c + b.slice(i + 1); return l; }, n);
const riffTrip = (q, bar, beat, n) => { const was = riffNorm(q), sh = riffShape(was); if (sh && sh[beat] !== 4) return was; const w = was && was.nt && was.bars[bar] ? riffNotes(was.bars[bar], was.nt[bar], sh) : null, b0 = w && riffBeats(was.bars[bar], sh || 3)[beat], on = c => c !== '-' && c !== '.'; const res = riffPut(q, bar, l => { const b = l[beat], hit = on;
  if (b && b.length === 4) l[beat] = b[0] + (hit(b[1]) || !hit(b[2]) ? b[1] : b[2]) + (hit(b[3]) || !hit(b[2]) || !hit(b[1]) ? b[3] : b[2]); else if (b) l[beat] = b[0] + (b[0] === '.' ? '.' : '-') + b[1] + b[2];
  return l; }, n);
  if (w && w[beat]) { const x = w[beat]; w[beat] = x.length === 4 ? x[0] + (on(b0[1]) || !on(b0[2]) ? x[1] : x[2]) + (on(b0[3]) || !on(b0[2]) || !on(b0[1]) ? x[3] : x[2]) : x[0] + '0' + x[1] + x[2]; if (was.wide) res.wide = 1; riffWith(res, was.nt.map((y, k) => k === bar ? w.join(' ') : y)); }   // the notes go along
  return res; };
const riffSize = (q, n) => { const o = riffNorm(q); if (o && RIFF_LEN.includes(n)) { const L = o.bars.length, nt = o.nt; o.bars = Array.from({length: n}, (_, i) => o.bars[i % L]); if (nt) riffWith(o, o.bars.map((_, i) => nt[i % L])); } return o; };
const riffCopy = (q, bar, to) => { const o = riffNorm(q); if (o && o.bars[bar]) { const put = l => l.map((b, i) => to === 'all' || i === to ? l[bar] : b); o.bars = put(o.bars); if (o.nt) riffWith(o, put(o.nt)); } return o; };
/* the same riff in another part of the song. bar: the beats of a bar (4/4 and 3/4)
   open: a chorus. What was muted rings as chords: a new one where the bar begins, where a chord or an accent was, where the line moves, and at least every other beat
   half: a breakdown at half time. Every stroke lasts twice as long, so a bar becomes two (of an eight-bar riff the first four)
   (how a riff ends its last pass: gEnding) */
const riffCells4 = (q, i, bar) => { const sh = riffShape(q), n = sh ? sh.length : bar; return {b: riffBeats(q.bars[i], sh || 4).slice(0, n), m: riffNotes(q.bars[i], q.nt && q.nt[i], sh || 4).slice(0, n)}; };
const riffPad = (l, q) => riffShape(q) ? l : l.concat(Array(Math.max(0, 4 - l.length)).fill('----')).slice(0, 4);
const riffMake = (q, rows) => riffNorm(Object.assign({}, q, {bars: rows.map(r => riffPad(r.b, q).join(' ')), nt: rows.map(r => riffPad(r.m.map(x => x.replace(/-/g, '0')), q).map(x => x.replace(/-/g, '0')).join(' '))}));
function riffOpen(q0, bar) {
  const q = riffNorm(q0); if (!q) return null; const on = c => c !== '-' && c !== '.', tr = {V: 'I', E: 'I', W: 'B', F: 'B'};
  return riffMake(q, q.bars.map((_, i) => { const {b, m} = riffCells4(q, i, bar); let at = -99, note = null, t = 0, trem = false;   // at: where the last chord was struck, in beats
    const B = [], M = []; b.forEach((c, k) => { const len = riffShape(q) ? c.length / 4 : 1; let s = '', y = ''; [...c].forEach((x, j) => { const pos = t + j * len / c.length, up = x.toUpperCase(), eighth = c.length === 3 ? j === 0 : j % 2 === 0; let w = '-', n = '0';
        if (at < 0 && (!on(x) || up === 'X')) w = x === '-' && !/\./.test(B.join('') + s) ? '-' : '.';   // before the first stroke: silence stays, and so does a chord held over the bar line
        else if (tr[up] || /[TYIB]/.test(up)) { w = tr[up] || x; n = m[k][j]; trem = true; }   // a tremolo stays one, without the palm
        else if (on(x) && up !== 'X') { const kind = riffKind(x), open = /[PHRSUDZ]/.test(kind), ring = /[PH]/.test(kind), moved = note != null && m[k][j] !== note && (m[k][j] !== '0' || open || x === up || j === 0), gap = pos - at;
          if (at < 0 || trem || pos === 0 || ring || x === up && j === 0 || eighth && gap >= 0.5 - 1e-6 && (open || moved || x === up && gap >= 1 - 1e-6) || gap >= 2 - 1e-6 && eighth) { w = open && kind === 'H' ? x : x === up || pos === 0 ? 'P' : 'p'; n = m[k][j]; trem = false; } }
        if (on(w)) { at = pos; note = n; } s += w; y += n; }); B.push(s); M.push(y); t += len; });
    return {b: B, m: M}; }));
}
function riffHalf(q0, bar) {
  const q = riffNorm(q0); if (!q) return null; const sh = riffShape(q), flat = sh && sh.some(w => w !== 4), rows = [], hold = c => c === '.' ? '.' : '-', four = (s, z) => s.length === 3 ? s + z : s; if (sh) bar = sh.length;
  q.bars.slice(0, 4).forEach((_, i) => { const {b, m} = riffCells4(q, i, bar);
    if (flat) { const x = [...b.map(c => four(c, '-')).join('')].map(c => c + hold(c)).join(''), y = [...m.map(c => four(c, '0')).join('')].map(c => c + '0').join(''), N = x.length / 2, cut = (s, k) => { let p = k * N; return sh.map(n => s.slice(p, p += n)); }; const o = [0, 1].map(k => ({b: cut(x, k), m: cut(y, k)}));
      let at = 0; b.forEach((c, k) => { if (c.length === 3) { const l = [0, 1].map(z => { let p = 0; const want = at * 2 + z * 4; for (const r of o) for (let j = 0; j < sh.length; j++) { if (p === want && sh[j] === 4) return [r, j]; p += sh[j]; } return null; });   // (a triplet stays one where both its halves fall on a beat of their own)
          if (l[0] && l[1]) { const X = [...c].map(z => z + hold(z)).join(''), Y = [...m[k]].map(z => z + '0').join(''); l.forEach(([r, j], z) => { r.b[j] = X.slice(z * 3, z * 3 + 3); r.m[j] = Y.slice(z * 3, z * 3 + 3); }); } } at += sh[k]; });
      rows.push(...o); return; }
    const B = [], M = []; b.forEach((c, k) => { const x = [...c].map(z => z + hold(z)).join(''), y = [...m[k]].map(z => z + '0').join(''), n = c.length; B.push(x.slice(0, n), x.slice(n)); M.push(y.slice(0, n), y.slice(n)); });
    rows.push({b: B.slice(0, bar), m: M.slice(0, bar)}, {b: B.slice(bar), m: M.slice(bar)}); });
  return riffMake(q, rows);
}
const riffTicks = c => c.length === 3 ? 4 : 3;   // a step of a triplet, a sixteenth, of 12 to the quarter
const riffGrid = l => l.map(c => { const w = riffTicks(c); return [...c].map(x => x + (x === '.' ? '.' : '-').repeat(w - 1)).join(''); }).join('');
/* the riff these chords are playing, as a riff of your own: what the engine strikes (with what it adds at the chord changes), bar for bar; after the last chord what the style would go on with */
function guitarRiff(slots, voicings, R, all) {   // all: every bar of the chords as it is, {bars, nt}, for a bar to be locked
  const meter = R.meter || '4/4', P = guitarNorm(R.guitar, meter), m0 = riffBarOf(meter); if (!P) return null;
  if (P.src === 'riff') return P.riff;
  if (!GUITAR_PH[P.style] || all && m0) return null;
  const any = slots.length ? slots : [{ch: _RE.makeChord(4, 'm'), beats: 4}];   // no chords yet: the style's riff as it stands
  const X = guitarSetup(any, slots.length ? voicings : [_RE.voice(any[0].ch, {style: 'close', inv: 'auto', oct: 0}, null)], R, R._bpm || 120, 100), bar = X.mt.bar, N = Math.round(bar * 12), cells = riffCells(RIFF_BARS[m0], X.mt); let total = 0; X.cap = []; X.capAll = !!all;
  const sum = slots.reduce((a, s) => a + s.beats, 0), n = all ? Math.max(1, Math.ceil(sum / bar - 1e-6)) : sum > bar * 4 + 1e-6 ? 8 : 4, at = i => X.lkAt && X.lkAt(i), g = Array.from({length: n * N}, (_, i) => { if (at(i)) return at(i)[0]; if (X.ph) return X.str(i); const c = X.str(Math.floor(i / 3)); return i % 3 && c !== '.' ? '-' : c; }), gm = Array.from({length: n * N}, (_, i) => at(i) ? riffNoteChar(at(i)[1]) : '0');
  // (a chord with its own rhythm plays that: under it the style's riff stays as it is)
  slots.forEach((sl, i) => { if (!sl.rh) { g.fill('.', Math.min(g.length, Math.round(total * 12)), Math.min(g.length, Math.round((total + sl.beats) * 12))); guitarSlot(i, sl, total, X, slots); } total += sl.beats; });
  X.cap.forEach(h => { const a = Math.round(h.t * 12), z = Math.min(g.length, Math.round((h.t + h.d) * 12)); for (let i = a; i < z; i++) g[i] = i === a ? h.c : '-'; if (a < gm.length) gm[a] = riffNoteChar(h.m || 0); });
  const beat = q => { const w = q.length === 12 && q.some((c, i) => c !== '-' && c !== '.' && i % 3) ? 4 : 3; return i0 => i0.filter((_, i) => i % w === 0).join(''); }, cut = (l, b, c) => l.slice(b * N + c.at * 12, b * N + (c.at + c.len) * 12);
  const rows = l => Array.from({length: n}, (_, b) => cells.map(c => beat(cut(g, b, c))(cut(l, b, c))).join(' ')); let bars = rows(g), nt = rows(gm); if (all) return {bars, nt};
  while (bars.length > 1 && bars.slice(0, bars.length / 2).every((x, i) => x === bars[i + bars.length / 2] && nt[i] === nt[i + bars.length / 2])) { bars = bars.slice(0, bars.length / 2); nt = nt.slice(0, bars.length); }
  return riffNorm({from: P.style, bars, nt, m: m0, ...(X.capFar || X.wide ? {wide: 1} : null)});   // (a run-up is written down note for note: each goes to the string where it has room)
}
/* locked bars of a style, by their number in the chords: r the letters of the bar, nt its notes, s the seed it was rolled with (which strings a strum catches, humanize). They keep their rhythm and their steps, and follow the chords */
function gLocksNorm(L) {
  if (!L || typeof L !== 'object' || Array.isArray(L)) return null; const out = {};
  Object.keys(L).forEach(b => { const q = L[b]; if (!/^\d{1,3}$/.test(b) || !q || typeof q !== 'object' || typeof q.r !== 'string') return; const r = riffBeats(q.r, 3).join(' '), nt = riffNotes(r, q.nt).join(' ');
    out[+b] = {r, ...(/[^0 ]/.test(nt) ? {nt} : null), s: Number.isFinite(q.s) ? Math.floor(Math.abs(q.s)) % 1e9 || 1 : 1}; });
  return Object.keys(out).length ? out : null;
}
// the second guitar: the riff in harmony (gHarmony), the same strokes again ('1': made from the first guitar's notes, outside of here), or a part of its own (gSecond): what suits the first one, long chords, picked chords, or any style ('s:' and its id); 'own': a riff of your own (riff2, riffs2: stored like the first guitar's; hpl: what it played before)
const GUITAR_HARM = [['', 'Off'], ['3', 'In thirds'], ['5', 'In fifths'], ['6', 'In sixths'], ['8', 'An octave up'], ['1', 'The same part'], ['auto', 'Fits the first guitar'], ['long', 'Long chords'], ['pick', 'Picked chords']];
const gHarmOwn = h => !!h && !/^[13568]$/.test(h), gHarmIs = h => typeof h === 'string' && !!h && (h === 'own' || GUITAR_HARM.some(x => x[0] === h) || h.startsWith('s:') && h !== 's:pattern' && !!GUITAR_STYLE[h.slice(2)]);
/* what a second player does beside each style, the best first: over chugs the chords ring, over ringing chords something moves, beside strumming single strings, beside a line chords (and the other way round) */
const GUITAR_WITH = {rock8: ['long', 's:indieoct'], open8: ['s:indieoct', 'pick'], punk: ['s:indieoct', 'long'], arena: ['pick', 's:indieoct'], stabs: ['long', 's:indieoct'], verse: ['long', 'pick'], trem: ['long', 's:indieoct'], tremline: ['long', 's:chug8'], break: ['s:postrock', 'long'], break2: ['s:postrock', 'long'],
  strum: ['pick', 's:indieoct'], ballad: ['long', 'pick'], pattern: ['pick', 'long'], funk16: ['s:funkline', 's:soul3'], funkline: ['s:funk16', 's:soul'], soul: ['s:funkline', 's:soul3'], soul3: ['s:soul', 's:funkline'], skank: ['s:funkline', 'pick'], indie8: ['s:indieoct', 'pick'], indieoct: ['s:indie8', 'long'], popmute: ['pick', 's:indieoct'],
  shuffle: ['s:slowblues', 's:soul3'], slowblues: ['s:shuffle', 's:soul3'], country: ['s:country6', 'pick'], country6: ['s:country', 's:strum'], four: ['s:soul3', 's:slowblues'], postrock: ['long', 'pick'],
  pickintro: ['long', 's:postrock'], pickdark: ['s:postrock', 'long'], pickflow: ['long', 's:indieoct'], pickfolk: ['s:strum', 'long'], pickmute: ['long', 's:indieoct'], pickfifth: ['s:postrock', 'long']};
const gSeed2 = P => Number.isFinite(P.hseed) ? Math.floor(Math.abs(P.hseed)) % 1e9 || 1 : 1;
// the part the second guitar plays: long, pick or s:… ('' where it plays in harmony). A riff of your own that is mostly muted is accompanied like a chugging style
function gHarmPart(P) {
  if (!P || !gHarmOwn(P.harm)) return ''; if (P.harm !== 'auto') return P.harm; let l = GUITAR_WITH[P.style] || ['long', 's:postrock'];
  if (P.src === 'riff' && P.riff) { const s = P.riff.bars.join('').replace(/[^A-Za-zÀ-ÿ]/g, ''), n = (s.match(/[CMXN]/gi) || []).length; if (s && n * 2 > s.length && (GUITAR_STYLE[P.style] || {}).fam !== 'clean') l = ['long', 's:postrock']; }
  return l[(gSeed2(P) - 1) % l.length];
}
const riff2In = (P, meter) => riffNorm(riffIn({riff: P && P.riff2, riffs: P && P.riffs2}, meter)), riff2Into = (P, q) => { const x = riffInto({riffs: P && P.riffs2}, q); return x.riffs ? {riffs2: x.riffs} : {riff2: x.riff}; };
// what the second guitar plays as settings of a guitar, for the page's grid: a style of its own, or (null) the first one's riff
function gSecondLike(P) { const h = gHarmPart(P); return !h || h === 'own' ? null : {on: true, style: h.startsWith('s:') ? h.slice(2) : h === 'pick' ? 'pickflow' : 'arena', src: 'style', shape: 'auto', pos: 'auto', seed: gSeed2(P) * 7 + 3, amt: P.amt, fill: 'off', tech: 'off', move: h === 's:tremline' ? P.move : 'off', mute: P.mute, pick: P.pick, ped: 'auto', sub: 'auto', locks: null, harm: ''}; }
const gHarmName = P => { if (P && P.harm === 'own') return 'My riff'; const h = gHarmPart(P) || P && P.harm || ''; return h.startsWith('s:') ? GUITAR_STYLE[h.slice(2)].name : (GUITAR_HARM.find(x => x[0] === h) || ['', ''])[1]; };
function guitarNorm(P, meter) {   // meter: which riff of your own counts, that for 4/4 and 3/4 without it
  if (!P || typeof P !== 'object' || !P.on) return null;
  const has = (l, v) => l.some(x => x[0] === v) ? v : 'auto', a = typeof P.amt === 'number' && Number.isFinite(P.amt) ? P.amt : GUITAR_DEFAULTS.amt;
  const riff2 = riff2In(P, meter), harm = P.harm === 'own' && !riff2 ? gHarmIs(P.hpl) && P.hpl !== 'own' ? P.hpl : 'auto' : P.harm;   // (no riff for this time signature: what it played before)
  const locks = gLocksNorm(P.locks), riff = riffNorm(riffIn(P, meter)), mine = riff && P.src === 'riff', by = mine ? riff : P.src === 'riff' ? riffNorm(P.riff) : null;   // your own riff brings its style along, also where only the style plays
  return Object.assign({on: true, style: by ? by.from : typeof P.style === 'string' && GUITAR_STYLE[P.style] ? P.style : 'pattern', shape: has(GUITAR_SHAPE, P.shape), mute: has(GUITAR_MUTE, P.mute), fill: has(GUITAR_FILL, P.fill),
    pos: has(GUITAR_POS, P.pos), ped: has(GUITAR_PED, P.ped), sub: has(GUITAR_SUB, P.sub), pick: has(GUITAR_PICK, P.pick), move: has(GUITAR_MOVE, P.move), tech: has(GUITAR_TECH, P.tech), amt: Math.max(0, Math.min(1, a)), seed: Number.isFinite(P.seed) ? Math.floor(Math.abs(P.seed)) % 1e9 || 1 : 1}, riff ? {src: mine ? 'riff' : 'style', riff} : null, locks ? {locks} : null,
    P.play === false ? {play: false} : null, gHarmIs(harm) ? Object.assign({harm}, gHarmOwn(harm) ? {hseed: gSeed2(P)} : null, harm === 'own' ? {riff2} : null) : null, ...[['gate', 0, 1], ['strum', 0, 200], ['accent', 0, 1]].map(([k, lo, hi]) => Number.isFinite(P[k]) ? {[k]: Math.max(lo, Math.min(hi, P[k]))} : null));   // its own Gate, Strum and Accents; without them it takes the chords'
}
/* ---- tags: str 1 (high) … 6 (low), 7, and 8 written as 0 (three bits; every tagged note has a string) · dir 1 down, 2 up · cp 0 single note, 1 a chord strummed string by string (each gets its string key), 2 a chord sent together */
const GTR_ARTS = ['open', 'pm', 'pmc', 'dead', 'trem', 'hammer', 'pull', 'slide', 'pinch', 'tremm'];
const GTR_PLAIN = 2048;   // beside a tag: never the plugin's own power chord (a shuffle would change that key on every beat)
const gTag = (art, str, dir, cp) => 4096 + (cp << 9) + (dir << 7) + (art << 3) + (str & 7), gStrOf = x => x & 7 || 8;
const gIsTag = x => x >= 4096 && x < 8192, gIsKey = x => x >= 8192;
const gUntag = x => ({art: GTR_ARTS[(x >> 3) & 15], str: gStrOf(x), dir: (x >> 7) & 3, cp: (x >> 9) & 3});

/* ---- the neck. A shape: {notes: [{s, f, p}] from the lowest string up, pos: the hand's lowest fretted fret (0: open strings only)} */
const gShape = notes => { const fr = notes.map(n => n.f).filter(f => f > 0); return {notes, pos: fr.length ? Math.min(...fr) : 0}; };
const gName = (sh, strings) => { const N = strings || 6, a = Array(N).fill('x'); sh.notes.forEach(n => { a[N - n.s] = String(n.f); }); return a.some(x => x.length > 1) ? a.join('-') : a.join(''); };
function gFifth(ch) { const iv = _RE.chordIv(ch).map(_RE.mod12); return iv.includes(7) ? 7 : iv.includes(6) ? 6 : iv.includes(8) ? 8 : 7; }
// power chords, octaves, single notes: the same steps from the lowest note up, at every place of the neck
function gPower(ch, open, kind, top) {
  const m12 = _RE.mod12, bass = ch.bass != null ? m12(ch.bass) : m12(ch.root), d = m12(ch.root - bass), out = [];
  for (const s of top > 12 ? [6, 5, 4] : [6, 5]) for (let f = m12(bass - open[6 - s]); f <= top; f += 12) {
    const p0 = open[6 - s] + f, notes = [{s, f, p: p0}], fit = (p, from) => { for (let q = from; q >= Math.max(1, from - 2); q--) { const g = p - open[6 - q], all = notes.map(n => n.f).concat(g).filter(x => x > 0);
      if (g >= 0 && (!all.length || Math.max(...all) - Math.min(...all) <= 3)) return {s: q, f: g, p}; } return null; };
    let miss = 0;
    if (kind === 'octave') { const n = fit(p0 + 12, s - 2); if (n) notes.push(n); else miss = 1; }
    else if (kind === 'power' && !d) for (const iv of [gFifth(ch), 12]) { const last = notes[notes.length - 1], g = last.s > 1 ? p0 + iv - open[6 - last.s + 1] : -1, fr = notes.map(n => n.f).concat(g).filter(x => x > 0);
      if (g >= 0 && (!fr.length || Math.max(...fr) - Math.min(...fr) <= 3)) notes.push({s: last.s - 1, f: g, p: p0 + iv}); else miss++; }
    else if (kind === 'power') { const r = fit(p0 + d, s - 1) || fit(p0 + d + 12, s - 1); if (r) notes.push(r); else miss = 10; const last = notes[notes.length - 1], b = last.p < p0 + 12 && last.s > 1 ? fit(p0 + 12, last.s - 1) : null; if (b) notes.push(b); }
    out.push(Object.assign(gShape(notes), {cost: miss * 2}));
  }
  return out;
}
// full chords: every shape four fingers can hold, on neighbouring strings, with the chord's own bass note lowest (high: three or four of the upper strings, any note lowest)
// (high: the short chopped chords of funk and reggae are stopped by the left hand, so no open strings; none either when the hand is asked to play high up the neck)
function gFull(ch, open, top, high, custom) {
  const m12 = _RE.mod12, own = custom ? [...new Set(custom.map(m12))] : _RE.chordPcs(ch), iv = _RE.chordIv(ch).map(m12), root = m12(ch.root), has = x => iv.includes(x);
  const bass = custom ? m12(Math.min(...custom)) : m12(ch.bass != null ? ch.bass : ch.root), pcs = [...new Set(own.concat(bass))];
  const third = has(4) ? 4 : has(3) ? 3 : has(5) ? 5 : has(2) ? 2 : null, sev = has(10) ? 10 : has(11) ? 11 : has(3) && has(6) && has(9) ? 9 : null, fifth = m12(root + gFifth(ch));
  const need = custom ? pcs : [root, third, sev].filter(x => x != null).map((x, i) => i ? m12(root + x) : x), thirdPc = third == null ? -1 : m12(root + third), seen = new Set(), out = [];
  // what names the chord: a flat or sharp fifth or ninth, a flat thirteenth. Left out only where no hand reaches it (without them C7, C7♯5 and C7♭5 would be one shape)
  const alt = new Set([1, 3, 6, 8].filter(x => has(x) && x !== third && x !== sev).map(x => m12(root + x)));
  const take = notes => {
    if (notes.length < 3) return;
    const got = new Set(notes.map(n => m12(n.p))); if (!high && !need.every(x => got.has(x)) || high && !need.slice(custom ? 0 : 1).every(x => got.has(x))) return;
    const id = notes.map(n => n.s + ':' + n.f).join(); if (seen.has(id)) return; seen.add(id);
    const fr = notes.filter(n => n.f > 0), m = fr.length ? Math.min(...fr.map(n => n.f)) : 0, M = fr.length ? Math.max(...fr.map(n => n.f)) : 0, at = fr.filter(n => n.f === m);
    // one finger lies across the lowest fret only if no higher string under it has to ring open
    const barre = at.length > 1 && !notes.some(n => n.f === 0 && n.s < at[0].s), fingers = (barre ? 1 : at.length) + fr.length - at.length; if (fingers > 4) return;
    const opens = notes.length - fr.length, miss = pcs.filter(x => !got.has(x)).reduce((a, x) => a + (alt.has(x) ? 8 : x === fifth ? 0.5 : 3), 0);
    if (M > 12 && opens) return;   // open strings only near the nut or in the middle of the neck
    const at5 = at.filter(n => n.s < 6), split = !barre && fingers > 3 && at5.length > 1 && notes.some(n => n.f === 0 && n.s < at5[0].s && n.s > at5[at5.length - 1].s);   // two fingers on one fret with an open string between them and both other fingers busy (the thumb may hold the 6th string)
    out.push(Object.assign(gShape(notes), {cost: -2 * Math.min(notes.length, high ? 3 : 6) + (notes[1].p - notes[0].p < 5 && notes[0].p < 45 ? 4 : 0) + Math.max(0, notes.filter(n => m12(n.p) === thirdPc).length - 1)
      + (M - m > 2 ? 4.5 : M - m) + (M <= 3 ? -1.5 : 1.5) * opens + (split ? 3 : 0) + (M - m > 2 && fr.length > 4 ? 2 : 0) + (!high && notes.length < 4 ? 2 : 0) + (barre && at[0].s - at[at.length - 1].s >= 4 ? 1 : 0) + miss}));   // open strings belong to the chords at the nut; a four-fret stretch is the last choice
  };
  const grow = (notes, s, P) => { take(notes); if (s < 1) return; const o = open[6 - s], last = notes[notes.length - 1].p;
    for (const f of high || top > 12 ? [P, P + 1, P + 2, P + 3] : [0, P, P + 1, P + 2, P + 3]) { if (f > top) break; const p = o + f; if (p > last && pcs.includes(m12(p))) grow(notes.concat({s, f, p}), s - 1, P); } };
  for (const s of high ? [4, 3] : [6, 5, 4]) for (let f = high || top > 12 ? 1 : 0; f <= top; f++) { const p = open[6 - s] + f; if (!(high ? pcs.includes(m12(p)) : m12(p) === bass)) continue;
    for (let P = f ? Math.max(1, f - 3) : 1; P <= (f || 9); P++) grow([{s, f, p}], s - 1, P); }
  return out;
}
// the jazz player's three-note chord: the root (or the bass note) on the 6th or 5th string, and on the 4th and 3rd its third and seventh (or sixth, or what the chord has). No open strings: the left hand stops it
function gShell(ch, open, top) {
  const m12 = _RE.mod12, iv = _RE.chordIv(ch).map(m12), root = m12(ch.root), low = m12(ch.bass != null ? ch.bass : ch.root), third = [4, 3, 5, 2, 7].find(x => iv.includes(x)), sev = [10, 11, 9, 8, 6].find(x => iv.includes(x)), rest = iv.filter(x => x !== third), two = sev != null ? [sev] : [...rest.filter(x => x === 7), ...rest.filter(x => x !== 7)], out = [];
  if (third == null) return out;
  for (const s of [6, 5]) for (let f = m12(low - open[6 - s]); f <= top; f += 12) { if (!f) continue; two.forEach((b, k) => [[third, b], [b, third]].forEach(([x, y]) => {
    const f4 = m12(root + x - open[2]), f3 = m12(root + y - open[3]); for (const g of [f4, f4 + 12]) for (const h of [f3, f3 + 12]) { const fr = [f, g, h], w = Math.max(...fr) - Math.min(...fr); if (Math.min(...fr) < 1 || w > 3 || Math.max(...fr) > top + 2) continue;
      const notes = [{s, f, p: open[6 - s] + f}, {s: 4, f: g, p: open[2] + g}, {s: 3, f: h, p: open[3] + h}]; if (notes[1].p > notes[0].p && notes[2].p > notes[1].p) out.push(Object.assign(gShape(notes), {cost: w + k * 1.5 + (s === 5 ? 0.6 : 0)})); } })); }
  return out;
}
/* two notes of the chord a third or a sixth apart, on the middle and high strings (double stops): the third and the root if they can, else the third and the fifth.
   A chord without thirds (sus, a bare fifth) gives the nearest thing it has. Chugs and low notes stay on the root, a low string near the hand (low in the plan) */
const GTR_TWO = {third: {gap: 1, iv: [[3, 4], [5], [2], [6], [7]], on: [[3, 0], [4, 0.5], [2, 0.8], [5, 3]]}, sixth: {gap: 2, iv: [[8, 9], [7], [10], [6], [5]], on: [[4, 0], [3, 0.4], [5, 2]]}};
const gRoot = sh => sh.low || sh.notes[0];
function gTwo(ch, open, kind, top) {
  const m12 = _RE.mod12, T = GTR_TWO[kind], pcs = _RE.chordPcs(ch), root = m12(ch.root), iv = _RE.chordIv(ch).map(m12), t = [4, 3].find(x => iv.includes(x)), third = t == null ? -1 : m12(root + t), fifth = m12(root + gFifth(ch)), out = []; let pairs = [];
  for (const l of T.iv) { pcs.forEach(a => pcs.forEach(b => { if (l.includes(m12(b - a))) pairs.push([a, b]); })); if (pairs.length) break; }
  pairs.forEach(([a, b]) => { const has = x => a === x || b === x, c = has(third) && has(root) ? 0 : has(third) && has(fifth) ? 0.8 : has(root) ? 2 : 3;
    T.on.forEach(([s, w]) => { const z = s - T.gap; for (let f = m12(a - open[6 - s]); f <= top; f += 12) { const p = open[6 - s] + f, q = p + m12(b - a), g = q - open[6 - z]; if (g < 0 || g > top || (f && g ? Math.abs(f - g) > 3 : Math.max(f, g) > 4)) continue;
      const sh = gShape([{s, f, p}, {s: z, f: g, p: q}]); out.push(Object.assign(sh, {cost: c + w + (f && g ? 0 : 0.5), pos: sh.pos || 1})); } }); });   // (two open strings are a place on the neck too, the first fret: else a line up at the fifth would drop to them for nothing)
  return out;
}
// a double stop so many steps up or down the key: each of its notes moves along the key, so thirds stay thirds of the key. On its strings while they have room, else on the nearest pair
function gTwoMove(i, sl, X, ns, m) {
  const open = X.open, gap = ns[0].s - ns[1].s, pos = X.plan[i].pos || 1, to = ns.map(n => n.p + gStep(i, sl, X, n.p, m));
  for (const k of [0, -12, 12]) { let best = null, c0 = Infinity; for (let s = 6; s > gap; s--) { const l = to.map((p, z) => ({s: s - z * gap, f: p + k - open[6 - s + z * gap], p: p + k})), fr = l.map(n => n.f).filter(f => f > 0);
      if (l.some(n => n.f < 0 || n.f > 17) || fr.length === 2 && Math.abs(fr[0] - fr[1]) > 4) continue; const c = Math.abs((fr.length ? Math.min(...fr) : pos) - pos) + 2 * Math.abs(s - ns[0].s); if (c < c0 - 1e-9) { c0 = c; best = l; } }
    if (best) return best; }
  return ns;
}
const gPlans = new Map();
/* One hand through the whole riff: a shape per chord, the moves between them (and from the last back to the first) as short as possible.
   o: {tuning, shape, pos, high (three or four upper strings), keys, after, custom: [notes or null]} → [{notes, pos, ped: {s, f, p}}] */
// the home note of a line that has an octave of its own (lead: its lowest and highest note), on the strings where the hand stays between the 2nd and the 12th fret
function gLead(ch, open, [lo, hi]) {
  const m12 = _RE.mod12, pc = m12(ch.bass != null ? ch.bass : ch.root), l = [];
  const on = (s0, lo, hi) => { for (let s = s0; s > 1; s--) for (let f = 2; f <= 12; f++) { const p = open[6 - s] + f; if (p >= lo && p <= hi && m12(p) === pc) l.push(Object.assign(gShape([{s, f, p}]), {cost: 0.15 * Math.abs(f - 6)})); } };
  on(5, lo, hi); if (!l.length) on(6, lo, hi); if (!l.length) on(6, lo - 5, hi + 5);   // (a home note that the four middle strings do not have in that octave, as A and B flat in standard tuning: the low string, and at the worst a little outside: always the line's single note, never a chord shape in its place)
  return l;
}
function gPlan(slots, o) {
  const cks = slots.map((sl, i) => { const c = sl.ch; return [c.root, c.t, c.bass, c.poly, c.custom, o.custom && o.custom[i], o.keys && o.keys[i] ? o.keys[i].root : null]; });
  const sig = JSON.stringify([cks, o.tuning, o.shape, o.pos, o.near || 0, o.high, o.lead || 0, o.after ? [o.after.root, o.after.t, o.after.bass, o.after.poly, o.after.custom] : null]);
  const old = gPlans.get(sig); if (old) return old;
  const open = GTR_OPEN(o.tuning), m12 = _RE.mod12, top = o.pos === 'high' ? 15 : 12, two = !!GTR_TWO[o.shape], target = o.pos === 'mid' ? 5 : o.pos === 'high' ? 9 : o.high || (two || o.shape === 'shell') && o.pos !== 'low' ? 5 : 1, memo = {};
  const cands = (ch, custom) => {
    const k = JSON.stringify([ch.root, ch.t, ch.bass, ch.poly, ch.custom, custom]); if (memo[k]) return memo[k];
    let c = o.lead ? gLead(ch, open, o.lead) : o.shape === 'full' ? gFull(ch, open, top, o.high, custom) : two ? gTwo(ch, open, o.shape, top) : o.shape === 'shell' ? gShell(ch, open, top) : o.shape === 'boogie' ? gPower(Object.assign({}, ch, {bass: null}), open, 'power', top).filter(x => x.notes.length > 1 && x.notes[1].f < 15).map(x => Object.assign(gShape(x.notes.slice(0, 2)), {cost: 0})) : gPower(ch, open, o.shape, top);
    if (!c.length && custom) c = gFull(ch, open, top, o.high, null);
    if (!c.length && o.shape === 'shell') c = gFull(ch, open, top, true, null);
    if (!c.length) c = gPower(ch, open, 'power', top);
    c.forEach(x => { if (!o.lead) x.cost += 0.6 * Math.abs((x.pos || 1) - target); if (o.near) x.cost += (x.notes.some(n => !n.f) || (x.pos || 1) < 3 ? 8 : 0) + Math.max(0, Math.max(...x.notes.map(n => n.p)) - 71) * 1.5; });   // (near: beside a first guitar in open position. Shapes of its own above it, but not up where the strings get thin)
    return (memo[k] = c.sort((a, b) => a.cost - b.cost).slice(0, 6));
  };
  const C = slots.map((sl, i) => { const l = cands(sl.ch, o.custom && o.custom[i] || null), q = o.near && o.near[i]; return q ? l.map(x => Object.assign({}, x, {cost: x.cost + 2 * x.notes.filter(n => q.includes(n.p)).length + (o.shape === 'full' ? 3 * Math.max(0, 5 - x.notes.length) : 0)})) : l; }), move = (a, b) => (a.pos && b.pos ? Math.abs(a.pos - b.pos) : 0) + 0.5 * Math.abs(a.notes[0].s - b.notes[0].s);
  const back = o.after ? cands(o.after, null)[0] : null; let best = null;
  C[0].forEach((first, k0) => {   // solved once for each way to begin, because the loop has to come back to it
    let cost = C[0].map((x, k) => k === k0 ? x.cost : Infinity); const from = [];
    for (let i = 1; i < C.length; i++) { const prev = C[i - 1], f = [], n = C[i].map((x, k) => { let b = Infinity; prev.forEach((y, j) => { const c = cost[j] + move(y, x); if (c < b) { b = c; f[k] = j; } }); return b + x.cost; }); from.push(f); cost = n; }
    cost.forEach((c, k) => { const t = c + move(C[C.length - 1][k], back || first); if (best && t >= best.t - 1e-9) return; const path = [k]; for (let i = C.length - 2; i >= 0; i--) path.unshift(from[i][path[0]]); best = {t, path}; });
  });
  const res = best.path.map((k, i) => { const x = C[i][k], key = o.keys && o.keys[i], pc = key ? m12(key.root) : m12(slots[i].ch.root), a = m12(pc - open[0]), b = m12(pc - open[1]);
    const res = {notes: x.notes, pos: x.pos, ped: a <= b ? {s: 6, f: a, p: open[0] + a} : {s: 5, f: b, p: open[1] + b}};
    if (two) { const ch = slots[i].ch, pc = m12(ch.bass != null ? ch.bass : ch.root), l = []; res.two = true; for (const s of [6, 5]) for (let f = m12(pc - open[6 - s]); f <= 12; f += 12) l.push({s, f, p: open[6 - s] + f}); const far = n => n.f ? Math.abs(n.f - (x.pos || 1)) : 0.5; res.low = l.reduce((p, q) => far(q) < far(p) ? q : p); }
    return res; });
  if (gPlans.size > 60) gPlans.clear(); gPlans.set(sig, res); return res;
}
// a single note near the hand
function gPlace(p, pos, open, near, deep) {   // deep: the open 7th and 8th string. Only for what lies below the six: everything else stays where a six-string has it
  let best = null, c0 = Infinity; const P = Math.max(1, pos || 1), under = deep && deep.length && p < open[0];
  for (let s = under ? 6 + deep.length : 6; s > (under ? 6 : 6 - open.length); s--) { const f = p - (under ? deep[s - 7] : open[6 - s]); if (f < 0 || f > 17) continue; const c = (f === 0 ? 0 : f < P ? P - f : f > P + 3 ? f - P - 3 : 0) + (near ? 0.2 * Math.abs(s - near) : 0); if (c < c0 - 1e-9) { c0 = c; best = {s, f, p}; } }
  return best;
}
// a note an octave down on a guitar with a 7th or 8th string (null: it does not go so low). One octave, so the line keeps its shape and My riff can write it down
function gSink(q, pos, open, deep) { return q && deep && deep.length && q.p - 12 >= Math.min(...deep) ? gPlace(q.p - 12, pos, open, q.s, deep) : null; }
// a power chord as the planner writes it: the root, its fifth (a flat or sharp one where the chord has it) and perhaps the octave
const gPowish = ns => ns.length > 1 && ns.length < 4 && [6, 7, 8].includes(ns[1].p - ns[0].p) && (ns.length < 3 || ns[2].p - ns[0].p === 12);
// power chords on the low strings: does this style take part, and the chord of a plan an octave down, or null
const gLowFam = st => (st.fam === 'rock' || st.fam === 'metal') && st.id !== 'shuffle';
function gLowChord(sh, open, deep) { if (sh.two || !gPowish(sh.notes) || !deep.length || sh.notes[0].p - 12 < Math.min(...deep)) return null;
  const l = gFarTo(sh.pos, open, deep, sh.notes, sh.notes[0].p - 12); return l.length > 1 ? l : null; }   // (a flat fifth over the open lowest string has no place in a drop tuning: that chord stays up)
// the shape of the chord after the end, where that is another one than the first (its pedal note is the first one's: the key of the next section is not known here)
function gThen(slots, R, P, plan) {
  const a = R._after, m12 = _RE.mod12, low = c => m12(c.bass != null ? c.bass : c.root); if (!a || !plan.length || low(a) === low(slots[0].ch)) return null;
  return Object.assign({}, gPlanOf([{ch: a, beats: 4}], null, Object.assign({}, R, {_after: null, _keys: null}), P)[0], {ped: plan[0].ped});
}
const gCustom = v => v && v.custom && v.notes && v.notes.length ? v.notes : null;
const gPlanOf = (slots, voicings, R, P) => { const st = GUITAR_STYLE[P.style], want = gShapeOf(P), shape = want !== 'auto' ? want : st.shape === 'high' ? 'full' : st.shape;
  return gPlan(slots, {tuning: (R._gtr && R._gtr.tuning) || 'std', shape, high: want === 'auto' && st.shape === 'high', pos: P.pos, near: P.pos === 'mid' && R._near || null, lead: want === 'auto' && P.pos === 'auto' && st.lead || null, keys: R._keys || null, after: R._after || null, custom: voicings && shape === 'full' ? voicings.map(gCustom) : null}); };

/* the ending of a song entry's last pass (R._gend 'stop' or 'walk'): what the guitar plays in the last half bar, whatever its style or riff
   stop: one chord, then silence. walk: 8ths through the key into the next chord, as power chords where the guitar plays those, else as single low notes. Up from below when that chord lies higher, else down to it; down too over a chord whose third is not in the key (the V7 of a minor key: a D would rub against its D sharp) */
const gEndLen = meter => { const mt = rMeterOf(meter); if (!mt.odd) return mt.beat === 1 ? 2 : mt.bar > 3 + 1e-6 ? 3 : 1.5; const st = _RE.groupStarts(meter).slice().reverse(); return mt.bar - (st.find(s => mt.bar - s >= 1.5 - 1e-6) || 0); };
function gEnding(slots, R, X) {
  const total = slots.reduce((a, s) => a + s.beats, 0), len = gEndLen(X.meter), from = total - len, low = c => _RE.mod12(c.bass != null ? c.bass : c.root), L = slots.length - 1, sh = X.plan[L], to = R._after; if (from < -1e-6) return null;
  if (R._gend !== 'walk' || !to) return {from, hits: [{t: from, d: len >= 2 ? len / 2 : 0.5, c: 'P'}]};
  const o = (sh.two ? sh.low : sh.notes[0]), key = X.keyOf(L), pcs = key ? _RE.scalePcs(key) : _RE.chordPcs(slots[L].ch), n = Math.round(len * 2), d = (low(to) - low(slots[L].ch) + 18) % 12 - 6, r0 = o.p - _RE.mod12(o.p - low(slots[L].ch)), T = (r0 < X.open[0] ? r0 + 12 : r0) + d,   // (the root, also where the shape starts on another note of the chord)
    third = _RE.chordPcs(slots[L].ch).find(p => [3, 4].includes(_RE.mod12(p - slots[L].ch.root)));
  const go = (s, T) => { const l = []; for (let p = T + s; l.length < n && Math.abs(p - T) < 25; p += s) if (pcs.includes(_RE.mod12(p))) l.unshift(p); return l; }, up = go(-1, T), line = d > 0 && (third == null || pcs.includes(third)) && up.every(p => p >= X.open[0]) ? up : go(1, d > 0 && T - 12 >= X.open[0] ? T - 12 : T), least = Math.min(X.open[0], ...X.deep);
  while (line.some(p => p < least)) line.forEach((_, k) => { line[k] += 12; });
  { let t = 0; const deep = X.deep.length && X.lowPow && X.power && !X.riff && !X.boogie && gLowFam(X.st) && slots.every((s, i) => { t += s.beats; return t <= from + 1e-6 || gLowChord(X.plan[i], X.open, X.deep); }); if (deep && line.every(p => p - 12 >= least)) line.forEach((_, k) => { line[k] -= 12; }); }   // (where the power chords lie on the low strings, the whole line does)
  const pow = !sh.two && gPowish(sh.notes); return {from, hits: line.map((p, k) => ({t: from + k / 2, d: 0.5, c: pow ? 'P' : 'R', to: p}))};
}
// the guitar's strokes in the ending, as it plays them: when, until when, the lowest note. (from: earlier where Push pulls a chord that begins with the ending)
function gEndStrokes(per, from) {
  const S = [...new Set([].concat(...per.map(p => p.hits)).filter(t => t >= from - 0.01))].sort((a, b) => a - b).filter((t, k, l) => !k || t - l[k - 1] > 0.05).map(t => ({t, z: t, p: 999}));
  [].concat(...per.map(p => p.upper)).forEach(e => { let h = null; for (const q of S) if (q.t <= e[0] + 0.13) h = q; if (h) { h.p = Math.min(h.p, e[2]); h.z = Math.max(h.z, e[0] + e[1]); } }); return S.filter(h => h.p < 999);
}
// every bass ends as the guitar does: the same strokes, each on its lowest note, as low as this bass has played
function gEndBass(bass, S) {
  if (!bass.length || !S.length) return bass; const lo = Math.min(...bass.map(e => e[2])), v = Math.round(bass.reduce((a, e) => a + e[3], 0) / bass.length), at = S[0].t, by = 12 * Math.ceil((lo - Math.min(...S.map(h => h.p))) / 12);
  return bass.filter(e => e[0] < at - 0.03).map(e => e[0] + e[1] > at ? [e[0], Math.max(0.03, at - e[0] - 0.01), ...e.slice(2)] : e).concat(S.map((h, k) => [h.t, Math.max(0.05, Math.min(h.z, k + 1 < S.length ? S[k + 1].t : h.z) - h.t), h.p + by, v, 2]));
}
function guitarSetup(slots, voicings, R, bpm, vel) {
  const meter = R.meter || '4/4', P = guitarNorm(R.guitar, meter), st = GUITAR_STYLE[P.style], mt = rMeterOf(meter), G = R._gtr || {}, ms = x => (x || 0) / 1000 * (bpm || 120) / 60;
  const rnd = (pos, salt, seed) => { const r = hrand((Math.imul((seed || P.seed) + 23, 2654435761) ^ Math.imul(pos + 101, 1597334677) ^ Math.imul(salt + 7, 3812015801)) >>> 0); r(); r(); return r(); };
  let str = null, nt = null, lk = null, lkAt = null; const riff = !!GUITAR_PH[P.style] && P.src === 'riff', ph = riff || !!GUITAR_PH[P.style] && (meter === '4/4' || meter === '3/4');
  if (riff) { const sh = riffShape(P.riff), nc = sh ? sh.length : Math.round(mt.bar), row = b => riffBeats(b, sh || nc).slice(0, nc), all = P.riff.bars.map(b => riffGrid(row(b))).join(''); str = g => all[g % all.length];
    if (P.riff.nt) { const m = [].concat(...P.riff.bars.map((b, i) => { const x = riffNotes(b, P.riff.nt[i], sh); return [].concat(...row(b).map((c, k) => { const y = x[k] || '0'.repeat(c.length), f = riffTicks(c); return Array.from({length: c.length * f}, (_, j) => j % f ? 0 : riffStep(y[j / f])); })); })); nt = g => m[g % m.length]; } }
  else if (ph) {   // a grid of 12 to the beat: 16ths and triplets side by side
    const beats = Math.round(mt.bar), bars = {}, m = st.fam === 'rock' ? 'm' : 'c';
    const cells = {}, cell = b => cells[b] || (cells[b] = guitarBar(st, P, b, beats, rnd)), bar = b => bars[b] || (bars[b] = cell(b).map(c => { const w = 12 / c.length; return [...c].map(x => (x === 'k' ? m : x === 'K' ? m.toUpperCase() : x) + (x === '.' ? '.' : '-').repeat(w - 1)).join(''); }).join(''));
    str = g => bar(Math.floor(g / (beats * 12)))[g % (beats * 12)];
    if (GUITAR_PH[P.style].a && GUITAR_PH[P.style].a.some(x => x.includes('|'))) nt = g => { const c = cell(Math.floor(g / (beats * 12))), k = Math.floor(g / 12) % beats, y = c.nt && c.nt[k], f = c[k] ? 12 / c[k].length : 1, j = g % 12; return !y || y.length !== c[k].length || j % f ? 0 : riffStep(y[j / f]); };
    if (P.locks) {
      const N = beats * 12, L = {}; Object.keys(P.locks).forEach(b => { const q = P.locks[b], w = riffBeats(q.r, beats).slice(0, beats), x = riffNotes(q.r, q.nt);
        L[b] = {s: q.s, g: riffGrid(w), m: [].concat(...w.map((_, k) => { const y = x[k] || '000', f = 12 / y.length; return Array.from({length: 12}, (_, j) => j % f ? 0 : riffStep(y[j / f])); }))}; });
      lk = g => L[Math.floor(g / N)] || null; lkAt = g => { const q = lk(g); return q ? [q.g[g % N], q.m[g % N]] : null; };
    }
  } else if (P.style !== 'pattern') {
    const raw = mt.odd ? [mt.groups.map(st.odd).map(x => x.split('|')).reduce((a, x) => [a[0] + x[0], a[1] + (x[1] || '0'.repeat(x[0].length))], ['', '']).join('|')] : st.m[meter] || st.m['4/4'], all = raw.map(x => x.split('|')[0]), steps = raw.map(x => x.split('|')[1] || ''), v = Math.floor(rnd(0, 1) * all.length) % all.length, L = Math.round(mt.bar * 4);
    str = g => { const b = Math.floor(g / L), a = P.amt >= 0.4 && all.length > 1 && b % 4 === 3 ? all[(v + 1) % all.length] : all[v]; return a[g % L]; };   // A A A B
    if (steps.some(x => /[^0]/.test(x))) nt = g => { const b = Math.floor(g / L), k = P.amt >= 0.4 && all.length > 1 && b % 4 === 3 ? (v + 1) % all.length : v; return riffStep(steps[k][g % L]); };
  }
  let sum = 0; const ends = slots.map(sl => (sum += sl.beats));
  const plan = G.plan || gPlanOf(slots, voicings, R, P);
  const chord = P.ped === 'chord' || P.ped === 'auto' && st.chug !== 'pedal';
  const kind = gShapeOf(P) !== 'auto' ? P.shape : st.shape, hand = !!G.auto && (st.fam === 'clean' || !st.fam) && kind !== 'power' && kind !== 'octave' && kind !== 'boogie' && kind !== 'shell';   // hand: full chords as one stroke, the plugin finds the strings
  const out = {P, st, meter, mt, rnd, str, nt, lk, lkAt, ph, riff, hand, boogie: kind === 'boogie', power: kind === 'power', auto: !!G.auto, R: Object.assign({}, R, ...['gate', 'strum', 'accent'].map(k => P[k] != null ? {[k]: P[k]} : null)), vel, bpm: bpm || 120, ms, gap: ms(G.gap), lead: ms(G.lead), trem: !!G.trem, tremm: !!G.tremm, lowPow: !!G.lowPow, wide: riff ? !!P.riff.wide : P.move === 'dark' || P.style === 'tremline' || !!st.wide || Object.values(P.locks || {}).some(q => /[^0-5ab ]/.test(q.nt || '')), far: riff ? !!P.riff.wide : P.move === 'dark' || !!st.wide || Object.values(P.locks || {}).some(q => /[^0-5ab ]/.test(q.nt || '')) /* (Darker steps down too: counted as a riff of your own counts them, so its copy is the same over a borrowed chord) */, prev: null, open: GTR_OPEN(G.tuning), deep: GTR_DEEP(G.tuning), plan, then: gThen(slots, R, P, plan), chord, mute: P.mute !== 'auto' ? P.mute : st.mute || 'pm',
    keyOf: i => (R._keys && R._keys[i]) || null, slotEnd: i => ends[i]};
  if (R._gend) out.gend = gEnding(slots, R, out); return out;
}
// a run or a walk of scale notes that ends one step from where the next chord begins
// the shape that follows chord i: after the last one what really comes next (the next section in a song), else the first again
const gNext = (i, X) => X.plan[i + 1] || X.then || X.plan[0];
function gRun(i, sl, X, same, n) {
  const {plan, open, rnd} = X, m12 = _RE.mod12, key = X.keyOf(i), pcs = key ? _RE.scalePcs(key) : _RE.chordPcs(sl.ch), nx = same ? plan[i] : gNext(i, X), to = gRoot(nx).p;
  const l = []; for (let p = open[0]; p <= open[1] + 12; p++) if (pcs.includes(m12(p))) l.push(p);
  const dn = l.filter(p => p > to).slice(0, n).reverse(), up = l.filter(p => p < to).slice(-n), ways = [up, dn].filter(q => q.length === n && Math.abs(q[n - 1] - to) <= 3);
  if (!ways.length) return null;
  const q = ways[Math.floor(rnd(Math.round(X.slotEnd(i) * 24), 14) * ways.length) % ways.length], out = []; let near = 6;
  for (const p of q) { const h = gPlace(p, plan[i].pos, open.slice(0, 2), near); if (!h) return null; near = h.s; out.push(h); }
  return out;
}
/* ---- riffs that move. From the statistics of real riffs: the home note is muted and keeps coming back, a step away is mostly one hit, often open, later in the bar more than early, and the next bar repeats it.
   Eighth by eighth: 0 home, a digit = so many steps up the key. run: muted 8ths, quick: 16ths and triplets (only on the beats), chords: chords throughout (they stay for a beat), a: ideas, b: endings */
const GUITAR_WALK = {
  run: {a: ['00020032', '00200031', '00020021', '00200302', '00030020', '00020303', '00200210'], b: ['00020320', '00200430', '00030210', '02030020']},
  quick: {a: ['00200030', '00002030', '00200010', '00003020', '00300020'], b: ['00203020', '00300020', '00202010']},
  chords: {a: ['00000022', '00002233', '00220033', '00003322', '00000032'], b: ['00223300', '00332200', '00002211']}};
/* Riff notes: Darker. b the half tone above the key's home note, t its tritone, whatever the key says; digits as above. Always those two notes of the key, under every chord: the same distances from each chord's own root would be C sharp over C and G sharp over G in E minor, which sound wrong there, not dark */
const GUITAR_DARK = {
  run: {a: ['000b0002', '00b0002b', '0000t03b', '00200b0t', '000b00tb', '0002b00b'], b: ['0000t32b', '00b0t0b0', '0000302b', '000b02b0']},
  quick: {a: ['00b00020', '0000b0t0', '00t000b0', '0020b000', '0000t0b0'], b: ['00t020b0', '00b0t0b0', '003020b0']},
  chords: {a: ['000000bb', '0000bbtt', '00bb00tt', '0000ttbb', '000022bb'], b: ['00ttbb00', '0000ttbb', '0022bb00']}};
// the tremolo line, stroke by stroke in a bar
const GUITAR_LINE = {auto: {a: ['0121', '0231', '0213', '0432', '0354'], b: ['0432', '0343', '0210', '0542']}, dark: {a: ['0b2b', '02tb', '0b0t', '0t32', '0b3b'], b: ['0t2b', '032b', '0b2t']}};
// so many half tones up from a note, in steps of the key (.5: a half tone more), as a riff of your own writes it
function gHalf(i, sl, X, p, k) { for (const z of [0, 0.5]) for (let q = 0; q < 6; q++) { const m = k < 0 ? z - q : q + z; if (gStep(i, sl, X, p, m) === k) return m; } return 0; }
const GTR_SEMI = {b: 1, t: 6};
// how to get from a note to the dark note b or t, as steps of the key, the better way first. Away from the home note the one of the two that does not rub against a note of the chord goes first (over C and G in E minor: B flat and F)
function gDark(i, sl, X, p, sym) {
  const m12 = _RE.mod12, key = X.keyOf(i), semi = GTR_SEMI[sym]; if (!key) return [semi, 7 - semi].map(k => gHalf(i, sl, X, p, k));
  const ct = _RE.chordPcs(sl.ch), rub = q => ct.some(c => [1, 11].includes(m12(c - q))) ? 1 : 0, l = [semi, 7 - semi].map(k => m12(key.root + k)); if (m12(p) !== m12(key.root)) l.sort((a, b) => rub(a) - rub(b));
  return [].concat(...l.map(q => { const up = m12(q - p), dn = up - 12, low = p + dn >= Math.min(X.open[0], ...X.deep); return !up ? [] : (up > 6 && low ? [dn, up] : low ? [up, dn] : [up]).map(k => gHalf(i, sl, X, p, k)); }));
}
// so many steps of the key above (below) a note, in semitones
/* far (a riff whose notes were set by hand, the copy of a style, the boom-chick's fifth): three steps down and more are counted from the octave below, upwards. From a note of the key that is the same note.
   From a chord root outside the key it makes seven steps down the octave, which walking down never reaches: so the low line of a style can be written down over a borrowed chord too */
function gStep(i, sl, X, p, m, far) { const m12 = _RE.mod12, key = X.keyOf(i), pcs = key ? _RE.scalePcs(key) : _RE.chordPcs(sl.ch), w = Math.floor(m), cap = Math.abs(w) > 5 ? 48 : 24; let by = w < 0 ? -1 : 1, k = 0, n = Math.abs(w), base = 0;
  if ((far == null ? X.far : far) && w <= -3 && pcs.length) { const c = Math.ceil(-w / pcs.length); base = -12 * c; n = c * pcs.length + w; by = 1; }
  while (n > 0 && Math.abs(k) < cap) { k += by; if (pcs.includes(m12(p + k))) n--; } return base + k + (m > w ? 1 : 0); }   // (.5: a half tone more)
// the notes of a hit, moved along their strings. A power chord, an octave or a single note keeps its shape; any other chord becomes the power chord on that note
function gShift(i, sl, X, ns, m) {
  const o = ns[0], open = X.open; const k0 = gStep(i, sl, X, o.p, m);
  let l = ns; if (ns.length > 1 && !(ns.length === 2 && ns[1].p - o.p === 12) && !gIsPow(ns.map(n => n.p))) l = o.s > 1 && o.p + 7 >= open[7 - o.s] ? [o, {s: o.s - 1, f: o.p + 7 - open[7 - o.s], p: o.p + 7}] : [o];
  if (X.st.lead && l.length === 1 && Math.abs(k0) > 4 || X.wide && !(m >= -2 && m <= 5 && m === Math.floor(m) && l.every(n => n.f + k0 >= 0 && n.f + k0 <= 17))) return gFar(i, sl, X, ns, m);   // (near home it stays on its strings while they have room; a line of single notes, as the funk line, crosses to the next string where the same one would be a jump of more than four frets)
  for (const q of [l, l.slice(0, 1)]) for (const k of [k0, k0 + 12, k0 - 12]) if (q.every(n => n.f + k >= 0 && n.f + k <= 17)) return q.map(n => ({s: n.s, f: n.f + k, p: n.p + k}));
  return ns;
}
// the same for a riff whose notes were set by hand: anywhere on the neck, on the strings nearest to the hand. With a 7th or 8th string it goes down to those. Below the lowest string or above the last fret it is the same note an octave nearer
const gFar = (i, sl, X, ns, m, far) => gFarTo(X.plan[i].pos, X.open, X.deep, ns, ns[0].p + gStep(i, sl, X, ns[0].p, m, far));
function gFarTo(pos0, open, deep, ns, p) {   // the notes with their lowest at p
  const X = {open, deep}, o = ns[0], pos = pos0 || 1, iv = ns.map(n => n.p - o.p); while (p < Math.min(open[0], ...X.deep)) p += 12; while (p > open[5] + 17) p -= 12;
  for (const v of ns.length < 2 ? [] : ns.length === 2 && iv[1] === 12 ? [[0, 12]] : gIsPow(ns.map(n => n.p)) || (p - o.p) % 12 === 0 && gPowish(ns) ? [iv, iv.slice(0, 2)] : [[0, 7]]) {
    let best = null, c0 = Infinity; for (let s = p < open[0] ? 6 + X.deep.length : 6; s >= (p < open[0] ? 7 : 2); s--) { const l = v.map((x, k) => { const z = x === 12 ? s - 2 : s - k; return {s: z, f: z > 0 ? p + x - gOpenAt(X, z) : -1, p: p + x}; }), fr = l.map(n => n.f).filter(f => f > 0);
      if (l.some(n => n.f < 0 || n.f > 17) || fr.length && Math.max(...fr) - Math.min(...fr) > 4) continue; const c = Math.abs((fr.length ? Math.min(...fr) : pos) - pos) + 0.2 * Math.abs(s - o.s); if (c < c0 - 1e-9) { c0 = c; best = l; } }
    if (best) return best;
  }
  return [gPlace(p, pos, open, o.s, X.deep) || o];
}
// a power chord on the chord's low note, for tremolo: the two lowest notes if they are one (or an octave, if that is the shape), else the low note and its fifth
function gDuo(sl, X, ns) { const o = ns[0], d = ns[1] ? ns[1].p - o.p : 0; if (d === 6 || d === 7 || d === 8 || d === 12) return ns.slice(0, 2);
  const p = o.p + gFifth(sl.ch), f = o.s > 1 ? p - X.open[7 - o.s] : -1; return f >= 0 && f <= 17 ? [o, {s: o.s - 1, f, p}] : [o]; }
function gMove(i, sl, t0, H, X, slots) {
  const {P, st, mt, rnd} = X, m12 = _RE.mod12, bar = mt.bar, end = t0 + sl.beats, sh = X.plan[i], low = X.chord ? gRoot(sh) : sh.ped, chords = !H.some(h => /[CcMm]/.test(h.c)), key = X.keyOf(i), pcs = key ? _RE.scalePcs(key) : null;
  if (sl.beats < 1 - 1e-6 || H.length < 2 || X.boogie) return; const plain = sh.two || sh.notes.length === 1 || gIsPow(sh.notes.map(n => n.p)) || sh.notes.length === 2 && sh.notes[1].p - sh.notes[0].p === 12;
  const dark = P.move === 'dark'; const was = []; let any = false;
  const heads = H.filter(h => /[CcMm]/.test(h.c)), quick = heads.filter((h, k) => k && h.t - heads[k - 1].t < 0.45).length * 2 > heads.length, W = (dark ? GUITAR_DARK : GUITAR_WALK)[chords ? 'chords' : quick ? 'quick' : 'run'], one = (l, salt) => l[Math.floor(rnd(0, salt) * l.length) % l.length], ring = rnd(0, 60) < 0.4;
  const nx = gNext(i, X), nextPc = m12((X.chord ? gRoot(nx) : nx.ped).p), T = /^[TY]$/;
  const step = (h, k, sym) => {   // the stroke moves; sym: a step of the key, or b t
    const chord = /[PpMm]/.test(h.c), semi = GTR_SEMI[sym]; if (!T.test(h.c) && h.d > 1 + 1e-6 || !chord && !/[Cc]/.test(h.c) && !T.test(h.c)) return;   // what rings long is home
    if (chord && !plain) return;
    const base = chord || T.test(h.c) ? gRoot(sh) : low, pc = q => m12(base.p + gStep(i, sl, X, base.p, q)), top = Math.max(...(chord ? sh.notes : h.c === 'T' && !sh.two ? sh.notes.slice(0, 2) : [base]).map(n => n.f)), fits = q => (semi ? q !== 0 : q > 0) && q < 6 && top + gStep(i, sl, X, base.p, q) <= 17 && (semi || !chord && h.c !== 'T' || sh.two || !pcs || pcs.includes(m12(pc(q) + 7))) && !(k === H.length - 1 && end - h.t <= 1 + 1e-6 && pc(q) === nextPc && nextPc !== m12(base.p));   // on the neck as it is (high up, gShift would drop the step an octave: up would sound down), a fifth of the key, and not the next chord before its time
    const m = (semi ? gDark(i, sl, X, base.p, sym) : [+sym, +sym + 1, sym - 1, +sym + 2, sym - 2]).find(fits); if (!m) return;
    h.m = m; if (semi) any = true; if (/[CcMm]/.test(h.c) && X.chord) h.c = ring && h.d >= 0.5 - 1e-6 && plain && Math.max(...sh.notes.map(n => n.f)) + gStep(i, sl, X, gRoot(sh).p, m) <= 17 && (semi || sh.two || !pcs || pcs.includes(m12(pc(m) + 7))) ? 'p' : 'r'; else if (/[Mm]/.test(h.c)) h.c = 'p';   // the palm lifts for the step away
  };
  H.forEach((h, k) => {
    if (h.t < t0 + 0.24) return; const b = Math.floor(h.t / bar + 1e-6), n = b % 4, half = Math.floor(b / 4) % 2, e = (h.t - b * bar) * 2, x = Math.round(e); if (Math.abs(e - x) > 0.01) return;   // only on the 8ths
    let w = n === 3 ? one(W.b, 51 + half) : one(W.a, P.amt >= 0.7 && n === 1 ? 54 : 50); if (bar === 3) w = w.slice(0, 2) + w.slice(4);
    const sym = w[x] || '0'; was.push([h, k]); if (sym === '0' || P.amt < 0.35 && /[1-9bt]/.test(w.slice(x + 1))) return;   // simple: one step a bar
    step(h, k, sym);
  });
  if (dark && sl.beats >= 2 - 1e-6) while (!any && was.length) step(...was.pop(), 'b');   // a sparse riff may have no stroke where the dark note is: then its last one takes it
}
/* the tremolo line: one note after another through the key, home where a chord begins. The same note twice is one long stroke */
function gLine(i, sl, t0, H, X, slots) {
  const {P, mt, rnd} = X, m12 = _RE.mod12, bar = mt.bar, base = gRoot(X.plan[i]), nx = gNext(i, X), nextPc = m12(gRoot(nx).p), L = GUITAR_LINE[P.move === 'dark' ? 'dark' : 'auto'], one = (l, salt) => l[Math.floor(rnd(0, salt) * l.length) % l.length], at = {};
  if (P.move !== 'off') H.forEach((h, k) => { if (!/^[TY]$/i.test(h.c)) return; const b = Math.floor(h.t / bar + 1e-6), n = b % 4, half = Math.floor(b / 4) % 2, x = at[b] = at[b] == null ? 0 : at[b] + 1; if (h.t < t0 + 0.24) return;
    const w = n === 3 && P.amt >= 0.15 ? one(L.b, 51 + half) : one(L.a, P.amt >= 0.35 && n === 1 ? 54 : 50), sym = w[x % 4] === '0' && x % 4 === 0 ? '0' : w[x % 4], semi = GTR_SEMI[sym], top = Math.max(...X.plan[i].notes.slice(0, 2).map(q => q.f));
    const fits = q => (semi ? q !== 0 : q > 0) && q < 7 && top + gStep(i, sl, X, base.p, q) <= 17 && !(k === H.length - 1 && m12(base.p + gStep(i, sl, X, base.p, q)) === nextPc && nextPc !== m12(base.p));
    const m = sym === '0' ? 0 : (semi ? gDark(i, sl, X, base.p, sym) : [+sym, +sym + 1, sym - 1]).find(fits); if (m) h.m = m; });
  for (let k = H.length - 1; k > 0; k--) { const h = H[k], p = H[k - 1]; if (/^[TY]$/i.test(h.c) && h.c === p.c && (h.m || 0) === (p.m || 0) && Math.abs(p.t + p.d - h.t) < 1e-6) { p.d += h.d; H.splice(k, 1); } }
}
/* one technique in the last two beats of every fourth bar (More: of every second), on a note long enough to hear it and never where a chord begins.
   Into a note away from home: slid from below or pulled off from above. On the home note: hammered on or pulled off. A long note in a metal riff squeals */
function gTech(i, sl, t0, H, X, slots) {
  const {P, st, mt, rnd} = X, bar = mt.bar, sh = X.plan[i], low = X.chord ? gRoot(sh) : sh.ped; if (sl.beats < 2 - 1e-6) return;
  const bars = Math.max(1, Math.round(X.slotEnd(slots.length - 1) / bar));
  for (let b = Math.floor(t0 / bar + 1e-6); b * bar < t0 + sl.beats - 1e-6; b++) {
    if (!(b % 4 === 3 || (bars === 2 || bars === 3 || bars === 1 && P.tech === 'more') && b === bars - 1 || P.tech === 'more' && b % 2 === 1)) continue;
    if (t0 > (b + 1) * bar - 2 + 1e-6) continue;   // (a chord that begins inside those two beats leaves them to the chord before it: one technique, not two)
    const l = H.filter(h => h.t >= t0 + 0.24 && h.t >= (b + 1) * bar - 2 - 1e-6 && h.t < (b + 1) * bar - 1e-6 && h.d >= 0.5 - 1e-6 && h.d <= 2 + 1e-6 && /[PpRrCc]/.test(h.c) && Math.abs(h.t * 2 - Math.round(h.t * 2)) < 0.01);
    if (!l.length) continue;
    const away = l.filter(h => h.m), long = l.filter(h => h.d >= 1 - 1e-6 && /[PpRr]/.test(h.c)), x = rnd(b, 71), one = q => q[Math.floor(rnd(b, 72) * q.length) % q.length];
    if (long.length && st.fam === 'metal' && x < 0.5) { one(long).c = 'z'; continue; }
    const h = one(away.length && x < 0.8 ? away : l), muted = /[Cc]/.test(h.c); if (muted && X.chord === false && low.p !== gRoot(sh).p) continue;   // (a technique plays the chord's low note: not over a pedal on another one)
    const n = h.m ? gShift(i, sl, X, [gRoot(sh)], h.m)[0] : gRoot(sh), fits = C => { if (h.d < X.ms(C === 'S' ? 240 : 150) - 1e-6) return false;   // (time to hear it: a slide takes about a fifth of a second, so in a fast song it needs a longer note than an 8th)
      const [q, w] = gPair(i, sl, X, n, C); return q.s === n.s && w.s === n.s && q.f >= 0 && w.f >= 0 && q.f <= 17 && w.f <= 17; };
    const c = (h.m ? rnd(b, 73) < 0.6 ? 'SD' : 'DS' : rnd(b, 73) < 0.5 ? 'UD' : 'DU').split('').find(fits); if (c) h.c = c.toLowerCase();
  }
}
// boom-chick: every second low note of a chord is its fifth, the one below if the neck has it, else the one above
function gAlt(i, sl, H, X) {
  const m12 = _RE.mod12, o = gRoot(X.plan[i]), want = m12(sl.ch.root + gFifth(sl.ch)); if (m12(o.p) !== m12(sl.ch.root)) return;   // (over another bass note that note stays)
  const m = [-3, -3.5, -2.5, 4, 3.5, 4.5].find(q => { const p = o.p + gStep(i, sl, X, o.p, q, true); return m12(p) === want && p >= X.open[0] && Math.abs(p - o.p) < 12; });
  if (m) H.filter(h => /r/i.test(h.c)).forEach((h, k) => { if (k % 2) h.m = m; });
}
/* one string of a chord (Á É Í Ó): counted from the highest, so a chord with fewer strings loses the low ones (low: there its low note comes back instead, for a style that keeps returning to one string). Under thirds and sixths the two notes themselves */
const gStrN = c => c ? RIFF_STRING[c.toUpperCase()] || 0 : 0;
// (inner: a second guitar whose style reaches for the highest string picks on the middle ones and leaves the thinnest alone, where the chord has enough others)
function gStringOf(sh, c, low, inner) { const up = sh.notes.slice(1), l = sh.two ? sh.notes : up.length ? (inner && up.length > 3 ? up.slice(0, -1) : up).slice(-4) : sh.notes; const k = gStrN(c) - 5 + l.length; return k < 0 && low && !sh.two ? sh.notes[0] : l[Math.max(0, k)]; }
// … moved so many steps of the key, on its string while that has room
function gString(i, sl, X, c, m) {
  const q = gStringOf(X.plan[i], c, X.st.rub, X.R._inner); if (!m) return q; const k = gStep(i, sl, X, q.p, m), f = q.f + k; if (f >= 0 && f <= 17) return {s: q.s, f, p: q.p + k};
  let p = q.p + k; while (p > X.open[5] + 17) p -= 12; while (p < X.open[0]) p += 12; return gPlace(p, X.plan[i].pos, X.open, q.s) || q;
}
// a style's own step on a string: only where the hand reaches it. Not a half tone, which would rub against the note it left (unless the style wants that): then the next step, if that is a note of the chord
function gStrStep(i, sl, X, c, m) {
  const q = gStringOf(X.plan[i], c, X.st.rub, X.R._inner), pos = Math.max(1, X.plan[i].pos || 1), k = m => gStep(i, sl, X, q.p, m), ok = m => q.f + k(m) >= 0 && q.f + k(m) <= Math.min(17, pos + 4) && Math.abs(k(m)) < 5 && !X.plan[i].notes.some(n => n.s !== q.s && (n.p === q.p + k(m) || !X.st.rub && /^(1|11)$/.test(_RE.mod12(n.p - q.p - k(m)))));   // (nor onto the note of the next string, nor a half tone or a major seventh from a string that rings: B over the C of A minor)
  const C = _RE.chordPcs(sl.ch); return [m, m + 1].find((x, j) => ok(x) && (X.st.rub || k(x) !== 1) && (!j || C.includes(_RE.mod12(q.p + k(x))))) || 0;
}
// one chord slot → {upper, bass, hits}, like slotRhythm
function guitarSlot(i, sl, t0, X, slots) {
  const {P, st, mt, R, open} = X, rnd = X.lk ? (pos, salt) => { const q = X.lk(Math.floor(pos / 2)); return X.rnd(pos, salt, q && q.s); } : X.rnd, sh = X.plan[i], end = t0 + sl.beats, up = [], hits = [], strokes = []; let cur = null; const human = R.human || 0, acc = (R.accent == null ? 0.6 : R.accent) / 0.6, own = !!sl.rh || P.style === 'pattern';
  const posOf = t => Math.round(t * 24), first = t => Math.abs(t - t0) < 1e-6, deep = sh.two ? [sh.low] : sh.notes, low = X.chord ? deep[0] : sh.ped, on = c => c !== '-' && c !== '.';
  let at = X.str, step = 0.25, firstEnd = null; const ph = X.ph && !own; if (ph) step = 1 / 12;
  if (own) {
    const c = sl.rh === 'custom' && sl.rhCustom && /^[Xx\-.]+$/.test(sl.rhCustom), pid = sl.rh || R.pattern, s = c ? sl.rhCustom : patternString(pid, R);
    step = GRIDS[c ? (sl.rhGrid || '16') : patternGrid(pid, R)] || 0.25; const g0 = Math.round(t0 / step); at = s ? g => { const x = s[g % s.length]; return x === 'X' ? 'P' : x === 'x' ? 'p' : x; } : g => g === g0 ? 'P' : '-';
  }
  X.under = false;
  // the hits inside this chord
  let H = []; const moves = sh.two || sh.notes.length < 3 && (sh.notes.length < 2 || sh.notes[1].p - sh.notes[0].p === 12) || gIsPow(sh.notes.map(x => x.p));   // (a style's own steps: only for a shape that keeps its form when it moves, and a new chord begins at home)
  const n = Math.max(1, Math.round(sl.beats / step)), g0 = Math.round(t0 / step), chop = !!st.chop && !own;
  const mine = X.riff && !own;   // your own riff plays as it is written: only a note held into a new chord is struck again there
  for (let s = 0; s < n; s++) {
    let c = at(g0 + s), forced = false; const m = X.nt && !own && (mine || s > 0 && (moves || st.pick && gStrN(c))) ? X.nt(g0 + s) : 0;
    if (mine) { if (s === 0 && c === '-') { let q = (g0 || Math.round(X.slotEnd(slots.length - 1) / step)) - 1; while (q >= 0 && at(q) === '-') q--; c = q >= 0 ? at(q) : '.'; c = /[SUDZGJL]/.test(c) ? 'R' : /[sudzgjl]/.test(c) ? 'r' : c; } }   // (a slide or a squeal held into a new chord: its low note, plain)   // (the first chord: held over from the end of the loop)
    else if (s === 0 && st.pick && !own && !/[PpRrCcHh]/.test(c)) { forced = !on(c); c = n * step < 1 - 1e-6 ? 'p' : st.mut ? 'c' : 'r'; }   // (a picked chord begins with its low note; a very short one is struck)
    else if (s === 0 && !on(c)) { let k = 1; while (k < n && !on(at(g0 + k))) k++; if (c === '-' || k >= n || !chop && !own) { c = st.id === 'tremline' && !own ? 'T' : 'P'; forced = true; } }   // a new chord is struck where it begins (in a tremolo line: picked on)
    else if (s === 0 && !own && st.id === 'funk16' && /x/i.test(c)) c = 'P';   // … and with the chord, not with a scratch
    if (!on(c)) continue;
    let k = 1; while (s + k < n && (forced ? !on(at(g0 + s + k)) : at(g0 + s + k) === '-')) k++;
    H.push({t: t0 + s * step, d: Math.min(k * step, end - t0 - s * step), c, g: g0 + s, m});
    if (sl.beats < 1 - 1e-6 && !mine) { if (st.pick && !own) H[H.length - 1].d = end - t0 - s * step; break; }   // a very short chord: its first hit (a picked one is held to its end)
  }
  // a plugin's tremolo wants one long note (Odin x Ari is silent on a note repeated under its key): the same tremolo painted on step after step is one
  if (mine) H = H.reduce((l, h) => { const p = l[l.length - 1]; if (p && p.c === h.c && p.m === h.m && Math.abs(p.t + p.d - h.t) < 1e-6 && (/[IB]/.test(h.c) && X.trem || /[EF]/.test(h.c) && X.tremm)) p.d += h.d; else l.push(h); return l; }, []);
  if (mine) H.forEach(h => { let q = Math.round((h.t + h.d) / step); h.rest = q < g0 + n && at(q) === '.'; if (st.ring || gStrN(h.c)) { while (q < g0 + n && at(q) !== '.' && !(P.riff.m && /[CMAÆOQNØ]/i.test(at(q)))) q++; h.cut = Math.min(end, q * step); } });   // a rest ends what rings
  else if (ph && H.length && !H.some(h => /[PpMmTYHhRr]/.test(h.c) || gStrN(h.c))) {   // a bar of chugs only: on the chord's own root it says enough; over a pedal the chord rings for a beat first
    if (!X.chord && sl.beats >= 2) { H = H.filter(h => h.t >= t0 + 1 - 1e-6); H.unshift({t: t0, d: (H.length ? H[0].t : end) - t0, c: 'P', g: g0}); }
    else if (!X.chord) H = [{t: t0, d: end - t0, c: 'P', g: g0}];
  } else if (H.length && !H.some(h => /[PpMmTHhRr]/.test(h.c) || gStrN(h.c))) { const h = H.find(q => !/[Xx]/.test(q.c)) || H[0]; h.c = /[cx]/.test(h.c) ? 'M' : 'P'; }   // every chord is heard at least once
  { const lim = end - (i + 1 < slots.length ? Math.max(0, +R.push || 0) : 0);   // … also when Push cuts its last hits off
    if (!mine && lim > t0 + 0.2 && H.length && !H.some(h => h.t < lim - 0.1)) H.unshift({t: t0, d: Math.min(H[0].t - t0, 0.5), c: 'P', g: g0}); }
  if (st.pick && !mine && !own) H.forEach(h => { if (h.m && gStrN(h.c)) h.m = R._home ? 0 : gStrStep(i, sl, X, h.c, h.m); });   // (_home: a second guitar leaves the steps to the first)
  if (st.id === 'tremline' && !mine && !own) gLine(i, sl, t0, H, X, slots);
  else if (ph && !mine && P.move !== 'off' && P.amt >= 0.15 && (st.fam === 'rock' || st.fam === 'metal')) gMove(i, sl, t0, H, X, slots);
  if (ph && !mine && P.tech !== 'off' && P.amt >= 0.15 && (st.fam === 'rock' || st.fam === 'metal') && !/^(trem|tremline|arena)$/.test(st.id)) gTech(i, sl, t0, H, X, slots);
  if (st.alt && ph && !mine) gAlt(i, sl, H, X);
  /* locked bars go in last: the style plays as if there were none, so a lock never changes the bars beside it. What rings into a locked bar ends there, unless that bar begins with a hold */
  if (X.lk && !own) {
    const row = Array(n).fill('.'), ms = Array(n).fill(0); let any = false;
    H.forEach(h => { const a = Math.round((h.t - t0) / step), z = Math.min(n, Math.round((h.t + h.d - t0) / step)); for (let s = a; s < z; s++) row[s] = s === a ? h.c : '-'; ms[a] = h.m || 0; });
    for (let s = 0; s < n; s++) { const q = X.lkAt(g0 + s); if (q) { any = true; [row[s], ms[s]] = q; } }
    if (any) {
      if (X.lk(g0) && !on(row[0])) { let k = 1; while (k < n && !on(row[k])) k++; if (row[0] === '-' || k >= n || !chop) { row.fill('-', 0, k); row[0] = 'P'; ms[0] = 0; } }   // a new chord inside or at the start of it is still struck
      H = []; for (let s = 0; s < n; s++) { if (!on(row[s])) continue; let k = 1; while (s + k < n && row[s + k] === '-') k++; H.push({t: t0 + s * step, d: Math.min(k * step, end - t0 - s * step), c: row[s], g: g0 + s, m: ms[s]}); }
    }
  }
  // the ending of a song entry's last pass goes in on top of what the style or the riff plays
  if (X.gend && !own && end > X.gend.from + 1e-6) { const a = X.gend.from; H = H.filter(h => h.t < a - 1e-6); H.forEach(h => { if (h.t + h.d > a - 1e-6) Object.assign(h, {d: Math.min(h.d, a - h.t), rest: true}); h.cut = Math.min(h.cut || 1e9, a); });
    X.gend.hits.forEach(h => { if (h.t > t0 - 1e-6 && h.t < end - 1e-6) H.push(Object.assign({g: Math.round(h.t / step), m: 0, rest: true, cut: Math.min(end, h.t + h.d)}, h, {d: Math.min(h.d, end - h.t)})); }); }
  /* seven and eight strings: a rock or metal style plays its line down there: chugs, single notes, one-note tremolo, slides and hammer-ons, where the chord has such a line. Power chords go with it if the song's switch says so (Guitar setup); other chords stay on the six, and so does a squeal, which has no sound so low.
     A riff of your own plays what is written, and blues, clean and your own patterns play six strings */
  const lowSt = X.deep.length && !own && !mine && gLowFam(st) && !X.boogie, powLow = lowSt && X.lowPow && X.power && !!gLowChord(sh, open, X.deep),   // (only where the guitar plays power chords: a bare fifth among full chords stays with them, and the page shows it so)
    lowLine = lowSt && (powLow || sh.notes.length < 2 && !sh.two || H.some(h => /[CTYIVEAÆO]/i.test(h.c)));
  X.under = X.deep.length > 0 && (mine || !!lowLine);
  const home = c => { c = c.toUpperCase(); return /[CAÆO]/.test(c) ? low : /[RSUDGJLTYIVE]/.test(c) || /[MQNØ]/.test(c) && (sh.two || sh.notes.length < 2) || c === 'P' && !sh.two && sh.notes.length < 2 ? deep[0] : null; };   // the single note a letter plays, if it is one
  const sunk = c => lowLine ? gSink(home(c), sh.pos, open, X.deep) : null;
  // (a riff of your own: is its line in this chord down below? Then what the Fills menu adds goes there too, as it does in the style it was copied from)
  const isPow = c => /[PMQNØBFW]/i.test(c) && !sh.two && gPowish(sh.notes), down = h => !!h.m && gStep(i, sl, X, (home(h.c) || deep[0]).p, h.m) <= -8;
  const minePow = mine && X.deep.length > 0 && H.some(h => isPow(h.c) && down(h)), mineLow = minePow || mine && X.deep.length > 0 && H.some(h => home(h.c) && down(h)), lineLow = !!lowLine || mineLow;   // (down: a sixth or more below where the chord has that note. An octave down may still be on the six strings)
  const sunkTo = (c, m) => { const w = sunk(c); if (!w || !m) return w; const p = w.p + gStep(i, sl, X, w.p, m), h0 = home(c), k = p - h0.p; if (k < 0 && h0.f + k >= 0 && [-1, -2].some(q => gStep(i, sl, X, h0.p, q) === k)) return {s: h0.s, f: h0.f + k, p}; return gPlace(p, sh.pos, open, home(c).s, X.deep) || w; };   // … moved so many steps: on the string My riff would take
  // the same for a power chord: its notes with the root an octave down, moved so many steps
  const powTo = (c, m, ns) => { if (!isPow(c)) return null; const p = deep[0].p - 12; return p < Math.min(...X.deep) ? null : gFarTo(sh.pos, open, X.deep, ns, p + (m ? gStep(i, sl, X, p, m) : 0)); };
  H.forEach(h => { if (h.to == null) return; const ns = h.c === 'P' ? gPowish(sh.notes) ? sh.notes : [deep[0], {s: deep[0].s - 1, f: deep[0].f, p: deep[0].p + 7}] : deep.slice(0, 1); h.ns = gFarTo(sh.pos, open, X.deep, ns, h.to); });
  // the hits as data, for a copy of the riff
  const copy = () => {
  if (!X.ph && st.ring) H.forEach((h, k) => { if (/[PRHTY]/i.test(h.c) || gStrN(h.c)) h.d = Math.min(h.cut || end, k + 1 < H.length ? H[k + 1].t : end) - h.t; });   // (what rings on over a rest is held: in a riff of your own a rest ends it)
  if (X.cap && !X.capAll) H.forEach(h => { if (h.n) { const c = h.c === 'n' ? 'c' : 'r', o = (home(c) || deep[0]).p, l = []; for (let m = RIFF_LOW; m <= RIFF_TOP; m++) l.push(m, m + 0.5); const off = q => Math.abs(o + gStep(i, sl, X, o, q, true) - h.n.p); h.c = c; h.m = l.reduce((a, q) => off(q) < off(a) ? q : a, 0); X.capFar = true; return; }   // (under a chord from outside the key a few notes have no number: the nearest)
    const w = powLow && isPow(h.c) ? powTo(h.c, h.m, sh.notes)[0] : sunkTo(h.c, h.m); if (!w) { if (lowLine && /t/i.test(h.c)) h.c = h.c === 'T' ? 'Y' : 'y'; return; }   // as a riff of your own the same notes are written down: so many steps below the chord's
    const o = (home(h.c) || deep[0]).p, to = w.p, l = []; for (let m = RIFF_LOW; m <= RIFF_TOP; m++) l.push(m); for (let m = RIFF_LOW; m < RIFF_TOP; m++) l.push(m + 0.5);
    const m = l.find(q => o + gStep(i, sl, X, o, q, true) === to); if (m != null) { h.m = m; if (/t/i.test(h.c)) h.c = h.c === 'T' ? 'Y' : 'y'; } });
  X.cap.push(...H.map(h => ({t: h.t, d: h.d, c: h.c, m: h.m}))); return null; };
  if (X.cap && (X.ph || own)) return copy();
  H.forEach(h => { const u = h.c.toUpperCase(), q = RIFF_PALM[u]; if (q) { h.palm = q[1]; h.c = h.c === u ? q[0] : q[0].toLowerCase(); } });   // (from here on a muted note or chord like any other, with its own mute. Not only in a riff of your own: a damaged locked bar may hold the letters too, and N must not be taken for the n of a fill run, which is made further down)
  // busier: a muted 8th at the end of every second bar splits in two
  if (!own && !ph && P.amt > 0.6 && sl.beats >= 1 - 1e-6) H = [].concat(...H.map(h => { const b = Math.floor(h.t / mt.bar + 1e-6);
    return /[cm]/.test(h.c) && b % 2 === 1 && h.t >= (b + 1) * mt.bar - 1 - 1e-6 && Math.abs(h.d - 0.5) < 1e-6 && rnd(posOf(h.t), 6) < (P.amt - 0.6) * 2 ? [Object.assign({}, h, {d: 0.25}), Object.assign({}, h, {t: h.t + 0.25, d: 0.25, g: h.g + 1})] : [h]; }));
  if (X.cap && P.fill !== 'auto') return copy();   // (the Fills menu adds its own to a riff of yours too)
  // fills: the last beat of a bar that ends the chord, or of every fourth bar
  const fp = P.fill === 'lots' ? 1 : P.fill === 'some' ? 0.45 : P.fill === 'off' || own || ph || P.amt < 0.3 ? 0 : (st.fill || 0) * (0.4 + P.amt * 1.5);
  if (fp > 0 && !sl.rh) for (let b = Math.floor(t0 / mt.bar + 1e-6); b * mt.bar < end - 1e-6; b++) {
    const e = Math.min(end, (b + 1) * mt.bar), ends = e > end - 1e-6, a = e - 1 - (ends && i + 1 < slots.length ? Math.max(0, +R.push || 0) : 0);
    if (X.gend && e > X.gend.from + 1e-6) continue;
    if (!ends && b % 4 !== 3 || a < t0 + 1 - 1e-6 || a < b * mt.bar + mt.bar / 2 - 1e-6 || rnd(posOf(b * mt.bar), 13) >= fp) continue;
    const heavy = st.fam === 'metal', x = rnd(posOf(b * mt.bar), 12), run = heavy && x < 0.5 ? gRun(i, sl, X, !ends, 4) : st.fam === 'clean' || !st.fam ? gRun(i, sl, X, !ends, 2) : null; let f;
    if (run && heavy && lineLow && low && gSink(low, sh.pos, open, X.deep) && run.every(q => q.p - 12 >= Math.min(...X.deep))) run.forEach((q, k) => { run[k] = gPlace(q.p - 12, sh.pos, open, 6, X.deep) || q; });   // (the run goes with the line it comes from)
    if (run) f = run.map((q, k) => ({t: a + k / run.length, d: 1 / run.length, c: heavy ? 'n' : 'N', n: q, ...(st.pick ? {cut: a + (k + 1) / run.length} : null)}));
    else if (st.fam === 'clean' || !st.fam) continue;
    else if (heavy || x < 0.5) f = [0, 1, 2, 3].map(k => ({t: a + k * 0.25, d: 0.25, c: heavy ? 'c' : 'm', add: k * 4 - 4}));
    else f = [[0, 0.5], [0.5, 0.25], [0.75, 0.25]].map(([t, d]) => ({t: a + t, d, c: 'm', add: t * 8}));
    H = H.filter(h => h.t < a - 1e-6 || h.t >= e - 1e-6); H.forEach(h => { if (h.t < a && h.t + h.d > a) h.d = a - h.t; h.cut = h.t < a ? Math.min(h.cut || 1e9, a) : h.cut; }); H.push(...f.map(h => Object.assign({g: Math.round(h.t * 4), add: 0, fill: true}, h)));
  }
  H.sort((p, q) => p.t - q.t); if (X.cap) return copy();
  const swing = t => { if (mt.beat !== 1 || step !== 0.25 && !ph) return 0; const f = t - Math.floor(t + 1e-9), s = R.swing || 0; return Math.abs(f - 0.5) < 1e-4 ? s / 6 : Math.abs(f - 0.25) < 1e-4 || Math.abs(f - 0.75) < 1e-4 ? s / 12 : 0; };
  const note = (t, d, q, v, art, dir, cp) => { if (t >= end - 0.02) return null; const e = [t, Math.max(0.03, Math.min(d, end - t)), q.p, Math.max(1, Math.min(127, Math.round(v))), 0, gTag(art, q.s, dir, cp) + (X.boogie && cp ? GTR_PLAIN : 0)].concat(cur ? [cur] : []); up.push(e); return e; };
  const A = Object.fromEntries(GTR_ARTS.map((x, k) => [x, k])), mute = A[X.mute], gate0 = R.gate == null ? 0.85 : R.gate, gate = st.gate && !own ? Math.max(0.1, Math.min(0.98, st.gate * gate0 / 0.85)) : gate0;
  const hand8 = (own || st.fam === 'clean') && !(st.down && !own) && (step === 0.25 || ph) && mt.beat === 1 && H.every(h => Math.abs(h.t * 4 - Math.round(h.t * 4)) < 1e-6) && H.every(h => Math.round(h.t * 4) % 2 === 0 && !/[TYBIVWEF]/i.test(h.c));
  // One motion for a whole run of single or muted notes. Mostly 8ths: all down, with the odd quick pair too while a hand can do it (0.12 s a stroke). Mostly 16ths or triplets: alternate
  const sec = b => b * 60 / X.bpm, isLine = h => /[CMXN]/i.test(h.c) || !!h.n || !!h.m && /r/i.test(h.c), gapTo = k => Math.min(k > 0 ? H[k].t - H[k - 1].t : 9, k + 1 < H.length ? H[k + 1].t - H[k].t : 9);
  for (let a = 0; a < H.length;) { let z = a, q = 0, tight = 9; if (!isLine(H[a])) { a++; continue; }
    while (z < H.length && isLine(H[z])) { if (z > a && H[z].t - H[z - 1].t < 0.34) q++; tight = Math.min(tight, sec(gapTo(z))); z++; }
    const down = q * 2 < Math.max(1, z - a - 1) && (tight >= 0.12 - 1e-6 || q > 0 && sec(0.5) >= 0.12); let turns = 0;
    for (let k = a; k < z; k++) { H[k].dn = down && sec(gapTo(k)) >= 0.12 - 1e-6; if (k > a && H[k].dn !== H[k - 1].dn) turns++; }
    if (turns > 1) for (let k = a; k < z; k++) H[k].dn = false;   // never back and forth inside a run
    a = z; }
  H.forEach((h, k) => {
    const sN = gStrN(h.c), C0 = h.c.toUpperCase(), link = /[GJL]/.test(C0), C = /[IVE]/.test(C0) ? 'Y' : link || /[BWF]/.test(C0) ? riffKind(C0) : C0, big = h.c === C0 && C !== 'N', nx = H[k + 1], room = (nx ? nx.t + swing(nx.t) : end) - h.t - swing(h.t);
    // the picking hand: down on the 8ths and up on the 16ths between; a strummed part with nothing between the 8ths moves in 8ths (down on the beat, up on the "and")
    const trip = ph && Math.abs(h.t * 4 - Math.round(h.t * 4)) > 1e-6, odd = (trip ? Math.round(h.t * 3) % 3 : step === 0.25 || ph ? Math.round(h.t * 4) % 2 : h.g % (step === 1 / 3 ? 3 : 2)) === 1, pv = H[k - 1];
    const gapB = pv ? h.t - pv.t : 9, eighthUp = Math.round(h.t * 4) % 4 === 2, riff = !own && st.fam !== 'clean';
    const upC = P.pick === 'down' ? false : hand8 ? eighthUp : !riff ? odd : P.pick === 'alt' ? (gapB < 0.34 ? odd : eighthUp) : gapB < 0.34 ? odd && !(st.down && sec(gapB) >= 0.12 - 1e-6) : sec(gapB) < 0.12 - 1e-6 && eighthUp;   // a riff's chords are hit downwards, but for the second of a quick pair
    /* dir: 1 down, 2 up, 0 = the plugin alternates by itself. A chord always says its stroke (its strings must not alternate among themselves); a line of single or muted notes is all down, or left to the plugin while it is fast */
    const upS = R.strumUp !== false && upC, line = P.pick === 'down' ? 1 : P.pick === 'alt' || !riff && !own ? 0 : h.dn ? 1 : 0;
    const vj = q => (rnd(posOf(h.t), 40 + q) * 2 - 1) * human * 14;
    let t = Math.max(t0, h.t + swing(h.t) + (rnd(posOf(h.t), 11) * 2 - 1) * human * 0.03);
    if (st.id === 'funk16' && !own && odd && h.t > t0 + 0.1) t += X.ms(9);   // (measured: the sixteenths between come about 10 ms late)
    hits.push(h.t + swing(h.t)); if (R._riff) strokes.push(cur = {t: h.t + swing(h.t), slot: i, c: sN ? 'H' : C, acc: big, m: sN ? 0 : h.m || 0, ...(sN ? {one: true} : null), ped: C === 'C' && !X.chord, link});
    const before = X.prev; if (C !== 'X' && C !== 'H') X.prev = null;   // the note a slide, hammer-on or pull-off comes from: {p, to: where it ends, e: the event, while it rings alone}
    if (C === 'T' || C === 'Y') {   // tremolo. A plugin with a tremolo articulation picks by itself: one held note. Otherwise real strokes, 16ths, 32nds only in slow songs (up to 13 a second)
      const two = /[BWF]/.test(C0), own2 = /[EF]/.test(C0), palm = own2 || /[VW]/.test(C0), sk = two ? null : sunkTo(C0, h.m) || (lowLine && C0 === 'T' ? h.m ? gShift(i, sl, X, deep.slice(0, 1), h.m)[0] : deep[0] : null), at0 = sk || (powLow && two ? powTo(C0, h.m, gDuo(sl, X, deep))[0] : h.m ? gShift(i, sl, X, deep.slice(0, 1), h.m)[0] : deep[0]), duo = two ? powLow && isPow(C0) ? powTo(C0, h.m, gDuo(sl, X, deep)) : h.m ? gShift(i, sl, X, gDuo(sl, X, deep), h.m) : gDuo(sl, X, deep) : null; X.prev = {p: at0.p, to: h.t + h.d, slot: i};
      if (own2 ? X.tremm : X.trem && !palm) { (duo || [at0]).forEach((q, z) => note(t, Math.max(0.1, (h.rest ? Math.min(room, h.d) : room) * 0.98), q, X.vel + 8 + vj(z) * 0.6, own2 ? A.tremm : A.trem, 0, duo && duo.length > 1 ? 2 : 0)); return; }
      // (muted strokes: also for E and F where the plugin has no muted tremolo, as Odin III)
      const w = X.bpm < 100 && !X.trem ? 0.125 : 0.25, m = Math.max(1, Math.round(h.d / w)), ns = duo || (sk || C === 'Y' && palm ? [at0] : h.m ? gShift(i, sl, X, deep.slice(0, C0 === 'T' ? 2 : 1), h.m) : C0 === 'T' ? deep.slice(0, 2) : deep.slice(0, 1));
      for (let j = 0; j < m; j++) ns.forEach((q, z) => note(t + j * w, Math.min(w, room - j * w) * 0.95, q, X.vel + (palm ? (j ? 0 : 6) : j ? -4 : 8) + vj(j * 6 + z) * 0.6, palm ? mute : A.open, 0, ns.length > 1 ? 2 : 0));
      return;
    }
    const trick = /[SUDZ]/.test(C); let ns = h.ns || (sN ? [gString(i, sl, X, h.c, h.m)] : h.n ? [h.n] : C === 'C' ? [low] : C === 'R' || trick ? deep.slice(0, 1) : C === 'M' ? (sh.two ? deep.slice(0, 1) : sh.notes.slice(0, 2)) : C === 'H' ? sh.notes.slice(-3) : sh.notes); const duet = sh.two && ns === sh.notes || sh.two && ns.length === 2;   // (a muted chord under thirds or sixths: the muted root, so the riff keeps its low engine and the pair rings out on the open strokes)
    const dw = C !== 'Z' && !h.n && !h.ns ? sunkTo(C, h.m) || (h.fill && mineLow ? gSink(home(C), sh.pos, open, X.deep) : null) : null; const pw = !dw && !h.n && !h.ns && /[PM]/.test(C) && (powLow || h.fill && minePow) ? powTo(C, h.m, ns) : null; if (dw) ns = [dw]; else if (pw) ns = pw;
    else if (h.m && !sN) ns = duet ? gTwoMove(i, sl, X, ns, h.m) : st.alt && C === 'R' ? gFar(i, sl, X, ns, h.m, true) : gShift(i, sl, X, ns, h.m); if (duet && !dw && R._riff) { if (mine) cur.root = deep[0].p + (h.m ? gStep(i, sl, X, deep[0].p, h.m) : 0); else { cur.root = deep[0].p; cur.m = 0; } }   // (for the bass: the root under a double stop. It moves with a pair you moved yourself; a style's own neighbour pairs are ornament, and the bass stays home)
    if (X.boogie && ns.length === 2 && !first(h.t) && !h.ns) {   // the shuffle: the fifth on one beat, the sixth on the next (the flat seventh where the key has no sixth there)
      const at = h.t - Math.floor(h.t / mt.bar + 1e-6) * mt.bar, key = X.keyOf(i), pcs = key ? _RE.scalePcs(key) : [], x = [9, 10].find(q => pcs.includes(_RE.mod12(ns[0].p + q))) || 9, f = ns[1].f + ns[0].p + x - ns[1].p;
      if (Math.floor(at / mt.beat + 1e-6) % 2 === 1 && f <= 17) ns = [ns[0], {s: ns[1].s, f, p: ns[0].p + x}]; }
    if (upS && ns.length > 4) ns = ns.slice(-4);
    // a strumming hand does not hit the same strings every time (measured in GuitarSet, CC BY 4.0: funk two to four, fewer between the 8ths; open chords from three to all six). The accents and the first stroke of a chord get all of it; a downstroke keeps its low strings, an upstroke its high ones
    if (C === 'P' && !own && !h.n && !big && k > 0 && (st.id === 'funk16' || st.id === 'strum') && ns.length > 2) {
      const z = rnd(posOf(h.t), 81), hi = upS || st.id === 'strum' && eighthUp, cut = n => n >= ns.length ? ns : hi ? ns.slice(-n) : ns.slice(0, n); let n = st.id === 'funk16' ? (odd ? z < 0.5 ? 2 : 3 : z < 0.3 ? 2 : z < 0.75 ? 3 : 4) : z < 0.35 ? 3 : z < 0.75 ? 4 : 6;
      while (n < ns.length && gIsPow(cut(n).map(q => q.p))) n++;   // (a few strings of a chord must not turn into Odin's power chord)
      ns = cut(n);
    }
    const art = h.c === 'n' || C === 'M' || C === 'C' ? (h.palm ? A[h.palm] : mute) : C === 'X' ? A.dead : A.open, muted = art !== A.open;
    // rock and metal parts have no holes: notes meet (Odin's own riffs, and its makers' advice), and Gate shortens them. A chopped chord (reggae) is as long as a hand lets it sound, about 160 ms at any tempo; a chord written longer rings
    const heavy = !own && st.fam !== 'clean' && !!st.fam, full = heavy ? Math.max(0.1, Math.min(0.98, (st.gate || 1) * gate0 / 0.85 * 0.98)) : gate;
    let d = chop && !muted ? h.d >= 1 - 1e-6 ? h.d * 0.9 : Math.min(room * 0.9, X.ms(160) * gate0 / 0.85) : h.d * (C === 'X' ? (st.fam === 'rock' || st.fam === 'metal' ? 0.9 : 0.5) : muted ? 0.96 : heavy ? full : h.d >= 1 - 1e-6 && !(st.gate && !own) ? Math.max(gate, 0.95) : gate); d = Math.min(d, room);
    if ((st.ring || sN) && !own && !muted) d = Math.max(d, ((powLow || minePow) && nx && isPow(C) && isPow(nx.c) ? Math.min(h.cut || end, t + room) : h.cut || end) - t);   // (on seven and eight strings the next power chord may lie on other strings: the hand lets go of this one all the same)
    const base = X.vel + (h.add || 0) + (C === 'P' ? (big ? 14 * acc : 0) : C === 'M' ? (big ? 6 * acc : -8) : C === 'C' ? st.fam === 'metal' ? (big ? 12 * acc : 4) : (big ? 4 * acc : -8) : C === 'X' ? -20 : C === 'H' ? -4 : sN ? (big ? 8 * acc : -5) : h.c === 'n' ? -6 : 0) + (mine && big && (trick || /[RHX]/.test(C)) ? 12 * acc : 0) - (upS && ns.length > 3 ? 8 : 0);
    if (trick) {   // on the chord's low note: squealed, or two notes on one string, the first picked and the second slid, hammered or pulled. They overlap by 30 ms: without that a plugin picks the second one again
      X.lastOn = t; if (first(h.t)) firstEnd = t; const v = base + vj(0);
      if (C === 'Z') { note(t, d, ns[0], v, ns[0].p < 35 ? A.open : A.pinch, line, 0);   // (measured: below a low B a squeal is silent in Odin III and dies at once in Odin x Ari: there it is the plain note)
        X.prev = {p: ns[0].p, to: h.t + h.d, slot: i}; return; }
      const from = link && before && before.p !== ns[0].p && Math.abs(before.p - ns[0].p) <= 12 ? gFrom(X, before, ns[0]) : null; let kind = C, w0 = null;
      if (from) { const up1 = from.w.p > from.q.p; w0 = from; kind = C === 'S' && from.q.f > 0 && from.w.f > 0 ? 'S' : up1 ? 'U' : 'D';   // (up is hammered, down is pulled, whichever was painted; an open string cannot slide)
        const e = before.e, tied = e && gStrOf(e[5]) === from.w.s && Math.abs(before.to - h.t) < 1e-6 && (before.slot === i || !(+R.push > 0));
        if (tied) { e[1] = t + X.ms(30) - e[0]; X.prev = {p: from.w.p, to: h.t + h.d, slot: i, e: note(t, d, from.w, v, kind === 'S' ? A.slide : kind === 'U' ? A.hammer : A.pull, 0, 0)}; return; } }
      else if (link && before && before.p !== ns[0].p) { X.prev = {p: ns[0].p, to: h.t + h.d, slot: i, e: note(t, d, ns[0], v, A.open, line, 0)}; return; }   // (too far for one string: picked)
      const [q, w] = w0 ? [w0.q, w0.w] : gPair(i, sl, X, ns[0], C), lag = Math.min(kind === 'S' ? X.ms(70) : 0.25, Math.min(d, h.d, room) * (kind === 'S' ? 0.4 : 0.5));   // (the step, not how long it rings)
      // (no room for the second note before the chord ends, or Push takes it away for the next chord: the low note, plain. The first of a slide or a pull-off alone would be a wrong note)
      if (t + lag >= end - 0.02 || i + 1 < slots.length && +R.push > 0 && t + lag >= end - R.push - 0.045) { X.prev = {p: ns[0].p, to: h.t + h.d, slot: i, e: note(t, d, ns[0], v, A.open, line, 0)}; return; }
      note(t, lag + Math.min(X.ms(30), (d - lag) * 0.5), q, v, A.open, line, 0); X.prev = {p: w.p, to: h.t + h.d, slot: i, e: note(t + lag, d - lag, w, v, kind === 'S' ? A.slide : kind === 'U' ? A.hammer : A.pull, 0, 0)}; if (first(h.t)) firstEnd = t + lag; return;
    }
    let sp = Math.min(X.ms(R.strum || (own && !R.strum && P.style !== 'pattern' ? 0 : st.strum) || 0), h.d * 0.5 / ns.length), cp = ns.length > 1 ? 2 : 0;
    // Strings on Automatic: a full chord is one quick stroke without string keys (each would hold the next string back 16 ms: a slow roll, in funk half of the 16th)
    const one = X.gap > 0 && ns.length > 1 && (X.hand || X.auto); if (one && ns.length < 4 && !R.strum && st.fam !== 'clean') sp = 0;   // power chords and octaves: struck together, as in Odin's own riffs (the plugin adds its own few ms)
    else if (one && !R.strum && !st.ring) sp = Math.max(Math.min(sp, X.ms(7)), Math.min(X.ms(4), h.d * 0.5 / ns.length));   // (never all strings at the same instant: a style without a strum of its own gets 4 ms a string)
    if (ns.length > 1 && X.gap > 0 && !one) {   // a plugin with string keys: string by string, where there is time for it
      const lim = 0.4 * room, keep = C === 'M' ? 2 : 3; let q = ns; while ((q.length - 1) * X.gap > lim + 1e-9 && q.length > keep) q = q.slice(0, -1);
      if ((q.length - 1) * X.gap <= lim + 1e-9) { ns = q; cp = 1; sp = Math.max(X.gap, Math.min(sp, lim / (q.length - 1))); if (q.length > 3) t = Math.max(first(h.t) && (i === 0 || +R.push > 0) ? t0 : h.t - 0.2, t - Math.min((q.length - 1) * sp / 2, X.ms(40)), Math.min(t, (X.lastOn || 0) + X.gap), 0); if (t < X.lead) t = X.lead; }
    }
    X.lastOn = t + (ns.length - 1) * sp; if (first(h.t)) firstEnd = X.lastOn;
    const evs = (upS ? ns.slice().reverse() : ns).map((q, z) => note(t + z * sp, d - z * sp, q, base - (sp > 0 ? 3 * z : 0) + vj(q.s), art, muted || !cp ? line : upS ? 2 : 1, cp)); if (C !== 'X' && C !== 'H') X.prev = {p: ns[0].p, to: h.t + h.d, slot: i, e: ns.length === 1 && !muted ? evs[0] : null};
  });
  // a string sounds one note at a time
  up.sort((a, b) => a[0] - b[0]); const last = {};
  const out = up.filter(e => { const s = e[5] & 7, q = last[s]; if (q && !gJoined(q, e) && q[0] + q[1] > e[0] - 0.005) { if (e[0] - q[0] < 0.04) return false; q[1] = Math.max(0.03, e[0] - q[0] - 0.005); } last[s] = e; return true; });
  return {upper: out, bass: [], hits, riff: strokes, first: firstEnd == null ? null : firstEnd + 1e-6};   // first: where the strum of the chord's first hit ends (Push moves all of its strings)
}

// across the chord changes too a string sounds one note at a time: a strum that begins a little early, or a pushed chord, ends what still rings on its strings
// a slid, hammered or pulled note grows out of the one before it on its string: those two overlap on purpose
const gJoined = (q, e) => /slide|hammer|pull/.test(gUntag(e[5]).art) && q[2] !== e[2];
/* the two notes of a slide (S), hammer-on (U) or pull-off (D) around a chord's low note: its neighbour in the key, a whole step if there is one, on the same string.
   A slide needs a fretted note to start from: if there is none, it goes to the same note an octave up on the next string */
function gPair(i, sl, X, q, C) {
  const m12 = _RE.mod12, key = X.keyOf(i), pcs = key ? _RE.scalePcs(key) : _RE.chordPcs(sl.ch), by = C === 'S' ? -1 : 1, d = by * ([2, 3, 1].find(k => pcs.includes(m12(q.p + by * k))) || 2);
  if (C === 'S' && q.f + d < 1 && X.under) { const s = q.s + 1, f = q.p - gOpenAt(X, s); if (f + d >= 1 && f <= 17) q = {s, f, p: q.p}; }   // (with a string below it: the same note there)
  if (C === 'S' && q.f + d < 1 && q.s > 1) q = {s: q.s - 1, f: q.p + 12 - gOpenAt(X, q.s - 1), p: q.p + 12};
  if (C === 'S' && q.f + d < 0) { const up = [2, 3, 1].find(k => pcs.includes(m12(q.p + k))) || 2; return [{s: q.s, f: q.f + up, p: q.p + up}, q]; }   // (the thinnest string near the nut, where only a note set by hand can be: no room below, it slides down into the note)
  const o = {s: q.s, f: q.f + d, p: q.p + d}; return C === 'U' ? [q, o] : [o, q];
}
// the note before (its pitch and string) and the one it goes to, both on one string: the string it sounds on, else the one of the note it goes to
function gFrom(X, b, n) {
  for (const s of [...new Set([b.e ? gStrOf(b.e[5]) : 0, n.s, 6, 5, 4, 3, 2, 1, ...X.deep.map((_, k) => 7 + k)])]) { if (!s) continue; const f = b.p - gOpenAt(X, s), g = n.p - gOpenAt(X, s); if (f >= 0 && f <= 17 && g >= 0 && g <= 17) return {q: {s, f, p: b.p}, w: {s, f: g, p: n.p}}; }
  return null;
}
function gOneNote(per, join) {   // join: how long the two notes of a slide, hammer-on or pull-off may overlap (beats)
  const last = {};
  [].concat(...per.map(p => p.upper)).filter(e => gIsTag(e[5])).sort((a, b) => a[0] - b[0]).forEach(e => { const s = e[5] & 7, q = last[s];
    const over = q && gJoined(q, e) ? join || 0.06 : -0.005;   // (Push made the first of the two longer)
    if (q && q[0] + q[1] > e[0] + over) q[1] = Math.max(0.03, Math.min(q[1], e[0] - q[0] + over)); last[s] = e; });
}

// how many semitones above p its harmony lies: by 3, 5 or 6 steps of the key, on a chord ch
function gUp(p, by, key, ch) {
  const m12 = _RE.mod12, K = key ? _RE.scalePcs(key) : [], C = _RE.chordPcs(ch), pc = m12(p), seven = K.length === 7, lim = by === 6 ? [7, 9] : by === 5 ? [7, 7] : [3, 5]; let q = 0;
  if (seven && K.includes(pc)) { let n = by - 1; while (n) { q++; if (K.includes(m12(p + q))) n--; } }
  if (q < lim[0] || q > lim[1]) q = (by === 6 ? [8, 9, 7] : by === 5 ? [7, 8, 6] : [3, 4, 5]).map((k, z) => [k, (C.includes(m12(p + k)) ? 4 : 0) + (K.includes(m12(p + k)) ? 2 : 0) - z * 0.1]).reduce((a, b) => b[1] > a[1] ? b : a)[0];
  const at = k => C.includes(m12(p + q + k)); if (at(0)) return q;
  if (seven) for (const k of [-1, 1]) if (at(k) && !K.includes(m12(p + q + k))) return q + k;   // a chord note from outside the key a half tone away (the D sharp of B7 in E minor): that one
  if (pc === m12(ch.root)) for (const k of [-1, 1, 2, -2]) if (at(k)) return q + k;   // on the chord's root its own notes (sus chords, sixths)
  return q;
}
/* The riff as data, for a bass that plays along: one entry for each stroke that sounds, in order.
   t where it belongs (swing and Push in it; no strum, no Humanize), d how long it sounds, p its lowest note, n how many notes, slot the chord it is in, v how hard, acc written as an accent,
   kind open | pm | pmc | dead | trem | pinch | slide | hammer | pull; to: the note a slide, hammer-on or pull-off ends on.
   For whoever plays along: c the stroke as written (P chord, M muted chord, C muted low note, R low note, H top strings: no bass note in it, X scratch, T Y tremolo,
   S U D Z techniques, N a note of a fill's run); base the note of the riff's line (p, but for a slide or a pull-off the note it arrives on, where p is the
   neighbour it comes from); step how many steps of the key that note was moved away from the chord's own (0: at home); ped: a chug on the key's note under
   the chords (a pedal), not on the chord's own */
/* the second guitar (P.harm): the same strokes in harmony. Notes that sing, and muted ones that move, go a third or a sixth up in the key; a slide or a hammer-on with both its notes.
   Chugs on the home note, muted chords and scratches are doubled: two guitars that harmonise their low engine only make mud. Over a power chord it plays the chord's third, above it; over a fuller chord the next chord tone above.
   Read off what the first guitar plays (after Push), so fills, endings and techniques are in it. → events like the first guitar's */
function gHarmony(per, slots, X) {
  const m12 = _RE.mod12, open = X.open, six = X.P.harm === '6', five = X.P.harm === '5', kind = six ? 6 : five ? 5 : 3, oct = X.P.harm === '8', top = open[5] + 17, out = [], floor = Math.min(open[0], ...X.deep), todo = [];
  let last = null;   // the note before: slides and hammer-ons go on from it on its string
  const up = (i, p, by) => (oct ? 12 : gUp(p, by, X.keyOf(i), slots[i].ch));
  const fit = q => { while (q > top) q -= 12; while (q < floor) q += 12; return q; };
  per.forEach((per1, i) => {
    const by = new Map(); per1.upper.forEach(e => { if (!gIsTag(e[5]) || !e[6]) return; if (!by.has(e[6])) by.set(e[6], []); by.get(e[6]).push(e); });
    [...by.entries()].sort((a, b) => a[0].t - b[0].t).forEach(([h, evs]) => {
      evs.sort((a, b) => a[0] - b[0]); const groups = []; evs.forEach(e => { const u = gUntag(e[5]), g = groups[groups.length - 1]; if (g && u.cp && !g.some(x => gStrOf(x[5]) === u.str)) g.push(e); else groups.push([e]); });   // the strings of one stroke; each stroke of a tremolo by itself
      const late = X.ms(2 + X.rnd(Math.round(h.t * 24), 91) * 6), loud = Math.round(X.rnd(Math.round(h.t * 24), 92) * 8 - 4);   // another hand: a few ms behind and not quite as loud, or two of the same plugin sound like one
      groups.forEach(g => todo.push({i, h, g, late, loud}));
    }); });
  // what each stroke becomes: the same notes (q null), or a note in harmony. Lines of single notes (line) are moved to their octave together, below
  const picked = per.map((_, i) => todo.some(x => x.i === i && x.h.one)), full = per.map((_, i) => todo.some(x => x.i === i && x.g.length > 2 && !gPowish(x.g.map(e => ({p: e[2]})).sort((a, b) => a.p - b.p))));
  const moved = per.map((_, i) => todo.filter(x => x.i === i && x.h.one).map(x => x.g[0][2]).filter(p => !X.plan[i].notes.some(n => n.p === p)));   // (the notes a picked chord steps to: no harmony a half tone from them)
  todo.forEach(x => {
    const {i, h, g} = x, u = gUntag(g[0][5]), l = g.map(e => e[2]).sort((a, b) => a - b), p = l[0], hi = l[l.length - 1], sh = X.plan[i], muted = /^(pm|pmc|tremm)$/.test(u.art), pow = gPowish(l.map(p => ({p}))) || X.boogie && l.length === 2; x.q = null;
    if (u.art === 'dead' || muted && (l.length > 1 || h.c === 'M' || /[CY]/.test(h.c) && !h.m)) return;
    if (h.one || picked[i] && l.length === 1 && !h.m) {   // a picked chord: the strings one or two chord notes higher, its low notes doubled
      if (!h.one) return; const C = _RE.chordPcs(slots[i].ch).filter(c => X.st.rub || !moved[i].some(y => /^(1|11)$/.test(m12(y - c)))), r = []; if (oct) { x.q = p + 12 > top ? p : p + 12; return; } for (let k = p + 3; k < p + 24 && r.length < 2; k++) if (C.includes(m12(k))) r.push(k); x.q = fit((six || five ? r[1] : r[0]) || p + 12); return; }
    if (l.length === 1) { if (full[i] && !(h.m > 0 && h.m < 4) && sh.notes.length > 1 && (p < sh.notes[1].p || sh.notes.some(n => n.p === p))) return; x.line = true; x.q = p + up(i, p, kind); }   // (the bass notes between strummed chords, as in country: doubled. A riff's own steps, h.m 1 to 3, are not bass notes)
    else if (l.length === 2 && hi - p === 12) x.q = oct && hi + 12 > top ? hi : fit(hi + up(i, hi, kind));
    else if (pow && oct) { x.line = true; x.q = p + 12; }   // (one line of single notes, over the power chords too)
    else if (pow) { x.pow = true; x.q = p + 12 + up(i, p, 3); }
    else if (oct) { const t = sh.notes.length > 2 && l.every(q => sh.notes.some(n => n.p === q)) ? Math.max(...sh.notes.map(n => n.p)) : hi; x.q = t + 12 > top ? t : t + 12; }   // (the shape's highest note, also where a strum does not reach it)
    else if (sh.notes.length < 3 || !l.every(q => sh.notes.some(n => n.p === q))) x.q = fit(hi + up(i, hi, 3));   // two notes, or a shape that moved: a third above where they are
    else { const C = _RE.chordPcs(slots[i].ch), t = Math.max(...sh.notes.map(n => n.p)), r = []; for (let k = t + 3; k <= t + 24 && r.length < 2; k++) if (C.includes(m12(k))) r.push(k); x.q = fit((six ? r[1] : r[0]) || t + 12); }   // (above the whole shape: a strum that catches fewer strings does not move it)
  });
  if (six || five) { const l = todo.filter(x => x.h.one && x.q != null); if (l.length && Math.max(...l.map(x => x.q)) > 71 && Math.min(...l.map(x => x.q)) - 12 >= floor) l.forEach(x => { x.q -= 12; }); }   // (picked strings in fifths and sixths: where the top ones would be thin, all of them an octave lower)
  // the thirds of the power chords: all of them higher, if one would be low and the neck has room for all (or it would be really low)
  { const l = todo.filter(x => x.pow), low = Math.min(...l.map(x => x.q)), high = Math.max(...l.map(x => x.q)); let k = 0; while (low + k < 55 && (high + k + 12 <= top || low + k < 48)) k += 12; l.forEach(x => { x.q = fit(x.q + k); }); }
  // next to the first guitar, as twin leads play. Only a phrase from the low strings goes an octave (or two) higher: a third down there is mud, a fifth is not. So does one between power chords, whose thirds lie that high. If much of the section is that low, all of it, so it stays one line. A phrase keeps its shape, also over a chord change: it ends at a rest or a leap, and goes lower as a whole where the neck ends
  { const l = todo.filter(x => x.line).sort((a, b) => a.h.t - b.h.t), at = x => x.g[0][2], runs = [], end = x => Math.max(...x.g.map(e => e[0] + e[1])), from = m => m[0].h.t - 0.75, till = m => end(m[m.length - 1]) + 0.75, beside = m => todo.some(x => x.pow && end(x) > from(m) && x.h.t < till(m)), need = m => { let k = beside(m) ? 12 : 0; const lo = Math.min(...m.map(x => x.q)); while (lo + k < (five ? 45 : 50)) k += 12; return k; };
    l.forEach((x, j) => { const y = l[j - 1]; if (y && x.h.t - Math.max(...y.g.map(e => e[0] + e[1])) < 0.75 && Math.abs(at(x) - at(y)) < 9) runs[runs.length - 1].push(x); else runs.push([x]); });
    const deep = runs.filter(m => need(m)), all = deep.reduce((a, m) => a + m.length, 0) > l.length * 0.4 ? 12 : 0;
    const set = m => { const q = m.map(x => x.q), hi = Math.max(...q), lo = Math.min(...q); const lift = Math.max(all, need(m)); let k = lift; while (hi + k > top) k -= 12;
      if (k < lift && lo + k < 48 && m.length > 1) { let c = 1; for (let j = 2; j < m.length; j++) if (Math.abs(at(m[j]) - at(m[j - 1])) > Math.abs(at(m[c]) - at(m[c - 1]))) c = j; set(m.slice(0, c)); set(m.slice(c)); return; }   // (too wide for the neck: parted at its widest step)
      m.forEach(x => { x.q = fit(x.q + k); }); };
    // an octave up: the same for the whole section, so the line keeps its shape. Where the neck ends below its highest note, an octave under the first guitar, or with it
    if (oct) { const q = l.map(x => x.q), k = !q.length || Math.max(...q) <= top ? 0 : Math.min(...q) - 24 >= open[0] ? -24 : -12; l.forEach(x => { x.q += k; }); } else runs.forEach(set); }
  // picked strings: every note of a chord has a string of its own (a neighbour note shares it), so they ring into each other like the first guitar's
  const seat = per.map((_, i) => { const l = todo.filter(x => x.i === i && x.h.one), Q = [...new Set(l.filter(x => x.q != null).map(x => x.q))].sort((a, b) => b - a), busy = new Set(todo.filter(x => x.i === i && x.q == null).map(x => gStrOf(x.g[0][5]))); let best = null;
    const go = (j, s0, m, c) => { if (best && c >= best.c) return; if (j === Q.length) { const f = m.map(x => x.f).filter(f => f), w = c + (f.length ? (Math.max(...f) - Math.min(...f)) * 2 + Math.abs(Math.min(...f) - (X.plan[i].pos || 1)) * 0.3 : 0); if (!best || w < best.c) best = {c: w, m}; return; }
      for (let s = j && Q[j - 1] - Q[j] < 3 ? s0 : s0 + 1; s <= 6; s++) { const f = Q[j] - open[6 - s]; if (f >= 0 && f <= 17) go(j + 1, s, [...m, {s, f, p: Q[j]}], c + (busy.has(s) ? 4 : 0)); } };
    if (Q.length) go(0, 0, [], 0); return best ? new Map(best.m.map(x => [x.p, x])) : null; });
  todo.forEach(({i, h, g, q, late, loud}) => {
    const e = g[0], u = gUntag(e[5]), vel = v => Math.max(1, Math.min(127, v + loud)), at = x => [x[0] + late, Math.max(0.03, x[1] - late)];
    if (q == null) { g.forEach(x => out.push([...at(x), x[2], vel(x[3]), 0, x[5]])); last = null; return; }
    const end = Math.max(...g.map(x => x[0] + x[1])), t = e[0] + late; let art = u.art, w = null;
    if (/^(slide|hammer|pull)$/.test(art)) {   // the second note of two: on the string of the first, up is hammered, down is pulled
      const s = last && last.e[0] + last.e[1] > t - 0.06 ? gStrOf(last.e[5]) : 0, f = s ? q - gOpenAt(X, s) : -1, d = last ? q - last.q : 0;
      if (s && d && f >= 0 && f <= 17 && Math.abs(d) <= 12) { w = {s, f, p: q}; if (art !== 'slide' || f === 0 || last.f === 0) art = d > 0 ? 'hammer' : 'pull'; last.e[1] = Math.max(last.e[1], t + X.ms(30) - last.e[0]); } else { art = 'open'; if (last) last.e[1] = Math.max(0.03, Math.min(last.e[1], t - last.e[0] - 0.005)); } }
    w = w || h.one && seat[i] && seat[i].get(q) || gPlace(q, X.plan[i].pos, open, last ? gStrOf(last.e[5]) : gStrOf(e[5]), X.deep); if (!w) return;
    const n = [t, Math.max(0.03, end - t), q, vel(Math.round(g.reduce((a, x) => a + x[3], 0) / g.length)), 0, gTag(GTR_ARTS.indexOf(art), w.s, u.dir, 0)]; out.push(n); last = {e: n, q, f: w.f};
  });
  gOneNote([{upper: out}], X.ms(30)); out.sort((a, b) => a[0] - b[0]);
  const rings = new Map(); out.forEach(e => { const q = rings.get(e[2]); if (q && e[0] - q[0] > 0.03 && q[0] + q[1] > e[0]) q[1] = e[0] - q[0] - 0.005; rings.set(e[2], e); }); return out;   // (the same note on two strings: the first one stops, or its end would cut the second)
}
/* the second guitar with a part of its own. It is a guitar like the first (the same styles, meters, Push, endings), set up to leave the first one its room: it plays where the first hand is not, stays on the chord
   while the riff walks away from it, and adds no fills and no techniques of its own: one player at a time does that. A chord with its own rhythm brings only the first guitar along */
// two guitars that pick: the low notes belong to the first. Where both would strike at the same moments all the time, the second keeps the first note of a chord and those on the beat, and lets them ring
// … and none of its notes lies a half tone, a major seventh or a minor ninth from one the first lets ring (the third of a minor chord beside a ninth)
function gClear(l, per) {   // (one that sounds well before the other comes is let go in time; else it is left out)
  const G = [].concat(...per.map(p => p.upper)).filter(e => gIsTag(e[5])), out = [];
  l.forEach(e => { const at = G.filter(x => /^(1|11|13)$/.test(Math.abs(x[2] - e[2])) && Math.min(x[0] + x[1], e[0] + e[1]) - Math.max(x[0], e[0]) > 0.1).map(x => x[0]); if (!at.length) return out.push(e); const d = Math.min(...at) - e[0]; if (d > 0.4) out.push([e[0], d, ...e.slice(2)]); }); return out;
}
function gRoom(l, per, slots, X, vary) {   // (vary: the second time round, for a part that came out as a copy of the first one)
  const first = [].concat(...per.map(p => p.upper)), twin = e => first.some(x => x[2] === e[2] && Math.abs(x[0] - e[0]) < 0.06), on = first.map(e => e[0]), near = t => on.some(x => Math.abs(x - t) < 0.06), push = +X.R.push || 0, out = []; let t0 = 0;
  slots.forEach((s, i) => {
    const a = t0 - (i ? push : 0) - 0.06, z = t0 + s.beats, end = i + 1 < slots.length ? z - push : z, m = l.filter(e => e[0] >= a && e[0] < end - 0.06).sort((p, q) => p[0] - q[0]); t0 = z; if (!m.length) return;
    const low = m[0][2], up = m.filter(e => e[2] !== low || m.every(x => x[2] === low)), dense = up.filter(e => near(e[0])).length > up.length * 0.6, swung = e => { const x = e[0] / X.mt.beat; return Math.abs(x - Math.round(x)) < 0.07; }, keep = (dense ? up.filter((e, k) => !k || swung(e)) : up).map(e => e.slice());
    if (vary) keep.forEach((e, k) => {   // the nearest other string of the chord
      if (!twin(e)) return; const at = first.filter(x => Math.abs(x[0] - e[0]) < 0.06).map(x => x[2]), was = k ? keep[k - 1][2] : -1, was2 = k > 1 ? keep[k - 2][2] : -1, u = gUntag(e[5]), far = x => Math.abs(x[2] - e[2]) + (x[2] === was2 ? 6 : 0);
      const q = up.filter(x => !at.includes(x[2]) && x[2] !== was && gUntag(x[5]).art === u.art && (X.st.rub || gClear([[e[0], Math.max(e[1], 1.5), x[2]]], per).length)).sort((p, q) => far(p) - far(q))[0]; if (q) { e[2] = q[2]; e[5] = q[5]; } });
    keep.forEach((e, k) => { const n = keep.slice(k + 1).find(x => gStrOf(x[5]) === gStrOf(e[5])); const d = (n ? n[0] : end) - e[0] - 0.005; e[1] = gUntag(e[5]).art === 'open' ? n ? d : Math.max(e[1], d) : n ? Math.min(e[1], d) : e[1]; }); out.push(...keep);
  });
  return !vary && out.filter(twin).length > out.length / 2 ? gRoom(l, per, slots, X, true) : out;   // sharing notes is what two guitars do; playing the same part is not
}
function gSecond(per, slots, voicings, R, bpm, vel, X) {
  const P = X.P, part = gHarmPart(P), mine = part === 'own' ? P.riff2 : null, id = mine ? GUITAR_STYLE[mine.from] ? mine.from : 'rock8' : part.startsWith('s:') ? part.slice(2) : 'arena', like = mine && id === P.style, st = GUITAR_STYLE[id], heavy = X.st.fam === 'rock' || X.st.fam === 'metal', seed = gSeed2(P) * 7 + 3, own = !!mine || part.startsWith('s:');   // like: a riff of your own that began as the first guitar's is played in the same place
  const base = X.plan.reduce((a, x) => a + x.notes[0].p - X.open[0], 0) / Math.max(1, X.plan.length), shape = own ? 'auto' : part === 'long' && heavy ? 'power' : 'full', heavyOwn = own && /[CcMm]/.test(JSON.stringify(st.m)) && (st.fam === 'rock' || st.fam === 'metal');   // (chugs belong on the low strings, wherever the first hand is)
  // where it plays: a line or a heavy riff in its own place (a riff twice is double tracking). Else beside the first guitar: in the middle of the neck in shapes of its own (gPlan, near), power chords an octave above the riff,
  // and in the open position below a first guitar that has no low notes (triads on the high strings, a line). base: how far its lowest notes lie above the open low string
  const pos = like ? P.pos : own && (st.lead || heavyOwn) ? 'auto' : base >= 14 ? 'low' : (own ? !st.pick && st.shape : shape) === 'power' ? 'high' : 'mid', sl = slots.map(s => s.rh ? Object.assign({}, s, {rh: null}) : s);
  const g = {on: true, style: id, shape: like ? P.shape : shape, pos, seed, amt: P.amt, fill: 'off', tech: 'off', move: id === 'tremline' ? P.move : 'off', mute: P.mute, pick: P.pick, ped: like ? P.ped : 'auto', sub: 'auto', ...(like ? {seed: P.seed} : null), ...(mine ? {src: 'riff', riff: mine} : null), strum: P.strum, accent: P.accent, gate: own ? P.gate : 0.95};
  const R2 = Object.assign({}, R, {guitar: g, _gtr: Object.assign({}, R._gtr, {lowPow: own && R._gtr && R._gtr.lowPow}), _gtr2: null, _riff: null, _ends: null, _home: !mine && !!(st.pick && X.st.pick), _inner: !like && own && !!st.pick && /ó/i.test(Object.values(st.m).join()), _near: pos === 'mid' ? X.plan.map(x => x.notes.map(n => n.p)) : null, _keepBass: false, bass: 'with', bassGen: null}), play = () => { const l = rhythmEvents(sl, voicings, R2, bpm, vel, seed).filter(e => gIsTag(e[5])); if (!X.st.pick || mine) return l; const q = st.pick ? gRoom(l, per, slots, X) : l; return X.st.rub ? q : gClear(q, per); };
  if (part !== 'pick' && !X.gend) return play();
  const Y = guitarSetup(sl, voicings, R2, bpm, vel || 100), l = part === 'pick' ? (q => X.st.pick && !X.st.rub ? gClear(q, per) : q)(gPicked(sl, Y, R)) : play(); if (!Y.gend) return l;
  let t = 0; const push = +R.push > 0 && sl.some((s, i) => { const a = t; t += s.beats; return i > 0 && Math.abs(a - Y.gend.from) < 1e-6; }) ? +R.push : 0, from = Y.gend.from - push - 0.05, S = gEndStrokes(per, from);   // a Riff ending: struck as chords, as long as the first guitar's
  return l.filter(e => e[0] < from).map(e => e[0] + e[1] > from + 0.04 ? [e[0], Math.max(0.03, from + 0.04 - e[0]), ...e.slice(2)] : e).concat(play().filter(e => e[0] >= from).map(e => { const h = S.filter(h => h.t <= e[0] + 0.13).pop(); return h && e[0] + e[1] > h.z ? [e[0], Math.max(0.03, h.z - e[0]), ...e.slice(2)] : e; }));
}
/* a chord picked string by string in 8ths, the notes left ringing. b: its lowest string, 1 to 4: the higher ones from below; a new chord always begins with its lowest, and so does each group of an odd meter */
const GUITAR_PICKED = {8: ['b1232123', 'b2132312', 'b1323132', 'b3212321'], 6: ['b12321', 'b13231', 'b23212']};
function gPicked(slots, X, R) {
  const {mt, rnd, P} = X, st = _RE.groupStarts(X.meter), L = Math.round(mt.bar * 2), l = GUITAR_PICKED[L === 6 || L === 12 ? 6 : 8], v = Math.floor(rnd(0, 1) * l.length) % l.length, push = R._straight ? 0 : +R.push || 0, sw = mt.beat === 1 ? (R.swing || 0) / 6 : 0, human = R.human || 0, out = []; let t0 = 0;
  slots.forEach((sl, i) => {
    const ns = X.plan[i].notes, hi = ns.slice(1).slice(-4), end = t0 + sl.beats - (i + 1 < slots.length ? push : 0);
    for (let k = 0; k * 0.5 < sl.beats - 1e-6; k++) {
      const g = t0 + k * 0.5, b = Math.floor(g / mt.bar + 1e-6), at = g - b * mt.bar, j = Math.round((at - (mt.odd ? Math.max(...st.filter(s => s <= at + 1e-6)) : 0)) * 2), p = l[P.amt >= 0.4 && b % 4 === 3 ? (v + 1) % l.length : v], c = k ? p[j % p.length] : 'b', q = c === 'b' || !hi.length ? ns[0] : hi[(c - 1) % hi.length];
      const n = Math.round(g * 24), off = Math.abs(g - Math.floor(g + 1e-6) - 0.5) < 1e-4, t = Math.max(0, g - (k || !i ? 0 : push) + (off ? sw : 0) + (rnd(n, 11) * 2 - 1) * human * 0.03); if (t >= end - 0.06) continue;
      out.push([t, end - t, q.p, Math.max(1, Math.min(127, Math.round(X.vel - 8 + (c === 'b' ? 8 : off ? -4 : 0) + (rnd(n, 40) * 2 - 1) * human * 14))), 0, gTag(0, q.s, 0, 0)]);
    }
    t0 += sl.beats;
  });
  out.sort((a, b) => a[0] - b[0]); gOneNote([{upper: out}], 0); return out;
}
function gRiffData(per, to) {
  const of = new Map(); per.forEach(q => q.upper.forEach(e => { const h = e[6]; if (!h) return; e.length = 6; if (!of.has(h)) of.set(h, []); of.get(h).push(e); }));
  per.forEach(q => (q.riff || []).forEach(h => { const l = of.get(h); if (!l) return; l.sort((a, b) => a[0] - b[0]);   // (a stroke that Push or the next chord took away is not in the list)
    const art = e => gUntag(e[5]).art, j = l.find(e => /slide|hammer|pull/.test(art(e))), own = l.filter(e => e !== j), a = own.length ? own : l;
    const x = {t: h.t, d: Math.max(...l.map(e => e[0] + e[1])) - l[0][0], p: Math.min(...a.map(e => e[2])), n: new Set(a.map(e => e[2])).size, slot: h.slot, v: Math.max(...l.map(e => e[3])), acc: h.acc, kind: j ? art(j) : /[TY]/.test(h.c) ? 'trem' : art(l[0])}; if (j) x.to = j[2]; x.c = h.c; x.base = j && (h.link || art(j) !== 'hammer') ? j[2] : h.root != null ? h.root : x.p; x.step = h.m; if (h.ped) x.ped = true; to.push(x); }));
  to.sort((a, b) => a.t - b.t);
}

/* ---- guitar plugins: which key plays which articulation ([any stroke, down, up]), where the notes may be, how loud an open note is */
const GTR_ODIN = {oct: 12, lo: 36, hi: 100, open: [40, 126], mute: 'vel', mvel: {pm: 30, pmc: 20, dead: 8}, str: [108, 107, 106, 105, 104, 103, 102, 101], lead: 4, gap: 16, len: 12,
  keys: {open: [24, 25, 26], pm: [27, 28, 29], pmc: [30, 31, 32], dead: [33, 34, 35], trem: [20], hammer: [13], pull: [14], slide: [18], pinch: [23]}};
const GTR_PLUGS = [
  {id: 'general', name: 'General (any guitar sound)', oct: 0, lo: 0, hi: 127, open: [1, 127], mute: 'short', mvel: null, str: null, lead: 0, gap: 0, len: 0, keys: null},
  Object.assign({id: 'odin3', name: 'Odin III'}, GTR_ODIN, {keys: Object.assign({}, GTR_ODIN.keys, {pm: [12, 12, 15]}), free: 'slide', pow: {keys: [8], arts: ['open']}}),   // (its key over soft notes is not measured yet: muted chords stay string by string)
  Object.assign({id: 'odinari', name: 'Odin x Ari'}, GTR_ODIN, {free: 'pinch', again: true, pow: {keys: [15, 16, 17], arts: ['open', 'pm', 'pmc']}}, {keys: Object.assign({}, GTR_ODIN.keys, {tremm: [12]})})];   // a soft note under the key is a muted power chord
const GTR_STR = [['auto', 'Automatic'], ['chords', 'Every note'], ['single', 'Single notes'], ['off', 'Off']], GTR_POW = [['auto', 'Automatic'], ['key', "The plugin's own power chord"], ['strings', 'Every string']];
// what the song stores ({plug, tuning, str, pow, maps: {id: {oct}}}) → a complete profile
function gPlug(o) {
  o = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; const base = GTR_PLUGS.find(x => x.id === o.plug) || GTR_PLUGS[0], fix = o.maps && typeof o.maps === 'object' && o.maps[base.id], deep = GTR_DEEP(o.tuning).length > 0,   // (measured: set to 7 or 8 strings, a plugin puts every note without a string key high up on its lowest string. So there each note gets its key)
    str = !base.str ? 'off' : deep ? 'chords' : GTR_STR.some(x => x[0] === o.str) ? o.str : 'auto';
  return Object.assign({}, base, {pow: base.pow && o.pow !== 'strings' ? base.pow : null, powMode: GTR_POW.some(x => x[0] === o.pow) ? o.pow : 'auto'}, {tuning: GTR_TUNINGS.some(x => x[0] === o.tuning) ? o.tuning : 'std', use: str === 'auto' ? 'chords' : str, auto: str === 'auto', gap: str === 'chords' || str === 'auto' ? base.gap : 0, deep: deep && !!base.str, lowPow: deep && (o.lowPow === 'on' || o.lowPow !== 'off' && GTR_DROP.includes(o.tuning)), free: deep && base.free === 'slide' ? null : base.free, oct: base.keys && fix && [-12, 0, 12].includes(fix.oct) ? fix.oct : base.oct});
}
const GTR_STROKE = ['open', 'pm', 'pmc', 'dead'], GTR_SHORT = {pm: 85, pmc: 60, dead: 35}, GTR_SOFT = {pm: 0.78, pmc: 0.66, dead: 0.5};
const gFold = (p, lo, hi) => { while (p < lo) p += 12; while (p > hi) p -= 12; return p; };
/* the plugin's own power chord (opt-in): the strings of one stroke that make a root, its fifth and perhaps the octave become the root alone, marked cp 3; the plugin's key adds the fifth.
   One stroke: chord notes of the same kind close together (win beats: the slowest strum, 80 ms a string, at any tempo), each on a string of its own, across the strings in one direction. Every other chord stays string by string */
const gIsPow = l => { const p = l.slice().sort((a, b) => a - b); return p.length > 1 && p.length < 4 && p[1] - p[0] === 7 && (p.length < 3 || p[2] - p[0] === 12); };
function gPowKey(list, arts, win) {
  const l = list.slice().sort((a, b) => a[0] - b[0]), of = new Map(); let g = null;
  l.forEach(e => { if (!gIsTag(e[5]) || e[4] === 1) return; const u = gUntag(e[5]); if (!u.cp || e[5] & GTR_PLAIN || !arts.includes(u.art)) { g = null; return; }
    const k = g ? g.s.length : 0;   // (a stroke crosses the strings one way: a string back the other way begins the next one)
    if (!g || e[0] - g.at > win || g.art !== u.art || g.dir !== u.dir || g.s.includes(u.str) || k > 1 && (u.str - g.s[k - 1]) * (g.s[k - 1] - g.s[k - 2]) < 0) g = {art: u.art, dir: u.dir, s: [], l: []};
    g.at = e[0]; g.s.push(u.str); g.l.push(e); of.set(e, g); });
  const out = [].concat(...l.map(e => { const q = of.get(e); if (!q || !gIsPow(q.l.map(x => x[2]))) return [e]; if (e !== q.l[0]) return [];
    const r = q.l.reduce((a, b) => b[2] < a[2] ? b : a), u = gUntag(r[5]), n = r.slice(); n[0] = e[0]; n[1] = Math.max(0.03, r[0] + r[1] - e[0]); n[3] = Math.max(...q.l.map(x => x[3])); n[5] = gTag(GTR_ARTS.indexOf(u.art), u.str, u.dir, 3); return [n]; })).map(e => e.slice());
  // the root now begins where the stroke does: what still sounds on its string, or on its pitch, ends before it (a note-off that comes after the next note-on would choke the chord)
  const last = {}; out.forEach(n => { const s = gIsTag(n[5]) ? gStrOf(n[5]) : 0, ids = ['p' + n[2]].concat(s ? 's' + s : []);
    if (s && gUntag(n[5]).cp === 3) ids.forEach(k => { const q = last[k]; if (q && q[0] < n[0] && q[0] + q[1] > n[0] - 0.005) q[1] = Math.max(0.03, n[0] - q[0] - 0.005); });
    ids.forEach(k => { last[k] = n; }); });
  return out;
}
/* The events of one destination → what the instrument gets. A key goes down a few ms before its note, so nothing depends on the order of notes that start together:
   one articulation key at a time, held as long as its notes; a short string key before each placed note. Without a plugin and without tags: the list itself. */
function gRender(list, plug, bpm, end) {   // end: where the loop or the clip ends (beats), if it is known
  const keyed = !!plug.keys; if (!keyed && !list.some(e => e[5] >= 4096)) return list;
  const ms = x => x * (bpm || 120) / 60000, lead = ms(plug.lead), L = GTR_OPEN(plug.tuning)[0], notes = [], keys = [];
  // The stroke keys: Down stays held through a run of downstrokes, over muted notes the Down mute key, a strummed upstroke gets Up. A line without a direction gets no key: the plugin alternates by itself.
  // Mutes are soft notes either way (that is how its own riffs are written)
  const quiet = plug.mute === 'vel'; if (plug.pow) list = gPowKey(list, plug.pow.arts, Math.max(0.12, ms(90)));
  /* measured with both Odins on 8 strings: two or three notes struck together sound on the strings of the chord when each has its string key and comes 12 ms after the one before; without keys they went high up on the 8th string.
     (Four notes and more in no time for that: one stroke, as it is) */
  if (plug.deep) { const l = list.map(e => e.slice()).sort((a, b) => a[0] - b[0]), g = []; list = l;
    l.forEach(e => { const u = gIsTag(e[5]) && gUntag(e[5]), q = g[g.length - 1]; if (!u || u.cp !== 2) return; if (q && e[0] - q.t < ms(10) && !q.s.includes(u.str) && q.k === u.art) { q.t = e[0]; q.s.push(u.str); q.l.push(e); } else g.push({t: e[0], k: u.art, s: [u.str], l: [e]}); });
    g.forEach(({l}) => { if (l.length < 2 || l.length > 3 || Math.min(...l.map(e => e[1])) < (l.length - 1) * ms(12) * 2.5) return;
      const at = Math.max(l[0][0], lead);   // (at the start of a clip the first waits for its key, and the others with it)
      l.forEach((e, k) => { const to = at + k * ms(12); if (to > e[0]) { e[1] -= to - e[0]; e[0] = to; } e.str = true; }); }); }
  list.slice().sort((a, b) => a[0] - b[0]).forEach(e => {
    const n = e.slice(); notes.push(n);
    const vel = () => { n[3] = Math.max(plug.open[0], Math.min(plug.open[1], n[3])); };
    if (!gIsTag(e[5])) { if (keyed) { n[2] = gFold(e[2] + plug.oct, Math.max(plug.lo, L + plug.oct), plug.hi); vel(); if (plug.pow) keys.push({n, k: null, s: null}); } return; }   // (a bass or melody note on this track: the power chord key is let go before it, or it would get a fifth too)
    const {art, str, dir, cp} = gUntag(e[5]), K = plug.keys && plug.keys[art], isMute = GTR_SOFT[art] != null, W = cp === 3 && plug.pow && plug.pow.keys, k = W ? W[dir] != null ? W[dir] : W[0] : !K ? null : quiet && GTR_STROKE.includes(art) ? (dir === 1 ? K[1] : dir === 2 && cp && !isMute ? K[2] : null) : K[dir] != null ? K[dir] : K[0];
    n[2] = gFold(e[2] + plug.oct, plug.lo, plug.hi);
    if (keyed && n[0] < lead) { n[1] = Math.max(0.03, n[1] - (lead - n[0])); n[0] = lead; }
    // measured in both Odins: under its mute key a soft note is muted twice (7 dB too quiet, a closed or dead one 10 to 18), so there the note is played at full strength; without a key, and under the power chord key, softness is what mutes it
    if (isMute && quiet) n[3] = k != null && !W ? Math.max(90, Math.min(112, Math.round(100 + (n[3] - 100) / 2))) : plug.mvel[art] + Math.max(-2, Math.min(2, Math.round((n[3] - 100) / 12)));
    else { if (isMute && k == null) { n[1] = Math.min(n[1], ms(GTR_SHORT[art])); n[3] = Math.max(1, Math.round(n[3] * GTR_SOFT[art])); } vel(); }
    if (keyed) keys.push({n, art, str, k: k != null ? k : !quiet && plug.keys.open ? plug.keys.open[dir] != null ? plug.keys.open[dir] : plug.keys.open[0] : null, s: plug.str && str && ((cp === 0 || cp === 3) && plug.use !== 'off' || cp === 1 && plug.use === 'chords' || e.str) ? plug.str[str - 1] : null});
  });
  if (!keyed) return notes;
  const out = [], pressed = {}, hold = Math.max(lead * 0.5, 0.0045), PW = plug.pow ? plug.pow.keys : []; let cur = null, str = null, lastS = -1e9, bare = -1e9, freeAt = -1e9; keys.sort((a, b) => a.n[0] - b.n[0]);
  // measured: with a string key a pinch in Odin x Ari and the end of a slide in Odin III are about 10 dB too quiet; there the plugin picks the string itself (both notes of a slide)
  keys.forEach((q, i) => { if (!plug.free || q.art !== plug.free) return; q.s = null; if (q.art === 'slide') for (let j = i - 1; j >= 0 && (q.n[0] - keys[j].n[0] < ms(80) || keys[j].str !== q.str || keys[j].n[0] + keys[j].n[1] > q.n[0]); j--) if (keys[j].str === q.str) { if (keys[j].art === 'open' && keys[j].n[2] !== q.n[2]) keys[j].s = null; break; } });   // (only the note it slides from: 70 ms before it at most)
  const shut = to => { if (cur) { cur.e[1] = Math.max(0.005, Math.min(cur.end, to) - cur.e[0]); cur = null; } };
  keys.forEach(({n, k, s, art}) => {
    const late = to => { const d = to - n[0]; if (d > 1e-9) { n[0] += d; n[1] = Math.max(0.03, n[1] - d); } };
    if (k != null) {
      if (n[0] - lead < bare + hold && !(cur && cur.e[2] === k)) late(bare + hold + lead);   // … and the next key waits until a note without one has begun
      const again = plug.again && cur && cur.e[2] === k && /^trem/.test(art) && cur.p === n[2] && cur.at < n[0] - 1e-6;   // the same note again under a tremolo key: Odin x Ari stays silent unless the key is pressed again
      if (cur && cur.e[2] === k && !again && n[0] - lead <= cur.end + 0.5 + 1e-9) {   // still held over a short gap
        late(cur.e[0] + lead); cur.end = Math.max(cur.end, n[0] + n[1]); cur.at = Math.max(cur.at, n[0]); cur.p = n[2]; }
      else {
        // two notes that want different keys at the same moment (a riff and a picked line on one track): the second waits until the first has begun under its own key
        // (hold: that key stays down a moment after its note began; max.js ends every note 0.003 beat early)
        if (cur && n[0] - lead < cur.at + hold + 1e-4) late(cur.at + hold + 1e-4 + lead);
        if (pressed[k] != null && n[0] - lead < pressed[k] + 0.031) late(pressed[k] + 0.031 + lead);   // max.js makes every note at least 0.03 beat long: the same key is not pressed again inside that
        const t = n[0] - lead; if (cur) shut(Math.max(t - 0.005, cur.at + hold)); cur = {e: [t, 0, k, 1, n[4] || 0, 8192], end: n[0] + n[1], at: n[0], p: n[2]}; out.push(cur.e); pressed[k] = t;
      }
    }
    else {   // a note without a key: the last one is let go first (the power chord key 13 ms earlier still: the clock's steps wobble, and a chug under it would get a fifth)
      if (cur) freeAt = Math.max(cur.at + hold + ms(1), cur.e[0] + 0.031, PW.includes(cur.e[2]) ? cur.at + 0.031 : -1e9);   // (max.js: no note is shorter than 0.03 beat; it may also move a key up to its note, and under the power chord key this note would get a fifth)
      if (n[0] < freeAt) late(freeAt);
      if (cur) shut(Math.max(n[0] - lead - (PW.includes(cur.e[2]) && n[0] - cur.at > ms(100) ? ms(13) : 0), cur.at + hold)); bare = Math.max(bare, n[0]);
    }
    // a string key is held while the line stays on that string, and let go before the next string or a note without one
    const t = n[0] - lead, free = to => { if (str) { str.e[1] = Math.max(ms(plug.len), Math.min(str.end, to) - str.e[0]); str = null; } };
    if (str && str.e[2] === s && t <= str.end + 0.5) str.end = Math.max(str.end, n[0] + n[1]);
    else { free(t - ms(1)); if (s != null && t - lastS > ms(plug.gap || GTR_ODIN.gap) * 0.7 - 1e-9) { str = {e: [t, 0, s, 1, n[4] || 0, 8193], end: n[0] + n[1]}; out.push(str.e); lastS = t; } }
  });
  // a key is up 20 ms before the loop comes round: pressed again before it was let go (the clock's steps are a few ms early or late) it would be lost. Under a lost power chord key the chords are single notes, under a lost mute key the mutes are loud open notes
  shut(cur && end > 0 ? Math.max(end - ms(20), cur.at + hold) : 1e9); if (str) str.e[1] = Math.max(ms(plug.len), str.end - str.e[0]);
  const rank = e => e[5] === 8192 ? 0 : e[5] === 8193 ? 1 : 2;
  return out.concat(notes).sort((a, b) => a[0] - b[0] || rank(a) - rank(b));
}
/* ---- bass plugins: a sound that wants its bass written its own way. The first one is every other sound, a synth too: the notes as they are.
   EZbass (measured in Live, 1.3.4): it sounds an octave below the note it gets, plays 33 to 76, and takes 21 to 32 for its keys (a low E pressed "ghost note");
   notes that overlap become a hammer-on, on one pitch the second dies early. gap: ms between the end of a note and the next.
   keys: a ghost and a dead note are notes with a key: down lead ms before the note, held hold ms into it (8 at least), up clear ms before the next note, which it would change too.
   Where there is no time for that, or above the written note top (not measured), the short soft note goes out as it is. With its key a ghost is short by itself but strikes as hard as any: vel, louder than the soft note.
   Slap and pop share a key: it pops from about velocity 117 (measured; the manual says 120), so a slap stays at 110 or less. A pop is always that loud: in a soft song (the note under 90) the octave is slapped instead, or it would jump out. The lowest string does not pop.
   Between two notes that both have the slap key no clearing is needed (measured: the key held = the key for each), so fast slapped 16ths all keep theirs; the first note of all gets its key at the same moment (measured: works). A bass without slap plays an ordinary note */
const BASS_PLUGS = [{id: 'any', name: 'Any bass sound', oct: 0}, {id: 'ezbass', name: 'EZbass', oct: 12, lo: 33, hi: 76, gap: 5, keys: {[BASS_GHOST]: 16, [BASS_DEAD]: 15, [BASS_SLAP]: 23, [BASS_POP]: 23, [BASS_HARM]: 22}, vel: {[BASS_HARM]: v => v, [BASS_GHOST]: v => Math.min(110, v * 1.6), [BASS_DEAD]: v => Math.min(110, v * 1.2), [BASS_SLAP]: v => Math.min(110, v), [BASS_POP]: v => v >= 90 ? Math.max(121, v) : Math.min(110, v)}, lead: 4, hold: 20, clear: 55, top: 71,
  // two notes tied by a technique (the mark is on the second): the first rings on into it for lap ms, the key goes down lead ms before it and up hold ms into it. fall: the key that lets a ringing note slide off, this many ms before its end
  ties: {[BASS_SLIDE]: {key: 30, lap: 130, lead: 50, hold: 140}, [BASS_HAM]: {key: 32, lap: 40, lead: 30, hold: 20}, [BASS_PULL]: {key: 32, lap: 40, lead: 30, hold: 20}}, fall: {key: 29, ms: 350}}].concat(
  /* SubMission Audio's basses share one engine (truBass) and one key list. Measured in Live, clean presets: they sound an octave below the note they get and play 24 to 79, also below their lowest string.
     A key counts if it is down when the note starts (4 ms before is enough, 2 ms late or let go before is not); it lasts one note unless the owner made it stay (Latch), so the first plain note after a technique presses 0, the ordinary stroke.
     Two notes that overlap on one pitch: the second dies. OmniBass has no palm mute (plain). Key 8, the harmonics, sounds 2 or 3 half tones beside the written note: not used, those notes are plain.
     slide: the key lies across the start of the second note, both on one string (strings: open note, key) and above its open note: without that a slide down to another string is silent. fall: a soft low note slid to and cut off */
  [['djinn2', 'DjinnBass 2', {[BASS_MUTE]: 17}], ['nocturnal', 'NocturnalBass', {[BASS_MUTE]: 17}], ['omni', 'OmniBass', {}]]
    .map(([id, name, keys]) => ({id, name, tru: true, oct: 12, up: 12, lo: 24, hi: 79, gap: 5, lead: 4, hold: 20, keys: Object.assign({[BASS_GHOST]: 3, [BASS_DEAD]: 3, [BASS_SLAP]: 4, [BASS_POP]: 6, [BASS_HAM]: 9, [BASS_PULL]: 9}, keys), slide: 11,
      strings: [[55, 123], [50, 124], [45, 125], [40, 126], [35, 127]], tail: {ms: 220, down: 7, vel: 40}})));
// (as: 'written' = that bass gets its notes where they are, for an owner who hears them an octave too high)
const bPlug = o => { const x = BASS_PLUGS.find(x => x.id === (o && typeof o === 'object' ? o.plug : null)) || BASS_PLUGS[0]; return x.tru && o.as === 'written' ? Object.assign({}, x, {up: 0}) : x; };
const bNote = (p, plug) => plug.oct ? gFold(p + (plug.tru ? plug.up : plug.oct), plug.lo, plug.hi) : p;
// truBass's keys for a list that is in place and without overlaps: one technique key down at a time, and a string key beside it for the notes of a slide. A note that slides off gets its tail here, put into the list
function bTruKeys(out, plug, ms, end) {
  const g = [], keys = [], put = (at, to, key, n) => keys.push([at, Math.max(3 * ms, to - at), key, 1, n[4] || 0, 8192]); let last = null;
  out.slice().forEach(n => { const w = g[g.length - 1]; if (w && n[0] - w[0][0] < 0.04) w.push(n); else g.push([n]); });
  for (let i = g.length - 1; i >= 0; i--) { const n = g[i][0], T = plug.tail, low = Math.max(plug.lo, n[2] - T.down); if (n[5] !== BASS_FALL || g[i].length > 1 || n[1] < (T.ms + 80) * ms || n[2] - low < 3) continue;
    const at = n[0] + n[1] - T.ms * ms, t = [at, T.ms * ms, low, Math.min(n[3], T.vel), n[4], BASS_SLIDE]; n[1] = at - plug.gap * ms - n[0]; out.push(t); g.splice(i + 1, 0, [t]); }
  // the second note is played from the first: close together, another pitch, an octave at most
  const near = (was, n) => !!was && was.length === 1 && n.length === 1 && n[0][2] !== was[0][2] && Math.abs(n[0][2] - was[0][2]) <= 12 && n[0][0] - was[0][0] - was[0][1] < 0.1;
  const slid = i => i > 0 && !!g[i] && g[i][0][5] === BASS_SLIDE && near(g[i - 1], g[i]) && g[i][0][0] - g[i - 1][0][0] > 60 * ms && g[i][0][1] > 40 * ms;
  const str = []; for (let i = 1; i < g.length; i++) if (slid(i)) { let z = i; while (slid(z + 1)) z++; const l = g.slice(i - 1, z + 1), low = Math.min(...l.map(x => x[0][2])), key = (plug.strings.find(x => x[0] < low) || plug.strings[plug.strings.length - 1])[1]; for (let k = i - 1; k <= z; k++) str[k] = key; i = z; }
  g.forEach((l, i) => { const n = l[0], was = g[i - 1], nx = g[i + 1], stop = (nx ? nx[0][0] : end > 0 ? end : 1e9) - (plug.lead + 5) * ms, at = Math.max(0, n[0] - plug.lead * ms), to = Math.min(n[0] + plug.hold * ms, Math.max(stop, n[0] + ms));
    const own = plug.keys[n[5]], key = own == null || (n[5] === BASS_HAM || n[5] === BASS_PULL) && !near(was, l) ? 0 : own;
    if (str[i]) put(at, to, str[i], n);
    if (slid(i)) { put(Math.max(was[0][0] + 30 * ms, n[0] - 120 * ms), to, plug.slide, n); last = plug.slide; }
    else if (key || last !== 0) { put(at, to, key, n); last = key; }
    // a rest of a beat or more after a technique: the ordinary stroke comes back in it, so a stop there leaves nothing behind
    const quiet = Math.max(...l.map(x => x[0] + x[1])); if (last && (nx ? nx[0][0] : end > 0 ? end : quiet) - quiet >= 1) { put(quiet + 10 * ms, quiet + 22 * ms, 0, n); last = 0; } });
  return keys;
}
// the bass of one destination of its own → what that plugin gets (end: where the loop or the clip ends, in beats). Without a plugin: the list itself
function bRender(list, plug, bpm, end) {
  if (!plug.oct) return list;
  const gap = plug.gap * (bpm || 120) / 60000, out = []; let g = null, before = null, first = null;
  const shut = to => { if (before) before.l.forEach(n => { if (n[0] + n[1] > to - gap) n[1] = Math.max(0.01, to - gap - n[0]); }); };
  list.map(e => { const n = e.slice(); n[2] = bNote(n[2], plug); return n; }).sort((a, b) => a[0] - b[0]).forEach(n => {
    if (g && n[0] - g.t < 0.04) { if (!g.l.some(x => x[2] === n[2])) { g.l.push(n); out.push(n); } return; }   // notes struck together stay together, one of each pitch
    before = g; g = {t: n[0], l: [n]}; first = first || g; shut(n[0]); out.push(n);
  });
  if (g && end > 0) { before = g; shut(end + first.t); }   // the loop comes round
  if (plug.tru) { const keys = bTruKeys(out, plug, (bpm || 120) / 60000, end); return out.concat(keys).sort((a, b) => a[0] - b[0] || a[3] - b[3]); }
  const ms = (bpm || 120) / 60000, keys = [], put = (at, to, key, n) => keys.push([at, to - at, key, 1, n[4] || 0, 8192]);
  out.forEach((n, k) => { const y = plug.ties && plug.ties[n[5]], was = out[k - 1];
    if (y && was && n[1] > (y.hold + 20) * ms && n[0] - was[0] > (y.lead + 15) * ms && Math.abs(n[2] - was[2]) <= 12 && n[2] !== was[2] && n[0] - was[0] - was[1] < 0.1) { was[1] = n[0] - was[0] + y.lap * ms; put(n[0] - y.lead * ms, n[0] + y.hold * ms, y.key, n); }
    if (n[5] === BASS_FALL && plug.fall && n[1] > 250 * ms) { const at = n[0] + Math.max(100 * ms, n[1] - plug.fall.ms * ms); put(at, at + plug.hold * ms, plug.fall.key, n); } });
  out.forEach((n, k) => { const key = plug.keys && plug.keys[n[5]], harm = n[5] === BASS_HARM, p = harm ? n[2] - 12 : n[2]; if (key == null || p > plug.top || harm && p < plug.lo) return; const lead = Math.min(plug.lead * ms, n[0]);   // (the harmonic key sounds an octave up by itself: the note goes an octave down, but only together with its key)
    const nx = out.slice(k + 1).find(x => x[0] - n[0] >= 0.04), same = nx && key === plug.keys[BASS_SLAP] && plug.keys[nx[5]] === key && nx[2] <= plug.top, to = Math.min(n[0] + plug.hold * ms, (nx ? nx[0] : end > 0 ? end : 1e9) - (same ? plug.lead + 10 : plug.clear) * ms); if (to - n[0] < 8 * ms - 1e-9) return;
    n[3] = Math.round(plug.vel[n[5]](n[3])); n[2] = p; keys.push([n[0] - lead, to - n[0] + lead, key, 1, n[4] || 0, 8192]); });
  return keys.length ? out.concat(keys).sort((a, b) => a[0] - b[0] || a[3] - b[3]) : out;
}
/* ---- a kick guide: what a metal drummer's feet do under this riff, and a plain snare. riff: the guitar's strokes (gRiffData), from bar line 0.
   o.kick: absent every stroke, 'acc' only the big ones · o.sn: absent from the style (a breakdown in half time), 'back', 'half', 'off'. → [start, 'k' | 's', velocity] */
function kickGuide(riff, meter, total, bpm, o, style) {
  const mt = rMeterOf(meter), bar = mt.bar, sec = b => b * 60 / (bpm || 120), n = Math.round(bar / mt.beat), acc = o.kick === 'acc', way = ['back', 'half', 'off'].includes(o.sn) ? o.sn : /^break/.test(style) ? 'half' : 'back', k = [], s = [];
  const on = way === 'off' ? [] : mt.odd && way === 'back' && mt.beat === 1 ? mt.groups.reduce((a, g) => { const m = g / 2; for (let x = 1; x < m; x += 2) a.l.push(a.t + (m === 3 ? 2 : x)); a.t += m; return a; }, {t: 0, l: []}).l : mt.odd ? [bar - mt.groups[mt.groups.length - 1] * 0.5] :   // (5/4 and 7/4: group by group, like short bars of 2, 3 and 4. 7/8: where the last group begins)
     (n === 4 ? way === 'half' ? [2] : [1, 3] : [Math.max(1, n - 1)]).map(x => x * mt.beat);
  if (riff.length) for (let b = 0; b * bar < total - 1e-6; b++) on.forEach(x => { if (b * bar + x < total - 0.05) s.push([b * bar + x, 's', 118]); });
  const hit = (t, v) => { if (t >= -1e-6 && t < total - 0.02) k.push([Math.max(0, t), 'k', v]); }, onBar = t => Math.abs(t / bar - Math.round(t / bar)) * bar < 0.06;
  riff.forEach(h => { if (/[XH]/.test(h.c)) return;   // scratches and top strings are not for the feet
    if (h.kind === 'trem') { for (let j = 0; j * 0.5 < h.d - 0.2; j++) if (!acc || !j) hit(h.t + j * 0.5, j ? 100 : 116); return; }   // under a tremolo: steady 8ths
    const big = h.acc || onBar(h.t); if (!acc || big || h.kind === 'open' && h.d >= 0.45) hit(h.t, big ? 120 : 104); });
  k.sort((a, b) => a[0] - b[0]); const l = []; k.forEach(e => { const p = l[l.length - 1]; if (p && sec(e[0] - p[0]) < 0.055) { p[2] = Math.max(p[2], e[2]); return; } l.push(e); });   // (faster than two feet go)
  // where the snare falls the kick rests, unless it is in the middle of a run of 16ths
  const run = (j, d) => l[j + d] && Math.abs(l[j + d][0] - l[j][0]) < 0.3;
  return l.filter((e, j) => run(j, -1) && run(j, 1) || !s.some(q => Math.abs(q[0] - e[0]) < 0.05)).concat(s).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
}
/* ---- drums: a groove for the whole kit. A style is a list of loops for 4/4, one string a voice, 16 steps a bar (12 where trip); other meters come from its family (drumOther).
   X accent · x normal · o soft · g ghost · r two 32nds · t three in an 8th (from this step) · 1 a hit and 2 a ghost note that come in with Busy · . nothing
   Voices: k kick, s snare, r side stick, c clap, T the time (hi-hat, ride … by Energy), o open hat, p foot hat, m shaker, w cowbell, v claves, q conga, u low conga, 3 2 1 toms high to low, x crash, a China, h closed hat, d ride, b ride bell */
const DRUM_VOICES = [['k', 'Kick', 36], ['s', 'Snare', 38], ['r', 'Side stick', 37], ['c', 'Clap', 39], ['h', 'Closed hi-hat', 42], ['o', 'Open hi-hat', 46], ['p', 'Foot hi-hat', 44], ['d', 'Ride', 51], ['b', 'Ride bell', 53], ['x', 'Crash', 49], ['a', 'China', 52], ['3', 'High tom', 48], ['2', 'Mid tom', 45], ['1', 'Low tom', 41], ['m', 'Shaker', 70], ['w', 'Cowbell', 56], ['v', 'Claves', 75], ['q', 'Conga', 63], ['u', 'Low conga', 64]];
/* ready-made drum maps: only what differs from General MIDI, -1 = not in the kit. EZdrummer 3, Core kit: from the drum maps of midiremap.com (EZdrummer 3) and of the older kits, which agree. Its 52 is the edge of the ride, not a China; 39 and 70 are snares, 56 chokes a crash */
const DRUM_MAPS = [['gm', 'General MIDI', {}], ['ezd3', 'EZdrummer 3 · Core kit', {c: 1, m: 2, a: -1, 2: 47, 1: 43, w: -1, v: -1, q: -1, u: -1}]];
const drumMap = id => { const m = DRUM_MAPS.find(x => x[0] === id) || DRUM_MAPS[0]; return Object.fromEntries(DRUM_VOICES.map(([v, , n]) => [v, v in m[2] ? m[2][v] : n])); };
// fam: how it goes in other meters, and its fills · full with one letter: the voice instead · top: what keeps the time when light, normal and full · light: what a light part plays instead · full: what a full part adds · hum: how loose the player is
const DRUM_STYLES = [
  {id: 'pop', name: 'Pop', grp: 'Rock & pop', fam: 'rock', top: 'hhd', m: [{k: 'X.....x.X.1.....', s: '....X.......X..2', T: 'x.o.x.o.x.o.x.o.'}, {k: 'X..x....X.x...1.', s: '....X..2....X...', T: 'x.o.x.o.x.o.x.o.'}]},
  {id: 'rock', name: 'Rock', grp: 'Rock & pop', fam: 'rock', top: 'hhd', m: [{k: 'X.......X.x...1.', s: '....X.......X...', T: 'X.x.X.x.X.x.X.x.'}, {k: 'X.....x...x...1.X.x...x...x.....', s: '....X.......X.......X..2....X...', T: 'X.x.X.x.X.x.X.x.X.x.X.x.X.x.X.x.'}]},
  {id: 'ballad', name: 'Ballad', grp: 'Rock & pop', fam: 'rock', top: 'hhd', light: {s: 'r'}, m: [{k: 'X.......x..1....', s: '....X.......X...', T: 'x.o.x.o.x.o.x.o.'}, {k: 'X......1x.......X......xx.....1.', s: '....X.......X.......X.......X..2', T: 'x.o.x.o.x.o.x.o.x.o.x.o.x.o.x.o.'}]},
  {id: 'half', name: 'Half time', grp: 'Rock & pop', fam: 'half', top: 'hdd', m: [{k: 'X.....x...x...1.', s: '........X.....2.', T: 'X.x.X.x.X.x.X.x.'}, {k: 'X..x......x..1..X.x.......x...1.', s: '........X...............X..2....', T: 'X.x.X.x.X.x.X.x.X.x.X.x.X.x.X.x.'}]},
  {id: 'indie', name: 'Indie dance', grp: 'Rock & pop', fam: 'four', bk: 's', top: 'hhh', m: [{k: 'X...X...X...X...', s: '....X..2....X...', T: 'x.o.x.o.x.o.x.o.', o: '..x...x...x...x.'}, {k: 'X..1X...X..1X...', s: '....X.......X..2', T: 'x.xxx.xxx.xxx.xx'}]},
  {id: 'punk', name: 'Punk', grp: 'Rock & pop', fam: 'fast', top: 'hhd', m: [{k: 'X...x...X...x..1', s: '..X...X...X...X.', T: 'X.x.X.x.X.x.X.x.'}, {k: 'X.....x.X.x...1.', s: '....X.......X...', T: 'X.x.X.x.X.x.X.x.'}]},
  {id: 'disco', name: 'Disco', grp: 'Rock & pop', fam: 'four', bk: 's', top: 'hhh', full: {c: '....x.......x...'}, m: [{k: 'X...X...X...X...', s: '....X.......X..2', T: 'x.oxx.oxx.oxx.ox', o: '..x...x...x...x.'}, {k: 'X...X...X...X.1.', s: '....X..2....X...', T: 'xoxoxoxoxoxoxoxo'}]},
  {id: 'metal', name: 'Metal', grp: 'Metal', fam: 'metal', gtr: true, top: 'hdb', m: [{k: 'X.xx..xxX.xx..1x', s: '....X.......X...', T: 'X.x.X.x.X.x.X.x.'}, {k: 'X.x.x.x.X.x.x.x.X.x.x.x.X.xxxxxx', s: '....X.......X.......X.......X...', T: 'X...X...X...X...X...X...X...X...'}]},
  {id: 'thrash', name: 'Thrash', grp: 'Metal', fam: 'fast', gtr: true, top: 'hdd', m: [{k: 'X...x...X...x..1', s: '..X...X...X...X.', T: 'X.x.X.x.X.x.X.x.'}, {k: 'X.x...x.X.x...x.', s: '....X.......X...', T: 'X.x.X.x.X.x.X.x.'}]},
  {id: 'blast', name: 'Blast beat', grp: 'Metal', fam: 'blast', top: 'hdd', m: [{k: 'X.x.X.x.X.x.X.x.', s: '.x.x.x.x.x.x.x.x', T: 'X.x.X.x.X.x.X.x.'}, {k: 'xxxxxxxxxxxxxxxx', s: 'X...X...X...X...', T: 'X...X...X...X...'}]},
  {id: 'breakdown', name: 'Breakdown', grp: 'Metal', fam: 'half', gtr: true, top: 'haa', m: [{k: 'X..x..x...x..x..', s: '........X.......', T: 'X...X...X...X...'}, {k: 'X.xx....X..x..x.X.xx......x.xx1.', s: '........X...............X.......', T: 'X...X...X...X...X...X...X...X...'}]},
  {id: 'guide', name: 'Kick guide', grp: 'Metal', fam: 'metal', gtr: true, top: 'hhh', guide: true, m: [{k: 'X...x...X...x...', s: '....X.......X...'}]},
  {id: 'funk', name: 'Funk', grp: 'Funk, soul & jazz', fam: 'rock', top: 'hhh', hum: 0.45, m: [{k: 'X.x.......x..x1.', s: '....X..2.2..X..2', T: 'xoxoxoxoxoxoxoxo'}, {k: 'X..x...1..x..x..X.x....1..x.1...', s: '....X..2.2..X..2....X..2.2.2X...', T: 'x.xox.xox.xox.xox.xox.xox.xox...', o: '..............................x.'}]},
  {id: 'soul', name: 'Soul', grp: 'Funk, soul & jazz', fam: 'rock', top: 'hhd', hum: 0.45, m: [{k: 'X.x.....X.x...1.', s: 'x...X...x...X...', T: 'x.o.x.o.x.o.x.o.', m: '..x...x...x...x.'}, {k: 'X.....x...x..1..', s: '....X..2....X.2.', T: 'x.o.x.o.x.o.x.o.'}]},
  {id: 'neosoul', name: 'Neo-soul', grp: 'Funk, soul & jazz', fam: 'half', top: 'hhd', hum: 0.6, light: {s: 'r'}, m: [{k: 'X..x...1..x.....', s: '....X..2.2..X...', T: 'x.o.x.oox.o.x.o.'}, {k: 'X......x..x..1..X..x......x....1', s: '....X..2....X..2....X....2..X...', T: 'x.o.x.o.x.oox.o.x.o.x.o.x.o.xoo.'}]},
  {id: 'shuffle', name: 'Shuffle', grp: 'Funk, soul & jazz', fam: 'swing', trip: true, top: 'hhd', hum: 0.45, m: [{k: 'X....1X....x', s: '...X.2...X.2', T: 'X.oX.oX.oX.o'}, {k: 'X..x.1X..x..', s: '2.2X.22.2X.2', T: 'X.oX.oX.oX.o'}]},
  {id: 'slowblues', name: 'Slow blues', grp: 'Funk, soul & jazz', fam: 'swing', trip: true, top: 'hdd', hum: 0.45, light: {s: 'r'}, m: [{k: 'X....xX.1...', s: '...X....2X..', T: 'xooxooxooxoo'}, {k: 'X.....X....x', s: '...X.2...X..', T: 'xooxooxooxoo'}]},
  {id: 'swing', name: 'Jazz swing', grp: 'Funk, soul & jazz', fam: 'jazz', trip: true, top: 'hdd', hum: 0.6, soft: true, m: [{k: 'g..g..g..g.1', s: '.....2..2...', T: 'x..x.xx..x.x', p: '...x.....x..'}, {k: 'g..g.1g..g..', s: '..2.....2..2', T: 'x..x.xx..x.x', p: '...x.....x..'}]},
  {id: 'country', name: 'Country two-step', grp: 'Country & folk', fam: 'rock', top: 'hhd', light: {s: 'r'}, hum: 0.45, m: [{k: 'X.......X.....1.', s: '....X.......X...', T: 'x.o.x.o.x.o.x.o.'}, {k: 'X......1X.......', s: '....X.......X.2.', T: 'x.oox.oox.oox.oo'}]},
  {id: 'train', name: 'Train beat', grp: 'Country & folk', fam: 'train', top: 'pph', hum: 0.45, m: [{k: 'X...x...X...x...', s: 'ggXgggXgggXgggXg', T: '....x.......x...'}, {k: 'X...x...X...x.1.', s: 'gggxXgggggxgXggx', T: '....x.......x...'}]},
  {id: 'folk', name: 'Folk stomp', grp: 'Country & folk', fam: 'rock', bk: 'c', top: 'mmh', hum: 0.5, m: [{k: 'X.......X.......', c: '....X.......X...', T: 'x.o.x.o.x.o.x.o.'}, {k: 'X.....1.X...1...', c: '....X.......X...', T: 'xoxoxoxoxoxoxoxo'}]},
  {id: 'salsa', name: 'Salsa', grp: 'Latin & reggae', fam: 'latin', top: 'mww', hum: 0.4, light: {k: ''}, m: [{k: '......x.......x.......x.......x.', v: 'X.....X.....X.......X...X.......', T: 'X...x.x.X...x.x.X...x.x.X...x.x.', q: '....x.....xx....', u: '............1.1.'}, {k: '......x.......x.......x.......x.', v: '....X...X.......X.....X.....X...', T: 'X...x.x.X...x.x.X...x.x.X...x.x.', q: '....x.....xx....', u: '1.............1.'}]},
  {id: 'bossa', name: 'Bossa nova', grp: 'Latin & reggae', fam: 'latin', bk: 'r', top: 'hhd', hum: 0.45, soft: true, m: [{k: 'x.....o.x.....o.', r: 'x.....x.....x.......x.....x.....', T: 'x.o.x.o.x.o.x.o.', p: '....o.......o...'}, {k: 'x.....o.x.....o.', r: 'x.....x.....x.....x.....x..1....', T: 'x.o.x.o.x.o.x.o.', p: '....o.......o...'}]},
  {id: 'reggaeton', name: 'Reggaeton', grp: 'Latin & reggae', fam: 'dembow', top: 'hhh', hum: 0.1, full: {c: '......x.......x.'}, m: [{k: 'X...X...X...X...', s: '...x..x....x..x.', T: 'x.o.x.o.x.o.x.o.'}, {k: 'X...X...X...X.1.', s: '...x..x....x..xr', T: 'xoxoxoxoxoxoxoxo'}]},
  {id: 'reggae', name: 'Reggae one drop', grp: 'Latin & reggae', fam: 'half', bk: 'r', top: 'hhh', hum: 0.45, full: {r: 's'}, m: [{k: '........X.......', r: '........X...2...', T: 'x.x.X.x.x.x.X.x.'}, {k: '........X.......', r: '...2....X.......', T: 'x.xoX.xox.xoX.xo', o: '..............1.'}]},
  {id: 'house', name: 'House', grp: 'Electronic', fam: 'four', bk: 'c', top: 'mhh', hum: 0.1, light: {c: 'r', o: ''}, full: {m: 'xoxoxoxoxoxoxoxo'}, m: [{k: 'X...X...X...X...', c: '....X.......X...', o: '..X...X...X...X.', T: '...o...o...o...o'}, {k: 'X...X...X...X..1', c: '....X.......X...', o: '..X...X...X...X.', T: 'x..xx..xx..xx..x', r: '..........1..1..'}]},
  {id: 'techno', name: 'Techno', grp: 'Electronic', fam: 'four', bk: 'c', top: 'hhh', hum: 0.05, light: {c: '', o: ''}, full: {d: '..x...x...x...x.'}, m: [{k: 'X...X...X...X...', c: '....x.......x...', o: '..X...X...X...X.', T: 'xoxoxoxoxoxoxoxo'}, {k: 'X...X...X...X...', o: '..X...X...X...X.', T: 'o..oo..oo..oo..o', r: '...x..1....x.1..', c: '............x...'}]},
  {id: 'trance', name: 'Trance', grp: 'Electronic', fam: 'four', bk: 'c', top: 'hhh', hum: 0.05, light: {c: '', o: ''}, full: {d: 'x...x...x...x...'}, m: [{k: 'X...X...X...X...', c: '....X.......X...', o: '..X...X...X...X.', T: 'xoxoxoxoxoxoxoxo'}, {k: 'X...X...X...X...', c: '....X.......X..1', o: '..X...X...X...X.', T: 'o..oo..oo..oo..o', m: 'x.x.x.x.x.x.x.x.'}]},
  {id: 'garage2', name: 'UK garage', grp: 'Electronic', fam: 'half', bk: 'c', top: 'hhh', hum: 0.15, m: [{k: 'X.........x..1..', c: '....X.......X...', T: '..x..ox...x..ox.', r: '.......2.......2'}, {k: 'X......x..x.....X.........x..x1.', c: '....X.......X.......X.......X...', T: '..x.o.xo..x.o.x...x.o.xo..x.o.x.', o: '..............x...............x.', r: '...2...........2...2............'}]},
  {id: 'dnb', name: 'Drum & bass', grp: 'Electronic', fam: 'breaks', top: 'hhd', hum: 0.15, m: [{k: 'X.........x...1.', s: '....X..2.2..X..2', T: 'x.x.x.x.x.x.x.x.'}, {k: 'X.x.......x.....X.x.......x...1.', s: '....X..2.2..X......2X....2..X..2', T: 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.'}]},
  {id: 'boombap', name: 'Boom bap', grp: 'Hip-hop', fam: 'rock', top: 'hhh', hum: 0.35, m: [{k: 'X.x......1x.....', s: '....X.......X..2', T: 'x.o.x.o.x.o.x.o.'}, {k: 'X..x...x..x.....X.x....1..xx....', s: '....X.......X.......X.......X..2', T: 'x.o.x.o.x.o.x.o.x.o.x.o.x.oox.o.'}]},
  {id: 'trap', name: 'Trap', grp: 'Hip-hop', fam: 'half', bk: 'c', top: 'hhh', hum: 0.05, roll: true, light: {o: ''}, full: {s: '........X.......'}, m: [{k: 'X.....x...x..1..', c: '........X.......', T: 'x.x.x.x.x.x.x.rr'}, {k: 'X......x..1...x.X.x.......x..x..', c: '........X...............X.......', T: 'x.x.x.rrx.x.x.x.x.x.t.x.x.x.rrrr', o: '..............................1.'}]},
  {id: 'drill', name: 'Drill', grp: 'Hip-hop', fam: 'half', bk: 'c', top: 'hhh', hum: 0.05, roll: true, full: {s: '......................2.........'}, m: [{k: 'X.....x....x....X..x......x...1.', c: '........X.....................X.', s: '......................X.........', T: 'x..x..x.x..x..x.x..x..t.x..x..rr'}, {k: 'X..x......x.....X......x..x..1..', c: '........X...................X...', T: 'x..x..x...x..x..x..x..x.t.x..x..'}]},
  {id: 'lofi', name: 'Lo-fi', grp: 'Hip-hop', fam: 'rock', top: 'hhh', hum: 0.6, soft: true, light: {s: 'r'}, m: [{k: 'X......x..x.....', s: '....X.......X..2', T: 'x.o.x.o.x.o.x.o.'}, {k: 'X..x......x.1...', s: '....X....2..X...', T: 'x.o.x.oox.o.x.o.'}]},
  {id: 'ambient', name: 'Ambient pulse', grp: 'Electronic', fam: 'pulse', bk: 'r', top: 'mmd', hum: 0.4, soft: true, light: {k: ''}, m: [{k: 'x...............', r: '........o.......', T: 'o...o...o...o...'}, {k: 'x.........1.....x...............', r: '................o...........1...', T: 'o.g.o.g.o.g.o.g.o.g.o.g.o.g.o.g.'}]},
];
const DRUM_STYLE = Object.assign(Object.create(null), Object.fromEntries(DRUM_STYLES.map(x => [x.id, x])));
const DRUM_DEFAULTS = {style: 'auto', seed: 1, energy: 1, busy: 0.5, fill: 'end', kick: 'auto', crash: true};
const DRUM_FILL = [['off', 'None'], ['end', 'At the end'], ['4', 'Every 4 bars'], ['8', 'Every 8 bars']], DRUM_KICK = [['auto', 'Auto'], ['style', 'The groove'], ['bass', 'With the bass'], ['guitar', 'With the guitar']];
const drumGrid = (st, mt) => Math.round(mt.bar * (st.trip && mt.beat === 1 ? 3 : 4));   // steps a bar: 16ths, or 8th triplets for the swung styles (6/8 and 12/8 have their three anyway)
// the snare's places in a meter without a loop of its own, in beats: like the kick guide
function drumBack(mt, way) {
  if (mt.odd && mt.beat === 1) { const l = []; let t = 0; mt.groups.forEach(g => { const m = g / 2; if (way === 'half') l.push(t); else for (let x = 1; x < m; x += 2) l.push(t + (m === 3 ? 2 : x)); t += m; }); return way === 'half' ? l.slice(-1) : l; }
  if (mt.odd) return [mt.bar - mt.groups[mt.groups.length - 1] * 0.5];
  const n = Math.round(mt.bar / mt.beat); return (n === 4 ? way === 'half' ? [2] : [1, 3] : [Math.max(1, n - 1)]).map(x => x * mt.beat);
}
// a style's loop in 3/4, 6/8, 12/8 and the odd meters: made of what its family does
function drumOther(st, mt) {
  const N = drumGrid(st, mt), q = N / mt.bar, L = {}, put = (v, t, c) => { const i = Math.round(t * q); if (i >= 0 && i < N) { L[v] = L[v] || Array(N).fill('.'); L[v][i] = c; } }, f = st.fam, bk = st.bk || 's';
  const eighth = mt.beat !== 1, gs = []; { let t = 0; mt.groups.forEach(g => { gs.push(t); t += g * 0.5; }); } const at = eighth ? gs : Array.from({length: mt.bar}, (_, i) => i);   // the beats
  const every = (v, d, a, b) => { for (let t = 0, i = 0; t < mt.bar - 0.01; t += d, i++) put(v, t, at.some(x => Math.abs(x - t) < 0.01) ? a : b); }, back = drumBack(mt, f === 'half' || f === 'breaks' && !mt.odd && at.length < 4 ? 'half' : 'back'), last = at[at.length - 1];
  const snares = (c, l) => (l || back).forEach(t => put(bk, t, c)), kicks = () => { at.forEach((t, i) => { if (!back.some(b => Math.abs(b - t) < 0.01) && (mt.odd && !eighth ? gs.includes(t) : i % 2 === 0)) put('k', t, i ? 'x' : 'X'); }); put('k', mt.bar - 0.5, '1'); };
  if (st.guide) { kicks(); snares('X'); }
  else if (f === 'four') { at.forEach(t => put('k', t, 'X')); snares('X'); every('T', 0.25, 'x', 'o'); at.forEach(t => put('o', t + (eighth && !(mt.odd && mt.groups[at.indexOf(t)] === 2) ? 1 : 0.5), 'x')); }
  else if (f === 'blast') { every('k', 0.5, 'X', 'x'); for (let t = 0.25; t < mt.bar; t += 0.5) put('s', t, 'x'); every('T', 0.5, 'X', 'x'); }
  else if (f === 'fast') { every('T', 0.5, 'X', 'x'); if (eighth) { kicks(); snares('X'); } else for (let t = 0; t < mt.bar - 0.01; t++) { put('k', t, t ? 'x' : 'X'); put('s', t + 0.5, 'X'); } }
  else if (f === 'metal') { every('T', 0.5, 'X', 'x'); for (let t = 0; t < mt.bar - 0.01; t += 0.5) if (!back.some(b => Math.abs(b - t) < 0.01)) { put('k', t, t ? 'x' : 'X'); if (Math.round(t * 2) % 3 === 0) put('k', t + 0.25, '1'); } snares('X'); }
  else if (f === 'swing' || f === 'jazz') { const j = f === 'jazz', d = eighth ? 0.5 : 1 / 3;
    const all = !j && st.m[0].T[1] !== '.';   // every triplet (slow blues), or the first and the third (shuffle)
    if (eighth) { at.forEach((t, i) => { put('T', t, 'x'); if (!j || mt.odd || i % 2) put('T', t + 1 < mt.bar ? t + 1 : t + 0.5, 'o'); }); if (!j && (all || mt.odd)) every('T', 0.5, 'x', 'o'); } else at.forEach((t, i) => { put('T', t, 'x'); if (all) put('T', t + d, 'o'); if (!j || i % 2 || i === at.length - 1 && !(mt.bar % 2)) put('T', t + 2 * d, j ? 'x' : 'o'); });
    if (j) { put('k', 0, 'o'); back.forEach(t => put('p', t, 'x')); put('s', mt.bar - d, '2'); put('s', at[1] - d, '2'); } else { kicks(); snares('X'); put('s', mt.bar - d, '2'); } }
  else if (f === 'train') { every('s', 0.25, 'g', 'g'); if (eighth) snares('X'); else at.forEach(t => put('s', t + 0.5, 'X')); at.forEach(t => put('k', t, 'x')); back.forEach(t => put('T', t, 'x')); }
  else if (st.id === 'breakdown') { kicks(); snares('X'); at.forEach(t => put('T', t, 'X')); }   // (the China on the beats)
  else if (f === 'latin') { put('k', 0, 'x'); put('k', last + (eighth ? 1 : 0.5) < mt.bar ? last + (eighth ? 1 : 0.5) : last, 'x'); every('T', 0.5, 'x', 'o'); if (st.bk) { put('r', 0, 'x'); put('r', eighth ? Math.min(1, mt.bar - 0.5) : 1.5, 'x'); put('r', last + 0.5, 'x'); } else { put('v', 0, 'X'); put('v', eighth ? 1 : 1.5, 'X'); put('v', last, 'X'); at.slice(1).forEach(t => put('q', t + 0.5 < mt.bar ? t + 0.5 : t, 'x')); put('u', mt.bar - 0.25, '1'); } }
  else if (f === 'dembow') { at.forEach(t => put('k', t, 'X')); at.forEach((t, i) => put('s', t + (i % 2 ? 0.5 : 0.75), 'x')); every('T', 0.5, 'x', 'o'); }
  else if (f === 'pulse') { put('k', 0, 'x'); put(bk, last, 'o'); every('T', eighth ? 0.5 : 1, 'o', 'g'); }
  else { kicks(); snares('X'); every('T', 0.5, 'x', st.grp === 'Metal' ? 'x' : 'o'); if (st.roll) { put('T', mt.bar - 0.5, 'r'); put('T', mt.bar - 0.25, 'r'); } const b0 = back[0] - 0.25; if (b0 > 0.3) put(bk === 's' ? 's' : 'r', b0, '2'); }
  Object.keys(L).forEach(v => { L[v] = L[v].join(''); }); return L;
}
/* the loop a part plays, as it is seen and edited: {n: steps a bar, bars, trip, l: {voice: string of X x o g r t .}}. D: a section's drums, already resolved to a style */
function drumLoop(D, meter) {
  const mt = rMeterOf(meter), own = drumOwn(D, meter); if (own) return own;
  const st = DRUM_STYLE[D.style], r = hrand((D.seed * 7919 + 13) >>> 0); r(); r();
  const pick = r(), src = mt.bar === 4 && !mt.odd ? st.m[Math.min(st.m.length - 1, Math.floor(pick * st.m.length))] : drumOther(st, mt), n = drumGrid(st, mt), bars = Math.max(1, ...Object.values(src).map(s => Math.round(s.length / n))), len = n * bars, L = {};
  const wide = s => Array.from({length: len}, (_, i) => s[i % s.length]), top = st.top[D.energy];
  const add = (v, l) => { const o = L[v] = L[v] || Array(len).fill('.'); l.forEach((c, i) => { if (c !== '.' && (o[i] === '.' || c === 'X')) o[i] = c; }); };
  Object.keys(src).forEach(v => { const w = D.energy === 0 && st.light && v in st.light ? st.light[v] : D.energy === 2 && st.full && /^[a-z]$/.test(st.full[v] || '') ? st.full[v] : v === 'T' ? top : v; if (w) add(w, wide(src[v])); });
  if (D.energy === 2 && st.full && mt.bar === 4 && !mt.odd) Object.keys(st.full).forEach(v => { if (st.full[v].length > 1 && st.full[v].length <= len) add(v, wide(st.full[v])); });
  // Busy: the notes marked 1 and 2 come in one by one, evenly over the slider
  const opt = []; Object.keys(L).sort().forEach(v => L[v].forEach((c, i) => { if (c === '1' || c === '2') opt.push([v, i, r()]); })); opt.sort((a, b) => a[2] - b[2]).forEach(([v, i], j) => { L[v][i] = D.busy > (j + 0.5) / opt.length * 0.9 ? L[v][i] === '1' ? 'x' : 'g' : '.'; });
  if (D.busy < 0.2) Object.keys(L).forEach(v => { if (/[hdm]/.test(v) && v === top) L[v].forEach((c, i) => { if (/[rt]/.test(c)) L[v][i] = c === 'r' && i % 2 ? '.' : 'x'; }); });   // (no rolls in the simplest part)
  // an open hi-hat is the hi-hat: no closed or foot one with it
  if (L.o) L.o.forEach((c, i) => { if (c !== '.') ['h', 'p'].forEach(v => { if (L[v]) L[v][i] = '.'; }); });
  const l = {}; Object.keys(L).forEach(v => { const s = L[v].join(''); if (/[^.]/.test(s)) l[v] = s; }); return {n, bars, trip: !!st.trip && mt.beat === 1, l};
}
// a groove of your own (R.drums.own): only for the meter it was made in
function drumOwn(D, meter) {
  const o = D.own, mt = rMeterOf(meter); if (!o || typeof o !== 'object' || o.m !== meter || !o.l || typeof o.l !== 'object') return null;
  const n = Math.round(mt.bar * (o.trip === true ? 3 : 4)), bars = o.bars === 2 ? 2 : 1, l = {};
  DRUM_VOICES.forEach(([v]) => { const s = Object.prototype.hasOwnProperty.call(o.l, v) && o.l[v]; if (typeof s === 'string' && s.length === n * bars && /^[Xxogrt.]+$/.test(s)) l[v] = s; });   // (a lane clicked empty stays, to be filled again)
  return {n, bars, trip: o.trip === true && mt.beat === 1, l, own: true};
}
// what is stored → every field usable. ctx {guitar, bass, feel, piano, pattern}: what 'auto' listens to
function drumNorm(o, ctx) {
  o = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d), of = (l, x, d) => (l.some(y => y[0] === x) ? x : d), D = DRUM_DEFAULTS;
  const auto = !(o.style === 'off' || typeof o.style === 'string' && DRUM_STYLE[o.style]), style = auto ? drumFor(ctx || {}) : o.style, st = DRUM_STYLE[style] || {};
  return {style, auto, seed: Math.max(1, Math.floor(Math.abs(num(o.seed, 1))) % 1e9 || 1), energy: [0, 1, 2].includes(o.energy) ? o.energy : 1, busy: Math.max(0, Math.min(1, num(o.busy, D.busy))), human: Math.max(0, Math.min(1, num(o.human, st.hum == null ? 0.3 : st.hum))), fill: of(DRUM_FILL, o.fill, D.fill), kick: of(DRUM_KICK, o.kick, 'auto'), crash: o.crash !== false, own: o.own};
}
const DRUM_OF = {
  guitar: {rock8: 'rock', open8: 'rock', arena: 'rock', punk: 'punk', stabs: 'rock', verse: 'rock', chug8: 'metal', chug16: 'metal', gallop: 'metal', rgallop: 'metal', trip: 'metal', build: 'metal', trem: 'blast', tremline: 'blast', synco: 'metal', synco2: 'metal', break: 'breakdown', break2: 'breakdown', strum: 'folk', funk16: 'funk', skank: 'reggae', ballad: 'ballad', indie8: 'indie', indieoct: 'indie', popmute: 'pop', shuffle: 'shuffle', slowblues: 'slowblues', country: 'country', country6: 'country', four: 'swing', funkline: 'funk', soul: 'soul', soul3: 'soul', postrock: 'half', pickintro: 'ballad', pickdark: 'half', pickflow: 'ballad', pickfolk: 'folk', pickmute: 'pop', pickfifth: 'half'},
  bass: {sub808: 'trap', boombap: 'boombap', deephouse: 'house', techno: 'techno', trance: 'trance', dnb: 'dnb', garage2: 'garage2', octave: 'disco', walk: 'swing', tumbao: 'salsa', reggae: 'reggae', funk: 'funk'},
  piano: {ballad: 'ballad', gospel: 'soul', house: 'house', neosoul: 'neosoul', jazz: 'swing', lofi: 'lofi', montuno: 'salsa', cinema: 'half', boogie: 'shuffle', reggae: 'reggae', rock: 'rock', synth: 'indie', indie: 'ballad'},
  pattern: {house: 'house', offbeat: 'house', deepstab: 'house', technostab: 'techno', trancegate: 'trance', tranceoff: 'trance', garagestab: 'garage2', liquid: 'dnb', futurebass: 'half', trappad: 'trap', trapbell: 'trap', boombapchop: 'boombap', lofichop: 'lofi', reggae: 'reggae', bossa: 'bossa', funk: 'funk', charleston: 'swing', jazzwaltz: 'swing', shuffle: 'shuffle', halfshuf: 'shuffle', slowblues: 'slowblues', shuffle128: 'shuffle', bars: 'half', clave32: 'salsa', tresillo: 'reggaeton', jazzcomp: 'swing', gospel: 'soul', trip8: 'shuffle', gospeltrip: 'shuffle', backtrip: 'shuffle'},
  feel: {rock: 'rock', metal: 'metal', funk: 'funk', reggae: 'reggae', ballad: 'ballad', disco: 'disco', soul: 'soul', jazz: 'swing', latin: 'salsa', country: 'country'}};   // feel: the one chosen for the bass guitar player
function drumFor(c) { for (const k of ['guitar', 'bass', 'feel', 'piano', 'pattern']) { const m = DRUM_OF[k]; if (typeof c[k] === 'string' && Object.prototype.hasOwnProperty.call(m, c[k])) return m[c[k]]; } return 'pop'; }
// fills, for a piece of 4 or 8 sixteenths, 3 or 6 triplets, or 6 sixteenths (a beat of 6/8): the voices that hit together are written one after another in [ ]
const DRUM_FILLS = {
  kit: {4: ['s s 3 1', 's . 3 2', '3 3 2 1', 's s s [s1]'], 8: ['s . s s 3 3 2 1', 's s 3 3 2 2 1 1', 's . 3 . 2 2 1 1', 's s s s 3 2 1 1', '. s s . 3 . 1 1'], t3: ['s 3 1', 's s 2', '3 2 1'], t6: ['s s 3 3 2 1', 's . 3 2 . 1', 's s s 3 2 1'], 6: ['s . 3 . 2 1', 's s 3 3 2 1', 's s 3 2 1 1']},
  hard: {4: ['[sk] s 3 1', 's k k s', '3 3 1 1'], 8: ['s s 3 3 2 2 1 1', 's k k s k k s 1', '3 k k 2 k k 1 1', 's s s s 3 3 1 1'], t3: ['s 3 1'], t6: ['s k k 3 k k', 's s 3 3 1 1'], 6: ['s s 3 3 1 1', 's k k 3 k k']},
  club: {4: ['c . c c', '. c . c', 's s s s'], 8: ['c . . c . . c .', 's . s . s s s s', '. . c . c . c c'], t3: ['c c c'], t6: ['c . c c c c'], 6: ['c . c . c c', 's s s s s s']},
  hats: {4: ['[ch] h s s', 'c . s c'], 8: ['c . . s . . s s', 's . . s . s s s', 'c . h h s . s .'], t3: ['c s s'], t6: ['c . s . s s'], 6: ['c . . s . s', 'c . s . s s']},
  perc: {4: ['q q u u', 'q . q u'], 8: ['q . q q u . u u', 'q q . q q . u u', 's . s s . s u u'], t3: ['q q u'], t6: ['q . q q u u'], 6: ['q . q q u u', 'q q . q u u']},
  soft: {4: ['. . 3 1', '. 2 . 1'], 8: ['. . . . 3 . 2 1', '. . 3 . . 2 . 1'], t3: ['. 3 1', '. . 1'], t6: ['. . 3 . 2 1', 's . 3 . . 1'], 6: ['. . 3 . 2 1', '. . . 2 . 1']}};
const drumFillSet = st => (st.soft ? 'soft' : st.grp === 'Metal' ? 'hard' : st.id === 'trap' || st.id === 'drill' ? 'hats' : st.fam === 'latin' && !st.bk ? 'perc' : st.grp === 'Electronic' && st.id !== 'dnb' ? 'club' : 'kit');
/* the drum part. meter, total (beats), bpm · D: drumNorm() · c: {swing, riff (the guitar's strokes), guide (the kick guide's options), gstyle, bass: [[start, velocity]], first: it opens with the crash, last: the fill at the end is played, before: bars this section has played just before (its repeats in a song)}
   → [start, voice, velocity], in order */
function drumPart(meter, total, bpm, D, c) {
  const st = DRUM_STYLE[D.style]; if (!st || !(total > 0)) return []; c = c || {};
  if (st.guide && !drumOwn(D, meter)) return kickGuide(c.riff || [], meter, total, bpm, c.guide || {}, c.gstyle);
  const mt = rMeterOf(meter), bar = mt.bar, lp = drumLoop(D, meter), N = lp.n, step = bar / N, bars = Math.ceil(total / bar - 1e-6), out = [], vel = {X: 118, x: 98, o: 72, g: 38, r: 84, t: 84}, sec = b => b * 60 / (bpm || 120);
  const lift = (st.soft ? 0.8 : 1) * [0.86, 1, 1.06][D.energy], num = (k, s) => { const q = hrand((Math.imul((D.seed * 977 + 5) | 0, 0x9E3779B1) + k * 40503 + s * 7919) >>> 0); q(); q(); return q(); };
  const sw = lp.trip || mt.beat !== 1 ? 0 : Math.max(0, Math.min(1, +c.swing || 0)), when = t => { const f = t - Math.floor(t + 1e-9); return t + (sw ? Math.abs(f - 0.5) < 1e-4 ? sw / 6 : Math.abs(f - 0.25) < 1e-4 || Math.abs(f - 0.75) < 1e-4 ? sw / 12 : 0 : 0); };
  // where the fills are: [from, to] in steps of the whole part
  const g = mt.groups[mt.groups.length - 1], one = mt.beat === 1 ? N / bar : g * 2, long = mt.beat === 1 && bar >= 4 && D.busy >= 0.4 ? one * 2 : one, key = lp.trip ? 't' : '', fills = [];
  if (D.fill !== 'off') for (let b = 0; b < bars; b++) { const every = +D.fill || 0, end = b === bars - 1; if (!(end && (c.last !== false && bars > 1 || c.last === true) || every && (b + (+c.before || 0)) % every === every - 1)) continue; const to = Math.min((b + 1) * N, Math.round(total / step)), size = D.energy === 0 ? one : num(b, 3) < 0.35 ? one : long; if (to - size >= b * N) fills.push([to - size, to, b]); }
  const inFill = i => fills.some(f => i >= f[0] && i < f[1]), hit = (t, v, x) => { if (t < total - 0.02) out.push([Math.max(0, t), v, Math.max(1, Math.min(127, Math.round(x * lift)))]); };
  // the kick with the bass or the guitar: only where there is one to follow
  const riff = c.riff && c.riff.length, bass = c.bass && c.bass.length, way = lp.own && D.kick === 'auto' ? 'style' : D.kick === 'auto' ? st.gtr && riff ? 'guitar' : 'style' : D.kick === 'guitar' && !riff || D.kick === 'bass' && !bass ? 'style' : D.kick;
  for (let i = 0; i < bars * N; i++) { const t = i * step, j = i % (N * lp.bars); if (t >= total - 0.02) break;
    Object.keys(lp.l).forEach(v => { const ch = lp.l[v][j]; if (ch === '.' || v === 'k' && way !== 'style' || inFill(i) && v !== 'k' && !'mvwq'.includes(v)) return; if (inFill(i) && (v === 'q' || v === 'k' && (drumFillSet(st) === 'club' || (i % N) % (lp.trip ? 3 : 2)))) return;
      const at = when(t), w = vel[ch]; if (ch === 'r') { hit(at, v, w); hit(at + 0.125, v, w * 0.8); } else if (ch === 't') [0, 1, 2].forEach(z => hit(at + z / 6, v, w * (0.75 + z * 0.12))); else hit(at, v, w); }); }
  if (way !== 'style') { const sn = out.filter(e => 'sc'.includes(e[1]) && e[2] >= 70 * lift).map(e => e[0]), l = way === 'guitar' ? kickGuide(c.riff, meter, total, bpm, {kick: (c.guide || {}).kick, sn: 'off'}, c.gstyle).map(e => [e[0], e[2]]) : [];
    if (way === 'bass') { const seen = []; c.bass.slice().sort((a, b) => a[0] - b[0]).forEach(([t, v]) => { if (v < 50 || t < -1e-6 || t >= total - 0.02) return; const p = seen[seen.length - 1]; if (p && t - p[0] < 0.2) return; seen.push([t, Math.abs(t / bar - Math.round(t / bar)) * bar < 0.06 ? 118 : 100]); }); l.push(...seen); }
    l.forEach((e, j) => { const run = d => l[j + d] && Math.abs(l[j + d][0] - e[0]) < 0.3; if (run(-1) && run(1) && way === 'guitar' || !sn.some(t => Math.abs(t - e[0]) < 0.06)) hit(e[0], 'k', e[1]); }); }
  const set = DRUM_FILLS[drumFillSet(st)];
  fills.forEach(([a, z, b]) => { const n = z - a, l = set[key + n] || set[n]; if (!l) return; l[Math.floor(num(b, 4) * l.length)].split(' ').forEach((w, i) => { const x = 84 + 34 * (i + 1) / n; if (w !== '.') [...w.replace(/[[\]]/g, '')].forEach(v => { if (v !== 'k' || way === 'style') hit(when((a + i) * step), v, x * (st.soft ? 0.8 : 1)); }); }); });
  // the crash: at the start, and after every fill. The hand that plays it leaves the time for that moment
  const cr = []; if (D.crash && D.energy > 0 && !st.soft || D.crash && st.soft && D.energy === 2) { if (c.first !== false || +D.fill && (c.before == null ? bars : +c.before) % +D.fill === 0) cr.push(0); fills.forEach(f => { const t = f[1] * step; if (t < total - 0.05) cr.push(t); }); }
  let res = out.filter(e => !cr.some(t => Math.abs(t - e[0]) < 0.04 && 'hdbopa'.includes(e[1])));
  // in the metal grooves at full energy a fill inside the section lands on the China (a breakdown, which keeps time on it, on the crash)
  const china = st.grp === 'Metal' && st.id !== 'breakdown' && D.energy === 2 && !lp.own; cr.forEach(t => { res.push([t, china && t > 0 ? 'a' : 'x', Math.round(112 * Math.min(1, lift))]); if (!res.some(e => e[1] === 'k' && Math.abs(e[0] - t) < 0.04)) res.push([t, 'k', 112]); });
  // one voice hits once at a time, the louder one; then the player's hand: some notes softer, a few milliseconds early or late
  res.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : b[2] - a[2])); res = res.filter((e, i) => !(i && res[i - 1][1] === e[1] && e[0] - res[i - 1][0] < 0.02));
  if (D.human > 0) { const ms = (bpm || 120) / 60000; res.forEach((e, i) => { const k = Math.round(e[0] * 48) * 31 + e[1].charCodeAt(0); e[2] = Math.max(1, Math.min(127, Math.round(e[2] * (1 + (num(k, 7) - 0.5) * 0.3 * D.human)))); if (e[1] !== 'x' && e[0] > 0.01) e[0] = Math.min(total - 0.02, Math.max(0, e[0] + (num(k, 8) - 0.5) * 24 * D.human * ms)); }); res.sort((a, b) => a[0] - b[0]); }
  return res;
}
const GTR = {BASS: {PLUGS: BASS_PLUGS, plug: bPlug, note: bNote, render: bRender}, oneNote: list => { gOneNote([{upper: list}]); return list; }, TUNINGS: GTR_TUNINGS, PLUGS: GTR_PLUGS, STR: GTR_STR, POW: GTR_POW, isPow: gIsPow, OPEN: GTR_OPEN, DEEP: GTR_DEEP, sink: gSink, lowChord: gLowChord, lowFam: gLowFam, plug: gPlug, render: gRender, plan: gPlanOf, name: gName, fold: gFold, tag: gTag, untag: gUntag, isTag: gIsTag, isKey: gIsKey, ARTS: GTR_ARTS};

function rhythmEvents(slots, voicings, R, bpm, vel, seed) {
  const r = hrand((seed || 7) * 31 + 3);
  const per = []; let t = 0;
  const guitar = slots.length && guitarNorm(R.guitar) ? guitarSetup(slots, voicings, R, bpm, vel || 100) : null;
  const piano = !guitar && slots.length && pianoNorm(R.piano) ? pianoSetup(slots, voicings, R, bpm, vel || 100) : null;
  slots.forEach((sl, i) => {
    if (guitar) { const q = guitarSlot(i, sl, t, guitar, slots); if (R._keepBass && R.bass !== 'gen') q.bass = pianoBass(sl, voicings[i], t, R, bpm, vel || 100, r); per.push(q); }
    else if (piano) { const q = pianoSlot(i, sl, t, piano, slots); if ((R._keepBass || piano.P.lh === 'off') && R.bass !== 'gen') q.bass = pianoBass(sl, voicings[i], t, R, bpm, vel || 100, r); per.push(q); }
    else per.push(slotRhythm(sl, voicings[i], t, R, bpm, vel || 100, r));
    t += sl.beats;
  });
  // push: anticipate each chord change by R.push beats
  const push = R._straight ? 0 : +R.push || 0;   // (_straight: for the bass player, who listens on the straight grid)
  if (push > 0) {
    let start = 0;
    slots.forEach((sl, i) => {
      if (i > 0) {
        const ns = start - push;
        const f = start - Math.floor(start + 1e-9), sh = (R.swing || 0) > 0 && rMeterOf(R.meter).beat === 1 ? (Math.abs(f - 0.5) < 1e-4 ? R.swing / 6 : (Math.abs(f - 0.25) < 1e-4 || Math.abs(f - 0.75) < 1e-4) ? R.swing / 12 : 0) : 0;   // a change on a swung position is found where the swing put it
        per[i].hits = per[i].hits.map(h => (h < start + sh + 0.12 ? h - push : h)); per[i - 1].hits = per[i - 1].hits.filter(h => h < ns - 0.04);
        (per[i].riff || []).forEach(h => { if (h.t < start + sh + 0.12) h.t -= push; }); if (per[i - 1].riff) per[i - 1].riff = per[i - 1].riff.filter(h => h.t < ns - 0.04);
        for (const part of ['upper', 'bass']) {
          const lim = part === 'upper' && per[i].first != null ? Math.max(per[i].first, start + sh + 0.12) : start + sh + 0.12;   // a guitar chord strummed string by string goes as a whole
          per[i][part].forEach(e => { if (e[0] < lim) { e[0] -= push; e[1] += push; } });
          per[i - 1][part] = per[i - 1][part].filter(e => e[0] < ns - 0.04).map(e => (e[0] + e[1] > ns ? [e[0], Math.max(0.03, ns - e[0] - 0.01), e[2], e[3], ...e.slice(4)] : e));
        }
      }
      start += sl.beats;
    });
  }
  const out = [];
  if (piano && piano.st.tie) pianoTie(per, R.meter || '4/4', push, (+R.strum || 0) / 1000 * (bpm || 120) / 60 * 4);
  if (guitar && R._gtr2 && R._riff && guitar.P.harm && guitar.P.harm !== '1') R._gtr2.push(...(gHarmOwn(guitar.P.harm) ? gSecond(per, slots, voicings, R, bpm, vel, guitar) : gHarmony(per, slots, guitar)));
  if (guitar) gOneNote(per, guitar.ms(30));   // (30 ms at every tempo: 0.06 beat is half of that at 240 BPM)
  if (guitar && R._riff) gRiffData(per, R._riff);
  let ends = null; if (guitar && guitar.gend) { let t = 0; const from = guitar.gend.from, pulled = push > 0 && slots.some((s, i) => { const a = t; t += s.beats; return i > 0 && Math.abs(a - from) < 1e-6; }); ends = gEndStrokes(per, pulled ? from - push : from); if (R._ends) R._ends.push(...ends);
    out.push(...[].concat(...per.map(p => p.upper)), ...gEndBass([].concat(...per.map(p => p.bass)), ends)); }
  else per.forEach(p => out.push(...p.upper, ...p.bass));
  if (R.bass === 'gen') {
    const chordHits = [...new Set([].concat(...per.map(p => p.hits.map(t => +(Math.round(t * 24) / 24).toFixed(4)))))].sort((a, b) => a - b)   // humanize / strum jitter snaps back to the grid
      .filter((t, k, a) => k === 0 || t - a[k - 1] > 0.05);   // strums count once
    let bev = bassLineEvents(slots, voicings, Object.assign({}, R, {_chordHits: chordHits}, R.bassGen && R.bassGen.kind === 'player' ? {_heard: bassHears(slots, voicings, R, bpm, vel, seed), _bpm: bpm} : null), (vel || 100) + 4);
    if (push > 0) {   // anticipate the chord changes like the chords do
      let st = 0; const changes = []; slots.forEach((sl, i) => { if (i > 0) changes.push(st); st += sl.beats; });
      changes.forEach(c => {
        const ns = c - push;
        bev = bev.filter(e => !(e[0] >= ns - 1e-6 && e[0] < c - 1e-6));   // notes inside the pushed gap give way
        bev.forEach(e => { if (Math.abs(e[0] - c) < 0.12) { e[0] -= push; e[1] += push; } else if (e[0] < ns && e[0] + e[1] > ns) e[1] = Math.max(0.05, ns - e[0] - 0.01); });
      });
      // (a riff of your own: the first note of a slide, hammer-on or pull-off ends where its second begins, also when Push pulled both; and the second where a pulled note begins)
      bev.sort((a, b) => a[0] - b[0]).forEach((e, k) => { const w = bev[k - 1], tie = x => x[5] >= BASS_SLIDE && x[5] <= BASS_PULL; if (w && (tie(e) || tie(w)) && w[0] + w[1] > e[0] - 0.005) w[1] = Math.max(0.01, e[0] - w[0] - 0.005); });
    }
    if (ends) bev = gEndBass(bev, ends);
    out.push(...bev);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/* ---- lead guitar: a finished one-voice tune as a guitarist plays it. One hand position for each phrase, a string for every note, a few slides, hammer-ons and pull-offs,
   and gestures of the pitch wheel: a bend into a note that matters, vibrato on a note that is held.
   Everything follows from the notes themselves (rnd: from the place in the bar and the pitch), so the same phrase is always played the same way.
   o: {style, tech 'off' | 'some' | 'more', bpm, tuning, bar, phrase (bars), total, slotAt(t) → i, chord(i) and scale(i) → pitch classes, root(i)}
   → {line: for an output without a wheel (a bend is a short note from below, slid or hammered up), wline: for one with it (a bent note is written on the fret it starts from), wheel: [[beat, 0 … 16383]]} */
const LEAD_RANGE = 2, leadWheel = x => Math.max(0, Math.min(16383, Math.round(8192 + x / LEAD_RANGE * 8191)));   // half tones the wheel moves at its end: the usual setting, and that of both Odins
// the string of a bend is chosen for the note it reaches; the finger starts lower: where that leaves the hand's place, another string
function leadSeat(n, pos, by, open) {
  const P = pos == null ? 7 : pos, f0 = n.f - by; if (f0 >= P - 1 && f0 <= P + 4) return; let b = null;
  for (const s of [1, 2, 3, 4]) { const f = n.p - by - open[6 - s]; if (f < 4 || f > 19 || f < P - 1 || f > P + 4) continue; const c = Math.abs(f - P - 2) + (s === 4 ? 1.5 : s === 1 ? 0.5 : 0); if (!b || c < b.c) b = {s, f, c}; }
  if (b) { n.s = b.s; n.f = b.f + by; }
}
// the hand in a solo: it may move, but hardly in the middle of a run. The cheapest way through all notes over string and position (n.s, n.f, n.pos)
function leadHand(N, open, ms) {
  let row = null;
  N.forEach((n, i) => { const q = N[i - 1], gap = q ? n.t - q.t : 9, move = gap < ms(150) ? 2.2 : gap < ms(320) ? 1.1 : 0.3, now = [];
    for (let s = 1; s <= 6; s++) { const f = n.p - open[6 - s]; if (f < 0 || f > 21) continue;
      for (let pos = Math.max(1, f - 4); pos <= Math.min(18, Math.max(3, f + 1)); pos++) { const c = (f < pos || f > pos + 3 ? 0.8 : 0) + (s > 4 ? 1.5 * (s - 4) : 0) + Math.abs(pos - 10) * 0.03; let b = null;
        if (row) for (const y of row) { const d = Math.abs(y.pos - pos), k = y.sum + (d ? move * (0.6 + d * 0.4) : 0) + Math.abs(y.s - s) * (gap < ms(150) ? 0.6 : 0.35); if (!b || k < b.k) b = {k, y}; }
        now.push({s, f, pos, sum: c + (b ? b.k : 0), from: b && b.y}); } }
    if (!now.length) now.push({s: n.p < open[0] ? 6 : 1, f: Math.max(0, n.p - open[n.p < open[0] ? 0 : 5]), pos: 12, sum: row ? Math.min(...row.map(y => y.sum)) : 0, from: row && row.reduce((a, y) => y.sum < a.sum ? y : a)});
    row = now; });
  if (row) for (let i = N.length - 1, x = row.reduce((a, y) => y.sum < a.sum ? y : a); i >= 0; i--, x = x.from) { N[i].s = x.s; N[i].f = x.f; N[i].pos = x.pos; }
}
// (a sixth entry: the mark of a line of your own. Such a note gets that and nothing of the player's; what cannot be played becomes the nearest that can. A seventh: its number, for the page)
// (a note of the tune may carry a fifth entry: the note of another lead that it goes along with, from that lead's notes)
function leadPlay(tune, o) {
  const m12 = _RE.mod12, open = GTR_OPEN(o.tuning), ms = x => x * (o.bpm || 120) / 60000, off = o.tech === 'off' || !!o.plain, more = o.tech === 'more', slow = o.style === 'lg:ballad', solo = slow || !!o.solo, blues = o.style === 'lg:blues' || !!o.bends, span = o.bar * Math.max(1, o.phrase || 2);
  const N = tune.slice().sort((a, b) => a[0] - b[0]).map(e => ({t: e[0], d: e[1], p: e[2], v: e[3], with: e[4], own: e[5], id: e[6]})), tagOf = (art, s, cp) => gTag(GTR_ARTS.indexOf(art), s, 0, cp || 0);
  N.forEach((n, i) => { const x = N[i + 1]; if (x && n.t + n.d > x.t - ms(4)) n.d = Math.max(0.03, x.t - ms(4) - n.t); n.ph = Math.floor(n.t / span + 1e-6); n.bar = Math.floor(n.t / o.bar + 1e-6); });
  const rnd = (n, salt) => { let h = Math.imul(Math.round((n.t - n.bar * o.bar) * 48) + 1, 73856093) ^ Math.imul(n.p + 1, 19349663) ^ Math.imul(salt, 83492791); h = Math.imul(h ^ h >>> 15, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const phrases = []; N.forEach(n => { const l = phrases[phrases.length - 1]; if (l && l[0].ph === n.ph) l.push(n); else phrases.push([n]); });
  // the hand: frets pos to pos + 3, a fret of stretch on either side; the string is the cheapest way through the whole phrase
  let last = 7;
  if (solo) leadHand(N, open, ms); else phrases.forEach(l => {
    let best = null;
    for (let pos = 2; pos <= 14; pos++) {
      const cost = n => { const c = []; for (let s = 1; s <= 6; s++) { const f = n.p - open[6 - s]; if (f < 0 || f > 21) continue; const out = f < pos ? pos - f : f > pos + 3 ? f - pos - 3 : 0; c.push({s, f, c: (out > 1 ? out * 3 : out) + (s > 4 ? 2 : s === 1 ? 0.3 : 0)}); } return c; };
      let row = null; for (const n of l) { const c = cost(n); if (!c.length) { row = null; break; } row = c.map(x => { const b = row ? row.map(y => ({y, c: y.sum + Math.abs(y.s - x.s) * 0.35})).reduce((a, q) => q.c < a.c ? q : a) : null; return Object.assign(x, {sum: x.c + (b ? b.c : 0), from: b && b.y}); }); }
      if (!row) continue; const e = row.reduce((a, x) => x.sum < a.sum ? x : a), c = e.sum + Math.abs(pos - last) * 0.25 + Math.abs(pos - 7) * 0.08; if (!best || c < best.c) best = {c, e, pos};
    }
    if (!best) { l.forEach(n => { n.s = 1; n.f = Math.max(0, n.p - open[5]); }); return; }
    last = l.pos = best.pos; for (let i = l.length - 1, x = best.e; i >= 0; i--, x = x.from) { l[i].s = x.s; l[i].f = x.f; }
  });
  // tapping: a fast figure with wide steps stays on one string, picked once and then tapped, pulled off and hammered on
  for (let i = 0; i < N.length;) { let j = i; while (N[j + 1] && N[j + 1].t - N[j].t < 0.52 && !N[j].with === !N[j + 1].with) j++; const g = N.slice(i, j + 1); i = j + 1; if (!(g[0].with ? g.some(n => n.with.tap) : o.tap)) continue;
    const wide = k => [k - 2, k - 1, k].some(a => g[a] && g[a + 2] && Math.max(g[a].p, g[a + 1].p, g[a + 2].p) - Math.min(g[a].p, g[a + 1].p, g[a + 2].p) > 5 && [g[a], g[a + 1], g[a + 2]].every((n, x) => !x || n.t - g[a + x - 1].t < 0.36)); let a = 0, s0 = 0;
    while (a < g.length) { if (!wide(a)) { a++; continue; } let z = a, ss = [1, 2, 3, 4, 5, 6]; const goes = k => wide(k) || k > a && g[k].t - g[k - 1].t < 0.36 && g.slice(Math.max(a, k - 4), k).some(n => n.p === g[k].p); for (; z < g.length && goes(z) && g[z].d < 0.4; z++) { const l = ss.filter(s => { const f = g[z].p - open[6 - s]; return f >= 1 && f <= 21; }); if (!l.length) break; ss = l; } if (z - a < 3) { a = Math.max(z, a + 1); continue; }
      const s = ss.includes(s0) && g.slice(a, z).every(n => n.p - open[6 - s0] <= 19) ? s0 : ss.reduce((b, s) => { const c = q => Math.abs(g.slice(a, z).reduce((m, n) => Math.min(m, n.p), 999) - open[6 - q] - 9) + (q > 4 ? 6 : 0); return c(s) < c(b) ? s : b; }); s0 = s; const min = ms(o.plug === 'odin3' ? 100 : 58);
      for (let k = a; k < z; k++) { const n = g[k], q = g[k - 1]; n.tap = n.fast = true; n.s = s; n.f = n.p - open[6 - s]; n.pos = n.f; if (k > a && n.p !== q.p && (!n.own || n.own === 'h') && n.t - q.t >= min) { n.art = n.p > q.p ? 'hammer' : 'pull'; n.lap = o.plug === 'odin3' ? 8 : 30; } } a = z; } }
  // the country third: struck a half tone low and hammered on, once in a bar. Chosen before all else and from the note alone, so that a locked bar keeps it
  if (!off && o.twang) { const had = {}; N.forEach((n, i) => { const q = N[i - 1]; if (n.with || n.own || had[n.bar] || n.f < 1 || n.d < Math.max(0.4, ms((o.plug === 'odin3' ? 105 : 75) + 130)) || m12(n.p) !== o.third(o.slotAt(n.t + (o.push || 0))) || q && q.bar === n.bar && q.p === n.p - 1 || rnd(n, 10) > (more ? 0.95 : 0.8)) return; had[n.bar] = n.twang = true; }); }
  N.forEach(n => { if (n.own === 'g' && n.f >= 1 && n.d >= ms((o.plug === 'odin3' ? 105 : 75) + 60)) n.twang = true; });
  // double stops, from the note alone too: a second note of the chord below a held one (pair: every two strings that have both). Bends and joins keep away from them; not where another lead plays in harmony (duoTo)
  N.forEach(n => { const C = o.chord(o.slotAt(n.t + (o.push || 0))); if (n.with || n.twang || n.t > (o.duoTo == null ? 1e9 : o.duoTo) || (n.own ? n.own !== 'd' : off || !o.duo || n.d < 0.4 || n.d < ms(200) || !C.includes(m12(n.p)) || rnd(n, 9) >= (more ? 0.65 : 0.42))) return;
    for (const iv of o.duo || [9, 8, 5, 4, 3]) { const p = n.p - iv, l = []; if (!C.includes(m12(p))) continue; for (let s = 1; s <= 4; s++) { const z = s + (iv > 6 ? 2 : 1), f = n.p - open[6 - s], g = p - open[6 - z]; if (f >= 0 && g >= 0 && f <= 19 && g <= 19 && Math.abs(f - g) <= 3) l.push({s, f, p, z}); } if (l.length) { n.pair = l; return; } } });
  // bends, the best places of each phrase: into a note of the chord, or the key's root or fifth, from the note of the scale below it on the same string
  const peak = solo ? Math.max(0, ...N.filter(n => !n.with).map(n => n.p)) : 0;   // (a solo bends into its highest note, and otherwise in some phrases only)
  if (!off && (blues || solo)) phrases.forEach(l => {
    const c = l.map(n => { if (n.with || n.twang || n.pair || n.own) return null; const si = o.slotAt(n.t), pc = m12(n.p), K = o.scale(si), C = o.chord(si), root = o.root(si), i = N.indexOf(n), was = N[i - 1], by = [2, 1].find(k => K.includes(m12(pc - k)));
      if (!by || n.d < ms(solo ? 450 : 350) || n.s > 4 || n.f - by < 4 || !(C.includes(pc) || pc === root || pc === m12(root + 7)) || was && was.ph === n.ph && (was.p - n.p > 3 || n.p - was.p > 5)) return null;   // (nobody jumps down into a bend)
      return {n, i, by, w: Math.min(1.5, n.d / ms(1000)) + (C.includes(pc) ? 0.4 : 0) + (was && was.ph === n.ph && was.p <= n.p ? 0.4 : 0) + (by === 2 ? 0.3 : 0) - (n === l[l.length - 1] && !solo ? 0.35 : 0) + (solo && n.p === peak ? 3 : 0) + rnd(n, 1) * 0.6}; }).filter(Boolean).sort((a, b) => b.w - a.w), got = [];
    for (const x of c) { if (got.length >= (solo ? more ? 2 : x.n.p === peak || got.length || rnd(l[0], 2) < 0.6 ? 1 : 0 : more ? 3 : rnd(l[0], 2) < 0.35 ? 2 : 1)) break; if (got.some(y => Math.abs(y.i - x.i) < 2) || x.i && N[x.i - 1].bend) continue; got.push(x); x.n.bend = x.by; leadSeat(x.n, solo ? x.n.pos : l.pos, x.by, open); x.n.rise = slow ? 200 + rnd(x.n, 3) * 140 : 120 + rnd(x.n, 3) * 60; x.n.back = x.n.d > ms(x.n.rise + 500) + 1 && rnd(x.n, 4) < 0.25; }
  });
  N.forEach(n => { if (n.own !== 'b') return; const K = o.scale(o.slotAt(n.t)), by = [2, 1].find(k => K.includes(m12(n.p - k))) || 1; let s = n.s <= 4 && n.f - by >= 4 ? n.s : [3, 2, 1, 4].find(s => { const f = n.p - open[6 - s]; return f - by >= 4 && f <= 21; }); if (!s || n.d < ms(220)) { n.own = 's'; return; }
    n.s = s; n.f = n.p - open[6 - s]; n.bend = by; leadSeat(n, solo ? n.pos : (phrases.find(l => l.includes(n)) || {}).pos, by, open); n.rise = Math.min(slow ? 200 + rnd(n, 3) * 140 : 120 + rnd(n, 3) * 60, n.d / ms(1) * 0.5); n.back = n.d > ms(n.rise + 500) + 1 && rnd(n, 4) < 0.25; });
  // a slide or a hammer-on you painted needs the string of the note before
  N.forEach((n, i) => { const q = N[i - 1]; if (!q || q.s === n.s || n.own !== 'h' && n.own !== 's') return; const f = n.p - open[6 - q.s]; if (f >= 0 && f <= 21 && Math.abs(f - q.f) <= (n.own === 'h' ? 12 : 7)) { n.s = q.s; n.f = f; } });
  // a note in harmony with another lead (with: its note there) is bent, joined and shaken like that one, where the neck and the scale allow it
  if (!off) N.forEach((n, i) => { const w = n.with, q = N[i - 1]; if (!w) return; n.fast = w.fast; if (w.bend) { const K = o.scale(o.slotAt(n.t)), by = [2, 1].find(k => K.includes(m12(n.p - k))); if (by && n.s <= 4 && n.f - by >= 4) { n.bend = by; leadSeat(n, solo ? n.pos : (phrases.find(l => l.includes(n)) || {}).pos, by, open); n.rise = w.rise; n.back = w.back; } }
    n.vib = w.vib; n.quick = w.quick; if (w.art && q && q.with && !q.bend && !n.bend && q.s === n.s && q.p !== n.p && n.f && q.f && Math.abs(n.f - q.f) <= (w.art === 'slide' ? 3 : 4)) { n.art = w.art === 'slide' ? 'slide' : n.p > q.p ? 'hammer' : 'pull'; n.lap = w.lap; } });
  // slides, hammer-ons and pull-offs: few, on one string, never into or right after a bend, and a picked note between two different ones
  let at = -9, art = '', count = {}; N.forEach(n => { if (n.twang) count['h' + n.bar] = 1; });
  // fast notes of a solo: a run is picked, or its first note on every string is and the others are hammered and pulled. How quickly a joined note still speaks was measured: Odin III needs about 95 ms and almost no overlap
  if (solo) for (let i = 0; i < N.length;) { let j = i; while (N[j + 1] && !N[j].with === !N[j + 1].with && N[j + 1].t - N[j].t < 0.36) j++; if (j - i > 1 && !N[i].with) { const g = N.slice(i, j + 1), join = !off && rnd(g[0], 8) < (more ? 0.85 : 0.5), min = ms(o.plug === 'odin3' ? 95 : 60);
    const leap = k => { const a = g[k - 1], b = g[k], c = g[k + 1], z = g[k - 2]; return b.p !== a.p && [[z, a], [a, b], [b, c]].filter(x => x[0] && x[1] && Math.abs(x[0].p - x[1].p) > 2).length > 1; };   // (inside a sweep two notes on one string are always joined)
    g.forEach((n, k) => { n.fast = true; const q = g[k - 1]; if (q && (n.tap || q.tap)) return; if ((n.own ? n.own === 'h' : join || !off && o.sweep && k && leap(k)) && q && q.s === n.s && q.p !== n.p && !n.bend && !q.bend && n.f && q.f && Math.abs(n.f - q.f) <= (n.own ? 12 : 4) && n.t - q.t >= min) { n.art = n.p > q.p ? 'hammer' : 'pull'; n.lap = 5; } }); } i = j + 1; }
  if (!off) N.forEach((n, i) => {
    const q = N[i - 1]; if (!q || n.with || n.own || n.twang || n.pair || q.pair || n.fast || q.fast || q.ph !== n.ph || q.s !== n.s || q.bend || n.bend || q.p === n.p || n.t - q.t < ms(110) || n.t - q.t - q.d > ms(120) || i - at < 2) return;
    const df = Math.abs(n.f - q.f), beat = Math.abs(n.t / (o.beat || 1) - Math.round(n.t / (o.beat || 1))) < 0.02, box = more ? n.bar : blues ? n.bar : n.bar >> 1; if (df > 4 || !n.f || !q.f) return;
    const k = df <= 3 && n.d >= ms(240) && n.t - q.t >= ms(200) && rnd(n, 5) < (more ? 0.6 : 0.35) && !count['s' + n.ph] ? 'slide' : !beat && rnd(n, 6) < (more ? 0.85 : 0.6) && (count['h' + box] || 0) < (more ? 2 : 1) ? n.p > q.p ? 'hammer' : 'pull' : null;
    if (!k) return; n.art = art = k; at = i; const c = k === 'slide' ? 's' + n.ph : 'h' + box; count[c] = (count[c] || 0) + 1;
  });
  N.forEach((n, i) => { const q = N[i - 1]; if (!q || n.art || n.bend || n.own !== 'h' && n.own !== 's' || q.s !== n.s || q.p === n.p || q.bend || q.pair || n.t - q.t - q.d > ms(120)) return;
    if (n.own === 'h' && n.f && Math.abs(n.f - q.f) <= 12 && n.t - q.t >= ms(o.plug === 'odin3' ? 95 : 60)) n.art = n.p > q.p ? 'hammer' : 'pull'; else if (n.own === 's' && Math.abs(n.f - q.f) <= 7 && n.t - q.t >= ms(110)) n.art = 'slide'; });
  // a slide with no note to come from: from two frets below
  N.forEach(n => { if (n.own === 's' && !n.art && !n.bend && n.f >= 2 && n.d >= ms(200)) n.twang = n.scoop = true; });
  // vibrato: a long note, not one right after the other in slow songs; in fast ones the phrase's last note has a quicker start
  N.forEach((n, i) => { const x = N[i + 1], q = N[i - 1], end = !x || x.ph !== n.ph || x.t - n.t - n.d > 0.2; if (n.back || n.with) return; if (n.own === 'v') { n.vib = true; n.quick = n.d < ms(600); return; } if (n.own ? !n.bend && !n.art || o.still : off || o.still) return;
    if (n.d >= ms(600) && (end || n.bend || n.d >= 1.4 || !(q && q.vib))) n.vib = true; else if (end && n.d >= ms(400) && n.d >= 0.9) n.vib = n.quick = true; });
  for (let i = 0; i < N.length; i++) { const n = N[i]; if (!n.twang) continue; const g = ms(n.scoop ? 110 : o.plug === 'odin3' ? 105 : 75), by = n.scoop ? 2 : 1;
    N.splice(i, 0, Object.assign({}, n, {p: n.p - by, f: n.f - by, d: g, vib: false, quick: false})); Object.assign(n, {t: n.t + g, d: n.d - g, v: Math.max(1, n.v - 4), art: n.scoop ? 'slide' : 'hammer', lap: o.plug === 'odin3' ? 5 : 20}); i++; }
  // double stops: on the two strings nearest to the hand
  N.forEach(n => { if (!n.pair) return; const q = n.pair.reduce((a, x) => Math.abs(x.f - n.f) < Math.abs(a.f - n.f) ? x : a); n.duo = {p: q.p, s: q.z}; n.s = q.s; n.f = q.f; n.vib = false; });
  // a muted line: only its longer notes are open
  N.forEach(n => { n.mute = n.with ? n.with.mute : n.own ? n.own === 'm' : !!o.mute && n.d < 0.55; });
  // a clean line rings: on until its string is needed, the chord changes, or a note comes that would rub (a half step away). A pitch never sounds twice at once
  N.forEach((n, i) => { if (!(n.with ? n.with.ring : o.ring && (!n.own || n.own === 'n'))) return; const si = o.slotAt(n.t + (o.push || 0)), C = o.chord(si), rub = p => [1, 11].includes(m12(p - n.p)); if (!C.includes(m12(n.p)) && C.some(rub)) return;   // (a passing note beside a note of the chord is short)
    let z = Math.min(o.total, n.t + Math.max(n.d, 3), Math.max(n.t + n.d, o.until ? o.until(si, n.t) : o.total)); for (let j = i + 1; j < N.length && N[j].t < z; j++) { const x = N[j]; if (x.s === n.s || x.p === n.p || rub(x.p) || x.with && rub(x.with.p)) z = x.t; } n.ring = Math.max(n.d, z - n.t - ms(10)); });
  // tremolo: a plugin with a key for it picks by itself; for other sounds, single strokes
  N.forEach(n => { n.trem = n.with ? n.with.trem : n.own ? n.own === 't' && n.d >= ms(150) : !!o.trem && n.d >= 0.45 && n.d >= ms(240); });
  const line = [], wline = [], wheel = [], ev = (l, t, d, p, v, a, s, cp) => l.push([t, Math.max(0.03, d), p, v, 1, tagOf(a, s, cp)]), W = (t, x) => { const v = leadWheel(x), q = wheel[wheel.length - 1]; if (!q || q[1] !== v) wheel.push([t, v]); };
  N.forEach((n, i) => {
    const x = N[i + 1], join = x && x.art ? x.t - n.t + ms(x.lap || 40) : null, a = n.art || 'open', d = join || n.d;
    if (n.trem) { const w = o.tremKey ? n.d : [1 / 3, 0.25, 1 / 6, 0.125, 1 / 12, 0.0625].find(u => u <= ms(95)) || 0.0625, k = o.tremKey ? 1 : Math.max(1, Math.floor(n.d / w + 0.25)); for (const l of [line, wline]) for (let j = 0; j < k; j++) ev(l, n.t + j * w, o.tremKey ? n.d : Math.min(w, n.d - j * w) * 0.95, n.p, Math.max(1, n.v - (j ? 8 : 0)), o.tremKey ? 'trem' : 'open', n.s); return; }
    if (n.ring) { ev(line, n.t, n.ring, n.p, n.v, 'open', n.s); ev(wline, n.t, n.ring, n.p, n.v, 'open', n.s); return; }
    if (n.mute) { for (const l of [line, wline]) ev(l, n.t, n.d, n.p, n.v, 'pm', n.s); return; }
    if (n.duo) { for (const l of [line, wline]) { ev(l, n.t, n.d, n.duo.p, Math.max(1, n.v - 3), 'open', n.duo.s, 2); ev(l, n.t, n.d, n.p, n.v, 'open', n.s, 2); } return; }
    // without a wheel
    if (n.bend) { const g = Math.min(ms(100), n.d / 3); ev(line, n.t, g + ms(30), n.p - n.bend, n.v, 'open', n.s); ev(line, n.t + g, d - g, n.p, Math.max(1, n.v - 4), n.d - g >= ms(240) ? 'slide' : 'hammer', n.s); } else ev(line, n.t, d, n.p, n.v, a, n.s);
    // with it: the wheel moves every note of its track, so a note with a gesture sounds alone, and the wheel is back before the next one starts
    if (!n.bend && !n.vib) return ev(wline, n.t, d, n.p, n.v, a, n.s);
    const q = wline[wline.length - 1]; if (n.bend && q && q[0] + q[1] > n.t - ms(10)) q[1] = Math.max(0.03, n.t - ms(10) - q[0]);
    const end = Math.min(n.t + n.d, (x ? x.t : o.total) - ms(14)), top = n.bend || 0, up = ms(20), rise = ms(n.rise || 0), hz = blues ? 5.5 : 5.9, deep = blues ? 0.32 : 0.42, wait = n.bend ? up + rise + ms(220) : n.quick ? ms(170) : ms(270); let z = end;
    if (x && x.art) z = Math.min(z, x.t - ms(60));   // (the next note grows out of this one: straight before it does)
    ev(wline, n.t, x && x.art ? d : end - n.t, n.p - top, n.v, a, n.s);
    const smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, fall = n.back ? end - ms(260) : 1e9;
    if (n.bend) W(n.t, 0);
    for (let t = n.bend ? n.t + up : n.t + wait; t < z; t += ms(10)) {
      let y = top * smooth((t - n.t - up) / Math.max(1e-6, rise)) * (1 - smooth((t - fall) / ms(140)));
      if (n.vib && t > n.t + wait) { const s = (t - n.t - wait) / ms(1000); y += (n.bend ? -1 : 1) * deep * smooth(s / (n.quick ? 0.15 : 0.3)) * (x && x.art ? smooth((z - t) / ms(90)) : 1) * (1 - Math.cos(2 * Math.PI * hz * s)) / 2; }
      W(t, y);
    }
    W(x && x.art ? z : Math.max(end + ms(3), Math.min((x ? x.t : o.total) - ms(6), end + ms(200))), 0);
  });
  return Object.defineProperty({line, wline, wheel}, 'notes', {value: N});   // (notes: what it plays, for another lead that goes along)
}

const Rhythm = {riff2In, riff2Into, gSecondLike, LEAD_MARKS, LEAD_LEN, lineShape, lineBeats, lineNotes, linePitch, lineStep, leadLineNorm, leadLineSet, leadLineTrip, leadLineSize, leadLineCopy, leadLineEvents, leadLineFrom, leadPlay, gUp, GUITAR_HARM, gHarmIs, gHarmOwn, gHarmPart, gHarmName, DRUM_VOICES, DRUM_MAPS, drumMap, DRUM_STYLES, DRUM_FILL, DRUM_KICK, drumNorm, drumFor, drumLoop, drumPart, drumGrid, BASS_SYNTHS, BASS_RIFFS, BASS_KINDS, BASS_NOTE_NAMES, bassStep, bassStepChar, bassHit, bassRiffBeats, bassRiffNotes, bassRiffNorm, bassRiffSet, bassRiffTrip, bassRiffSize, bassRiffCopy, bassRiffMeter, bassMine, bassRiffFrom, G: GTR, GUITAR_STYLES, GUITAR_READY, gPickShape, guitarReady, guitarReadyRiff, GUITAR_SHAPE, GUITAR_MUTE, GUITAR_FILL, GUITAR_SUB, GUITAR_PICK, GUITAR_MOVE, GUITAR_TECH, GUITAR_POS, GUITAR_PED, GUITAR_DEFAULTS, guitarNorm, guitarRiff, kickGuide, RIFF_KINDS, RIFF_PALM, RIFF_STRING, RIFF_LEN, riffNorm, riffBarOf, riffShape, riffIn, riffInto, riffCells, riffBeats, riffNotes, riffStep, riffNote, riffNoteSet, riffNoteAt, RIFF_LOW, RIFF_TOP, riffKind, riffPitched, riffSet, riffTrip, riffSize, riffCopy, riffOpen, riffHalf, gEndLen, gEndBass, riffOf: s => Object.prototype.hasOwnProperty.call(GUITAR_PH, s), PIANO_STYLES, PIANO_LH, PIANO_RH, PIANO_FILL, PIANO_DEFAULTS, pianoNorm, pianoFigure, bassChordTones, bassGridEvents, BASS_STYLES, BASS_DEFAULTS, BASS_PLAYS, BASS_FEELS, bassFeel, bassBarKind, bassLineEvents, RHYTHMS, RHYTHM_BY_ID, BASS_MODES, R_DEFAULTS, GRIDS, METERS: R_METERS, meterOf: rMeterOf, rhythmsFor, patternGrid, patternString, rhythmEvents};
if (typeof module !== 'undefined') module.exports = Rhythm;
