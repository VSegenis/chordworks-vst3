// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* ChordWorks — chord & key detection (pure functions). Notes are {p, t, d, v} with t/d in beats. */
'use strict';
const _DE = (typeof Engine !== 'undefined') ? Engine : require('./engine.js');
const dmod = n => ((n % 12) + 12) % 12;

// candidate chord types, from the engine's table (named, non-custom)
const DTYPES = _DE.TYPES.filter(t => t.size >= 2);
const keyOfSet = s => [...s].sort((a, b) => a - b).join(',');

/* Name a pitch-class set. bassPc: lowest note's pitch class (or null).
   Returns ranked candidates [{ch, score, exact, missing, extra}]. */
function detectChord(pcsIn, bassPc, weights) {
  const pcs = [...new Set(pcsIn.map(dmod))];
  if (pcs.length < 2) return [];
  const w = weights || {};
  const res = [];
  for (const r of pcs) {
    const rel = new Set(pcs.map(p => dmod(p - r)));
    for (const t of DTYPES) {
      const tset = new Set(t.iv.map(dmod));
      let missing = 0, extra = 0;
      for (const x of tset) if (!rel.has(x)) missing++;
      for (const x of rel) if (!tset.has(x)) extra++;
      // allow an omitted 5th (very common), but nothing else missing
      const no5 = missing === 1 && !rel.has(7) && tset.has(7) && t.size >= 4 && (tset.has(10) || tset.has(11));
      if (missing > 0 && !no5) continue;
      if (extra > 1) continue;
      let score = 10 - t.tier * 0.6 - extra * 3 - (no5 ? 0.8 : 0);
      if (bassPc != null && dmod(bassPc) === r) score += 3;
      score += (w[r] || 0) * 2;                          // strong (long/low) roots
      if (weights) for (const x of tset) { const ww = w[dmod(r + x)]; if (ww != null) score += (ww - 0.4) * 1.6; }   // explain the heavy notes, not the light ones
      if (t.id === '5') score -= 4;
      if (t.id === 'add11' || t.id === 'madd11') score -= 1;
      if (t.id === 'mystic' || t.id === 'sowhat' || /^q|^f\d/.test(t.id)) score -= 2.5;
      const extra1 = extra ? [...rel].filter(x => !tset.has(x)) : [];
      const ch = _DE.makeChord(r, t.id);
      if (bassPc != null && dmod(bassPc) !== r) ch.bass = dmod(bassPc);
      res.push({ch, score, exact: !missing && !extra, missing: no5 ? ['5'] : [], extra: extra1});
    }
  }
  // de-duplicate by name
  const seen = new Set();
  return res.sort((a, b) => b.score - a.score).filter(x => { const k = _DE.chordKey(x.ch); if (seen.has(k)) return false; seen.add(k); return true; });
}

/* Collect pitch-class weights for the window [a, b). */
let REG = 60;   // median pitch of the material being analysed (register thresholds are relative to it)
function windowStats(notes, a, b, minLen) {
  const w = {}; let bass = null, bassW = 0, lowest = 999;
  const span = b - a;
  for (const n of notes) {
    if (n.d < minLen) continue;
    const ov = Math.min(b, n.t + n.d) - Math.max(a, n.t);
    if (ov <= 1e-6) continue;
    const pc = dmod(n.p);
    const reg = n.p < REG - 5 ? 1.3 : n.p < REG + 4 ? 1.15 : n.p < REG + 12 ? 1 : 0.65;   // melody register counts less
    w[pc] = (w[pc] || 0) + ov * (0.6 + (n.v || 100) / 250) * reg * Math.min(1.3, 0.85 + n.d * 0.4);
    if (ov >= span * 0.25 && n.p < lowest) { lowest = n.p; bass = pc; bassW = ov; }
  }
  const up = {};
  const cut = REG - 8;
  const hasHigh = notes.some(n => n.p >= cut && Math.min(b, n.t + n.d) - Math.max(a, n.t) > 1e-6);
  for (const n of notes) {
    if (n.d < minLen || n.p <= lowest || (hasHigh && n.p < cut)) continue;   // bass-register notes are not "upper voices"
    const ov = Math.min(b, n.t + n.d) - Math.max(a, n.t);
    if (ov > 1e-6) up[dmod(n.p)] = (up[dmod(n.p)] || 0) + ov;
  }
  return {w, bass, up};
}
function chordFromWindow(st) {
  const ent = Object.entries(st.w).map(([pc, x]) => [+pc, x]);
  if (!ent.length) return null;
  const mx = Math.max(...ent.map(e => e[1]));
  const norm = {}; ent.forEach(([pc, x]) => norm[pc] = x / mx);
  // upper voices on their own scale, so a loud bass can't drown short stabs
  const upE = Object.entries(st.up || {}).map(([pc, x]) => [+pc, x]);
  const um = upE.length ? Math.max(...upE.map(e => e[1])) : 0;
  upE.forEach(([pc, x]) => { norm[pc] = Math.max(norm[pc] || 0, x / um); });
  // try a strict and a looser note set; keep the better explanation
  let best = null;
  for (const th of [0.3, 0.12]) {
    const pcs = [...new Set(ent.filter(e => e[1] >= mx * th).map(e => e[0]).concat(upE.filter(e => e[1] >= um * th).map(e => e[0])))];
    if (st.bass != null && !pcs.includes(st.bass)) pcs.push(st.bass);   // the bass always belongs to the chord
    if (pcs.length < 2) continue;
    const cands = detectChord(pcs, st.bass, norm).filter(c => {
      if (c.ch.t !== '5') return true;   // power chord only when there really are just two pitch classes
      return ent.filter(e => e[1] >= mx * 0.06).length <= 2;
    });
    if (cands.length && (!best || cands[0].score > best.cands[0].score + (th < 0.3 ? 0.5 : 0))) best = {cands, pcs};
  }
  return best || {single: ent[0][0], cands: []};
}

