// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* ChordWorks — music theory engine (pure functions, no DOM). */
'use strict';

const SHARPS = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
const FLATS  = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const MAJ = [0,2,4,5,7,9,11];
const ROMAN = ['I','II','III','IV','V','VI','VII'];
const mod12 = n => ((n % 12) + 12) % 12;

/* ---------------------------------------------------------------- scales */
// [id, name, group, intervals, liveName?]
const SCALE_DATA = [
  ['major','Major (Ionian)','Diatonic modes',[0,2,4,5,7,9,11],'Major'],
  ['dorian','Dorian','Diatonic modes',[0,2,3,5,7,9,10],'Dorian'],
  ['phrygian','Phrygian','Diatonic modes',[0,1,3,5,7,8,10],'Phrygian'],
  ['lydian','Lydian','Diatonic modes',[0,2,4,6,7,9,11],'Lydian'],
  ['mixolydian','Mixolydian','Diatonic modes',[0,2,4,5,7,9,10],'Mixolydian'],
  ['minor','Natural Minor (Aeolian)','Diatonic modes',[0,2,3,5,7,8,10],'Minor'],
  ['locrian','Locrian','Diatonic modes',[0,1,3,5,6,8,10],'Locrian'],

  ['harmminor','Harmonic Minor','Harmonic minor modes',[0,2,3,5,7,8,11],'Harmonic Minor'],
  ['locrian6','Locrian ♮6','Harmonic minor modes',[0,1,3,5,6,9,10]],
  ['ionian5','Ionian ♯5','Harmonic minor modes',[0,2,4,5,8,9,11]],
  ['dorian4','Dorian ♯4 (Ukrainian)','Harmonic minor modes',[0,2,3,6,7,9,10],'Dorian #4'],
  ['phrygdom','Phrygian Dominant','Harmonic minor modes',[0,1,4,5,7,8,10],'Phrygian Dominant'],
  ['lydian2','Lydian ♯2','Harmonic minor modes',[0,3,4,6,7,9,11]],
  ['ultralocrian','Ultralocrian','Harmonic minor modes',[0,1,3,4,6,8,9]],

  ['melminor','Melodic Minor','Melodic minor modes',[0,2,3,5,7,9,11],'Melodic Minor'],
  ['dorianb2','Dorian ♭2','Melodic minor modes',[0,1,3,5,7,9,10]],
  ['lydaug','Lydian Augmented','Melodic minor modes',[0,2,4,6,8,9,11],'Lydian Augmented'],
  ['lyddom','Lydian Dominant','Melodic minor modes',[0,2,4,6,7,9,10],'Lydian Dominant'],
  ['mixob6','Mixolydian ♭6','Melodic minor modes',[0,2,4,5,7,8,10]],
  ['locrian2','Locrian ♮2','Melodic minor modes',[0,2,3,5,6,8,10]],
  ['altered','Altered (Super Locrian)','Melodic minor modes',[0,1,3,4,6,8,10],'Super Locrian'],

  ['harmmajor','Harmonic Major','Harmonic major modes',[0,2,4,5,7,8,11],'Harmonic Major'],
  ['dorianb5','Dorian ♭5','Harmonic major modes',[0,2,3,5,6,9,10]],
  ['phrygb4','Phrygian ♭4','Harmonic major modes',[0,1,3,4,7,8,10]],
  ['lydianb3','Lydian ♭3','Harmonic major modes',[0,2,3,6,7,9,11]],
  ['mixob2','Mixolydian ♭2','Harmonic major modes',[0,1,4,5,7,9,10]],
  ['lydaug2','Lydian Augmented ♯2','Harmonic major modes',[0,3,4,6,8,9,11]],
  ['locrianbb7','Locrian ♭♭7','Harmonic major modes',[0,1,3,5,6,8,9]],

  ['dblharm','Double Harmonic (Byzantine)','Double harmonic',[0,1,4,5,7,8,11],'Bhairav'],
  ['lydian26','Lydian ♯2 ♯6','Double harmonic',[0,3,4,6,7,10,11]],
  ['ultraphryg','Ultraphrygian','Double harmonic',[0,1,3,4,7,8,9]],
  ['hungminor','Hungarian Minor','Double harmonic',[0,2,3,6,7,8,11],'Hungarian Minor'],
  ['oriental','Oriental','Double harmonic',[0,1,4,5,6,9,10]],
  ['ionian25','Ionian ♯2 ♯5','Double harmonic',[0,3,4,5,8,9,11]],
  ['locrianbb3','Locrian ♭♭3 ♭♭7','Double harmonic',[0,1,2,5,6,8,9]],

  ['neapmajor','Neapolitan Major','Other heptatonic',[0,1,3,5,7,9,11]],
  ['neapminor','Neapolitan Minor','Other heptatonic',[0,1,3,5,7,8,11]],
  ['hungmajor','Hungarian Major','Other heptatonic',[0,3,4,6,7,9,10]],
  ['enigmatic','Enigmatic','Other heptatonic',[0,1,4,6,8,10,11]],
  ['persian','Persian','Other heptatonic',[0,1,4,5,6,8,11]],
  ['arabian','Arabian (Major Locrian)','Other heptatonic',[0,2,4,5,6,8,10]],
  ['leadingwt','Leading Whole Tone','Other heptatonic',[0,2,4,6,8,10,11]],
  ['purvi','Purvi (raga)','Other heptatonic',[0,1,4,6,7,8,11]],
  ['marwa','Marwa (thaat)','Other heptatonic',[0,1,4,6,7,9,11]],
  ['todi','Todi (raga)','Other heptatonic',[0,1,3,6,7,8,11]],

  ['majpent','Major Pentatonic','Pentatonic',[0,2,4,7,9],'Major Pentatonic'],
  ['minpent','Minor Pentatonic','Pentatonic',[0,3,5,7,10],'Minor Pentatonic'],
  ['egyptian','Egyptian (Suspended)','Pentatonic',[0,2,5,7,10]],
  ['yo','Yo / Ritusen','Pentatonic',[0,2,5,7,9]],
  ['dompent','Dominant Pentatonic','Pentatonic',[0,2,4,7,10]],
  ['hirajoshi','Hirajoshi','Pentatonic',[0,2,3,7,8],'Hirajoshi'],
  ['insen','In-Sen','Pentatonic',[0,1,5,7,10],'In-Sen'],
  ['iwato','Iwato','Pentatonic',[0,1,5,6,10],'Iwato'],
  ['kumoi','Kumoi','Pentatonic',[0,2,3,7,9],'Kumoi'],
  ['pelogsel','Pelog Selisir','Pentatonic',[0,1,3,7,8],'Pelog Selisir'],
  ['pelogtem','Pelog Tembung','Pentatonic',[0,1,5,7,8],'Pelog Tembung'],

  ['blues','Minor Blues','Hexatonic',[0,3,5,6,7,10],'Minor Blues'],
  ['majblues','Major Blues','Hexatonic',[0,2,3,4,7,9]],
  ['wholetone','Whole Tone','Hexatonic',[0,2,4,6,8,10],'Whole Tone'],
  ['augmented','Augmented','Hexatonic',[0,3,4,7,8,11]],
  ['prometheus','Prometheus','Hexatonic',[0,2,4,6,9,10]],
  ['tritone','Tritone','Hexatonic',[0,1,4,6,7,10]],
  ['messiaen5','Messiaen Mode 5','Hexatonic',[0,1,5,6,7,11],'Messiaen 5'],

  ['dimhw','Diminished (Half-Whole)','Octatonic & more',[0,1,3,4,6,7,9,10],'Half-whole Dim.'],
  ['dimwh','Diminished (Whole-Half)','Octatonic & more',[0,2,3,5,6,8,9,11],'Whole-half Dim.'],
  ['bebopdom','Bebop Dominant','Octatonic & more',[0,2,4,5,7,9,10,11]],
  ['bebopmaj','Bebop Major','Octatonic & more',[0,2,4,5,7,8,9,11]],
  ['bebopdor','Bebop Dorian','Octatonic & more',[0,2,3,4,5,7,9,10]],
  ['bebopmelmin','Bebop Melodic Minor','Octatonic & more',[0,2,3,5,7,8,9,11]],
  ['spanish8','Spanish 8-Tone','Octatonic & more',[0,1,3,4,5,6,8,10],'8-Tone Spanish'],
  ['messiaen3','Messiaen Mode 3','Octatonic & more',[0,2,3,4,6,7,8,10,11],'Messiaen 3'],
  ['messiaen4','Messiaen Mode 4','Octatonic & more',[0,1,2,5,6,7,8,11],'Messiaen 4'],
  ['messiaen6','Messiaen Mode 6','Octatonic & more',[0,2,4,5,6,8,10,11],'Messiaen 6'],
  ['messiaen7','Messiaen Mode 7','Octatonic & more',[0,1,2,3,5,6,7,8,9,11],'Messiaen 7'],
  ['chromatic','Chromatic','Octatonic & more',[0,1,2,3,4,5,6,7,8,9,10,11]],
];
const SCALES = SCALE_DATA.map(([id,name,group,iv,live]) => ({id,name,group,iv,live:live||null}));
const SCALE_BY_ID = Object.assign(Object.create(null), Object.fromEntries(SCALES.map(s => [s.id, s])));   // no inherited keys: an id like 'constructor' is unknown

/* ----------------------------------------------------------- chord types */
// [id, symbol, roman-suffix, tier(1 basic .. 5 exotic), intervals, long name]
const TYPE_DATA = [
  ['maj','','',1,[0,4,7],'Major'],
  ['m','m','',1,[0,3,7],'Minor'],
  ['dim','°','°',1,[0,3,6],'Diminished'],
  ['aug','+','+',2,[0,4,8],'Augmented'],
  ['sus2','sus2','sus2',2,[0,2,7],'Suspended 2nd'],
  ['sus4','sus4','sus4',2,[0,5,7],'Suspended 4th'],
  ['5','5','5',3,[0,7],'Power chord'],
  ['6','6','6',2,[0,4,7,9],'Major 6th'],
  ['m6','m6','6',2,[0,3,7,9],'Minor 6th'],
  ['maj7','maj7','maj7',2,[0,4,7,11],'Major 7th'],
  ['7','7','7',2,[0,4,7,10],'Dominant 7th'],
  ['m7','m7','7',2,[0,3,7,10],'Minor 7th'],
  ['m7b5','m7♭5','ø7',2,[0,3,6,10],'Half-diminished 7th'],
  ['dim7','°7','°7',2,[0,3,6,9],'Diminished 7th'],
  ['add9','add9','add9',2,[0,4,7,14],'Major add 9'],
  ['madd9','m(add9)','(add9)',2,[0,3,7,14],'Minor add 9'],
  ['mMaj7','m(maj7)','(maj7)',3,[0,3,7,11],'Minor-major 7th'],
  ['7sus4','7sus4','7sus4',3,[0,5,7,10],'Dominant 7th sus4'],
  ['7sus2','7sus2','7sus2',3,[0,2,7,10],'Dominant 7th sus2'],
  ['maj7sus2','maj7sus2','maj7sus2',3,[0,2,7,11],'Major 7th sus2'],
  ['sus24','sus2/4','sus2/4',3,[0,2,5,7],'Suspended 2nd + 4th'],
  ['69','6/9','6/9',3,[0,4,7,9,14],'Major 6/9'],
  ['m69','m6/9','6/9',3,[0,3,7,9,14],'Minor 6/9'],
  ['add11','add11','add11',5,[0,4,7,17],'Major add 11'],
  ['madd11','m(add11)','(add11)',3,[0,3,7,17],'Minor add 11'],
  ['maj9','maj9','maj9',3,[0,4,7,11,14],'Major 9th'],
  ['9','9','9',3,[0,4,7,10,14],'Dominant 9th'],
  ['m9','m9','9',3,[0,3,7,10,14],'Minor 9th'],
  ['9sus4','9sus4','9sus4',3,[0,5,7,10,14],'Dominant 9th sus4 (a.k.a. 11)'],
  ['maj7#5','maj7♯5','+maj7',3,[0,4,8,11],'Augmented major 7th'],
  ['7#5','7♯5','+7',3,[0,4,8,10],'Augmented 7th'],
  ['7b5','7♭5','7♭5',3,[0,4,6,10],'Dominant 7th ♭5'],
  ['b5','(♭5)','(♭5)',3,[0,4,6],'Major ♭5'],
  ['maj7b5','maj7♭5','maj7♭5',4,[0,4,6,11],'Major 7th ♭5'],
  ['maj7sus4','maj7sus4','maj7sus4',4,[0,5,7,11],'Major 7th sus4'],
  ['dimMaj7','°(maj7)','°(maj7)',4,[0,3,6,11],'Diminished major 7th'],
  ['mMaj9','m(maj9)','(maj9)',4,[0,3,7,11,14],'Minor-major 9th'],
  ['m7b9','m7♭9','7♭9',4,[0,3,7,10,13],'Minor 7th ♭9 (Phrygian)'],
  ['m9b5','m9♭5','ø9',4,[0,3,6,10,14],'Half-diminished 9th'],
  ['m7b5b9','m7♭5♭9','ø7♭9',4,[0,3,6,10,13],'Half-diminished ♭9 (Locrian)'],
  ['7b9','7♭9','7♭9',4,[0,4,7,10,13],'Dominant 7th ♭9'],
  ['7#9','7♯9','7♯9',4,[0,4,7,10,15],'Dominant 7th ♯9 ("Hendrix")'],
  ['7b13','7♭13','7♭13',4,[0,4,7,10,20],'Dominant 7th ♭13'],
  ['7#11','7♯11','7♯11',4,[0,4,7,10,18],'Lydian dominant 7th'],
  ['maj7#11','maj7♯11','maj7♯11',4,[0,4,7,11,18],'Lydian major 7th'],
  ['m11','m11','11',4,[0,3,7,10,14,17],'Minor 11th'],
  ['maj9#11','maj9♯11','maj9♯11',4,[0,4,7,11,14,18],'Lydian major 9th'],
  ['9#11','9♯11','9♯11',4,[0,4,7,10,14,18],'Lydian dominant 9th'],
  ['13','13','13',4,[0,4,7,10,14,21],'Dominant 13th'],
  ['maj13','maj13','maj13',4,[0,4,7,11,14,21],'Major 13th'],
  ['m13','m13','13',4,[0,3,7,10,14,21],'Minor 13th'],
  ['13sus4','13sus4','13sus4',4,[0,5,7,10,14,21],'Dominant 13th sus4'],
  ['q3',' 4ths','q',4,[0,5,10],'Quartal (3 fourths)'],
  ['q4',' 4ths×4','q4',4,[0,5,10,15],'Quartal (4 notes)'],
  ['m11b5','m11♭5','ø11',5,[0,3,6,10,14,17],'Half-diminished 11th'],
  ['13b9','13♭9','13♭9',5,[0,4,7,10,13,21],'Dominant 13th ♭9'],
  ['13#11','13♯11','13♯11',5,[0,4,7,10,14,18,21],'Lydian dominant 13th'],
  ['maj13#11','maj13♯11','maj13♯11',5,[0,4,7,11,14,18,21],'Lydian major 13th'],
  ['7b9b13','7♭9♭13','7♭9♭13',5,[0,4,7,10,13,20],'Phrygian dominant 7th'],
  ['7#9b13','7♯9♭13','7♯9♭13',5,[0,4,10,15,20],'Altered 7th (♯9 ♭13)'],
  ['7alt','7alt','7alt',5,[0,4,10,13,15,20],'Altered dominant'],
  ['q5',' 4ths×5','q5',5,[0,5,10,15,20],'Quartal (5 notes)'],
  ['sowhat',' So What',' sowhat',5,[0,5,10,15,19],'"So What" voicing (4ths + 3rd)'],
  ['f4',' 5ths×4','⁵⁴',5,[0,7,14,21],'Quintal (4 notes)'],
  ['mystic','Mystic','mystic',5,[0,6,10,16,21,26],'Scriabin "Mystic" chord'],
  ['7susb9','7sus♭9','7sus♭9',5,[0,5,7,10,13],'Phrygian sus dominant'],
  ['7#5#9','7♯5♯9','+7♯9',5,[0,4,8,10,15],'Altered 7th (♯5 ♯9)'],
  ['7b5b9','7♭5♭9','7♭5♭9',5,[0,4,6,10,13],'Altered 7th (♭5 ♭9)'],
  ['mb6','m(♭6)','(♭6)',4,[0,3,7,8],'Minor add ♭6'],
  ['maj7#9','maj7♯9','maj7♯9',5,[0,4,7,11,15],'Major 7th ♯9'],
  ['69#11','6/9♯11','6/9♯11',4,[0,4,7,9,14,18],'Lydian 6/9'],
];
const TYPES = TYPE_DATA.map(([id,sym,rn,tier,iv,name],order) => {
  const s = new Set(iv.map(mod12));
  let fam = 'sus';
  if (s.has(3) && s.has(6) && !s.has(7) && !s.has(4)) fam = 'dim';
  else if (s.has(4) && s.has(10)) fam = 'dom';
  else if (s.has(4) && s.has(8) && !s.has(7)) fam = 'aug';
  else if (s.has(4)) fam = 'maj';
  else if (s.has(3)) fam = 'min';
  const lower = s.has(3) && !s.has(4);
  return {id,sym,rn,tier,iv,name,order,fam,lower,size:iv.length,pcKey:[...s].sort((a,b)=>a-b).join(',')};
});
const TYPE_BY_ID = Object.assign(Object.create(null), Object.fromEntries(TYPES.map(t => [t.id, t])));

/* ------------------------------------------------------------ chord basics */
function makeChord(root, t, extra) { return Object.assign({root: mod12(root), t}, extra || {}); }
function typeOf(ch) { return TYPE_BY_ID[ch.t]; }
function chordPcs(ch) { return [...new Set(chordIv(ch).map(i => mod12(ch.root + i)))]; }
function chordKey(ch) { return ch.root + ':' + ch.t + (ch.bass != null ? '/' + ch.bass : ''); }

const LETTERS = ['C','D','E','F','G','A','B'], LETTER_PC = [0,2,4,5,7,9,11];
const _spellCache = {};
function accStr(a) { return a === 0 ? '' : a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a); }
// Build a pc → note-name map for the key (one letter per degree for 7-note scales).
function spellMap(key) {
  const ck = key.root + ':' + key.scale.id + ':' + (key.accidentals || 'auto');
  if (_spellCache[ck]) return _spellCache[ck];
  const pcs = key.scale.iv.map(i => mod12(key.root + i));
  let map = null, pref = 'flat';
  if (key.accidentals === 'sharp' || key.accidentals === 'flat') pref = key.accidentals;
  else if (pcs.length === 7) {
    let best = null;
    for (const rn of [...new Set([SHARPS[key.root], FLATS[key.root]])]) {
      const L0 = LETTERS.indexOf(rn[0]);
      let cost = 0; const names = {};
      pcs.forEach((pc, i) => {
        const li = (L0 + i) % 7;
        let a = mod12(pc - LETTER_PC[li]); if (a > 6) a -= 12;
        cost += Math.abs(a) + (Math.abs(a) >= 2 ? 6 : 0);
        names[pc] = LETTERS[li] + accStr(a);
      });
      if (!best || cost < best.cost) best = {cost, names};
    }
    map = best.names;
    const v = Object.values(map).join('');
    pref = v.includes('♯') && !v.includes('♭') ? 'sharp' : 'flat';
  } else {
    const minorish = key.scale.iv.includes(3) && !key.scale.iv.includes(4);
    const ref = minorish ? mod12(key.root + 3) : key.root;
    pref = [7,2,9,4,11].includes(ref) ? 'sharp' : 'flat';
  }
  const base = pref === 'sharp' ? SHARPS : FLATS;
  const out = base.slice();
  if (!key.accidentals || key.accidentals === 'auto') {
    // chromatic notes: spell by their roman degree over the tonic's letter (♭II ♭III ♯IV ♭VI ♭VII, III, VI, VII)
    const rootName = map ? map[key.root] : base[key.root];
    const L0 = LETTERS.indexOf(rootName[0]);
    for (let rel = 1; rel < 12; rel++) {
      const pc = mod12(key.root + rel);
      let d = MAJ.indexOf(rel);
      if (d < 0) d = rel === 6 ? 3 : MAJ.indexOf(rel + 1);
      const li = (L0 + d) % 7;
      let a = mod12(pc - LETTER_PC[li]); if (a > 6) a -= 12;
      if (Math.abs(a) <= 1) out[pc] = LETTERS[li] + accStr(a);
    }
    if (map) for (const pc in map) out[pc] = map[pc];
  }
  return (_spellCache[ck] = out);
}
function noteName(pc, key) { return key ? spellMap(key)[mod12(pc)] : SHARPS[mod12(pc)]; }
function spellBy(pc, ref, off, key) {
  const rn = noteName(ref, key);
  const li = (LETTERS.indexOf(rn[0]) + off + 70) % 7;
  let a = mod12(pc - LETTER_PC[li]); if (a > 6) a -= 12;
  return Math.abs(a) <= 2 ? LETTERS[li] + accStr(a) : noteName(pc, key);
}
/* Chord tones are written by their letter distance from the root: the 3rd on the 3rd letter, the 5th on the 5th, the 7th on the 7th,
   9 / 11 / 13 on the 2nd / 4th / 6th (D♭°7 = D♭ F♭ A♭♭ C♭♭, F♯7♯9 has G♯♯). Double accidentals are written ♭♭ and ♯♯, with the two
   signs every font here has. toneStep: letter steps above the root for a tone iv half steps above it, in the chord whose tones are s.
   Without a perfect 5th, 6 half steps are a ♭5 and 8 are a ♯5, except in the chord kinds (id) whose name says otherwise:
   ♭13 in 7♯9♭13, 7alt and the stacks of 4ths, ♯4 in the Mystic chord. */
function toneStep(s, iv, id) {
  return iv === 6 ? (s.has(7) || id === 'mystic' ? 3 : 4) : iv === 8 ? (s.has(7) || /b13|alt|^q\d/.test(id || '') ? 5 : 4) : iv === 9 ? (s.has(6) && s.has(3) && !s.has(10) ? 6 : 5) : iv === 3 ? (s.has(4) ? 1 : 2) : [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6][iv];
}
const _letterAcc = (pc, li) => { let a = mod12(pc - LETTER_PC[li]); if (a > 6) a -= 12; return a; };
// the most accidentals any tone of the chord needs when its root is written rn
function _spellWorst(ch, rn) {
  const L0 = LETTERS.indexOf(rn[0]), s = new Set(chordIv(ch).map(mod12)); let w = 0;
  s.forEach(iv => { w = Math.max(w, Math.abs(_letterAcc(ch.root + iv, (L0 + toneStep(s, iv, ch.t)) % 7))); });
  return w;
}
function rootName0(ch, key) {
  if (ch.sp) return spellBy(ch.root, ch.sp[0], ch.sp[1], key);
  const rel = mod12(ch.root - key.root), t = TYPE_BY_ID[ch.t];
  if (rel === 6 && t && t.fam !== 'dim' && t.fam !== 'min' && !key.scale.iv.includes(6)) return spellBy(ch.root, key.root, 4, key);
  // chromatic diminished chords act as leading-tone chords: spell as a raised note (C♯°7 → D, not D♭°7)
  if (t && t.fam === 'dim' && !key.scale.iv.includes(rel) && [1, 3, 6, 8, 10].includes(rel)) return spellBy(ch.root, mod12(ch.root + 1), -1, key);
  return noteName(ch.root, key);
}
/* The root as the key writes it (its own letters; flat roots in flat keys), with two exceptions where it takes its other name:
   a root never carries a double accidental itself (♭V of A♭ major is D, not E♭♭), and no chord tone is ever written with three
   accidentals (C♭°7 → B°7, E♯7♯9 → F7♯9). A root that is a plain letter never needs either. */
function rootName(ch, key) {
  const rn = rootName0(ch, key), dbl = rn.length > 2, typed = !ch.poly && !!TYPE_BY_ID[ch.t];
  if (ch.sp || rn.length < 2 || (!dbl && (!typed || _spellWorst(ch, rn) <= 2))) return rn;
  const home = noteName(ch.root, key); let best = dbl ? null : rn, worst = dbl ? 99 : _spellWorst(ch, rn);
  for (let li = 0; li < 7; li++) { const a = _letterAcc(ch.root, li), n = LETTERS[li] + accStr(a); if (Math.abs(a) > 1 || n === rn) continue;
    const w = typed ? _spellWorst(ch, n) : 0; if (w < worst || (w === worst && n === home && best !== rn)) { worst = w; best = n; } }
  return best || rn;
}
// a chord tone spelled from the chord's own root (E7 has G♯, not A♭); other notes are spelled by the key
function toneName(ch, pc, key) {
  pc = mod12(pc); const iv = mod12(pc - ch.root), s = new Set(chordIv(ch).map(mod12));
  if (ch.poly || !s.has(iv)) return noteName(pc, key);
  const li = (LETTERS.indexOf(rootName(ch, key)[0]) + toneStep(s, iv, ch.t)) % 7, a = _letterAcc(pc, li);
  return Math.abs(a) <= 2 ? LETTERS[li] + accStr(a) : noteName(pc, key);
}
function chordName(ch, key) {
  const t = typeOf(ch);
  const rn = rootName(ch, key);
  let n = rn + t.sym;
  if (ch.bass != null && ch.bass !== ch.root) {
    // spell the bass as a chord tone of this root (E7/G♯, not E7/A♭); a bass that is no chord tone by its plain distance from the root
    const iv = mod12(ch.bass - ch.root), s = new Set(chordIv(ch).map(mod12));
    let off = s.has(iv) && !ch.poly ? toneStep(s, iv, ch.t) : [0,1,1,2,2,3,3,4,5,5,6,6][iv];
    if (iv === 6 && t.fam === 'dim') off = 4;   // °/♭5 in the bass: B°/F, not B°/E♯
    const li = (LETTERS.indexOf(rn[0]) + off) % 7, a = _letterAcc(ch.bass, li);
    n += '/' + (Math.abs(a) <= (s.has(iv) ? 2 : 1) ? LETTERS[li] + accStr(a) : noteName(ch.bass, key));
  }
  return n;
}
function romanBase(rel, preferFlat5) {
  const d = MAJ.indexOf(rel);
  if (d >= 0) return ROMAN[d];
  if (rel === 6) return preferFlat5 ? '♭V' : '♯IV';
  return '♭' + ROMAN[MAJ.indexOf(rel + 1)];
}
function roman(ch, key) {
  if (ch.fnKey === key.root + ':' + key.scale.id && ch.fn) return ch.fn;
  const t = typeOf(ch);
  const rel = mod12(ch.root - key.root);
  const i6 = rel === 6 && key.scale.iv.length === 7 ? key.scale.iv.indexOf(6) : -1;   // the scale's own ♯4 (4th letter) or ♭5 (5th letter) keeps its side
  let base = romanBase(rel, i6 >= 0 ? i6 === 4 : (t.fam !== 'dim' && t.fam !== 'min'));
  // chromatic diminished chords lead upward: ♯i°7, ♯ii°7, ♯iv°7, ♯v°7 (not ♭ii°7…)
  if (t.fam === 'dim' && !key.scale.iv.includes(rel) && [1, 3, 6, 8, 10].includes(rel)) base = '♯' + ROMAN[MAJ.indexOf(rel - 1)];
  if (t.lower || t.fam === 'dim') base = base.toLowerCase();
  let r = base + t.rn;
  if (ch.bass != null && ch.bass !== ch.root) {
    // show the bass as a note name (V/B), so it can't be mistaken for a secondary chord (V/vii)
    const nm = chordName(ch, key); r += '/' + nm.slice(nm.lastIndexOf('/') + 1);
  }
  return r;
}
// Harmonic function guess from root position relative to the tonic.
function harmonicFunction(ch, key) {
  const rel = mod12(ch.root - key.root);
  const t = typeOf(ch);
  if (t.fam === 'dom' && rel !== 7) return 'D';
  if ([0,3,4,8,9].includes(rel)) return 'T';
  if ([2,5,1,6].includes(rel)) return 'S';
  return 'D';
}
const FN_NAMES = {T:'Tonic', S:'Predominant', D:'Dominant'};

function intervalLabel(semi) {
  return ({0:'1',1:'♭9',2:'9',3:'♭3',4:'3',5:'11',6:'♯11/♭5',7:'5',8:'♭13/♯5',9:'13/6',10:'♭7',11:'7'})[mod12(semi)];
}
function intervalLabelIn(t, semi) {
  // chord-aware interval labels
  const m = mod12(semi);
  if (semi < 12) return ({0:'R',1:'♭2',2:'2',3:'♭3',4:'3',5:'4',6:t.fam==='dim'||(t.iv.includes(6)&&!t.iv.includes(7)&&t.id!=='mystic')?'♭5':'♯4',7:'5',8:t.fam==='aug'||(t.iv.includes(8)&&!t.iv.includes(7))?'♯5':'♭6',9:t.id==='dim7'?'°7':'6',10:'♭7',11:'7'})[m];
  return ({1:'♭9',2:'9',3:t.iv.some(i => mod12(i) === 4) ? '♯9' : '♭3',5:'11',6:'♯11',8:'♭13',9:'13'})[m] || intervalLabel(semi);
}

/* --------------------------------------------------------- identification */
const TYPES_BY_PCKEY = {};
for (const t of TYPES) (TYPES_BY_PCKEY[t.pcKey] = TYPES_BY_PCKEY[t.pcKey] || []).push(t);
// Find chord type with given root containing exactly pcs.
function identify(pcs, root) {
  const rel = [...new Set(pcs.map(p => mod12(p - root)))].sort((a,b)=>a-b).join(',');
  const c = TYPES_BY_PCKEY[rel];
  return c ? c[0] : null;
}

/* ---------------------------------------------------------- scale helpers */
function scalePcs(key) { return key.scale.iv.map(i => mod12(key.root + i)); }
function inScale(ch, key) { const s = new Set(scalePcs(key)); return chordPcs(ch).every(p => s.has(p)); }
function outsideCount(ch, key) { const s = new Set(scalePcs(key)); return chordPcs(ch).filter(p => !s.has(p)).length; }

function passes(t, f) {
  if (!f) return true;
  if (f.size && f.size !== 'all' && t.size !== +f.size) return false;
  if (f.size === 'all' && t.size < 3 && (f.cx || 5) < 2) return false;
  if (f.cx && t.tier > f.cx) return false;
  return true;
}

// Tertian (or other) stack from a scale degree. step = scale steps between notes (2 = thirds).
function stackFrom(scale, deg, n, step) {
  const L = scale.iv.length, out = [];
  for (let i = 0; i < n; i++) {
    const idx = deg + i * step;
    out.push(scale.iv[idx % L] + 12 * Math.floor(idx / L));
  }
  return out; // semitones from key root (ascending)
}

/* ---------------------------------------------------------- categories */
function diatonic(key, f) {
  const set = new Set(scalePcs(key));
  return key.scale.iv.map((iv, deg) => {
    const root = mod12(key.root + iv);
    const chords = TYPES.filter(t => passes(t, f) && t.iv.every(i => set.has(mod12(root + i))))
      .sort((a,b) => a.tier - b.tier || a.size - b.size || (COMMON[b.id] || 0) - (COMMON[a.id] || 0) || a.order - b.order)
      .map(t => makeChord(root, t.id, {cat:'diatonic'}));
    // the "home" chord of the degree: stacked thirds triad when heptatonic
    let home = null;
    if (key.scale.iv.length === 7) {
      const st = stackFrom(key.scale, deg, 3, 2);
      const t = identify(st.map(x => key.root + x), root);
      if (t) home = makeChord(root, t.id);
    }
    return {deg, root, chords, home};
  });
}

function stacked(key, step, nList) {
  const L = key.scale.iv.length;
  return key.scale.iv.map((iv, deg) => {
    const root = mod12(key.root + iv);
    const rows = nList.map(n => {
      if (n > L) return null;
      const st = stackFrom(key.scale, deg, n, step).map(x => x - iv);
      const pcs = st.map(x => mod12(root + x));
      let t = identify(pcs, root);
      if (t) return makeChord(root, t.id, {cat:'stacked', voicing: st});
      // try other roots → slash chord
      for (const p of pcs) {
        const t2 = identify(pcs, p);
        if (t2) return makeChord(p, t2.id, {cat:'stacked', bass: root, voicing: st.map(x=>x + mod12(root - p))});
      }
      return makeChord(root, 'custom', {cat:'stacked', custom: st, voicing: st, stk: step});
    });
    return {deg, root, rows};
  });
}

const PARALLEL = ['major','minor','harmminor','mixolydian','dorian','melminor','harmmajor','lydian','phrygian','locrian'];
const LOAN_RARITY = {major:1, minor:1, harmminor:1, mixolydian:1.2, dorian:1.3, melminor:1.4, harmmajor:1.5, lydian:1.8, phrygian:2, locrian:2.6};
function borrowed(key, f) {
  const seen = new Set(), groups = [];
  for (const sid of PARALLEL) {
    if (sid === key.scale.id) continue;
    const sc = SCALE_BY_ID[sid];
    const set = new Set(sc.iv.map(i => mod12(key.root + i)));
    const chords = [];
    sc.iv.forEach((iv, deg) => {
      const root = mod12(key.root + iv);
      for (const n of [3,4,5]) {
        const st = stackFrom(sc, deg, n, 2);
        const t = identify(st.map(x => key.root + x), root);
        if (!t || !passes(t, f)) continue;
        const ch = makeChord(root, t.id, {cat:'borrowed', src: sc.name, rare: LOAN_RARITY[sid]});
        if (inScale(ch, key)) continue;
        const k = chordKey(ch);
        if (seen.has(k)) continue;
        seen.add(k); chords.push(ch);
      }
      // sus & add colours from that mode as well
      for (const tid of ['sus4','sus2','add9','madd9','6','m6']) {
        const t = TYPE_BY_ID[tid];
        if (!passes(t, f) || (f && f.cx < 3)) continue;
        if (!t.iv.every(i => set.has(mod12(root + i)))) continue;
        const ch = makeChord(root, tid, {cat:'borrowed', src: sc.name});
        if (inScale(ch, key) || seen.has(chordKey(ch))) continue;
        seen.add(chordKey(ch)); chords.push(ch);
      }
    });
    if (chords.length) groups.push({title: 'from ' + sc.name, chords});
  }
  return groups;
}

function withFn(ch, key, fn) { ch.fn = fn; ch.fnKey = key.root + ':' + key.scale.id; return ch; }

function secondary(key, f) {
  const groups = [];
  const dia = diatonic(key, {size:3, cx:1});
  const targets = dia.filter(d => {
    const rel = mod12(d.root - key.root);
    return rel !== 0 && d.chords.some(c => c.t === 'maj' || c.t === 'm');
  });
  for (const d of targets) {
    const tgt = d.chords.find(c => c.t === 'maj' || c.t === 'm');
    const minT = tgt.t === 'm';
    const dom = minT ? [['maj','V'],['7','V7'],['7b9','V7♭9'],['7b13','V7♭13'],['7alt','V7alt'],['7sus4','V7sus4']]
                     : [['maj','V'],['7','V7'],['9','V9'],['13','V13'],['7sus4','V7sus4'],['7b9','V7♭9']];
    const lead = minT ? [['dim','vii°'],['dim7','vii°7']] : [['dim','vii°'],['dim7','vii°7'],['m7b5','viiø7']];
    const twofive = minT ? [['m7b5','iiø7']] : [['m7','ii7']];
    const tname = roman(tgt, key);
    const chords = [];
    for (const [tid, lab] of dom) if (passes(TYPE_BY_ID[tid], f)) {
      const c = makeChord(d.root + 7, tid, {cat:'secondary', src:'→ ' + tname, target: d.root, sp:[d.root, 4]});
      if (!inScale(c, key)) chords.push(withFn(c, key, lab + '/' + tname));
    }
    for (const [tid, lab] of lead) if (passes(TYPE_BY_ID[tid], f)) {
      const c = makeChord(d.root - 1, tid, {cat:'secondary', src:'→ ' + tname, target: d.root, sp:[d.root, -1]});
      if (!inScale(c, key)) chords.push(withFn(c, key, lab + '/' + tname));
    }
    for (const [tid, lab] of twofive) if (passes(TYPE_BY_ID[tid], f)) {
      const c = makeChord(d.root + 2, tid, {cat:'secondary', src:'→ ' + tname, target: d.root, sp:[d.root, 1]});
      if (!inScale(c, key)) chords.push(withFn(c, key, lab + '/' + tname));
    }
    if (chords.length) groups.push({title: 'Tonicize ' + tname + ' (' + noteName(d.root, key) + ')', chords});
  }
  return groups;
}

function substitutions(key, f) {
  const groups = [], R = key.root;
  const add = (arr, root, tid, fn, extra) => {
    if (!passes(TYPE_BY_ID[tid], f)) return;
    arr.push(withFn(makeChord(R + root, tid, Object.assign({cat:'subs'}, extra || {})), key, fn));
  };
  // Tritone substitutions for every diatonic target
  const tri = [];
  for (const col of diatonic(key, {size:3, cx:1})) {
    const home = col.home || col.chords[0];
    if (!home || typeOf(home).fam === 'dim') continue;
    const tn = roman(home, key), iv = mod12(col.root - R);
    for (const [tid, lab] of [['7','subV7'],['9','subV9'],['7#11','subV7♯11'],['13','subV13']])
      add(tri, iv + 1, tid, lab + '/' + tn, {src:'resolves ↓½ to ' + noteName(R + iv, key), target: mod12(R + iv), sp:[col.root, 1]});
  }
  groups.push({title:'Tritone substitutes (resolve down a half step)', chords: tri});
  const cls = [];
  add(cls, 1, 'maj', 'N (♭II)', {src:'Neapolitan → V'});
  add(cls, 1, 'maj7', '♭IImaj7', {src:'Neapolitan colour'});
  cls.push(withFn(makeChord(R + 1, 'maj', {bass: mod12(R + 5), cat:'subs', src:'Neapolitan 6th → V'}), key, 'N⁶'));
  add(cls, 8, '7', 'Ger+6', {src:'German augmented 6th → V'});
  add(cls, 8, '7b5', 'Fr+6', {src:'French augmented 6th → V'});
  cls.push(withFn(makeChord(R + 8, 'maj', {cat:'subs', src:'Italian aug. 6th → V (no 5th)', custom: [0,4,10]}), key, 'It+6'));
  add(cls, 10, '7', '♭VII7', {src:'Backdoor dominant → I'});
  add(cls, 10, '9', '♭VII9', {src:'Backdoor dominant → I'});
  add(cls, 5, 'm6', 'iv6', {src:'Minor plagal → I'});
  add(cls, 5, 'm', 'iv', {src:'Minor plagal → I'});
  cls.push(withFn(makeChord(R + 5, 'maj', {bass: mod12(R + 7), cat:'subs', src:'Soul/gospel dominant'}), key, 'IV/V'));
  cls.push(withFn(makeChord(R + 10, 'maj', {bass: mod12(R + 0), cat:'subs', src:'Mixolydian pedal'}), key, '♭VII/I'));
  cls.push(withFn(makeChord(R + 2, 'm7', {bass: mod12(R + 7), cat:'subs', src:'Sus dominant (ii/V)'}), key, 'ii7/V'));
  add(cls, 7, '7sus4', 'V7sus4', {src:'Suspended dominant'});
  if (key.scale.iv.includes(3) && !key.scale.iv.includes(4)) add(cls, 0, 'maj', 'I (Picardy)', {src:'Picardy third'});
  add(cls, 2, 'maj', 'II (Lydian)', {src:'Lydian II'});
  add(cls, 2, '7', 'V7/V', {src:'Double dominant'});
  groups.push({title:'Classical & jazz substitutes', chords: cls.filter(c => passes(typeOf(c), f) && !(c.custom && f && f.size && f.size !== 'all' && +f.size !== 3))});
  return groups.filter(g => g.chords.length);
}

function chromatic(key, f) {
  const groups = [], R = key.root;
  const minor = key.scale.iv.includes(3) && !key.scale.iv.includes(4);
  const mk = (rel, tid, fn, src, sp) => passes(TYPE_BY_ID[tid], f) ? withFn(makeChord(R + rel, tid, Object.assign({cat:'chromatic', src}, sp ? {sp} : {})), key, fn) : null;
  const med = (minor ? [
    mk(4,'maj','III','hexatonic pole of i'), mk(9,'maj','VI','chromatic mediant'),
    mk(3,'m','♭iii','chromatic mediant'), mk(8,'m','♭vi','chromatic mediant'),
    mk(4,'m','iii','chromatic mediant'), mk(9,'m','vi','chromatic mediant'),
    mk(4,'7','III7','mediant dominant'), mk(9,'7','VI7','mediant dominant'),
  ] : [
    mk(3,'maj','♭III','chromatic mediant'), mk(4,'maj','III','chromatic mediant'),
    mk(8,'maj','♭VI','chromatic mediant'), mk(9,'maj','VI','chromatic mediant'),
    mk(3,'m','♭iii','double-chromatic mediant'), mk(8,'m','♭vi','hexatonic pole of I'),
    mk(3,'maj7','♭IIImaj7','mediant colour'), mk(8,'maj7','♭VImaj7','mediant colour'),
    mk(4,'7','III7','mediant dominant'), mk(9,'7','VI7','mediant dominant'),
  ]).filter(c => c && !inScale(c, key));
  groups.push({title:'Chromatic mediants (film / cinematic)', chords: med});
  const pas = (minor ? [
    mk(6,'dim7','♯iv°7','passing → V', [mod12(R+7), -1]), mk(11,'dim7','vii°7','leading-tone dim', [R, -1]),
    mk(0,'dim7','ct°7','common-tone dim → i'), mk(3,'dim7','♭iii°7','descending passing dim'),
  ] : [
    mk(1,'dim7','♯i°7','passing → ii', [mod12(R+2), -1]), mk(3,'dim7','♯ii°7','passing → iii', [mod12(R+4), -1]),
    mk(6,'dim7','♯iv°7','passing → V', [mod12(R+7), -1]), mk(8,'dim7','♯v°7','passing → vi', [mod12(R+9), -1]),
    mk(0,'dim7','ct°7','common-tone dim → I'), mk(3,'dim7','♭iii°7','descending passing dim', [R, 2]),
  ]).filter(c => c && !inScale(c, key));
  groups.push({title:'Passing diminished', chords: pas});
  const aug = [mk(0,'aug','I+','augmented tonic'), mk(7,'aug','V+','augmented dominant'), mk(7,'7#5','V+7','augmented dominant')]
    .filter(c => c && !inScale(c, key));
  groups.push({title:'Augmented colours', chords: aug});
  const far = [mk(6,'maj','♭V','tritone key'), mk(1,'m','♭ii','dark'), mk(11,'maj','VII','bright, distant'),
    mk(6,'maj7','♭Vmaj7','tritone key'), mk(1,'maj7#11','♭IImaj7♯11','Lydian Neapolitan'), mk(11,'m','vii','distant minor')]
    .filter(c => c && !inScale(c, key));
  groups.push({title:'Distant relations', chords: far});
  const plan = [];
  for (let rel = 0; rel < 12; rel++) for (const tid of ['maj','m','maj7','m7','sus2','add9','m9','maj9']) {
    const c = mk(rel, tid, null, 'planing');
    if (c) { delete c.fn; if (!inScale(c, key)) plan.push(c); }
  }
  groups.push({title:'Planing / any root (non-diatonic)', chords: plan});
  return groups.filter(g => g.chords.length);
}

function exotic(key, f) {
  const groups = [];
  const ids = ['q3','q4','q5','sowhat','f4','7susb9','7#5#9','7b5b9','maj7#9','69#11','mystic','7alt','7#9b13','7b9b13','13#11','maj13#11','13b9','m11b5','maj7#5','dimMaj7','mMaj9','maj7#11','sus24'];
  key.scale.iv.forEach((iv, deg) => {
    const root = mod12(key.root + iv);
    const chords = ids.map(id => TYPE_BY_ID[id]).filter(t => !f || !f.size || f.size === 'all' || t.size === +f.size)
      .map(t => makeChord(root, t.id, {cat:'exotic'}));
    groups.push({title: (romanBase(mod12(iv))) + ' — ' + noteName(root, key), chords});
  });
  // polychords (upper-structure triads) over the dominant & tonic
  const poly = [];
  const R = key.root;
  for (const [up, q, lab] of [[2,'maj','II/V7 (9 ♯11 13)'],[8,'maj','♭VI/V7 (♯9 ♭13)'],[9,'maj','VI/V7 (13 ♭9)'],[3,'maj','♭III/V7 (♯9)'],[6,'maj','♭V/V7 (Petrushka)']]) {
    poly.push(withFn(makeChord(R + 7, 'poly', {cat:'exotic', src:'upper structure', poly:{lower:'7', upRel:up, upType:q}}), key, lab));
  }
  for (const [up, q, lab] of [[2,'maj','II/I (Lydian)'],[7,'maj','V/I (maj9)'],[4,'m','iii/I (maj7)'],[6,'maj','♯IV/I (Petrushka)'],[11,'maj','VII/I (Lydian ♯)']]) {
    poly.push(withFn(makeChord(R, 'poly', {cat:'exotic', src:'polychord over I', poly:{lower:'maj', upRel:up, upType:q}}), key, lab));
  }
  groups.push({title:'Polychords / upper structures', chords: poly.filter(c => !f || !f.size || f.size === 'all' || polyIv(c).length === +f.size || (+f.size >= 6 && polyIv(c).length >= 6))});
  return groups;
}

/* custom chords (stacks, polychords, special) carry their own interval list */
function polyIv(ch) {
  const lower = TYPE_BY_ID[ch.poly.lower].iv;
  const up = TYPE_BY_ID[ch.poly.upType].iv.map(i => i + ch.poly.upRel + 12);
  return [...new Set([...lower, ...up])].sort((a,b)=>a-b);
}
TYPE_BY_ID.custom = {id:'custom', sym:'', rn:'', tier:5, iv:[0], name:'Scale stack', fam:'sus', lower:false, size:0};
TYPE_BY_ID.poly = {id:'poly', sym:'', rn:'', tier:5, iv:[0], name:'Polychord', fam:'dom', lower:false, size:0};
function chordIv(ch) {
  if (ch.poly) return polyIv(ch);
  if (ch.custom) return ch.custom.slice();
  return typeOf(ch).iv.slice();
}
// re-define pcs/name helpers to honour custom chords
function chordPcsX(ch) { return [...new Set(chordIv(ch).map(i => mod12(ch.root + i)))]; }
function chordNameX(ch, key) {
  if (ch.poly) {
    const up = makeChord(ch.root + ch.poly.upRel, ch.poly.upType);
    return chordName(up, key) + ' / ' + noteName(ch.root, key) + TYPE_BY_ID[ch.poly.lower].sym;
  }
  if (ch.custom) {
    if (ch.fn && ch.fn.startsWith('It')) return noteName(ch.root, key) + '7(no5)';
    if (ch.stk) return noteName(ch.root, key) + ' ' + ['','2nds','3rds','4ths','5ths'][ch.stk] + '×' + ch.custom.length;
    return noteName(ch.root, key) + '(' + ch.custom.slice(1).map(i => intervalLabelIn(TYPE_BY_ID.custom, i)).join(' ') + ')';
  }
  return chordName(ch, key);
}
function longName(ch) {
  if (ch.poly) return 'Polychord / upper structure';
  if (ch.custom) return ch.fn && ch.fn.startsWith('It') ? 'Italian augmented 6th' : 'Scale stack: ' + ch.custom.map(i => intervalLabelIn(TYPE_BY_ID.custom, i)).join(' ');
  return typeOf(ch).name;
}

/* ------------------------------------------------------------- voicing */
// opts: {style, inv ('auto'|int), oct, bass(bool), voiceLead(bool), spread}
const STYLES = [
  ['close','Close'],['stacked','Stacked (as built)'],['drop2','Drop 2'],['drop3','Drop 3'],['drop24','Drop 2+4'],
  ['open','Open (spread)'],['wide','Wide (bass gap)'],['shell','Shell (R-3-7)'],
];
function centerRoot(pc, center) { center = center == null ? 60 : center; let r = center - 6 + mod12(pc - (center - 6)); return r; }

function closeUp(notes) { // keep lowest, pack the rest as tightly as possible above
  const out = [notes[0]];
  for (const n of notes.slice(1)) {
    let x = out[out.length - 1] + 1;
    while (mod12(x) !== mod12(n)) x++;
    out.push(x);
  }
  return out;
}
function applyStyle(notes, style, ch) {
  let n = notes.slice().sort((a,b)=>a-b);
  if (style === 'stacked') return n;
  if (style === 'shell') {
    const iv = chordIv(ch), bass = n[0];
    const want = [0];
    const third = iv.find(i => [3,4].includes(mod12(i))) ?? iv.find(i => [2,5].includes(mod12(i)));
    const sev = iv.find(i => [10,11].includes(mod12(i))) ?? iv.find(i => mod12(i) === 9) ?? iv.find(i => mod12(i) === 7);
    if (third != null) want.push(mod12(third)); if (sev != null) want.push(mod12(sev));
    const pcsW = want.map(w => mod12(ch.root + w));
    let out = [bass];
    if (mod12(bass) !== mod12(ch.root)) out = [bass];
    for (const p of pcsW.slice(1)) { let x = out[out.length-1] + 1; while (mod12(x) !== p) x++; out.push(x); }
    return out;
  }
  n = closeUp(n);
  if (style === 'close') return n;
  const L = n.length;
  if (style === 'drop2' && L >= 3) { n[L-2] -= 12; }
  else if (style === 'drop3' && L >= 4) { n[L-3] -= 12; }
  else if (style === 'drop24' && L >= 4) { n[L-2] -= 12; n[L-4] -= 12; }
  else if (style === 'open') { for (let i = 1; i < L; i += 2) n[i] += 12; }
  else if (style === 'wide') { n[0] -= 12; }
  return n.sort((a,b)=>a-b);
}
function invertNotes(notes, k) {
  let n = notes.slice().sort((a,b)=>a-b);
  const L = n.length;
  k = ((k % L) + L) % L;
  for (let i = 0; i < k; i++) { const lo = n.shift(); let x = lo + 12; while (x <= n[n.length-1]) x += 12; n.push(x); }
  return n;
}
function baseIv(ch) { return (ch.voicing && !ch.custom && !ch.poly) ? ch.voicing.slice() : chordIv(ch); }
// How essential each chord tone is (higher = keep when thinning a voicing)
function toneWeight(ch, i, ivs, bassCovers) {
  const m = mod12(i), set = new Set(ivs.map(mod12)), t = typeOf(ch);
  const has3 = set.has(3) || set.has(4);
  if (m === 0) return bassCovers ? 2 : 8;
  if (m === 3 || m === 4) return (m === 3 && set.has(4)) ? 6 : 10;   // ♯9 when both 3rds exist
  if (m === 10 || m === 11) return 9;
  if (m === 9) return set.has(10) || set.has(11) ? 6 : (t.id === 'dim7' ? 9 : 8);   // 13th, or the 6th / °7
  if (m === 5) return has3 ? 4 : 10;                    // 11th, or the sus4
  if (m === 2) return has3 ? 6 : 10;                    // 9th, or the sus2
  if (m === 7) return 3;
  if (m === 6) return t.fam === 'dim' ? 9 : 5;          // ♭5 of diminished, else ♯11
  if (m === 8) return t.fam === 'aug' ? 9 : 6;          // ♯5 of augmented, else ♭13
  if (m === 1) return 6;
  return 4;
}
// Rootless voicings and an exact voice count
function adjustIv(ch, o) {
  let ivs = baseIv(ch);
  const bassCovers = !!(o.bass || (ch.bass != null && ch.bass !== ch.root));
  if (o.rootless && bassCovers && ivs.length >= 4) ivs = ivs.filter(i => mod12(i) !== 0);
  const n = +o.voices || 0;
  if (n && ivs.length > n) {
    const topExt = Math.max(...ivs);   // the highest extension names the chord (the 13 in C13): keep it first among equals
    const ranked = ivs.map(i => ({i, w: toneWeight(ch, i, ivs, bassCovers || o.rootless) + (i === topExt && i >= 13 ? 0.5 : 0)})).sort((a, b) => b.w - a.w || a.i - b.i);
    ivs = ranked.slice(0, n).map(x => x.i).sort((a, b) => a - b);
  } else if (n && ivs.length < n) {
    const third = ivs.find(i => [3, 4].includes(mod12(i)));
    const rootOut = o.rootless && bassCovers;   // rootless: pad with 5th / 3rd / 7th doublings, never the root
    const fifth = ivs.find(i => mod12(i) === 7), sev = ivs.find(i => [10, 11].includes(mod12(i)));
    const dbl = (rootOut ? [fifth != null ? fifth + 12 : null, third != null ? third + 12 : null, sev != null ? sev + 12 : null, fifth != null ? fifth + 24 : null]
                         : [12, fifth != null ? 19 : null, third != null ? third + 12 : null, 24, fifth != null ? 31 : (ivs.length > 1 ? ivs[1] + 12 : null)]).filter(x => x != null);
    for (const d of dbl) { if (ivs.length >= n) break; if (!ivs.includes(d)) ivs.push(d); }
    ivs.sort((a, b) => a - b);
  }
  return ivs;
}
function rawNotes(ch, center, ivs) {
  const r = centerRoot(ch.root, center);
  return (ivs || baseIv(ch)).map(i => r + i);
}
function voiceOne(ch, inv, style, oct, center, ivs) {
  let n = rawNotes(ch, center, ivs);
  if (style === 'shell') inv = 0;
  // drop voicings on big chords: thin to four voices first (omit 5th, then root)
  if (/^drop/.test(style) && n.length > 4 && !ivs) {
    const r0 = n[0];
    n = n.filter(x => mod12(x - r0) !== 7 || n.length <= 4);
    if (n.length > 4) n = n.slice(1);
  }
  n = invertNotes(n, inv);
  n = applyStyle(n, style, ch).map(x => x + 12 * (oct || 0));
  return n;
}
/* Inversions (slots that carry the ib flag: "the inversion sets the bass"). The stepper position p is a ladder:
   p = octave · n + k, so stepping up from the last inversion lands on root position an octave higher, and down from
   root position on the last inversion an octave lower. Inversion k puts the k-th chord tone in the bass (C, k = 1 → C/E).
   Slots without the flag (older Sets) keep the old meaning: k only reorders the upper voices, the bass stays on the root. */
function invLadder(p, n) { n = Math.max(1, n | 0); p = Math.round(+p) || 0; const k = ((p % n) + n) % n; return {k, oct: (p - k) / n}; }
// the tones the inversions run through, lowest first (what voice() inverts)
function invTones(ch, o) {
  o = o || {};
  return (((+o.voices || 0) > 0 || o.rootless) ? adjustIv(ch, o) : baseIv(ch)).slice().sort((a, b) => a - b);
}
// pitch class an explicit inversion puts in the bass; null = root position, Auto, or a chord that names its own bass (slash / pedal)
function invBassPc(ch, inv, o) {
  if (inv === 'auto' || inv == null || ch.bass != null) return null;
  let ivs = invTones(ch, o);
  const k = invLadder(inv, ivs.length).k;
  if (!k) return null;
  if (!ivs.some(i => mod12(i) === 0)) ivs = [0].concat(ivs);   // root left to the bass (rootless, thinned): 1st inversion is still the 3rd
  return mod12(ch.root + ivs[k]);   // may be the root again (a doubled root in a big voicing)
}
// which inversion a bass note makes of this chord: 0 root, 1 = 3rd in the bass …; -1 when it is no chord tone (a pedal)
function invIndexOf(ch, pc) {
  if (pc == null || mod12(pc) === ch.root) return 0;
  const pcs = []; chordIv(ch).slice().sort((a, b) => a - b).forEach(i => { const x = mod12(ch.root + i); if (!pcs.includes(x)) pcs.push(x); });
  return pcs.indexOf(mod12(pc));
}
function invName(k) { return k <= 0 ? 'Root' : k + (k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th') + ' inv'; }
function addBass(notes, ch, bassOn, invPc) {
  if (invPc != null && ch.bass == null) {
    // inversion: that chord tone is the lowest note. Bass off: it usually is already; if the voicing style moved it, it goes underneath
    if (!bassOn && mod12(notes[0]) === invPc) return notes;
    let b = notes[0] - 1; while (mod12(b) !== invPc) b--;
    let x = bassOn ? clampBass(b, notes[0]) : b;
    if (x >= notes[0]) x = b;   // a chord stepped far down sits below the bass register: the bass still goes underneath
    return [x, ...notes];
  }
  const pc = ch.bass != null ? ch.bass : ch.root;
  if (ch.bass != null && ch.bass !== ch.root) {
    // slash chord: bass under the voicing
    let b = notes[0] - 1; while (mod12(b) !== pc) b--;
    if (bassOn) b = clampBass(b, notes[0]);
    return [b, ...notes];
  }
  if (!bassOn) return notes;
  return [clampBass(notes[0] - 12, notes[0], pc), ...notes];
}
function clampBass(b, lowest, pc) {
  if (pc == null) pc = mod12(b);
  // bass lives in a fixed register (MIDI 31–52) so it doesn't jump with the upper voicing
  let x = 31 + mod12(pc - 31);
  while (x >= lowest - 2 && x - 12 >= 26) x -= 12;
  return x;
}
function vlCost(P, C) {
  if (!P || !P.length) return 0;
  let c = 0;
  for (const x of C) c += Math.min(...P.map(p => Math.abs(p - x)));
  for (const p of P) c += Math.min(...C.map(x => Math.abs(p - x)));
  return c / 2;
}
function invCount(ch) { return chordIv(ch).length; }
// Returns {notes (with bass), upper, inv}
// o: style, inv ('auto'|n), oct, bass, voiceLead, center,
//    voices (0 = natural), rootless, low/high (range of the upper voices),
//    top ('free'|'smooth'|'target'), topTarget, prevTop, slotTop (exact top note for this chord)
function voice(ch, o, prevUpper) {
  const r = voiceRaw(ch, o, prevUpper);
  if (r.notes.some(x => x < 0 || x > 127)) {   // extreme octave + style + inversion: fold back into the MIDI range (128+ would read as another part)
    const fold = a => [...new Set(a.map(x => { while (x > 127) x -= 12; while (x < 0) x += 12; return x; }))];
    const hasB = r.notes.length > r.upper.length, b = hasB ? fold([r.notes[0]])[0] : null;
    r.upper = fold(r.upper).sort((x, y) => x - y); r.notes = hasB ? [b, ...r.upper.filter(x => x !== b)] : r.upper.slice();
  }
  return r;
}
function voiceRaw(ch, o, prevUpper) {
  const style = o.style || 'close';
  const center = o.center || 60;
  const shaped = (+o.voices || 0) > 0 || o.rootless;
  const ivs = shaped ? adjustIv(ch, o) : null;
  const L = (ivs || baseIv(ch)).length;
  const hasRange = o.low != null || o.high != null;
  const topWanted = (o.top === 'smooth' && o.prevTop != null) || (o.top === 'target' && o.topTarget != null) || o.slotTop != null;
  const vl = o.inv === 'auto' && o.voiceLead && prevUpper && prevUpper.length;
  // new-model slot: the position is a ladder (inversion + octaves) and names the bass
  if (o.ib && o.inv !== 'auto' && o.inv != null) {
    const ld = invLadder(o.inv, L), pc = invBassPc(ch, o.inv, o);
    for (let c = ld.oct; ; c -= Math.sign(c)) {   // octaves that would leave the MIDI range are given back
      const r = voiceRaw(ch, Object.assign({}, o, {ib: 0, inv: ld.k, oct: (o.oct || 0) + c, _invPc: pc, _climb: c}), prevUpper);
      if (!c || r.notes.every(x => x >= 0 && x <= 127)) return r;
    }
  }
  const invPc = o._invPc != null ? o._invPc : null, climb = o._climb || 0;
  if (vl || hasRange || topWanted) {
    const ks = (o.inv === 'auto' || o.inv == null) ? [...Array(L).keys()] : [((o.inv % L) + L) % L];
    const prevMean = prevUpper && prevUpper.length ? prevUpper.reduce((a, b) => a + b, 0) / prevUpper.length : null;
    const want = center + 4 + 12 * (o.oct || 0);
    let best = null;
    for (const k of ks) for (const oc of [-3, -2, -1, 0, 1, 2]) {
      const n = voiceOne(ch, k, style, oc + (o.oct || 0), center, ivs);
      if (n[0] < 21 || n[n.length - 1] > 108) continue;
      const mean = n.reduce((a, b) => a + b, 0) / n.length, top = n[n.length - 1];
      let cost = Math.abs(mean - want) * 0.35;
      if (vl) cost += vlCost(prevUpper, n) + Math.abs(mean - prevMean) * 0.1;
      if (o.inv !== 'auto' && o.inv != null) cost += Math.abs(oc) * 0.6;   // fixed inversion: stay near the chosen octave
      if (hasRange) {
        const under = o.low != null ? Math.max(0, o.low - n[0]) : 0, over = o.high != null ? Math.max(0, top - o.high) : 0;
        if (under || over) cost += 1000 + (under + over) * 10;
      }
      if (o.top === 'smooth' && o.prevTop != null) cost += Math.abs(top - o.prevTop) * 1.2;
      if (o.top === 'target' && o.topTarget != null) cost += Math.abs(top - o.topTarget) * 1.5;
      if (o.slotTop != null) cost += (mod12(top) !== mod12(o.slotTop) ? 60 : 0) + Math.abs(top - o.slotTop) * 4;
      if (!best || cost < best.cost) best = {cost, n, k};
    }
    if (best) {
      let n = best.n;
      if (best.cost >= 1000 && hasRange) {
        // nothing fits as a block: fold each voice into the range
        const lo = o.low != null ? o.low : 0, hi = o.high != null ? o.high : 127;
        n = [...new Set(n.map(x => { while (x < lo) x += 12; while (x > hi && x - 12 >= lo) x -= 12; return x; }))].sort((a, b) => a - b);
      }
      return {upper: n, notes: addBass(n, ch, o.bass, invPc), inv: best.k, climb, bassPc: invPc};
    }
  }
  const k = o.inv === 'auto' || o.inv == null ? 0 : o.inv;
  const n = voiceOne(ch, k, style, o.oct || 0, center, ivs);
  return {upper: n, notes: addBass(n, ch, o.bass, invPc), inv: k, climb, bassPc: invPc};
}
function invCountOf(ch, o) { return ((+o.voices || 0) > 0 || o.rootless) ? adjustIv(ch, o).length : invCount(ch); }

/* ----------------------------------------------------------- roman parser */
const UPPER_MAP = {'':'maj','+':'aug','5':'5'};
const LOWER_MAP = {'':'m','°':'dim','o':'dim','°7':'dim7','o7':'dim7','ø7':'m7b5','ø':'m7b5','maj7':'mMaj7','6':'m6','7':'m7','9':'m9','11':'m11','13':'m13','add9':'madd9','7b9':'m7b9','ø9':'m9b5'};
function typeFromSuffix(suf, up) {
  const norm = x => x.replace(/♭/g,'b').replace(/♯/g,'#');
  const n = norm(suf);
  const byRn = TYPES.filter(t => norm(t.rn) === n && (up ? !t.lower && t.fam !== 'dim' : (t.lower || t.fam === 'dim')));
  if (byRn.length) return byRn[0].id;
  if (up) return UPPER_MAP[n] ?? (TYPE_BY_ID[n] ? n : 'maj');
  const l = LOWER_MAP[n] ?? ('m' + n);
  return TYPE_BY_ID[l] ? l : 'm';
}
function parseRoman(tok, key) {
  tok = tok.replace('6/9', '69');
  let target = null, bassTok = null;
  const sl = tok.indexOf('/');
  if (sl > 0) {
    const head = tok.slice(0, sl), tail = tok.slice(sl + 1).replace(/^\//, ''), only = tok[sl + 1] === '/';   // V//VII: always the bass (V/VII alone is the dominant of VII)
    // applied chords: V…/x, vii…/x, ii…/x, subV…/x ; otherwise it is a slash (bass) chord
    if (!only && /^(sub)?V(?!I)|^vii|^ii(?!i)/.test(head)) target = parseRoman(tail, key);
    else bassTok = tail;
    tok = head;
  }
  tok = tok.replace(/^sub/, '');
  const m = tok.match(/^([b♭#♯]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/);
  if (!m) return null;
  const acc = m[1] === 'b' || m[1] === '♭' ? -1 : m[1] ? 1 : 0;
  const up = m[2] === m[2].toUpperCase();
  const deg = ROMAN.indexOf(m[2].toUpperCase());
  const suf = m[3].replace('69', '6/9');
  const tid = typeFromSuffix(suf, up);
  const base = target ? target.root : key.root;
  const root = mod12(base + MAJ[deg] + acc);
  const extra = {};
  if (bassTok) {
    const bm = bassTok.match(/^([b♭#♯]?)(VII|VI|V|IV|III|II|I)$/i);
    if (bm) extra.bass = mod12(key.root + MAJ[ROMAN.indexOf(bm[2].toUpperCase())] + (bm[1] === 'b' || bm[1] === '♭' ? -1 : bm[1] ? 1 : 0));
  }
  const ch = makeChord(root, tid, extra);
  if (target) { ch.target = target.root; withFn(ch, key, tok + '/' + roman(target, key)); }
  return ch;
}

const TEMPLATES = [
  ['Pop axis','I V vi IV','major'],
  ['Sensitive (axis rotated)','vi IV I V','major'],
  ['50s doo-wop','I vi IV V','major'],
  ['Canon','I V vi iii IV I IV V','major'],
  ['Royal Road (J-pop)','IVmaj7 V7 iii7 vi','major'],
  ['Just the two of us','IVmaj7 III7 vi7 v7:2 I7:2','major'],
  ['Deceptive cadence','I IV V vi','major'],
  ['Circle of fifths','Imaj7 IVmaj7 viiø7 iii7 vi7 ii7 V7 Imaj7','major'],
  ['Jazz ii–V–I','ii7 V7 Imaj7 Imaj7','major'],
  ['Jazz turnaround','Imaj7 vi7 ii7 V7','major'],
  ['Rhythm changes A','Imaj7 VI7 ii7 V7','major'],
  ['Backdoor ii–V','iv7 ♭VII7 Imaj7 Imaj7','major'],
  ['Neo-soul','IVmaj9 iii7 vi9 ii9','major'],
  ['Gospel minor plagal','I I7 IV iv','major'],
  ['Creep (chromatic mediant)','I III IV iv','major'],
  ['Mixolydian rock','I ♭VII IV I','major'],
  ['Lydian float','Imaj7 II Imaj7 II','major'],
  ['12-bar blues','I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7','major'],
  ['Andalusian cadence','i ♭VII ♭VI V','minor'],
  ['Epic minor','i ♭VI ♭III ♭VII','minor'],
  ['Aeolian loop','i ♭VII ♭VI ♭VII','minor'],
  ['Minor ii–V–i','iiø7 V7♭9 i7 i7','minor'],
  ['Harmonic minor cadence','i iv V7 i','minor'],
  ['Dorian vamp','i7 IV7 i7 IV7','dorian'],
  ['Phrygian vamp','i ♭II ♭III ♭II','phrygian'],
  ['Cinematic','i ♭VI iv ♭VI','minor'],
  ['Hans-style mediant','i ♭VI i III','minor'],
  ['Minor circle of fifths','i7 iv7 ♭VII7 ♭IIImaj7','minor'],
  ['Lament bass','i v/♭VII iv/♭VI V','minor'],
  ['Phrygian dominant','I ♭II ♭vii ♭II','phrygdom'],
  ['Line cliché','i i(maj7) i7 i6','minor'],
  ['Deceptive ♭VI','I IV V ♭VI','major'],
  ['Backdoor cadence','IV iv ♭VII7 I','major'],
  // rock, metal and gothic. A 5 is a power chord: no third, so these fit any key with distortion
  ['Hard rock riff','I5 ♭III5 IV5 I5','any'],
  ['Grunge','I5 IV5 ♭III5 ♭VI5','any'],
  ['Minor rock climb','i ♭III IV ♭VI','minor'],
  ['Thrash','I5 ♭II5 I5 ♭V5','any'],
  ['Tritone doom','I5 I5 ♭V5 IV5','any'],
  ['Chromatic descent','I5 ♭V5 IV5 ♭III5','any'],
  ['Metal anthem','i ♭VI ♭VII i','minor'],
  ['Black metal minors','i ♭vi i ♭iii','minor'],
  ['Symphonic metal','i ♭VI ♭III V','minor'],
  ['Gothic rock','i ♭VII iv ♭VI','minor'],
  ['Gothic organ','i iv vii°7 i','minor'],
  ['Neapolitan drama','i ♭II/IV V7 i','minor'],
  // electronic and hip-hop
  ['Deep house','i9 iv9 i9 ♭VImaj7','minor'],
  ['Piano house','i ♭III ♭VII iv','minor'],
  ['French house','IVmaj7 iii7 vi7 V','major'],
  ['Detroit techno','i7 i7 ♭iii7 ♭ii7','minor'],
  ['Uplifting trance','♭VI ♭III ♭VII i','minor'],
  ['Progressive trance','i v ♭VI iv','minor'],
  ['Liquid drum & bass','i9 ♭VImaj7 ♭IIImaj7 v7','minor'],
  ['Dark trap','i ♭VI i ♭II','minor'],
  ['Emotional trap','♭VImaj7 ♭VII i7 v7','minor'],
  ['Drill','i iv ♭VI V','minor'],
  ['Boom bap','i7 ♭VImaj7 iiø7 V7♭9','minor'],
  ['Lo-fi study','ii9 V9 Imaj9 vi9','major'],
  ['Lo-fi evening','Imaj7 iii7 IVmaj7 iv7','major'],
  // Latin, country, folk, ambient
  ['Salsa montuno','I IV V IV','major'],
  ['Bossa nova','Imaj7 II7 ii7 V7','major'],
  ['Bolero','i iv i V7','minor'],
  ['Reggaeton','i iv ♭VII ♭III','minor'],
  ['Three-chord country','I IV I V','major'],
  ['Country ballad','I V//VII vi IV','major'],
  ['Country walk-up','I I/III IV V','major'],
  ['Honky-tonk','I VI7 II7 V7','major'],
  ['Folk song','I IV V I','major'],
  ['Folk ballad','I iii IV I','major'],
  ['Celtic minor','i ♭VII ♭III ♭VII','minor'],
  ['Sea shanty','i ♭III ♭VII i','minor'],
  ['Ambient drift','Imaj9 IVmaj9 vi9 IVmaj9','major'],
  ['Open sky','Isus2 ♭VIIsus2 IVsus2 Isus2','any'],
  ['Slow aurora','i9 ♭VImaj7 i9 ♭IIImaj7','minor'],
  ['Weightless','Imaj7 ♭VImaj7 ♭IIImaj7 Imaj7','any'],
];
// the list by style: every template once (numbers are the places in TEMPLATES, which only grows at its end)
const TEMPLATE_GROUPS = [
  ['Pop', ['Pop axis', 'Sensitive (axis rotated)', '50s doo-wop', 'Canon', 'Royal Road (J-pop)', 'Deceptive cadence']],
  ['Rock', ['Mixolydian rock', 'Hard rock riff', 'Grunge', 'Minor rock climb', 'Creep (chromatic mediant)', 'Deceptive ♭VI', 'Aeolian loop']],
  ['Metal', ['Thrash', 'Tritone doom', 'Chromatic descent', 'Phrygian vamp', 'Phrygian dominant', 'Metal anthem', 'Epic minor', 'Black metal minors', 'Symphonic metal']],
  ['Gothic & dark', ['Gothic rock', 'Gothic organ', 'Neapolitan drama', 'Harmonic minor cadence', 'Andalusian cadence', 'Lament bass']],
  ['Film', ['Cinematic', 'Hans-style mediant', 'Lydian float', 'Line cliché']],
  ['House & techno', ['Deep house', 'Piano house', 'French house', 'Detroit techno']],
  ['Trance & drum and bass', ['Uplifting trance', 'Progressive trance', 'Liquid drum & bass']],
  ['Hip-hop, trap & lo-fi', ['Boom bap', 'Lo-fi study', 'Lo-fi evening', 'Dark trap', 'Emotional trap', 'Drill']],
  ['Latin', ['Salsa montuno', 'Bossa nova', 'Bolero', 'Reggaeton']],
  ['Country & folk', ['Three-chord country', 'Country ballad', 'Country walk-up', 'Honky-tonk', 'Folk song', 'Folk ballad', 'Celtic minor', 'Sea shanty']],
  ['Ambient', ['Ambient drift', 'Open sky', 'Slow aurora', 'Weightless']],
  ['Blues, soul & funk', ['12-bar blues', 'Dorian vamp', 'Neo-soul', 'Just the two of us', 'Gospel minor plagal', 'Minor circle of fifths']],
  ['Jazz', ['Jazz ii–V–I', 'Minor ii–V–i', 'Jazz turnaround', 'Rhythm changes A', 'Circle of fifths', 'Backdoor ii–V', 'Backdoor cadence']],
].map(([name, l]) => [name, l.map(n => TEMPLATES.findIndex(t => t[0] === n))]);
/* 🎲 Again in the style of a template: for each kind of progression, which chord goes to which ("chord>next*weight next …"; weight 1 when left out).
   The first chord of a style is its home (end: where it comes to rest, if that is another one). What the template itself does counts more. alts: styles that are one fixed line, with other versions of it */
const TEMPLATE_STYLES = [
  {of: ['Thrash', 'Tritone doom', 'Chromatic descent'], next: ['I5>♭II5*3 ♭V5*3 ♭III5*2 IV5 ♭VI5 ♭VII5', '♭II5>I5*4 ♭III5 ♭V5', '♭III5>♭II5*3 I5*2 IV5 ♭V5', 'IV5>♭III5*3 ♭V5*2 I5', '♭V5>IV5*3 I5*2 ♭II5', '♭VI5>♭V5*2 ♭VII5 I5', '♭VII5>I5*3 ♭VI5']},
  {of: ['Hard rock riff', 'Grunge'], next: ['I5>♭III5*3 IV5*3 ♭VII5*2 ♭VI5', '♭III5>IV5*3 I5*2 ♭VI5*2 ♭VII5', 'IV5>I5*3 ♭III5*2 ♭VII5 V5', 'V5>IV5*2 I5*2 ♭VI5', '♭VI5>♭VII5*3 I5*2 IV5', '♭VII5>I5*3 IV5*2 ♭III5']},
  {of: ['Mixolydian rock'], next: ['I>♭VII*4 IV*2 ♭III v', '♭VII>IV*4 I*2 ♭III', 'IV>I*4 ♭VII*2 ♭III', '♭III>IV*3 ♭VII*2', 'v>IV ♭VII*2']},
  {of: ['Creep (chromatic mediant)', 'Deceptive ♭VI', 'Gospel minor plagal', 'Backdoor cadence'], next: ['I>III*2 IV*2 I7 vi V', 'III>IV*3 vi*2', 'IV>iv*3 V*2 I', 'iv>I*4 ♭VII7*2 ♭VI', 'V>♭VI*3 vi I IV', '♭VI>♭VII*2 iv*2 I', '♭VII>I*3 IV', '♭VII7>I*3', 'vi>IV*2 V III', 'I7>IV*4']},
  {of: ['Minor rock climb'], next: ['i>♭III*3 IV*2 ♭VII', '♭III>IV*4 ♭VII i', 'IV>♭VI*3 i*2 ♭VII', '♭VI>♭VII*2 i*3 ♭III', '♭VII>i*2 IV*2 ♭VI']},
  {of: ['Metal anthem', 'Epic minor', 'Aeolian loop', 'Gothic rock'], next: ['i>♭VI*3 ♭VII*3 ♭III*2 iv v', '♭III>♭VII*3 ♭VI*2 iv', 'iv>♭VI*2 ♭VII*2 i*2 v', 'v>♭VI*2 iv*2 i', '♭VI>♭VII*3 ♭III*3 i*2 iv', '♭VII>i*3 ♭VI*2 iv ♭III']},
  {of: ['Phrygian vamp'], sig: '♭II', next: ['i>♭II*4 ♭III*2 ♭VI ♭vii', '♭II>i*3 ♭III*3 ♭vii', '♭III>♭II*4 i ♭VI', '♭VI>♭II ♭vii*2 i', '♭vii>i*3 ♭VI ♭II']},
  {of: ['Phrygian dominant'], next: ['I>♭II*4 ♭vii*2 iv ♭VI', '♭II>I*3 ♭vii*3', 'iv>♭II*2 I*2', '♭VI>♭II*2 ♭vii I', '♭vii>♭II*2 I*3 ♭VI']},
  {of: ['Black metal minors'], next: ['i>♭vi*3 ♭iii*3 iv ♭ii', '♭vi>i*3 ♭iii*2 ♭ii', '♭iii>i*2 ♭vi*2 iv ♭ii', 'iv>♭vi*2 i*2 ♭iii', '♭ii>i*3 iv']},
  {of: ['Symphonic metal', 'Harmonic minor cadence', 'Gothic organ', 'Neapolitan drama'], next: ['i>♭VI*3 iv*3 ♭II/IV V', '♭III>V*2 iv*2 ♭VI', 'iv>V*2 V7*2 vii°7*2 i', '♭II/IV>V7*3 V*2 vii°7', 'V>i*4 ♭VI', 'V7>i*4 ♭VI', 'vii°7>i*4', '♭VI>♭III*2 iv*2 V*2 ♭II/IV']},
  {of: ['Andalusian cadence', 'Lament bass'], next: ['i>♭VII*4 v/♭VII*3 iv', '♭VII>♭VI*4 iv/♭VI ♭III', 'v/♭VII>iv/♭VI*3 ♭VI*2', '♭III>♭VI*2 iv', '♭VI>V*4 iv iv/♭VI', 'iv/♭VI>V*4', 'iv>V*3 ♭VI', 'V>i*4']},
  {of: ['Cinematic', 'Hans-style mediant'], next: ['i>♭VI*4 III*2 iv ♭vi', 'III>i*2 ♭VI*2', '♭III>♭VI iv i', '♭VI>iv*3 i*3 ♭III*2 III', '♭vi>i*2 III', 'iv>♭VI*3 i*2']},
  {of: ['Lydian float'], next: ['Imaj7>II*4 vii7 iii7', 'II>Imaj7*4 iii7 vii7 vi7', 'iii7>II*2 vi7', 'vi7>II*2 Imaj7', 'vii7>II iii7 Imaj7']},
  {of: ['Pop axis', 'Sensitive (axis rotated)', '50s doo-wop', 'Deceptive cadence'], next: ['I>V*3 vi*3 IV*3 iii', 'ii>V*3 IV', 'iii>vi*2 IV*2', 'IV>I*3 V*4 vi ii', 'V>vi*3 IV*2 I*2', 'vi>IV*4 V*2 ii iii']},
  {of: ['Royal Road (J-pop)', 'Just the two of us'], end: 'vi7', next: ['IVmaj7>V7*3 III7*3 iii7*2', 'V7>iii7*3 vi7*2 III7', 'iii7>vi7*3 vi*2 III7', 'III7>vi7*4', 'vi7>v7*2 IVmaj7*2 ii7*2', 'vi>IVmaj7*3 ii7', 'v7>I7*4', 'I7>IVmaj7*4', 'ii7>V7*3 iii7 III7']},
  {of: ['Neo-soul'], end: 'Imaj9', next: ['IVmaj9>iii7*4 V9 iv9', 'iii7>vi9*4 ii9', 'vi9>ii9*4 IVmaj9*2', 'ii9>IVmaj9*2 V9*3 iii7', 'V9>Imaj9*2 iii7*2 vi9', 'iv9>Imaj9*2 iii7', 'Imaj9>IVmaj9*3 vi9*2 ii9']},
  {of: ['Dorian vamp'], next: ['i7>IV7*5 ii7 ♭VII', 'IV7>i7*5 ♭VII ♭IIImaj7', '♭IIImaj7>IV7*2 ii7', 'ii7>i7*2 IV7', '♭VII>IV7*2 i7*2']},
  {of: ['Minor circle of fifths'], next: ['i7>iv7*4 ♭VImaj7*2 v7', 'iv7>♭VII7*4 v7 i7*2', '♭VII7>♭IIImaj7*4 i7*2', '♭IIImaj7>♭VImaj7*3 iv7 i7', '♭VImaj7>v7*2 iv7 ♭VII7', 'v7>i7*3 iv7']},
  {of: ['Jazz ii–V–I', 'Jazz turnaround', 'Backdoor ii–V'], next: ['Imaj7>vi7*3 ii7*3 VI7*2 iv7*2 IVmaj7*2 iii7', 'ii7>V7*5', 'V7>Imaj7*4 iii7*2', 'iii7>VI7*3 vi7*2', 'VI7>ii7*5', 'vi7>ii7*4', 'IVmaj7>iv7*3 iii7*2 V7', 'iv7>♭VII7*5', '♭VII7>Imaj7*4 iii7']},
  {of: ['Minor ii–V–i'], next: ['i7>iiø7*3 iv7*2 ♭VImaj7*2', 'iiø7>V7♭9*5', 'V7♭9>i7*5 ♭VImaj7', 'iv7>♭VII7*2 iiø7*2 V7♭9', '♭VII7>♭IIImaj7*4', '♭IIImaj7>♭VImaj7*4', '♭VImaj7>iiø7*4']},
  {of: ['Deep house', 'Liquid drum & bass'], next: ['i9>iv9*4 ♭VImaj7*3 v7*2 ♭IIImaj7', 'iv9>i9*4 v7*2 ♭VImaj7 ♭IIImaj7', '♭VImaj7>♭IIImaj7*3 v7*2 i9*2 iv9', '♭IIImaj7>v7*2 iv9*2 ♭VImaj7*2 i9', 'v7>i9*3 iv9*2 ♭VImaj7']},
  {of: ['Piano house'], next: ['i>♭III*3 ♭VII*2 ♭VI*2 iv', '♭III>♭VII*4 iv*2 ♭VI', '♭VII>iv*4 i*2 ♭VI*2', 'iv>i*3 ♭VI*2 ♭III*2', '♭VI>♭VII*3 ♭III*2 i']},
  {of: ['French house'], end: 'vi7', next: ['IVmaj7>iii7*4 V*2 vi7*2 ii7', 'iii7>vi7*4 IVmaj7*2 ii7', 'vi7>V*3 ii7*2 IVmaj7*2', 'V>IVmaj7*3 vi7*2 iii7', 'ii7>iii7*2 V*2 IVmaj7*2']},
  {of: ['Detroit techno'], next: ['i7>♭iii7*3 ♭ii7*2 ♭vii7*2 iv7*2', '♭iii7>♭ii7*4 i7*2 iv7', '♭ii7>i7*5 ♭iii7', 'iv7>♭iii7*3 i7*2', '♭vii7>i7*4 ♭ii7']},   // (one minor seventh shape moved about, as on a sampler)
  {of: ['Uplifting trance', 'Progressive trance'], end: 'i', next: ['♭VI>♭III*3 ♭VII*4 iv*2', '♭III>♭VII*4 iv*2 v', '♭VII>i*4 v*2 ♭VI', 'i>♭VI*4 v*3 ♭VII*2 ♭III', 'v>♭VI*4 iv*2 i', 'iv>♭VII*3 ♭VI*2 v']},
  {of: ['Dark trap', 'Drill'], next: ['i>♭VI*4 ♭II*3 iv*3 v', '♭II>i*5 ♭VI', 'iv>♭VI*3 V*2 i*2', 'v>♭VI*2 i*2', 'V>i*5', '♭VI>V*3 i*3 ♭II*2 iv']},
  {of: ['Emotional trap'], end: 'i7', next: ['♭VImaj7>♭VII*4 v7*2 ♭IIImaj7*2', '♭VII>i7*4 v7*2 ♭IIImaj7', 'i7>v7*4 ♭VImaj7*2 ♭IIImaj7*2', 'v7>♭VImaj7*4 iv7*2 i7', '♭IIImaj7>♭VII*2 iv7*2 v7', 'iv7>♭VImaj7*2 v7*3 ♭VII']},
  {of: ['Boom bap'], next: ['i7>♭VImaj7*4 iv7*3 iiø7*2', '♭VImaj7>iiø7*4 iv7*2 V7♭9*2', 'iiø7>V7♭9*5', 'iv7>♭VImaj7*2 iiø7*2 V7♭9*2 i7', 'V7♭9>i7*5 ♭VImaj7']},
  {of: ['Lo-fi study'], end: 'Imaj9', next: ['ii9>V9*5 iii7', 'V9>Imaj9*4 iii7*2', 'Imaj9>vi9*4 IVmaj9*2 iii7', 'vi9>ii9*4 IVmaj9*2', 'iii7>vi9*3 ♭iii°7', '♭iii°7>ii9*4', 'IVmaj9>iii7*3 V9 ii9']},
  {of: ['Lo-fi evening'], next: ['Imaj7>iii7*4 vi7*2 IVmaj7*2', 'iii7>IVmaj7*4 vi7*2', 'IVmaj7>iv7*4 iii7*2', 'iv7>Imaj7*5 iii7', 'vi7>IVmaj7*3 ii7*2', 'ii7>iv7*2 Imaj7 iii7']},
  {of: ['Salsa montuno'], next: ['I>IV*4 ii*2 vi V', 'ii>V*5 V7*2', 'IV>V*5 I*2 V7*2', 'V>IV*3 I*3', 'V7>I*4 IV', 'vi>ii*3 IV*2']},
  {of: ['Bossa nova'], next: ['Imaj7>II7*4 vi7*2 ♭II7 IVmaj7', 'II7>ii7*5 V7', 'ii7>V7*4 ♭II7*2', 'V7>Imaj7*4 iii7*2', '♭II7>Imaj7*5', 'vi7>II7*3 ii7*2', 'iii7>vi7*2 VI7*3', 'VI7>ii7*4 II7', 'IVmaj7>iv7*3 iii7*2', 'iv7>Imaj7*2 iii7*2']},
  {of: ['Bolero'], next: ['i>iv*4 V7*2 ♭VI*2 iiø7', 'iv>i*3 V7*3 ♭VII', '♭VII>♭III*3 ♭VI', '♭III>♭VI*2 V7*2 iv', '♭VI>V7*4 iiø7', 'iiø7>V7*5', 'V7>i*5']},
  {of: ['Reggaeton'], next: ['i>iv*3 ♭VI*3 ♭VII*2 v', 'iv>♭VII*4 i*2 ♭VI', '♭VII>♭III*4 i*3 iv', '♭III>♭VII*3 ♭VI*2 iv i', '♭VI>♭III*3 ♭VII*3 iv', 'v>i*2 ♭VI*2 iv']},
  {of: ['Three-chord country', 'Folk song'], next: ['I>IV*4 V*3 I7 vi', 'I7>IV*5', 'IV>I*4 V*4', 'V>I*5 IV*2 V7', 'V7>I*5', 'vi>IV*2 V*2 ii', 'ii>V*4']},
  {of: ['Country ballad', 'Country walk-up'], sig: ['V//VII', 'I/III'], next: ['I>V//VII*4 I/III*4 IV', 'V//VII>vi*5', 'I/III>IV*5 ii', 'ii>V*3 I/III', 'IV>V*4 I*2 I/III*2', 'V>I*4 vi IV', 'vi>IV*4 V*2 ii']},
  {of: ['Honky-tonk'], next: ['I>VI7*4 I7*2 II7*2 III7', 'III7>VI7*5', 'VI7>II7*5 ii7', 'II7>V7*5', 'ii7>V7*4', 'V7>I*5', 'I7>IV*4', 'IV>I*2 II7*2 iv', 'iv>I*3 V7']},
  {of: ['Folk ballad'], next: ['I>iii*4 IV*2 vi*2', 'ii>IV*2 V*2', 'iii>IV*4 vi*2', 'IV>I*4 V*2 ii', 'V>I*3 IV*2 vi', 'vi>iii*2 IV*3 ii']},
  {of: ['Celtic minor', 'Sea shanty'], next: ['i>♭VII*4 ♭III*3 v IV', '♭III>♭VII*4 i*2 IV', 'IV>i*2 ♭VII*2', 'v>i*3 ♭VII', '♭VII>i*4 ♭III*3 v']},
  {of: ['Ambient drift'], next: ['Imaj9>IVmaj9*4 vi9*2 iii7*2', 'ii9>IVmaj9*2 Imaj9*2', 'iii7>IVmaj9*3 vi9*2', 'IVmaj9>Imaj9*3 vi9*3 ii9', 'vi9>IVmaj9*4 iii7 ii9*2']},
  {of: ['Open sky'], next: ['Isus2>♭VIIsus2*3 IVsus2*3 Vsus2 ♭VIsus2', '♭IIIsus2>♭VIIsus2*2 IVsus2*2', 'IVsus2>Isus2*4 ♭VIIsus2*2 ♭IIIsus2', 'Vsus2>IVsus2*2 Isus2', '♭VIsus2>♭VIIsus2*3 ♭IIIsus2', '♭VIIsus2>IVsus2*4 Isus2*3 ♭IIIsus2']},
  {of: ['Slow aurora'], next: ['i9>♭VImaj7*4 ♭IIImaj7*2 iv9*2', '♭IIImaj7>i9*2 ♭VImaj7*2 iv9', 'iv9>i9*3 ♭VImaj7*2', '♭VImaj7>i9*4 ♭IIImaj7*3 v7', 'v7>♭VImaj7*3 i9']},
  {of: ['Weightless'], next: ['Imaj7>♭VImaj7*3 ♭IIImaj7*3 IVmaj7 ♭IImaj7', '♭IImaj7>Imaj7*4', '♭IIImaj7>Imaj7*3 ♭VImaj7*2 ♭VIImaj7', 'IVmaj7>Imaj7*2 ♭VImaj7*2', '♭VImaj7>♭IIImaj7*4 Imaj7*2 ♭IImaj7', '♭VIImaj7>♭IIImaj7*2 IVmaj7*2 Imaj7']},
  {of: ['Canon'], alts: ['I V vi iii IV I IV V', 'I V vi iii IV I ii V', 'I V//VII vi iii/V IV I/III ii V', 'I III vi iii IV I IV V', 'I V vi iii IV iii ii V']},
  {of: ['Circle of fifths'], alts: ['Imaj7 IVmaj7 viiø7 iii7 vi7 ii7 V7 Imaj7', 'Imaj7 IVmaj7 viiø7 III7 vi7 ii7 V7 Imaj7', 'Imaj7 IVmaj7 viiø7 III7 vi7 II7 V7 Imaj7', 'Imaj7 IVmaj7 iii7 VI7 ii7 V7 Imaj7 V7', 'vi7 ii7 V7 Imaj7 IVmaj7 viiø7 III7 vi7']},
  {of: ['Rhythm changes A'], alts: ['Imaj7 VI7 ii7 V7', 'Imaj7 vi7 ii7 V7', 'iii7 VI7 ii7 V7', 'Imaj7 ♯i°7 ii7 V7', 'I7 IV7 ii7 V7', 'iii7 ♭III7 ii7 ♭II7']},
  {of: ['12-bar blues'], alts: ['I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7', 'I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7', 'I7 IV7 I7 I7 IV7 IV7 I7 VI7 ii7 V7 I7 V7', 'I7 IV7 I7 I7 IV7 ♯iv°7 I7 VI7 ii7 V7 I7 V7', 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 V7 I7 I7', 'I7 IV7 I7 I7 IV7 IV7 I7 I7 ♭VI7 V7 I7 V7']},
  {of: ['Line cliché'], alts: ['i i(maj7) i7 i6', 'i i(maj7) i7 IV', 'i i(maj7) i7 ♭VI', 'i ♭VI i6 i7', 'i i6 i7 i(maj7)']},
];
const templateStyle = name => TEMPLATE_STYLES.find(s => s.of.includes(name)) || null;
// → chords in the style of a template, as many as asked for. o: {length, ending, startTonic, seed, avoid: progressions not to give again (lists of chordKey)}; locked chords stay and the others look for a way between them
function templateLike(name, key, o, locked) {
  const st = templateStyle(name), tpl = TEMPLATES.find(t => t[0] === name); if (!st || !tpl) return [];
  const own = templateToks(tpl), n = o.length || own.length, r = rng(o.seed || Date.now()), lk = i => (locked && locked[i]) || null, cache = {};
  const chord = tok => cache[tok] || (cache[tok] = parseRoman(tok, key)), copy = c => Object.assign({}, c), id = l => l.map(chordKey).join(' ');
  const no = new Set((o.avoid || []).map(l => l.join(' ')));
  if (st.alts) {   // one line in several versions, repeated or cut to the length
    const all = st.alts.map(a => a.split(' ')).map(a => Array.from({length: n}, (_, i) => lk(i) || copy(chord(a[i % a.length])))), fresh = all.filter(l => !no.has(id(l))), from = fresh.length ? fresh : all;
    return from[Math.floor(r() * from.length)];
  }
  const G = {}; st.next.forEach(x => { const [a, b] = x.split('>'); G[a] = b.split(' ').map(y => { const [t, w] = y.split('*'); return [t, +w || 1]; }); });
  // the template's most typical chord: of its own, the one this kind of progression goes to least. It is in every answer
  const into = t => Object.values(G).reduce((q, e) => q + e.filter(x => x[0] === t).reduce((z, x) => z + x[1], 0), 0), sig = [].concat(st.sig || own.filter(t => G[t] && t !== Object.keys(G)[0]).sort((a, b) => into(a) - into(b))[0] || []).filter((t, i, l) => !l.some(u => own.includes(u)) || own.includes(t));   // (several styles in one graph: each keeps its own)
  own.forEach((t, i) => { const u = own[(i + 1) % own.length], e = G[t] && G[t].find(x => x[0] === u); if (e) e[1] += 2; });
  const toks = Object.keys(G), home = toks[0], first = G[own[0]] ? own[0] : home, tokOf = {}; toks.forEach(t => { tokOf[chordKey(chord(t))] = t; });
  const can = (a, b) => !a || !b || !G[a] || G[a].some(x => x[0] === b), pickW = l => { let s = l.reduce((q, x) => q + x[1], 0) * r(); for (const x of l) if ((s -= x[1]) < 0) return x[0]; return l[l.length - 1][0]; };
  let best = null, bad = Infinity;
  for (let k = 0; k < 400 && bad > 0; k++) {
    const l = [], t = [];
    for (let i = 0; i < n; i++) {
      const L = lk(i); if (L) { l.push(L); t.push(tokOf[chordKey(L)] || null); continue; }
      const p = t[i - 1], q = lk(i + 1) ? tokOf[chordKey(lk(i + 1))] : null;
      let c = i === 0 ? (o.startTonic !== false ? [[first, 1]] : toks.map(x => [x, 1])) : i === n - 1 && o.ending === 'resolve' ? [[st.end || home, 1]] : p ? G[p] : toks.map(x => [x, 1]);
      if (q) { const f = c.filter(x => can(x[0], q)); if (f.length) c = f; }
      const x = pickW(c); t.push(x); l.push(copy(chord(x)));
    }
    // what is wrong with it: a step the style does not make, an end that does not lead back, too few chords, the same as before
    let w = 0; for (let i = 1; i < n; i++) if (!can(t[i - 1], t[i]) && !(i === n - 1 && o.ending === 'resolve' && t[i] === t[i - 1])) w += 3;   // (at rest, the last chord may stay)
    if (o.ending !== 'free' && o.ending !== 'resolve' && n > 1 && (t[n - 1] === t[0] && n < 5 && t[0] || !can(t[n - 1], t[0]))) w += 2;
    if (new Set(l.map(chordKey)).size < Math.min(3, n)) w += 2;
    if (sig.length && n > 2 && !sig.some(x => t.includes(x))) w += 1;
    if (no.has(id(l))) w += 4;
    if (w < bad) { bad = w; best = l; }
  }
  return best;
}
// a token that ends in :2 is half a bar long (two of them share one)
const templateToks = tpl => tpl[1].split(/\s+/).map(t => t.replace(':2', '')), templateHalves = tpl => tpl[1].split(/\s+/).map(t => t.endsWith(':2'));
function applyTemplate(tpl, key) {
  return templateToks(tpl).map(tok => parseRoman(tok, key)).filter(Boolean);
}

/* ----------------------------------------------------------- suggestions */
function rootMotionScore(fromRoot, toRoot) {
  const d = mod12(toRoot - fromRoot);
  return ({0:0.2, 5:5, 7:2.6, 8:3, 9:3, 2:2.5, 10:2, 1:1.2, 11:1.6, 3:1.6, 4:1.5, 6:0.4})[d];
}
function transitionScore(a, b, key) {
  let s = rootMotionScore(a.root, b.root);
  const fa = harmonicFunction(a, key), fb = harmonicFunction(b, key);
  if (fa === 'D' && fb === 'T') s += 3;
  if (fa === 'S' && fb === 'D') s += 2;
  if (fa === 'T' && fb === 'S') s += 1.2;
  if (fa === 'T' && fb === 'D') s += 0.6;
  if (fa === 'D' && fb === 'S') s -= 0.8;
  if (a.target != null && mod12(a.target) === b.root) s += 6;   // secondary resolution
  const pa = new Set(chordPcsX(a)), pb = chordPcsX(b);
  const common = pb.filter(p => pa.has(p)).length;
  s += common * 0.6;
  if (chordKey(a) === chordKey(b)) s = -99;
  return s;
}

function palette(key, f, adventure) {
  const out = [];
  const d = diatonic(key, f);
  for (const col of d) out.push(...col.chords);
  const sc = key.scale.iv;
  if (sc.length === 7 && sc.includes(3) && sc.includes(10) && !sc.includes(11)) {
    // minor modes: the harmonic-minor V, V7, vii°7 (and Dorian IV) count as native
    for (const [rel, tid] of [[7,'maj'],[7,'7'],[7,'7b9'],[11,'dim7'],[5,'maj'],[5,'7']]) {
      const c = makeChord(key.root + rel, tid, {cat:'diatonic', src:'harmonic/melodic minor'});
      if (passes(typeOf(c), f) && !inScale(c, key)) { if (rel === 5) c.adv = 0.5; out.push(c); }
    }
  }
  if (adventure > 0) {
    for (const g of borrowed(key, f)) out.push(...g.chords.map(c => Object.assign(c, {adv: c.rare || 1})));
    for (const g of secondary(key, f)) out.push(...g.chords.map(c => Object.assign(c, {adv:1})));
    if (adventure > 0.45) for (const g of substitutions(key, f)) out.push(...g.chords.filter(c => !c.custom).map(c => Object.assign(c, {adv:1.6})));
    if (adventure > 0.7) for (const g of chromatic(key, f).slice(0, 3)) out.push(...g.chords.map(c => Object.assign(c, {adv:2.2})));
  }
  return out;
}

function suggestNext(ch, key, f, n) {
  n = n || 10;
  const pal = palette(key, f || {size:'all', cx:2}, 0.5);
  const scored = pal.map(c => ({c, s: transitionScore(ch, c, key) * (0.4 + (COMMON[c.t] != null ? COMMON[c.t] : 0.15)) - typeOf(c).tier * 0.3}))
    .sort((a,b) => b.s - a.s);
  const seen = new Set([chordKey(ch)]), perRoot = {};
  const take = (list, max) => {
    const out = [];
    for (const x of list) {
      if (out.length >= max) break;
      const k = chordKey(x.c); if (seen.has(k)) continue;
      if ((perRoot[x.c.root] || 0) >= 2) continue;
      seen.add(k); perRoot[x.c.root] = (perRoot[x.c.root] || 0) + 1; out.push(x);
    }
    return out;
  };
  const dia = take(scored.filter(x => !x.c.adv), Math.ceil(n * 0.6));
  const col = take(scored.filter(x => x.c.adv), n - dia.length);
  return dia.concat(col).map(x => x.c);
}
function substitutesFor(ch, key, n) {
  const pal = palette(key, {size:'all', cx:5}, 1);
  for (const g of substitutions(key, {size:'all', cx:5})) pal.push(...g.chords.filter(c => !c.custom));
  const pa = new Set(chordPcsX(ch));
  const seen = new Set([chordKey(ch)]);
  return pal.map(c => {
    const pb = chordPcsX(c);
    const common = pb.filter(p => pa.has(p)).length;
    const sameFn = harmonicFunction(c, key) === harmonicFunction(ch, key) ? 1 : 0;
    const ta = typeOf(ch), tb = typeOf(c), d = mod12(c.root - ch.root);
    let func = 0;
    if (ta.fam === 'dom' && tb.fam === 'dom' && d === 6) func += 5;                       // tritone sub
    if (ta.fam === 'dom' && tb.id === 'dim7' && [1,4,7,10].includes(d)) func += 4;         // dim family of a dominant
    if (ta.fam === 'dom' && tb.fam === 'dom' && d === 0 && tb.tier >= 4) func += 2.5;      // altered/extended same root
    if ((ta.fam === 'maj' && tb.fam === 'min' && (d === 9 || d === 4)) || (ta.fam === 'min' && tb.fam === 'maj' && (d === 3 || d === 8))) func += 3; // relative / mediant
    if (d === 0 && ta.size === tb.size && /^(6|add|sus|69)/.test(tb.id)) func -= 2;        // trivial colour swap
    return {c, s: common * 2 + sameFn * 1.5 + func - Math.abs(pb.length - pa.size) * 0.7 - (c.adv || 0) * 0.5};
  }).filter(x => x.s > 2 && !x.c.custom && !x.c.poly && typeOf(x.c).tier < 5).sort((a,b)=>b.s-a.s)
    .filter(x => { const k = chordKey(x.c); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, n || 10).map(x => x.c);
}

/* ------------------------------------------------------ smart generator */
// how "everyday" a chord type is — biases the generator toward idiomatic choices
const COMMON = {maj:1, m:1, dim:0.35, '7':0.75, maj7:0.7, m7:0.75, m7b5:0.35, '9':0.45, m9:0.5, maj9:0.45, add9:0.35, madd9:0.3,
  sus4:0.18, sus2:0.18, '7sus4':0.25, '6':0.2, m6:0.2, aug:0.1, dim7:0.25, '69':0.25, m11:0.3, '13':0.3, maj13:0.2};
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
function pickWeighted(items, weights, r) {
  const tot = weights.reduce((a,b)=>a + Math.max(0,b), 0);
  if (tot <= 0) return items[Math.floor(r() * items.length)];
  let x = r() * tot;
  for (let i = 0; i < items.length; i++) { x -= Math.max(0, weights[i]); if (x <= 0) return items[i]; }
  return items[items.length - 1];
}
// p: {length, adventure 0..1, size, cx, ending:'loop'|'resolve'|'free', startTonic, seed}, locked: array of chords|null
function generateProgression(key, p, locked) {
  const r = rng(p.seed || Date.now());
  const f = {size: p.size || 'all', cx: p.cx || 2};
  const pal = palette(key, f, p.adventure).filter(c => {
    if (f.size !== 'all') return true;
    const t = typeOf(c);
    return t.size >= 3 && t.size <= (p.adventure > 0.5 ? 5 : 4) && t.tier <= Math.max(2, f.cx) && c.t !== '5';
  });
  if (!pal.length) return [];
  // normalise so every root carries similar total weight (colour variants don't outvote the plain triad)
  const ex = 2.2 - 1.2 * p.adventure;   // how strongly to prefer everyday chord types within a root
  const tw = c => Math.pow(COMMON[c.t] != null ? COMMON[c.t] : 0.1, ex);
  const perRoot = {}; for (const c of pal) { const k = c.root + (c.adv ? 'a' : ''); perRoot[k] = (perRoot[k] || 0) + tw(c); }
  const share = c => tw(c) / perRoot[c.root + (c.adv ? 'a' : '')];
  const tonicish = pal.filter(c => mod12(c.root - key.root) === 0 && !c.adv);
  const byRoot = (root) => pal.filter(c => c.root === root && !c.adv);
  const out = [];
  for (let i = 0; i < p.length; i++) {
    if (locked && locked[i]) { out.push(locked[i]); continue; }
    const prev = out[i - 1] || null;
    const isLast = i === p.length - 1;
    const nextLocked = locked && locked[i + 1];
    // an applied chord (V/x, subV/x, vii°/x) must resolve to its target
    const endHome = isLast && i > 0 && p.ending === 'resolve' && tonicish.length > 0;   // "Resolve": the last chord is the tonic
    if (prev && prev.target != null && !(locked && locked[i]) && !endHome) {
      const tg = byRoot(mod12(prev.target));
      if (tg.length) { out.push(Object.assign({}, pickWeighted(tg, tg.map(c => COMMON[c.t] || 0.1), r))); continue; }
    }
    let cands = pal, w;
    if (i === 0 && p.startTonic !== false && tonicish.length) {
      cands = tonicish;
      w = cands.map(c => tw(c));
    } else if (endHome) {
      cands = tonicish;
      w = cands.map(c => tw(c) * (/sus/.test(c.t) ? 0.1 : 1) * (prev && chordKey(prev) === chordKey(c) ? 0.05 : 1));
    } else {
      w = cands.map(c => {
        let s = prev ? transitionScore(prev, c, key) : 1;
        s -= (typeOf(c).tier - 1) * 0.4;
        if (nextLocked) s += transitionScore(c, nextLocked, key) * 0.6;
        const fn = harmonicFunction(c, key), rel = mod12(c.root - key.root);
        if (isLast && p.ending === 'loop' && out[0]) s += transitionScore(c, out[0], key) * 0.9 + ([7,5,10].includes(rel) ? 2 : 0);
        if (isLast && p.ending === 'resolve') s += rel === 0 ? 8 : -2;
        if (isLast && (c.target != null || typeOf(c).fam === 'dim')) s -= 6;     // don't end on an unresolved applied/dim chord
        if (isLast && /sus/.test(c.t) && p.ending !== 'free') s -= 2;
        if (c.target != null && (isLast || (nextLocked && mod12(nextLocked.root) !== mod12(c.target)))) s -= 6;
        if (c.target != null && i === p.length - 2 && p.ending === 'resolve' && !nextLocked && mod12(c.target) !== key.root) s -= 6;   // the chord before a resolving end leads home
        if (prev && prev.root === c.root) s -= 4;                                                  // no same-root runs
        if (out.some(o => chordKey(o) === chordKey(c))) s -= 1.6;
        if (fn === 'T' && rel === 0 && i > 0 && !isLast) s -= 1;
        const advF = c.adv ? 0.5 * Math.pow(Math.min(1.2, p.adventure * 1.2), 1.5 * c.adv) : 1;
        const dimF = typeOf(c).fam === 'dim' ? 0.45 : 1;
        return Math.pow(Math.max(0.05, s), 1.5) * share(c) * advF * dimF;
      });
    }
    out.push(Object.assign({}, pickWeighted(cands, w, r)));
  }
  return out;
}

/* Bass motion for a generated progression. mode 'smooth': inversions (slash chords on a chord tone) chosen so the bass moves
   as little as possible; 'step': inversions chosen for stepwise motion, plus passing slash chords that fill a leap of a third
   (C – G/B – Am – Am/G – F). chords: [ch]; o: {fixed: [bool] (locked chords stay as they are), ending, canSplit: [bool]}.
   Returns [{ch, part}]: part 0 = the whole slot, 1 / 2 = first / second half of a slot that got a passing bass. */
function bassMotion(chords, key, mode, o) {
  o = o || {};
  const fixed = o.fixed || [], n = chords.length;
  const plain = chords.map(ch => ({ch, part: 0}));
  if ((mode !== 'smooth' && mode !== 'step') || n < 2) return plain;
  const dist = (a, b) => Math.min(mod12(a - b), mod12(b - a));
  const cands = chords.map((ch, i) => {
    if (fixed[i] || ch.bass != null || ch.poly || ch.custom) return [{pc: ch.bass != null ? ch.bass : ch.root, pen: 0, keep: true}];
    const iv = chordIv(ch).map(mod12), c = [{pc: ch.root, pen: 0}];
    if (i === 0 || (i === n - 1 && o.ending === 'resolve')) return c;   // start (and a resolving end) stand on the root
    const third = iv.find(x => x === 3 || x === 4), fifth = iv.find(x => x === 7);
    if (third != null) c.push({pc: mod12(ch.root + third), pen: mode === 'step' ? 0.8 : 1});
    if (fifth != null) c.push({pc: mod12(ch.root + fifth), pen: mode === 'step' ? 2.6 : 4});
    if (typeOf(ch).fam === 'dom' && iv.includes(10)) c.push({pc: mod12(ch.root + 10), pen: mode === 'step' ? 2.6 : 4.5});   // V7/4th in the bass: wants to fall a step
    return c;
  });
  const move = (a, b) => { const d = dist(a, b); return mode === 'step' ? (d === 0 ? 1.5 : d <= 2 ? 0 : d <= 4 ? 2 : 4) : (d === 0 ? 0.3 : d); };
  // cheapest path (the loop's way back to the start counts when it loops)
  let best = null;
  for (const first of cands[0]) {
    let col = cands[0].map(c => ({c, cost: c === first ? c.pen : Infinity, path: [c]}));
    for (let i = 1; i < n; i++) col = cands[i].map(c => { let b = null; for (const p of col) { const v = p.cost + move(p.c.pc, c.pc) + c.pen; if (!b || v < b.cost) b = {c, cost: v, path: p.path.concat([c])}; } return b; });
    for (const e of col) { const v = e.cost + (o.ending === 'loop' ? move(e.c.pc, first.pc) * 0.6 : 0); if (!best || v < best.cost) best = {cost: v, path: e.path}; }
  }
  const out = chords.map((ch, i) => { const c = best.path[i]; return {ch: c.keep || c.pc === ch.root ? ch : Object.assign({}, ch, {bass: c.pc}), part: 0}; });
  if (mode !== 'step') return out;
  // passing basses: a leap of a third to the next chord is filled by a scale step on the second half of the chord
  const sc = new Set(scalePcs(key)), bassOf = ch => ch.bass != null ? ch.bass : ch.root, res = [];
  out.forEach((x, i) => {
    const last = i === n - 1, nx = last ? (o.ending === 'loop' ? out[0] : null) : out[i + 1];
    const ok = nx && !fixed[i] && (!o.canSplit || o.canSplit[i]) && !x.ch.poly && !x.ch.custom && !(chords[i].bass != null);
    if (ok) {
      const a = bassOf(x.ch), b = bassOf(nx.ch), up = mod12(b - a), dir = up === 3 || up === 4 ? 1 : (mod12(a - b) === 3 || mod12(a - b) === 4 ? -1 : 0);
      if (dir) {
        const gap = dir > 0 ? up : mod12(a - b), mids = [];
        const tones = chordPcs(x.ch);
        for (let k = 1; k < gap; k++) { const pc = mod12(a + dir * k); if (sc.has(pc) && (tones.includes(pc) || !tones.some(t => dist(t, pc) === 1))) mids.push(pc); }   // no bass a semitone from a chord tone (F/B)
        const pc = mids.length ? mids[Math.floor((mids.length - 1) / 2 + (dir < 0 ? 0.5 : 0))] : null;
        if (pc != null) {
          const c2 = Object.assign({}, x.ch); delete c2.fn; delete c2.fnKey; delete c2.target;
          if (pc === c2.root) delete c2.bass; else c2.bass = pc;
          const c1 = Object.assign({}, x.ch); delete c1.target;
          res.push({ch: c1, part: 1}, {ch: c2, part: 2}); return;
        }
      }
    }
    res.push(x);
  });
  return res;
}

/* ------------------------------------------------------------ variations
   prog: [{ch, beats}] → [{id, name, desc, prog:[{ch, beats}], changed:[bool per output slot]}] */
function degreeOf(ch, key) { return key.scale.iv.indexOf(mod12(ch.root - key.root)); }
const TERTIAN = t => ['maj','min','dom','dim','aug'].includes(t.fam) && !/sus|add|6|5$/.test(t.id);
// same scale degree, n stacked thirds (7-note scales); null when the chord is not a plain tertian degree chord
function degreeStack(ch, key, n, srcKey) {
  const sk = srcKey || key;
  if (key.scale.iv.length !== 7 || sk.scale.iv.length !== 7) return null;
  const deg = degreeOf(ch, sk); if (deg < 0 || !TERTIAN(typeOf(ch))) return null;
  const root = mod12(key.root + key.scale.iv[deg]);
  const t = identify(stackFrom(key.scale, deg, n, 2).map(x => key.root + x), root);
  return t ? makeChord(root, t.id, ch.bass != null ? {bass: ch.bass} : null) : null;
}
const parallelKey = key => ({root: key.root, scale: SCALE_BY_ID[key.scale.iv.includes(3) ? 'major' : 'minor']});
const sameChord = (a, b) => chordKey(a) === chordKey(b);
function variations(prog, key, seed) {
  const out = [], P = prog.map(s => ({ch: s.ch, beats: s.beats}));
  if (!P.length) return out;
  const add = (id, name, desc, np) => {
    if (!np || !np.length) return;
    const sig = np.map(x => chordKey(x.ch) + '@' + x.beats).join(' ');
    if (sig === P.map(x => chordKey(x.ch) + '@' + x.beats).join(' ') || out.some(o => o.sig === sig)) return;
    // mark output slots that differ from the original at the same time position
    let t = 0; const origAt = b => { let u = 0; for (const x of P) { if (b < u + x.beats - 1e-6) return x.ch; u += x.beats; } return null; };
    const changed = np.map(x => { const o = origAt(t); t += x.beats; return !o || !sameChord(o, x.ch); });
    out.push({id, name, desc, prog: np, changed, sig});
  };
  const mapCh = f => P.map((x, i) => ({ch: f(x.ch, i) || x.ch, beats: x.beats}));
  const sz = ch => chordIv(ch).length;
  // colour: sevenths / ninths / plain triads, same degrees
  add('7ths', 'Sevenths', 'Every chord gets its diatonic 7th', mapCh(c => degreeStack(c, key, 4)));
  add('9ths', 'Lush ninths', 'Stack to the 9th: soft, jazzy, neo-soul', mapCh(c => degreeStack(c, key, 5)));
  add('triads', 'Simplify', 'Back to plain triads', mapCh(c => sz(c) > 3 ? degreeStack(c, key, 3) : null));
  add('sus', 'Suspended colour', 'Major chords become sus2, dominants 7sus4', mapCh(c => { const t = typeOf(c);
    if (t.id === 'maj') return makeChord(c.root, 'sus2'); if (t.id === '7') return makeChord(c.root, '7sus4'); return null; }));
  // borrowed: whole progression in the parallel mode, and single borrowed chords
  const pk = parallelKey(key);
  if (pk.scale.id !== key.scale.id) {
    add('parallel', 'Parallel ' + (pk.scale.id === 'major' ? 'major' : 'minor'), 'Same degrees, taken from the parallel ' + (pk.scale.id === 'major' ? 'major' : 'minor') + ' key', mapCh(c => { const d = degreeStack(c, pk, sz(c), key); if (!d || pk.scale.id === 'minor' || d.root === c.root) return d;
      const deg = pk.scale.iv.indexOf(mod12(c.root - pk.root)); if (deg < 0 || !TERTIAN(typeOf(c))) return null;   // to major: keep roots, change quality
      const t = identify(stackFrom(pk.scale, deg, sz(c), 2).map(x => pk.root + x), c.root); return t ? makeChord(c.root, t.id) : null; }));
    const pref = pk.scale.id === 'minor' ? [3, 5, 6, 1] : [4, 3, 0];   // IV→iv, vi→♭VI, vii, ii  |  v→V, iv→IV, i→I (picardy)
    let n = 0;
    for (const d of pref) {
      if (n >= 2) break;
      const idx = P.findIndex(x => degreeOf(x.ch, key) === d && TERTIAN(typeOf(x.ch)));
      if (idx < 0) continue;
      const b = degreeStack(P[idx].ch, pk, sz(P[idx].ch), key);
      if (!b || sameChord(b, P[idx].ch)) continue;
      add('borrow' + d, 'Borrow ' + roman(b, key), 'Modal mixture: one chord from the parallel key', mapCh((c, i) => i === idx ? b : null)); n++;
    }
  }
  // secondary dominants / ii–V approaches: second half of a slot leads into the next chord
  const approach = (kind) => {
    const np = []; let did = 0;
    P.forEach((x, i) => {
      const nx = P[(i + 1) % P.length].ch, tgtRel = mod12(nx.root - key.root);
      const ok = x.beats >= 2 && tgtRel !== 0 && !(kind === 'iiv' && mod12(x.ch.root - key.root) === 0) && TERTIAN(typeOf(nx)) && !sameChord(x.ch, nx) && (i < P.length - 1 || P.length > 1);
      if (!ok || (kind === 'sec' && did >= 2) || (kind === 'iiv' && did >= 1)) { np.push(x); return; }
      const h = x.beats / 2, minT = typeOf(nx).fam === 'min' || typeOf(nx).fam === 'dim';
      if (kind === 'sec' && x.ch.root === mod12(nx.root + 7) && typeOf(x.ch).fam === 'dom') np.push(x);   // already the dominant of the next chord
      else if (kind === 'sec') { np.push({ch: x.ch, beats: h}, {ch: makeChord(nx.root + 7, '7'), beats: h}); did++; }
      else if (kind === 'iiv' && x.beats >= 4) { np.push({ch: makeChord(nx.root + 2, minT ? 'm7b5' : 'm7'), beats: h}, {ch: makeChord(nx.root + 7, minT ? '7b9' : '7'), beats: h}); did++; }
      else if (kind === 'dim') { np.push({ch: x.ch, beats: h}, {ch: makeChord(nx.root - 1, 'dim7'), beats: h}); did++; }
      else np.push(x);
    });
    return did ? np : null;
  };
  add('secdom', 'Secondary dominants', 'V7 of the next chord on the second half of a bar', approach('sec'));
  add('iiV', 'ii–V approach', 'A ii–V into one chord (jazz cadence)', approach('iiv'));
  add('passdim', 'Passing diminished', 'Chromatic dim7 a half step below the next chord', (() => { const r = approach('dim'); return r; })());
  // tritone substitution of dominants resolving down a fifth
  add('tritone', 'Tritone subs', 'Dominants replaced by the dominant a tritone away', mapCh((c, i) => { const nx = P[(i + 1) % P.length].ch;
    return typeOf(c).fam === 'dom' && mod12(c.root - nx.root) === 7 ? makeChord(c.root + 6, '7') : null; }));
  // dominants: make V chords into 7ths and resolve
  add('domify', 'Stronger cadences', 'Chords a fifth above the next become dominant 7ths', mapCh((c, i) => { const nx = P[(i + 1) % P.length].ch;
    return mod12(c.root - nx.root) === 7 && typeOf(c).fam !== 'dom' && i < P.length - 1 ? makeChord(c.root, '7') : null; }));
  // pedal: everything over the tonic in the bass
  add('pedal', 'Tonic pedal', 'Chords float over a held tonic bass', mapCh(c => c.root === key.root && c.bass == null ? null : Object.assign({}, c, {bass: key.root})));
  // stepwise bass: pick slash bass from chord tones closest to the previous bass
  add('walk', 'Stepwise bass', 'Inversions chosen so the bass line moves by step', (() => {
    let prev = P[0].ch.bass != null ? P[0].ch.bass : P[0].ch.root, did = 0;
    const np = P.map((x, i) => { if (i === 0) return x; const pcs = chordPcs(x.ch);
      const best = pcs.map(pc => ({pc, d: Math.min(mod12(pc - prev), mod12(prev - pc))})).sort((a, b) => (a.d || 9) - (b.d || 9) || (a.pc === x.ch.root ? -1 : 1))[0];
      const pc = best.d <= 2 && best.d > 0 ? best.pc : x.ch.root; prev = pc;
      if (pc !== x.ch.root) { did++; return {ch: Object.assign({}, x.ch, {bass: pc}), beats: x.beats}; } return x; });
    return did ? np : null; })());
  // harmonic rhythm: twice as fast (cycle repeats) / one diatonic step neighbour inserted
  if (P.every(x => x.beats >= 2)) add('double', 'Faster changes', 'Each chord answered by its diatonic neighbour a third below', [].concat(...P.map(x => { const d = degreeOf(x.ch, key);
    if (d < 0 || key.scale.iv.length !== 7) return [x];
    const nb = degreeStack(makeChord(mod12(key.root + key.scale.iv[(d + 5) % 7]), 'maj'), key, Math.min(4, sz(x.ch)), key) || null;
    const nbc = nb || (() => { const r = mod12(key.root + key.scale.iv[(d + 5) % 7]); const t = identify(stackFrom(key.scale, (d + 5) % 7, 3, 2).map(v => key.root + v), r); return t ? makeChord(r, t.id) : null; })();
    return nbc ? [{ch: x.ch, beats: x.beats / 2}, {ch: nbc, beats: x.beats / 2}] : [x]; })));
  // seeded reharmonisations from the substitution engine
  const r = rng((seed || 1) * 7919 + P.length);
  const subs = P.map(x => substitutesFor(x.ch, key, 12).filter(c => { const t = typeOf(c); return (TERTIAN(t) || /^(6|69|m6|add9|madd9|sus)/.test(t.id)) && t.tier <= 3 && c.bass == null; }).slice(0, 5));
  for (let v = 0; v < 4; v++) {
    const amount = [0.35, 0.5, 0.35, 0.7][v];
    let did = 0;
    const np = P.map((x, i) => { if (!subs[i].length || r() > amount) return x; did++; return {ch: subs[i][Math.floor(r() * Math.min(subs[i].length, v < 2 ? 3 : 5))], beats: x.beats}; });
    if (!did) { const i = Math.floor(r() * P.length); if (subs[i].length) np[i] = {ch: subs[i][0], beats: P[i].beats}; }
    add('reharm' + v, ['Reharm', 'Reharm', 'Bold reharm', 'Bold reharm'][v] + ' ' + (v % 2 + 1), v < 2 ? 'A few chords swapped for close substitutes' : 'More, and more colourful, substitutions', np);
  }
  return out.map(({sig, ...o}) => o);
}


/* ------------------------------------------------------ neo-Riemannian (Tonnetz)
   A triad lives on the lattice: pc = 7a + 4b. major root (a,b): notes (a,b) (a,b+1) (a+1,b);
   minor root (a,b): notes (a,b) (a+1,b-1) (a+1,b). */
const NR_OPS = {P: ['P'], L: ['L'], R: ['R'], N: ['R','L','P'], S: ['L','P','R'], H: ['L','P','L']};
const NR_INFO = {P: 'Parallel: C ↔ Cm (third moves a semitone)', L: 'Leading-tone exchange: C ↔ Em', R: 'Relative: C ↔ Am',
  N: 'Nebenverwandt (R·L·P): C ↔ Fm — the minor iv / major V relation', S: 'Slide (L·P·R): C ↔ C♯m — keep the third, slide the rest', H: 'Hexatonic pole (L·P·L): C ↔ A♭m — maximally far, eerie'};
function nrBase(ch) { const f = typeOf(ch).fam; return {root: ch.root, minor: f === 'min' || f === 'dim'}; }
function nrStep(n, op) {   // n = {a, b, minor}
  const {a, b, minor} = n;
  if (op === 'P') return {a, b, minor: !minor};
  if (op === 'R') return minor ? {a: a + 1, b: b - 1, minor: false} : {a: a - 1, b: b + 1, minor: true};
  if (op === 'L') return minor ? {a, b: b - 1, minor: false} : {a, b: b + 1, minor: true};
  return n;
}
const nrPc = n => mod12(7 * n.a + 4 * n.b);
const nrNotes = n => n.minor ? [[n.a, n.b], [n.a + 1, n.b - 1], [n.a + 1, n.b]] : [[n.a, n.b], [n.a, n.b + 1], [n.a + 1, n.b]];
// chain from a start chord: ops like 'PLR' or ['P','N',…]; returns lattice nodes (start first) + chords
function nrChain(start, ops, o) {
  o = o || {};
  const b0 = nrBase(start);
  let n = {a: mod12(7 * b0.root), b: 0, minor: b0.minor};
  const nodes = [n], path = [n];
  for (const op of ops) { for (const st of NR_OPS[op] || []) { n = nrStep(n, st); path.push(n); } nodes.push(n); }
  const toCh = x => makeChord(nrPc(x), o.sevenths ? (x.minor ? 'm7' : 'maj7') : (x.minor ? 'm' : 'maj'));
  return {nodes, path, chords: nodes.map(toCh)};
}
const NR_PRESETS = [
  {id: 'hex', name: 'Hexatonic cycle', ops: 'PLPLP', desc: 'P·L alternating: six triads, back home. Dark, cinematic'},
  {id: 'oct', name: 'Octatonic cycle', ops: 'PRPRPRP', desc: 'P·R alternating: eight triads a minor third apart, back home'},
  {id: 'thirds', name: 'Falling thirds', ops: 'RLRLR', desc: 'R·L: each chord a third below, diatonic-sounding drift'},
  {id: 'rise', name: 'Rising thirds', ops: 'LRLRL', desc: 'L·R: climbing by thirds, bright and lifting'},
  {id: 'epic', name: 'Epic minor (P·L)', ops: 'PLP', desc: 'I → i → ♭VI → ♭vi: film-trailer darkening'},
  {id: 'hero', name: 'Heroic (R·P)', ops: 'RPRP', desc: 'Major chords a minor third apart via relatives'},
  {id: 'slide', name: 'Slide & back', ops: 'SS', desc: 'Shared third, everything else slides: uncanny'},
  {id: 'pole', name: 'Hexatonic pole', ops: 'HH', desc: 'The farthest triad on the cycle and back: horror/sci-fi'},
  {id: 'nebn', name: 'Nebenverwandt', ops: 'NN', desc: 'C ↔ Fm: the minor-plagal colour'},
  {id: 'chrom', name: 'Chromatic mediants', ops: 'LPRP', desc: 'Major triads a major/minor third apart'},
];
function nrRandom(start, len, seed, o) {
  const r = rng(seed * 104729 + 7), ops = [], w = {P: 3, L: 3, R: 3, N: 1, S: 0.6, H: 0.6};
  const keys = Object.keys(w).filter(k => !(o && o.basic) || 'PLR'.includes(k));
  let last = null;
  for (let i = 0; i < len - 1; i++) {
    const cand = keys.filter(k => k !== last || k === 'N');   // never undo the previous move
    const op = pickWeighted(cand, cand.map(k => w[k]), r); ops.push(op); last = op;
  }
  return ops.join('');
}


/* ------------------------------------------------------------ meters
   bar/beat in quarter notes; groups = the bar's grouping in 8th notes (accents fall on group starts) */
const METERS = {__proto__: null,
  '4/4': {bar: 4, beat: 1, sig: [4, 4], groups: [2, 2, 2, 2]},
  '3/4': {bar: 3, beat: 1, sig: [3, 4], groups: [2, 2, 2]},
  '6/8': {bar: 3, beat: 1.5, sig: [6, 8], groups: [3, 3]},
  '12/8': {bar: 6, beat: 1.5, sig: [12, 8], groups: [3, 3, 3, 3]},
  '5/4 (3+2)': {bar: 5, beat: 1, sig: [5, 4], groups: [6, 4], odd: true},
  '5/4 (2+3)': {bar: 5, beat: 1, sig: [5, 4], groups: [4, 6], odd: true},
  '7/8 (2+2+3)': {bar: 3.5, beat: 0.5, sig: [7, 8], groups: [2, 2, 3], odd: true},
  '7/8 (3+2+2)': {bar: 3.5, beat: 0.5, sig: [7, 8], groups: [3, 2, 2], odd: true},
  '7/8 (2+3+2)': {bar: 3.5, beat: 0.5, sig: [7, 8], groups: [2, 3, 2], odd: true},
  '7/4 (4+3)': {bar: 7, beat: 1, sig: [7, 4], groups: [8, 6], odd: true},
};
const meterOf = id => METERS[id] || METERS['4/4'];
// beat offsets (quarters) of the group starts inside one bar
function groupStarts(id) { const m = meterOf(id), out = []; let t = 0; for (const g of m.groups) { out.push(t); t += g / 2; } return out; }
// is song position t (beats) on an accent: a group start (odd meters) or a beat (others)?
function accentAt(id, t) {
  const m = meterOf(id), pos = ((t % m.bar) + m.bar) % m.bar;
  if (m.odd) return groupStarts(id).some(g => Math.abs(g - pos) < 1e-6);
  const q = pos / m.beat; return Math.abs(q - Math.round(q)) < 1e-6;
}

/* ------------------------------------------------- diatonic transposition */
function diatonicShift(ch, key, steps) {
  const sc = key.scale.iv, L = sc.length;
  const rel = mod12(ch.root - key.root);
  const deg = sc.indexOf(rel);
  if (deg < 0) return Object.assign({}, ch, {root: mod12(ch.root + 2 * steps), bass: ch.bass != null ? mod12(ch.bass + 2 * steps) : undefined, fn: undefined, sp: undefined});
  const nd = ((deg + steps) % L + L) % L;
  const root = mod12(key.root + sc[nd]);
  const size = chordIv(ch).length, set = new Set(scalePcs(key)), t0 = typeOf(ch);
  // a slash bass moves the same number of scale steps (C/E → Dm/F)
  const withBass = c => { if (ch.bass != null && ch.bass !== ch.root) { const bd = sc.indexOf(mod12(ch.bass - key.root)), b = bd < 0 ? mod12(ch.bass + root - ch.root) : mod12(key.root + sc[((bd + steps) % L + L) % L]); if (b !== c.root) c.bass = b; } return c; };
  // polychords keep their structure on the new root; scale stacks are stacked again on the new degree
  if (ch.poly) return Object.assign({}, ch, {root, fn: undefined, fnKey: undefined, sp: undefined});
  if (ch.custom) {
    if (!ch.stk) return Object.assign({}, ch, {root, fn: undefined, fnKey: undefined, sp: undefined});
    const st = stackFrom(key.scale, nd, ch.custom.length, ch.stk).map(x => x - sc[nd]), t = identify(st.map(x => root + x), root);
    return t ? makeChord(root, t.id, {voicing: st}) : makeChord(root, 'custom', {cat: ch.cat, custom: st, voicing: st, stk: ch.stk});
  }
  // tertian chords stay tertian: stack thirds on the new degree
  if (L === 7 && ['maj','min','dom','dim','aug'].includes(t0.fam) && !/sus|add|6/.test(t0.id)) {
    const st = stackFrom(key.scale, nd, Math.min(size, 7), 2);
    const t = identify(st.map(x => key.root + x), root);
    if (t) return withBass(makeChord(root, t.id));
  }
  const shape = id => id.replace(/^m(?!aj)/, '');
  const cand = TYPES.filter(t => t.size === size && t.iv.every(i => set.has(mod12(root + i))));
  const tt = cand.find(t => shape(t.id) === shape(t0.id)) || cand.sort((a,b) => a.tier - b.tier || (COMMON[b.id]||0) - (COMMON[a.id]||0))[0];
  return withBass(makeChord(root, tt ? tt.id : ch.t));
}

/* ------------------------------------------------- theory: explain & cadences
   Pure analysis of a progression for the "Why?" panel and the cadence tags.
   items: [{ch, key, beats, top?, low?}]: ch = the chord as it sounds (an inversion carries its bass), key = the key that slot is heard in,
   top / low = pitch classes of the voicing's highest / lowest note (optional; only used to tell perfect from imperfect cadences). */
const Theory = (() => {
  const minorKey = key => key.scale.iv.includes(3) && !key.scale.iv.includes(4);
  const has = (key, rel) => key.scale.iv.includes(mod12(rel));
  const pcsOf = ch => chordPcsX(ch);
  const bassOf = ch => (ch.bass != null ? mod12(ch.bass) : ch.root);
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  function qual(ch) {
    if (ch.poly) return 'poly';
    const s = new Set(chordIv(ch).map(mod12));
    if (s.has(3) && s.has(6) && !s.has(7) && !s.has(4)) return 'dim';
    if (s.has(4) && s.has(10)) return 'dom';
    if (s.has(4) && s.has(8) && !s.has(7)) return 'aug';
    if (s.has(4)) return 'maj';
    if (s.has(3)) return 'min';
    return 'sus';
  }
  const relSet = ch => [...new Set(chordIv(ch).map(mod12))].sort((a, b) => a - b).join(',');
  const MODE_LABEL = {major: 'major', minor: 'minor', dorian: 'Dorian', phrygian: 'Phrygian', lydian: 'Lydian', mixolydian: 'Mixolydian', locrian: 'Locrian',
    harmminor: 'harmonic minor', melminor: 'melodic minor', harmmajor: 'harmonic major'};
  const modeName = (key, sid) => noteName(key.root, key) + ' ' + (MODE_LABEL[sid] || SCALE_BY_ID[sid].name);
  const keyName = key => modeName(key, key.scale.id);
  // the plain triad on every scale note (stacked thirds in 7-note scales)
  const _home = {};
  function homes(key) {
    const ck = key.root + ':' + key.scale.id;
    if (_home[ck]) return _home[ck];
    const set = new Set(scalePcs(key)), out = new Map();
    key.scale.iv.forEach((iv, deg) => {
      const root = mod12(key.root + iv); let t = null;
      if (key.scale.iv.length === 7) { const x = identify(stackFrom(key.scale, deg, 3, 2).map(n => key.root + n), root); t = x ? x.id : null; }
      else t = ['maj', 'm', 'dim', 'aug'].find(id => TYPE_BY_ID[id].iv.every(i => set.has(mod12(root + i)))) || null;
      out.set(root, t);
    });
    return (_home[ck] = out);
  }
  // a scale degree a chord can be "the dominant of": it carries a major or minor triad and is not the tonic
  function target(key, pc) {
    pc = mod12(pc); if (pc === key.root) return null;
    const t = homes(key).get(pc);
    return t === 'maj' || t === 'm' ? {pc, minor: t === 'm', rel: mod12(pc - key.root)} : null;
  }
  function targetLabel(key, tg, next) {
    if (next && next.root === tg.pc && ['maj', 'min', 'dom'].includes(qual(next))) return roman(makeChord(tg.pc, qual(next) === 'min' ? 'm' : 'maj'), key);
    if (tg.rel === 7 && minorKey(key)) return 'V';
    return roman(makeChord(tg.pc, tg.minor ? 'm' : 'maj'), key);
  }
  const targetName = (key, tg, next) => noteName(tg.pc, key) + ((next && next.root === tg.pc ? qual(next) === 'min' : tg.minor) ? ' minor' : ' major');
  const BORROW_MAJ = ['major', 'minor', 'mixolydian', 'lydian', 'dorian', 'harmminor', 'melminor', 'harmmajor', 'phrygian'];
  const BORROW_MIN = ['minor', 'dorian', 'harmminor', 'melminor', 'major', 'phrygian', 'mixolydian', 'lydian', 'harmmajor'];
  // the parallel mode (same tonic) a chord is taken from: the parallel major / minor first, then the nearer modes
  function borrowedFrom(ch, key) {
    const s = new Set(chordIv(ch).map(mod12));
    for (const sid of (minorKey(key) ? BORROW_MIN : BORROW_MAJ)) {
      if (sid === key.scale.id) continue;
      const iv = SCALE_BY_ID[sid].iv, deg = iv.indexOf(mod12(ch.root - key.root));
      // every chord tone must be the right scale step of that mode (so A♭ minor is not "found" in C harmonic minor through B = C♭)
      if (deg >= 0 && [...s].every(x => iv[(deg + toneStep(s, x)) % 7] === mod12(ch.root - key.root + x))) return sid;
    }
    return null;
  }
  const outside = (ch, key) => { const s = new Set(scalePcs(key)); return pcsOf(ch).filter(p => !s.has(p)); };
  const plainRoman = (ch, key) => roman(Object.assign({}, ch, {bass: null, fn: null}), key);

  /* What kind of chord is this in the key?  → {kind, …}; kind 'diatonic' = it belongs to the scale.
     next (optional) is the chord that follows: it settles readings that depend on where the chord goes. */
  function origin(ch, key, next) {
    const out = outside(ch, key);
    if (!out.length) return {kind: 'diatonic'};
    const q = qual(ch), rel = mod12(ch.root - key.root), P = pcsOf(ch), minor = minorKey(key), R = key.root;
    const N = pc => noteName(pc, key), CN = pc => toneName(ch, pc, key), outN = list(out.map(CN));
    if (q === 'poly' || (ch.custom && !(ch.fn && String(ch.fn).startsWith('It')) && relSet(ch) !== '0,4,10'))
      return {kind: 'chromatic', text: `A colour chord with ${out.length === 1 ? 'a note' : 'notes'} from outside the scale (${outN}).`};
    const lt = mod12(R + 11), nr = next ? next.root : null, bor = borrowedFrom(ch, key);
    const rs = relSet(ch);
    // 1. the dominant and the leading-tone chord of a minor key
    if (minor && !has(key, 11) && P.includes(lt)) {
      if (rel === 7 && ['maj', 'dom', 'aug'].includes(q))
        return {kind: 'harmonic-minor', text: `The major V of a minor key: its 3rd, ${N(lt)}, is the raised 7th (the leading tone), taken from ${modeName(key, 'harmminor')}. This is the normal dominant in minor, not an exotic borrowing.`};
      if (rel === 11 && q === 'dim' && P.every(p => [0, 2, 3, 5, 7, 8, 11].includes(mod12(p - R))))
        return {kind: 'harmonic-minor', text: `The leading-tone chord of a minor key, built on the raised 7th, ${N(lt)}, from ${modeName(key, 'harmminor')}. Normal practice in minor.`};
    }
    if (rel === 7 && P.includes(lt) && ['maj', 'dom', 'aug'].includes(q)) {
      if (has(key, 11)) return {kind: 'colour', text: `Still the dominant. ${outN} ${out.length === 1 ? 'is a colour note' : 'are colour notes'} from outside the scale that sharpen its pull.`};
      return {kind: 'borrowed', src: bor || 'major', text: `A major V${bor ? ' borrowed from ' + modeName(key, bor) : ''}: it brings in the leading tone ${N(lt)}, which ${keyName(key)} does not have.`};
    }
    // 2. major tonic in a minor key
    if (minor && rel === 0 && q === 'maj' && !next)
      return {kind: 'picardy', src: 'major', text: `A minor-key phrase that ends on the major tonic (${N(R + 4)} instead of ${N(R + 3)}), borrowed from ${modeName(key, 'major')}.`};
    // 3. augmented sixths (on the lowered 6th, with the raised 4th)
    if (rel === 8 && (rs === '0,4,10' || rs === '0,4,7,10' || rs === '0,4,6,10')) {
      const nrel = next ? mod12(nr - R) : null;
      if (nrel === 1) return {kind: 'secondary', resolves: true, tgt: nr, label: 'V7/♭II', text: `V7/♭II: the dominant of ${N(nr)}, the Neapolitan chord that follows.`};
      const nm = rs === '0,4,10' ? 'Italian' : rs === '0,4,7,10' ? 'German' : 'French';
      const res = nrel === 7 || (nrel === 0 && next && mod12(bassOf(next) - R) === 7);
      return {kind: 'aug6', sub: nm, resolves: next ? res : null, label: (nm === 'German' ? 'Ger' : nm.slice(0, 2)) + '+6',
        text: `${nm} augmented sixth: ${N(R + 8)} and ${N(R + 6)} (an augmented 6th apart) push outward in opposite directions to ${N(R + 7)}, so it leads strongly to V. Jazz hears the same notes as ♭VI7, the tritone substitute of V/V.`
          + (next ? (res ? ' Here it resolves that way.' : ` Here it moves to ${chordNameX(next, key)} instead.`) : '')};
    }
    // 4. Neapolitan
    if (rel === 1 && q === 'maj')
      return {kind: 'neapolitan', label: bassOf(ch) === mod12(R + 5) ? 'N⁶' : 'N', text: `♭II: a major chord on the lowered 2nd degree, ${N(R + 1)}. A dark, dramatic predominant that usually goes to V; classically it stands in first inversion (N⁶, ${N(R + 5)} in the bass).`};
    if (rel === 11 && q === 'dim') return has(key, 11)
      ? {kind: 'borrowed', src: 'harmminor', text: `The leading-tone chord with a diminished 7th: ${outN} ${out.length === 1 ? 'is' : 'are'} borrowed from ${modeName(key, 'harmminor')}, which makes it tenser than the plain vii°.`}
      : {kind: 'borrowed', src: bor || 'harmminor', text: `The leading-tone chord, borrowed from ${modeName(key, bor || 'harmminor')}: it brings in the leading tone ${N(lt)}, which ${keyName(key)} does not have.`};
    // 5. the triad belongs to the key, only added notes are foreign
    const core = [0, q === 'min' || q === 'dim' ? 3 : q === 'sus' ? null : 4, q === 'dim' ? 6 : q === 'aug' ? 8 : 7].filter(x => x != null).map(i => mod12(ch.root + i)).filter(p => P.includes(p));
    const coreIn = core.every(p => !out.includes(p));
    if (coreIn && !(q === 'dom' && out.includes(mod12(ch.root + 10))) && q !== 'sus')
      return {kind: 'colour', text: `The basic chord belongs to the key; ${outN} ${out.length === 1 ? 'is an added colour note' : 'are added colour notes'} from outside the scale.`};
    const mediant = [3, 4, 8, 9].includes(rel);
    const medText = () => `Its root lies a ${rel === 3 || rel === 9 ? 'minor' : 'major'} 3rd ${rel < 6 ? 'above' : 'below'} the tonic, but the chord is not in the key. A sudden change of colour, much used in film music.`;
    const borText = (extra) => `${plainRoman(ch, key)} is borrowed from ${modeName(key, bor)}${bor === 'major' || bor === 'minor' ? ' (the parallel ' + bor + ')' : ''}: same tonic, different scale. ${out.length === 1 ? 'Its ' + outN + ' is' : outN + ' are'} not in ${keyName(key)}.${extra || ''}`;
    if (q === 'dom' || q === 'maj' || q === 'aug') {
      const sec = target(key, ch.root + 5), tri = q === 'dom' ? (mod12(ch.root - 1) === R ? {pc: R, rel: 0, minor} : target(key, ch.root - 1)) : null;
      const suf = TYPE_BY_ID[ch.t] && !ch.custom ? typeOf(ch).rn : '';
      const secOut = resolves => {
        const lab = 'V' + suf + '/' + targetLabel(key, sec, resolves ? next : null), tn = targetName(key, sec, resolves ? next : null);
        return {kind: 'secondary', resolves: next ? resolves : null, tgt: sec.pc, label: lab,
          text: `${lab}, the V of ${tn}. Its 3rd, ${CN(ch.root + 4)}, is a temporary leading tone to ${N(sec.pc)}.`
            + (next ? (resolves ? ' It resolves there, as expected.' : ` Here it does not resolve to ${N(sec.pc)}; it moves to ${chordNameX(next, key)} instead.`) : '')};
      };
      const triOut = resolves => {
        const real = makeChord(ch.root + 6, '7'), tl = tri.rel === 0 ? '' : '/' + targetLabel(key, tri, resolves ? next : null);
        return {kind: 'tritone', resolves: next ? resolves : null, tgt: tri.pc, label: 'subV' + suf + tl,
          text: `subV${suf}${tl}: it stands in for ${chordName(real, key)}, the dominant of ${N(tri.pc)}, a tritone away. Both contain the same tritone (${toneName(real, real.root + 4, key)} and ${toneName(real, real.root + 10, key)}), and the bass slides down a half step to ${N(tri.pc)}.`
            + (next ? (resolves ? ' It resolves there.' : ` Here it moves to ${chordNameX(next, key)} instead.`) : '')};
      };
      if (sec && nr === sec.pc) return secOut(true);
      if (tri && nr === tri.pc) return triOut(true);
      if (minor && rel === 0 && q === 'maj') return {kind: 'borrowed', src: 'major', text: `A major tonic in a minor key, borrowed from ${modeName(key, 'major')} (the parallel major). At the very end of a phrase this is the Picardy third.`};
      if (q === 'dom') {
        if (rel === 1) return triOut(false);
        if (rel === 10) return {kind: 'backdoor', src: bor, label: '♭VII7', text: `♭VII7: it reaches the tonic from a whole step below instead of from V${bor ? '. Borrowed from ' + modeName(key, bor) : ''}.` + (next ? (nr === R ? ' Here it resolves to the tonic.' : '') : '')};
        if (sec) return secOut(false);
        if (bor) return {kind: 'borrowed', src: bor, text: borText((rel === 5 && !minor ? ' In blues, IV7 is simply the normal IV chord.' : '') + (tri ? ` (It could also work as a tritone substitute leading down to ${N(tri.pc)}.)` : ''))};
        if (tri) return triOut(false);
        return {kind: 'chromatic', text: `A dominant-type chord from outside the key (it is the V7 of ${N(ch.root + 5)}). ${outN} ${out.length === 1 ? 'is' : 'are'} not in the scale.`};
      }
      if (sec && !next) return secOut(null);
      if (bor) return {kind: 'borrowed', src: bor, text: borText(sec ? ` (It could also act as the V of ${N(sec.pc)}, but it does not go there.)` : mediant && q === 'maj' ? ' It is also a chromatic mediant of the tonic (roots a 3rd apart).' : '')};
      if (mediant && q === 'maj') return {kind: 'mediant', text: medText() + (sec ? ` (It could have been the V of ${N(sec.pc)}, but it does not go there.)` : '')};
      if (sec) return secOut(false);
      return {kind: 'chromatic', text: `A chromatic chord: ${outN} ${out.length === 1 ? 'is' : 'are'} not in the scale, and it is not one of the usual borrowed or secondary chords.`};
    }
    if (q === 'dim') {
      const t7 = rs === '0,3,6,9', suf = TYPE_BY_ID[ch.t] && !ch.custom ? typeOf(ch).rn : '°';
      // ii of a ii–V into another degree
      if (next && rs === '0,3,6,10' && ['dom', 'maj'].includes(qual(next)) && nr === mod12(ch.root + 5) && target(key, ch.root + 10))
        return {kind: 'relatedII', tgt: mod12(ch.root + 10), label: 'iiø7/' + targetLabel(key, target(key, ch.root + 10)), text: `The ii of a minor ii–V aimed at ${N(ch.root + 10)}: together with the ${chordNameX(next, key)} that follows it prepares that chord.`};
      let lt2 = target(key, ch.root + 1), via = ch.root;
      if (t7 && next && !(lt2 && nr === lt2.pc)) { const p = P.find(x => target(key, x + 1) && mod12(x + 1) === nr); if (p != null) { lt2 = target(key, p + 1); via = p; } }
      const ltOut = resolves => {
        const lab = 'vii' + suf + '/' + targetLabel(key, lt2, resolves ? next : null);
        return {kind: 'secondaryLT', resolves: next ? resolves : null, tgt: lt2.pc, label: lab,
          text: `${lab}. ${CN(via)} is a half step below ${N(lt2.pc)} and pulls up into it, like a dominant of ${targetName(key, lt2, resolves ? next : null)} without its root.`
            + (via !== ch.root ? ' (A diminished 7th chord is symmetrical, so any of its notes can be the leading tone.)' : '')
            + (next ? (resolves ? ' It resolves there.' : ` Here it moves to ${chordNameX(next, key)} instead.`) : '')};
      };
      if (lt2 && nr === lt2.pc) return ltOut(true);
      if (next && mod12(ch.root - nr) === 1 && !(lt2 && !bor && !t7)) return {kind: 'passing', text: `It fills the gap between its neighbours: the bass slides down by half step into ${chordNameX(next, key)}.`};
      if (t7 && rel === 0) return {kind: 'ctdim', text: `It keeps the tonic note ${N(R)} and bends the others a half step away, then falls back into the tonic chord. A decoration, not a new harmony.`};
      if (bor) return {kind: 'borrowed', src: bor, text: borText()};
      if (lt2) return ltOut(false);
      return {kind: 'chromatic', text: `A chromatic diminished chord: usually a passing chord that connects its neighbours by half steps.`};
    }
    if (q === 'min') {
      const tg = target(key, ch.root + 10);
      if (next && ['dom', 'maj'].includes(qual(next)) && nr === mod12(ch.root + 5) && tg && nr !== mod12(R + 7))
        return {kind: 'relatedII', tgt: tg.pc, label: 'ii/' + targetLabel(key, tg), text: `The ii of a ii–V aimed at ${N(tg.pc)}: together with the ${chordNameX(next, key)} that follows it prepares that chord.`};
      if (bor) return {kind: 'borrowed', src: bor, text: borText(rel === 5 && !minor ? ' iv → I is the "minor plagal" ending.' : '')};
      if (mediant) return {kind: 'mediant', text: medText()};
      return {kind: 'chromatic', text: `A chromatic chord: ${outN} ${out.length === 1 ? 'is' : 'are'} not in the scale, and it is not one of the usual borrowed or secondary chords.`};
    }
    if (bor) return {kind: 'borrowed', src: bor, text: borText()};
    return {kind: 'chromatic', text: `A chromatic chord: ${outN} ${out.length === 1 ? 'is' : 'are'} not in the scale.`};
  }

  const SIGNATURE = {dorian: [9, 'raised 6th'], phrygian: [1, 'lowered 2nd'], lydian: [6, 'raised 4th'], mixolydian: [10, 'lowered 7th'], locrian: [6, 'lowered 5th']};
  /* Harmonic function → {fn: 'T'|'S'|'D', role, text}. og = origin(ch, key, next). next (optional) = the chord that follows: ♭VI is a
     tonic stand-in on its own, but a predominant when it leads to the dominant (V, V7, vii° or a cadential 6-4). */
  function func(ch, key, og, next) {
    og = og || origin(ch, key);
    const q = qual(ch), rel = mod12(ch.root - key.root), R = key.root, minor = minorKey(key), I = minor ? 'i' : 'I';
    const N = pc => noteName(pc, key), P = pcsOf(ch), b = mod12(bassOf(ch) - R);
    const T = (role, text) => ({fn: 'T', role, text}), S = (role, text) => ({fn: 'S', role, text}), D = (role, text) => ({fn: 'D', role, text});
    const lt = mod12(R + 11), hasLT = P.includes(lt);
    switch (og.kind) {
      case 'secondary': return D('Dominant of the moment', `Strong tension that points at ${N(og.tgt)}, not at the tonic.`);
      case 'secondaryLT': return D('Dominant of the moment', `A tense dominant without its root: it wants to slide up into ${N(og.tgt)}.`);
      case 'tritone': return D('Dominant (substitute)', `Dominant tension with a chromatic bass: it wants to slide down a half step to ${N(og.tgt)}.`);
      case 'backdoor': return D('Dominant (backdoor)', `A softer, bluesy dominant: it rises a whole step to ${I} instead of falling a 5th.`);
      case 'relatedII': return S('Predominant of the moment', `Sets up the dominant that follows; the pair points at ${N(og.tgt)}.`);
      case 'aug6': return S('Predominant (chromatic)', `The most intense way to approach V: two notes a half step either side of ${N(R + 7)} close in on it.`);
      case 'neapolitan': return S('Predominant (chromatic)', `Builds tension away from home and usually goes to V (often through ${I} with ${N(R + 7)} in the bass).`);
      case 'ctdim': return T('Tonic decoration', `It embellishes ${I}: expect the tonic chord right after it.`);
      case 'mediant': return {fn: harmonicFunction(ch, key), role: 'Colour chord', text: `No clear pull of its own: it is heard as a sudden change of colour against the tonic rather than as tension or release.`};
      case 'passing': return {fn: harmonicFunction(ch, key), role: 'Passing chord', text: `No function of its own: it is a chromatic link between the chords on either side.`};
      case 'picardy': return T('Tonic', `Home, with a bright surprise: the major 3rd makes the ending glow.`);
    }
    if (q === 'poly' || (ch.custom && og.kind === 'chromatic') || (ch.custom && ch.stk))
      return Object.assign({fn: harmonicFunction(ch, key)}, {role: 'Colour chord', text: `Not built in 3rds, so it has no fixed function: it takes its role from the bass note (${N(bassOf(ch))}) and from the chords around it.`});
    // slash chords over the dominant or tonic note
    if (b === 7 && rel !== 7 && (rel === 5 || rel === 2) && q !== 'dom' && q !== 'dim')
      return D('Dominant (sus)', `${plainRoman(ch, key)} over the dominant note ${N(R + 7)}: the bass says V, the chord above softens it. A gentle dominant (V9sus4) that still wants ${I}.`);
    const sus = q === 'sus' ? ' Suspended: the 3rd is replaced by a 4th or 2nd, so it is neither major nor minor and likes to resolve to the plain chord.' : '';
    if (rel === 0) {
      if (q === 'dim' || q === 'aug') return T('Altered tonic', `The tonic note with an unstable ${q === 'aug' ? 'augmented' : 'diminished'} chord on top: no real rest here, it pushes on to the next chord.`);
      return T('Tonic', `Home. Stable, no tension: the phrase can rest here, and any chord can follow.${q === 'dom' ? ' The added ♭7 gives it a blues colour and a slight lean toward IV.' : ''}${sus}`);
    }
    if (rel === 7) {
      if (q === 'min') return D('Dominant (weak)', `The minor v has no leading tone, so its pull to ${I} is gentle: a modal sound rather than a firm close. Usually goes to ${I}, or on to ${minor ? '♭VI' : 'IV'}.`);
      if (q === 'dim') return D('Dominant (weak)', `A diminished chord on the 5th degree: unstable, with no leading tone. It usually falls back to ${I}.`);
      const tt = P.includes(mod12(R + 5)) && hasLT;
      return D('Dominant', `The strongest tension in the key: ${hasLT ? 'its ' + N(lt) + ' is the leading tone, a half step below ' + N(R) : 'it sits a 5th above home'}${tt ? ', and ' + N(lt) + ' with ' + N(R + 5) + ' makes a tritone that wants to close in' : ''}. It wants to resolve to ${I}.${q === 'sus' ? ' Suspended: the 4th delays the leading tone, so the pull is softer.' : q === 'aug' ? ' The raised 5th adds an extra push upward.' : ''}`);
    }
    if (rel === 11 && q === 'dim') return D('Dominant (leading-tone chord)', `Built on the leading tone ${N(lt)}: it works like a V7 without its root and wants to resolve to ${I}.`);
    if (rel === 10 && q !== 'dim') return D('Subtonic (dominant side)', `A whole step below home. It leans back up to ${I}: a softer, modal stand-in for V with no leading tone${minor && (q === 'maj' || q === 'dom') && og.kind === 'diatonic' ? '. It can also go on to ♭III as its dominant' : ''}.${sus}`);
    if (rel === 5) return S('Predominant (subdominant)', `It moves away from home and builds mild tension. It usually goes to V, or straight back to ${I} (the plagal "Amen" motion).${sus}`);
    if (rel === 2) {
      if (q === 'maj' || q === 'dom' || q === 'aug') return S('Predominant (bright II)', `A major chord on the 2nd degree: brighter than ii. It leans toward V, or falls back to ${I} with a floating, Lydian colour.`);
      return S('Predominant', `Mild tension that prepares the dominant: it usually goes to V (ii → V → ${I}).${q === 'dim' ? ' The diminished 5th makes it darker and more urgent.' : ''}${sus}`);
    }
    if (rel === 9 && !minor) {
      if (q === 'min') return T('Tonic family (submediant)', `The relative minor: it shares two notes with I, so it can stand in for the tonic with a sadder colour. Often goes to IV or ii.`);
    }
    if (rel === 4 && q === 'min') return T('Tonic family (mediant)', `A soft stand-in for I (it shares two of its notes) with little pull of its own. Often goes to vi or IV.`);
    if (rel === 3 && q === 'maj') return T('Tonic family (mediant)', minor ? `The relative major: a brighter resting point that shares two notes with i. Often goes to ♭VI, iv or ♭VII.` : `A major chord on the lowered 3rd: the tonic's colour turned dark and bluesy. Often goes to IV or ♭VI.`);
    if (rel === 3 && q === 'aug') return D('Dominant colour', `An augmented chord that contains the leading tone ${N(lt)}: unstable, it leans toward ${I} or ♭VI.`);
    const toDom = next && (() => { const nr = mod12(next.root - R), nq = qual(next), np = pcsOf(next);
      return (nr === 7 && ((np.includes(lt) && ['maj', 'dom', 'aug'].includes(nq)) || (nq === 'sus' && np.includes(R)))) || (nr === 11 && nq === 'dim') || (nr === 0 && (nq === 'maj' || nq === 'min') && mod12(bassOf(next) - R) === 7); })();
    if (rel === 8 && (q === 'maj' || q === 'dom') && minor && toDom)
      return S('Predominant', `Here it leads to the dominant, so it works as a predominant: its root ${N(R + 8)} falls a half step onto the dominant note ${N(R + 7)}. (When it does not go to V, ♭VI is a stand-in for the tonic.)`);
    if (rel === 8 && (q === 'maj' || q === 'dom')) return minor
      ? T('Tonic family (submediant)', `It shares two notes with i, so it can replace the tonic (as after V in a deceptive cadence). Just as often it works as a predominant and goes to V or ♭VII.`)
      : S('Predominant (minor colour)', `A major chord on the lowered 6th: dark subdominant colour. It usually goes to ♭VII or V, or drops straight to I.`);
    if (rel === 1 && q === 'maj') return D('Dominant colour (♭II)', `A half step above home: it wants to fall onto ${I}. This is the signature cadence chord of Phrygian.`);
    if (rel === 6 && q === 'dim') return S('Predominant', `Built on the raised 4th, a half step below the dominant note: it leans up toward V.`);
    if (rel === 9 && q === 'dim') return S('Passing colour', `A diminished chord on the raised 6th: unstable, it usually passes on to ♭VII or V, or back to ${I}.`);
    const f = harmonicFunction(ch, key);
    return {fn: f, role: FN_NAMES[f] + ' area', text: (f === 'T' ? `Closest to the tonic in sound, but with a colour of its own: no strong pull.` : f === 'S' ? `Away from home, mild tension: it tends to move on toward the dominant or back to ${I}.` : `Tension that leans back toward ${I}.`) + sus};
  }

  /* ---------- relation to the previous chord */
  const MOVE = {1: 'up a half step', 2: 'up a whole step', 3: 'up a minor 3rd', 4: 'up a major 3rd', 5: 'up a 4th (= down a 5th)', 6: 'a tritone away', 7: 'up a 5th (= down a 4th)', 8: 'down a major 3rd', 9: 'down a minor 3rd', 10: 'down a whole step', 11: 'down a half step'};
  function motion(prev, cur, key, prevOg) {
    const d = mod12(cur.root - prev.root), N = pc => noteName(pc, key), R = key.root;
    const pa = pcsOf(prev), pb = pcsOf(cur), common = pb.filter(p => pa.includes(p));
    const qa = qual(prev), qb = qual(cur);
    const sh = common.length ? `${common.length} shared note${common.length > 1 ? 's' : ''} (${common.map(p => toneName(cur, p, key)).join(', ')})` : 'no shared notes';
    let t;
    if (d === 0) t = relSet(prev) === relSet(cur) ? (bassOf(prev) !== bassOf(cur) ? `Same chord as before; only the bass moves (${N(bassOf(prev))} → ${N(bassOf(cur))}).` : 'The same chord again.') : `Same root, new colour: ${sh}.`;
    else {
      t = `Root ${MOVE[d]}`;
      if (d === 5) t += ', the strongest root motion';
      t += `; ${sh}.`;
      if ([3, 4, 8, 9].includes(d) && common.length >= 2) t += ' Roots a 3rd apart with two notes held: a very smooth change.';
      else if ([1, 2, 10, 11].includes(d) && common.length === 0) t += ' Step motion with nothing held over: a clear move.';
    }
    prevOg = prevOg || origin(prev, key, cur);
    const pf = func(prev, key, prevOg, cur), pr = mod12(prev.root - R), cr = mod12(cur.root - R);
    const lead = mod12(cur.root - 1), stable = qb === 'maj' || qb === 'min' || qb === 'dom';
    const third = mod12(cur.root + (qb === 'min' || qb === 'dim' ? 3 : 4));
    if (pf.fn === 'D' && pa.includes(lead) && !pb.includes(lead) && stable && ((d === 5 && ['dom', 'maj', 'aug', 'sus'].includes(qa)) || (d === 1 && qa === 'dim'))) {
      t += ` The leading tone ${toneName(prev, lead, key)} resolves up to ${rootName(cur, key)}`;
      const sev = d === 5 ? mod12(prev.root + 10) : mod12(prev.root + 6);
      if (pa.includes(sev) && pb.includes(third) && [1, 2].includes(mod12(sev - third))) t += `, and ${toneName(prev, sev, key)} falls to ${toneName(cur, third, key)}`;
      t += cr === 0 ? ': tension released.' : '.';
    } else if (prevOg.kind === 'tritone' && d === 11) {
      t += ` The tritone substitute resolves: the bass slides down a half step and its tritone closes in, just as from ${chordName(makeChord(prev.root + 6, '7'), key)}.`;
    } else if (pr === 7 && pa.includes(mod12(R + 11)) && ['dom', 'maj', 'aug'].includes(qa) && ((cr === 9 && qb === 'min') || (cr === 8 && qb === 'maj'))) {
      t += ` A deceptive move: the ear expects the tonic, and the leading tone ${N(R + 11)} still rises to ${N(R)}, but the bass steps up to ${N(cur.root)} instead.`;
    } else if ([3, 4, 8, 9].includes(d) && qa === qb && (qa === 'maj' || qa === 'min') && common.length <= 1) {
      t += ' Same chord quality a 3rd away: a chromatic-mediant shift, a sudden change of colour.';
    }
    return t;
  }

  /* ---------- inversions and slash chords */
  const stepOf = (a, b) => { let s = mod12(b - a); if (s > 6) s -= 12; return s; };
  const isStep = s => Math.abs(s) === 1 || Math.abs(s) === 2;
  function bassNote(prev, cur, next, key) {
    const b = bassOf(cur); if (b === cur.root) return null;
    const N = pc => noteName(pc, key), R = key.root, q = qual(cur);
    const iv = mod12(b - cur.root), chordTone = pcsOf(cur).includes(b);
    const tone = !chordTone ? null : iv === 3 || iv === 4 ? '3rd' : iv === 6 || iv === 7 || iv === 8 ? '5th' : iv === 10 || iv === 11 ? '7th' : iv === 9 ? '6th' : iv === 2 ? '9th' : iv === 5 ? '4th' : 'chord tone';
    const invn = tone === '3rd' ? 'first inversion' : tone === '5th' ? 'second inversion' : tone === '7th' ? 'third inversion' : null;
    let t = chordTone ? `${N(b)}, the chord's ${tone}, is in the bass${invn ? ' (' + invn + ')' : ''}.` : `${N(b)} is in the bass, a note that is not part of the chord above it.`;
    const pb = prev ? bassOf(prev) : null, nb = next ? bassOf(next) : null;
    const s1 = pb != null ? stepOf(pb, b) : null, s2 = nb != null ? stepOf(b, nb) : null;
    const rel = mod12(cur.root - R), brel = mod12(b - R);
    if (rel === 0 && brel === 7 && (q === 'maj' || q === 'min') && next && mod12(next.root - R) === 7 && bassOf(next) === next.root && ['maj', 'dom', 'sus', 'aug'].includes(qual(next)))
      t += ` Cadential 6-4: the bass is already on the dominant note, so this is really a decoration of the V that follows. Its upper notes step down into V.`;
    else if (s1 != null && s2 != null && isStep(s1) && isStep(s2) && Math.sign(s1) === Math.sign(s2))
      t += ` Passing bass: ${N(pb)} → ${N(b)} → ${N(nb)} walks ${s1 > 0 ? 'up' : 'down'} by step through this chord, which is why it is inverted.`;
    else if ((pb != null && pb === b) || (nb != null && nb === b))
      t += chordTone ? ` Held bass: ${N(b)} stays in the bass ${pb === b ? 'from the chord before' : 'into the next chord'} while the harmony changes above it.`
        : ` Pedal point: ${N(b)} is held in the bass ${pb === b ? 'from the chord before' : 'into the next chord'} while the chords change above it.`;
    else if (!chordTone && brel === 7 && (rel === 5 || rel === 2)) t += ` With the dominant note underneath, the chord turns into a soft, suspended dominant.`;
    else if (!chordTone && brel === 0) t += ` Tonic pedal: with the home note underneath, the chord sounds like colour floating over the tonic.`;
    else if (!chordTone && brel === 7) t += ` Dominant pedal: the bass holds the tension of V whatever happens above.`;
    else if ((s1 != null && isStep(s1)) || (s2 != null && isStep(s2)))
      t += ` Smooth bass line: it steps ${s1 != null && isStep(s1) ? N(pb) + ' → ' + N(b) : N(b) + ' → ' + N(nb)} instead of leaping to the root ${N(cur.root)}.`;
    else if (tone === '3rd') t += ` First inversion sounds lighter and less final than root position: good for keeping a phrase moving.`;
    else if (tone === '5th') t += ` Second inversion is unstable: it normally passes by quickly or sits over a held bass.`;
    else if (tone === '7th') t += ` The 7th in the bass is restless: it wants to fall by step in the next chord.`;
    return t;
  }

  /* ---------- cadences */
  const CAD_NAMES = {authentic: 'Authentic cadence', half: 'Half cadence', plagal: 'Plagal cadence', deceptive: 'Deceptive cadence', modal: 'Modal cadence'};
  // the cadence made by a → b in key (a2 = the chord before a), or null
  function cadenceOf(a, b, key, a2, bInfo, aInfo) {
    const R = key.root, minor = minorKey(key), I = minor ? 'i' : 'I', N = pc => noteName(pc, key);
    const ra = mod12(a.root - R), rb = mod12(b.root - R), qa = qual(a), qb = qual(b), pa = pcsOf(a), lt = mod12(R + 11);
    if (qa === 'poly' || qb === 'poly') return null;
    const mk = (type, sub, name, text) => ({type, sub: sub || null, tag: type, name: name || CAD_NAMES[type], text});
    const aSus = ra === 7 && qa === 'sus' && pa.includes(R);   // Vsus4, V7sus4
    const aDom = (ra === 7 && pa.includes(lt) && ['maj', 'dom', 'aug'].includes(qa)) || aSus;
    const aLT = ra === 11 && qa === 'dim';
    const aSusDom = aSus || (mod12(bassOf(a) - R) === 7 && (ra === 5 || ra === 2) && qa !== 'dom' && qa !== 'dim');
    const tonic = rb === 0 && (qb === 'maj' || qb === 'min' || (qb === 'dom' && outside(b, key).length === 0));
    const pic = tonic && minor && qb === 'maj' ? ' The major tonic at the end of a minor phrase is a Picardy third.' : '';
    if (tonic) {
      const bRoot = bassOf(b) === b.root && (bInfo == null || bInfo.low == null || bInfo.low === b.root);
      if (aDom || aLT || aSusDom) {
        const aRoot = aDom && bassOf(a) === a.root && (aInfo == null || aInfo.low == null || aInfo.low === a.root);
        const top = bInfo && bInfo.top != null ? bInfo.top : null;
        let sub = null;
        if (!aRoot || !bRoot || aLT || aSusDom) sub = 'imperfect'; else if (top != null) sub = top === R ? 'perfect' : 'imperfect';
        const why = sub === 'perfect' ? ` Perfect: both chords are in root position and the tonic note ${N(R)} is on top, the most final ending there is.`
          : sub === 'imperfect' ? ` Imperfect: ${aLT ? 'the leading-tone chord stands in for V' : aSusDom ? 'the dominant is a softer sus chord' : !aRoot || !bRoot ? 'one of the chords is inverted' : 'the top note is ' + N(top) + ', not the tonic ' + N(R)}, so it closes less firmly than a perfect cadence.` : '';
        return mk('authentic', sub, (sub ? sub[0].toUpperCase() + sub.slice(1) + ' authentic' : 'Authentic') + ' cadence', `${roman(a, key)} → ${plainRoman(b, key)}: dominant to tonic, the full stop of harmony. Tension, then home.${why}${pic}`);
      }
      if (ra === 1 && qa === 'dom') return mk('authentic', 'tritone', 'Tritone-substitute cadence', `♭II7 → ${I}: the tritone substitute stands in for V7 and slides down a half step to the tonic. A jazz version of the authentic cadence.${pic}`);
      if (ra === 5 && qa !== 'dim') {
        const mp = !minor && qa === 'min';
        return mk('plagal', mp ? 'minor' : null, mp ? 'Minor plagal cadence' : 'Plagal cadence', `${plainRoman(a, key)} → ${I}: subdominant to tonic, the "Amen" ending. Softer than V → ${I} because there is no leading tone.${mp ? ' The borrowed minor iv adds a bittersweet half-step fall (' + N(R + 8) + ' → ' + N(R + 7) + ').' : ''}${pic}`);
      }
      if (ra === 10 && (qa === 'maj' || qa === 'dom' || qa === 'min'))
        return mk('modal', 'subtonic', qa === 'dom' ? 'Backdoor cadence' : a2 && mod12(a2.root - R) === 8 && qual(a2) === 'maj' ? 'Aeolian cadence' : 'Subtonic cadence',
          qa === 'dom' ? `♭VII7 → ${I}: the "backdoor" ending, reaching home from a whole step below.${pic}`
            : `${plainRoman(a, key)} → ${I}: the close arrives from a whole step below, with no leading tone. The modal (Mixolydian / Aeolian) ending of rock and folk${a2 && mod12(a2.root - R) === 8 && qual(a2) === 'maj' ? '; with ♭VI before it this is the "Aeolian cadence" (♭VI → ♭VII → ' + I + ')' : ''}.${pic}`);
      if (ra === 7 && qa === 'min') return mk('modal', 'minor-v', 'Modal cadence (minor v)', `v → ${I}: dominant to tonic without a leading tone. It closes, but gently: the sound of natural minor and the modes.${pic}`);
      if (ra === 1 && qa === 'maj') return mk('modal', 'phrygian', 'Phrygian cadence', `♭II → ${I}: the close falls onto the tonic from a half step above, the signature ending of Phrygian.${pic}`);
      if (ra === 2 && qa === 'maj' && has(key, 6)) return mk('modal', 'lydian', 'Lydian cadence', `II → I: the bright major II falls a whole step to the tonic, the signature move of Lydian.`);
      return null;
    }
    const bDom = rb === 7 && ((pcsOf(b).includes(lt) && ['maj', 'dom', 'aug'].includes(qb)) || (qb === 'sus' && pcsOf(b).includes(R)));
    if (bDom && ra !== 7) {
      if (minor && ra === 5 && qa === 'min' && mod12(bassOf(a) - R) === 8)
        return mk('half', 'phrygian', 'Phrygian half cadence', `iv⁶ → V: the bass falls a half step (${N(R + 8)} → ${N(R + 7)}) onto the dominant. A half cadence special to minor keys.`);
      const og = origin(a, key, b);
      const extra = og.kind === 'secondary' ? ' The V/V before it makes the arrival on V stronger.' : og.kind === 'aug6' ? ' The augmented sixth before it makes the arrival on V very strong.' : ra === 0 && mod12(bassOf(a) - R) === 7 ? ' The 6-4 chord before it is a decoration of V.' : '';
      return mk('half', null, null, `The phrase stops on V: an open ending, like a comma or a question. The ear waits for the tonic.${extra}`);
    }
    if ((aDom || aLT) && ((rb === 9 && qb === 'min' && !minor) || (rb === 8 && qb === 'maj')))
      return mk('deceptive', rb === 8 && !minor ? 'chromatic' : null, null, `${plainRoman(a, key)} → ${plainRoman(b, key)}: the dominant promises the tonic, but ${plainRoman(b, key)} arrives instead. It shares two notes with ${I}, so it feels like a detour rather than a stop.${rb === 8 && !minor ? ' Here the surprise chord is borrowed from the parallel minor.' : ''}`);
    return null;
  }
  /* Cadences of a progression: one entry per slot, null or {type, sub, tag, name, text, at: 'end'|'phrase'} on the chord a phrase ends on.
     Phrases end at the end of the section and, in sections of 8, 12, 16… bars, every 4 bars. opts: {bar: beats per bar} */
  function cadences(items, opts) {
    const bar = (opts && opts.bar) || 4, n = items.length, out = new Array(n).fill(null);
    if (n < 2) return out;
    const ends = []; let t = 0; items.forEach(x => { t += +x.beats || 0; ends.push(t); });
    const bars = t / bar, bounds = [];
    if (bars >= 8 && Math.abs(bars - Math.round(bars)) < 1e-6 && Math.round(bars) % 4 === 0) for (let k = 4; k < bars - 1e-6; k += 4) bounds.push(k * bar);
    for (let j = 1; j < n; j++) {
      const last = j === n - 1, mid = !last && bounds.some(x => Math.abs(x - ends[j]) < 1e-6);
      if (!last && !mid) continue;
      if (mid && (+items[j].beats || 0) + 1e-6 < (+items[j - 1].beats || 0)) continue;   // a phrase rests on its last chord
      const key = items[j].key; let a = j - 1;
      // the arrival chord is restruck (V7sus4 → V7, I → Imaj7, V | V): the cadence is made by the chord before it
      if ([0, 7].includes(mod12(items[j].ch.root - key.root))) while (a > 0 && items[a].ch.root === items[j].ch.root) a--;
      const c = cadenceOf(items[a].ch, items[j].ch, key, a > 0 ? items[a - 1].ch : null, items[j], items[a]);
      if (c) {
        c.at = last ? 'end' : 'phrase';
        if (last && c.type === 'half' && mod12(items[0].ch.root - items[0].key.root) === 0) c.text += ' When the section loops, this V resolves into the tonic at the start.';
        out[j] = c;
      }
    }
    return out;
  }

  /* Everything the "Why?" panel says about slot i → {fn, role, lines: [{h, t}], cad, origin}. */
  function explain(items, i, opts) {
    const it = items[i]; if (!it) return null;
    const key = it.key, ch = it.ch, prev = i > 0 ? items[i - 1].ch : null, next = i + 1 < items.length ? items[i + 1].ch : null;
    const og = origin(ch, key, next), f = func(ch, key, og, next), lines = [];
    lines.push({h: f.role, t: f.text, k: 'fn'});
    if (og.kind !== 'diatonic') lines.push({h: KIND_LABEL[og.kind], t: og.text, k: 'origin'});
    else {
      const sg = SIGNATURE[key.scale.id];
      if (sg && pcsOf(ch).includes(mod12(key.root + sg[0])) && mod12(ch.root - key.root) !== 0)
        lines.push({h: 'Mode colour', t: `Contains ${noteName(key.root + sg[0], key)}, the ${sg[1]} that makes ${MODE_LABEL[key.scale.id]} sound like ${MODE_LABEL[key.scale.id]}.`, k: 'mode'});
    }
    if (i > 0 && items[i - 1].key && (items[i - 1].key.root !== key.root || items[i - 1].key.scale.id !== key.scale.id)) lines.push({h: 'New key', t: `From this chord on, the harmony is heard in ${keyName(key)}.`, k: 'key'});
    if (prev) lines.push({h: 'From ' + chordNameX(prev, items[i - 1].key || key), t: motion(prev, ch, key), k: 'motion'});
    const bn = bassNote(prev, ch, next, key);
    if (bn) lines.push({h: 'Bass', t: bn, k: 'bass'});
    const cad = opts && opts.cadences ? opts.cadences[i] : cadences(items, opts)[i];
    if (cad) lines.push({h: cad.name, t: cad.text, k: 'cadence'});
    const nc = opts && opts.cadences ? opts.cadences[i + 1] : cadences(items, opts)[i + 1];
    if (nc && !cad) lines.push({h: 'Sets up', t: `the ${nc.type === 'modal' ? 'modal' : nc.type} cadence that lands on the next chord.`, k: 'cadnext'});
    return {fn: f.fn, role: f.role, lines, cad: cad || null, origin: og};
  }

  /* ------------------------------------------------------------ song analysis ("Analyse my song")
     Pure functions over a plain song model, shared by the analysis panel and by later learning tools (quizzes, challenges, maps):
       model  = {title?, sections: [{name, key, meter | bar, items: [{ch, key?, beats, top?, low?}], ref?}], chain?: [{s, n}]}
                key = {root, scale, accidentals?} (a resolved key, as everywhere in Theory); an item without its own key is heard in its
                section's key; meter = an id of METERS (or any label together with bar = beats per bar); chain = the song order as
                indexes into sections with repeat counts (default: every section once); ref = the caller's own id for the section.
       view(items, {bar})          → one token per chord: degree, quality, numeral, function, origin, bar…
       harmonicRhythm(items, bar)  → how often the chords change, and where that speeds up or slows down
       matchPatterns(items, {bar}) → named progressions found in a chord list
       modulation(prev, cur, next, A, B) → how a key change is reached
       analyse(model, opts)        → the whole structured result;  report(result) → the same as plain text */
  const EPS = 1e-6;
  const sameKey = (a, b) => !!a && !!b && a.root === b.root && a.scale.id === b.scale.id;
  const modeOf = key => has(key, 4) ? 'major' : has(key, 3) ? 'minor' : 'other';
  const num = x => String(+(+x).toFixed(2));
  const barsText = (a, b) => a === b || b == null ? 'bar ' + a : 'bars ' + a + '–' + b;
  const plural = (n, w) => num(n) + ' ' + w + (+num(n) === 1 ? '' : 's');
  const firstSentence = s => { const m = String(s || '').match(/^.*?[.!?](?=\s|$)/); return m ? m[0] : String(s || ''); };
  const KIND_LABEL = {borrowed: 'Borrowed chord', secondary: 'Secondary dominant', secondaryLT: 'Secondary leading-tone', tritone: 'Tritone substitute', neapolitan: 'Neapolitan',
    aug6: 'Augmented sixth', mediant: 'Chromatic mediant', passing: 'Passing diminished', 'harmonic-minor': 'Harmonic minor', picardy: 'Picardy third', backdoor: 'Backdoor dominant',
    relatedII: 'Related ii', ctdim: 'Common-tone diminished', colour: 'Colour notes', chromatic: 'Chromatic'};
  const klass = q => q === 'maj' || q === 'dom' || q === 'aug' ? 'M' : q === 'min' ? 'm' : q === 'dim' ? 'o' : q === 'sus' ? 's' : 'x';
  const sameChord = (a, b) => a.root === b.root && relSet(a) === relSet(b) && bassOf(a) === bassOf(b);

  /* One token per chord of a section. */
  function view(items, opts) {
    const bar = (opts && +opts.bar) || 4, out = []; let t = 0;
    (items || []).forEach((it, i) => {
      const key = it.key, ch = it.ch, next = items[i + 1] ? items[i + 1].ch : null, beats = Math.max(0, +it.beats || 0);
      const og = origin(ch, key, next), f = func(ch, key, og, next), q = qual(ch), b0 = Math.floor(t / bar + EPS) + 1;
      out.push({i, ch, key, beats, start: t, bar: b0, endBar: Math.max(b0, Math.ceil((t + beats) / bar - EPS)), rel: mod12(ch.root - key.root), q, cls: klass(q), bass: bassOf(ch),
        rn: roman(ch, key), name: chordNameX(ch, key), fn: f.fn, role: f.role, origin: og, keyChange: i > 0 && !sameKey(items[i - 1].key, key)});
      t += beats;
    });
    return out;
  }
  const asTokens = (x, opts) => (x && x.length && x[0].rn != null && x[0].origin ? x : view(x || [], opts));
  // the short reason a chord from outside the key is there
  function brief(tk) {
    const og = tk.origin, key = tk.key, N = pc => noteName(pc, key);
    const lab = og.label && og.label !== tk.rn ? og.label + ', ' : '';
    const res = og.resolves === true ? ', and it resolves there' : og.resolves === false ? ', but it does not resolve there' : '';
    switch (og.kind) {
      case 'borrowed': return og.src ? `borrowed from ${modeName(key, og.src)}${og.src === 'major' || og.src === 'minor' ? ' (the parallel ' + og.src + ')' : ''}` : 'borrowed from a parallel mode';
      case 'secondary': return `${lab}a secondary dominant, the V of ${N(og.tgt)}${res}`;
      case 'secondaryLT': return `${lab}a secondary leading-tone chord that pulls up into ${N(og.tgt)}${res}`;
      case 'tritone': return `${lab}a tritone substitute that slides down a half step to ${N(og.tgt)}${res}`;
      case 'neapolitan': return 'the Neapolitan (♭II), a dark predominant that usually goes to V';
      case 'aug6': return `${og.sub} augmented sixth, the most intense approach to V`;
      case 'mediant': return 'a chromatic mediant: a sudden change of colour a 3rd away from the tonic';
      case 'passing': return 'a passing diminished chord that links its neighbours by half step';
      case 'picardy': return 'a Picardy third: the major tonic ending a minor phrase';
      case 'backdoor': return '♭VII7, the backdoor dominant: it reaches the tonic from a whole step below';
      case 'relatedII': return `${lab}the ii of a ii–V aimed at ${N(og.tgt)}`;
      case 'ctdim': return 'a common-tone diminished chord that decorates the tonic';
      default: return 'a chromatic chord from outside the key';
    }
  }

  /* ---------- harmonic rhythm: how often the chords change */
  function rateText(d, bar) {
    const r = bar / d, k = d / bar;
    if (Math.abs(r - 1) < EPS) return 'one chord per bar';
    if (r > 1 && Math.abs(r - Math.round(r)) < EPS) return Math.round(r) + ' chords per bar';
    if (k > 1 && Math.abs(k - Math.round(k)) < EPS) return 'one chord every ' + Math.round(k) + ' bars';
    return 'a new chord every ' + plural(d, 'beat');
  }
  function harmonicRhythm(items, bar) {
    bar = +bar || 4;
    const ch = []; let t = 0;   // the chord changes: a restruck chord counts as held
    (items || []).forEach((it, i) => { const b = Math.max(0, +it.beats || 0);
      if (ch.length && sameChord(ch[ch.length - 1].ch, it.ch) && sameKey(ch[ch.length - 1].key, it.key)) { ch[ch.length - 1].d += b; ch[ch.length - 1].n++; } else ch.push({i, ch: it.ch, key: it.key, t, d: b, n: 1});
      t += b; });
    const total = t, bars = total / bar, out = {bars, beats: total, changes: ch.length, perBar: bars > 0 ? ch.length / bars : 0, even: null, base: null, fast: [], slow: [], text: ''};
    if (!ch.length || total <= 0) return out;
    const tally = new Map(); ch.forEach(c => { const k = num(c.d); tally.set(k, (tally.get(k) || 0) + c.d); });   // weighted by time: the prevailing pace
    const base = +[...tally.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    out.base = base;
    const barOfT = x => Math.floor(x / bar + EPS) + 1, endBar = c => Math.max(barOfT(c.t), Math.ceil((c.t + c.d) / bar - EPS));
    if (ch.every(c => Math.abs(c.d - base) < EPS)) { out.even = base; out.text = ch.length === 1 ? (ch[0].n > 1 ? 'the same chord throughout' : 'a single chord held throughout') : rateText(base, bar) + ' throughout'; return out; }
    let run = null;
    const flush = () => { if (run) { (run.kind === 'fast' ? out.fast : out.slow).push({from: barOfT(run.a.t), to: endBar(run.b), n: run.n, i: run.a.i, d: run.dmin, restruck: run.a === run.b && run.a.n > 1, name: chordNameX(run.a.ch, run.a.key)}); run = null; } };
    ch.forEach(c => { const kind = c.d < base - EPS ? 'fast' : c.d > base + EPS ? 'slow' : null;
      if (!kind || (run && run.kind !== kind)) flush();
      if (kind) { if (!run) run = {kind, a: c, b: c, n: 0, dmin: c.d}; run.b = c; run.n++; run.dmin = Math.min(run.dmin, c.d); } });
    flush();
    const parts = ['mostly ' + rateText(base, bar)];
    if (out.fast.length) parts.push('speeds up in ' + list(out.fast.slice(0, 3).map(f => barsText(f.from, f.to))) + (out.fast.length > 3 ? ' and elsewhere' : '') + ` (${rateText(out.fast[0].d, bar).replace(/^one chord/, 'a chord').replace(/^a new chord/, 'a chord')})`);
    // a chord that is really held longer slows the harmony down; the same chord played again in the next slot is not "held": say what happens
    const held = out.slow.filter(f => !f.restruck), again = out.slow.filter(f => f.restruck);
    if (held.length) parts.push('slows down in ' + list(held.slice(0, 3).map(f => barsText(f.from, f.to))) + (held.length > 3 ? ' and elsewhere' : '') + (held.length === 1 ? ` (${held[0].name} is held longer)` : ' (a chord is held longer)'));
    if (again.length) parts.push('the harmony stays put in ' + list(again.slice(0, 3).map(f => barsText(f.from, f.to))) + (again.length > 3 ? ' and elsewhere' : '') + (again.length === 1 ? ` (${again[0].name} is played again)` : ' (the same chord is played again)'));
    out.text = parts.join('; ');
    return out;
  }

  /* ---------- named progressions
     Written as numerals against a major scale (I = 0, ♭III = 3 …): upper case = major or dominant chord, lower case = minor, ° = diminished,
     a trailing 7 = must be a dominant 7th. mode = the key's 3rd ('major' | 'minor'). Matching works on the chords with restruck chords merged
     (V | V7 and Vsus4 → V count once) and never crosses a key change. */
  const DEG = {I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11};
  function parseSeq(s) {
    return s.trim().split(/\s+/).map(tok => { const m = tok.match(/^(b|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(o)?(7)?$/);
      return {rel: mod12(DEG[m[2].toUpperCase()] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0)), c: m[4] ? 'D' : m[3] ? 'o' : m[2] === m[2].toUpperCase() ? 'M' : 'm'}; });
  }
  const P = (id, mode, seq, name, text, prio, extra) => Object.assign({id, mode, seq: parseSeq(seq), numerals: seq.replace(/b/g, '♭').replace(/o/g, '°').split(/\s+/).join('–'), name, text, prio: prio || 50}, extra);
  const AXIS = 'Four chords that loop for ever: tonic, dominant, relative minor, subdominant. It never makes a full cadence, so it can start on any of its chords.';
  const PATTERNS = [
    P('canon', 'major', 'I V vi iii IV I IV V', 'Pachelbel (Canon) progression', 'The bass falls a 4th and rises a step, three times over, then turns round on V. Eight chords that have carried tunes for three centuries.', 90),
    P('canon', 'major', 'I V vi iii IV I ii V', 'Pachelbel (Canon) progression', 'The bass falls a 4th and rises a step, three times over, then turns round through ii–V.', 90),
    P('canon', 'major', 'I V vi iii IV', 'Canon opening (I–V–vi–iii–IV)', 'The first five chords of the Pachelbel progression: the bass falls a 4th, then rises a step, twice.', 72),
    P('andalusian', 'minor', 'i bVII bVI V', 'Andalusian cadence', 'The bass walks down four notes from the tonic to the dominant, and the major V pulls back to the start. The sound of flamenco.', 80),
    P('andalusian', 'major', 'vi V IV III', 'Andalusian cadence (on vi)', 'Heard from the relative minor this is i–♭VII–♭VI–V: a stepwise descent onto a major chord that pulls back to vi.', 80),
    P('axis', 'major', 'I V vi IV', 'Axis progression (I–V–vi–IV)', AXIS, 70),
    P('axis', 'major', 'vi IV I V', 'Axis progression from vi (vi–IV–I–V)', AXIS + ' Starting on vi gives it a minor, more wistful tint.', 70),
    P('axis', 'major', 'IV I V vi', 'Axis progression, rotated (IV–I–V–vi)', AXIS, 69),
    P('axis', 'major', 'V vi IV I', 'Axis progression, rotated (V–vi–IV–I)', AXIS, 69),
    P('axis', 'minor', 'i bVI bIII bVII', 'Axis progression in minor (i–♭VI–♭III–♭VII)', 'The four-chord pop loop heard from its minor side: the same chords as vi–IV–I–V in the relative major.', 70),
    P('axis', 'minor', 'bIII bVII i bVI', 'Axis progression (I–V–vi–IV of the relative major)', 'These are the chords of I–V–vi–IV in the relative major; the loop starts on ♭III here.', 69),
    P('axis', 'minor', 'bVI bIII bVII i', 'Axis progression, rotated (♭VI–♭III–♭VII–i)', 'The four-chord pop loop, started on ♭VI and coming home to i last.', 69),
    P('axis', 'minor', 'bVII i bVI bIII', 'Axis progression, rotated (♭VII–i–♭VI–♭III)', 'The four-chord pop loop heard from its minor side, started on ♭VII.', 69),
    P('doowop', 'major', 'I vi IV V', '50s (doo-wop) progression', 'Tonic, relative minor, subdominant, dominant: every chord leads to the next and V pulls back to I. The loop behind countless 1950s ballads.', 70),
    P('turnaround', 'major', 'I vi ii V', 'I–vi–ii–V turnaround', 'The doo-wop loop with ii in place of IV: from vi the roots fall in 5ths (vi–ii–V) back to I. The standard jazz turnaround.', 68),
    P('royalroad', 'major', 'IV V iii vi', 'Royal Road progression (IV–V–iii–vi)', 'IV and V build up, but instead of I the music slips to iii and settles on vi: bittersweet, always in motion. A staple of Japanese pop.', 70),
    P('royalroad', 'minor', 'bVI bVII v i', 'Royal Road progression (♭VI–♭VII–v–i)', 'The Royal Road (IV–V–iii–vi of the relative major) heard from its minor side: it climbs, then settles on the minor tonic.', 70),
    P('backdoor', 'major', 'iv bVII7 I', 'Backdoor ii–V', 'iv–♭VII7–I: a ii–V borrowed from the parallel minor side that reaches the tonic from a whole step below instead of from V.', 66),
    P('iiVI', 'major', 'ii V I', 'ii–V–I', 'Predominant, dominant, tonic, with the roots falling in 5ths: the basic sentence of tonal harmony and the backbone of jazz.', 50, {wrap: true}),
    P('iiVi', 'minor', 'iio V i', 'Minor ii–V–i', 'The minor-key ii–V–i: a diminished ii (half-diminished as a 7th chord), a major V (borrowing the leading tone) and the minor tonic.', 50, {wrap: true}),
    P('aeolian', 'minor', 'bVI bVII i', 'Aeolian cadence (♭VI–♭VII–i)', 'Two major chords climb by whole steps into the minor tonic: a strong close without a leading tone, loved by rock and film music.', 45, {wrap: true}),
    P('aeolian', 'major', 'bVI bVII I', '♭VI–♭VII–I (borrowed Aeolian cadence)', 'Two chords borrowed from the parallel minor climb by whole steps into the major tonic: a heroic, video-game-fanfare ending.', 45, {wrap: true}),
    P('mixo', 'major', 'bVII IV I', 'Mixolydian ♭VII–IV–I', 'The roots fall by 4ths twice to reach the tonic (a "double plagal" close). No leading tone anywhere: the sound of classic rock.', 45, {wrap: true}),
  ];
  const CADENTIAL = ['iiVI', 'iiVi', 'backdoor'];
  const PATTERN_IDS = [...new Set(PATTERNS.map(p => p.id))].concat(['blues', 'circle', 'descbass', 'cliche', 'amen']);
  /* The chords of a named progression in a key (for quizzes, examples, challenges) → [chord] or null. */
  function patternChords(id, key) {
    if (id === 'blues') return [0, 0, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7].map(r => makeChord(key.root + r, minorKey(key) ? (r === 7 ? '7' : 'm7') : '7'));
    const p = PATTERNS.find(x => x.id === id && x.mode === (minorKey(key) ? 'minor' : 'major')) || PATTERNS.find(x => x.id === id);
    return p ? p.seq.map(s => makeChord(key.root + s.rel, s.c === 'm' ? 'm' : s.c === 'o' ? 'dim' : s.c === 'D' ? '7' : 'maj')) : null;
  }
  // restruck chords merged: same key, same root, same triad (a sus chord joins its neighbour)
  function stepsOf(tokens) {
    const out = [];
    tokens.forEach(tk => { const L = out[out.length - 1];
      if (L && sameKey(L.key, tk.key) && L.rel === tk.rel && (L.c === tk.cls || L.c === 's' || tk.cls === 's')) { L.to = tk.i; if (L.c === 's') L.c = tk.cls; L.dom = L.dom || tk.q === 'dom'; L.end = tk.start + tk.beats; }
      else out.push({from: tk.i, to: tk.i, rel: tk.rel, c: tk.cls, dom: tk.q === 'dom', key: tk.key, start: tk.start, end: tk.start + tk.beats, abs: tk.ch.root}); });
    return out;
  }
  const stepFits = (st, sp) => st.rel === sp.rel && (sp.c === 'D' ? st.dom : st.c === sp.c || (st.c === 's' && sp.c !== 'o'));
  function matchBlues(tokens, bar) {
    const n = tokens.length; if (n < 3) return null;
    const key = tokens[0].key; if (tokens.some(t => !sameKey(t.key, key))) return null;
    const total = tokens[n - 1].start + tokens[n - 1].beats, unit = total / 12;
    if (![0.5, 1, 2].some(k => Math.abs(unit - k * bar) < EPS)) return null;
    const c0 = tokens[0].cls; if (tokens[0].rel !== 0 || (c0 !== 'M' && c0 !== 'm')) return null;
    const minor = c0 === 'm', I = minor ? 'm' : 'M';
    // what each of the 12 units may hold: [degree, classes]
    const ok = minor
      ? [[[0, I]], [[0, I], [5, 'm']], [[0, I]], [[0, I]], [[5, 'm']], [[5, 'm']], [[0, I]], [[0, I]], [[8, 'M'], [7, 'Mm'], [2, 'o']], [[7, 'Mm'], [5, 'm']], [[0, I]], null]
      : [[[0, I]], [[0, I], [5, 'M']], [[0, I]], [[0, I]], [[5, 'M']], [[5, 'M']], [[0, I]], [[0, I], [9, 'M'], [4, 'm']], [[7, 'M'], [2, 'mM']], [[5, 'M'], [7, 'M']], [[0, I]], null];
    const at = new Array(12).fill(null).map(() => []);
    for (const tk of tokens) {
      const a = Math.floor(tk.start / unit + EPS), b = Math.max(a, Math.ceil((tk.start + tk.beats) / unit - EPS) - 1);
      for (let u = a; u <= b && u < 12; u++) { at[u].push(tk); if (ok[u] && !ok[u].some(([r, cs]) => tk.rel === r && cs.includes(tk.cls))) return null; }
    }
    if (at.slice(0, 11).some(x => !x.length)) return null;
    if (!at[7].some(t => t.rel === 0)) return null;
    const r8 = at[8][0].rel, r9 = at[9][at[9].length - 1].rel;
    if (!(r8 === 7 || r9 === 7)) return null;   // the dominant must arrive in bars 9–10
    const quick = at[1].some(t => t.rel === 5), jazz = r8 === 2 && r9 === 7;
    return {id: 'blues', prio: 100, from: 0, to: n - 1, wraps: false,
      name: (minor ? 'Minor 12-bar blues' : '12-bar blues') + (quick ? ' (quick change)' : '') + (jazz ? ' (ii–V in bars 9–10)' : ''),
      text: `Three four-bar lines: four bars of ${minor ? 'i' : 'I'}, two of ${minor ? 'iv' : 'IV'} and two back home, then the dominant line (${jazz ? 'ii–V' : r8 === 8 ? '♭VI–V' : r9 === 5 ? 'V–IV' : 'V'}) and a turnaround.`
        + (quick ? ' Bar 2 already visits IV: the "quick change".' : '') + (!minor && tokens.some(t => t.q === 'dom' && t.rel !== 7) ? ' The dominant-7th chords on I and IV are the blues colour itself, not real secondary dominants.' : '')};
  }
  /* Named progressions in a chord list → [{id, name, text, from, to, wraps, bars: [first, last], numerals}], strongest first, never overlapping
     (except the plagal "Amen", which is a cadence). items: [{ch, key, beats}] or the tokens from view(). opts: {bar, cadences, loop} */
  function matchPatterns(items, opts) {
    const bar = (opts && +opts.bar) || 4, tokens = asTokens(items, opts), n = tokens.length, cand = [];
    if (!n) return [];
    const loop = !opts || opts.loop !== false;
    const blues = matchBlues(tokens, bar); if (blues) cand.push(blues);
    // key regions
    const regions = []; tokens.forEach(tk => { const L = regions[regions.length - 1]; if (L && sameKey(L[0].key, tk.key)) L.push(tk); else regions.push([tk]); });
    regions.forEach(reg => {
      const key = reg[0].key, mode = modeOf(key), steps = stepsOf(reg), m = steps.length, whole = regions.length === 1;
      // fixed patterns, also across the repeat when the whole section loops
      PATTERNS.forEach(p => {
        if (p.mode !== mode) return;
        const L = p.seq.length;
        for (let s = 0; s < m; s++) {
          const wraps = s + L > m;
          if (wraps && !(whole && loop && p.wrap && m >= L)) continue;
          let fits = true; for (let j = 0; j < L && fits; j++) fits = stepFits(steps[(s + j) % m], p.seq[j]);
          if (fits) cand.push({id: p.id, layer: CADENTIAL.includes(p.id) ? 'cadence' : 'chord', prio: p.prio, name: p.name, text: p.text + (wraps ? ' Here it runs across the repeat: the last chords lead into the first.' : ''), from: steps[s].from, to: steps[(s + L - 1) % m].to, wraps, len: L, firsts: p.seq.map((x, j) => steps[(s + j) % m].from)});
        }
      });
      // chains of falling 5ths
      for (let s = 0; s < m - 3;) {
        let e = s, fifths = 0;
        while (e + 1 < m) { const d = mod12(steps[e + 1].abs - steps[e].abs); if (d === 5) fifths++; else if (!(d === 6 && has(key, steps[e].rel) && has(key, steps[e + 1].rel))) break; e++; }
        if (e - s >= 3 && fifths >= 3) {
          const sub = steps.slice(s, e + 1), doms = sub.filter(x => x.dom).length;
          const hasIIV = sub.some((x, j) => j + 2 < sub.length && x.rel === 2 && sub[j + 1].rel === 7 && sub[j + 2].rel === 0);
          cand.push({id: 'circle', prio: 60, name: doms >= 3 ? 'Chain of dominants (circle of fifths)' : 'Circle-of-fifths chain', from: sub[0].from, to: sub[sub.length - 1].to, wraps: false, len: sub.length, firsts: sub.map(x => x.from),
            text: `${sub.length} chords in a row whose roots each fall a 5th to the next: the strongest root motion there is, chained.` + (doms >= 3 ? ' Each dominant 7th is the V of the next chord.' : '') + (hasIIV ? ' It ends as a ii–V–I.' : '')});
          s = e;
        } else s++;
      }
      // line cliché: one chord held while a single voice steps down (root → maj7 → ♭7 → 6) or the 5th steps up (5 → ♯5 → 6 → ♭7)
      const lineDown = tk => { const s = new Set(chordIv(tk.ch).map(mod12)), b = mod12(tk.bass - tk.ch.root); return b === 11 || b === 10 || b === 9 ? b : s.has(11) ? 11 : s.has(10) ? 10 : s.has(9) ? 9 : 12; };
      const lineUp = tk => { const s = new Set(chordIv(tk.ch).map(mod12)); return s.has(8) && !s.has(7) ? 8 : s.has(10) ? 10 : s.has(9) ? 9 : 7; };
      const third = tk => { const s = new Set(chordIv(tk.ch).map(mod12)); return s.has(4) ? 4 : s.has(3) ? 3 : -1; };
      [[lineDown, -1], [lineUp, 1]].forEach(([fn, dir]) => {
        for (let a = 0; a < reg.length - 2;) {
          let e = a; while (e + 1 < reg.length && reg[e + 1].ch.root === reg[a].ch.root && third(reg[e + 1]) === third(reg[a]) && third(reg[a]) > 0 && fn(reg[e + 1]) - fn(reg[e]) === dir) e++;
          if (e - a >= 2) { const nm = pc => noteName(pc, key), root = reg[a].ch.root;
            cand.push({id: 'cliche', layer: 'line', prio: 40, name: 'Line cliché', from: reg[a].i, to: reg[e].i, wraps: false, len: e - a + 1,
              text: `The chord stays ${chordNameX(makeChord(root, third(reg[a]) === 3 ? 'm' : 'maj'), key)} while one voice moves by half steps (${reg.slice(a, e + 1).map(t => nm(root + fn(t))).join(' → ')}): motion inside a standing harmony.`});
            a = e; } else a++;
        }
      });
      // a bass line that walks down by step
      for (let a = 0; a < reg.length - 3;) {
        let e = a, chrom = true; while (e + 1 < reg.length) { const s = stepOf(reg[e].bass, reg[e + 1].bass); if (s !== -1 && s !== -2) break; if (s !== -1) chrom = false; e++; }
        if (e - a >= 3) {
          cand.push({id: 'descbass', layer: 'line', prio: 30, name: chrom ? 'Chromatic descending bass (lament bass)' : 'Descending bass line', from: reg[a].i, to: reg[e].i, wraps: false, len: e - a + 1,
            text: `The bass walks down by ${chrom ? 'half steps' : 'step'} (${reg.slice(a, e + 1).map(t => noteName(t.bass, key)).join(' → ')}) while the chords change above it${chrom ? ': the old "lament" figure' : ''}.`});
          a = e;
        } else a++;
      }
    });
    cand.sort((a, b) => b.prio - a.prio || b.len - a.len || (a.wraps ? 1 : 0) - (b.wraps ? 1 : 0) || a.from - b.from);
    // three layers: loops and chains (chord), the cadential formulas ii–V–I / minor ii–V–i / backdoor (cadence), bass and inner-line figures (line).
    // Patterns of one layer never overlap each other; a ii–V–I is still named when it shares chords with a turnaround or another loop.
    // What a larger pattern already states is dropped (a descending bass inside an Andalusian cadence, a ii–V–I inside a fifths chain or a blues).
    const usedBy = {chord: new Array(n).fill(null), cadence: new Array(n).fill(null), line: new Array(n).fill(null)}, out = [];
    cand.sort((a, b) => (a.layer === 'cadence' ? 1 : 0) - (b.layer === 'cadence' ? 1 : 0));   // stable: chord patterns are settled first
    const span = c => { const ix = []; if (c.wraps) { for (let i = c.from; i < n; i++) ix.push(i); for (let i = 0; i <= c.to; i++) ix.push(i); } else for (let i = c.from; i <= c.to; i++) ix.push(i); return ix; };
    cand.forEach(c => { const ix = span(c), used = usedBy[c.layer || 'chord']; if (ix.some(i => used[i])) return;
      if (c.id === 'descbass' && ix.every(i => usedBy.chord[i] === 'andalusian' || usedBy.chord[i] === 'blues')) return;
      if (c.layer === 'cadence' && ix.every(i => usedBy.chord[i] === 'circle' || usedBy.chord[i] === 'blues')) return;
      ix.forEach(i => (used[i] = c.id));
      out.push({id: c.id, name: c.name, text: c.text, from: c.from, to: c.to, wraps: !!c.wraps, bars: [tokens[c.from].bar, c.wraps ? tokens[n - 1].endBar : tokens[c.to].endBar], numerals: (c.firsts || ix).map(i => tokens[i].rn).join(' – ')}); });
    out.sort((a, b) => a.from - b.from);
    const cads = (opts && opts.cadences) || cadences(tokens, {bar});
    cads.forEach((c, i) => { if (c && c.type === 'plagal') { let a = i - 1; while (a > 0 && tokens[a].ch.root === tokens[i].ch.root) a--;
      out.push({id: 'amen', name: c.sub === 'minor' ? 'Minor plagal "Amen" close (iv–I)' : 'Plagal "Amen" close', text: 'Subdominant to tonic at the end of a phrase: the soft "Amen" ending of hymns, with no leading tone.', from: a, to: i, wraps: false, bars: [tokens[a].bar, tokens[i].endBar], numerals: tokens[a].rn + ' – ' + tokens[i].rn}); } });
    return out;
  }

  /* ---------- key changes */
  const STEP_NAME = {1: 'a half step up', 2: 'a whole step up', 3: 'a minor 3rd up', 4: 'a major 3rd up', 5: 'a 4th up', 6: 'a tritone away', 7: 'a 5th up', 8: 'a major 3rd down', 9: 'a minor 3rd down', 10: 'a whole step down', 11: 'a half step down'};
  /* How key b relates to key a → {id, text} */
  function keyRelation(a, b) {
    const d = mod12(b.root - a.root), ma = modeOf(a), mb = modeOf(b), plain = k => k.scale.id === 'major' || k.scale.id === 'minor';
    const sa = new Set(scalePcs(a)), shared = scalePcs(b).filter(p => sa.has(p)).length, sh = a.scale.iv.length === 7 && b.scale.iv.length === 7 ? `${shared} of 7 notes shared` : '';
    if (d === 0) return ma !== mb ? {id: 'parallel', text: `the parallel ${mb} (same tonic, different scale)`} : {id: 'mode', text: 'a change of mode on the same tonic'};
    if (plain(a) && plain(b) && ma === 'major' && mb === 'minor' && d === 9) return {id: 'relative', text: 'the relative minor (the same notes, with a new home note)'};
    if (plain(a) && plain(b) && ma === 'minor' && mb === 'major' && d === 3) return {id: 'relative', text: 'the relative major (the same notes, with a new home note)'};
    if (d === 7 && ma === mb) return {id: 'dominant', text: `the dominant key (a 5th up${sh ? '; ' + sh : ''})`};
    if (d === 5 && ma === mb) return {id: 'subdominant', text: `the subdominant key (a 4th up${sh ? '; ' + sh : ''})`};
    return {id: 'step' + d, text: `${STEP_NAME[d]}${sh ? ' (' + sh + ')' : ''}`};
  }
  const isDomOf = (ch, key) => { const q = qual(ch), p = pcsOf(ch); return (mod12(ch.root - key.root) === 7 && p.includes(mod12(key.root + 11)) && ['maj', 'dom', 'aug'].includes(q)) || (mod12(ch.root - key.root) === 11 && q === 'dim'); };
  /* How a key change is reached. prev = the last chord heard in key A, cur = the first chord marked in key B, next = the chord after it.
     → {kind: 'parallel'|'pivot'|'secondary'|'dominant'|'iiV'|'direct', pivot?: chord, text} */
  function modulation(prev, cur, next, A, B) {
    const inA = ch => !!ch && outside(ch, A).length === 0, inB = ch => !!ch && outside(ch, B).length === 0;
    const both = ch => `${chordNameX(ch, B)} is ${plainRoman(ch, A)} in ${keyName(A)} and ${plainRoman(ch, B)} in ${keyName(B)}`;
    const rel = keyRelation(A, B);
    if (rel.id === 'parallel' || rel.id === 'mode') return {kind: 'parallel', text: `a change of mode: the home note ${noteName(B.root, B)} stays and the scale around it changes.`};
    if (prev && cur && isDomOf(prev, B) && cur.root === B.root) {
      if (inA(prev)) return {kind: 'pivot', pivot: prev, text: `pivot chord: ${both(prev)}, so it turns into the new key's dominant.`};
      const og = origin(prev, A, cur);
      return {kind: 'secondary', pivot: prev, text: `through a secondary dominant: ${chordNameX(prev, A)}${og.kind === 'secondary' || og.kind === 'secondaryLT' ? ' (' + og.label + ' in ' + keyName(A) + ')' : ''} turns out to be the real dominant of ${keyName(B)}.`};
    }
    const domNote = cur && isDomOf(cur, B) && (!next || next.root === B.root) ? ` ${chordNameX(cur, B)}, the new key's dominant, confirms it.` : '';
    if (cur && inA(cur) && inB(cur)) return {kind: 'pivot', pivot: cur, text: `pivot chord: ${both(cur)}.`};
    if (prev && inA(prev) && inB(prev)) return {kind: 'pivot', pivot: prev, text: `pivot chord: ${both(prev)}.${domNote}`};
    if (cur && isDomOf(cur, B) && (!next || next.root === B.root)) return {kind: 'dominant', text: `straight in through the new key's dominant (${chordNameX(cur, B)}), with no pivot chord.`};
    if (cur && next && mod12(cur.root - B.root) === 2 && ['min', 'dim'].includes(qual(cur)) && isDomOf(next, B)) return {kind: 'iiV', text: `through a ii–V of the new key (${chordNameX(cur, B)} – ${chordNameX(next, B)}).`};
    const d = mod12(B.root - A.root);
    return {kind: 'direct', text: 'a direct key change: the new key simply starts, with no pivot chord' + ((d === 1 || d === 2) && modeOf(A) === modeOf(B) ? ' (the classic lift up a step).' : '.')};
  }

  /* ---------- sections */
  const meterName = (sec, bar) => sec.meter && METERS[sec.meter] ? sec.meter : sec.meter ? String(sec.meter) : (bar === 4 ? '4/4' : bar === 3 ? '3/4' : num(bar) + '-beat bars');
  function analyseSection(sec, index) {
    const bar = +sec.bar > 0 ? +sec.bar : meterOf(sec.meter).bar, key = sec.key;
    const items = (sec.items || []).filter(it => it && it.ch).map(it => Object.assign({}, it, {key: it.key || key}));
    const tokens = view(items, {bar}), n = tokens.length, beats = n ? tokens[n - 1].start + tokens[n - 1].beats : 0;
    const out = {name: sec.name != null ? String(sec.name) : String.fromCharCode(65 + index), index, ref: sec.ref != null ? sec.ref : index, key, keyName: key ? keyName(key) : '', meter: meterName(sec, bar), bar,
      beats, bars: beats / bar, chords: n, empty: !n, tokens, items, cadences: [], regions: [], changes: [], colours: [], patterns: [], rhythm: harmonicRhythm(items, bar), share: {T: 0, S: 0, D: 0}, story: ''};
    if (!n) return out;
    const cads = cadences(items, {bar});
    cads.forEach((c, i) => { if (c) out.cadences.push({i, bar: tokens[i].endBar, type: c.type, sub: c.sub, name: c.name, text: c.text, at: c.at, rn: tokens[i].rn}); });
    out.cads = cads;
    tokens.forEach(tk => { const L = out.regions[out.regions.length - 1];
      if (L && sameKey(L.key, tk.key)) { L.to = tk.i; L.beats += tk.beats; L.bars[1] = tk.endBar; }
      else out.regions.push({from: tk.i, to: tk.i, key: tk.key, keyName: keyName(tk.key), beats: tk.beats, bars: [tk.bar, tk.endBar]});
      if (out.share[tk.fn] != null) out.share[tk.fn] += tk.beats; });
    if (beats > 0) ['T', 'S', 'D'].forEach(f => (out.share[f] /= beats));
    out.regions.slice(1).forEach(r => { const A = tokens[r.from - 1].key, B = r.key, how = modulation(tokens[r.from - 1].ch, tokens[r.from].ch, tokens[r.from + 1] ? tokens[r.from + 1].ch : null, A, B);
      out.changes.push({i: r.from, bar: tokens[r.from].bar, from: A, to: B, fromName: keyName(A), toName: keyName(B), relation: keyRelation(A, B), how}); });
    out.patterns = matchPatterns(tokens, {bar, cadences: cads});
    const blues = out.patterns.some(p => p.id === 'blues');
    if (blues) {   // in a blues the 7th chords on I and IV are the tonic and the subdominant, not dominants of something else
      tokens.forEach(tk => { if (tk.q === 'dom' && tk.rel === 0) { tk.fn = 'T'; tk.role = 'Tonic (blues)'; } else if (tk.q === 'dom' && tk.rel === 5) { tk.fn = 'S'; tk.role = 'Subdominant (blues)'; } });
      out.share = {T: 0, S: 0, D: 0}; tokens.forEach(tk => { if (out.share[tk.fn] != null) out.share[tk.fn] += tk.beats / beats; });
    }
    const seen = new Map();
    tokens.forEach(tk => { const k = tk.origin.kind;
      if (k === 'diatonic' || k === 'colour' || k === 'harmonic-minor') return;
      if (blues && tk.q === 'dom' && (tk.rel === 0 || tk.rel === 5)) return;
      const id = tk.key.root + ':' + tk.key.scale.id + ':' + chordKey(tk.ch) + ':' + k + ':' + (tk.origin.label || '') + ':' + tk.origin.resolves;
      if (seen.has(id)) { seen.get(id).bars.push(tk.bar); return; }
      const c = {i: tk.i, bar: tk.bar, bars: [tk.bar], name: tk.name, rn: tk.rn, kind: k, label: KIND_LABEL[k] || 'Chromatic', text: brief(tk), detail: tk.origin.text};
      seen.set(id, c); out.colours.push(c); });
    if (blues) out.bluesNote = 'The dominant-7th chords on I and IV belong to the blues style; they are not listed as chromatic chords.';
    return out;
  }
  // the one-sentence story of a section; nextName = the section that follows it in the song ('' = it loops on itself)
  function storyOf(sec, nextName) {
    const tk = sec.tokens, n = tk.length; if (!n) return '';
    const a = tk[0], z = tk[n - 1], minor = minorKey(a.key);
    let s = a.rel === 0 && (a.q === 'maj' || a.q === 'min' || a.q === 'dom' || a.q === 'sus') ? `Starts at home on ${a.rn}`
      : a.rel === 9 && a.q === 'min' && !minor ? 'Starts on vi, the relative minor' : a.rel === 3 && a.q === 'maj' && minor ? 'Starts on ♭III, the relative major'
      : a.fn === 'S' ? `Starts away from home on ${a.rn} (subdominant side)` : a.fn === 'D' ? `Starts in tension on ${a.rn}` : `Starts on ${a.rn}`;
    if (n === 1) return s + ' and stays there: one chord, no harmonic motion.';
    const mid = [];
    if (sec.changes.length) mid.push(`moves to ${list(sec.changes.slice(0, 2).map(c => c.toName))}`);
    if (sec.colours.length) { const names = [...new Set(sec.colours.map(c => c.kind === 'borrowed' ? 'borrowed ' + c.rn : c.kind === 'secondary' || c.kind === 'secondaryLT' || c.kind === 'tritone' || c.kind === 'relatedII' ? tk[c.i].origin.label : c.label.toLowerCase() + ' ' + c.rn))].slice(0, 2);
      mid.push(`${sec.changes.length ? 'adds' : 'is coloured by'} ${list(names)}`); }
    if (!mid.length) {
      const inner = tk.slice(1, z.fn === 'D' || z.rel === 0 ? n - 1 : n), sb = inner.filter(t => t.fn === 'S').reduce((x, t) => x + t.beats, 0), db = inner.filter(t => t.fn === 'D').reduce((x, t) => x + t.beats, 0);
      const uniq = f => [...new Set(inner.filter(t => t.fn === f).map(t => t.rn))].slice(0, 2).join(', ');
      if (sb > 0 && sb >= db) mid.push(`leans to the subdominant side (${uniq('S')})`);
      else if (db > 0) mid.push(`builds dominant tension (${uniq('D')})`);
      else if (inner.length) mid.push('stays in the tonic family');
    }
    if (mid.length) s += ', ' + mid.join(', ');
    const c = sec.cads[n - 1], into = nextName ? `into ${nextName}` : 'back to the start';
    const firstHome = a.rel === 0;
    if (c && c.type === 'authentic') s += ` and closes with ${/^[aeiou]/i.test(c.name) ? 'an' : 'a'} ${lcName(c.name)}: a full stop.`;
    else if (c && c.type === 'half') s += ` and ends on a half cadence, open on V, which pulls ${into}.`;
    else if (c && c.type === 'plagal') s += ` and settles with a soft plagal ("Amen") close.`;
    else if (c && c.type === 'deceptive') s += ` and ends with a deceptive cadence that sidesteps the tonic.`;
    else if (c) s += ` and closes with ${/^[aeiou]/i.test(c.name) ? 'an' : 'a'} ${lcName(c.name)}.`;
    else if (z.rel === 0 && ['maj', 'min'].includes(z.q)) s += ' and comes to rest on the tonic, without a formal cadence.';
    else if (z.fn === 'D') s += ` and ends on ${z.rn}, left hanging so that it leans ${into}.`;
    else s += ` and ends on ${z.rn} without a cadence, so ${firstHome && !nextName ? 'the loop keeps turning' : 'it stays open'}.`;
    return s;
  }
  const pct = x => Math.round(x * 100) + '%';
  const lcName = s => /^(Aeolian|Phrygian|Lydian|Picardy)/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
  function compare(A, B) {
    const out = [], add = (k, text) => out.push({k, text});
    const rnLine = s => s.tokens.map(t => t.rn + ':' + num(t.beats / s.bar)).join(' '), k0 = s => s.tokens[0].key;
    if (rnLine(A) === rnLine(B) && A.meter === B.meter) {
      if (sameKey(k0(A), k0(B))) { add('same', `${B.name} has the same chords as ${A.name}.`); return out; }
      add('transposed', `${B.name} is ${A.name}'s progression moved to ${keyName(k0(B))}, ${keyRelation(k0(A), k0(B)).text}.`); return out;
    }
    const a0 = A.tokens[0], b0 = B.tokens[0];
    if (!sameKey(k0(A), k0(B))) add('key', `${B.name} is in ${keyName(k0(B))}: ${keyRelation(k0(A), k0(B)).text}, seen from ${A.name}'s ${keyName(k0(A))}.`);
    else if (b0.rel === 9 && b0.q === 'min' && !minorKey(b0.key) && a0.rel !== 9) add('start', `${B.name} starts on vi: it leans towards the relative minor without leaving the key.`);
    else if (b0.rel === 3 && b0.q === 'maj' && minorKey(b0.key) && a0.rel !== 3) add('start', `${B.name} starts on ♭III: it leans towards the relative major without leaving the key.`);
    else if (b0.rn !== a0.rn) add('start', `${B.name} starts on ${b0.rn}${b0.rel !== 0 ? ', away from home' : ''} (${A.name} starts on ${a0.rn}).`);
    if (B.changes.length && !A.changes.length) add('modulates', `${B.name} changes key (to ${list(B.changes.slice(0, 2).map(c => c.toName))}); ${A.name} stays in one key.`);
    if (A.meter !== B.meter) add('meter', `${B.name} is in ${B.meter} (${A.name}: ${A.meter}).`);
    const ra = A.rhythm.perBar, rb = B.rhythm.perBar;
    if (ra > 0 && rb > 0 && (rb / ra >= 1.5 || ra / rb >= 1.5)) add('rhythm', `${B.name} has a ${rb > ra ? 'faster' : 'slower'} harmonic rhythm (${num(rb)} chord changes per bar; ${A.name}: ${num(ra)}).`);
    const dd = B.share.D - A.share.D, ds = B.share.S - A.share.S;
    if (Math.abs(dd) >= 0.15 && Math.abs(dd) >= Math.abs(ds)) add('function', `${B.name} spends ${dd > 0 ? 'more' : 'less'} time on dominant chords (${pct(B.share.D)} of its length; ${A.name}: ${pct(A.share.D)}), so it feels ${dd > 0 ? 'more driven' : 'more settled'}.`);
    else if (Math.abs(ds) >= 0.15) add('function', `${B.name} spends ${ds > 0 ? 'more' : 'less'} time on the subdominant side (${pct(B.share.S)} of its length; ${A.name}: ${pct(A.share.S)}).`);
    const ca = A.colours.reduce((x, c) => x + c.bars.length, 0), cb = B.colours.reduce((x, c) => x + c.bars.length, 0);
    if (ca !== cb && (ca === 0 || cb === 0 || Math.abs(ca - cb) >= 2)) add('colour', `${cb > ca ? B.name : A.name} is more chromatic (${plural(Math.max(ca, cb), 'chord')} from outside the key; ${cb > ca ? A.name : B.name}: ${Math.min(ca, cb) || 'none'}).`);
    const ea = A.cads[A.tokens.length - 1], eb = B.cads[B.tokens.length - 1], en = c => c ? (c.type === 'half' ? 'open, on a half cadence' : c.type === 'authentic' ? 'closed, with an authentic cadence' : 'with a ' + c.type + ' cadence') : 'without a cadence';
    if ((ea ? ea.type : '') !== (eb ? eb.type : '')) add('ending', `${A.name} ends ${en(ea)}; ${B.name} ends ${en(eb)}.`);
    if (Math.abs(A.bars - B.bars) > EPS) add('length', `${B.name} is ${plural(B.bars, 'bar')} long (${A.name}: ${num(A.bars)}).`);
    return out.slice(0, 5);
  }

  /* ---------- "Try this": ideas tied to what the analysis found.
     → {id, section, ref, i, bar, text, before: [{ch, beats, key}], after: [{ch, beats, key}], replace: {from, count, items}}
     before / after = a short stretch to audition without and with the idea; replace = the exact edit, for a caller that wants to apply it. */
  function tipsFor(secs, order) {
    const tips = [], have = new Set();
    const mk = (id, sec, from, count, repl, text) => {
      if (have.has(id)) return; have.add(id);
      const tk = sec.tokens, a = Math.max(0, from - 1), z = Math.min(tk.length - 1, from + count), sl = t => ({ch: t.ch, beats: t.beats, key: t.key});
      const items = repl.map(r => ({ch: r.ch, beats: r.beats, key: tk[from].key}));
      const after = tk.slice(a, from).map(sl).concat(items, tk.slice(from + count, z + 1).map(sl));
      if (z === tk.length - 1 && from + count >= tk.length && tk.length > 2) after.push(sl(tk[0]));   // an idea on the last chord: hear it lead back to the start
      const before = tk.slice(a, z + 1).map(sl); if (after.length > before.length && z === tk.length - 1 && from + count >= tk.length) before.push(sl(tk[0]));
      tips.push({id, section: sec.index, ref: sec.ref, i: from, bar: tk[from].bar, text: text[0].toUpperCase() + text.slice(1), before, after, replace: {from, count, items}});
    };
    const nm = (ch, key) => chordNameX(ch, key), diat = t => t.origin.kind === 'diatonic';
    const seven = sec => sec.tokens.filter(t => chordPcsX(t.ch).length >= 4).length * 2 >= sec.tokens.length;
    const many = secs.length > 1, where = (sec, t) => (many ? sec.name + ', ' : '') + 'bar ' + t.bar;
    for (const sec of order) {
      const tk = sec.tokens, n = tk.length, cads = sec.cads; if (n < 2) continue;
      const last = tk[n - 1], pen = tk[n - 2], key = last.key, N = pc => noteName(pc, key), minor = minorKey(key), endCad = cads[n - 1];
      const seven7 = has(key, 2) && has(key, 7) && key.scale.iv.length === 7;
      // a half cadence prepared by its own dominant
      if (endCad && endCad.type === 'half' && sameKey(pen.key, key) && diat(pen) && seven7 && pen.rel !== 7 && pen.rel !== 11) {
        const vv = makeChord(key.root + 2, '7');
        if (pen.rel === 2 && (pen.q === 'min' || pen.q === 'dim'))
          mk('v-of-v', sec, n - 2, 1, [{ch: vv, beats: pen.beats}], `${where(sec, pen)}: the half cadence reaches V from ${pen.rn}. Try ${nm(vv, key)} (V7/V) in its place: its ${toneName(vv, vv.root + 4, key)} is a leading tone to ${N(key.root + 7)}, so the stop on V sounds more decided.`);
        else if (pen.beats >= 2 && [0, 5, 9].includes(pen.rel))
          mk('v-of-v', sec, n - 2, 1, [{ch: pen.ch, beats: pen.beats / 2}, {ch: vv, beats: pen.beats / 2}], `${where(sec, pen)}: to strengthen the half cadence, try slipping ${nm(vv, key)} (V7/V) into the second half of the ${pen.rn} before the V: its ${toneName(vv, vv.root + 4, key)} is a leading tone to ${N(key.root + 7)}.`);
      }
      for (let i = 0; i < n - 1; i++) {
        const a = tk[i], b = tk[i + 1]; if (!sameKey(a.key, b.key)) continue;
        const k = a.key, kn = pc => noteName(pc, k), mnr = minorKey(k);
        // minor v → i: the harmonic-minor dominant
        if (mnr && a.rel === 7 && a.q === 'min' && b.rel === 0 && b.q === 'min') { const V = makeChord(a.ch.root, chordPcsX(a.ch).length >= 4 ? '7' : 'maj');
          mk('major-v', sec, i, 1, [{ch: V, beats: a.beats}], `${where(sec, a)}: ${a.rn} → ${b.rn} closes gently because the minor v has no leading tone. Try the major V (${nm(V, k)}): its ${kn(k.root + 11)} pulls up a half step into ${kn(k.root)}. That is the harmonic-minor sound.`); }
        // V → I with a plain triad: add the 7th
        if (cads[i + 1] && cads[i + 1].type === 'authentic' && a.rel === 7 && a.q === 'maj' && relSet(a.ch) === '0,4,7' && a.ch.bass == null && has(k, 5)) { const V7 = makeChord(a.ch.root, '7');
          mk('v7', sec, i, 1, [{ch: V7, beats: a.beats}], `${where(sec, a)}: try ${nm(V7, k)} instead of ${a.name} before the cadence. The added ${kn(k.root + 5)} makes a tritone with ${kn(k.root + 11)} that wants to close in on the tonic chord.`); }
        // IV → I in major: the minor plagal colour
        if (!mnr && modeOf(k) === 'major' && a.rel === 5 && a.q === 'maj' && diat(a) && b.rel === 0 && b.q === 'maj' && a.beats >= 2) { const iv = makeChord(a.ch.root, 'm');
          mk('minor-iv', sec, i, 1, [{ch: a.ch, beats: a.beats / 2}, {ch: iv, beats: a.beats / 2}], `${where(sec, a)}: on the way from IV back to I, try turning the second half of ${a.name} into ${nm(iv, k)} (iv, borrowed from the parallel minor): ${noteName(k.root + 8, {root: k.root, scale: SCALE_BY_ID.minor, accidentals: k.accidentals})} falls a half step to ${kn(k.root + 7)}. Bittersweet.`); }
        // a diatonic minor chord a 5th above the next chord can become its dominant
        if (a.q === 'min' && a.rel !== 0 && diat(a) && diat(b) && b.rel !== 0 && mod12(b.ch.root - a.ch.root) === 5 && (b.q === 'min' || b.q === 'maj' || b.q === 'dom') && !(a.rel === 2 && endCad && endCad.type === 'half' && i === n - 2)) { const D = makeChord(a.ch.root, '7'), og = origin(D, k, b.ch);
          if (og.kind === 'secondary') mk('secondary', sec, i, 1, [{ch: D, beats: a.beats}], `${where(sec, a)}: ${a.name} already falls a 5th to ${b.name}. Try ${nm(D, k)} (${og.label}) instead: its ${toneName(D, D.root + 4, k)} becomes a temporary leading tone, so ${b.name} is announced like a small arrival.`); }
      }
      // a loop that never lands
      if (!endCad && !sec.cadences.length && tk[0].rel === 0 && last.fn === 'S' && diat(last) && sec.regions.length === 1 && (has(key, 11) || minor)) { const V = makeChord(key.root + 7, 'maj');
        mk('open-end', sec, n - 1, 1, [{ch: V, beats: last.beats}], `${many ? sec.name + ': it' : 'It'} ends on ${last.rn} and never makes a cadence, which is why it can circle for ever. When you want it to pull forward (into a chorus, say), try ending on V (${nm(V, key)}) once: a half cadence.`); }
      // a second ending
      if (endCad && endCad.type === 'authentic' && !minor && modeOf(key) === 'major' && last.q === 'maj' && n >= 3) { const vi = makeChord(key.root + 9, 'm');
        mk('deceptive', sec, n - 1, 1, [{ch: vi, beats: last.beats}], `${many ? sec.name + ' ends' : 'It ends'} with a full stop (V → I). For a first ending, try landing on vi (${nm(vi, key)}) instead: a deceptive cadence keeps the music moving, and the real I can wait for the last time round.`); }
      // tritone substitute
      if (endCad && endCad.type === 'authentic' && pen.rel === 7 && pen.q === 'dom' && pen.ch.bass == null && seven(sec)) { const sub = makeChord(key.root + 1, '7');
        mk('tritone', sec, n - 2, 1, [{ch: sub, beats: pen.beats}], `${where(sec, pen)}: for a jazz colour, try ${nm(sub, key)} (the tritone substitute, ♭II7) in place of ${pen.name}. It holds the same tritone, and the bass slides down a half step to the tonic.`); }
    }
    const pick = []; ['v-of-v', 'major-v', 'minor-iv', 'open-end', 'secondary', 'v7', 'deceptive', 'tritone'].forEach(id => { const t = tips.find(x => x.id === id); if (t && pick.length < 4) pick.push(t); });
    const text = (id, t) => { if (pick.length < 4 && !pick.some(x => x.id === id)) pick.push({id, section: null, ref: null, i: null, bar: null, text: t, before: null, after: null, replace: null}); };
    const longEven = order.find(s => s.rhythm.even != null && s.bars >= 4 - EPS && s.chords >= 4 && s.cadences.length);
    if (longEven) text('rhythm', `${many ? longEven.name + ': the' : 'The'} chords change at a steady pace (${rateText(longEven.rhythm.even, longEven.bar)}). Try fitting two chords into the space of one just before the cadence (ii then V, for example): a quicker harmonic rhythm makes the arrival feel bigger.`);
    if (order.length > 1) { const A = order[0], B = order.find(s => s !== A && s.tokens[0].rn === A.tokens[0].rn && sameKey(s.tokens[0].key, A.tokens[0].key) && s.tokens[0].rel === 0);
      if (B) text('contrast', `${A.name} and ${B.name} both start at home on ${A.tokens[0].rn}. For more contrast, try starting ${B.name} away from home, on IV or vi, so that the return of ${A.name} feels like coming back.`); }
    // general ideas when little else applies
    const allTk = order.reduce((a, s) => a.concat(s.tokens), []);
    if (allTk.length >= 3 && allTk.every(t => t.origin.kind === 'diatonic')) text('colour', 'Every chord belongs to the key. For a new colour, try one chord from outside it: a secondary dominant in front of a minor chord, or a chord borrowed from the parallel ' + (minorKey(allTk[0].key) ? 'major' : 'minor') + ' (♭VI or ♭VII before the tonic, for example).');
    if (allTk.length >= 4 && allTk.every(t => t.bass === t.ch.root)) text('inversion', 'All the chords are in root position, so the bass leaps from root to root. Try a first inversion on one of the middle chords so that the bass moves by step: the progression stays the same and the line gets smoother.');
    return pick;
  }

  /* The whole analysis → {empty, title, overall, sections, patterns, differences, tips}. opts: {bpm} (adds the playing time). */
  function analyse(model, opts) {
    opts = opts || {}; model = model || {};
    const all = (Array.isArray(model.sections) ? model.sections : []).map((s, i) => analyseSection(s || {}, i));
    let chain = (Array.isArray(model.chain) ? model.chain : all.map((s, i) => ({s: i, n: 1}))).map(e => ({s: +e.s, n: Math.max(1, Math.round(+e.n || 1))})).filter(e => all[e.s] && !all[e.s].empty);
    const hasChain = Array.isArray(model.chain);
    const live = all.filter(s => !s.empty);
    if (!chain.length) chain = live.map(s => ({s: s.index, n: 1}));
    const order = []; chain.forEach(e => { if (!order.includes(all[e.s])) order.push(all[e.s]); });
    live.forEach(s => { if (!order.includes(s)) { order.push(s); s.unused = hasChain; } });
    const res = {empty: !live.length, title: model.title || '', overall: null, sections: order, patterns: [], differences: [], tips: []};
    if (res.empty) return res;
    // what follows each section in the song
    order.forEach(sec => { const nexts = new Set(); chain.forEach((e, i) => { if (all[e.s] !== sec) return; if (e.n > 1) nexts.add(sec); const nx = chain[i + 1]; if (nx) nexts.add(all[nx.s]); });
      const only = nexts.size === 1 ? [...nexts][0] : null;
      sec.story = storyOf(sec, only && only !== sec ? only.name : ''); });
    // totals along the song
    let beats = 0, bars = 0, changes = 0; const keyBeats = new Map(), meters = [];
    chain.forEach(e => { const s = all[e.s]; beats += s.beats * e.n; bars += s.bars * e.n; changes += s.rhythm.changes * e.n; if (!meters.includes(s.meter)) meters.push(s.meter);
      s.regions.forEach(r => { const k = r.key.root + ':' + r.key.scale.id, o = keyBeats.get(k) || {key: r.key, name: r.keyName, beats: 0, bars: 0}; o.beats += r.beats * e.n; o.bars += r.beats * e.n / s.bar; keyBeats.set(k, o); }); });
    const keys = [...keyBeats.values()].sort((a, b) => b.beats - a.beats);
    // key changes: inside the sections, and where one section hands over to the next
    const mods = [];
    order.forEach(s => s.changes.forEach(c => mods.push(Object.assign({section: s.name, where: (order.length > 1 ? s.name + ', ' : '') + 'bar ' + c.bar}, c))));
    const seenPair = new Set();
    const handover = (A, B, rep) => { const a = A.tokens[A.tokens.length - 1], b = B.tokens[0]; if (sameKey(a.key, b.key)) return;
      const id = A.index + '>' + B.index; if (seenPair.has(id)) return; seenPair.add(id);
      mods.push({section: B.name, between: [A.name, B.name], where: rep ? `when ${A.name} repeats` : `${A.name} → ${B.name}`, i: 0, bar: 1, from: a.key, to: b.key, fromName: keyName(a.key), toName: keyName(b.key),
        relation: keyRelation(a.key, b.key), how: modulation(a.ch, b.ch, B.tokens[1] ? B.tokens[1].ch : null, a.key, b.key)}); };
    chain.forEach((e, i) => { const s = all[e.s]; if (e.n > 1) handover(s, s, true); if (chain[i + 1]) handover(s, all[chain[i + 1].s], chain[i + 1].s === e.s); });
    const rates = order.map(s => s.rhythm.perBar), fastest = order[rates.indexOf(Math.max(...rates))], slowest = order[rates.indexOf(Math.min(...rates))];
    const perBar = bars > 0 ? changes / bars : 0;
    const samePace = order.every(s => s.rhythm.text === order[0].rhythm.text);
    let rtext = samePace ? order[0].rhythm.text + (order.length > 1 ? ', in every section' : '') : `about ${plural(perBar, 'chord change')} per bar over the whole song`;
    if (!samePace && fastest !== slowest && fastest.rhythm.perBar / Math.max(slowest.rhythm.perBar, EPS) >= 1.25) rtext += `; quickest in ${fastest.name} (${num(fastest.rhythm.perBar)} per bar), slowest in ${slowest.name} (${num(slowest.rhythm.perBar)} per bar)`;
    const form = chain.map(e => all[e.s].name + (e.n > 1 ? '×' + e.n : '')).join(' ');
    const secs = bpm => { const t = Math.round(beats * 60 / bpm); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    res.overall = {key: keys[0].key, keyName: keys[0].name, keys, meters, bars, beats, chords: chain.reduce((x, e) => x + all[e.s].chords * e.n, 0), form, chain: chain.map(e => ({name: all[e.s].name, section: e.s, n: e.n, bars: all[e.s].bars})),
      time: opts.bpm > 0 ? secs(+opts.bpm) : null, bpm: opts.bpm > 0 ? +opts.bpm : null, rhythm: {perBar, text: rtext}, modulations: mods,
      keyText: keys.length === 1 ? `${keys[0].name} throughout` : `mostly ${keys[0].name} (${plural(keys[0].bars, 'bar')}); also ${list(keys.slice(1, 4).map(k => `${k.name} (${plural(k.bars, 'bar')})`))}`};
    order.forEach(s => s.patterns.forEach(p => res.patterns.push(Object.assign({section: s.name}, p))));
    if (order.length > 1) order.slice(1).forEach(B => compare(order[0], B).forEach(d => res.differences.push(Object.assign({a: order[0].name, b: B.name}, d))));
    res.tips = tipsFor(order, order);
    return res;
  }
  /* A model from a list of timed chords (the Detect view's result): one section. chords: [{ch, d (beats)}] */
  function modelFromChords(chords, key, o) {
    o = o || {};
    return {title: o.name || '', sections: [{name: o.section || 'Clip', key, meter: o.meter, bar: +o.bar > 0 ? +o.bar : undefined, items: (chords || []).filter(c => c && c.ch && +c.d > 0).map(c => ({ch: c.ch, key, beats: +c.d}))}]};
  }
  // patterns that repeat are listed once: "bars 1–4 and 5–8"
  function groupPatterns(pats, many) {
    const out = [];
    pats.forEach(p => { const g = out.find(x => x.id === p.id && x.name === p.name && x.section === p.section && x.numerals === p.numerals); if (g) g.spans.push(p.bars); else out.push({id: p.id, name: p.name, section: p.section, numerals: p.numerals, text: p.text, spans: [p.bars]}); });
    out.forEach(g => { g.where = (many && g.section ? g.section + ', ' : '') + (g.spans.length > 3 ? barsText(g.spans[0][0], g.spans[g.spans.length - 1][1]) + ' (' + g.spans.length + ' times)' : g.spans.length > 1 ? 'bars ' + list(g.spans.map(s => s[0] === s[1] ? '' + s[0] : s[0] + '–' + s[1])) : barsText(g.spans[0][0], g.spans[0][1])); });
    return out;
  }
  // the chords of a section as one line, with key changes marked; pick = token → text
  function lineOf(sec, pick) { return sec.tokens.map(t => (t.keyChange ? '[→ ' + keyName(t.key) + '] ' : '') + pick(t)).join(' – '); }
  /* The analysis as plain text (for copying). */
  function report(res, opts) {
    const L = [], o = res && res.overall;
    L.push('ChordWorks song analysis' + (res && res.title ? ': ' + res.title : ''));
    if (!res || res.empty || !o) { L.push('', 'Nothing to analyse yet: add some chords first.'); return L.join('\n'); }
    const many = res.sections.length > 1;
    L.push('', 'OVERALL');
    L.push('Key: ' + o.keyText);
    L.push('Meter: ' + o.meters.join(', '));
    L.push('Length: ' + plural(o.bars, 'bar') + ', ' + plural(o.chords, 'chord') + (o.time ? ` (about ${o.time} at ${num(o.bpm)} bpm)` : ''));
    if (many || /×/.test(o.form)) L.push('Form: ' + o.form);
    L.push('Harmonic rhythm: ' + o.rhythm.text);
    o.modulations.forEach(m => L.push(`Key change (${m.where}): ${m.fromName} → ${m.toName}, ${m.relation.text}. Reached by ${m.how.text}`));
    res.sections.forEach(s => {
      L.push('', (many ? 'SECTION ' + s.name : 'CHORDS') + ` (${s.regions[0].keyName}, ${s.meter}, ${plural(s.bars, 'bar')}, ${plural(s.chords, 'chord')}${s.unused ? ', not in the song' : ''})`);
      L.push('Chords:    ' + lineOf(s, t => t.name));
      L.push('Numerals:  ' + lineOf(s, t => t.rn));
      L.push('Functions: ' + s.tokens.map(t => t.fn).join(' – ') + '   (T = tonic, S = subdominant / predominant, D = dominant)');
      if (many) L.push('Harmonic rhythm: ' + s.rhythm.text);
      s.cadences.forEach(c => L.push(`Cadence, bar ${c.bar}: ${c.name}. ${firstSentence(c.text)}`));
      if (!s.cadences.length && s.chords > 1) L.push('Cadences: none at the phrase ends');
      s.colours.forEach(c => L.push(`Outside the key, ${c.bars.length > 1 ? 'bars ' + [...new Set(c.bars)].join(', ') : 'bar ' + c.bar}: ${c.name} (${c.rn}), ${c.text}.`));
      if (s.bluesNote) L.push(s.bluesNote);
      L.push('Story: ' + s.story);
    });
    const pats = groupPatterns(res.patterns, many);
    if (pats.length) { L.push('', 'NAMED PROGRESSIONS'); pats.forEach(p => L.push(`${p.name} (${p.where}): ${p.numerals}. ${p.text}`)); }
    if (res.differences.length) { L.push('', 'DIFFERENCES BETWEEN SECTIONS'); res.differences.forEach(d => L.push('- ' + d.text)); }
    if (res.tips.length) { L.push('', 'TRY THIS'); res.tips.forEach(t => L.push('- ' + t.text)); }
    return L.join('\n');
  }
  /* ------------------------------------------------------------ circle of fifths (Learn → Circle of fifths, and the tests)
     Pure data: positions 0…11 go clockwise from C (C G D A E B F♯ D♭ A♭ E♭ B♭ F); every position holds a major key, its relative
     minor and the diminished chord both keys share (vii° of the major, ii° of the minor).
       signature(n)                → n > 0 sharps, n < 0 flats: {n, count, type, text, words, notes (in the order they are written)}
       circlePos(root, ring)       → the position of a major / minor / dim chord root
       circle(key, {accidentals})  → {spots: [12 × {pos, sig, major, minor, dim, alt?}], home, tonic, sig, mode, diatonic: [{deg, root, t, ring, pos, rn, fn}]}
       circleKey(root, mode, opts) → one major or minor key: its signature, scale notes and neighbours (relative, parallel, dominant,
                                     subdominant, the five closely related keys)
     The circle spells keys the way they are written on paper (D♭ major, not C♯; G♯ minor, not A♭), whatever spelling the editor uses;
     only the six-accidental key follows the ♯ / ♭ preference (F♯ / D♯m by default, like the header). */
  const FIFTH_LETTERS = 'FCGDAEB';
  // the note k fifths above C (below for k < 0): 0 C, 1 G … 6 F♯, 7 C♯; −1 F, −2 B♭ …
  const fifthNote = k => FIFTH_LETTERS[(((k + 1) % 7) + 7) % 7] + accStr(Math.floor((k + 1) / 7));
  function signature(n) {
    n = Math.max(-7, Math.min(7, Math.round(+n) || 0));
    const count = Math.abs(n), notes = [];
    for (let i = 0; i < count; i++) notes.push(n > 0 ? fifthNote(6 + i) : fifthNote(-2 - i));
    return {n, count, type: n > 0 ? 'sharp' : n < 0 ? 'flat' : 'none', text: n === 0 ? '0' : count + (n > 0 ? '♯' : '♭'),
      words: n === 0 ? 'no sharps or flats' : count + (n > 0 ? ' sharp' : ' flat') + (count > 1 ? 's' : ''), notes};
  }
  const RING_SHIFT = {major: 0, minor: 3, dim: 1};
  const circlePos = (root, ring) => mod12((mod12(root) + (RING_SHIFT[ring] || 0)) * 7);
  const sigAt = (pos, pref) => (pos < 6 ? pos : pos === 6 ? (pref === 'flat' ? -6 : 6) : pos - 12);
  function spotOf(pos, n) {
    const root = mod12(pos * 7);
    return {pos, sig: signature(n), major: {root, name: fifthNote(n), ring: 'major'}, minor: {root: mod12(root + 9), name: fifthNote(n + 3), ring: 'minor'}, dim: {root: mod12(root + 11), name: fifthNote(n + 5), ring: 'dim'}};
  }
  function circleSpots(opts) {
    const pref = opts && opts.accidentals;
    return Array.from({length: 12}, (_, pos) => { const n = sigAt(pos, pref), s = spotOf(pos, n);
      if (pos >= 5 && pos <= 7) { const a = spotOf(pos, n > 0 ? n - 12 : n + 12); s.alt = {sig: a.sig, major: a.major.name, minor: a.minor.name}; }   // B / C♭, F♯ / G♭, D♭ / C♯
      return s; });
  }
  // where a key lives: the position whose signature it uses, and the node of its tonic chord
  function circleHome(key) {
    const pcs = scalePcs(key), third = has(key, 4) ? 'major' : has(key, 3) ? 'minor' : 'major';
    const tonic = {ring: third, root: mod12(key.root), pos: circlePos(key.root, third)};
    if (pcs.length === 7) for (let r = 0; r < 12; r++) if (MAJ.every(i => pcs.includes(mod12(r + i)))) return {pos: circlePos(r, 'major'), parent: r, exact: true, tonic};
    return {pos: tonic.pos, parent: mod12(third === 'minor' ? key.root + 3 : key.root), exact: false, tonic};
  }
  function circle(key, opts) {
    const o = opts || {accidentals: key && key.accidentals}, spots = circleSpots(o);
    const out = {spots, home: null, tonic: null, sig: null, mode: null, diatonic: []};
    if (!key || !key.scale) return out;
    const h = circleHome(key);
    out.home = {pos: h.pos, exact: h.exact, parent: h.parent}; out.tonic = h.tonic; out.sig = h.exact ? spots[h.pos].sig : null; out.mode = modeOf(key);
    homes(key).forEach((t, root) => { const ring = t === 'maj' ? 'major' : t === 'm' ? 'minor' : t === 'dim' ? 'dim' : null; if (!ring) return;
      const ch = makeChord(root, t); out.diatonic.push({deg: key.scale.iv.indexOf(mod12(root - key.root)), root, t, ring, pos: circlePos(root, ring), rn: roman(ch, key), fn: func(ch, key, origin(ch, key)).fn}); });
    out.diatonic.sort((a, b) => a.deg - b.deg);
    return out;
  }
  function circleKey(root, mode, opts) {
    mode = mode === 'minor' ? 'minor' : 'major'; root = mod12(root);
    const spots = circleSpots(opts), K = (r, m, rel) => { const s = spots[circlePos(r, m)]; return {root: mod12(r), mode: m, pos: s.pos, name: s[m].name + ' ' + m, short: s[m].name + (m === 'minor' ? 'm' : ''), sig: s.sig, rel}; };
    const me = K(root, mode), s = spots[me.pos], other = mode === 'major' ? 'minor' : 'major';
    const relative = K(mode === 'major' ? root + 9 : root + 3, other, 'relative'), dominant = K(root + 7, mode, 'dominant'), subdominant = K(root + 5, mode, 'subdominant'), parallel = K(root, other, 'parallel');
    const n = s.sig.n, t0 = mode === 'major' ? n : n + 3;   // the tonic, counted in fifths from C
    const steps = mode === 'major' ? [0, 2, 4, -1, 1, 3, 5] : [0, 2, -3, -1, 1, -4, -2];
    return Object.assign(me, {key: {root, scale: SCALE_BY_ID[mode]}, notes: steps.map(k => fifthNote(t0 + k)), alt: s.alt ? {name: s.alt[mode] + ' ' + mode, sig: s.alt.sig} : null,
      relative, parallel, dominant, subdominant,
      close: [relative, dominant, subdominant, K(dominant.root + (mode === 'major' ? 9 : 3), other, 'relative of the dominant'), K(subdominant.root + (mode === 'major' ? 9 : 3), other, 'relative of the subdominant')]});
  }
  /* ---------------------------------------------------------- voice leading (Learn → Voice leading)
     How every note of one chord moves to the next, read from the voicings that really sound.
       voiceLeading(voicings, chords, key, opts) → {cols, voices, transitions, chords, totals}
         voicings = [{notes: [midi…], bass?: midi}] (or plain arrays). bass = the note the bass option put under the chord; when two
                    neighbouring chords both name one, bass goes to bass and the other notes are matched among themselves.
                    {voices: [midi…]} instead of notes gives fixed parts (same count in every chord, low to high: B T A S);
                    then nothing is matched, part k simply goes to part k (this is how voice crossing can be written down).
         chords   = the chords as they sound (optional; the leading-tone and 7th conventions need them)
         key      = one resolved key, or one per chord (optional; only the deceptive resolution V → vi needs it; names are spelled in it)
         opts     = {strict: false → skip the classical checks}
       Voice matching (voiceMatch): notes are paired so that the total distance moved is as small as it can be and no two lines cross;
       among equally short readings the one that holds more notes wins, then the one with the smaller leaps, then the lower note.
       When the chords have different sizes, the notes left over enter (next chord is bigger) or stop (it is smaller).
     Classical conventions come back as flags {rule, voices, notes, text, style}; they describe a style, they are not errors. */
  const VL_IV = ['unison', 'half step', 'whole step', 'minor 3rd', 'major 3rd', '4th', 'tritone', '5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th', 'octave'];
  const VL_SHORT = ['=', 'm2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'];
  const vlInterval = d => { d = Math.abs(d); return d <= 12 ? VL_IV[d] : d % 12 === 0 ? (d / 12) + ' octaves' : (d < 24 ? 'an octave' : Math.floor(d / 12) + ' octaves') + ' and a ' + VL_IV[d % 12]; };
  const vlDir = d => { const t = vlInterval(d); return (d > 0 ? 'up ' : 'down ') + (/^(an? |\d+ )/.test(t) ? '' : t === 'octave' ? 'an ' : 'a ') + t; };   // "up a 4th", "down an octave"
  const vlShort = d => { d = Math.abs(d); return d <= 12 ? VL_SHORT[d] : d % 12 === 0 ? (d / 12) + '×P8' : 'P8+' + VL_SHORT[d % 12]; };
  const VL_RULES = {
    parallel5: {name: 'Parallel 5ths', why: 'Two voices a 5th apart that move to another 5th sound like one thickened line. Classical part-writing avoids it to keep the voices independent; in rock, pop and film music it is an everyday sound (power chords).'},
    parallel8: {name: 'Parallel octaves', why: 'Two voices an octave (or unison) apart that move together are really one voice doubled. Fine as a deliberate doubling, avoided in strict four-part writing.'},
    contrary5: {name: '5ths by contrary motion', style: true, why: 'A 5th followed by another 5th with the voices moving in opposite directions. Many textbooks treat it like parallel 5ths, others allow it: a matter of style.'},
    contrary8: {name: 'Octaves by contrary motion', style: true, why: 'An octave followed by another octave with the voices moving in opposite directions. Common at cadences; strict styles avoid it.'},
    hidden5: {name: 'Hidden (direct) 5th', why: 'Bass and top voice move in the same direction into a 5th while the top voice leaps. The ear fills in the parallel; a top voice that moves by step makes it fine.'},
    hidden8: {name: 'Hidden (direct) octave', why: 'Bass and top voice move in the same direction into an octave while the top voice leaps. A top voice that moves by step makes it fine.'},
    crossing: {name: 'Voice crossing', why: 'A lower part ends up above a higher one, so the ear loses track of which line is which.'},
    overlap: {name: 'Voice overlap', why: 'A voice moves past the note its neighbour has just left; the two lines blur for a moment.'},
    bigleap: {name: 'Leap larger than an octave', why: 'Lines that jump more than an octave are hard to hear (and to sing) as one voice.'},
    lt: {name: 'Leading tone in the top voice does not rise', why: 'The 7th note of the key, a half step under the tonic, pulls up to it. In the top voice everyone hears whether it gets there.'},
    seventh: {name: 'Chordal 7th does not resolve down', why: 'The 7th of a chord is a dissonance that by convention falls a step into the next chord (or stays as a common tone).'},
    dlt: {name: 'Doubled leading tone', why: 'The leading tone is the most restless note of the dominant: doubled, both copies want to rise to the tonic, which makes parallel octaves.'}};
  const vlCmp = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  // order-preserving pairing of two rising lists: every note of the shorter list gets a partner in the longer one
  function vlPair(a, b) {
    const swap = a.length > b.length, s = swap ? b : a, l = swap ? a : b, n = s.length, m = l.length;
    if (!n) return [];
    const f = Array.from({length: n + 1}, () => new Array(m + 1).fill(null)), take = Array.from({length: n + 1}, () => new Array(m + 1).fill(false));
    for (let j = 0; j <= m; j++) f[0][j] = [0, 0, 0];
    for (let i = 1; i <= n; i++) for (let j = i; j <= m; j++) {
      const d = Math.abs(s[i - 1] - l[j - 1]), p = f[i - 1][j - 1], viaTake = [p[0] + d, p[1] - (d === 0 ? 1 : 0), p[2] + d * d], skip = j - 1 >= i ? f[i][j - 1] : null;
      if (skip && vlCmp(skip, viaTake) <= 0) f[i][j] = skip; else { f[i][j] = viaTake; take[i][j] = true; }
    }
    const out = []; let i = n, j = m;
    while (i > 0) { if (take[i][j]) { out.push(swap ? [j - 1, i - 1] : [i - 1, j - 1]); i--; j--; } else j--; }
    return out.reverse();
  }
  const vlNorm = v => {
    if (v && Array.isArray(v.voices)) { const vs = v.voices.map(x => (typeof x === 'number' && isFinite(x) ? Math.round(x) : null)), ns = [...new Set(vs.filter(x => x != null))].sort((x, y) => x - y); return {notes: ns, bass: null, fixed: vs}; }
    const src = Array.isArray(v) ? v : (v && Array.isArray(v.notes) ? v.notes : []);
    const notes = [...new Set(src.filter(x => typeof x === 'number' && isFinite(x)).map(x => Math.round(x)))].sort((x, y) => x - y);
    const b = v && !Array.isArray(v) && typeof v.bass === 'number' ? Math.round(v.bass) : null;
    return {notes, bass: b != null && notes.includes(b) ? b : null, fixed: null};
  };
  /* voiceMatch(A, B) → {pairs: [[a, b]…] (pitches, low to high by a), enter: [b…], exit: [a…], total, pinned}
     A, B as for voiceLeading (arrays, {notes, bass} or {voices}). */
  function voiceMatch(A, B) {
    const a = A && A.fixed !== undefined ? A : vlNorm(A), b = B && B.fixed !== undefined ? B : vlNorm(B);
    let pairs = [], pinned = false;
    if (a.fixed && b.fixed && a.fixed.length === b.fixed.length) { a.fixed.forEach((x, k) => { if (x != null && b.fixed[k] != null) pairs.push([x, b.fixed[k], k]); }); pinned = true; }
    else {
      let ra = a.notes, rb = b.notes;
      if (a.bass != null && b.bass != null) { pairs.push([a.bass, b.bass]); ra = ra.filter(x => x !== a.bass); rb = rb.filter(x => x !== b.bass); pinned = true; }
      vlPair(ra, rb).forEach(([i, j]) => pairs.push([ra[i], rb[j]]));
      pairs.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    }
    const usedA = new Set(pairs.map(p => p[0])), usedB = new Set(pairs.map(p => p[1]));
    return {pairs, enter: b.notes.filter(x => !usedB.has(x)), exit: a.notes.filter(x => !usedA.has(x)), total: pairs.reduce((t, p) => t + Math.abs(p[0] - p[1]), 0), pinned};
  }
  // the leading tone a chord carries when it acts as a dominant: of the chord that follows (V → I, V/x → x, vii° → I) or of its key
  function vlLeading(ch, next, key) {
    if (!ch || ch.poly) return null;
    const q = qual(ch), s = new Set(chordIv(ch).map(mod12));
    const asV = (q === 'maj' || q === 'dom') && s.has(4), asVii = q === 'dim';
    if (!asV && !asVii) return null;
    const lt = mod12(asV ? ch.root + 4 : ch.root), tonic = mod12(lt + 1);
    // a plain triad of the key a 5th above the next chord (I → IV, ♭III → ♭VI) is no dominant: its 3rd is not a leading tone
    const applied = asVii || q === 'dom' || !key || mod12(tonic - key.root) === 0 || !scalePcs(key).includes(lt);
    const resolves = applied && !!next && !next.poly && (next.root === tonic || (asV && key && mod12(ch.root - key.root) === 7 && [8, 9].includes(mod12(next.root - key.root)) && chordPcsX(next).includes(tonic)));
    const inKey = !!key && mod12(tonic - key.root) === 0;
    return resolves || inKey ? {pc: lt, tonic, resolves, inKey} : null;
  }
  function vlSeventh(ch) {
    if (!ch || ch.poly) return null;
    const iv = chordIv(ch).map(mod12);
    const sv = iv.includes(10) ? 10 : iv.includes(11) ? 11 : (ch.t === 'dim7' && iv.includes(9)) ? 9 : null;
    return sv == null ? null : mod12(ch.root + sv);
  }
  function voiceLeading(voicings, chords, key, opts) {
    const o = opts || {}, V = (voicings || []).map(vlNorm), n = V.length, strict = o.strict !== false;
    const keyAt = j => (Array.isArray(key) ? (key[j] || key[0] || null) : key || null);
    const chAt = j => (chords && chords[j] ? chords[j] : null);
    const DEFK = {root: 0, scale: SCALE_BY_ID.major}, nameKey = j => keyAt(j) || DEFK;
    const N = (p, j) => (chAt(j) ? toneName(chAt(j), p, nameKey(j)) : noteName(p, keyAt(j) || undefined));   // spelled as a tone of its chord (C♯ in A7, not D♭)
    const cols = V.map(v => ({notes: v.notes.slice(), bass: v.bass, low: v.notes.length ? v.notes[0] : null, top: v.notes.length ? v.notes[v.notes.length - 1] : null, voice: [], held: v.notes.map(() => false)}));
    // voice threads: a note that is matched carries its voice on; a note that enters starts a new one
    const voices = []; const newVoice = (j, p) => { const row = new Array(n).fill(null); row[j] = p; voices.push(row); return voices.length - 1; };
    const fixedAll = n > 0 && V.every(v => v.fixed && v.fixed.length === V[0].fixed.length);
    if (fixedAll) { V[0].fixed.forEach((_, k) => voices.push(V.map(v => v.fixed[k]))); cols.forEach((c, j) => (c.voice = c.notes.map(p => V[j].fixed.indexOf(p)))); }
    else if (n) cols[0].voice = cols[0].notes.map(p => newVoice(0, p));
    const transitions = [], chordFlags = V.map(() => []);
    const partName = (idx, cnt) => (idx === 0 ? 'bass' : idx === cnt - 1 ? 'top voice' : cnt === 4 ? (idx === 1 ? 'tenor' : 'alto') : 'voice ' + (idx + 1));
    for (let j = 0; j + 1 < n; j++) {
      const A = V[j], B = V[j + 1], m = voiceMatch(A, B), ca = cols[j], cb = cols[j + 1];
      if (!fixedAll) cb.voice = cb.notes.map(p => { const pr = m.pairs.find(x => x[1] === p); return pr ? ca.voice[ca.notes.indexOf(pr[0])] : newVoice(j + 1, p); });
      if (!fixedAll) m.pairs.forEach(pr => { voices[ca.voice[ca.notes.indexOf(pr[0])]][j + 1] = pr[1]; });
      const nameOf = pr => (fixedAll && pr[2] != null ? partName(pr[2], V[0].fixed.length) : partName(ca.notes.indexOf(pr[0]), ca.notes.length));
      const moves = m.pairs.map(pr => { const d = pr[1] - pr[0], ad = Math.abs(d);
        const isBass = fixedAll ? pr[2] === 0 : (A.bass != null && B.bass != null ? pr[0] === A.bass : pr[0] === ca.low && pr[1] === cb.low);
        return {a: pr[0], b: pr[1], d, kind: ad === 0 ? 'hold' : ad <= 2 ? 'step' : 'leap', voice: fixedAll ? pr[2] : ca.voice[ca.notes.indexOf(pr[0])], part: nameOf(pr), bass: isBass,
          label: ad === 0 ? 'held' : vlShort(d), text: N(pr[0], j) + (ad === 0 ? ' stays' : ' → ' + N(pr[1], j + 1) + ': ' + vlDir(d) + (ad <= 2 ? '' : ' (leap)'))}; });
      moves.forEach(mv => { if (mv.d === 0) { ca.held[ca.notes.indexOf(mv.a)] = true; cb.held[cb.notes.indexOf(mv.b)] = true; } });
      const total = m.total, common = moves.filter(x => x.d === 0).length;
      const hasBassLine = moves.some(x => x.bass), up = hasBassLine && moves.length > 1 ? moves.filter(x => !x.bass) : moves;
      const upper = up.reduce((t, x) => t + Math.abs(x.d), 0), maxLeap = up.reduce((t, x) => Math.max(t, Math.abs(x.d)), 0), avg = up.length ? upper / up.length : 0;
      // outer voices: the lowest and the highest note of each chord
      let outer = {type: 'none', bass: 0, top: 0};
      if (ca.notes.length && cb.notes.length) { const db = cb.low - ca.low, dt = cb.top - ca.top;
        outer = {bass: db, top: dt, type: ca.notes.length < 2 || cb.notes.length < 2 ? 'none' : !db && !dt ? 'static' : !db || !dt ? 'oblique' : (db > 0) !== (dt > 0) ? 'contrary' : db === dt ? 'parallel' : 'similar'}; }
      const block = up.length > 1 && up[0].d !== 0 && up.every(x => x.d === up[0].d);
      const rating = !moves.length ? 'none' : total === 0 && !m.enter.length && !m.exit.length ? 'same' : (avg <= 2 && maxLeap <= 4) ? 'smooth' : (avg <= 3.5 && maxLeap <= 7) ? 'moderate' : 'jumpy';
      const flags = [];
      if (strict) {
        const flag = (rule, lines, text) => flags.push({rule, name: VL_RULES[rule].name, style: !!VL_RULES[rule].style, voices: lines.map(l => l.voice), notes: lines.map(l => [l.a, l.b]), text});
        const pairTxt = (x, y) => { const lo = x.a <= y.a ? x : y, hi = lo === x ? y : x; return `${N(lo.a, j)}–${N(hi.a, j)} → ${N(lo.b, j + 1)}–${N(hi.b, j + 1)}`; };
        const between = (x, y) => (x.part === y.part ? 'two voices' : `the ${x.a <= y.a ? x.part : y.part} and the ${x.a <= y.a ? y.part : x.part}`);
        const perfect = (x, y) => { const ia = Math.abs(x.a - y.a), ib = Math.abs(x.b - y.b); if (!ia || !ib) return null; return ia % 12 === ib % 12 && (ia % 12 === 0 || ((x.a < y.a ? y.a - x.a : x.a - y.a) % 12 === 7 && (x.b < y.b ? y.b - x.b : x.b - y.b) % 12 === 7)) ? (ia % 12 === 0 ? '8' : '5') : null; };
        const checkPar = (x, y) => { const p = perfect(x, y); if (!p || !x.d || !y.d) return false;
          const same = (x.d > 0) === (y.d > 0), w = p === '5' ? '5ths' : (Math.abs(x.a - y.a) % 12 === 0 && Math.abs(x.a - y.a) > 0 ? 'octaves' : 'unisons');
          flag((same ? 'parallel' : 'contrary') + p, [x, y], `${same ? 'Parallel ' + w : (p === '5' ? '5ths' : 'Octaves') + ' by contrary motion'} between ${between(x, y)}: ${pairTxt(x, y)}.`); return true; };
        for (let x = 0; x < moves.length; x++) for (let y = x + 1; y < moves.length; y++) {
          const p = moves[x], q = moves[y]; checkPar(p, q);
          if (p.a !== q.a && p.b !== q.b) { const lo = p.a < q.a ? p : q, hi = lo === p ? q : p;
            if (lo.b > hi.b) flag('crossing', [lo, hi], `The ${lo.part} (${N(lo.a, j)} → ${N(lo.b, j + 1)}) ends up above the ${hi.part} (${N(hi.a, j)} → ${N(hi.b, j + 1)}).`);
            else if (lo.b > hi.a) flag('overlap', [lo, hi], `The ${lo.part} rises to ${N(lo.b, j + 1)}, above the ${N(hi.a, j)} the ${hi.part} has just left.`);
            else if (hi.b < lo.a) flag('overlap', [lo, hi], `The ${hi.part} falls to ${N(hi.b, j + 1)}, below the ${N(lo.a, j)} the ${lo.part} has just left.`); }
        }
        // the outer pair, when the matching did not make lines of it already
        if (outer.type !== 'none') {
          const bl = {a: ca.low, b: cb.low, d: outer.bass, part: 'bass', voice: ca.voice[0]}, tl = {a: ca.top, b: cb.top, d: outer.top, part: 'top voice', voice: ca.voice[ca.notes.length - 1]};
          const real = l => moves.some(x => x.a === l.a && x.b === l.b);
          if (!(real(bl) && real(tl))) checkPar(bl, tl);
          if ((outer.type === 'similar' || outer.type === 'parallel') && Math.abs(outer.top) > 2) { const ia = (ca.top - ca.low) % 12, ib = (cb.top - cb.low) % 12;
            if ((ib === 7 || ib === 0) && ia !== ib) flag(ib === 7 ? 'hidden5' : 'hidden8', [bl, tl], `Bass and top voice both move ${outer.top > 0 ? 'up' : 'down'} into ${ib === 7 ? 'a 5th' : 'an octave'} (${N(cb.low, j + 1)}–${N(cb.top, j + 1)}), and the top voice leaps ${vlDir(outer.top)}.`); }
        }
        moves.forEach(x => { if (Math.abs(x.d) > 12) flag('bigleap', [x], `The ${x.part} leaps ${vlDir(x.d)} (${N(x.a, j)} → ${N(x.b, j + 1)}).`); });
        const cha = chAt(j), chb = chAt(j + 1);
        if (cha && chb) {
          const lt = vlLeading(cha, chb, keyAt(j + 1));
          if (lt && lt.resolves && ca.notes.length > 1 && mod12(ca.top) === lt.pc) { const mv = moves.find(x => x.a === ca.top);
            if (!mv) flag('lt', [{a: ca.top, b: ca.top, voice: ca.voice[ca.notes.length - 1]}], `The leading tone ${N(ca.top, j)} is on top of ${chordNameX(cha, nameKey(j))} and its voice stops instead of rising to ${N(lt.tonic, j + 1)}.`);
            else if (mv.d !== 1) flag('lt', [mv], `The leading tone ${N(ca.top, j)} is on top of ${chordNameX(cha, nameKey(j))} and ${mv.d === 0 ? 'stays' : 'goes to ' + N(mv.b, j + 1)} instead of rising to ${N(lt.tonic, j + 1)}.`); }
          const sv = vlSeventh(cha);
          if (sv != null && cha.root !== chb.root) ca.notes.filter(p => mod12(p) === sv).forEach(p => { const mv = moves.find(x => x.a === p), nm = chordNameX(cha, nameKey(j));
            if (!mv) flag('seventh', [{a: p, b: p, voice: ca.voice[ca.notes.indexOf(p)]}], `The 7th of ${nm} (${N(p, j)}) is dropped: its voice stops instead of falling a step.`);
            else if (![0, -1, -2].includes(mv.d)) flag('seventh', [mv], `The 7th of ${nm} (${N(p, j)}) ${mv.d > 0 ? 'rises' : 'leaps down'} to ${N(mv.b, j + 1)} instead of falling a step.`); });
        }
      }
      const parts = [];
      if (rating === 'same') parts.push('Nothing moves');
      else { parts.push(moves.length ? `${total} semitone${total === 1 ? '' : 's'} of movement` + (hasBassLine && moves.length > 1 ? ` (${upper} in the upper voices, bass ${outer.bass ? vlDir(outer.bass) : 'stays'})` : '') : 'No voice carries over');
        parts.push(common ? `${common} common tone${common === 1 ? '' : 's'} held` : 'no common tone held');
        if (outer.type !== 'none') parts.push({contrary: 'outer voices in contrary motion', similar: 'outer voices in similar motion', parallel: 'outer voices in parallel', oblique: 'oblique motion (one outer voice stays)', static: 'both outer voices stay'}[outer.type]);
        if (block) parts.push('all voices move together (block motion)');
        if (m.enter.length || m.exit.length) parts.push([m.enter.length ? m.enter.length + ' note' + (m.enter.length === 1 ? ' enters' : 's enter') : '', m.exit.length ? m.exit.length + ' note' + (m.exit.length === 1 ? ' stops' : 's stop') : ''].filter(Boolean).join(', ')); }
      transitions.push({from: j, to: j + 1, moves, enter: m.enter, exit: m.exit, common, total, upper, bass: outer.bass, avg: +avg.toFixed(2), maxLeap, outer, block, rating,
        ratingText: {none: 'no shared voices', same: 'same notes', smooth: 'smooth', moderate: 'some movement', jumpy: 'jumpy'}[rating], flags, text: parts.join(' · ')});
    }
    if (strict) V.forEach((v, j) => { const ch = chAt(j); if (!ch) return; const lt = vlLeading(ch, chAt(j + 1), keyAt(j)); if (!lt) return;
      const dup = v.notes.filter(p => mod12(p) === lt.pc); if (dup.length > 1) chordFlags[j].push({rule: 'dlt', name: VL_RULES.dlt.name, style: false, voices: dup.map(p => cols[j].voice[cols[j].notes.indexOf(p)]), notes: dup.map(p => [p, p]),
        text: `${chordNameX(ch, nameKey(j))} has its leading tone ${N(lt.pc, j)} ${dup.length} times: each one wants to rise to ${N(lt.tonic, j)}.`}); });
    const T = transitions, sum = f => T.reduce((t, x) => t + f(x), 0), cnt = r => T.filter(x => x.rating === r).length;
    const flagsAll = T.reduce((a, x) => a.concat(x.flags), []).concat(chordFlags.reduce((a, x) => a.concat(x), [])), byRule = {};
    flagsAll.forEach(f => (byRule[f.rule] = (byRule[f.rule] || 0) + 1));
    const real = T.filter(x => x.rating !== 'none'), avgAll = real.length ? sum(x => x.total) / real.length : 0, avgUp = real.length ? sum(x => x.upper) / real.length : 0;
    const share = real.length ? (cnt('smooth') + cnt('same')) / real.length : 0;
    const totals = {changes: T.length, total: sum(x => x.total), upper: sum(x => x.upper), avg: +avgAll.toFixed(1), avgUpper: +avgUp.toFixed(1), common: sum(x => x.common), flags: flagsAll.length, byRule,
      smooth: cnt('smooth') + cnt('same'), moderate: cnt('moderate'), jumpy: cnt('jumpy'),
      rating: !real.length ? 'none' : share >= 0.75 && !cnt('jumpy') ? 'smooth' : cnt('jumpy') > real.length / 2 ? 'jumpy' : 'mixed',
      text: !real.length ? 'One chord: nothing to connect yet.' : `${real.length} chord change${real.length === 1 ? '' : 's'}: on average ${+avgAll.toFixed(1)} semitones of movement per change (${+avgUp.toFixed(1)} in the upper voices), ${sum(x => x.common)} common tone${sum(x => x.common) === 1 ? '' : 's'} held.`};
    return {cols, voices, transitions, chords: chordFlags, totals};
  }
  /* smoothVoicings(prev, cur, next, opts) → {current: cost, list: [{notes, cost}…]} : other ways to stack the SAME notes of cur (same pitch
     classes, same number of notes, the bass untouched), ranked by how little the voices move from prev (and on to next, weight opts.out,
     default 0.5). prev / cur / next as in voiceLeading; opts.max = how many to return (5). Pure and deterministic. */
  function smoothVoicings(prev, cur, next, opts) {
    const o = opts || {}, P = prev ? vlNorm(prev) : null, C = vlNorm(cur), X = next ? vlNorm(next) : null, wOut = o.out == null ? 0.5 : +o.out, max = o.max || 5;
    const free = C.notes.filter(x => x !== C.bass);
    const cost = notes => { const v = {notes, bass: C.bass, fixed: null}; return (P && P.notes.length ? voiceMatch(P, v).total : 0) + (X && X.notes.length ? wOut * voiceMatch(v, X).total : 0); };
    const out = {current: +cost(C.notes).toFixed(2), list: []};
    if (!free.length || free.length > 8 || (!P && !X)) return out;
    const ref = P && P.notes.length ? P.notes.filter(x => x !== P.bass) : [], all = free.concat(ref.length ? ref : free);
    let lo = Math.min(...all) - 4, hi = Math.max(...all) + 4;
    lo = Math.max(lo, 21, C.bass != null ? C.bass + 1 : 21, Math.min(40, free[0])); hi = Math.min(hi, 108);
    const span = Math.max(free[free.length - 1] - free[0], 12) + 7, mean = free.reduce((a, b) => a + b, 0) / free.length;
    const pcs = free.map(mod12), opt = pcs.map(pc => { const a = []; for (let p = lo + mod12(pc - lo); p <= hi; p += 12) a.push(p); return a; });
    const seen = new Set(), found = [], pick = [];
    const rec = k => {
      if (found.length > 20000) return;
      if (k === pcs.length) { const ns = pick.slice().sort((a, b) => a - b); if (ns[ns.length - 1] - ns[0] > span) return; const id = ns.join(','); if (seen.has(id)) return; seen.add(id);
        const all2 = C.bass != null ? [C.bass].concat(ns) : ns, m2 = ns.reduce((a, b) => a + b, 0) / ns.length;
        found.push({notes: all2, cost: +(cost(all2) + Math.abs(m2 - mean) * 0.02).toFixed(2)}); return; }
      for (const p of opt[k]) { if (pick.includes(p)) continue; pick.push(p); rec(k + 1); pick.pop(); }
    };
    rec(0);
    const curId = C.notes.join(',');
    found.sort((a, b) => a.cost - b.cost || a.notes.join(',').localeCompare(b.notes.join(',')));
    out.list = found.filter(f => f.notes.join(',') !== curId).slice(0, max);
    return out;
  }
  return {origin, func, motion, bassNote, cadences, cadenceOf, explain, qual,
    view, harmonicRhythm, matchPatterns, patternChords, PATTERNS, PATTERN_IDS, keyRelation, modulation, analyse, report, groupPatterns, modelFromChords, keyName, sameKey, KIND_LABEL, toneName,
    signature, circle, circleKey, circlePos, circleSpots, fifthNote,
    voiceLeading, voiceMatch, smoothVoicings, VL_RULES, vlInterval, vlShort, vlDir};
})();

/* ============================================================ ear training (Learn → Ear training)
   Pure, seeded question generation and answer checking; the page only plays timelines and draws buttons.
     makeQuestion(exercise, level, key, rnd, opts) → question
       exercise = an id of EXERCISES; level = 1…n; key = any key (heard as major or minor); rnd = a () → [0,1) generator (Ear.rng(seed));
       opts = {start: 'tonic' | 'any' (intervals and chords start on the key note or anywhere), vel, avoid: answer id of the question before}
       question = {ex, level, key: {root, scale}, keyName, prompt, play, alt?: {label, play}, ref: {tonic, cadence},
                   parts?: [{t, d, label, known, ask}], choices: [{id, label, sub?, play}], answer, explain, reveal?}
       every play is a plain list of [startBeat, durBeats, pitch, vel] in beats at Ear.BPM (the page rescales to the host tempo).
     check(question, choiceId) → {correct, answer, choice, explain}
     newProgress() / sanitize(stored) / record(progress, exercise, level, correct, opts) / accuracy(stat) — the score sheet (plain JSON)
     playSpec / capNew / capFeed / capReady / capPlayed / gradePlayed — answering on a keyboard instead of by a click (see "answer by playing")
   All theory comes from Theory (view, origin, cadences, matchPatterns, patternChords), so labels match the Why? card and the analysis. */
const Ear = (() => {
  const T = Theory, BPM = 84, GATE = 0.92;
  // own small generator (mulberry32): neighbouring seeds give unrelated questions
  function earRng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
  function shuffle(a, r) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(r() * (i + 1))); const x = o[i]; o[i] = o[j]; o[j] = x; } return o; }
  const isMinor = key => key.scale.iv.includes(3) && !key.scale.iv.includes(4);
  // the key a question is heard in: the same tonic, as plain major or minor
  const quizKey = (key, mode) => ({root: mod12(key.root), scale: SCALE_BY_ID[(mode || (isMinor(key) ? 'minor' : 'major')) === 'minor' ? 'minor' : 'major'], accidentals: key.accidentals});
  const pitchIn = (pc, lo) => lo + mod12(pc - lo);               // the pitch of that class in lo … lo + 11
  const total = list => (list || []).reduce((m, e) => Math.max(m, e[0] + e[1]), 0);
  const shift = (list, dt) => list.map(e => [+(e[0] + dt).toFixed(4), e[1], e[2], e[3]]);
  const join = (a, b, gap) => a.concat(shift(b, Math.ceil(total(a)) + (gap == null ? 1 : gap)));   // one timeline after another
  const keyLabel = key => T.keyName(quizKey(key));
  const ev = (t, d, p, vel) => [+t.toFixed(4), +(d * GATE).toFixed(4), p, vel];
  // steps: [{notes, d}] one after the other → {list, marks: [{t, d}]}
  function seq(steps, vel, t0) {
    const list = [], marks = []; let t = t0 || 0;
    steps.forEach(s => { (s.notes || []).forEach(p => list.push(ev(t, s.d, p, vel))); if (s.notes && s.notes.length) marks.push({t, d: s.d}); t += s.d; });
    return {list, marks, end: t};
  }
  const broken = (notes, vel) => seq(notes.slice().sort((a, b) => a - b).map(p => ({notes: [p], d: 0.75})).concat([{notes: [], d: 0.25}, {notes, d: 2.5}]), vel).list;
  /* voicings: block chords for single-chord questions sit on a root in C3–B3 (MIDI 48–59); progressions are voice-led close
     chords around middle C over a bass in C2–B2 (36–47). Nothing depends on the editor's voicing settings. */
  const blockNotes = (ch, inv) => { const r = pitchIn(ch.root, 48); return invertNotes(chordIv(ch).map(i => r + i), inv || 0); };
  function voiceProg(chords) {
    let prev = null;
    return chords.map(ch => { const v = voice(ch, {style: 'close', inv: 'auto', voiceLead: true, bass: false, low: 55, high: 79}, prev); prev = v.upper;
      return [pitchIn(ch.bass != null ? ch.bass : ch.root, 36), ...v.upper]; });
  }
  const progTL = (chords, vel, each, last) => seq(voiceProg(chords).map((n, i) => ({notes: n, d: i === chords.length - 1 ? last : each})), vel);
  const cadenceChords = key => (isMinor(key) ? [[0, 'm'], [5, 'm'], [7, 'maj'], [0, 'm']] : [[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']]).map(([r, t]) => makeChord(key.root + r, t));
  function refs(key, vel) {
    const tonic = pitchIn(key.root, 55), tri = blockNotes(makeChord(key.root, isMinor(key) ? 'm' : 'maj'), 0);
    return {tonic: seq([{notes: [tonic], d: 1}, {notes: tri, d: 2}], vel).list, cadence: progTL(cadenceChords(key), vel, 1, 2).list};
  }
  const N = (pc, key) => noteName(pc, key);
  const items = (chords, key) => chords.map(ch => ({ch, key, beats: 4}));
  const romans = (str, key) => str.split(' ').map(tok => parseRoman(tok, key));
  // the label of a chord in its progression: the applied / special name from Theory.origin where there is one, else the numeral
  function labelsOf(chords, key) {
    return T.view(items(chords, key), {bar: 4}).map(tk => tk.origin.kind === 'neapolitan' ? tk.rn + ' (' + tk.origin.label + ')' : ['secondary', 'secondaryLT', 'tritone', 'aug6', 'relatedII', 'backdoor'].includes(tk.origin.kind) && tk.origin.label ? tk.origin.label : tk.rn);
  }
  // in a blues the 7th chords on I and IV are the tonic and the subdominant: plain numerals, not V7/IV
  const patLabels = (id, chords, key) => (id === 'blues' ? T.view(items(chords, key), {bar: 4}).map(tk => tk.rn) : labelsOf(chords, key));
  const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------------------------------------------------------------- intervals */
  const IV_NAMES = {1: ['m2', 'Minor 2nd'], 2: ['M2', 'Major 2nd'], 3: ['m3', 'Minor 3rd'], 4: ['M3', 'Major 3rd'], 5: ['P4', 'Perfect 4th'], 6: ['TT', 'Tritone'],
    7: ['P5', 'Perfect 5th'], 8: ['m6', 'Minor 6th'], 9: ['M6', 'Major 6th'], 10: ['m7', 'Minor 7th'], 11: ['M7', 'Major 7th'], 12: ['P8', 'Octave']};
  const IV_TEXT = {1: 'The smallest step: close and tense.', 2: 'A whole step: the first two notes of a major scale.', 3: 'The bottom of a minor chord (1–♭3).', 4: 'The bottom of a major chord (1–3).',
    5: 'Open and firm (1–4). Turned upside down it is a 5th.', 6: 'Three whole steps, exactly half an octave: restless.', 7: 'Open and stable: the frame of every major and minor chord (1–5).',
    8: 'A 5th plus a half step. Turned upside down it is a major 3rd.', 9: 'Warm and wide (1–6). Turned upside down it is a minor 3rd.', 10: 'The outer notes of a dominant 7th chord (1–♭7).',
    11: 'Wide and tense: one half step short of the octave.', 12: 'The same note, one octave apart.'};
  const ALL12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const IV_LEVELS = [
    {name: 'Rising: 2nd, 3rd, 4th, 5th, octave', set: [2, 4, 5, 7, 12], dir: ['up']},
    {name: 'Rising: major-scale intervals', set: [2, 3, 4, 5, 7, 9, 11, 12], dir: ['up']},
    {name: 'Rising: all intervals', set: ALL12, dir: ['up']},
    {name: 'Falling: all intervals', set: ALL12, dir: ['down']},
    {name: 'Together (harmonic)', set: ALL12, dir: ['harm']},
    {name: 'Mixed: rising, falling, together', set: ALL12, dir: ['up', 'down', 'harm']},
  ];
  function intervalTL(start, semi, dir, vel) {
    if (dir === 'harm') return seq([{notes: [start, start + semi], d: 3}], vel).list;
    return seq([{notes: [start], d: 1.5}, {notes: [start + (dir === 'down' ? -semi : semi)], d: 2.5}], vel).list;
  }
  // the note a named interval away from a note that is already spelled: C♯ + minor 3rd = E, D♭ + perfect 4th = G♭ (null: it would need a double accidental)
  const IV_LETTERS = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7];
  function spellFrom(name, semi) {
    const LET = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11], li = LET.indexOf(name[0]); if (li < 0 || Math.abs(semi) > 12) return null;
    const acc = (name.split('♯').length - 1) - (name.split('♭').length - 1), st = IV_LETTERS[Math.abs(semi)] * (semi < 0 ? -1 : 1), lj = (((li + st) % 7) + 7) % 7;
    let a = mod12(NAT[li] + acc + semi - NAT[lj]); if (a > 6) a -= 12;
    return Math.abs(a) > 1 ? null : LET[lj] + (a > 0 ? '♯' : a < 0 ? '♭' : '');
  }
  function qInterval(L, key, r, o) {
    const semi = pick(L.set, r), dir = pick(L.dir, r), start = o.start === 'any' ? 55 + Math.floor(r() * 12) : pitchIn(key.root, 55);
    const other = start + (dir === 'down' ? -semi : semi), lo = Math.min(start, other), hi = Math.max(start, other);
    // the two notes spelled as that interval (G up to B♭, not A♯); away from the key note the first one may be respelled to avoid a double accidental (C♯ up to A, not D♭ up to B♭♭)
    const FLIP = {'C♯': 'D♭', 'D♭': 'C♯', 'D♯': 'E♭', 'E♭': 'D♯', 'F♯': 'G♭', 'G♭': 'F♯', 'G♯': 'A♭', 'A♭': 'G♯', 'A♯': 'B♭', 'B♭': 'A♯', 'F♭': 'E', 'C♭': 'B', 'E♯': 'F', 'B♯': 'C'};
    let n1 = N(start, key), n2 = spellFrom(n1, other - start);
    if (!n2 && o.start === 'any' && FLIP[n1] && spellFrom(FLIP[n1], other - start)) { n1 = FLIP[n1]; n2 = spellFrom(n1, other - start); }
    if (!n2) n2 = N(other, key);
    return {prompt: dir === 'harm' ? 'Two notes together. Which interval?' : `Two notes, ${dir === 'up' ? 'rising' : 'falling'}. Which interval?`,
      play: intervalTL(start, semi, dir, o.vel), alt: dir === 'harm' ? {label: 'One by one', play: intervalTL(start, semi, 'up', o.vel)} : {label: 'Together', play: intervalTL(lo, semi, 'harm', o.vel)},
      choices: L.set.map(s => ({id: String(s), label: IV_NAMES[s][1], sub: IV_NAMES[s][0], play: intervalTL(start, s, dir, o.vel)})), answer: String(semi),
      explain: `${n1} ${dir === 'harm' ? 'with' : dir === 'up' ? 'up to' : 'down to'} ${n2}: ${anA(IV_NAMES[semi][1].toLowerCase())}, ${semi} half step${semi > 1 ? 's' : ''}. ${IV_TEXT[semi]}`,
      meta: {semi, dir, start, lo, hi}};
  }

  /* ---------------------------------------------------------------- chord quality */
  const FAM_TEXT = {maj: 'Bright and stable.', min: 'Darker, but just as stable.', dim: 'Narrow and tense: minor 3rds stacked.', aug: 'Floating and unsettled: two major 3rds.',
    sus: 'Open, neither major nor minor: the 3rd is replaced or left out.', dom: 'Major with a ♭7: it wants to resolve.'};
  const famText = ch => (ch.t === 'm7b5' ? 'A diminished triad with a minor 7th on top: dark, but less tense than the full diminished 7th.' : FAM_TEXT[T.qual(ch)] || '');
  const SEVENTHS = ['maj7', '7', 'm7', 'm7b5', 'dim7'], TRIADS = ['maj', 'm', 'dim', 'aug'];
  const Q_LEVELS = [
    {name: 'Major or minor', set: ['maj', 'm']},
    {name: 'Triads: major, minor, diminished, augmented', set: TRIADS},
    {name: 'Triads and sus chords', set: TRIADS.concat(['sus2', 'sus4'])},
    {name: 'Seventh chords', set: SEVENTHS},
    {name: 'Triads and sevenths', set: TRIADS.concat(SEVENTHS)},
    {name: 'Extensions: 9ths, 11ths, 13ths', set: ['add9', 'maj9', '9', 'm9', '7b9', '7#9', 'maj7#11', 'm11', '13']},
    {name: 'Triads and sevenths in any inversion', set: TRIADS.concat(SEVENTHS), inv: true},
  ];
  const tones = (ch, key) => chordIv(ch).map(i => intervalLabelIn(typeOf(ch), i)).join(' ') + ' (' + chordIv(ch).map(i => toneName(ch, ch.root + i, key)).join(' ') + ')';
  function qQuality(L, key, r, o) {
    const t = pick(L.set, r), root = o.start === 'any' ? Math.floor(r() * 12) : key.root, ch = makeChord(root, t);
    const inv = L.inv ? Math.floor(r() * chordIv(ch).length) : 0, notes = blockNotes(ch, inv), ty = typeOf(ch);
    return {prompt: L.inv ? 'A chord in some inversion. Which kind of chord?' : 'Which kind of chord?', play: seq([{notes, d: 3}], o.vel).list, alt: {label: 'Broken chord', play: broken(notes, o.vel)},
      choices: L.set.map(id => { const c = makeChord(root, id); return {id, label: TYPE_BY_ID[id].name, sub: chordNameX(c, key), play: seq([{notes: blockNotes(c, Math.min(inv, chordIv(c).length - 1)), d: 3}], o.vel).list}; }), answer: t,
      explain: `${chordNameX(ch, key)} = ${ty.name}: ${tones(ch, key)}. ${famText(ch)}${inv ? ' Here in ' + INV_LABEL[inv].toLowerCase() + ', with ' + toneName(ch, notes[0], key) + ' at the bottom.' : ''}`.trim(),
      meta: {root, t, inv, notes}};
  }

  /* ---------------------------------------------------------------- inversions */
  const INV_LABEL = ['Root position', '1st inversion', '2nd inversion', '3rd inversion'], INV_TONE = ['root', '3rd', '5th', '7th'];
  const INV_LEVELS = [
    {name: 'Major triads', set: ['maj']},
    {name: 'Major and minor triads', set: ['maj', 'm']},
    {name: 'Seventh chords', set: ['maj7', '7', 'm7']},
    {name: 'Triads and sevenths', set: ['maj', 'm', 'dim', 'maj7', '7', 'm7', 'm7b5']},
  ];
  function qInversion(L, key, r, o) {
    const t = pick(L.set, r), root = o.start === 'any' ? Math.floor(r() * 12) : key.root, ch = makeChord(root, t), n = chordIv(ch).length;
    const inv = Math.floor(r() * n), notes = blockNotes(ch, inv), name = chordNameX(ch, key);
    const slash = inv ? chordNameX(makeChord(root, t, {bass: mod12(notes[0])}), key) : name;
    return {prompt: `This is ${name}. Which inversion (which chord note is lowest)?`, play: seq([{notes, d: 3}], o.vel).list, alt: {label: 'Broken chord', play: broken(notes, o.vel)},
      choices: INV_LABEL.slice(0, n).map((lab, k) => ({id: String(k), label: lab, sub: INV_TONE[k] + ' lowest', play: seq([{notes: blockNotes(ch, Math.min(k, n - 1)), d: 3}], o.vel).list})), answer: String(inv),
      explain: `${INV_LABEL[inv]}: the ${INV_TONE[inv]}, ${toneName(ch, notes[0], key)}, is the lowest note${inv ? ' (written ' + slash + ')' : ''}. ${inv === 0 ? 'The most solid form of the chord.' : inv === 1 ? 'Lighter than root position: good for a bass line that moves by step.' : inv === 2 ? 'The least stable form: it usually passes on quickly.' : 'The 7th in the bass wants to step down.'}`,
      meta: {root, t, inv, notes}};
  }

  /* ---------------------------------------------------------------- scale degree after a cadence */
  const DEG12 = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
  const DEG_TEXT = ['the tonic: home, completely at rest.', 'the lowered 2nd: a half step above the tonic, it leans hard down onto it.', 'the 2nd: one step above home; it falls to 1 or rises to 3.',
    'the minor 3rd: the note that makes a key minor.', 'the major 3rd: stable and bright, part of the tonic chord.', 'the 4th: restless, it tends to fall to the 3rd.',
    'the raised 4th (or lowered 5th): a tritone from the tonic, as far away as a note gets; it pushes up to 5.', 'the 5th: stable, the second anchor of the key after the tonic.',
    'the lowered 6th: a half step above 5, it leans down onto it.', 'the major 6th: gentle; it tends to fall to 5.', 'the lowered 7th: a whole step below the tonic, with no pull upwards.',
    'the leading tone: a half step below the tonic, it pulls strongly up to it.'];
  const degText = (semi, key) => (semi === 4 && isMinor(key) ? 'the major 3rd: the bright 3rd of the parallel major. On the last chord of a minor piece it is the Picardy third.' : DEG_TEXT[semi]);
  const DEG_LEVELS = [
    {name: 'Tonic chord notes: 1, 3, 5', deg: [0, 2, 4]},
    {name: 'The first five notes', deg: [0, 1, 2, 3, 4]},
    {name: 'All seven notes of the key', deg: [0, 1, 2, 3, 4, 5, 6]},
    {name: 'All seven notes, in any octave', deg: [0, 1, 2, 3, 4, 5, 6], oct: true},
    {name: 'All twelve notes', chrom: true, oct: true},
  ];
  function qDegree(L, key, r, o) {
    const set = L.chrom ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : L.deg.map(d => key.scale.iv[d]), semi = pick(set, r), tonic = pitchIn(key.root, 55);
    const oct = L.oct ? pick([-12, 0, 0, 12], r) : 0, cad = progTL(cadenceChords(key), o.vel, 1, 2), note = s => seq([{notes: [tonic + s + oct], d: 2.5}], o.vel).list;
    return {prompt: `A cadence in ${T.keyName(key)}, then one note. Which note of the key is it?`, play: cad.list.concat(shift(note(semi), cad.end + 1)), alt: {label: 'Note only', play: note(semi)},
      choices: set.map(s => ({id: String(s), label: DEG12[s], sub: N(key.root + s, key), play: note(s)})), answer: String(semi),
      explain: `${DEG12[semi]} = ${N(key.root + semi, key)}, ${degText(semi, key)}${set.includes(semi) && !key.scale.iv.includes(semi) ? ' It is not in ' + T.keyName(key) + '.' : ''}`, meta: {semi, pitch: tonic + semi + oct, noteAt: cad.end + 1}};
  }

  /* ---------------------------------------------------------------- Roman numerals in context */
  const DIA = {major: [['I', 'IV', 'V'], ['I', 'ii', 'IV', 'V', 'vi'], ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'viio']],
    minor: [['i', 'iv', 'V'], ['i', 'iv', 'V', 'bVI', 'bVII'], ['i', 'iio', 'bIII', 'iv', 'v', 'V', 'bVI', 'bVII']]};
  // chromatic chords, each in progressions that show it off: [progression, index of the chord]
  const CHROM = {major: [[['I V7/V V I', 1], ['I vi V7/V V', 2]], [['I V7/vi vi IV', 1], ['I IV V7/vi vi', 2]], [['I V7/ii ii V', 1], ['I vi V7/ii ii', 2]], [['I V7/IV IV V', 1], ['I V7/IV IV I', 1]],
      [['I IV iv I', 2], ['I vi iv I', 2]], [['I bVI bVII I', 1], ['I bVI V I', 1]], [['I IV bVII I', 2], ['I bVII IV I', 1]], [['I bIII IV V', 1], ['I bIII IV I', 1]]],
    minor: [[['i V7/iv iv V', 1], ['i V7/iv iv i', 1]], [['i V7/bVI bVI V', 1], ['i iv V7/bVI bVI', 2]], [['i V7/V V i', 1], ['i iv V7/V V', 2]], [['i bII V i', 1], ['i iv bII V', 2]], [['i IV i V', 1], ['i IV V i', 1]]]};
  const ROM_LEVELS = [
    {name: 'I, IV and V: name one chord', pool: 0},
    {name: 'Five chords of the key: name one chord', pool: 1},
    {name: 'All chords of the key: name one chord', pool: 2},
    {name: 'Chords of the key: name the whole progression', pool: 1, whole: true},
    {name: 'Secondary dominants and borrowed chords: name one chord', chrom: true},
    {name: 'With chromatic chords: name the whole progression', chrom: true, whole: true},
  ];
  const diaProg = (pool, r) => { const out = [pool[0]]; while (out.length < 4) { const c = pick(pool, r); if (c !== out[out.length - 1] && !(out.length === 3 && out[2] === out[0] && c === out[1])) out.push(c); } return out.join(' '); };
  const romanExplain = (chords, key, i, lab) => { const x = T.explain(items(chords, key), i, {bar: 4}), og = x.lines.find(l => l.k === 'origin'), f = x.lines[0];
    return `${lab} (${chordNameX(chords[i], key)}): ${og ? og.t : f.h + '. ' + f.t}`; };
  function qRoman(L, key, r, o) {
    const mode = isMinor(key) ? 'minor' : 'major', mk = str => romans(str, key), tl = chords => progTL(chords, o.vel, 2, 3);
    const parts = (chords, labs, ask) => { const m = tl(chords).marks; return chords.map((c, i) => ({t: m[i].t, d: m[i].d, label: labs[i], name: chordNameX(c, key), known: i === 0, ask: ask == null ? i > 0 : i === ask})); };
    if (L.whole) {
      const gen = () => L.chrom ? pick(pick(CHROM[mode], r), r)[0] : diaProg(DIA[mode][L.pool], r), strs = [gen()];
      for (let g = 0; strs.length < 4 && g < 200; g++) { const s = gen(); if (!strs.includes(s)) strs.push(s); }
      const opts = strs.map(s => { const chords = mk(s), labs = labelsOf(chords, key); return {chords, labs, id: labs.join('–')}; }), a = opts[0];
      const ids = new Set(opts.map(x => x.id));   // labels are unique because the progressions are
      return {prompt: 'Four chords, starting on the tonic. Which progression is it?', play: tl(a.chords).list, parts: parts(a.chords, a.labs, null),
        choices: shuffle(opts.filter(x => ids.delete(x.id)), r).map(x => ({id: x.id, label: x.id, play: tl(x.chords).list})), answer: a.id,
        explain: `${a.id} = ${a.chords.map(c => chordNameX(c, key)).join(' – ')} in ${T.keyName(key)}.` + (L.chrom ? ' ' + (i => romanExplain(a.chords, key, i, a.labs[i]))(T.view(items(a.chords, key)).findIndex(tk => tk.origin.kind !== 'diatonic' && tk.origin.kind !== 'harmonic-minor')) : ''),
        meta: {chords: a.chords, labels: a.labs}};
    }
    let chords, ask, choices;
    if (L.chrom) {
      const ci = Math.floor(r() * CHROM[mode].length), [str, at] = pick(CHROM[mode][ci], r); chords = mk(str); ask = at;
      choices = CHROM[mode].map(v => { const c = mk(v[0][0]), lab = labelsOf(c, key)[v[0][1]]; return {lab, ch: c[v[0][1]]}; });
    } else {
      const pool = DIA[mode][L.pool]; chords = mk(diaProg(pool, r)); ask = 1 + Math.floor(r() * 3);
      choices = pool.map(tok => { const c = parseRoman(tok, key); return {lab: roman(c, key), ch: c}; });
    }
    const labs = labelsOf(chords, key), sub = c => { const x = chords.slice(); x[ask] = c; return x; };
    return {prompt: `Four chords, starting on the tonic. Which chord is the ${ORD[ask]} one?`, play: tl(chords).list, parts: parts(chords, labs, ask),
      choices: choices.map(c => ({id: c.lab, label: c.lab, play: tl(sub(c.ch)).list})), answer: labs[ask],
      explain: romanExplain(chords, key, ask, labs[ask]), reveal: labs.join(' – '), meta: {chords, labels: labs, ask}};
  }

  /* ---------------------------------------------------------------- cadences */
  const CAD = {major: {authentic: ['I IV V I', 'I ii V7 I', 'vi IV V I', 'I vi V7 I'], half: ['I vi IV V', 'I IV I V', 'I IV ii V'], plagal: ['I V IV I', 'I vi IV I', 'I ii IV I'],
      deceptive: ['I IV V vi', 'I ii V7 vi', 'I IV V7 vi'], modal: ['I IV bVII I', 'I bVI bVII I', 'I V bVII I']},
    minor: {authentic: ['i iv V i', 'i iio V7 i', 'i bVI V i'], half: ['i bVI iv V', 'i iv i V', 'i bVII bVI V'], plagal: ['i bVI iv i', 'i bVII iv i', 'i V iv i'],
      deceptive: ['i iv V bVI', 'i iio V7 bVI'], modal: ['i bVI bVII i', 'i iv v i', 'i iv bVII i', 'i bVI bII i']}};
  const CAD_LABEL = {authentic: ['Authentic', 'V → I: a full stop'], half: ['Half', 'stops on V: a question'], plagal: ['Plagal', 'IV → I: "Amen"'], deceptive: ['Deceptive', 'V → not I: a surprise'], modal: ['Modal', 'home with no leading tone']};
  const CAD_LEVELS = [
    {name: 'Authentic or half', set: ['authentic', 'half']},
    {name: 'Authentic, half, plagal', set: ['authentic', 'half', 'plagal']},
    {name: 'Authentic, half, plagal, deceptive', set: ['authentic', 'half', 'plagal', 'deceptive']},
    {name: 'All five, with modal cadences', set: ['authentic', 'half', 'plagal', 'deceptive', 'modal']},
  ];
  const cadOf = (chords, key) => { const c = T.cadences(items(chords, key), {bar: 4}), z = c[c.length - 1]; return z ? Object.assign({}, z, {text: z.text.replace(' When the section loops, this V resolves into the tonic at the start.', '')}) : z; };   // (a quiz phrase does not loop)
  function cadPhrases(type, key) {   // the phrases of that type that Theory.cadences really tags as such
    return CAD[isMinor(key) ? 'minor' : 'major'][type].map(s => romans(s, key)).filter(ch => { const c = cadOf(ch, key); return c && c.type === type; });
  }
  function qCadence(L, key, r, o) {
    const type = pick(L.set, r), chords = pick(cadPhrases(type, key), r), cad = cadOf(chords, key), tl = ch => progTL(ch, o.vel, 1.5, 3), labs = labelsOf(chords, key), m = tl(chords).marks;
    return {prompt: `A phrase in ${T.keyName(key)}. Which cadence ends it?`, play: tl(chords).list,
      parts: chords.map((c, i) => ({t: m[i].t, d: m[i].d, label: labs[i], name: chordNameX(c, key), known: false, ask: i >= chords.length - 2})),
      choices: L.set.map(id => ({id, label: CAD_LABEL[id][0], sub: CAD_LABEL[id][1], play: tl(id === type ? chords : cadPhrases(id, key)[0]).list})), answer: type,
      explain: `${cad.name}. ${cad.text}`, reveal: labs.join(' – '), meta: {chords, labels: labs, cadence: cad.name}};
  }

  /* ---------------------------------------------------------------- named progressions */
  const PAT_SHORT = {axis: 'Axis (pop loop)', doowop: '50s doo-wop', iiVI: 'ii–V–I', canon: 'Pachelbel (Canon)', turnaround: 'Jazz turnaround', royalroad: 'Royal Road', mixo: 'Mixolydian rock close',
    andalusian: 'Andalusian cadence', aeolian: 'Aeolian cadence', iiVi: 'Minor ii–V–i', backdoor: 'Backdoor ii–V', blues: '12-bar blues'};
  const P1 = [['axis', 'major'], ['doowop', 'major'], ['iiVI', 'major']], P2 = P1.concat([['canon', 'major'], ['turnaround', 'major'], ['royalroad', 'major'], ['mixo', 'major']]),
    P3 = [['andalusian', 'minor'], ['aeolian', 'minor'], ['iiVi', 'minor'], ['axis', 'minor'], ['royalroad', 'minor'], ['backdoor', 'major'], ['blues', 'major']];
  const PAT_LEVELS = [
    {name: 'Axis, 50s, ii–V–I', set: P1},
    {name: 'Major-key classics', set: P2},
    {name: 'Minor keys, borrowed chords and the blues', set: P3},
    {name: 'Everything', set: P2.concat(P3)},
  ];
  function qPattern(L, key0, r, o) {
    const [id, mode] = pick(L.set, r), key = quizKey(key0, mode), chords = T.patternChords(id, key), n = chords.length;
    const tl = ch => progTL(ch, o.vel, ch.length > 5 ? 1 : 2, ch.length > 5 ? 2 : 3), bar = n === 12 ? 4 : 4;
    const found = T.matchPatterns(items(chords, key), {bar, loop: false}).find(p => p.id === id), labs = patLabels(id, chords, key), m = tl(chords).marks;
    const ids = [...new Set(L.set.map(x => x[0]))];
    return {key, prompt: `A progression in ${T.keyName(key)}. Which well-known progression is it?`, play: tl(chords).list,
      parts: chords.map((c, i) => ({t: m[i].t, d: m[i].d, label: labs[i], name: chordNameX(c, key), known: false, ask: true})),
      choices: ids.map(x => { const e = x === id ? [id, mode] : L.set.find(y => y[0] === x), k = quizKey(key0, e[1]); return {id: x, label: PAT_SHORT[x] || x, play: tl(T.patternChords(x, k)).list}; }), answer: id,
      explain: found ? `${found.name}${found.name.includes(labs.join('–')) || found.text.startsWith(labs.join('–')) ? '' : ': ' + labs.join('–')}. ${found.text}` : `${PAT_SHORT[id]}: ${labs.join('–')}.`, reveal: labs.join(' – '), meta: {chords, labels: labs, id, mode, matched: !!found}};
  }

  /* ---------------------------------------------------------------- melody dictation
     A short phrase in the key, after a cadence. The phrases are generated: a weighted walk over the steps of the scale (mostly by step;
     a leap is rarer the wider it is and is usually followed by a step back), inside the range of the level. Nothing is quoted from a tune.
     A phrase is a list of scale-step indexes d (0 = the key note, 7 = the key note above, −1 = the step below it); its answer id is its
     steps as they are read: "1 2 3", "1 ↓7 1", "5 6 ↑1" (↓ below the key note, ↑ from the key note above upwards). */
  const MEL_LEVELS = [
    {name: 'Three notes by step, from 1', mode: 'major', n: [3, 3], lo: -2, hi: 2, from: [0], max: 1, leap: 0},
    {name: 'Four or five notes within 1–5', mode: 'major', n: [4, 5], lo: 0, hi: 4, from: [0, 0, 2, 4], max: 2, leap: 0.3, end: true},
    {name: 'The whole major scale, with leaps', mode: 'major', n: [5, 6], lo: -3, hi: 7, from: [0, 0, 2, 4, 7], max: 4, leap: 0.45, end: true},
    {name: 'Minor keys', mode: 'minor', n: [5, 6], lo: -3, hi: 7, from: [0, 0, 2, 4, 7], max: 4, leap: 0.45, end: true},
    {name: 'Longer phrases with rhythm, major and minor', mode: null, n: [7, 8], lo: -3, hi: 7, from: [0, 0, 2, 4, 7], max: 4, leap: 0.45, end: true, rhythm: true},
  ];
  const MEL_TONIC = 60;                                                    // the key note of a phrase lies in C4–B4
  const melSemi = (scale, d) => 12 * Math.floor(d / 7) + scale.iv[((d % 7) + 7) % 7];
  const melLab = semi => (semi < 0 ? '↓' : semi >= 12 ? '↑' : '') + DEG12[mod12(semi)];
  const melFits = (L, ds) => ds.every((d, i) => d >= L.lo && d <= L.hi && (i === 0 || (d !== ds[i - 1] && Math.abs(d - ds[i - 1]) <= L.max)));
  // one phrase of n notes from step d0 (n, d0: drawn when not given)
  function melWalk(L, r, n, d0) {
    n = n || L.n[0] + Math.min(L.n[1] - L.n[0], Math.floor(r() * (L.n[1] - L.n[0] + 1)));
    let d = d0 == null ? pick(L.from, r) : d0, was = 0; const out = [d];
    while (out.length < n) {
      const cand = [], last = out.length === n - 1;
      for (let s = -L.max; s <= L.max; s++) { const x = d + s; if (!s || x < L.lo || x > L.hi) continue;
        let w = Math.abs(s) === 1 ? 1 : L.leap / (Math.abs(s) - 0.5);                     // steps first; the wider a leap, the rarer
        if (Math.abs(was) > 1) w *= Math.abs(s) === 1 && Math.sign(s) !== Math.sign(was) ? 3 : Math.abs(s) > 1 && Math.sign(s) === Math.sign(was) ? 0.15 : 1;   // after a leap: step back
        if (out.length >= 2 && x === out[out.length - 2]) w *= 0.35;                     // not too many turns on the spot
        if (last && L.end && [0, 2, 4].includes(((x % 7) + 7) % 7)) w *= 4;               // come to rest on a note of the home chord
        cand.push([x, w]); }
      let z = r() * cand.reduce((a, c) => a + c[1], 0), got = cand[cand.length - 1];
      for (const c of cand) { z -= c[1]; if (z < 0) { got = c; break; } }
      was = got[0] - d; d = got[0]; out.push(d);
    }
    return out;
  }
  // phrases that are easily taken for ds: one note moved, or two neighbours swapped; then other phrases of the level from the same note
  function melFoils(L, ds, r, want) {
    const out = [], seen = new Set([ds.join()]), add = x => { if (out.length < want && melFits(L, x) && !seen.has(x.join())) { seen.add(x.join()); out.push(x); } };
    for (let g = 0; g < 80 && out.length < want - 1; g++) { const x = ds.slice(), i = 1 + Math.min(x.length - 2, Math.floor(r() * (x.length - 1)));
      if (r() < 0.7 || i + 1 >= x.length) x[i] += pick([-2, -1, 1, 2], r); else { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; }
      add(x); }
    for (let g = 0; g < 400 && out.length < want; g++) add(melWalk(L, r, ds.length, ds[0]));
    return out;
  }
  const melDurs = (L, n, r) => Array.from({length: n}, (_, i) => (i === n - 1 ? 2 : L.rhythm ? pick([0.5, 0.5, 1, 1, 1.5], r) : 1));
  const melTL = (pitches, durs, vel) => seq(pitches.map((p, i) => ({notes: [p], d: durs[i]})), vel);
  function melShape(ds, semis, key) {
    const leaps = [];
    for (let i = 1; i < ds.length; i++) if (Math.abs(ds[i] - ds[i - 1]) > 1) { const s = Math.abs(semis[i] - semis[i - 1]);
      leaps.push(`${melLab(semis[i - 1])} ${semis[i] > semis[i - 1] ? 'up' : 'down'} to ${melLab(semis[i])} (${anA(IV_NAMES[s][1].toLowerCase())})`); }
    const up = ds.every((d, i) => !i || d > ds[i - 1]), down = ds.every((d, i) => !i || d < ds[i - 1]);
    return leaps.length ? `${leaps.length === 1 ? 'One leap' : 'Leaps'}: ${leaps.join(', ')}. Everything else moves by step.` : `It moves by step all the way${up ? ', upwards' : down ? ', downwards' : ''}.`;
  }
  function qMelody(L, key0, r, o) {
    const key = quizKey(key0, L.mode || (r() < 0.5 ? 'major' : 'minor')), tonic = pitchIn(key.root, MEL_TONIC), ds = melWalk(L, r), n = ds.length, durs = melDurs(L, n, r);
    const mk = x => { const semis = x.map(d => melSemi(key.scale, d)), pitches = semis.map(s => tonic + s); return {ds: x, semis, pitches, id: semis.map(melLab).join(' '), names: pitches.map(p => N(p, key)).join(' ')}; };
    const a = mk(ds), opts = shuffle([a].concat(melFoils(L, ds, r, 3).map(mk)), r), cad = progTL(cadenceChords(key), o.vel, 1, 2), ph = melTL(a.pitches, durs, o.vel), at = cad.end + 1;
    const part = (m, i, t0) => ({t: +(t0 + m.t).toFixed(4), d: m.d, label: melLab(a.semis[i]), name: N(a.pitches[i], key), known: i === 0, ask: i > 0});
    return {key, prompt: `A cadence in ${T.keyName(key)}, then a phrase of ${n} notes that starts on ${melLab(a.semis[0])} (${N(a.pitches[0], key)}). Which notes of the key are they?`,
      play: cad.list.concat(shift(ph.list, at)), alt: {label: 'Phrase only', play: ph.list}, parts: ph.marks.map((m, i) => part(m, i, at)), cparts: ph.marks.map((m, i) => part(m, i, 0)),
      choices: opts.map(x => ({id: x.id, label: x.id, sub: x.names, play: melTL(x.pitches, durs, o.vel).list, semis: x.semis})), answer: a.id,
      explain: `${a.id} = ${a.names} in ${T.keyName(key)}. ${melShape(ds, a.semis, key)}`, meta: {ds, semis: a.semis, pitches: a.pitches, durs, tonic, at}};
  }

  const EXERCISES = [
    {id: 'interval', name: 'Intervals', icon: '↕', blurb: 'The distance between two notes.', levels: IV_LEVELS, make: qInterval, start: true},
    {id: 'quality', name: 'Chord quality', icon: '△', blurb: 'Major, minor, diminished… the colour of one chord.', levels: Q_LEVELS, make: qQuality, start: true},
    {id: 'inversion', name: 'Inversions', icon: '⇅', blurb: 'Which chord note is at the bottom.', levels: INV_LEVELS, make: qInversion, start: true},
    {id: 'degree', name: 'Scale degrees', icon: '①', blurb: 'One note, heard against the key.', levels: DEG_LEVELS, make: qDegree},
    {id: 'roman', name: 'Roman numerals', icon: 'Ⅳ', blurb: 'Chords by their place in the key.', levels: ROM_LEVELS, make: qRoman},
    {id: 'cadence', name: 'Cadences', icon: '∥', blurb: 'How a phrase ends.', levels: CAD_LEVELS, make: qCadence},
    {id: 'pattern', name: 'Named progressions', icon: '∞', blurb: 'Loops and formulas everybody uses.', levels: PAT_LEVELS, make: qPattern},
    {id: 'melody', name: 'Melody dictation', icon: '♪', blurb: 'A short phrase, note by note.', levels: MEL_LEVELS, make: qMelody},
  ];
  const EX_BY_ID = Object.fromEntries(EXERCISES.map(x => [x.id, x]));
  const levelCount = id => (EX_BY_ID[id] ? EX_BY_ID[id].levels.length : 0);
  const clampLevel = (id, level) => Math.max(1, Math.min(levelCount(id) || 1, (typeof level === 'number' || typeof level === 'string' ? Math.round(+level) : 0) || 1));

  function makeQuestion(exId, level, key, rnd, opts) {
    const X = EX_BY_ID[exId] || EXERCISES[0], lv = clampLevel(X.id, level), L = X.levels[lv - 1];
    const o = {start: opts && opts.start === 'any' ? 'any' : 'tonic', vel: Math.max(1, Math.min(127, Math.round(opts && +opts.vel) || 100))};
    const k0 = quizKey(key && key.scale ? key : {root: (key && +key.root) || 0, scale: SCALE_BY_ID.major}), r = rnd || earRng(1);
    let q = X.make(L, k0, r, o);
    if (opts && opts.avoid != null && q.answer === String(opts.avoid) && q.choices.length > 1) q = X.make(L, k0, r, o);   // one retry: fewer immediate repeats
    /* practice and the daily mix: only = the answers that are open (the question is drawn again until its answer is one of them, and the
       other choices are left out); want = the answer to ask for. Both are best effort: a level that cannot give them asks what it has. */
    const only = opts && Array.isArray(opts.only) && opts.only.length >= 2 ? new Set(opts.only.map(String)) : null, want = opts && opts.want != null ? String(opts.want) : null;
    if (only || want != null) {
      const fits = (x, w) => (!only || only.has(x.answer)) && (w == null || x.answer === w);
      let got = fits(q, want) ? q : null;
      for (let g = 0; g < 120 && !got; g++) { const x = X.make(L, k0, r, o); if (fits(x, want)) got = x; else if (fits(x, null)) q = x; }
      for (let g = 0; g < 200 && !got && only && !fits(q, null); g++) { const x = X.make(L, k0, r, o); if (fits(x, null)) q = x; }
      q = got || q;
      if (only && only.has(q.answer)) { const ch = q.choices.filter(c => only.has(c.id)); if (ch.length >= 2 && ch.length < q.choices.length) { q.choices = ch; q.partial = true; } }
    }
    const k = q.key || k0;
    return Object.assign(q, {ex: X.id, level: lv, levelName: L.name, key: {root: k.root, scale: k.scale.id}, keyName: T.keyName(k), ref: refs(k, o.vel)});
  }
  function check(q, choiceId) {
    const id = String(choiceId), c = q.choices.find(x => x.id === id), a = q.choices.find(x => x.id === q.answer);
    return {correct: !!c && id === q.answer, answer: q.answer, answerLabel: a ? a.label : q.answer, choice: c ? id : null, choiceLabel: c ? c.label : null, explain: q.explain};
  }

  /* ---------------------------------------------------------------- the score sheet (plain JSON, kept by the page outside the Set) */
  const WINDOW = 10, PASS = 9;   // auto level: 9 right out of the last 10 at a level moves up
  const newStat = () => ({level: 1, n: 0, ok: 0, streak: 0, best: 0, last: [], levels: {}});
  const newProgress = () => ({v: 1, score: 0, n: 0, ok: 0, streak: 0, best: 0, ex: Object.fromEntries(EXERCISES.map(x => [x.id, newStat()]))});
  const int = (x, lo, hi) => { x = typeof x === 'number' || typeof x === 'string' ? Math.round(+x) : NaN; return Number.isFinite(x) ? Math.max(lo, Math.min(hi == null ? 1e9 : hi, x)) : lo; };
  // whatever was stored (older, damaged, hand-edited, null) → a valid sheet
  function sanitize(p) {
    const out = newProgress(); if (!p || typeof p !== 'object') return out;
    out.n = int(p.n, 0); out.ok = int(p.ok, 0, out.n); out.score = int(p.score, 0); out.best = int(p.best, 0); out.streak = int(p.streak, 0, out.best);
    EXERCISES.forEach(x => { const s = p.ex && typeof p.ex === 'object' ? p.ex[x.id] : null, t = out.ex[x.id]; if (!s || typeof s !== 'object') return;
      t.level = clampLevel(x.id, s.level); t.n = int(s.n, 0); t.ok = int(s.ok, 0, t.n); t.best = int(s.best, 0); t.streak = int(s.streak, 0, t.best);
      t.last = Array.isArray(s.last) ? s.last.slice(-WINDOW).map(v => (v ? 1 : 0)) : [];
      if (s.levels && typeof s.levels === 'object') for (let l = 1; l <= x.levels.length; l++) { const e = s.levels[l]; if (e && typeof e === 'object') { const n = int(e.n, 0); t.levels[l] = {n, ok: int(e.ok, 0, n)}; } } });
    return out;
  }
  /* One answer. opts: {auto: move up a level after PASS right out of the last WINDOW}. → {progress, levelUp: new level | 0, points} */
  function record(p, exId, level, correct, opts) {
    p = p && p.ex ? p : sanitize(p); const X = EX_BY_ID[exId]; if (!X) return {progress: p, levelUp: 0, points: 0};
    const s = p.ex[exId] || (p.ex[exId] = newStat()), lv = clampLevel(exId, level), e = s.levels[lv] || (s.levels[lv] = {n: 0, ok: 0}), points = correct ? 10 * lv : 0;
    p.n++; s.n++; e.n++; s.last.push(correct ? 1 : 0); if (s.last.length > WINDOW) s.last.shift();
    if (correct) { p.ok++; s.ok++; e.ok++; p.score += points; p.streak++; s.streak++; p.best = Math.max(p.best, p.streak); s.best = Math.max(s.best, s.streak); } else { p.streak = 0; s.streak = 0; }
    let levelUp = 0;
    if (opts && opts.auto && lv === s.level && lv < X.levels.length && s.last.length >= WINDOW && s.last.reduce((a, b) => a + b, 0) >= PASS) { s.level = lv + 1; s.last = []; levelUp = s.level; }
    return {progress: p, levelUp, points};
  }
  const setLevel = (p, exId, level) => { if (p.ex[exId]) { const l = clampLevel(exId, level); if (l !== p.ex[exId].level) { p.ex[exId].level = l; p.ex[exId].last = []; } } return p; };
  const accuracy = s => (s && s.n ? Math.round(100 * s.ok / s.n) : null);


  /* ---------------------------------------------------------------- lessons: Learn → Practice → Test
     Everything a lesson card shows is data here plus pure functions; the page only draws it and plays the timelines.
       lesson(exercise, level, key, opts) → {ex, level, levelName, name, key, keyName, what: [sentence], listen: [sentence], focus,
           variants?: [{id, label}], variant, items: [item], pairs: [pair], pair?: pair, extras: [{id, label, play}],
           examples: [{label, sub, play, parts}], ref: {tonic, cadence}, steps: [id] | null}
         opts = {vel, variant: one of variants (direction of an interval, block / broken chord, chord type of an inversion),
                 pair: [idA, idB] → .pair is that comparison (Review this)}
         item = {id (the answer id of the quiz), label, sub, notes, words, text, play, cmp, ctx?: {label, play}, pull?: {label, play},
                 alts?: [{label, play}], aids?: [{title, at, dir}], meta}
         pair = {a, b, label, tip, play (A, a rest, then B), at (the beat B starts on)}
       songExamples(exercise, level, items, opts) → [{id, label, from, to, bars}] : where the section being edited contains an answer of this lesson
       reviewOf(question, choiceId) → {ex, level, key, pair, variant}: the lesson card for a missed question
     The study sheet (plain JSON, kept beside the score sheet and never mixed with it):
       newStudy() / sanitizeStudy(stored) → {v, seen: {ex: {level: 1}}, items: {ex: {answerId: [asked, missed]}}, conf: {ex: {'answer>chosen': n}},
           prac: {ex: {level: {open, last: [0|1]}}}, daily: {day, n, ok, days}, path?: see "one at a time" below}
       isSeen / markSeen — a level opens on its lesson the first time; noteItem — per-answer misses; pracState / practise — practice window and
       the step-by-step unlocking inside a level (practice only: the test always asks the whole level); mixPool / dailyMix — the daily mix.
     drone(key, beats, vel) / withDrone(timeline, key, vel) — tonic + 5th, soft, as ordinary timeline notes (every note has its own end). */
  const DIR_LABEL = {up: 'Rising', down: 'Falling', harm: 'Together'};
  const IV_WORDS = {1: 'tight, biting', 2: 'a plain step, neutral', 3: 'soft, a little sad', 4: 'bright, sweet', 5: 'open, firm, like a call', 6: 'restless, unstable', 7: 'hollow, strong, at rest',
    8: 'wide and aching', 9: 'warm, wide, sweet', 10: 'bluesy, unfinished', 11: 'sharp, reaching for the octave', 12: 'the same note again, an octave away: pure and empty'};
  /* Memory aids: well-known tunes that open with the interval. Titles only. Unless `at` says otherwise it is the first two notes of the tune.
     Kept to the ones that are certain; each row names its interval twice (label and half steps) so that a test can check the table. */
  const AIDS = [
    {iv: 'm2', semi: 1, dir: 'up', title: 'Jaws (film theme)'},
    {iv: 'M2', semi: 2, dir: 'up', title: 'Frère Jacques'}, {iv: 'M2', semi: 2, dir: 'up', title: 'Silent Night'},
    {iv: 'M2', semi: 2, dir: 'up', title: 'Happy Birthday', at: 'the first step up, from the second note to the third (the first two notes are the same)'},
    {iv: 'm3', semi: 3, dir: 'up', title: 'Greensleeves'}, {iv: 'm3', semi: 3, dir: 'up', title: 'Smoke on the Water (the riff)'},
    {iv: 'M3', semi: 4, dir: 'up', title: 'When the Saints Go Marching In'}, {iv: 'M3', semi: 4, dir: 'up', title: 'Kumbaya'},
    {iv: 'P4', semi: 5, dir: 'up', title: 'Here Comes the Bride (Bridal Chorus)'}, {iv: 'P4', semi: 5, dir: 'up', title: 'Amazing Grace'}, {iv: 'P4', semi: 5, dir: 'up', title: 'Auld Lang Syne'},
    {iv: 'TT', semi: 6, dir: 'up', title: 'Maria (West Side Story)'}, {iv: 'TT', semi: 6, dir: 'up', title: 'The Simpsons (theme)', at: 'from the first sung note to the third'},
    {iv: 'P5', semi: 7, dir: 'up', title: 'Twinkle, Twinkle, Little Star', at: 'the first leap, from the second note to the third (the first two notes are the same)'},
    {iv: 'm6', semi: 8, dir: 'up', title: 'The Entertainer', at: 'the leap after the two pickup notes (third note to fourth)'},
    {iv: 'M6', semi: 9, dir: 'up', title: 'My Bonnie Lies Over the Ocean'}, {iv: 'M6', semi: 9, dir: 'up', title: 'The NBC chimes'},
    {iv: 'm7', semi: 10, dir: 'up', title: 'Somewhere (West Side Story)'}, {iv: 'm7', semi: 10, dir: 'up', title: 'Star Trek (original series theme)'},
    {iv: 'P8', semi: 12, dir: 'up', title: 'Somewhere Over the Rainbow'},
    {iv: 'm2', semi: 1, dir: 'down', title: 'Für Elise'}, {iv: 'm2', semi: 1, dir: 'down', title: 'Joy to the World'},
    {iv: 'M2', semi: 2, dir: 'down', title: 'Mary Had a Little Lamb'}, {iv: 'M2', semi: 2, dir: 'down', title: 'Three Blind Mice'},
    {iv: 'm3', semi: 3, dir: 'down', title: 'Hey Jude'},
    {iv: 'M3', semi: 4, dir: 'down', title: 'Swing Low, Sweet Chariot'}, {iv: 'M3', semi: 4, dir: 'down', title: 'Summertime'},
    {iv: 'P4', semi: 5, dir: 'down', title: 'Eine kleine Nachtmusik'},
    {iv: 'P5', semi: 7, dir: 'down', title: 'The Flintstones (theme)'},
  ];
  const Q_WORDS = {maj: 'bright, settled', m: 'darker, just as settled', dim: 'tense, cramped', aug: 'floating, dreamlike, unresolved', sus2: 'open, airy', sus4: 'open, waiting for the 3rd',
    maj7: 'lush, dreamy', 7: 'bluesy, wants to move on', m7: 'mellow, soft', m7b5: 'dark, uneasy', dim7: 'eerie, tense all the way through', add9: 'major with a sparkle on top', maj9: 'lush and wide',
    9: 'funky, a bright dominant', m9: 'smooth, deep', '7b9': 'dark, dramatic dominant', '7#9': 'gritty, crunchy dominant', 'maj7#11': 'bright, floating', m11: 'wide, modern, mellow', 13: 'rich, full dominant'};
  const INV_WORDS = ['solid, grounded', 'lighter, leaning forward', 'hovering, wants to settle', 'restless: the bass wants to step down'];
  const DEG_WORDS = ['home, completely at rest', 'dark: leans hard down to 1', 'one step above home: falls to 1', 'the minor colour', 'stable, bright', 'restless: leans down to the 3rd', 'as far from home as it gets: pushes up to 5',
    'stable, strong, open', 'dark: leans down to 5', 'gentle: tends to fall to 5', 'relaxed, bluesy: no pull upwards', 'pulls hard up to 1'];
  const DEG_WORDS_MODE = {major: {3: 'bluesy, dark: leans down to 2', 10: 'bluesy: relaxed, falls to 6'}, minor: {3: 'stable: the colour of the minor home chord', 4: 'a bright surprise in a minor key', 10: 'a whole step under home: calm, no strong pull'}};
  // where a note leans: semitones above the tonic → the semitone it resolves to (12 = the tonic above)
  const PULL = {major: {1: 0, 2: 0, 3: 2, 5: 4, 6: 7, 8: 7, 9: 7, 10: 9, 11: 12}, minor: {1: 0, 2: 0, 5: 3, 6: 7, 8: 7, 11: 12}};
  const ROM_WORDS = {I: 'home', ii: 'gentle, moves away (minor chord)', iii: 'a paler shade of home (minor chord)', IV: 'away from home: a bright lift', V: 'tension: wants to go home', vi: 'the sad side of home (minor chord)', viio: 'narrow and tense: wants home',
    i: 'home (minor)', iio: 'dark and tense: leads to V', bIII: 'bright relief: the relative major', iv: 'away from home, dark', v: 'a soft dominant with no pull', bVI: 'broad and dark', bVII: 'bright, one step below home'};
  const CHROM_WORDS = {major: ['brightens and pushes to V', 'a sudden shadow that pulls to vi', 'a lift that pulls to ii', 'home turns bluesy and falls to IV', 'IV turns dark: bittersweet', 'a broad, cinematic surprise', 'rock colour, a whole step below home', 'bold and bluesy'],
    minor: ['home turns major and falls to iv', 'a bright push into ♭VI', 'tense: pushes to V', 'dark and dramatic, a half step above home', 'a bright Dorian colour in minor']};
  const CAD_WORDS = {authentic: 'a full stop: finished', half: 'a comma: open, waiting', plagal: 'a soft landing', deceptive: 'a twist: home was promised, something else came', modal: 'home without the usual pull: rock and folk colour'};
  const PAT_WORDS = {axis: 'an endless loop that never lands', doowop: 'sweet, old-fashioned, turns round on V', iiVI: 'smooth: falls home in 5ths', canon: 'stately: the bass falls and climbs', turnaround: 'jazzy: circles back to the start',
    royalroad: 'bittersweet, always moving', mixo: 'rock swagger, no leading tone', andalusian: 'a stepwise fall onto V: Spanish colour', aeolian: 'a heroic climb into home', iiVi: 'dark and tense, then home', backdoor: 'a soft side entrance to home', blues: 'twelve bars in three lines'};
  const LESSON = {
    interval: {what: ['An interval is the distance between two notes. It is counted in half steps, and every size has a name and a sound of its own.',
        'Every melody is a chain of intervals and every chord is a stack of them, so knowing them by ear is the first step towards playing what you hear.'],
      listen: ['Character first, name second: is it tight or wide, calm or tense, bright or dark?', 'Sing or hum the two notes back. If you can sing it, you have heard it.',
        'From the key note, the second note is also a step of the scale: a major 3rd up lands on 3, a perfect 5th on 5. Each card shows that step.'],
      levels: ['Five landmarks: the whole step, the major 3rd, the 4th, the 5th and the octave. Everything else is measured against these.',
        'Eight intervals. New here: the minor 3rd, the major 6th and the major 7th.', 'All twelve. New: the minor 2nd, the tritone, the minor 6th and the minor 7th. Compare each one with its neighbour.',
        'The same twelve, falling. A falling interval feels different from a rising one: learn each again from its top note.', 'Both notes at once. There is no melody to follow now: listen for how smoothly or roughly the two notes blend.',
        'Rising, falling and together, mixed. The buttons over the cards switch the direction.']},
    quality: {what: ['The quality of a chord is its colour: which intervals are stacked on the root. The root can be any note; the colour stays the same.',
        'Major and minor triads differ by one note, the 3rd. Every other chord here changes or adds one note at a time.'],
      listen: ['First impression: bright or dark, at rest or wanting to move?', 'Then hear it one note at a time and follow the single note that makes the difference: the 3rd, the 5th or the 7th.', 'Sing the root, then the 3rd. Major or minor is decided right there.'],
      levels: ['Two colours: major (bright) and minor (darker). Only the middle note, the 3rd, is different.', 'Two more triads. Diminished: a minor triad with a lowered 5th, cramped and tense. Augmented: a major triad with a raised 5th, floating.',
        'Sus chords have no 3rd: a 2nd or a 4th takes its place, so they are neither major nor minor.', 'Seventh chords: a triad with one more 3rd on top. Listen for the top note against the root.',
        'Triads and sevenths together. Decide first: three notes or four? Then the colour.', 'Seventh chords with more notes on top: 9ths, 11ths, 13ths. Find the seventh chord underneath, then the extra colour.',
        'The same chords with any chord note at the bottom. The colour stays and the weight shifts: listen through the bass to the whole sound.']},
    inversion: {what: ['An inversion is the same chord with another of its notes at the bottom. Root position has the root lowest, the 1st inversion the 3rd, the 2nd inversion the 5th; a seventh chord also has a 3rd inversion, with the 7th lowest.',
        'The notes are the same, so the colour is the same. What changes is how firmly the chord stands.'],
      listen: ['Listen to the lowest note and ask which note of the chord it is.', 'Root position is grounded. The 1st inversion is lighter and wants to move on. The 2nd inversion hovers, as if the bass still had to settle.',
        'Sing the lowest note, then sing the root of the chord. If they are the same note, it is root position.'],
      levels: ['One chord, the major triad, in its three positions.', 'Major and minor triads. Name the position, not the colour.',
        'Seventh chords have four positions. In an inversion two chord notes sit a step apart: that close pair is the 7th next to the root.', 'Triads and seventh chords, mixed.']},
    degree: {what: ['Every note of a key has a job. The tonic (1) is home; each other note sits at its own distance from home and leans towards it in its own way.',
        'This is the most useful listening skill there is: when you can tell which step of the key a note is, you can name melodies and bass lines in any key.'],
      listen: ['Hear the key first: press ♪ Cadence, or turn on the drone so that home keeps sounding under everything.',
        {major: '1, 3 and 5 are stable: they can stay. The others lean: 7 up to 1, 4 down to 3, 2 down to 1, 6 down to 5. The button under a card plays the note and where it goes.',
          minor: '1, ♭3 and 5 are stable: they can stay. The others lean: 2 down to 1, 4 down to ♭3, ♭6 down to 5. The button under a card plays the note and where it goes.'},
        'Sing the note, then sing step by step to 1. Count the steps and you have the answer.'],
      levels: [{major: 'The three stable notes, the ones of the home chord: 1 (home), 3 (its colour) and 5 (the anchor above).', minor: 'The three stable notes, the ones of the home chord: 1 (home), ♭3 (its colour) and 5 (the anchor above).'},
        {major: 'Add 2 and 4, the notes in between. Both are restless: 2 falls to 1, 4 falls to 3.', minor: 'Add 2 and 4, the notes in between. Both are restless: 2 falls to 1, 4 falls to ♭3.'},
        {major: 'Add 6 and 7. 6 leans down to 5; 7, the leading tone, pulls up to 1.', minor: 'Add ♭6 and ♭7. ♭6 leans down to 5; ♭7 sits a whole step under home and has no strong pull.'},
        'The same seven notes in other octaves. A note keeps its job in every octave.', 'All twelve notes. Each of the five notes outside the key sits a half step from a note of the key and leans on it.']},
    roman: {what: ['A Roman numeral names a chord by the step of the key it is built on: I on the 1st note, IV on the 4th, V on the 5th. Capitals are major chords, small letters minor.',
        'The numerals are the same in every key, so a progression learnt once is learnt in all twelve.'],
      listen: ['Follow the bass: the lowest note is the root of each chord, and its step in the key is the numeral.', 'Then the job: the tonic chord is home, IV moves away, V is tension that wants to go home.',
        'Every chord here can be heard alone and inside a short progression that starts at home.'],
      levels: [{major: 'Three chords: I (home), IV (away) and V (wants home).', minor: 'Three chords: i (home), iv (away) and the major V (wants home).'},
        {major: 'Add the two common minor chords: ii, a neighbour of IV, and vi, a neighbour of I.', minor: 'Add ♭VI and ♭VII, the two major chords just below home.'},
        {major: 'Every chord of the key. New: iii and the diminished vii°.', minor: 'Every chord of the key. New: ii°, ♭III and the minor v.'},
        'Now all four chords of a progression at once. Sing the bass line, then name each step.',
        'Chords from outside the key: secondary dominants (the V of another chord) and chords borrowed from the parallel key. Each is easiest to hear by where it goes next.',
        'Whole progressions with one chord from outside the key. Find the chord that sounds "outside", then check where it resolves.']},
    cadence: {what: ['A cadence is the way a phrase ends: its last two chords. It works like punctuation.',
        'Authentic (V → I) is a full stop. Half (ending on V) is a comma. Plagal (IV → I) closes softly. Deceptive (V → vi) promises home and turns away. A modal cadence comes home without a leading tone.'],
      listen: ['Only the ending counts. Ask of the last chord: is this home, or not?', 'If it is home: did it arrive with a strong pull (authentic), softly from IV (plagal), or from a whole step below (modal)?',
        'If it is not home: does it hang on the dominant (half), or did it land somewhere unexpected (deceptive)?'],
      levels: ['Two endings: closed (authentic, V → I) and open (half, a stop on V).', 'Add the plagal cadence: IV → I, home without the pull of V.',
        'Add the deceptive cadence: the same build-up as the authentic one, but the last chord is not the tonic.', 'Add modal cadences such as ♭VII → I: home is reached, but no chord holds the leading tone.']},
    pattern: {what: ['Some chord progressions are used so often that they have names. Knowing them by ear means recognising a whole phrase at once instead of chord by chord.',
        'They are the same progressions that 📖 Analyse finds in your song.'],
      listen: ['Follow the bass line first. Each progression has its own shape: falling by step, falling in 5ths, or going round in a loop.', 'Then ask whether it comes to rest on the tonic or keeps turning.'],
      levels: ['Three to start with: the four-chord pop loop (axis), the 50s progression and ii–V–I.', 'More major-key classics: the Canon, the jazz turnaround, the Royal Road and the Mixolydian rock close.',
        'Minor keys, borrowed chords and the 12-bar blues.', 'All of them, in major and minor.']},
    melody: {what: ['Melody dictation is hearing a short phrase and knowing its notes: which steps of the key they are, in order.',
        'It joins the two skills before it: the place of a note in the key (scale degrees) and the distance from one note to the next (intervals). It is what playing a tune by ear is made of.'],
      listen: ['Hear the key first: the cadence puts home in your ear. The first note of the phrase is always given.', 'Follow the shape: does the line go up or down, by step or by leap? Most melodies move mostly by step.',
        'Sing the phrase back before you answer. Then name each note by its step of the key, or find it on your keyboard.'],
      levels: ['Three notes that start on 1 and move by step: up to 2 and 3, or down to 7 and 6 below the key note. Only the direction has to be heard.',
        'Four or five notes among the first five of the scale, starting on 1, 3 or 5. Mostly steps; now and then a skip of a 3rd, as between the notes of the home chord.',
        'The whole major scale, from 5 below the key note to the key note above, with leaps up to a 5th. After a leap the line usually steps back.',
        'The same in a minor key: listen for ♭3, ♭6 and ♭7. Under the key note sits ♭7, a whole step below it.',
        'Seven or eight notes with long and short notes mixed, in major or in minor. Only the notes are asked for, not the rhythm: hear it in two halves.']},
  };
  // pairs that are easy to confuse: [answer id, answer id, what tells them apart]; roman pairs are written as numerals (R) or as indexes of CHROM (C)
  const PAIRS = {
    interval: [['3', '4', 'One half step apart. The minor 3rd is the darker one; the major 3rd is the bottom of a major chord.'], ['5', '7', 'Both are open. The 5th is wider and rests; the 4th sounds like a call that wants an answer.'],
      ['8', '9', 'The major 6th is warm; the minor 6th, one half step smaller, aches.'], ['10', '11', 'The minor 7th is relaxed and bluesy; the major 7th is sharp and almost an octave.'],
      ['1', '2', 'Half step or whole step: the half step grinds, the whole step is the plain step of a scale.'], ['5', '6', 'The tritone is a 4th pushed one half step wider, and all the calm is gone.'],
      ['6', '7', 'The 5th rests; the tritone, one half step smaller, cannot.'], ['4', '5', 'The 3rd is sweet; the 4th is hollow.'], ['9', '10', 'The 6th is sweet; the minor 7th leans forward.'],
      ['11', '12', 'The octave is pure; the major 7th falls just short of it.'], ['2', '4', 'A step or a skip.']],
    quality: [['maj', 'm', 'Only the 3rd differs: major has it a half step higher.'], ['maj', 'aug', 'Only the 5th differs. Raise it and the major chord starts to float.'], ['m', 'dim', 'Only the 5th differs. Lower it and the minor chord tightens.'],
      ['sus2', 'sus4', 'The 2nd sits low and open; the 4th sits high and wants to fall to the 3rd.'], ['maj', 'sus4', 'The 3rd pushed up a half step: the chord stops being major and waits.'],
      ['maj7', '7', 'Only the top note differs. The major 7th is dreamy; the dominant 7th wants to move on.'], ['7', 'm7', 'Only the 3rd differs: bright and restless, or mellow.'],
      ['m7', 'm7b5', 'Only the 5th differs. Lowered, it makes the chord darker and less sure of itself.'], ['m7b5', 'dim7', 'Only the 7th differs. The diminished 7th is tense all the way through.'],
      ['maj', 'maj7', 'Three notes or four: the 7th adds a soft glow.'], ['m', 'm7', 'Three notes or four: the 7th softens the minor chord.'], ['dim', 'm7b5', 'Three notes or four over the same tense triad.'],
      ['maj9', '9', 'Only the 7th differs: lush, or funky and restless.'], ['7b9', '7#9', 'Two altered dominants: the ♭9 is dark, the ♯9 is gritty.'], ['add9', 'maj9', 'The same 9th on top, without or with the 7th.'], ['9', '13', 'The 13th adds one more sweet note on top.']],
    inversion: [['0', '1', 'The root or the 3rd in the bass: grounded, or lighter and leaning forward.'], ['1', '2', 'The 3rd or the 5th in the bass. The 2nd inversion hovers; the 1st moves.'],
      ['0', '2', 'The root or the 5th in the bass. Both sound open at the bottom; only root position feels finished.'], ['2', '3', 'The 5th or the 7th in the bass. The 7th in the bass wants to step down.']],
    degree: [['4', '3', '3 or ♭3: the one note that decides between major and minor.'], ['11', '10', '7 or ♭7: the leading tone pulls up to 1; the lowered 7th does not.'], ['5', '7', '4 or 5: 5 can stay; 4 wants to fall.'],
      ['9', '8', '6 or ♭6: both lean down to 5, the ♭6 much harder.'], ['2', '1', '2 or ♭2: both fall to 1; the ♭2 is only a half step away from it.'], ['0', '7', '1 or 5: both are stable. 1 is home; 5 is the anchor above it.'],
      ['0', '4', '1 or 3: both belong to the home chord. Only 1 feels finished.', 'major'], ['4', '7', '3 or 5: both are stable. Sing down to 1 and count the steps.', 'major'], ['2', '5', '2 or 4: 2 falls to 1, 4 falls to the 3rd.'],
      ['6', '7', '♯4 or 5: the ♯4 is a half step under 5 and pushes into it.'], ['0', '3', '1 or ♭3: both belong to the minor home chord. Only 1 feels finished.', 'minor'], ['3', '7', '♭3 or 5: both are stable. Sing down to 1 and count the steps.', 'minor'],
      ['2', '3', '2 or ♭3: only a half step apart. 2 leans down to 1; ♭3 can stay.', 'minor'], ['8', '10', '♭6 or ♭7: ♭6 leans down to 5; ♭7 sits calmly a whole step under home.', 'minor']],
    cadence: [['authentic', 'plagal', 'Both come home. The authentic cadence arrives from V with a strong pull; the plagal one arrives from IV, softly.'], ['half', 'deceptive', 'Neither ends at home. The half cadence stops on V and waits; the deceptive one leaves V and lands somewhere unexpected.'],
      ['authentic', 'deceptive', 'The same build-up with two endings: home, or the detour.'], ['authentic', 'half', 'Closed or open: does the last chord feel like home?'],
      ['authentic', 'modal', 'Both come home. The modal cadence has no leading tone, so the pull is missing.'], ['plagal', 'modal', 'Two soft ways home: from IV, or from a whole step below.']],
    pattern: [['axis', 'doowop', 'The same four chords in another order. The 50s progression ends on V and turns round; the axis loop ends on IV.'], ['doowop', 'turnaround', 'One chord apart: the turnaround has ii where the 50s progression has IV.'],
      ['iiVI', 'turnaround', 'The turnaround ends with a ii–V that leads back to I.'], ['axis', 'canon', 'Both start I–V–vi. The Canon goes on to iii; the axis loop goes to IV.'], ['axis', 'royalroad', 'Two loops: the axis starts at home; the Royal Road starts on IV and never touches I.'],
      ['andalusian', 'aeolian', 'The Andalusian cadence falls by step onto V; the Aeolian cadence climbs by step into i.'], ['iiVi', 'andalusian', 'Two ways to the dominant in minor: through ii°, or down the scale.'], ['mixo', 'backdoor', 'Both reach I without V: through ♭VII and IV, or through iv and ♭VII7.']],
    roman: {R: [['IV', 'V', 'Neighbours in the bass. IV moves away from home; V pulls back to it.'], ['ii', 'IV', 'They share two notes and do the same job. ii is the minor one, with the bass a 3rd lower.'], ['vi', 'I', 'They share two notes. vi is the minor chord: home seen from its sad side.'],
        ['iii', 'V', 'They share two notes. V pulls home; iii only drifts.'], ['V', 'viio', 'Both want to go home. vii° is the narrow, tense one.'], ['ii', 'vi', 'Two minor chords: ii leads on to V; vi sits close to home.'],
        ['iv', 'V', 'Neighbours in the bass. iv is dark and moves away; the major V pulls home.'], ['bVI', 'iv', 'They share two notes. ♭VI is the major one.'], ['bVII', 'bVI', 'Two major chords below home, a whole step apart.'],
        ['v', 'V', 'The minor v drifts; the major V has the leading tone and pulls home.'], ['bIII', 'i', 'They share two notes. ♭III is the major one: the relative major.'], ['iio', 'iv', 'They share two notes. ii° is the tense one.']],
      C: {major: [[0, 1, 'Two secondary dominants: one pushes to V, the other to vi.'], [2, 1, 'Two secondary dominants: one pulls to ii, the other to vi.'], [0, 3, 'V7/V brightens towards V; V7/IV is the home chord itself with a ♭7, falling to IV.'],
          [4, 5, 'Two chords borrowed from the minor key: the dark iv, and the broad ♭VI.'], [5, 6, 'Two borrowed major chords, a whole step apart, both below home.'], [6, 7, '♭VII sits just below home; ♭III sits a minor 3rd above it.']],
        minor: [[0, 2, 'Two secondary dominants: one falls to iv, the other pushes to V.'], [1, 2, 'Two secondary dominants: one leads to ♭VI, the other to V.'], [3, 4, 'The Neapolitan is dark, a half step above home; the major IV is bright.']]}},
  };
  const modeText = (x, minor) => (x && typeof x === 'object' && !Array.isArray(x) ? (minor ? x.minor : x.major) : x);
  const chordTones = (ch, key) => chordIv(ch).map(i => T.toneName(ch, ch.root + i, key)).join(' ');
  const rnLabel = (tok, key) => roman(parseRoman(tok, key), key);

  function lsInterval(L, k, o) {
    const dir = L.dir.includes(o.variant) ? o.variant : L.dir[0], start = pitchIn(k.root, 55);
    return {variants: L.dir.length > 1 ? L.dir.map(d => ({id: d, label: DIR_LABEL[d]})) : null, variant: dir,
      items: L.set.map(s => { const other = start + (dir === 'down' ? -s : s), dg = DEG12[mod12(other - start)], play = intervalTL(start, s, dir, o.vel);
        return {id: String(s), label: IV_NAMES[s][1], sub: IV_NAMES[s][0], notes: N(start, k) + (dir === 'harm' ? ' + ' : dir === 'up' ? ' ↗ ' : ' ↘ ') + N(other, k), deg: '1 ' + (dir === 'down' ? '↘' : '↗') + ' ' + dg,
          words: IV_WORDS[s], text: `${s} half step${s > 1 ? 's' : ''}. ${IV_TEXT[s]}`, play, cmp: play, aids: AIDS.filter(a => a.semi === s && (dir === 'harm' || a.dir === dir)).map(a => ({title: a.title, at: a.at || 'the first two notes', dir: a.dir})), meta: {semi: s, dir, start}}; })};
  }
  function lsQuality(L, k, o) {
    const vs = [{id: 'block', label: 'Together'}, {id: 'broken', label: 'One note at a time'}].concat(L.inv ? [{id: 'inv1', label: '1st inversion'}, {id: 'inv2', label: '2nd inversion'}] : []);
    const v = vs.some(x => x.id === o.variant) ? o.variant : 'block', inv = v === 'inv1' ? 1 : v === 'inv2' ? 2 : 0;
    return {variants: vs, variant: v, items: L.set.map(id => { const ch = makeChord(k.root, id), notes = blockNotes(ch, Math.min(inv, chordIv(ch).length - 1)), play = v === 'broken' ? broken(notes, o.vel) : seq([{notes, d: 3}], o.vel).list;
      return {id, label: TYPE_BY_ID[id].name, sub: chordNameX(ch, k), notes: chordTones(ch, k), formula: chordIv(ch).map(i => intervalLabelIn(typeOf(ch), i)).join(' '), words: Q_WORDS[id] || '', text: famText(ch),
        play, cmp: play, meta: {root: ch.root, t: id, inv, notes}}; })};
  }
  function lsInversion(L, k, o) {
    const t = L.set.includes(o.variant) ? o.variant : L.set[0], ch = makeChord(k.root, t), n = chordIv(ch).length;
    return {variants: L.set.length > 1 ? L.set.map(id => ({id, label: TYPE_BY_ID[id].name + ' (' + chordNameX(makeChord(k.root, id), k) + ')'})) : null, variant: t,
      items: INV_LABEL.slice(0, n).map((lab, i) => { const notes = blockNotes(ch, i), play = seq([{notes, d: 3}], o.vel).list;
        return {id: String(i), label: lab, sub: INV_TONE[i] + ' lowest', notes: notes.map(p => toneName(ch, p, k)).join(' '), words: INV_WORDS[i], text: `${chordNameX(ch, k)} with ${toneName(ch, notes[0], k)}, its ${INV_TONE[i]}, at the bottom.`,
          play, cmp: play, ctx: {label: 'One note at a time', play: broken(notes, o.vel)}, meta: {root: ch.root, t, inv: i, notes}}; })};
  }
  function lsDegree(L, k, o) {
    const minor = isMinor(k), mode = minor ? 'minor' : 'major', set = L.chrom ? ALL12.map(x => x - 1) : L.deg.map(d => k.scale.iv[d]), tonic = pitchIn(k.root, 55), tri = blockNotes(makeChord(k.root, minor ? 'm' : 'maj'), 0);
    const one = (s, d) => ({notes: [tonic + s], d}), row = set.slice().sort((a, b) => a - b);
    return {variants: null, variant: null, items: set.map(s => { const to = PULL[mode][s], play = seq([one(s, 2.5)], o.vel).list;
        return {id: String(s), label: DEG12[s], sub: N(k.root + s, k), notes: N(k.root + s, k) + ' in ' + T.keyName(k), words: (DEG_WORDS_MODE[mode][s] || DEG_WORDS[s]), text: cap(degText(s, k)) + (k.scale.iv.includes(s) ? '' : ' It is not in ' + T.keyName(k) + '.'),
          play, cmp: seq([{notes: tri, d: 1.5}, one(s, 2)], o.vel).list, pull: to == null ? null : {label: DEG12[s] + ' → ' + DEG12[to % 12], to: String(to % 12), play: seq([one(s, 1.5), one(to, 2.5)], o.vel).list}, meta: {semi: s, pitch: tonic + s}}; }),
      extras: [{id: 'row', label: 'All of them in a row, then home', play: seq(row.map(s => one(s, 1)).concat([one(row[row.length - 1] > 6 ? 12 : 0, 2)]), o.vel).list}]};
  }
  function lsRoman(L, k, o) {
    const mode = isMinor(k) ? 'minor' : 'major', mk = str => romans(str, k), I = mk(mode === 'minor' ? 'i' : 'I')[0];
    const item = (lab, ch, ctx, at, words) => ({id: lab, label: lab, sub: chordNameX(ch, k), notes: chordTones(ch, k), words, text: romanExplain(ctx, k, at, lab), play: seq([{notes: voiceProg([ch])[0], d: 2.5}], o.vel).list,
      cmp: progTL([I, ch], o.vel, 1.5, 2.5).list, ctx: {label: labelsOf(ctx, k).join(' – '), play: progTL(ctx, o.vel, 2, 3).list}, meta: {root: ch.root, t: ch.t}});
    let items, ex;
    if (L.chrom) {
      items = CHROM[mode].map((v, i) => { const chords = mk(v[0][0]), at = v[0][1]; return item(labelsOf(chords, k)[at], chords[at], chords, at, CHROM_WORDS[mode][i]); });
      ex = CHROM[mode].slice(0, 4).map(v => v[0][0]);
    } else {
      items = DIA[mode][L.pool].map((tok, i) => { const ch = parseRoman(tok, k), home = i === 0, ctx = home ? cadenceChords(k) : [I, ch, I]; return item(roman(ch, k), ch, ctx, home ? 0 : 1, ROM_WORDS[tok] || ''); });
      ex = mode === 'minor' ? ['i iv V i', 'i bVI bVII i', 'i bVII bVI V'] : ['I IV V I', 'I vi IV V', 'I ii V I'];
    }
    const examples = L.whole ? ex.map(s => { const chords = mk(s), labs = labelsOf(chords, k), tl = progTL(chords, o.vel, 2, 3);
      return {label: labs.join(' – '), sub: chords.map(c => chordNameX(c, k)).join(' – '), play: tl.list, parts: chords.map((c, i) => ({t: tl.marks[i].t, d: tl.marks[i].d, label: labs[i], name: chordNameX(c, k)}))}; }) : [];
    return {variants: null, variant: null, items, examples};
  }
  function lsCadence(L, k, o) {
    const tl = ch => progTL(ch, o.vel, 1.5, 3).list;
    return {variants: null, variant: null, items: L.set.map(id => { const ph = cadPhrases(id, k), cad = cadOf(ph[0], k), labs = labelsOf(ph[0], k), play = tl(ph[0]);
      return {id, label: CAD_LABEL[id][0], sub: CAD_LABEL[id][1], notes: labs.join(' – '), words: CAD_WORDS[id], text: cad.text, play, cmp: play,
        ctx: {label: 'Only the ending: ' + labs.slice(-2).join(' → '), play: tl(ph[0].slice(-2))}, alts: ph.slice(1).map(c => ({label: labelsOf(c, k).join(' – '), play: tl(c)})), meta: {chords: ph[0], cadence: cad.name}}; })};
  }
  function patternItem(id, k, vel) {
    const chords = T.patternChords(id, k), labs = patLabels(id, chords, k), found = T.matchPatterns(items(chords, k), {bar: 4, loop: false}).find(p => p.id === id);
    const play = progTL(chords, vel, chords.length > 5 ? 1 : 2, chords.length > 5 ? 2 : 3).list;
    return {id, label: PAT_SHORT[id] || (found ? found.name : id), sub: T.keyName(k), notes: labs.join(' – '), names: chords.map(c => chordNameX(c, k)).join(' – '), words: PAT_WORDS[id] || '', text: found ? found.text : '', play, cmp: play, meta: {chords, matched: !!found, key: {root: k.root, scale: k.scale.id}}};
  }
  function lsPattern(L, k, o) {
    const seen = new Set();
    return {variants: null, variant: null, items: L.set.filter(e => !seen.has(e[0]) && seen.add(e[0])).map(([id, mode]) => patternItem(id, quizKey(k, mode), o.vel))};
  }
  const LS = {interval: lsInterval, quality: lsQuality, inversion: lsInversion, degree: lsDegree, roman: lsRoman, cadence: lsCadence, pattern: lsPattern, melody: lsMelody};
  function pairOf(list, a, b, tip) {
    const A = list.find(i => i.id === String(a)), B = list.find(i => i.id === String(b));
    if (!A || !B || A === B) return null;
    return {a: A.id, b: B.id, label: A.label + ' / ' + B.label, tip: tip || `${A.label}: ${A.words}. ${B.label}: ${B.words}.`, play: join(A.cmp, B.cmp, 1), at: Math.ceil(total(A.cmp)) + 1};
  }
  function pairDefs(exId, L, k) {
    const mode = isMinor(k) ? 'minor' : 'major';
    if (exId !== 'roman') return (PAIRS[exId] || []).filter(p => !p[3] || p[3] === mode);
    if (L.chrom) { const lab = CHROM[mode].map(v => labelsOf(romans(v[0][0], k), k)[v[0][1]]); return PAIRS.roman.C[mode].map(p => [lab[p[0]], lab[p[1]], p[2]]); }
    return PAIRS.roman.R.map(p => [rnLabel(p[0], k), rnLabel(p[1], k), p[2]]);
  }
  const lessonKey = key => quizKey(key && key.scale ? (typeof key.scale === 'string' ? {root: +key.root || 0, scale: SCALE_BY_ID[key.scale] || SCALE_BY_ID.major, accidentals: key.accidentals} : key) : {root: (key && +key.root) || 0, scale: SCALE_BY_ID.major});
  const velOf = v => Math.max(1, Math.min(127, Math.round(+v) || 100));
  function lesson(exId, level, key, opts) {
    const X = EX_BY_ID[exId] || EXERCISES[0], lv = clampLevel(X.id, level), L = X.levels[lv - 1], D = LESSON[X.id], k0 = lessonKey(key);
    const o = {vel: velOf(opts && opts.vel), variant: opts && opts.variant != null ? String(opts.variant) : null}, body = LS[X.id](L, k0, o), ids = new Set(body.items.map(i => i.id));
    const k = body.key || k0, minor = isMinor(k);   // (a level of melody dictation has a mode of its own)
    const seenPair = new Set(), pairs = pairDefs(X.id, L, k).filter(p => ids.has(p[0]) && ids.has(p[1]) && !seenPair.has(p[0] + '|' + p[1]) && seenPair.add(p[0] + '|' + p[1])).map(p => pairOf(body.items, p[0], p[1], p[2])).filter(Boolean);
    let pair = null;
    if (opts && Array.isArray(opts.pair)) { const a = String(opts.pair[0]), b = String(opts.pair[1]); pair = pairs.find(p => (p.a === a && p.b === b) || (p.a === b && p.b === a)) || pairOf(body.items, a, b); }
    return Object.assign({ex: X.id, level: lv, levelName: L.name, name: X.name, key: {root: k.root, scale: k.scale.id}, keyName: T.keyName(k), what: D.what.slice(), listen: D.listen.map(s => modeText(s, minor)), focus: modeText(D.levels[lv - 1], minor),
      variants: body.variants || null, variant: body.variant || null, items: body.items, pairs, pair, extras: body.extras || [], examples: body.examples || [], ref: refs(k, o.vel), steps: stepOrder(X.id, lv, k)}, body.exTitle ? {exTitle: body.exTitle} : {});
  }
  // the lesson card for a question that was missed: the same level, the two answers that were confused, the way the question was played
  function reviewOf(q, choiceId) {
    const c = choiceId == null ? null : String(choiceId), m = q.meta || {};
    return {ex: q.ex, level: q.level, key: {root: q.key.root, scale: q.key.scale}, pair: c != null && c !== q.answer ? [q.answer, c] : null, variant: q.ex === 'interval' ? m.dir : q.ex === 'inversion' ? m.t : null};
  }
  /* Where the section being edited holds an answer of this lesson. items: [{ch, key, beats}] (the section, as Theory.view takes it); opts: {bar}.
     → [{id, label, from, to, bars: [first, last]}], at most one per answer; the page plays slots from … to. */
  function songExamples(exId, level, list, opts) {
    const X = EX_BY_ID[exId], out = [], n = (list || []).length, bar = (opts && +opts.bar) || 4;
    if (!X || !n) return out;
    const L = X.levels[clampLevel(exId, level) - 1], tk = T.view(list, {bar}), seen = new Set();
    const add = (id, label, from, to) => { if (seen.has(id) || from < 0 || to >= n || from > to) return; seen.add(id); out.push({id, label, from, to, bars: [tk[from].bar, tk[to].bar]}); };
    if (exId === 'cadence') T.cadences(list, {bar}).forEach((c, i) => { if (c && L.set.includes(c.type)) add(c.type, c.name, Math.max(0, i - 2), i); });
    else if (exId === 'pattern') { const want = new Set(L.set.map(e => e[0])); T.matchPatterns(list, {bar}).forEach(p => { if (want.has(p.id) && !p.wraps && p.from <= p.to) add(p.id, p.name, p.from, p.to); }); }
    else if (exId === 'roman') {
      list.forEach((it, i) => { const k = it.key; if (!k || !k.scale || !['major', 'minor'].includes(k.scale.id)) return;
        const mode = k.scale.id, labs = L.chrom ? CHROM[mode].map(v => labelsOf(romans(v[0][0], k), k)[v[0][1]]) : DIA[mode][L.pool].map(tok => rnLabel(tok, k));
        const lab = labelsOf(list.slice(i, i + 2).map(x => x.ch), k)[0];
        if (labs.includes(lab) && chordIv(it.ch).length <= 4) add(lab, lab + ' (' + chordNameX(it.ch, k) + ')', Math.max(0, i - 1), Math.min(n - 1, i + 1)); });
    } else if (exId === 'quality') list.forEach((it, i) => { const t = typeOf(it.ch); if (t && L.set.includes(t.id) && !it.ch.poly) add(t.id, t.name + ' (' + chordNameX(it.ch, it.key) + ')', i, i); });
    else if (exId === 'inversion') list.forEach((it, i) => { const t = typeOf(it.ch), iv = chordIv(it.ch).map(mod12); if (!t || !L.set.includes(t.id) || it.ch.poly) return;
      const inv = it.ch.bass == null ? 0 : iv.indexOf(mod12(it.ch.bass - it.ch.root)); if (inv >= 0 && inv < 4) add(String(inv), INV_LABEL[inv] + ' (' + chordNameX(it.ch, it.key) + ')', i, i); });
    return out.slice(0, 6);
  }

  /* ---------------------------------------------------------------- the drone: tonic and 5th under a lesson or a practice question
     Ordinary timeline notes, so every one of them carries its own end: nothing is ever held open. The page plays the drone in pieces of
     DRONE_LEN beats and strikes it again while it is on. Where a question plays the same pitch, the drone steps aside for that note. */
  const DRONE_LEN = 8;
  const dronePitches = key => { const t = pitchIn(+key.root || 0, 36); return [t, t + 7]; };
  const droneVel = vel => Math.max(12, Math.min(70, Math.round(velOf(vel) * 0.45)));
  const drone = (key, beats, vel) => dronePitches(key).map(p => [0, +(beats > 0 ? +beats : DRONE_LEN).toFixed(4), p, droneVel(vel)]);
  function withDrone(list, key, vel) {
    const end = +Math.max(1, total(list)).toFixed(4), v = droneVel(vel), out = (list || []).slice();
    dronePitches(key).forEach(p => {
      const busy = out.filter(e => e[2] === p).map(e => [e[0], e[0] + e[1]]).sort((a, b) => a[0] - b[0]); let t = 0;
      const put = (a, b) => { if (b - a >= 0.25) out.push([+a.toFixed(4), +(b - a).toFixed(4), p, v]); };
      busy.forEach(([a, b]) => { put(t, a); t = Math.max(t, b); });
      put(t, end);
    });
    return out;
  }

  /* ---------------------------------------------------------------- the study sheet */
  const STEP_START = 3, STEP_WIN = 6, STEP_PASS = 5, READY_MIN = 8, READY_RATE = 0.8, MAX_KEYS = 80, MIX_N = 15, MIX_BIAS = 6;
  const newStudy = () => ({v: 1, seen: {}, items: {}, conf: {}, prac: {}, daily: {day: '', n: 0, ok: 0, days: 0}});
  const okKey = k => typeof k === 'string' && k.length > 0 && k.length <= 80 && !(k in {});
  function sanitizeStudy(s) {
    const out = newStudy(); if (!s || typeof s !== 'object' || Array.isArray(s)) return out;
    const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    EXERCISES.forEach(X => {
      const sn = obj(obj(s.seen)[X.id]), it = obj(obj(s.items)[X.id]), cf = obj(obj(s.conf)[X.id]), pr = obj(obj(s.prac)[X.id]);
      for (let l = 1; l <= X.levels.length; l++) {
        if (sn[l]) (out.seen[X.id] || (out.seen[X.id] = {}))[l] = 1;
        const e = pr[l]; if (e && typeof e === 'object') (out.prac[X.id] || (out.prac[X.id] = {}))[l] = {open: int(e.open, 0, 99), last: Array.isArray(e.last) ? e.last.slice(-WINDOW).map(v => (v ? 1 : 0)) : []};
      }
      Object.keys(it).filter(okKey).slice(0, MAX_KEYS).forEach(id => { const e = it[id]; if (Array.isArray(e)) { const n = int(e[0], 0); if (n > 0) (out.items[X.id] || (out.items[X.id] = {}))[id] = [n, int(e[1], 0, n)]; } });
      Object.keys(cf).filter(k => okKey(k) && k.includes('>')).slice(0, MAX_KEYS).forEach(id => { const n = int(cf[id], 0); if (n > 0) (out.conf[X.id] || (out.conf[X.id] = {}))[id] = n; });
    });
    const ph = sanitizePath(s.path); if (ph) out.path = ph;
    const d = obj(s.daily); if (typeof d.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.day)) { out.daily.day = d.day; out.daily.n = int(d.n, 0); out.daily.ok = int(d.ok, 0, out.daily.n); out.daily.days = int(d.days, 1); }
    return out;
  }
  const study = s => (s && s.seen && s.items && s.conf && s.prac && s.daily ? s : sanitizeStudy(s));
  // a level counts as seen once its lesson was opened, or when it was already answered before lessons existed
  function isSeen(s, p, exId, level) {
    const l = clampLevel(exId, level), st = p && p.ex ? p.ex[exId] : null;
    return !!((s && s.seen && s.seen[exId] && s.seen[exId][l]) || (st && st.levels && st.levels[l] && st.levels[l].n > 0));
  }
  function markSeen(s, exId, level) { if (EX_BY_ID[exId]) (s.seen[exId] || (s.seen[exId] = {}))[clampLevel(exId, level)] = 1; return s; }
  // room for one more key in a bounded table: the least used entry goes
  function room(tab, key, weight) { if (key in tab) return; const ks = Object.keys(tab); if (ks.length >= MAX_KEYS) delete tab[ks.reduce((m, k) => (weight(tab[k]) < weight(tab[m]) ? k : m), ks[0])]; }
  /* One first answer to a question (test, practice or daily mix): the answer's own tally, and what it was confused with. */
  function noteItem(s, exId, answer, chosen, correct) {
    const id = String(answer);
    if (!EX_BY_ID[exId] || answer == null || !okKey(id)) return s;
    const it = s.items[exId] || (s.items[exId] = {}); room(it, id, e => e[0]);
    const e = it[id] || (it[id] = [0, 0]); e[0]++; if (!correct) e[1]++;
    if (!correct && chosen != null && okKey(id + '>' + chosen)) { const cf = s.conf[exId] || (s.conf[exId] = {}), ck = id + '>' + chosen; room(cf, ck, n => n); cf[ck] = (cf[ck] || 0) + 1; }
    return s;
  }
  // the answers of an exercise that are missed most: [{id, n, bad, rate}], worst first (at least `min` tries)
  function weakItems(s, exId, min) {
    const it = (s && s.items && s.items[exId]) || {};
    return Object.keys(it).map(id => ({id, n: it[id][0], bad: it[id][1], rate: it[id][1] / it[id][0]})).filter(x => x.n >= (min || 3) && x.bad > 0).sort((a, b) => b.rate - a.rate || b.bad - a.bad);
  }
  const confusions = (s, exId) => { const cf = (s && s.conf && s.conf[exId]) || {}; return Object.keys(cf).map(k => ({a: k.split('>')[0], b: k.split('>').slice(1).join('>'), n: cf[k]})).sort((x, y) => y.n - x.n); };
  /* The order in which the answers of a level are introduced in practice, or null where a level is practised whole
     (three answers or fewer, inversions, Roman numerals). Ids are the answer ids of the quiz in that key. */
  const IV_ORDER = [12, 7, 4, 5, 2, 3, 9, 11, 10, 1, 8, 6], DEG_ORDER = [0, 4, 2, 1, 3, 5, 6], CHROM_ORDER = [3, 10, 8, 6, 1, 4, 9, 11];
  function stepOrder(exId, level, key) {
    const X = EX_BY_ID[exId]; if (!X) return null;
    const L = X.levels[clampLevel(exId, level) - 1], k = lessonKey(key); let ids = null;
    if (exId === 'interval') ids = IV_ORDER.filter(s => L.set.includes(s)).map(String);
    else if (exId === 'quality' || exId === 'cadence') ids = L.set.slice();
    else if (exId === 'pattern') ids = [...new Set(L.set.map(e => e[0]))];
    else if (exId === 'degree') { const dia = DEG_ORDER.filter(d => L.chrom || L.deg.includes(d)).map(d => k.scale.iv[d]); ids = (L.chrom ? dia.concat(CHROM_ORDER.filter(s => !dia.includes(s))) : dia).map(String); }
    return ids && ids.length > STEP_START ? ids : null;
  }
  const readyOf = last => last.length >= READY_MIN && last.reduce((a, b) => a + b, 0) / last.length >= READY_RATE;
  /* Practice at one level. opts: {steps: false → the whole level at once}.
     → {steps, ids: the answers that are open (null = all), open, total, next: the answer that opens next, last, ready: time for the test} */
  function pracState(s, exId, level, key, opts) {
    const lv = clampLevel(exId, level), e = (s && s.prac && s.prac[exId] && s.prac[exId][lv]) || {open: 0, last: []}, ord = opts && opts.steps === false ? null : stepOrder(exId, lv, key);
    if (!ord) return {steps: false, ids: null, open: 0, total: 0, next: null, last: e.last.slice(), ready: readyOf(e.last)};
    const open = Math.max(STEP_START, Math.min(ord.length, e.open || STEP_START));
    return {steps: true, ids: ord.slice(0, open), open, total: ord.length, next: ord[open] || null, last: e.last.slice(), ready: open >= ord.length && readyOf(e.last)};
  }
  /* One first try in practice. Never touches the score sheet. → {opened: the answer id that was just added | null, state} */
  function practise(s, exId, level, correct, key, opts) {
    if (!EX_BY_ID[exId]) return {opened: null, state: pracState(s, exId, level, key, opts)};
    const lv = clampLevel(exId, level), ex = s.prac[exId] || (s.prac[exId] = {}), e = ex[lv] || (ex[lv] = {open: 0, last: []});
    e.last.push(correct ? 1 : 0); if (e.last.length > WINDOW) e.last.shift();
    const st = pracState(s, exId, lv, key, opts); let opened = null;
    if (st.steps && st.open < st.total && e.last.length >= STEP_WIN && e.last.slice(-STEP_WIN).reduce((a, b) => a + b, 0) >= STEP_PASS) { e.open = st.open + 1; e.last = []; opened = st.next; }
    else if (st.steps) e.open = st.open;
    return {opened, state: pracState(s, exId, lv, key, opts)};
  }
  const pracReset = (s, exId, level) => { if (s.prac[exId]) delete s.prac[exId][clampLevel(exId, level)]; return s; };
  /* The daily mix draws from levels that are open: every level below the current one, and the current one once it was started
     (its lesson opened, or a practice or test answer given there). → [{ex, level}] */
  function mixPool(p, s) {
    const out = [];
    EXERCISES.forEach(X => { const st = p && p.ex ? p.ex[X.id] : null; if (!st) return;
      for (let l = 1; l <= clampLevel(X.id, st.level); l++) if (l < st.level || isSeen(s, p, X.id, l) || (s && s.prac && s.prac[X.id] && s.prac[X.id][l])) out.push({ex: X.id, level: l}); });
    return out;
  }
  // every answer a level can ask for, in that key (inversions: of its largest chord; whole-progression levels have no fixed list)
  function answerIds(exId, level, key) {
    const X = EX_BY_ID[exId]; if (!X) return [];
    const L = X.levels[clampLevel(exId, level) - 1];
    if ((exId === 'roman' && L.whole) || exId === 'melody') return [];   // (a phrase is not one of a fixed list of answers)
    if (exId === 'inversion') return INV_LABEL.slice(0, Math.max(...L.set.map(t => chordIv(makeChord(0, t)).length))).map((_, i) => String(i));
    return lesson(exId, level, key).items.map(i => i.id);
  }
  /* A plan of n questions from the open levels. Answers that were missed more often are asked more often (weight 1 + MIX_BIAS × missed / (asked + 2));
     an exercise with more misses gets more of the questions, whatever its number of answers. opts: {n, key}. → [{ex, level, want: answer id | null}] */
  function dailyMix(p, s, rnd, opts) {
    const n = Math.max(1, Math.min(60, Math.round(opts && +opts.n) || MIX_N)), key = opts && opts.key, r = rnd || earRng(1), pool = mixPool(p, s), byEx = {};
    pool.forEach(e => { const ids = answerIds(e.ex, e.level, key), tab = (s && s.items && s.items[e.ex]) || {}, g = byEx[e.ex] || (byEx[e.ex] = []);
      if (!ids.length) g.push({ex: e.ex, level: e.level, want: null, w: 1, share: 1});
      ids.forEach(id => { const t = tab[id] || [0, 0]; g.push({ex: e.ex, level: e.level, want: id, w: 1 + MIX_BIAS * t[1] / (t[0] + 2) + (pathBusy(s, e.ex, e.level, key, id) ? PATH_MIX : 0), share: 1}); }); });
    const groups = Object.keys(byEx).map(ex => { const g = byEx[ex], cnt = {}; g.forEach(c => { const k = String(c.want); cnt[k] = (cnt[k] || 0) + 1; }); g.forEach(c => { c.share = 1 / cnt[String(c.want)]; c.w *= c.share; });
      return {list: g, sum: g.reduce((a, c) => a + c.w, 0), mass: g.reduce((a, c) => a + c.w, 0) / g.reduce((a, c) => a + c.share, 0)}; });
    if (!groups.length) return [];
    const draw = (list, wt) => { let x = r() * list.reduce((a, c) => a + wt(c), 0); for (const c of list) { x -= wt(c); if (x < 0) return c; } return list[list.length - 1]; };
    const plan = []; let prev = null;
    while (plan.length < n) { let c = null; for (let g = 0; g < 8; g++) { c = draw(draw(groups, x => x.mass).list, x => x.w); if (!prev || c.ex !== prev.ex || c.want !== prev.want || c.want == null) break; }
      plan.push({ex: c.ex, level: c.level, want: c.want}); prev = c; }
    return plan;
  }
  // a finished mix on a calendar day ('YYYY-MM-DD'): the day's result and the run of days in a row
  function dailyDone(s, day, n, ok) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return s;
    const d = s.daily, y = new Date(Date.parse(day + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
    if (d.day !== day) d.days = (d.day === y ? d.days : 0) + 1;
    d.day = day; d.n = int(n, 0); d.ok = int(ok, 0, d.n);
    return s;
  }

  /* ---------------------------------------------------------------- one at a time: the guided path inside Practice
     One answer is learned at a time, in three stages, and then joins the answers that are already mastered:
       1 spot  "Is this a minor 2nd?" yes / no. Half the questions are the answer, half are another sound (a foil). The foils of an
               answer are a ladder from very different to most alike; RUNG_RUN right in a row moves one rung closer.
       2 pair  the answer against the one it is mixed up with most (the study sheet's confusions, else the last rung): two choices.
       3 join  the answer among the mastered ones: first a short block against the mastered answer it is closest to (two choices,
               skipped where it would repeat stage 2), then all of them mixed.
     A stage is passed with PATH_PASS right out of the last PATH_WIN first tries (the block: BLOCK_PASS of BLOCK_WIN). Nothing is ever taken back.
     A track is one such path: an exercise and the way it is played. Everything is data (PATH_TRACKS) plus pure functions:
       pathTracksFor(exercise, level, key) → [track id]: the tracks that fit that level (none: the exercise is practised in Free only)
       pathState(study, track) → {track, ex, name, cur, stage: 'spot' | 'pair' | 'block' | 'mix' | 'fresh' | 'keep', stageNo, items: [{id, short, label, st}],
           mastered, ladder: [{id, label}], rung, partner, last, need, win, text: {now, rule, next}, complete}
       pathDrill(study, track, rnd, {hist}) → the next drill {track, ex, kind, target, foil, partner, ids, want}
       pathPairDrill(track, a, b, rnd, {hist}) → a two-choice drill outside the path (Review this)
       pathQuestion(drill, key, rnd, {vel, start, level}) → a question (as makeQuestion gives, plus .path, and for 'spot' .target / .foil / .heard)
       pathAnswer(study, drill, correct, {helped}) → {event: null | 'rung' | 'pair' | 'block' | 'join' | 'mix' | 'mastered' | 'complete', state}
       pathPick(study, track, answer) / pathReset(study, track)
     Kept in the study sheet under `path` (made on first use, so an older sheet is simply one without it): {track: {cur, a: {answer: {st: 1…4, r, l, b?, p?}}}}. */
  const PATH_WIN = 10, PATH_PASS = 8, RUNG_RUN = 3, BLOCK_WIN = 5, BLOCK_PASS = 4, PATH_NEW = 0.4, PATH_MIX = 2;
  // the foils of each answer, from very different to most alike (the last one is the classic mix-up)
  const IV_FOILS = {1: [12, 7, 4, 3, 2], 2: [12, 7, 4, 3, 1], 3: [11, 7, 5, 2, 4], 4: [12, 7, 2, 5, 3], 5: [11, 2, 4, 6, 7], 6: [12, 2, 9, 7, 5],
    7: [1, 10, 4, 6, 5], 8: [2, 12, 5, 7, 9], 9: [1, 5, 12, 10, 8], 10: [4, 7, 12, 9, 11], 11: [3, 7, 9, 12, 10], 12: [1, 3, 9, 7, 11]};
  const Q_FOILS = {maj: ['dim7', 'dim', 'sus4', 'aug', 'm'], m: ['aug', '7', 'sus2', 'dim', 'maj'], dim: ['maj', 'sus2', 'aug', 'm7b5', 'm'], aug: ['m', 'dim', 'sus4', '7', 'maj'],
    sus4: ['dim', 'aug', 'm', 'maj', 'sus2'], sus2: ['dim', 'aug', 'm', 'maj', 'sus4'], 7: ['m', 'dim7', 'maj', 'm7', 'maj7'], maj7: ['dim7', 'm7b5', 'm7', 'maj', '7'],
    m7: ['aug', 'maj7', 'm', '7', 'm7b5'], m7b5: ['maj', 'maj7', '7', 'm7', 'dim7'], dim7: ['maj', 'maj7', 'm7', 'dim', 'm7b5']};
  const X_FOILS = {add9: ['7#9', '7b9', 'm9', '9', 'maj9'], maj9: ['7b9', 'm11', 'm9', 'add9', '9'], 9: ['maj7#11', '7b9', 'm9', 'maj9', '13'], m9: ['maj7#11', '13', 'maj9', '9', 'm11'],
    13: ['m9', 'm11', 'maj9', '7b9', '9'], m11: ['7b9', 'maj9', '13', '9', 'm9'], 'maj7#11': ['7b9', 'm11', '13', 'add9', 'maj9'], '7b9': ['add9', 'maj9', 'm11', '9', '7#9'], '7#9': ['add9', 'maj9', 'm9', '9', '7b9']};
  const strs = o => Object.fromEntries(Object.keys(o).map(k => [k, o[k].map(String)]));
  /* Scale degrees: a foil is far when it is far in pitch and differs in stability (the notes of the tonic chord rest, the others move).
     A note of the key is only set against other notes of the key; the last foil is the pair the lessons compare it with. */
  function degFoils(mode, order) {
    const iv = SCALE_BY_ID[mode].iv, stable = s => s === 0 || s === 7 || s === iv[2], out = {};
    order.forEach(x => {
      const cand = order.filter(f => f !== x && (!iv.includes(x) || iv.includes(f))), dist = f => { const d = mod12(f - x); return Math.min(d, 12 - d) + (stable(f) !== stable(x) ? 3 : 0); };
      const pr = PAIRS.degree.find(p => (!p[3] || p[3] === mode) && ((+p[0] === x && cand.includes(+p[1])) || (+p[1] === x && cand.includes(+p[0]))));
      const sorted = cand.slice().sort((a, b) => dist(b) - dist(a) || order.indexOf(a) - order.indexOf(b)), near = pr ? (+pr[0] === x ? +pr[1] : +pr[0]) : sorted[sorted.length - 1];
      const rest = sorted.filter(f => f !== near), picks = rest.length <= 4 ? rest : [0, 1, 2, 3].map(i => rest[Math.round(i * (rest.length - 1) / 3)]);
      out[x] = picks.concat([near]).map(String);
    });
    return out;
  }
  const degOrder = mode => { const iv = SCALE_BY_ID[mode].iv, dia = DEG_ORDER.map(d => iv[d]); return dia.concat(CHROM_ORDER.filter(s => !dia.includes(s))); };
  const PATH_TRACKS = [
    {id: 'interval:up', ex: 'interval', name: 'Rising intervals', way: 'Rising', dir: 'up'}, {id: 'interval:down', ex: 'interval', name: 'Falling intervals', way: 'Falling', dir: 'down'},
    {id: 'interval:harm', ex: 'interval', name: 'Intervals played together', way: 'Together', dir: 'harm'},
    {id: 'quality:basic', ex: 'quality', name: 'Triads, sus chords and sevenths', way: 'Triads, sus, 7ths'}, {id: 'quality:ext', ex: 'quality', name: 'Extensions', way: 'Extensions'},
    {id: 'degree:major', ex: 'degree', name: 'The notes of a major key', way: 'Major key', mode: 'major'}, {id: 'degree:minor', ex: 'degree', name: 'The notes of a minor key', way: 'Minor key', mode: 'minor'},
    {id: 'inversion:triad', ex: 'inversion', name: 'Inversions of triads', way: 'Triads', types: ['maj', 'm'], n: 3}, {id: 'inversion:seventh', ex: 'inversion', name: 'Inversions of seventh chords', way: 'Sevenths', types: ['maj7', '7', 'm7'], n: 4},
  ];
  PATH_TRACKS.forEach(t => {
    if (t.ex === 'interval') { t.order = [12, 7, 4, 5, 3, 2, 9, 1, 10, 11, 8, 6].map(String); t.show = ALL12.map(String); t.foils = strs(IV_FOILS); }
    else if (t.id === 'quality:basic') { t.order = ['maj', 'm', 'dim', 'aug', 'sus4', 'sus2', '7', 'maj7', 'm7', 'm7b5', 'dim7']; t.show = TRIADS.concat(['sus2', 'sus4'], SEVENTHS); t.foils = Q_FOILS; }
    else if (t.id === 'quality:ext') { t.order = ['add9', 'maj9', '9', 'm9', '13', 'm11', 'maj7#11', '7b9', '7#9']; t.show = Q_LEVELS[5].set.slice(); t.foils = X_FOILS; }
    else if (t.ex === 'degree') { const o = degOrder(t.mode); t.order = o.map(String); t.show = ALL12.map(s => String(s - 1)); t.foils = degFoils(t.mode, o); }
    else if (t.id === 'inversion:triad') { t.order = ['0', '1', '2']; t.show = t.order; t.foils = {0: ['1', '2'], 1: ['0', '2'], 2: ['1', '0']}; }
    else { t.order = ['0', '1', '2', '3']; t.show = t.order; t.foils = {0: ['3', '1', '2'], 1: ['3', '0', '2'], 2: ['0', '1', '3'], 3: ['0', '1', '2']}; }
  });
  const PATH_BY_ID = Object.fromEntries(PATH_TRACKS.map(t => [t.id, t]));
  function pathTracksFor(exId, level, key) {
    const X = EX_BY_ID[exId]; if (!X) return [];
    const L = X.levels[clampLevel(exId, level) - 1];
    if (exId === 'interval') return L.dir.map(d => 'interval:' + d);
    if (exId === 'quality') return [L.set.includes('maj') ? 'quality:basic' : L.set.includes('add9') ? 'quality:ext' : 'quality:basic'];
    if (exId === 'degree') return ['degree:' + (isMinor(lessonKey(key)) ? 'minor' : 'major')];
    if (exId === 'inversion') return ['inversion:triad', 'inversion:seventh'].filter(id => PATH_BY_ID[id].types.some(t => L.set.includes(t)));
    return [];
  }
  // the track of a lesson card or of a missed question: variant = the direction of an interval / the chord type of an inversion
  function pathTrackOf(exId, level, key, variant, ids) {
    const c = pathTracksFor(exId, level, key).map(id => PATH_BY_ID[id]);
    const t = c.find(T => (T.dir && T.dir === variant) || (T.n && TYPE_BY_ID[variant] && chordIv(makeChord(0, variant)).length === T.n)) || c[0];
    return t && (ids || []).every(id => t.order.includes(String(id))) ? t.id : null;
  }
  const anA = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
  const lowFirst = s => (/^Lydian/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  /* The names of an answer of a track. label: in full; short: for a chip; phrase: inside a sentence ("a minor 2nd", "a major chord", "root position"). */
  function pathLabel(tid, id) {
    const T = PATH_BY_ID[tid]; id = String(id);
    if (!T || !T.order.includes(id)) return {id, label: id, short: id, phrase: id};
    if (T.ex === 'interval') return {id, label: IV_NAMES[id][1], short: IV_NAMES[id][0], phrase: anA(IV_NAMES[id][1].toLowerCase())};
    if (T.ex === 'quality') { const n = TYPE_BY_ID[id].name.replace(/\s*\(.*\)$/, ''); return {id, label: n, short: id === 'maj' ? 'maj' : id.replace(/b/g, '♭').replace(/#/g, '♯'), phrase: anA(lowFirst(n)) + ' chord'}; }
    if (T.ex === 'degree') return {id, label: DEG12[id], short: DEG12[id], phrase: DEG12[id]};
    return {id, label: INV_LABEL[id], short: ['Root', '1st', '2nd', '3rd'][id], phrase: INV_LABEL[id].toLowerCase()};
  }
  const pathPeek = (s, tid) => (s && s.path && typeof s.path === 'object' && s.path[tid] && s.path[tid].a ? s.path[tid] : {cur: null, a: {}});
  const pathOf = (s, tid) => { const P = s.path || (s.path = {}); return P[tid] && P[tid].a ? P[tid] : (P[tid] = {cur: null, a: {}}); };
  const sumOf = l => l.reduce((a, b) => a + b, 0);
  const confN = (s, ex, a, b) => { const cf = (s && s.conf && s.conf[ex]) || {}; return (cf[a + '>' + b] || 0) + (cf[b + '>' + a] || 0); };
  // stage 2: what the answer is taken for most often (at least twice), else the last rung of its ladder
  function pathPartner(s, T, x) {
    const best = T.order.filter(y => y !== x).map(y => [y, confN(s, T.ex, x, y)]).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 2 ? best[0] : T.foils[x][T.foils[x].length - 1];
  }
  // stage 3: the mastered answer it is closest to: by confusions, else the one latest on its ladder, else the one learned last
  function pathBlock(s, T, x, done) {
    if (!done.length) return null;
    const F = T.foils[x];
    return done.slice().sort((a, b) => confN(s, T.ex, x, b) - confN(s, T.ex, x, a) || F.indexOf(b) - F.indexOf(a) || T.order.indexOf(b) - T.order.indexOf(a))[0];
  }
  const pathKind = e => (!e || e.st <= 1 ? 'spot' : e.st === 2 ? 'pair' : e.st === 3 ? (e.b ? 'block' : 'mix') : 'fresh');
  function pathState(s, tid) {
    const T = PATH_BY_ID[tid]; if (!T) return null;
    const P = pathPeek(s, tid), ent = id => P.a[id] || {st: 0, r: 0, l: []}, L = id => pathLabel(tid, id), lab = id => L(id).label;
    const nm = id => (T.ex === 'degree' ? L(id).label : T.ex === 'inversion' ? L(id).phrase : lowFirst(L(id).label)), ph = id => L(id).phrase;   // inside a sentence
    const mastered = T.order.filter(id => ent(id).st === 4);
    const cur = P.cur != null && T.order.includes(String(P.cur)) ? String(P.cur) : T.order.find(id => ent(id).st !== 4) || null, e = cur ? ent(cur) : null;
    const items = T.order.map(id => { const x = ent(id); return {id, short: L(id).short, label: lab(id), st: x.st === 4 ? 'done' : x.st === 3 ? 'join' : x.st === 2 ? 'pair' : x.st === 1 ? 'spot' : 'new', cur: id === cur}; });
    const out = {track: tid, ex: T.ex, name: T.name, cur, stage: cur ? pathKind(e) : 'keep', stageNo: 0, items, mastered, total: T.order.length, ladder: [], rung: 0, foil: null, partner: null,
      last: e && e.st !== 4 ? e.l.slice() : [], need: PATH_PASS, win: PATH_WIN, complete: mastered.length === T.order.length, text: {now: '', rule: '', next: ''}};
    const rule = `${PATH_PASS} right out of the last ${PATH_WIN} first tries finishes this stage.`, others = mastered.filter(id => id !== cur);
    const after = T.order.find(id => id !== cur && ent(id).st !== 4), then = after ? `${nm(after)} begins.` : 'the path is complete.';
    if (out.stage === 'keep') out.text = {now: `The path is complete: all ${T.order.length} answers mixed, with more of what you miss.`, rule: 'Nothing is counted any more. Take the test whenever you like.', next: 'Pick an answer on the map for a refresher with extra weight on it.'};
    else if (out.stage === 'fresh') { out.partner = others.length ? null : pathPartner(s, T, cur);
      out.text = {now: `Refresher: ${lab(cur)} is mastered. Mixed questions with extra weight on it.`, rule: 'Nothing changes on the path.', next: 'Pick another answer on the map to go on.'}; }
    else if (out.stage === 'spot') {
      const F = T.foils[cur], r = Math.max(0, Math.min(F.length - 1, e.r || 0)), lastRung = r === F.length - 1; out.stageNo = 1; out.ladder = F.map(id => ({id, label: lab(id)})); out.rung = r; out.foil = F[r]; out.partner = pathPartner(s, T, cur);
      if (!lastRung) { out.need = RUNG_RUN; out.win = RUNG_RUN; }
      out.text = {now: `Spot it: is it ${T.ex === 'inversion' ? 'in ' : ''}${ph(cur)}, or not? The other ${T.ex === 'degree' ? 'note' : 'sound'} is ${ph(F[r])}${r ? ', or one from before' : ''}.`,
        rule: lastRung ? `This is the closest one. ${rule}` : `${RUNG_RUN} right first tries in a row, and the other ${T.ex === 'degree' ? 'note' : 'sound'} moves closer.`,
        next: lastRung ? `Next: tell ${nm(cur)} and ${nm(out.partner)} apart.` : `Next: the same question against ${ph(F[r + 1])}, which is more like it.`};
    } else if (out.stage === 'pair') { out.stageNo = 2; out.partner = pathPartner(s, T, cur);
      out.text = {now: `Tell two apart: ${nm(cur)} or ${nm(out.partner)}?`, rule,
        next: others.length ? `Next: ${nm(cur)} joins the ${others.length === 1 ? 'answer' : others.length + ' answers'} you have mastered.` : `Next: ${nm(cur)} is your first mastered answer, and ${then}`};
    } else { out.stageNo = 3;
      if (out.stage === 'block') { out.partner = e.p != null && others.includes(String(e.p)) ? String(e.p) : pathBlock(s, T, cur, others); out.need = BLOCK_PASS; out.win = BLOCK_WIN; }
      if (out.stage === 'block' && out.partner == null) out.stage = 'mix';
      if (out.stage === 'mix' && !others.length) out.partner = pathPartner(s, T, cur);
      out.text = out.stage === 'block' ? {now: `${lab(cur)} joins what you have mastered. First against the one it is closest to there: ${nm(out.partner)}.`, rule: `${BLOCK_PASS} right out of the last ${BLOCK_WIN} first tries, then all of them are mixed.`, next: `Next: ${nm(cur)} mixed with all ${others.length} mastered answers.`}
        : {now: `Join the mix: ${nm(cur)} together with ${others.length === 1 ? nm(others[0]) : others.length ? 'the ' + others.length + ' answers you have mastered' : nm(out.partner)}.`, rule: rule.replace('finishes this stage', `and ${nm(cur)} is mastered`), next: `Next: ${then}`};
    }
    return out;
  }
  // an answer drawn by weight; the answers of the last two questions are not asked a third time in a row
  function pathDraw(s, T, ids, weight, r, hist) {
    const tab = (s && s.items && s.items[T.ex]) || {}, w = id => weight(id) * (1 + MIX_BIAS * ((tab[id] || [0, 0])[1] / ((tab[id] || [0, 0])[0] + 2)));
    const one = () => { let x = r() * ids.reduce((a, id) => a + w(id), 0); for (const id of ids) { x -= w(id); if (x < 0) return id; } return ids[ids.length - 1]; };
    let got = one(); const h = hist.slice(-2);
    for (let g = 0; g < 6 && ids.length > 1 && h.length === 2 && h[0] === got && h[1] === got; g++) got = one();
    return got;
  }
  // two answers, half and half, never more than three times the same in a row
  function pathCoin(a, b, r, hist) {
    const h = hist.slice(-3), run = h.length === 3 && h.every(x => x === h[0]) ? h[0] : null, pick = r() < 0.5 ? a : b;
    return run === a ? b : run === b ? a : pick;
  }
  function pathDrill(s, tid, rnd, opts) {
    const T = PATH_BY_ID[tid]; if (!T) return null;
    const r = rnd || earRng(1), st = pathState(s, tid), x = st.cur, hist = ((opts && opts.hist) || []).map(String), inShow = ids => T.show.filter(id => ids.includes(id));
    const D = {track: tid, ex: T.ex, kind: st.stage, target: x, foil: null, partner: null, ids: null, want: null};
    if (st.stage === 'spot') { const F = T.foils[x]; D.foil = st.rung > 0 && r() < 0.35 ? F[Math.min(st.rung - 1, Math.floor(r() * st.rung))] : F[st.rung]; D.partner = st.partner; D.ids = inShow([x, D.foil]); D.want = pathCoin(x, D.foil, r, hist.map(h => (h === x ? x : D.foil))); }
    else if (st.stage === 'pair' || st.stage === 'block') { D.partner = st.partner; D.ids = inShow([x, D.partner]); D.want = pathCoin(x, D.partner, r, hist); }
    else if (st.stage === 'keep') { D.ids = T.show.slice(); D.want = pathDraw(s, T, D.ids, () => 1, r, hist); }
    else { const others = st.mastered.filter(id => id !== x), pool = others.length ? others : [st.partner]; D.partner = others.length ? null : st.partner; D.ids = inShow(pool.concat([x]));
      D.want = r() < PATH_NEW ? x : pathDraw(s, T, pool, () => 1, r, hist); if (hist.slice(-2).join() === x + ',' + x && D.want === x) D.want = pathDraw(s, T, pool, () => 1, r, hist); }
    return D;
  }
  function pathPairDrill(tid, a, b, rnd, opts) {
    const T = PATH_BY_ID[tid]; a = String(a); b = String(b);
    if (!T || a === b || !T.order.includes(a) || !T.order.includes(b)) return null;
    return {track: tid, ex: T.ex, kind: 'pair', adhoc: true, target: a, foil: null, partner: b, ids: T.show.filter(id => id === a || id === b), want: pathCoin(a, b, rnd || earRng(1), ((opts && opts.hist) || []).map(String))};
  }
  function pathQuestion(D, key, rnd, opts) {
    const T = PATH_BY_ID[D && D.track]; if (!T) return null;
    const X = EX_BY_ID[T.ex], r = rnd || earRng(1), k = lessonKey(key), o = {start: opts && opts.start === 'any' ? 'any' : 'tonic', vel: velOf(opts && opts.vel)}, ids = D.ids.map(String), want = String(D.want);
    const L = T.ex === 'interval' ? {set: ids.map(Number), dir: [T.dir]} : T.ex === 'quality' ? {set: ids} : T.ex === 'inversion' ? {set: T.types} : {chrom: true};
    let q = null, alt = null;
    for (let g = 0; g < 3000 && !q; g++) { const x = X.make(L, k, r, o); if (x.answer === want) q = x; else if (!alt && ids.includes(x.answer)) alt = x; }
    q = q || alt || X.make(L, k, r, o);
    q.choices = q.choices.filter(c => ids.includes(c.id));
    const lv = clampLevel(T.ex, opts && opts.level);
    Object.assign(q, {ex: T.ex, level: lv, levelName: T.name, key: {root: k.root, scale: k.scale.id}, keyName: Theory.keyName(k), ref: refs(k, o.vel), path: Object.assign({}, D, {want: q.answer})});
    q.explain = q.explain.replace(/\ba (octave|augmented)/g, 'an $1');
    if (D.kind !== 'spot') return q;
    const tc = q.choices.find(c => c.id === D.target), fc = q.choices.find(c => c.id === D.foil), ph = pathLabel(T.id, D.target).phrase, m = q.meta || {};
    if (!tc || !fc) return q;
    q.target = {id: tc.id, label: tc.label, sub: tc.sub || '', play: tc.play}; q.foil = {id: fc.id, label: fc.label, sub: fc.sub || '', play: fc.play}; q.heard = q.answer;
    q.prompt = T.ex === 'interval' ? `Two notes${T.dir === 'harm' ? ' together' : T.dir === 'up' ? ', rising' : ', falling'}. Is this ${ph}?` : T.ex === 'quality' ? `One chord. Is it ${ph}?`
      : T.ex === 'degree' ? `A cadence in ${Theory.keyName(k)}, then one note. Is it ${ph} (${N(k.root + +D.target, k)})?` : `This is ${chordNameX(makeChord(m.root, m.t), k)}. Is it in ${ph}?`;
    q.choices = [{id: 'yes', label: 'Yes', sub: T.ex === 'inversion' ? 'it is in ' + ph : 'it is ' + ph, play: tc.play}, {id: 'no', label: 'No', sub: 'it is something else', play: fc.play}];
    q.answer = q.heard === D.target ? 'yes' : 'no';
    return q;
  }
  /* One first try on the path. helped: the reference was heard before answering, so the try teaches but does not count.
     Drills outside the path (a pair from Review this, a refresher, the mix of a complete path) change nothing. */
  function pathAnswer(s, D, correct, opts) {
    const T = PATH_BY_ID[D && D.track]; if (!T) return {event: null, state: null};
    const x = String(D.target), same = () => ({event: null, state: pathState(s, T.id)});
    if (D.adhoc || !T.order.includes(x) || !['spot', 'pair', 'block', 'mix'].includes(D.kind) || (opts && opts.helped)) return same();
    const P = pathOf(s, T.id); let e = P.a[x];
    if (!e) { if (D.kind !== 'spot') return same(); e = P.a[x] = {st: 1, r: 0, l: []}; }
    if (pathKind(e) !== D.kind && !(D.kind === 'mix' && e.st === 3)) return same();   // a drill from before the stage changed
    if (e.st === 3 && e.b && D.kind === 'mix') e.b = 0;
    e.l.push(correct ? 1 : 0); if (e.l.length > PATH_WIN) e.l.shift();
    const passed = () => e.l.length >= PATH_PASS && sumOf(e.l) >= PATH_PASS, done = T.order.filter(id => id !== x && P.a[id] && P.a[id].st === 4);
    const master = () => { P.a[x] = {st: 4, r: 0, l: []}; P.cur = null; return done.length + 1 === T.order.length ? 'complete' : 'mastered'; };
    let event = null;
    if (e.st === 1) { const F = T.foils[x]; e.r = Math.max(0, Math.min(F.length - 1, e.r || 0));
      if (e.r < F.length - 1) { if (e.l.length >= RUNG_RUN && sumOf(e.l.slice(-RUNG_RUN)) === RUNG_RUN) { e.r++; e.l = []; event = 'rung'; } }
      else if (passed()) { e.st = 2; e.r = 0; e.l = []; event = 'pair'; } }
    else if (e.st === 2) { if (passed()) { if (!done.length) event = master(); else { const bp = pathBlock(s, T, x, done); e.st = 3; e.l = []; e.b = done.length >= 2 && bp !== String(D.partner) ? 1 : 0; e.p = bp; event = e.b ? 'block' : 'join'; } } }
    else if (e.b) { if (e.l.length >= BLOCK_PASS && sumOf(e.l.slice(-BLOCK_WIN)) >= BLOCK_PASS) { e.b = 0; e.l = []; event = 'mix'; } }
    else if (passed()) event = master();
    return {event, state: pathState(s, T.id)};
  }
  function pathPick(s, tid, id) { const T = PATH_BY_ID[tid]; if (T && T.order.includes(String(id))) pathOf(s, tid).cur = String(id); return s; }
  function pathReset(s, tid) { if (s && s.path && PATH_BY_ID[tid]) { delete s.path[tid]; if (!Object.keys(s.path).length) delete s.path; } return s; }
  // an answer that is being learned on a path of that level gets more room in the daily mix
  function pathBusy(s, exId, level, key, id) {
    if (!s || !s.path) return false;
    return pathTracksFor(exId, level, key).some(t => { const e = s.path[t] && s.path[t].a ? s.path[t].a[id] : null; return !!e && e.st >= 1 && e.st <= 3; });
  }
  function sanitizePath(p) {
    const out = {}; if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    PATH_TRACKS.forEach(T => { const t = p[T.id]; if (!t || typeof t !== 'object' || Array.isArray(t)) return;
      const a = t.a && typeof t.a === 'object' && !Array.isArray(t.a) ? t.a : {}, o = {cur: (typeof t.cur === 'string' || typeof t.cur === 'number') && T.order.includes(String(t.cur)) ? String(t.cur) : null, a: {}};
      T.order.forEach(id => { const e = Object.prototype.hasOwnProperty.call(a, id) ? a[id] : null; if (!e || typeof e !== 'object' || Array.isArray(e)) return;
        const st = int(e.st, 0, 4); if (!st) return;
        const n = {st, r: st === 1 ? int(e.r, 0, T.foils[id].length - 1) : 0, l: st === 4 || !Array.isArray(e.l) ? [] : e.l.slice(-PATH_WIN).map(v => (v ? 1 : 0))};
        if (st === 3) { n.p = (typeof e.p === 'string' || typeof e.p === 'number') && String(e.p) !== id && T.order.includes(String(e.p)) ? String(e.p) : null; n.b = e.b && n.p != null ? 1 : 0; }
        o.a[id] = n; });
      if (o.cur != null || Object.keys(o.a).length) out[T.id] = o; });
    return Object.keys(out).length ? out : null;
  }

  /* ---------------------------------------------------------------- answer by playing
     A question can be answered on a keyboard instead of by a click. Everything here is pure: the page only feeds note events in and
     shows what comes back.
       playSpec(question, {first: 'show' | 'hide', accidentals}) → null (the exercise is answered by clicking) or
           {kind: 'note' | 'melodic' | 'harmonic' | 'chord' | 'melody', n, text, free, first: {label, name} | null}
       capNew(spec) → a capture; capFeed(capture, pitch, vel, ms) (vel 0 = key up); capReady(capture, ms) → true when the answer is complete;
       capPlayed(capture) → {kind, seq: [pitch] in the order played, groups: [[pitch]] (keys that went down within CHORD_MS of the first
           one are one group), chord: [pitch] (the keys that were down when the last key went down), held: [pitch] (down now)}
         note      the first group, once it is closed (CHORD_MS over, or a key up)
         melodic   two notes, one after the other
         harmonic  two different notes, together or one after the other
         chord     all keys up again: the chord is what was held when the last key went down (a wrong finger can be corrected)
         melody    n notes, one after the other; timing is ignored
       gradePlayed(question, played, {vel, accidentals}) → {redo: text} (nothing to grade: one note for a chord, both notes at once for a
           rising interval… — it never counts) or {correct, choice: the answer id of what was played | null, label, sub, play, notes,
           why?, detail?: [{ok, p, want}] (melody)}
     What counts (transposing is always allowed: nobody needs perfect pitch):
       interval   the distance in half steps, exactly (a 10th is not a 3rd), and for rising / falling the direction
       degree     the note's pitch class against the key note of the question, in any octave
       quality    the pitch classes, in any inversion, spacing and octave. The notes of the chord that was asked are always right.
                  Other notes are read from the lowest one when that names a chord (G–C–D is G sus4, C–D–G is C sus2), else from
                  the root of the question, else from whichever note makes them a chord of the quiz
       inversion  the notes of the named chord (on any root) with the right chord note lowest
       melody     note by note against the first note played: the shape counts, the octave and the rhythm do not */
  const CHORD_MS = 80, CAP_MAX = 64;
  const PLAY_EX = ['interval', 'quality', 'inversion', 'degree', 'melody'];
  const Q_ALL = [...new Set(Q_LEVELS.reduce((a, l) => a.concat(l.set), []))];
  const setKey = ivs => [...new Set(ivs.map(mod12))].sort((a, b) => a - b).join(',');
  const Q_BY_SET = Object.fromEntries(Q_ALL.map(id => [setKey(chordIv(makeChord(0, id))), id]));
  const relKey = (pcs, r) => setKey(pcs.map(p => p - r));
  function playSpec(q, opts) {
    if (!q || !q.meta || !PLAY_EX.includes(q.ex)) return null;
    const m = q.meta, k = lessonKey(Object.assign({accidentals: opts && opts.accidentals}, q.key)), show = !(opts && opts.first === 'hide');
    if (q.ex === 'interval') { const harm = m.dir === 'harm';
      return {kind: harm ? 'harmonic' : 'melodic', n: 2, text: harm ? 'Play the two notes: together, or one after the other.' : `Play the two notes one after the other: ${m.dir === 'up' ? 'the low one, then the high one' : 'the high one, then the low one'}.`,
        free: 'Any octave and any starting note: the distance is what counts.', first: show ? {label: harm ? 'Lower note' : 'First note', name: N(harm ? m.lo : m.start, k)} : null}; }
    if (q.ex === 'quality') return {kind: 'chord', n: 0, text: 'Play the chord you hear, then let go.', free: 'Any octave, any inversion, any spacing, and any root: the kind of chord is what counts.', first: show ? {label: 'Root', name: rootName(makeChord(m.root, m.t), k)} : null};
    if (q.ex === 'inversion') { const ch = makeChord(m.root, m.t);
      return {kind: 'chord', n: 0, text: `Play ${chordNameX(ch, k)} with the right note at the bottom, then let go.`, free: 'Any octave. Above the lowest note the others may come in any order.', first: show ? {label: 'Its notes', name: chordTones(ch, k)} : null}; }
    if (q.ex === 'degree') return {kind: 'note', n: 1, text: 'Play the note you heard.', free: 'Any octave.', first: {label: 'Key note', name: N(k.root, k)}};
    return {kind: 'melody', n: m.pitches.length, text: `Play the phrase back, note by note: ${m.pitches.length} notes.`, free: 'Any octave. Only the order of the notes counts, not the rhythm.', first: {label: 'First note', name: `${N(m.pitches[0], k)} (${melLab(m.semis[0])})`}};
  }
  const capNew = spec => ({kind: (spec && spec.kind) || 'note', n: (spec && +spec.n) || 0, seq: [], groups: [], down: {}, chord: [], on: null, off: null});
  function capFeed(c, p, v, t) {
    if (!c || p == null || p === '' || typeof p === 'boolean') return c;
    p = Math.round(+p); t = +t || 0;
    if (!(p >= 0 && p <= 127)) return c;
    if (+v > 0) {
      if (c.down[p] || c.seq.length >= CAP_MAX) return c;
      const g = c.groups[c.groups.length - 1];
      if (g && !g.closed && t - g.t <= CHORD_MS) g.notes.push(p); else c.groups.push({t, notes: [p], closed: false});
      c.down[p] = 1; c.seq.push(p); c.on = t; c.chord = Object.keys(c.down).map(Number).sort((a, b) => a - b);
    } else if (c.down[p]) { delete c.down[p]; c.off = t; const g = c.groups[c.groups.length - 1]; if (g) g.closed = true; }
    return c;
  }
  function capReady(c, t) {
    if (!c || !c.seq.length) return false;
    const up = !Object.keys(c.down).length, settled = up || (+t || 0) - c.on >= CHORD_MS;
    if (c.kind === 'note') return settled || c.groups[0].closed;
    if (c.kind === 'melodic') return c.seq.length >= 2 && settled;
    if (c.kind === 'harmonic') return new Set(c.seq).size >= 2 && settled;
    if (c.kind === 'melody') return c.seq.length >= Math.max(1, c.n);
    return up;
  }
  const capPlayed = c => ({kind: c.kind, seq: c.seq.slice(), groups: c.groups.map(g => g.notes.slice().sort((a, b) => a - b)), chord: c.chord.slice(), held: Object.keys(c.down).map(Number).sort((a, b) => a - b)});
  // a played chord → {root, t} among the chord kinds of the quiz: read from the lowest note, then from the root that is preferred, then from the others
  function chordRead(pitches, pref) {
    const pcs = [...new Set(pitches.map(mod12))], low = mod12(Math.min(...pitches)), order = [low, mod12(pref)].filter(r => pcs.includes(r)).concat(pcs);
    for (const r of order) { const t = Q_BY_SET[relKey(pcs, r)]; if (t) return {root: r, t}; }
    return null;
  }
  const namesOf = (pitches, k) => pitches.map(p => N(p, k)).join(' ');
  function gradePlayed(q, played, opts) {
    if (!q || !q.meta || !played || !PLAY_EX.includes(q.ex)) return {redo: 'This question is answered by clicking.'};
    const m = q.meta, k = lessonKey(Object.assign({accidentals: opts && opts.accidentals}, q.key)), vel = velOf(opts && opts.vel), sq = (played.seq || []).filter(p => p >= 0 && p <= 127);
    const ans = q.heard != null ? String(q.heard) : String(q.answer), one = (notes, d) => seq([{notes, d}], vel).list;
    if (!sq.length) return {redo: 'Nothing was played.'};
    if (q.ex === 'interval') {
      const harm = m.dir === 'harm', d = [...new Set(sq)];
      if (d.length < 2) return {redo: 'Play two different notes.'};
      if (!harm && played.groups && played.groups[0] && played.groups[0].length > 1) return {redo: 'Play the two notes one after the other, in the order you heard them.'};
      const a = harm ? Math.min(d[0], d[1]) : sq[0], b = harm ? Math.max(d[0], d[1]) : sq.find(p => p !== sq[0]), size = Math.abs(b - a), dir = harm ? 'harm' : b > a ? 'up' : 'down';
      const dirOk = dir === m.dir, named = size >= 1 && size <= 12, lab = named ? IV_NAMES[size][1] : size + ' half steps';
      return {correct: dirOk && size === m.semi, choice: named && dirOk ? String(size) : null, label: lab + (harm ? '' : dir === 'up' ? ', rising' : ', falling'), sub: `${N(a, k)} ${harm ? '+' : dir === 'up' ? '↗' : '↘'} ${N(b, k)}`,
        why: !dirOk && size === m.semi ? `The size is right, but it was ${m.dir === 'up' ? 'rising' : 'falling'}, not ${dir === 'up' ? 'rising' : 'falling'}.` : !named ? 'That is wider than an octave: the interval itself is wanted, not its notes in other octaves.' : '',
        play: harm ? one([a, b], 3) : seq([{notes: [a], d: 1.5}, {notes: [b], d: 2.5}], vel).list, notes: [a, b]};
    }
    if (q.ex === 'degree') {
      if (played.groups && played.groups[0] && played.groups[0].length > 1) return {redo: 'Play one note at a time.'};
      const p = sq[0], semi = mod12(p - k.root);
      return {correct: String(semi) === ans, choice: String(semi), label: DEG12[semi], sub: N(p, k), play: one([p], 2.5), notes: [p]};
    }
    if (q.ex === 'melody') {
      const want = m.pitches, got = sq.slice(0, want.length), rel = got.map(p => p - got[0] + m.semis[0]);
      const detail = want.map((w, i) => ({want: w, p: got[i] == null ? null : got[i], ok: got[i] != null && got[i] - got[0] === w - want[0]}));
      const c = (q.choices || []).find(x => Array.isArray(x.semis) && x.semis.length === rel.length && x.semis.every((s, i) => s === rel[i]));
      return {correct: got.length === want.length && detail.every(x => x.ok), choice: c ? c.id : null, label: rel.map(melLab).join(' '), sub: namesOf(got, k), detail,
        play: seq(got.map((p, i) => ({notes: [p], d: m.durs && m.durs[i] ? m.durs[i] : i === got.length - 1 ? 2 : 1})), vel).list, notes: got};
    }
    const notes = [...new Set((played.chord && played.chord.length ? played.chord : sq).filter(p => p >= 0 && p <= 127))].sort((a, b) => a - b), pcs = [...new Set(notes.map(mod12))], low = mod12(notes[0]);
    if (pcs.length < 3) return {redo: 'Play the whole chord together (at least three different notes), then let go.'};
    const read = chordRead(notes, m.root), readName = read ? `${TYPE_BY_ID[read.t].name} (${chordNameX(makeChord(read.root, read.t), k)})` : null, play = one(notes, 3);
    if (q.ex === 'quality') {
      const want = setKey(chordIv(makeChord(0, m.t))), onRoot = pcs.includes(mod12(m.root)) ? Q_BY_SET[relKey(pcs, m.root)] : null, onLow = Q_BY_SET[relKey(pcs, low)];
      const correct = onRoot === m.t || (onLow ? onLow === m.t : onRoot ? false : pcs.some(r => relKey(pcs, r) === want));
      const root = correct ? (relKey(pcs, m.root) === want ? mod12(m.root) : relKey(pcs, low) === want ? low : pcs.find(r => relKey(pcs, r) === want)) : null;
      return correct ? {correct, choice: m.t, label: TYPE_BY_ID[m.t].name, sub: chordNameX(makeChord(root, m.t), k) + ': ' + notes.map(p => toneName(makeChord(root, m.t), p, k)).join(' '), play, notes}
        : {correct, choice: read ? read.t : null, label: read ? TYPE_BY_ID[read.t].name : 'Not one of these chords', sub: read ? chordNameX(makeChord(read.root, read.t), k) + ': ' + notes.map(p => toneName(makeChord(read.root, read.t), p, k)).join(' ') : namesOf(notes, k), play, notes};
    }
    // inversion: the notes of the chord that was named, on any root, and which of them is lowest
    const base = chordIv(makeChord(0, m.t)).map(mod12), want = setKey(base), root = [mod12(m.root)].concat(pcs).find(r => relKey(pcs, r) === want);
    if (root == null) return {correct: false, choice: null, label: readName || 'Other notes', sub: readName ? '' : namesOf(notes, k), why: `The question is about ${chordNameX(makeChord(m.root, m.t), k)}: play its notes, with the right one lowest.`, play, notes};
    const inv = base.indexOf(mod12(low - root)), ch = makeChord(root, m.t);
    return {correct: String(inv) === ans, choice: String(inv), label: INV_LABEL[inv], sub: `${inv ? chordNameX(makeChord(root, m.t, {bass: low}), k) : chordNameX(ch, k)}: ${toneName(ch, low, k)}, the ${INV_TONE[inv]}, lowest`, play, notes};
  }

  /* the lesson of melody dictation: the notes the level uses as cards (as in Scale degrees), and example phrases to follow note by note */
  function lsMelody(L, k0, o) {
    const k = quizKey(k0, L.mode || (isMinor(k0) ? 'minor' : 'major')), idx = []; for (let d = L.lo; d <= L.hi; d++) { const x = ((d % 7) + 7) % 7; if (!idx.includes(x)) idx.push(x); }
    const body = lsDegree({deg: idx.sort((a, b) => a - b)}, k, o), tonic = pitchIn(k.root, MEL_TONIC), r = earRng(7919 * (MEL_LEVELS.indexOf(L) + 1) + k.root), seen = new Set(), examples = [];
    for (let g = 0; g < 40 && examples.length < 3; g++) { const ds = melWalk(L, r), semis = ds.map(d => melSemi(k.scale, d)), id = semis.map(melLab).join(' '); if (seen.has(id)) continue; seen.add(id);
      const pitches = semis.map(s => tonic + s), tl = melTL(pitches, melDurs(L, ds.length, r), o.vel);
      examples.push({label: id, sub: namesOf(pitches, k), play: tl.list, parts: tl.marks.map((m, i) => ({t: m.t, d: m.d, label: melLab(semis[i]), name: N(pitches[i], k)}))}); }
    return Object.assign(body, {key: k, examples, exTitle: 'Example phrases: follow them note by note'});
  }

  /* ---------------------------------------------------------------- small lessons for the other Learn tabs
     circleTour(key, opts) → [{id, title, text, marks: [{ring, pos, root}], play}] : a guided walk round the circle of fifths from the key.
     voiceLessons(key, opts) → [{id, title, text, chords: [name], a: way, b: way}] with way = {label, notes: [[midi]], play, total, outer, flags, text}:
       two ways to connect the same two chords, measured by Theory.voiceLeading (the numbers on the card are computed, not written). */
  function circleTour(key, opts) {
    const k = key && key.scale ? key : {root: (key && +key.root) || 0, scale: SCALE_BY_ID.major}, o = {accidentals: (opts && opts.accidentals) || k.accidentals}, vel = velOf(opts && opts.vel);
    const mode = isMinor(k) ? 'minor' : 'major', me = T.circleKey(k.root, mode, o), kk = me.key, other = mode === 'major' ? 'minor' : 'major';
    const tri = (root, ring) => makeChord(root, ring === 'minor' ? 'm' : ring === 'dim' ? 'dim' : 'maj'), mark = (root, ring) => ({ring, pos: T.circlePos(root, ring), root: mod12(root)});
    const tl = marks => seq(marks.map(m => { const n = blockNotes(tri(m.root, m.ring), 0); return {notes: [n[0] - 12].concat(n), d: 1.5}; }).concat([{notes: [], d: 0.5}]), vel).list;
    const home = mark(me.root, mode), dom = mark(me.dominant.root, mode), sub = mark(me.subdominant.root, mode), rel = mark(me.relative.root, other), far = T.circleKey(me.root + 6, mode, o);
    const dia = T.circle(kk, o).diatonic, nm = d => chordNameX(makeChord(d.root, d.t), kk), sg = x => x.sig.words;
    const pre = mode === 'major' ? mark(me.root + 2, 'minor') : mark(me.root + 2, 'dim'), five = mark(me.root + 7, 'major');
    const D = i => dia.find(d => d.deg === i), main = [D(0), D(3), D(4)].filter(Boolean);
    const pcsOf = r => kk.scale.iv.map(i => mod12(r + i)), shared = pcsOf(me.root).filter(p => pcsOf(far.root).includes(p)).length;
    return [
      {id: 'home', title: 'Your key', text: `${cap(me.name)} sits here. The number at the edge is its key signature: ${sg(me)}. The 12 positions are the 12 key signatures, each with a major key (outer ring) and a minor key (middle ring).`, marks: [home], play: tl([home])},
      {id: 'up', title: 'Clockwise: a 5th up', text: `One step clockwise is ${me.dominant.name}, a 5th higher (${sg(me.dominant)}). Each step clockwise adds a sharp or takes away a flat, and neighbours share 6 of their 7 notes.`, marks: [home, dom], play: tl([home, dom])},
      {id: 'down', title: 'Anticlockwise: a 5th down', text: `One step the other way is ${me.subdominant.name}, a 5th lower (${sg(me.subdominant)}). These two neighbours, the dominant and the subdominant key, are the easiest keys to move to.`, marks: [home, sub], play: tl([home, sub])},
      {id: 'relative', title: 'The relative key: same notes', text: `${cap(me.relative.name)} uses exactly the same notes as ${me.name}, so it shares the position and sits on the other ring. Same signature, another home note, another mood.`, marks: [home, rel], play: tl([home, rel])},
      {id: 'chords', title: 'The chords of the key sit together', text: `The seven chords of ${me.name} are the three positions around it: major chords outside, minor chords in the middle, the diminished chord inside. The three main ones are ${main.map(d => d.rn + ' (' + nm(d) + ')').join(', ')}.`,
        marks: dia.map(d => ({ring: d.ring, pos: d.pos, root: d.root})), play: tl(main.concat(main.slice(0, 1)).map(d => mark(d.root, d.ring)))},
      {id: 'fifths', title: 'Falling 5ths lead home', text: `Every root falls a 5th: ${[pre, five, home].map(m => chordNameX(tri(m.root, m.ring), kk)).join(' → ')}. Find the three roots (${[pre, five, home].map(m => N(m.root, kk)).join(', ')}) on the outer ring: they are neighbours, read anticlockwise. That is ${mode === 'major' ? 'ii – V – I' : 'ii° – V – i'}, the strongest way home. (The chords themselves sit on different rings, so the marks do not form a line.)`,
        marks: [pre, five, home], play: tl([pre, five, home])},
      {id: 'far', title: 'Across the circle: far away', text: `Straight across sits ${far.name}, a tritone away: the most distant key, with only ${shared} of 7 notes in common. The further apart two keys are on the circle, the more a change between them is heard.`,
        marks: [home, mark(far.root, mode)], play: tl([home, mark(far.root, mode)])},
    ];
  }
  const VOICE_LESSONS = [
    {id: 'common', title: 'Keep the notes the chords share', rn: ['I', 'vi'], text: 'Two chords next to each other often share notes. Let those notes stay where they are and move only what has to move.',
      a: ['Common tones held', [[48, 60, 64, 67], [45, 60, 64, 69]]], b: ['Every voice jumps', [[48, 60, 64, 67], [45, 57, 60, 64]]]},
    {id: 'step', title: 'Move to the nearest note', rn: ['I', 'IV'], text: 'A voice that has to move goes to the closest note of the next chord, by step if it can. The chord changes; the hand hardly moves.',
      a: ['Nearest notes', [[48, 60, 64, 67], [41, 60, 65, 69]]], b: ['The same shape moved up', [[48, 60, 64, 67], [53, 65, 69, 72]]]},
    {id: 'contrary', title: 'Let the bass and the top go opposite ways', rn: ['IV', 'V'], text: 'When two chords share no note, everything has to move. If the upper voices go down while the bass goes up, the lines stay independent; if all go the same way, the chord just slides.',
      a: ['Contrary motion', [[41, 60, 65, 69], [43, 59, 62, 67]]], b: ['Everything slides up', [[41, 60, 65, 69], [43, 62, 67, 71]]]},
    {id: 'tendency', title: 'Let the restless notes resolve', rn: ['V7', 'I'], text: 'In V7 two notes pull: the leading tone wants to rise a half step to the key note, and the 7th of the chord wants to fall a step. Let them, and the chord change sounds inevitable.',
      a: ['7 rises, 4 falls', [[43, 59, 65, 67], [48, 60, 64, 67]]], b: ['Both leap away', [[43, 59, 65, 67], [36, 55, 60, 64]]]},
  ];
  function voiceLessons(key, opts) {
    const k0 = lessonKey(key), vel = velOf(opts && opts.vel), root = mod12(isMinor(k0) ? k0.root + 3 : k0.root), k = {root, scale: SCALE_BY_ID.major, accidentals: k0.accidentals}, sh = root > 6 ? root - 12 : root;
    return VOICE_LESSONS.map(x => {
      const chords = x.rn.map(r => parseRoman(r, k));
      const way = w => { const notes = w[1].map(v => v.map(p => p + sh)), R = T.voiceLeading(notes.map(n => ({notes: n, bass: n[0]})), chords, k, {strict: true}), t = R.transitions[0];
        return {label: w[0], notes, play: seq(notes.map((n, i) => ({notes: n, d: i ? 2.5 : 2})), vel).list, total: t.total, outer: t.outer.type, flags: t.flags.filter(f => !f.style).map(f => f.name), text: t.text, held: t.moves.filter(m => m.kind === 'hold').length}; };
      return {id: x.id, title: x.title, text: x.text, numerals: x.rn.join(' → '), chords: chords.map(c => chordNameX(c, k)), keyName: T.keyName(k), a: way(x.a), b: way(x.b)};
    });
  }

  return {BPM, WINDOW, PASS, EXERCISES, EX_BY_ID, levelCount, clampLevel, rng: earRng, quizKey, keyLabel, total, join, makeQuestion, check, newProgress, sanitize, record, setLevel, accuracy,
    IV_NAMES, DEG12, INV_LABEL, CAD_LABEL, cadenceChords, voiceProg, blockNotes, labelsOf,
    LESSON, AIDS, PAIRS, lesson, reviewOf, songExamples, patternItem, chordsTL: (chords, vel, each, last) => progTL(chords, velOf(vel), each || 2, last || 3).list,
    DRONE_LEN, dronePitches, drone, withDrone, newStudy, sanitizeStudy, isSeen, markSeen, noteItem, weakItems, confusions, stepOrder, pracState, practise, pracReset,
    mixPool, dailyMix, dailyDone, answerIds, circleTour, voiceLessons, VOICE_LESSONS, STEP_START, STEP_WIN, STEP_PASS, READY_MIN, READY_RATE, MIX_N,
    PATH_TRACKS, PATH_BY_ID, PATH_WIN, PATH_PASS, RUNG_RUN, BLOCK_WIN, BLOCK_PASS, pathTracksFor, pathTrackOf, pathLabel, pathState, pathDrill, pathPairDrill, pathQuestion, pathAnswer, pathPick, pathReset,
    CHORD_MS, PLAY_EX, Q_BY_SET, MEL_LEVELS, melWalk, melFits, melLab, playSpec, capNew, capFeed, capReady, capPlayed, gradePlayed};
})();

/* ============================================================ composing challenges (Learn → Challenges)
   Data + a pure checker. A challenge is a prompt with a list of requirements; the checker analyses the section the player wrote with
   Theory.analyse and answers each requirement with ✓ / ✗ and a sentence that names what it found.
     CHALLENGES: [{id, tier, title, prompt, hint, key?: {root?, mode?}, req: [requirement], answer, melody?}]
       key     = the key the challenge is written in: a fixed key ({root: 10, mode: 'major'}), any key of a mode ({mode: 'minor'}), or free
       req     = [{t: type, …}] — the types are the entries of REQ below (key, bars, chords, pattern, cadence, has, seq, modulation, bassSteps…)
       answer  = a model answer as numerals: "ii7 V7 Imaj7"; a chord may carry _k (k-th inversion), ^s (top note, semitones above the
                 key note) and :b (length in beats; default one bar); "@9:minor" starts a key region 9 semitones above the section key
     check(challenge, model, opts) → {pass, empty, items: [{ok, text, t}], note?, keyName, chords, bars, line}
       model   = the plain song model of Theory.analyse; the first section is checked
     example(challenge, key) → {key, items, melody?}; model(challenge, key) → the example as a model (it passes its own check)
     keyFor(challenge, key)  → the key a new section for this challenge gets, given the editor's key
     newProgress() / sanitize(stored) / complete(progress, id, when) / stats(progress) — the completed list (plain JSON)
   Adding a challenge is adding a row of data. */
const Challenge = (() => {
  const T = Theory;
  const TIERS = [{id: 1, name: 'First steps', blurb: 'Home, away and back: the cadences and loops every song uses.'},
    {id: 2, name: 'Building blocks', blurb: 'Named progressions, minor keys and the first chords from outside the key.'},
    {id: 3, name: 'Colour and craft', blurb: 'Jazz moves, bass lines and modal endings.'},
    {id: 4, name: 'Advanced', blurb: 'Chromatic harmony and key changes.'}];
  const FAMILY = {major: ['major'], minor: ['minor', 'harmminor', 'melminor']};
  const modeOfKey = key => (key && key.scale ? (FAMILY.major.includes(key.scale.id) ? 'major' : FAMILY.minor.includes(key.scale.id) ? 'minor' : null) : null);
  const num = x => String(+(+x).toFixed(2));
  const barsText = (a, b) => (a === b || b == null ? 'bar ' + a : 'bars ' + a + '–' + b);
  const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const hasSeventh = ch => { const s = new Set(chordIv(ch).map(mod12)); return s.has(10) || s.has(11) || (s.has(9) && s.has(3) && s.has(6)); };
  const lineOf = tokens => tokens.map(t => t.rn).join(' – ');
  const wantKey = k => (k.root != null ? T.keyName({root: mod12(k.root), scale: SCALE_BY_ID[k.mode || 'major']}) : 'a ' + k.mode + ' key');

  /* ---------------------------------------------------------------- model answers */
  // the key a challenge is written in, given the editor's key: its own root and mode where it names them
  function keyFor(ch, cur) {
    const k = (ch && ch.key) || {}, root = k.root != null ? mod12(k.root) : cur && cur.root != null ? mod12(cur.root) : 0;
    let scale = cur && cur.scale ? cur.scale.id : 'major';
    if (k.mode && !FAMILY[k.mode].includes(scale)) scale = k.mode;
    return {root, scale: SCALE_BY_ID[scale] || SCALE_BY_ID.major, accidentals: cur ? cur.accidentals : undefined};
  }
  function build(spec, key, bar) {
    bar = +bar || 4; let cur = key; const out = [];
    String(spec).trim().split(/\s+/).forEach(tok => {
      const rg = tok.match(/^@(\d+):([a-z]+)$/);
      if (rg) { cur = {root: mod12(key.root + +rg[1]), scale: SCALE_BY_ID[rg[2]] || SCALE_BY_ID.major, accidentals: key.accidentals}; return; }
      const m = tok.match(/^(.+?)(?:_(\d))?(?:\^(\d+))?(?::([\d.]+))?$/), ch = m && parseRoman(m[1], cur);
      if (!ch) return;
      if (m[2]) { const iv = chordIv(ch); ch.bass = mod12(ch.root + iv[+m[2] % iv.length]); }
      const it = {ch, key: cur, beats: m[4] ? +m[4] : bar};
      if (m[3] != null) it.top = mod12(cur.root + +m[3]);
      out.push(it);
    });
    return out;
  }
  function example(ch, cur) {
    const k = ch.key || {}, key = {root: k.root != null ? mod12(k.root) : cur && cur.root != null ? mod12(cur.root) : 0, scale: SCALE_BY_ID[k.mode || 'major'], accidentals: cur ? cur.accidentals : undefined};
    const out = {key, items: build(ch.answer, key, 4)};
    if (ch.melody) out.melody = ch.melody.map(r => mod12(key.root + r));
    return out;
  }
  const model = (ch, cur) => { const ex = example(ch, cur); return {title: ch.title, sections: [{name: 'Example', key: ex.key, meter: '4/4', items: ex.items}]}; };
  /* "Learn first": the ideas a challenge asks for, each as a small card that can be heard, taken from the ear-training lessons where they
     overlap (cadences, named progressions, chords from outside the key). → {key, keyName, cards: [{title, words, text, label, play, lesson?: {ex, level}}]}
     The first card is always the key itself (its cadence), so the ear has a home before anything else. */
  const LEARN_KIND = {secondary: /^V7?\//, tritone: /^sub/, neapolitan: /\(N\)/};
  function learn(ch, cur, opts) {
    const key = example(ch, cur).key, vel = opts && opts.vel, minor = modeOfKey(key) === 'minor', cards = [], seen = new Set();
    const add = c => { if (c && c.play && c.play.length && !seen.has(c.title)) { seen.add(c.title); cards.push(c); } };
    const ref = Ear.lesson('cadence', 1, key, {vel}).ref;
    add({title: 'Home: ' + T.keyName(key), words: 'hear the key first', text: `${minor ? 'i – iv – V – i' : 'I – IV – V – I'}: the three main chords of the key, ending at home. Everything in this challenge is heard against it.`, label: minor ? 'i – iv – V – i' : 'I – IV – V – I', play: ref.cadence});
    const cadCard = type => { const it = Ear.lesson('cadence', 4, key, {vel}).items.find(i => i.id === type); return it ? {title: it.label + ' cadence', words: it.words, text: it.text, label: it.notes, play: it.play, lesson: {ex: 'cadence', level: Math.max(1, Ear.EX_BY_ID.cadence.levels.findIndex(l => l.set.includes(type)) + 1)}} : null; };
    const romCard = test => { const it = Ear.lesson('roman', 5, key, {vel}).items.find(test); return it ? {title: it.label + ' (' + it.sub + ')', words: it.words, text: it.text, label: it.ctx.label, play: it.ctx.play, lesson: {ex: 'roman', level: 5}} : null; };
    (ch.req || []).forEach(r => {
      if (r.t === 'cadence') add(cadCard(r.type));
      else if (r.t === 'pattern' && T.patternChords(r.id, key)) { const it = Ear.patternItem(r.id, key, vel), lv = Ear.EX_BY_ID.pattern.levels.findIndex(l => l.set.some(e => e[0] === r.id));
        add({title: it.label, words: it.words, text: it.text, label: it.notes, play: it.play, lesson: lv >= 0 ? {ex: 'pattern', level: lv + 1} : null}); }
      else if (r.t === 'fnOrder') add({title: 'Tonic → subdominant → dominant → tonic', words: 'rest, away, tension, rest', text: 'Chords do three jobs. Tonic is rest, subdominant moves away, dominant is tension that wants to go home. Hear the three jobs in a row.', label: minor ? 'i – iv – V – i' : 'I – IV – V – I', play: ref.cadence, lesson: {ex: 'roman', level: 1}});
      else if (r.t === 'startTonic' || r.t === 'endTonic') add({title: 'The tonic chord', words: 'home', text: 'The chord on the key note. A phrase that starts and ends on it sounds complete.', label: T.keyName(key), play: ref.tonic, lesson: {ex: 'roman', level: 1}});
      else if (r.t === 'has' || r.t === 'seq') { const specs = r.t === 'has' ? [r.spec] : (r.specs || []);
        specs.forEach(sp => [].concat((sp && sp.kind) || []).forEach(kind => {
          if (kind === 'borrowed' && !minor) [5, 8, 10].filter(x => !sp.rel || [].concat(sp.rel).includes(x)).forEach(rel => add(romCard(i => i.meta.root === mod12(key.root + rel) && !/\//.test(i.id))));
          else if (LEARN_KIND[kind]) add(romCard(i => LEARN_KIND[kind].test(i.id))); }));
        if (r.t === 'has' && r.spec && r.spec.rel === 7 && minor) add(cadCard('authentic')); }
      else if (r.t === 'modulation') add(cadCard('authentic'));
    });
    return {key: {root: key.root, scale: key.scale.id}, keyName: T.keyName(key), cards};
  }

  /* ---------------------------------------------------------------- requirements: (context, requirement) → {ok, text} */
  function fits(tk, s) {
    const inl = (v, x) => [].concat(v).includes(x);
    if (s.rel != null && !inl(s.rel, tk.rel)) return false;
    if (s.q && !inl(s.q, tk.q)) return false;
    if (s.kind && !inl(s.kind, tk.origin.kind)) return false;
    if (s.resolves != null && tk.origin.resolves !== s.resolves) return false;
    if (s.fn && !inl(s.fn, tk.fn)) return false;
    if (s.inv != null && (tk.bass !== tk.ch.root) !== s.inv) return false;
    if (s.seventh != null && hasSeventh(tk.ch) !== s.seventh) return false;
    if (s.bassRel != null && mod12(tk.bass - tk.key.root) !== mod12(s.bassRel)) return false;
    return true;
  }
  const at = tk => `${tk.name} (bar ${tk.bar})`;
  const CAD_WANT = {authentic: 'an authentic cadence (V → I)', half: 'a half cadence (a stop on V)', plagal: 'a plagal cadence (IV → I)', deceptive: 'a deceptive cadence (V → vi)',
    modal: 'a modal cadence (a close without a leading tone, such as ♭VII → i)', perfect: 'a perfect authentic cadence (V → I, both in root position, the tonic note on top)',
    imperfect: 'an imperfect authentic cadence (V → I with one chord inverted, or with the 3rd or 5th on top)'};
  const FN_WORD = {T: 'tonic', S: 'subdominant', D: 'dominant'};
  const REL_WORD = {relative: 'the relative key', dominant: 'the dominant key', subdominant: 'the subdominant key', parallel: 'the parallel key'};
  const HOW_WORD = {pivot: 'a pivot chord', secondary: 'a secondary dominant', dominant: "the new key's dominant", iiV: 'a ii–V of the new key', direct: 'a direct key change', parallel: 'a change of mode'};
  // the cadence that lands on chord i (the chord before a restruck arrival chord makes it, as in Theory.cadences)
  function cadenceOn(c, i) {
    const it = c.sec.items, key = it[i].key; let a = i - 1;
    if (a < 0) return {cad: null, a: -1};
    if ([0, 7].includes(mod12(it[i].ch.root - key.root))) while (a > 0 && it[a].ch.root === it[i].ch.root) a--;
    return {cad: T.cadenceOf(it[a].ch, it[i].ch, key, a > 0 ? it[a - 1].ch : null, it[i], it[a]), a};
  }
  const REQ = {
    key(c, r) {
      const m = modeOfKey(c.key), ok = (r.root == null || c.key.root === mod12(r.root)) && (!r.mode || m === r.mode);
      return {ok, text: ok ? `The section is in ${c.sec.keyName}.` : `The section is in ${c.sec.keyName}; the challenge asks for ${wantKey(r)}. Set the key in the header, or use "Start in a new section".`};
    },
    bars(c, r) {
      const b = c.sec.bars, lo = r.n != null ? r.n : r.min != null ? r.min : 0, hi = r.n != null ? r.n : r.max != null ? r.max : 1e9, ok = b > lo - 1e-6 && b < hi + 1e-6;
      const want = r.n != null ? num(r.n) : r.max == null ? 'at least ' + num(lo) : num(lo) + ' to ' + num(hi);
      return {ok, text: ok ? `${num(b)} bars long.` : `${num(b)} bar${+num(b) === 1 ? '' : 's'} so far; the challenge asks for ${want}. (Each chord's length is set on its slot.)`};
    },
    chords(c, r) { const ok = c.n >= r.min; return {ok, text: ok ? `${c.n} chords.` : `${c.n} chord${c.n === 1 ? '' : 's'} so far; write at least ${r.min}.`}; },
    distinct(c, r) { const d = new Set(c.tk.map(t => t.rel + t.cls)).size, ok = d >= r.min; return {ok, text: ok ? `${d} different chords.` : `Only ${d} different chord${d === 1 ? '' : 's'}; use at least ${r.min}.`}; },
    diatonic(c) {
      const out = c.tk.filter(t => t.origin.kind !== 'diatonic' && t.origin.kind !== 'harmonic-minor');
      return {ok: !out.length, text: !out.length ? `Every chord belongs to ${c.sec.keyName}.` : `${at(out[0])} has notes from outside ${c.sec.keyName}; use only the chords of the key (the Diatonic tab).`};
    },
    startTonic(c) { const t = c.tk[0], ok = t.rel === 0 && (t.cls === 'M' || t.cls === 'm'); return {ok, text: ok ? `Starts at home, on ${t.rn}.` : `Starts on ${t.rn} (${t.name}), not on the tonic chord.`}; },
    endTonic(c) { const t = c.tk[c.n - 1], ok = t.rel === 0 && (t.cls === 'M' || t.cls === 'm'); return {ok, text: ok ? `Ends at home, on ${t.rn}.` : `Ends on ${t.rn} (${t.name}), not on the tonic chord.`}; },
    pattern(c, r) {
      const found = c.sec.patterns.filter(p => p.id === r.id), len = p => p.numerals.split(' – ').length, good = found.find(p => !r.min || len(p) >= r.min);
      const mode = c.key.scale.iv.includes(4) ? 'major' : 'minor', def = T.PATTERNS.find(p => p.id === r.id && p.mode === mode) || T.PATTERNS.find(p => p.id === r.id);
      const label = r.label || (def ? def.name : r.id);
      if (good) return {ok: true, text: `${good.name} in ${barsText(good.bars[0], good.bars[1])}: ${good.numerals}.`};
      if (found.length) return {ok: false, text: `${found[0].name} found, but only ${len(found[0])} chords long; the challenge asks for ${r.min} or more.`};
      return {ok: false, text: `No ${label} found${r.need || def ? ' (' + (r.need || def.numerals) + ')' : ''}. Your chords read ${lineOf(c.tk)} in ${c.sec.keyName}.`};
    },
    cadence(c, r) {
      const want = CAD_WANT[r.sub] || CAD_WANT[r.type];
      if (c.n < 2) return {ok: false, text: `A cadence needs at least two chords; the challenge asks for ${want}.`};
      let i = c.n - 1, where = 'The section ends with', where2 = 'At the end';
      if (typeof r.at === 'number') {
        i = c.tk.findIndex(t => Math.abs(t.start + t.beats - r.at * c.bar) < 1e-6);
        where = `Bar ${r.at} ends with`; where2 = `At the end of bar ${r.at}`;
        if (i < 0) return {ok: false, text: c.sec.bars < r.at - 1e-6 ? `The section is shorter than ${r.at} bars, so there is no phrase ending at bar ${r.at} yet.` : `No chord ends at the end of bar ${r.at} (one is held across the bar line), so there is no phrase ending there.`};
        if (i < 1) return {ok: false, text: `${where2} there is only one chord so far; a cadence needs two.`};
      }
      const x = cadenceOn(c, i), cad = typeof r.at === 'number' ? x.cad : c.sec.cads[i], pair = `${c.tk[x.a].rn} → ${c.tk[i].rn}`;
      if (!cad) return {ok: false, text: `${where2} the chords go ${pair}, which is no cadence. The challenge asks for ${want}.`};
      const nm = /^(Aeolian|Phrygian|Lydian)/.test(cad.name) ? cad.name : cad.name.charAt(0).toLowerCase() + cad.name.slice(1), an = /^[aeiou]/.test(nm) ? 'an ' : 'a ';
      if (cad.type !== r.type) return {ok: false, text: `${where} ${an}${nm} (${pair}); the challenge asks for ${want}.`};
      if (r.sub && cad.sub !== r.sub) {
        if (r.sub === 'perfect') return {ok: false, text: `${where} ${an}${nm} (${pair}), not a perfect one. Put both chords in root position and the tonic note on top of the last chord (pin the top note with ‹ › on the slot).`};
        if (r.sub === 'imperfect') return {ok: false, text: `${where} ${an}${nm} (${pair}), which is too final here. Make it imperfect: invert V or I, or put the 3rd or 5th on top of the last chord.`};
        return {ok: false, text: `${where} ${an}${nm} (${pair}); the challenge asks for ${want}.`};
      }
      return {ok: true, text: `${where} ${an}${nm} (${pair}).`};
    },
    has(c, r) {
      const hit = c.tk.filter(t => fits(t, r.spec)), min = r.min || 1;
      if (hit.length >= min) return {ok: true, text: `${r.label[0].toUpperCase() + r.label.slice(1)}: ${list(hit.slice(0, 4).map(t => `${t.name} (${t.origin.label && t.origin.label !== t.rn ? t.origin.label : t.rn}, bar ${t.bar})`))}.`};
      if (r.spec.resolves === true) { const near = c.tk.find(t => fits(t, Object.assign({}, r.spec, {resolves: undefined})) && t.origin.resolves != null);
        if (near) { const nx = c.tk[near.i + 1]; return {ok: false, text: `${at(near)} is ${near.origin.label || r.label}, but ${nx ? 'it goes on to ' + nx.name : 'nothing follows it'}: it should resolve to ${noteName(near.origin.tgt, near.key)}. Put that chord right after it.`}; } }
      return {ok: false, text: `No ${r.label} yet${hit.length ? ' (' + hit.length + ' of ' + min + ')' : ''}. ${r.need || ''}`.trim()};
    },
    all(c, r) { const bad = c.tk.find(t => !fits(t, r.spec)); return {ok: !bad, text: !bad ? `Every chord is ${r.label}.` : `${at(bad)} is not ${r.label}.`}; },
    seq(c, r) {
      const L = r.specs.length; let part = null;
      for (let i = 0; i < c.n; i++) {
        let j = 0; while (j < L && c.tk[i + j] && fits(c.tk[i + j], r.specs[j])) j++;
        if (j === L) return {ok: true, text: `${r.label[0].toUpperCase() + r.label.slice(1)}: ${c.tk.slice(i, i + L).map(t => t.name).join(' → ')} (${barsText(c.tk[i].bar, c.tk[i + L - 1].endBar)}).`};
        if (j > 0 && (!part || j > part.j)) part = {i, j};
      }
      if (part) { const nx = c.tk[part.i + part.j], prev = c.tk[part.i + part.j - 1], w = r.specs[part.j].label || 'the next chord of the pattern';
        return {ok: false, text: `${at(prev)} is ${r.specs[part.j - 1].label || 'right'}, but ${nx ? 'it is followed by ' + nx.name + ', not by ' + w : 'nothing follows it: add ' + w}.`}; }
      return {ok: false, text: `No ${r.label} yet. ${r.need || ''}`.trim()};
    },
    fnOrder(c, r) {
      // a cadential 6-4 (the tonic chord over the dominant note, going to V) is part of the dominant
      const fnOf = t => { const nx = c.tk[t.i + 1]; return t.rel === 0 && mod12(t.bass - t.key.root) === 7 && nx && nx.rel === 7 && nx.fn === 'D' ? 'D' : t.fn; };
      const runs = []; c.tk.forEach(t => { const f = fnOf(t), L = runs[runs.length - 1]; if (L && L.fn === f) L.to = t; else runs.push({fn: f, from: t, to: t}); });
      const words = r.order.map(f => FN_WORD[f]).join(' → ');
      for (let i = 0; i + r.order.length <= runs.length; i++) if (r.order.every((f, j) => runs[i + j].fn === f))
        return {ok: true, text: `${words[0].toUpperCase() + words.slice(1)}: ${c.tk.slice(runs[i].from.i, runs[i + r.order.length - 1].to.i + 1).map(t => t.rn).join(' – ')}.`};
      return {ok: false, text: `The functions do not run ${words} yet. Yours go ${runs.map(x => x.fn || '?').join(' → ')} (T = tonic, S = subdominant, D = dominant).`};
    },
    modulation(c, r) {
      const ch = c.sec.changes;
      if (!ch.length) return {ok: false, text: 'No key change is marked in this section. Mark where the new key starts with a key region (⇄ Modulate inserts one with its paths).'};
      const hit = ch.find(x => x.relation.id === r.relation && (!r.how || r.how.includes(x.how.kind)));
      if (hit) return {ok: true, text: `Bar ${hit.bar}: ${hit.fromName} → ${hit.toName}, ${hit.relation.text.split(' (')[0]}, reached by ${HOW_WORD[hit.how.kind] || hit.how.kind}.`};
      const rel = ch.find(x => x.relation.id === r.relation);
      if (rel) return {ok: false, text: `Bar ${rel.bar}: ${rel.toName} is the right key, but it is reached by ${HOW_WORD[rel.how.kind] || rel.how.kind}; the challenge asks for ${list(r.how.map(h => HOW_WORD[h])).replace(/ and /, ' or ')}. A pivot chord belongs to both keys and sits right at the change.`};
      return {ok: false, text: `The section moves from ${ch[0].fromName} to ${ch[0].toName} (${ch[0].relation.text.split(' (')[0]}); the challenge asks for ${REL_WORD[r.relation] || r.relation}${r.target ? ' (' + r.target + ')' : ''}.`};
    },
    bassSteps(c, r) {
      const step = (a, b) => { const d = mod12(b - a); return d === 1 || d === 2 || d === 10 || d === 11; };
      let best = null;
      for (let i = 0; i < c.n;) { let e = i; while (e + 1 < c.n && step(c.tk[e].bass, c.tk[e + 1].bass)) e++;
        const run = {i, e, len: e - i + 1, inv: c.tk.slice(i, e + 1).some(t => t.bass !== t.ch.root)};
        if (!best || (run.len >= r.min && run.inv && !(best.len >= r.min && best.inv)) || (run.len > best.len && !(best.len >= r.min && best.inv))) best = run;
        i = e + 1; }
      const notes = best ? c.tk.slice(best.i, best.e + 1).map(t => noteName(t.bass, t.key)).join(' → ') : '';
      if (best && best.len >= r.min && best.inv) return {ok: true, text: `The bass walks by step through ${best.len} chords (${notes}), using an inversion.`};
      if (best && best.len >= r.min) return {ok: false, text: `The bass does move by step (${notes}), but every chord stands on its root. Use at least one inversion or slash chord (‹ › on a slot) to make the line.`};
      return {ok: false, text: `The longest stepwise run in the bass is ${best ? best.len : 0} chord${best && best.len === 1 ? '' : 's'}${best && best.len > 1 ? ' (' + notes + ')' : ''}; the challenge asks for ${r.min} in a row. Inversions (‹ › on a slot) let the bass take a chord's 3rd or 5th.`};
    },
    melody(c, r) {
      const chordAt = b => c.tk.find(t => t.start <= b * c.bar + 1e-6 && t.start + t.beats > b * c.bar + 1e-6);
      for (let b = 0; b < r.rels.length; b++) { const t = chordAt(b), note = noteName(c.key.root + r.rels[b], c.key);
        if (!t) return {ok: false, text: `Bar ${b + 1} has no chord yet; its melody note is ${note}.`};
        if (!chordPcsX(t.ch).includes(mod12(c.key.root + r.rels[b]))) return {ok: false, text: `Bar ${b + 1}: ${t.name} does not contain the melody note ${note}. Choose a chord that has ${note} in it.`}; }
      return {ok: true, text: `Every bar's chord contains its melody note (${r.rels.map(x => noteName(c.key.root + x, c.key)).join(' – ')}).`};
    },
    changed(c, r) {
      const chordAt = b => c.tk.find(t => t.start <= b * c.bar + 1e-6 && t.start + t.beats > b * c.bar + 1e-6);
      const n = r.orig.filter((rel, b) => { const t = chordAt(b); return t && t.rel !== mod12(rel); }).length, ok = n >= r.min;
      return {ok, text: ok ? `${n} of ${r.orig.length} bars have a new chord.` : `${n === 0 ? 'No bar differs' : 'Only ' + n + ' bar' + (n === 1 ? ' differs' : 's differ')} from the original (${r.origText}); change at least ${r.min}.`};
    },
  };

  function check(ch, mdl, opts) {
    const res = T.analyse(mdl || {sections: []}), sec = res.sections && res.sections[0];
    if (!sec || sec.empty) return {pass: false, empty: true, items: [{ok: false, t: 'empty', text: 'There are no chords in this section yet. Write your answer in the editor, then check again.'}], keyName: '', chords: 0, bars: 0, line: ''};
    const c = {sec, tk: sec.tokens, n: sec.tokens.length, key: sec.key, bar: sec.bar};
    const reqs = (ch.key ? [Object.assign({t: 'key'}, ch.key)] : []).concat(ch.req);
    const items = reqs.map(r => { let x; try { x = REQ[r.t] ? REQ[r.t](c, r) : {ok: false, text: 'Unknown requirement: ' + r.t}; } catch (e) { x = {ok: false, text: 'This requirement could not be checked on these chords.'}; } return {ok: !!x.ok, text: x.text, t: r.t}; });
    const out = {pass: items.every(x => x.ok), empty: false, items, keyName: sec.keyName, chords: c.n, bars: sec.bars, line: sec.tokens.map(t => t.name).join(' – '), numerals: lineOf(sec.tokens)};
    // the right chords under the wrong key setting: say so
    if (!out.pass && ch.key && !items[0].ok && !(opts && opts.noRetry) && sec.items.every(it => T.sameKey(it.key, sec.key))) {
      const k = {root: ch.key.root != null ? mod12(ch.key.root) : sec.key.root, scale: SCALE_BY_ID[ch.key.mode || 'major'], accidentals: sec.key.accidentals};
      const again = check(ch, {sections: [{name: sec.name, key: k, bar: sec.bar, meter: sec.meter, items: sec.items.map(it => Object.assign({}, it, {key: k}))}]}, {noRetry: true});
      if (again.pass) out.note = `Your chords do work in ${T.keyName(k)}: only the section's key setting is different. Set the key to ${T.keyName(k)} in the header and check again.`;
    }
    return out;
  }

  /* ---------------------------------------------------------------- the challenges */
  const BORROW_NEED = 'In a major key, try the minor iv, ♭VI or ♭VII (the Borrowed tab lists them).';
  const C = (id, tier, title, prompt, hint, key, req, answer, extra) => Object.assign({id, tier, title, prompt, hint, key: key || null, req, answer}, extra);
  const CHALLENGES = [
    // ---- 1 · first steps
    C('home', 1, 'Home, away, home', 'Write four chords from the key that start on the tonic chord, leave it, and come back to it.',
      'The tonic chord (I in major, i in minor) is home. Any other chords of the key are "away". Use the Diatonic tab so that every chord belongs to the key.', null,
      [{t: 'chords', min: 4}, {t: 'diatonic'}, {t: 'startTonic'}, {t: 'endTonic'}, {t: 'distinct', min: 3}], 'I vi IV I'),
    C('fullstop', 1, 'A full stop', 'End a phrase with an authentic cadence: the dominant chord, then the tonic.',
      'V → I is the full stop of harmony. V holds the leading tone, the note a half step under the key note, and that note pulls home. In a minor key, use the major V.', null,
      [{t: 'chords', min: 3}, {t: 'cadence', type: 'authentic', at: 'end'}], 'I IV V I'),
    C('half', 1, 'A comma: the half cadence', 'Write a 4-bar phrase that ends on the dominant chord, V.',
      'A phrase that stops on V sounds open, like a comma or a question. Any chord except V itself can come before it; IV → V and ii → V are the usual ways in.', null,
      [{t: 'bars', n: 4}, {t: 'cadence', type: 'half', at: 'end'}], 'I vi IV V'),
    C('amen', 1, 'Amen', 'End a phrase with a plagal cadence: the subdominant chord, then the tonic.',
      'IV → I is the "Amen" at the end of a hymn. It closes softly, because IV has no leading tone.', null,
      [{t: 'chords', min: 3}, {t: 'cadence', type: 'plagal', at: 'end'}], 'I V IV I'),
    C('tsdt', 1, 'The sentence of harmony', 'Write a phrase whose chords run tonic → subdominant → dominant → tonic.',
      'Chords do three jobs. Tonic (I, vi, iii) is rest. Subdominant (IV, ii) moves away. Dominant (V, vii°) is tension that wants to go home. T → S → D → T is the basic sentence; the badge on every chord shows its job.', null,
      [{t: 'fnOrder', order: ['T', 'S', 'D', 'T']}, {t: 'endTonic'}], 'I ii V I'),
    C('doowop', 1, 'The 50s progression in G', 'Write I – vi – IV – V in G major.',
      'Tonic, its relative minor, the subdominant, the dominant: G, Em, C, D. Each chord leads to the next, and V pulls the loop back to its start.', {root: 7, mode: 'major'},
      [{t: 'pattern', id: 'doowop', label: '50s progression', need: 'I – vi – IV – V'}], 'I vi IV V'),
    C('axis', 1, 'Four chords in A minor', 'Write the four-chord pop loop from its minor side, in A minor: i – ♭VI – ♭III – ♭VII.',
      'Am, F, C, G: the same four chords as C – G – Am – F, started on the minor chord. It never makes a full stop, so it can go round for ever.', {root: 9, mode: 'minor'},
      [{t: 'pattern', id: 'axis', label: 'axis progression', need: 'i – ♭VI – ♭III – ♭VII'}], 'i bVI bIII bVII'),
    // ---- 2 · building blocks
    C('iiVI', 2, 'ii – V – I in B♭', 'Write a ii – V – I in B♭ major.',
      'Predominant, dominant, tonic, with the roots falling in 5ths: Cm, F, B♭. With sevenths it is Cm7 – F7 – B♭maj7, the backbone of jazz.', {root: 10, mode: 'major'},
      [{t: 'pattern', id: 'iiVI', label: 'ii–V–I', need: 'ii – V – I'}], 'ii7 V7 Imaj7'),
    C('deceptive', 2, 'The detour', 'Make a deceptive cadence: set up the dominant, then land on vi instead of I.',
      'V promises the tonic. vi shares two notes with I, so it sounds like home seen from the side: the phrase has to go on. In a minor key the surprise chord is ♭VI.', null,
      [{t: 'chords', min: 3}, {t: 'cadence', type: 'deceptive', at: 'end'}], 'I IV V vi'),
    C('minorV', 2, 'A real dominant in minor', 'In a minor key, close a phrase with the major V going to i.',
      'The natural minor scale gives a minor v, with no pull. Raising its 3rd makes a major V (E or E7 in A minor): that raised note is the leading tone, borrowed from harmonic minor.', {mode: 'minor'},
      [{t: 'has', spec: {rel: 7, q: ['maj', 'dom']}, label: 'major V', need: 'Find it in the Diatonic tab under harmonic minor, or in Borrowed.'}, {t: 'cadence', type: 'authentic', at: 'end'}], 'i iv V7 i'),
    C('andalusian', 2, 'Andalusian cadence in D minor', 'Write the Andalusian cadence in D minor: i – ♭VII – ♭VI – V.',
      'Dm, C, B♭, A: the bass walks down four notes from the tonic to the dominant, and the major V (A) pulls back to the start. The sound of flamenco.', {root: 2, mode: 'minor'},
      [{t: 'pattern', id: 'andalusian', label: 'Andalusian cadence', need: 'i – ♭VII – ♭VI – V, with a major V'}], 'i bVII bVI V'),
    C('canon', 2, 'The Canon bass in D', "Write the Pachelbel progression in D major: I – V – vi – iii – IV – I – IV – V (the first five chords are enough).",
      'D, A, Bm, F♯m, G, D, G, A. The roots fall a 4th, then rise a step, three times over.', {root: 2, mode: 'major'},
      [{t: 'pattern', id: 'canon', label: 'Canon progression', need: 'I – V – vi – iii – IV …'}], 'I V vi iii IV I IV V'),
    C('mixo', 2, 'Classic rock: ♭VII – IV – I', 'In a major key, reach the tonic through ♭VII and IV.',
      '♭VII is the major chord a whole step under the tonic (B♭ in C major), borrowed from Mixolydian. ♭VII → IV → I falls home in 4ths, with no leading tone anywhere.', {mode: 'major'},
      [{t: 'pattern', id: 'mixo', label: '♭VII–IV–I', need: '♭VII – IV – I'}], 'I bVII IV I'),
    C('borrowed', 2, 'One borrowed chord', 'In a major key, use one chord borrowed from the parallel minor: iv, ♭VI or ♭VII.',
      'The parallel minor has the same tonic and a darker scale. Its chords can visit the major key: in C major they are Fm (iv), A♭ (♭VI) and B♭ (♭VII). Start on I so the ear knows the key.', {mode: 'major'},
      [{t: 'chords', min: 3}, {t: 'startTonic'}, {t: 'has', spec: {kind: ['borrowed', 'backdoor'], rel: [5, 8, 10]}, label: 'borrowed chord (iv, ♭VI or ♭VII)', need: BORROW_NEED}], 'I IV iv I'),
    C('secondary', 2, 'A secondary dominant that resolves', 'Add a secondary dominant and let it resolve to its target chord.',
      'Any major or minor chord of the key can get its own dominant, the major chord (or 7th chord) a 5th above it. In C major, A7 is the V of Dm (V7/ii) and E7 is the V of Am (V7/vi). It only makes sense when the target chord comes next.', null,
      [{t: 'has', spec: {kind: 'secondary', resolves: true}, label: 'secondary dominant that resolves', need: 'The Secondary tab lists them with their targets.'}], 'I V7/vi vi IV'),
    C('period', 2, 'Question and answer', 'Write an 8-bar section in two phrases: end bar 4 with a half cadence and bar 8 with an authentic cadence.',
      'This is a "period". The first phrase (the antecedent) stops on V and leaves a question; the second (the consequent) starts the same way and answers it with V → I.', null,
      [{t: 'bars', n: 8}, {t: 'cadence', type: 'half', at: 4}, {t: 'cadence', type: 'authentic', at: 'end'}], 'I IV I V I IV V I'),
    // ---- 3 · colour and craft
    C('turnaround', 3, 'Jazz turnaround', 'Write a I – vi – ii – V turnaround in which every chord is a seventh chord.',
      'From vi the roots fall in 5ths back to I. As seventh chords in C major: Cmaj7 – Am7 – Dm7 – G7.', {mode: 'major'},
      [{t: 'pattern', id: 'turnaround', label: 'I–vi–ii–V turnaround', need: 'I – vi – ii – V'}, {t: 'all', spec: {seventh: true}, label: 'a seventh chord'}], 'Imaj7 vi7 ii7 V7'),
    C('bassline', 3, 'A bass line that walks', 'Make the bass move by step through four or more chords in a row, using at least one inversion.',
      'An inversion puts the 3rd or 5th of a chord in the bass. C – G/B – Am – C/G – F gives the bass line C B A G F. Use ‹ › on a slot to turn a chord over, or pick a slash chord.', null,
      [{t: 'bassSteps', min: 4}], 'I V_1 vi I_2 IV'),
    C('blues', 3, '12-bar blues in A', 'Write a 12-bar blues in A.',
      'Three lines of four bars: I I I I, then IV IV I I, then V IV I V. In a blues the chords are dominant 7ths: A7, D7 and E7.', {root: 9, mode: 'major'},
      [{t: 'bars', n: 12}, {t: 'pattern', id: 'blues', label: '12-bar blues', need: 'I I I I – IV IV I I – V IV I V, one chord per bar'}], 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7'),
    C('fifths', 3, 'Falling fifths', 'Write a chain of four or more chords whose roots each fall a 5th to the next.',
      'Falling a 5th (or rising a 4th) is the strongest root motion there is. Inside one key the chain runs iii – vi – ii – V – I. On the circle of fifths it is a walk anticlockwise.', null,
      [{t: 'pattern', id: 'circle', min: 4, label: 'chain of falling fifths', need: 'for example iii – vi – ii – V – I'}], 'iii vi ii V I'),
    C('minoriiV', 3, 'Minor ii – V – i in C minor', 'Write a minor ii – V – i in C minor.',
      'In minor the ii chord is diminished (Dø7 or D°), V is major (G7) and the tonic is minor: Dm7♭5 – G7 – Cm.', {root: 0, mode: 'minor'},
      [{t: 'pattern', id: 'iiVi', label: 'minor ii–V–i', need: 'ii° – V – i'}], 'iiø7 V7 i'),
    C('picardy', 3, 'Picardy third', 'In a minor key, end with an authentic cadence onto the major tonic chord.',
      'A minor piece that closes on the major I: the raised 3rd of the last chord is the "Picardy third". Use the major V before it.', {mode: 'minor'},
      [{t: 'chords', min: 3}, {t: 'has', spec: {kind: 'picardy'}, label: 'major tonic at the end (Picardy third)', need: 'Make the last chord the major chord on the key note.'}, {t: 'cadence', type: 'authentic', at: 'end'}], 'i iv V I'),
    C('aeolian', 3, 'Home without a leading tone', 'In a minor key, close with ♭VI – ♭VII – i.',
      'Two major chords climb by whole steps into the minor tonic (F – G – Am in A minor). No leading tone, and still a strong close: the "Aeolian cadence" of rock and film music.', {mode: 'minor'},
      [{t: 'pattern', id: 'aeolian', label: 'Aeolian cadence', need: '♭VI – ♭VII – i'}, {t: 'cadence', type: 'modal', at: 'end'}], 'i bVI bVII i'),
    C('backdoor', 3, 'The backdoor', 'In a major key, reach the tonic through the backdoor: iv – ♭VII7 – I.',
      'A ii–V borrowed from the parallel minor side. In C major: Fm7 – B♭7 – C. The tonic is reached from a whole step below instead of from V.', {mode: 'major'},
      [{t: 'pattern', id: 'backdoor', label: 'backdoor ii–V', need: 'iv – ♭VII7 – I, with a dominant 7th on ♭VII'}], 'I iv7 bVII7 I'),
    C('cliche', 3, 'Line cliché', 'Hold one minor chord while a single voice steps down: i – i(maj7) – i7 – i6.',
      'The chord stays; one note inside it walks down by half steps from the root (A – G♯ – G – F♯ over A minor). Motion inside a standing harmony.', {mode: 'minor'},
      [{t: 'pattern', id: 'cliche', label: 'line cliché', need: 'the same chord three or more times, as m – m(maj7) – m7 – m6'}], 'i i(maj7) i7 i6'),
    C('reharm', 3, 'Reharmonise a melody', 'The melody E – F – D – C (one note per bar, in C major) is usually harmonised C – F – G – C. Keep the melody, and put a different chord under at least two of its notes.',
      'A melody note can be the root, 3rd, 5th or 7th of a chord. E is in C, Am and Em; F is in F, Dm and G7; D is in G, Dm and Bø7; C is in C, Am and F. One chord per bar; every chord must contain its bar\'s melody note.', {root: 0, mode: 'major'},
      [{t: 'bars', n: 4}, {t: 'melody', rels: [4, 5, 2, 0]}, {t: 'changed', orig: [0, 5, 7, 0], origText: 'C – F – G – C', min: 2}], 'vi ii7 V7 I', {melody: [4, 5, 2, 0]}),
    // ---- 4 · advanced
    C('neapolitan', 4, 'Neapolitan before V', 'In a minor key, put the Neapolitan chord (♭II) right before V.',
      'The Neapolitan is the major chord a half step above the tonic (B♭ in A minor), usually with its 3rd in the bass (N⁶). It is a dark predominant: ♭II → V → i.', {mode: 'minor'},
      [{t: 'seq', specs: [{kind: 'neapolitan', label: 'the Neapolitan'}, {rel: 7, q: ['maj', 'dom', 'sus'], label: 'V'}], label: 'Neapolitan → V', need: 'The Substitutes tab has the Neapolitan (♭II).'}], 'i bII_1 V7 i'),
    C('tritone', 4, 'Tritone substitute', 'Replace a dominant by its tritone substitute and resolve it down a half step.',
      'The dominant 7th a tritone away shares the two tension notes of V7. In C major, D♭7 stands in for G7 and slides down to C: Dm7 – D♭7 – Cmaj7.', null,
      [{t: 'has', spec: {kind: 'tritone', resolves: true}, label: 'tritone substitute that resolves', need: 'The Substitutes tab lists them (subV7).'}], 'ii7 bII7 Imaj7'),
    C('mediant', 4, 'A chromatic mediant', 'Use a chromatic mediant: a major or minor chord a 3rd away from the tonic that does not belong to the key.',
      'Chords a 3rd apart share one or two notes, so the change is smooth and still startling: C → E, C → A♭ or C → E♭ in C major. The colour of film music.', null,
      [{t: 'chords', min: 3}, {t: 'startTonic'}, {t: 'has', spec: {kind: ['mediant', 'borrowed'], rel: [3, 4, 8, 9], q: ['maj', 'min']}, label: 'chromatic mediant', need: 'The Chromatic tab lists the mediants of the key.'}], 'I III IV I'),
    C('period2', 4, 'Imperfect, then perfect', 'Write an 8-bar period with two authentic cadences: an imperfect one at bar 4 and a perfect one at bar 8.',
      'Both phrases end V → I, but the first must sound less final. Imperfect: V or I is inverted, or the last chord has its 3rd or 5th on top. Perfect: both chords in root position and the tonic note on top (pin the top note with ‹ › on the slot).', null,
      [{t: 'bars', n: 8}, {t: 'cadence', type: 'authentic', sub: 'imperfect', at: 4}, {t: 'cadence', type: 'authentic', sub: 'perfect', at: 'end'}], 'I IV V_1 I^4 I ii V^2 I^0'),
    C('modrel', 4, 'To the relative minor', 'Start in a major key and modulate to its relative minor through a pivot chord. Close with an authentic cadence in the new key.',
      'The relative minor starts on the 6th note of the major scale (A minor for C major) and shares all its chords. A pivot chord is heard in both keys: Dm is ii in C major and iv in A minor. After it, the new V (E7) and i confirm the key. ⇄ Modulate inserts such a path and marks the key region.', {mode: 'major'},
      [{t: 'modulation', relation: 'relative', how: ['pivot'], target: 'the minor key a minor 3rd below'}, {t: 'cadence', type: 'authentic', at: 'end'}], 'I vi @9:minor iv V7 i'),
    C('moddom', 4, 'To the dominant key', 'Start in a major key and modulate to its dominant key. Close with an authentic cadence in the new key.',
      'The dominant key lies a 5th up (G major for C major) and has one more sharp (or one flat fewer). Its own dominant (D7) is the V/V of the old key: once it resolves to G and stays there, G is the new home. ⇄ Modulate inserts such a path and marks the key region.', {mode: 'major'},
      [{t: 'modulation', relation: 'dominant', target: 'the major key a 5th up'}, {t: 'cadence', type: 'authentic', at: 'end'}], 'I vi @7:major V7 I'),
  ];
  const BY_ID = Object.fromEntries(CHALLENGES.map(c => [c.id, c]));

  /* ---------------------------------------------------------------- the completed list (plain JSON, kept with the ear-training score) */
  const newProgress = () => ({v: 1, done: {}});
  const int = (x, lo) => { x = typeof x === 'number' || typeof x === 'string' ? Math.round(+x) : NaN; return Number.isFinite(x) ? Math.max(lo, x) : lo; };
  // whatever was stored → a valid sheet; entries of challenges this version does not know are kept (a newer version may have written them)
  function sanitize(p) {
    const out = newProgress(); if (!p || typeof p !== 'object' || !p.done || typeof p.done !== 'object') return out;
    Object.keys(p.done).slice(0, 500).forEach(id => { const e = p.done[id]; if (!/^[\w-]{1,40}$/.test(id) || e == null) return;
      const o = typeof e === 'object' ? e : {t: e}; out.done[id] = {t: int(o.t, 0), n: int(o.n, 1), last: int(o.last != null ? o.last : o.t, 0)}; });
    return out;
  }
  function complete(p, id, when) {
    p = p && p.done ? p : sanitize(p); if (!BY_ID[id]) return {progress: p, first: false};
    const t = int(when, 0), e = p.done[id], first = !e;
    if (e) { e.n++; e.last = t; } else p.done[id] = {t, n: 1, last: t};
    return {progress: p, first};
  }
  function stats(p) {
    const done = (p && p.done) || {}, tiers = TIERS.map(t => { const all = CHALLENGES.filter(c => c.tier === t.id); return {id: t.id, name: t.name, total: all.length, done: all.filter(c => done[c.id]).length}; });
    return {total: CHALLENGES.length, done: CHALLENGES.filter(c => done[c.id]).length, tiers, next: (CHALLENGES.find(c => !done[c.id]) || {}).id || null};
  }
  return {TIERS, CHALLENGES, BY_ID, REQ: Object.keys(REQ), check, build, example, model, learn, keyFor, modeOfKey, newProgress, sanitize, complete, stats};
})();

const Engine = {toneWeight, SHARPS, FLATS, SCALES, SCALE_BY_ID, TYPES, TYPE_BY_ID, STYLES, TEMPLATES, TEMPLATE_GROUPS, TEMPLATE_STYLES, templateStyle, templateLike, mod12,
  makeChord, chordKey, chordPcs: chordPcsX, chordIv, chordName: chordNameX, longName, noteName, toneName, rootName, roman, romanBase,
  harmonicFunction, FN_NAMES, intervalLabelIn, identify, scalePcs, inScale, outsideCount, diatonic, stacked, borrowed,
  secondary, substitutions, chromatic, exotic, voice, parseRoman, applyTemplate, templateToks, templateHalves, suggestNext, substitutesFor,
  generateProgression, diatonicShift, variations, METERS, meterOf, groupStarts, accentAt, nrChain, nrRandom, nrNotes, nrPc, NR_OPS, NR_INFO, NR_PRESETS, invCount, invCountOf, adjustIv, typeOf, passes, invLadder, invTones, invBassPc, invIndexOf, invName, bassMotion, Theory, Ear, Challenge};
if (typeof module !== 'undefined') module.exports = Engine;
