// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* ChordWorks — modulation tools (pure functions). */
'use strict';
const _ME = (typeof Engine !== 'undefined') ? Engine : require('./engine.js');

const isMinorScale = sc => sc.iv.includes(3) && !sc.iv.includes(4);
function mkKey(root, scaleId) { return {root: _ME.mod12(root), scale: _ME.SCALE_BY_ID[scaleId] || _ME.SCALE_BY_ID.major}; }
function keyLabel(k) { return _ME.noteName(k.root, k) + ' ' + (k.scale.id === 'major' ? 'major' : k.scale.id === 'minor' ? 'minor' : k.scale.name); }
function sameKey(a, b) { return a && b && a.root === b.root && a.scale.id === b.scale.id; }

// Circle-of-fifths position of a key (minor keys use their relative major)
const MODE_OFFSET = {major: 0, dorian: 2, phrygian: 4, lydian: 5, mixolydian: 7, minor: 9, locrian: 11};
function fifthsPos(k) {
  let parent;
  if (MODE_OFFSET[k.scale.id] != null) parent = _ME.mod12(k.root - MODE_OFFSET[k.scale.id]);   // relative major of the mode
  else parent = isMinorScale(k.scale) ? _ME.mod12(k.root + 3) : k.root;
  return _ME.mod12(parent * 7);
}
const MODAL = {dorian: [5, 'maj', 'IV'], mixolydian: [10, 'maj', '♭VII'], lydian: [2, 'maj', 'II'], phrygian: [1, 'maj', '♭II'], locrian: [6, 'maj', '♭V']};
function fifthsDistance(a, b) { const d = Math.abs(fifthsPos(a) - fifthsPos(b)); return Math.min(d, 12 - d); }
function commonTones(a, b) { const sa = new Set(_ME.scalePcs(a)); return _ME.scalePcs(b).filter(p => sa.has(p)).length; }

/* tonic / dominant / predominant chords of a key */
function tonicChord(k, sevenths) {
  const col = _ME.diatonic(k, {size: 'all', cx: 2})[0];
  const want = (sevenths ? (isMinorScale(k.scale) ? ['m7', 'm', 'maj7', 'maj'] : ['maj7', 'maj', 'm7', 'm']) : ['maj', 'm', 'maj7', 'm7']).concat(sevenths ? ['m7b5', 'dim7', 'maj7#5', '7'] : [], ['dim', 'aug', 'sus4', 'sus2', '5']);
  for (const t of want) { const c = col.chords.find(x => x.t === t); if (c) return _ME.makeChord(k.root, c.t); }
  return _ME.makeChord(k.root, isMinorScale(k.scale) ? 'm' : 'maj');
}
function dominantChord(k, tid) { return _ME.makeChord(k.root + 7, tid || '7'); }
function predominantChord(k) {
  // ii7 in major-ish keys, iiø7 in minor-ish keys
  return isMinorScale(k.scale) || k.scale.iv.includes(1) ? _ME.makeChord(k.root + 2, 'm7b5') : _ME.makeChord(k.root + 2, 'm7');
}
function subdominantChord(k) { return _ME.makeChord(k.root + 5, isMinorScale(k.scale) ? 'm' : 'maj'); }