/* Segment notes into chords.
   res: 0 = auto (half-beat analysis, merged by harmony, changes snapped to the beat), else fixed window in beats. */
function mergeStats(a, b) {
  const w = Object.assign({}, a.w); for (const k in b.w) w[k] = (w[k] || 0) + b.w[k];
  const up = Object.assign({}, a.up || {}); for (const k in (b.up || {})) up[k] = (up[k] || 0) + b.up[k];
  return {w, up, bass: a.bass != null ? a.bass : b.bass};
}
function analyze(notes, opts) {
  opts = opts || {};
  const res = opts.res || 0, minLen = opts.ignoreShort ? 0.2 : 0;
  // short notes count when they're part of a stab/strum (2+ other notes starting together); lone short notes are melody
  let src = notes.slice().sort((a, b) => a.t - b.t);
  src = src.filter(n => Number.isFinite(n.t) && Number.isFinite(n.d) && Math.abs(n.t) < 8192 && n.d < 8192);   // a broken file (a huge gap, no timing) must not freeze the analysis
  if (src.length > 4000) src = src.slice(0, 4000);   // very large files: analyse the first 4000 notes
  // loose (played) timing: snap onsets and ends that sit close to a 16th
  const q16 = x => { const q = Math.round(x * 4) / 4; return Math.abs(q - x) <= 0.09 ? q : x; };
  const sorted = src.map(n => { const t = q16(n.t), e = q16(n.t + n.d); return Object.assign({}, n, {t, d: Math.max(0.05, e - t)}); });
  { const ps = sorted.map(n => n.p).sort((a, b) => a - b), med = ps[Math.floor(ps.length / 2)] || 60; REG = 60 + 12 * Math.round((med - 60) / 12); }   // octave-shifted thresholds
  // meter and where the downbeat falls (pickups, loops starting mid-bar)
  const bar = opts.bar >= 0.5 && opts.bar <= 64 ? opts.bar : 4;
  let phase = opts.phase;
  if (phase == null) {
    // harmonic novelty: pitch classes that enter on a beat without having sounded in the previous two beats
    const endB = Math.ceil(Math.max(...sorted.map(n => n.t + n.d)));
    const sets = [];
    for (let b = 0; b < endB; b++) { const st = new Set(); for (const n of sorted) if (n.t < b + 1 - 1e-6 && n.t + n.d > b + 1e-6) st.add(n.p % 12); sets.push(st); }
    const nov = sets.map((st, b) => { if (b === 0) return st.size; const prev = new Set([...(sets[b - 1] || []), ...(sets[b - 2] || [])]); let c = 0; for (const x of st) if (!prev.has(x)) c++; return c; });
    // plus bass onsets (lowest quarter of the pitches): "oom" lands on the downbeat
    const ps = sorted.map(n => n.p).sort((x, y) => x - y), lowCut = ps[Math.floor(ps.length * 0.25)];
    const lowOn = new Array(nov.length).fill(0);
    for (const n of sorted) if (n.p <= lowCut) { const b = Math.round(n.t); if (Math.abs(n.t - b) < 0.1 && b < lowOn.length) lowOn[b] += 1; }
    const sN = [], sL = [];
    for (let ph = 0; ph < bar; ph++) { let a = 0, c = 0; for (let b = ph; b < nov.length; b += bar) { a += nov[b]; c += lowOn[b]; } sN.push(a); sL.push(c); }
    const mN = Math.max(...sN) || 1, mL = Math.max(...sL) || 1;
    const score = sN.map((x, i) => x / mN + sL[i] / mL);
    phase = 0;
    for (let ph = 1; ph < bar; ph++) if (score[ph] > score[phase] * 1.15 + 0.1) phase = ph;   // move off beat 1 only on clear evidence
  }
  const isDownbeat = t => { const m = (((t - phase) % bar) + bar) % bar; return m < 1e-6 || m > bar - 1e-6; };
  const chordal = new Set();
  for (let i = 0, j = 0; i < sorted.length; i++) {
    while (sorted[j].t < sorted[i].t - 0.2) j++;
    let k = j, c = 0; while (k < sorted.length && sorted[k].t <= sorted[i].t + 0.2) { if (k !== i) c++; k++; }
    if (c >= 2) chordal.add(sorted[i]);
  }
  const ns = sorted.filter(n => n.d >= minLen || chordal.has(n)).map(n => (n.d < minLen ? Object.assign({}, n, {d: minLen}) : n));
  if (!ns.length) return {chords: [], keys: []};
  const end = Math.max(...ns.map(n => n.t + n.d));
  const step = res > 0 ? res : 0.5;
  const segs = [];
  for (let x = Math.floor(Math.min(...ns.map(n => n.t)) / step) * step; x < end - 1e-6; x += step) {
    const st = windowStats(ns, x, x + step, minLen);
    const r = chordFromWindow(st);
    const ent = Object.entries(st.w), mx = ent.length ? Math.max(...ent.map(e => e[1])) : 0;
    const pcs = ent.filter(e => e[1] >= mx * 0.3).map(e => +e[0]);   // every sounding note counts, even if it isn't a chord yet
    const loose = ent.filter(e => e[1] >= mx * 0.1).map(e => +e[0]);
    segs.push({t: x, d: step, st, best: r && r.cands && r.cands[0], cands: r ? r.cands || [] : [], pcs, loose});
  }
  const out = [];
  const famOf = c => c ? _DE.typeOf(c.ch).fam : null;
  const incomplete = s => !s.best || s.pcs.length < 3 || s.best.ch.t === '5';
  const redetect = prev => {
    const re = chordFromWindow(prev.st);
    if (re && re.cands && re.cands[0]) { prev.cands = re.cands; prev.ch = re.cands[0].ch; prev.key = _DE.chordKey(prev.ch); prev.pcsSet = new Set(_DE.chordPcs(prev.ch)); }
  };
  const absorb = (prev, s) => { prev.d = s.t + s.d - prev.t; prev.st = mergeStats(prev.st, s.st); redetect(prev); };
  for (const s of segs) {
    const prev = out[out.length - 1];
    const bass = s.st.bass;
    if (!s.pcs.length) { if (prev) prev.d = s.t + s.d - prev.t; continue; }
    if (prev) {
      // passing bass: the upper notes (even quiet ones) all still belong to the current chord
      const upE = Object.entries(s.st.up || {}), upMax = upE.length ? Math.max(...upE.map(e => e[1])) : 0;
      const upper = upE.filter(e => e[1] >= upMax * 0.1).map(e => +e[0]);
      const downbeat = isDownbeat(s.t);
      const newBassOnDownbeat = downbeat && bass != null && bass !== prev.st.bass && (Object.values(s.st.w).length > 0);
      const prevIncomplete = prev.ch.t === '5' || prev.pcsSet.size < 3;
      if (newBassOnDownbeat) { out.push({t: s.t, d: s.d, ch: s.best ? s.best.ch : _DE.makeChord(bass, '5'), key: s.best ? _DE.chordKey(s.best.ch) : '', st: s.st, cands: s.cands, pcsSet: new Set(s.pcs)}); if (incomplete(s)) redetect(out[out.length - 1]); continue; }
      if (bass != null && bass !== prev.st.bass && !downbeat && upper.length >= 2 && upper.every(pc => prev.pcsSet.has(pc)) && !prevIncomplete) {
        const changesRoot = s.best && s.best.exact && s.best.ch.root === bass && s.best.ch.bass == null && _DE.typeOf(s.best.ch).size >= 3 && !s.best.ch.t.includes('5') && s.pcs.length >= 3 && s.pcs.every(pc => pc === bass || prev.pcsSet.has(pc)) && upper.length >= 3 && false;
        if (!changesRoot) { absorb(prev, s); continue; }
      }
      // a chord that is still incomplete keeps absorbing notes it shares
      if (prevIncomplete && (prev.pcsSet.size < 2 || bass == null || prev.pcsSet.has(bass) || s.pcs.some(pc => prev.pcsSet.has(pc)))) { absorb(prev, s); continue; }
      if (incomplete(s)) {
        // fragments (arpeggios, fingerpicking): keep building the chord unless the bass leaves it on a strong beat
        if (bass == null || prev.pcsSet.has(bass) || bass === prev.st.bass) { absorb(prev, s); continue; }
        if (!downbeat && upper.length === 0) { absorb(prev, s); continue; }   // lone passing bass note (walking / boogie lines)
      } else {
        const same = _DE.chordKey(s.best.ch) === prev.key;
        const nonBass = s.pcs.filter(pc => pc !== bass);
        const subset = s.pcs.every(pc => prev.pcsSet.has(pc));
        const passingBass = nonBass.length >= 2 && nonBass.every(pc => prev.pcsSet.has(pc)) && bass !== prev.st.bass && !(s.best.ch.root === bass && prev.ch.root !== bass && s.best.exact && _DE.typeOf(s.best.ch).size >= 3 && s.pcs.length >= 3 && !nonBass.every(pc => prev.pcsSet.has(pc)));
        const newRootInBass = s.best.ch.root === bass && bass !== prev.st.bass && s.best.ch.root !== prev.ch.root && s.best.exact && s.best.ch.bass == null;
        let merge = same || (res === 0 && subset && !newRootInBass);
        if (!merge && res === 0 && famOf(s.best) === famOf({ch: prev.ch})) {
          const comb = chordFromWindow(mergeStats(prev.st, s.st)), cb = comb && comb.cands && comb.cands[0];
          merge = cb && cb.ch.root === prev.ch.root && s.best.ch.root === prev.ch.root && _DE.typeOf(cb.ch).fam === famOf(s.best);
        }
        if (merge) { absorb(prev, s); continue; }
      }
    }
    out.push({t: s.t, d: s.d, ch: s.best ? s.best.ch : _DE.makeChord(s.st.bass != null ? s.st.bass : s.pcs[0], '5'), key: s.best ? _DE.chordKey(s.best.ch) : '', st: s.st, cands: s.cands, pcsSet: new Set(s.pcs), frag: !s.best});
    if (incomplete(s)) redetect(out[out.length - 1]);
  }
  // snap chord changes to the beat (absorbs pushes / strums), drop chords that vanish
  let chords = out;
  if (res === 0 && opts.snap !== false) {
    const snapped = [];
    chords.forEach((c, i) => {
      const barStart = phase + Math.floor((c.t - phase) / bar) * bar;
      const t = i === 0 && c.t - barStart < 2 ? Math.max(0, barStart) : Math.round(c.t), e = i + 1 < chords.length ? Math.round(chords[i + 1].t) : Math.max(t + 1, Math.round(c.t + c.d));
      if (e - t < 1) { if (snapped.length) snapped[snapped.length - 1].d += Math.max(0, e - t); return; }
      const last = snapped[snapped.length - 1];
      if (last && last.key === c.key) { last.d = e - last.t; return; }
      snapped.push(Object.assign({}, c, {t, d: e - t}));
    });
    chords = snapped;
  }
  if (opts.len && chords.length) { const last = chords[chords.length - 1]; if (opts.len > last.t + last.d && opts.len - (last.t + last.d) < 8) last.d = opts.len - last.t; }
  chords = chords.map(c => ({t: c.t, d: c.d, ch: c.ch, key: c.key, alts: (c.cands || []).slice(1, 5).map(x => x.ch)}));
  return {chords, keys: detectKey(ns, chords), bar, phase};
}

/* ---------------------------------------------------------------- key finding */
// Krumhansl–Kessler profiles
const KK_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KK_MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function corr(x, y) {
  const mx = x.reduce((a, b) => a + b, 0) / 12, my = y.reduce((a, b) => a + b, 0) / 12;
  let n = 0, dx = 0, dy = 0;
  for (let i = 0; i < 12; i++) { n += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return dx && dy ? n / Math.sqrt(dx * dy) : 0;
}
const KEY_SCALES = ['major', 'minor', 'dorian', 'mixolydian', 'lydian', 'phrygian', 'harmminor', 'melminor', 'majpent', 'minpent', 'blues', 'phrygdom', 'hungminor', 'dblharm', 'wholetone', 'dimhw'];
function detectKey(notes, chords) {
  const h = new Array(12).fill(0);
  notes.forEach(n => { h[dmod(n.p)] += Math.min(n.d, 1.5) * (0.6 + (n.v || 100) / 250); });   // cap: one long chord must not decide the key
  const tot = h.reduce((a, b) => a + b, 0) || 1;
  const rootW = new Array(12).fill(0);
  (chords || []).forEach((c, i, arr) => { rootW[c.ch.root] += c.d * (i === 0 || i === arr.length - 1 ? 1.6 : 1); });
  const rTot = rootW.reduce((a, b) => a + b, 0) || 1;
  const out = [];
  for (let r = 0; r < 12; r++) {
    const rot = i => h[(i + r) % 12];
    const hr = [...Array(12).keys()].map(rot);
    const kMaj = corr(hr, KK_MAJ), kMin = corr(hr, KK_MIN);
    for (const sid of KEY_SCALES) {
      const sc = _DE.SCALE_BY_ID[sid]; if (!sc) continue;
      const inW = sc.iv.reduce((a, i) => a + h[(i + r) % 12], 0) / tot;
      const minorish = sc.iv.includes(3) && !sc.iv.includes(4);
      const profile = minorish ? kMin : kMaj;
      let score = inW * 15 + profile * 3 + (rootW[r] / rTot) * 2 - Math.abs(sc.iv.length - 7) * 0.35;
      // tonic evidence: a chord on r whose quality matches the scale's tonic triad, especially first / last
      const tq = minorish ? 'min' : 'maj';
      // sus/add chords on the tonic count too (their 3rd is implied by the scale), at a lower weight
      const tonicW = c => { if (!c || c.ch.root !== r) return 0; const f = _DE.typeOf(c.ch).fam;
        if (f === tq || (tq === 'maj' && f === 'dom' && sid === 'mixolydian')) return 1;
        if (f === 'sus') return 0.7; return 0; };
      if (chords && chords.length) {
        score += 2.5 * tonicW(chords[0]) + 1.5 * tonicW(chords[chords.length - 1]) + Math.max(...chords.map(tonicW));
      }
      if (inW < 0.999 && sc.iv.length < 7) score -= 1.5;             // pentatonics only when they fit perfectly
      if (!['major', 'minor'].includes(sid)) score -= 0.35;          // prefer plain major/minor on ties
      out.push({root: r, scale: sid, score, fit: inW});
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8);
}

/* ---------------------------------------------------------------- .mid parser */
function parseMidi(buf) {
  const d = new DataView(buf); let o = 0;
  const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(d.getUint8(o + i)); o += n; return s; };
  const u32 = () => { const v = d.getUint32(o); o += 4; return v; }, u16 = () => { const v = d.getUint16(o); o += 2; return v; };
  if (str(4) !== 'MThd') throw new Error('Not a MIDI file');
  const hl = u32(); const fmt = u16(), ntr = u16(), div = u16(); o += hl - 6;
  if (div & 0x8000) throw new Error('SMPTE timing not supported');
  if (!div) throw new Error('Not a valid MIDI file');
  const notes = []; let meter = null;
  for (let tr = 0; tr < ntr && o < d.byteLength; tr++) {
    if (str(4) !== 'MTrk') break;
    const len = u32(), end = o + len; let t = 0, run = 0; const on = {};
    const vlq = () => { let v = 0, b; do { b = d.getUint8(o++); v = (v << 7) | (b & 127); } while (b & 128); return v; };
    while (o < end) {
      t += vlq();
      let st = d.getUint8(o);
      if (st & 0x80) { o++; run = st; } else st = run;
      const ty = st & 0xf0, ch = st & 15;
      if (st === 0xff) { const mt = d.getUint8(o++); const l = vlq(); if (mt === 0x58 && meter == null && l >= 2) { const m = d.getUint8(o) * 4 / Math.pow(2, d.getUint8(o + 1)); if (m >= 0.5 && m <= 32) meter = m; } o += l; continue; }
      if (st === 0xf0 || st === 0xf7) { const l = vlq(); o += l; continue; }
      const a = d.getUint8(o++), b = (ty === 0xc0 || ty === 0xd0) ? 0 : d.getUint8(o++);
      if (ch === 9) continue;   // skip drums
      const k = ch * 128 + a;
      if (ty === 0x90 && b > 0) { (on[k] = on[k] || []).push({t, v: b}); }
      else if (ty === 0x80 || (ty === 0x90 && b === 0)) { const s = on[k] && on[k].shift(); if (s) notes.push({p: a, t: s.t / div, d: Math.max(1, t - s.t) / div, v: s.v}); }
    }
    o = end;
  }
  const out = notes.sort((x, y) => x.t - y.t || x.p - y.p);
  out.meter = meter || 4;
  return out;
}

const Detect = {detectChord, analyze, detectKey, parseMidi};
if (typeof module !== 'undefined') module.exports = Detect;