/* ---------------------------------------------------------------- targets */
function relations(k) {
  const minor = isMinorScale(k.scale), R = k.root, off = MODE_OFFSET[k.scale.id], up = off == null ? minor ? 3 : 0 : -off;   // up: from here to the relative major. A mode shares it with its parent scale: D Dorian and C major
  const M = 'major', m = 'minor';
  const list = minor ? [
    ['Relative major', R + up, M, 'Same notes, brighter centre'],
    ['Parallel major', R, M, 'Same tonic, major colour'],
    ['Dominant (v)', R + 7, m, 'One sharp away, closest move'],
    ['Subdominant (iv)', R + 5, m, 'One flat away, gentle'],
    ['♭VI major', R + 8, M, 'Warm lift (relative of iv)'],
    ['♭VII major', R + 10, M, 'Relative of v'],
    ['Up a semitone', R + 1, m, 'Truck-driver lift'],
    ['Up a whole tone', R + 2, m, 'Energy lift'],
    ['Chromatic mediant ↓', R - 4, m, 'Cinematic, darker'],
    ['Chromatic mediant ↑', R + 4, m, 'Cinematic, brighter'],
    ['Tritone', R + 6, m, 'Most distant'],
  ] : [
    ['Dominant (V)', R + 7, M, 'One sharp away, the classic move'],
    ['Subdominant (IV)', R + 5, M, 'One flat away, relaxing'],
    ['Relative minor', R + up + 9, m, 'Same notes, darker centre'],
    ['Parallel minor', R, m, 'Same tonic, minor colour'],
    ['Supertonic (ii)', R + 2, m, 'Close, minor'],
    ['Mediant (iii)', R + 4, m, 'Close, minor'],
    ['♭VI major', R + 8, M, 'Chromatic mediant, epic'],
    ['♭III major', R + 3, M, 'Chromatic mediant, bold'],
    ['♭VII major', R + 10, M, 'Mixolydian-flavoured'],
    ['III major', R + 4, M, 'Bright chromatic mediant'],
    ['VI major', R + 9, M, 'Bright chromatic mediant'],
    ['Up a semitone', R + 1, M, 'Truck-driver lift'],
    ['Up a whole tone', R + 2, M, 'Energy lift'],
    ['Tritone', R + 6, M, 'Most distant'],
  ];
  const seen = new Set();
  return list.map(([label, root, sc, desc]) => {
    const t = mkKey(root, sc);
    const n = k.scale.iv.length, common = commonTones(k, t), dist = fifthsDistance(k, t), all = common === n && t.scale.iv.length === n;   // the texts are written for major and minor: a mode or another scale gets what is true for it
    if (all && !/^Same notes/.test(desc)) desc = 'Same notes, another centre'; else if (!all && /^Same notes/.test(desc)) desc = common + ' of ' + n + ' notes the same'; else if (dist !== 1 && /^One (sharp|flat) away/.test(desc)) desc = dist + ' steps on the circle of fifths';
    return {label, desc, key: t, dist, common, of: n};
  }).filter(x => { const id = x.key.root + x.key.scale.id; if (seen.has(id)) return false; seen.add(id); return true; });
}

/* ---------------------------------------------------------------- pivots */
function tertianDiatonic(k) {
  // triads and sevenths built by stacking thirds on every degree (heptatonic); otherwise best triad per degree
  const out = [];
  _ME.diatonic(k, {size: 'all', cx: 2}).forEach(col => {
    for (const ids of [['maj', 'm', 'dim', 'aug'], ['maj7', '7', 'm7', 'm7b5', 'mMaj7', 'dim7', 'maj7#5']]) {
      const c = col.chords.find(x => ids.includes(x.t));
      if (c) out.push(_ME.makeChord(c.root, c.t));
    }
  });
  return out;
}
function pivotChords(a, b, mixture) {
  const sb = new Set(_ME.scalePcs(b));
  const res = [];
  // mixture: also borrow from the old key's parallel major/minor
  const src = mixture ? tertianDiatonic(mkKey(a.root, isMinorScale(a.scale) ? 'major' : 'minor')).filter(c => !_ME.inScale(c, a)) : tertianDiatonic(a);
  for (const ch of src) {
    if (!_ME.chordPcs(ch).every(p => sb.has(p))) continue;
    const rb = _ME.mod12(ch.root - b.root), ra = _ME.mod12(ch.root - a.root);
    // best pivots are predominants in the new key (ii, IV, vi) and not the old tonic
    let score = ({2: 3, 5: 3, 9: 2.5, 4: 1.2, 3: 1.4, 8: 2, 10: 1.6, 0: 0.4, 7: 0.8, 11: 0.2})[rb] || 0.5;
    if (ra === 0) score -= 1.5;
    if (_ME.typeOf(ch).fam === 'dim') score -= 0.8;
    if (_ME.typeOf(ch).size === 4) score -= 0.2;
    res.push({ch, inOld: _ME.roman(ch, a), inNew: _ME.roman(ch, b), score, mixture: !!mixture});
  }
  return res.sort((x, y) => y.score - x.score);
}

/* ---------------------------------------------------------------- techniques
   Each path: {id, name, desc, steps:[{ch, lab, region:'old'|'pivot'|'new'}]}; the path starts after the
   current chord and ends on the new tonic. */
function modalPaths(a, b, opts) {
  const [ofs, q, lab] = MODAL[b.scale.id], R = b.root;
  const I = tonicChord(b, opts.sevenths), C = _ME.makeChord(R + ofs, q);
  const N = (ch, l, region) => ({ch, lab: l || null, region: region || 'new'});
  const fin = st => st.concat(opts.cadence ? [N(C, lab), N(I)] : []);
  const out = [];
  const name = b.scale.name;
  const pv = pivotChords(a, b).find(p => p.ch.root !== C.root && p.ch.root !== I.root);
  if (pv) out.push({id: 'mpivot', name: 'Pivot + modal cadence', desc: `${_ME.chordName(pv.ch, a)} is shared by both keys; then ${lab} → tonic, the cadence that defines ${name}.`,
    steps: fin([N(pv.ch, pv.inOld + ' = ' + pv.inNew, 'pivot'), N(C, lab), N(I)])});
  out.push({id: 'mcad', name: name + ' cadence', desc: `${lab} → tonic: the characteristic move of ${name}. It avoids a V7, which would turn the mode into ordinary major/minor.`,
    steps: fin([N(C, lab), N(I), N(C, lab), N(I)])});
  if (b.scale.id === 'dorian') out.push({id: 'mdor2', name: 'Dorian ♭VII–i', desc: '♭VII rising to i, with IV for the bright Dorian 6th.', steps: fin([N(_ME.makeChord(R + 10, 'maj'), '♭VII'), N(_ME.makeChord(R + 5, 'maj'), 'IV'), N(I)])});
  if (b.scale.id === 'mixolydian') out.push({id: 'mmix2', name: 'Mixolydian ♭VII–IV–I', desc: 'The rock cadence: ♭VII and IV both fall into I.', steps: fin([N(_ME.makeChord(R + 10, 'maj'), '♭VII'), N(_ME.makeChord(R + 5, 'maj'), 'IV'), N(I)])});
  {
    const ta = tonicChord(a), common = _ME.chordPcs(ta).filter(p => _ME.chordPcs(I).includes(p));
    if (common.length) out.push({id: 'common', name: 'Common-tone shift', desc: `Hold ${common.map(p => _ME.noteName(p, b)).join(' & ')} while the harmony slides into ${name}.`, steps: fin([N(I, 'common tone'), N(C, lab), N(I)])});
  }
  out.push({id: 'direct', name: 'Direct shift', desc: 'No preparation: change mode and let the modal chord establish it.', steps: fin([N(I, 'new key'), N(C, lab), N(I)])});
  return out;
}
function paths(a, b, opts) {
  opts = opts || {};
  if (MODAL[b.scale.id]) return modalPaths(a, b, opts);
  const out = [], R = b.root;
  const I = tonicChord(b, opts.sevenths), V7 = dominantChord(b, '7'), ii = predominantChord(b), IV = subdominantChord(b);
  const N = (ch, lab, region) => ({ch, lab: lab || null, region: region || 'new'});
  const rel = _ME.mod12(b.root - a.root);
  const pivots = pivotChords(a, b);
  const cadence = opts.cadence ? [N(IV, null), N(V7, null), N(I, null)] : [];
  const fin = steps => steps.concat(cadence);

  if (pivots.length) {
    const p = pivots[0];
    out.push({id: 'pivot', name: 'Pivot chord', desc: `${_ME.chordName(p.ch, a)} is ${p.inOld} in the old key and ${p.inNew} in the new one, so the turn feels seamless.`,
      steps: fin([N(p.ch, p.inOld + ' = ' + p.inNew, 'pivot'), N(V7), N(I)])});
    const p2 = pivots.find(q => q.ch.root !== p.ch.root);
    if (p2) out.push({id: 'pivot2', name: 'Two pivots', desc: 'Two shared chords blur the boundary before the new dominant.',
      steps: fin([N(p2.ch, p2.inOld + ' = ' + p2.inNew, 'pivot'), N(p.ch, p.inOld + ' = ' + p.inNew, 'pivot'), N(V7), N(I)])});
  }
  const mix = pivotChords(a, b, true).filter(m => !pivots.some(p => _ME.chordKey(p.ch) === _ME.chordKey(m.ch)));
  if (mix.length) out.push({id: 'mixture', name: 'Borrowed (mixture) pivot', desc: `${_ME.chordName(mix[0].ch, a)} is borrowed in the old key (${mix[0].inOld}) and diatonic in the new one (${mix[0].inNew}). This is how distant keys connect smoothly.`,
    steps: fin([N(mix[0].ch, mix[0].inOld + ' = ' + mix[0].inNew, 'pivot'), N(V7), N(I)])});
  out.push({id: 'iiV', name: 'ii–V–I into the new key', desc: 'The jazz move: a predominant and dominant of the new key announce it clearly.',
    steps: fin([N(ii), N(V7), N(I)])});
  out.push({id: 'dom', name: 'Direct dominant', desc: 'Jump straight to the new key\'s V7. Quick and clear.', steps: fin([N(V7), N(I)])});
  out.push({id: 'chain', name: 'Dominant chain', desc: 'A run of dominants falling in fifths lands on the new tonic (circle of fifths).',
    steps: fin([N(_ME.makeChord(R + 9, '7')), N(_ME.makeChord(R + 2, '7')), N(V7), N(I)])});
  {
    const ta = tonicChord(a), common = _ME.chordPcs(ta).filter(p => _ME.chordPcs(I).includes(p));
    if (common.length && rel !== 0) out.push({id: 'common', name: 'Common-tone shift', desc: `Hold ${common.map(p => _ME.noteName(p, b)).join(' & ')} while the harmony slides, great for chromatic-mediant moves.`,
      steps: fin([N(I, 'common tone'), N(IV), N(I)])});
  }
  {
    const dim = _ME.makeChord(R - 1, 'dim7');
    out.push({id: 'dim', name: 'Diminished pivot', desc: `${_ME.chordName(dim, b)} is vii°7 of the new key. Any °7 can resolve to four different keys, which makes it a universal hinge.`,
      steps: fin([N(dim, 'vii°7', 'pivot'), N(I)])});
  }
  if (rel === 1) out.push({id: 'ger', name: 'Augmented-sixth reinterpretation', desc: 'The old key\'s German +6 (on ♭VI) is spelled as the new key\'s V7, a classic enharmonic lift up a semitone.',
    steps: fin([N(_ME.makeChord(a.root + 8, '7'), 'Ger+6 = V7', 'pivot'), N(I)])});
  {
    const n = _ME.makeChord(R + 1, 'maj', {bass: _ME.mod12(R + 5)});
    out.push({id: 'neap', name: 'Neapolitan approach', desc: 'The new key\'s ♭II (as N6) leads darkly into its dominant.', steps: fin([N(n, 'N⁶'), N(V7), N(I)])});
  }
  if (isMinorScale(b.scale)) out.push({id: 'aeolian', name: 'Aeolian cadence', desc: '♭VI and ♭VII of the new minor key rise into its tonic. Epic and modal, with no leading tone.',
    steps: fin([N(_ME.makeChord(R + 8, 'maj7')), N(_ME.makeChord(R + 10, 'maj')), N(I)])});
  else out.push({id: 'backdoor', name: 'Backdoor', desc: 'Minor iv and ♭VII7 of the new key resolve softly into its tonic (no leading tone).',
    steps: fin([N(_ME.makeChord(R + 5, 'm7')), N(_ME.makeChord(R + 10, '7')), N(I)])});
  if (isMinorScale(b.scale) || isMinorScale(a.scale) || [1, 2, 3, 4, 8, 9].includes(rel)) out.push({id: 'direct', name: 'Direct shift', desc: 'No preparation: just go. Works for pop lifts (semitone / whole tone) and mediant jumps.',
    steps: fin([N(I, 'new key')])});
  return out;
}

const Modulation = {isMinorScale, mkKey, keyLabel, sameKey, fifthsPos, fifthsDistance, commonTones, relations, pivotChords, paths, tonicChord};
if (typeof module !== 'undefined') module.exports = Modulation;
