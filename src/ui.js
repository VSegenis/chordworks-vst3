// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* ChordWorks — UI. Runs inside Max [jweb] (window.max present) or standalone in a browser. */
'use strict';
const E = Engine, ML = Melody, MO = Modulation, RH = Rhythm, DT = Detect;
const MAX = (typeof window !== 'undefined' && window.max) ? window.max : null;
const VST = !!(MAX && MAX.vst);   // the VST3 plugin (vst/): it has no Part devices, every part always has a MIDI channel of its own
const HOST = VST ? 'the project' : 'Live', KEPT = VST ? 'project' : 'Live Set', TAKE = VST ? 'drag' : 'write';   // what the texts call the program around this page, and where the song is kept
const $app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);

/* ------------------------------------------------------------ state */
const DEFAULTS = {
  v: 1, root: 0, scale: 'major', acc: 'auto',
  size: 'all', cx: 2, tab: 'diatonic', stackStep: 2,
  style: 'close', voiceLead: true, bass: false, oct: 0,
  prog: [], sel: -1, bpm: 110, loop: true,
  gen: {length: 4, adventure: 0.25, ending: 'loop', startTonic: true, bassMotion: 'roots'},
  trig: {mode: 'prog', base: 36, thru: true}, vel: 100,
  followLive: false, writeTarget: 0, writeWhat: 'both', view: 'chords',
  M: JSON.parse(JSON.stringify(Melody.MEL_DEFAULTS)),
  R: JSON.parse(JSON.stringify(Rhythm.R_DEFAULTS)), keysPlay: 'chord', sync: true,
  det: {res: 0, ignoreShort: true, capture: false, capBeats: 4}, hintDone: false,
  V: {voices: 0, rootless: false, rangeOn: false, low: 48, high: 79, top: 'free', topTarget: 76},
  perf: {latch: false, mods: true, layers: false},
  sections: null, cur: 0, song: null, playMode: 'section', meter: '4/4',
  out: {split: false, bus: 1},   // Split: bass / arp go to ChordWorks Part devices on this bus
  mod: {root: null, scale: 'major', cadence: false, sevenths: false, beats: 4, region: true},
  theory: {on: true, open: true},   // theory hints: cadence tags on the slots + the "Why?" panel (open = not collapsed)
};
let S = JSON.parse(JSON.stringify(DEFAULTS));
let F = null;              // focused chord {ch, from:'browser'|'slot', i}
let pop = null;            // open popover id
let status = {text: MAX ? 'Ready' : 'Standalone preview — sound via browser synth', err: false};
let playing = -1, trigOn = new Set(), isPlaying = false;
let lastAudition = null;
let undoStack = [], redoStack = [];
let reg = [];              // chord registry for the current render
// one page, two places: the device face is low, the editor is high. Only the editor's window sends winsize: after that the page is the editor at any height
let isEditorWin = false;
const ROLE = () => (!isEditorWin && window.innerHeight < 260 ? 'face' : 'editor');
const IS_MAC = /Mac|iPhone|iPad/.test((typeof navigator !== 'undefined' && navigator && (navigator.platform || navigator.userAgent)) || 'Mac');
const MODK = IS_MAC ? '⌘' : 'Ctrl+', REDOK = IS_MAC ? '⇧⌘Z' : 'Ctrl+Shift+Z';   // shortcut names as this computer writes them

const METER = () => (RH.METERS[S.meter] ? S.meter : '4/4');
// a rhythm pattern's display name (odd-meter patterns are generated on first use)
const patName = id => { if (id && !RH.RHYTHM_BY_ID[id]) RH.patternString(id, S.R); const r = RH.RHYTHM_BY_ID[id]; return r ? r[1] : (id === 'custom' ? 'Custom' : String(id || '')); };
const BAR = () => RH.meterOf(METER()).bar;
const LEN_STEPS = {'4/4': [1, 2, 3, 4, 6, 8, 12, 16], '3/4': [1, 1.5, 2, 3, 6, 9, 12], '6/8': [1.5, 3, 6, 9, 12], '12/8': [1.5, 3, 6, 12, 18, 24],
  '5/4 (3+2)': [1, 2, 3, 5, 10, 15, 20], '5/4 (2+3)': [1, 2, 3, 5, 10, 15, 20], '7/4 (4+3)': [1, 2, 3, 4, 7, 14, 21],
  '7/8 (2+2+3)': [0.5, 1, 1.5, 2, 3.5, 7, 10.5, 14], '7/8 (3+2+2)': [0.5, 1, 1.5, 2, 3.5, 7, 10.5, 14], '7/8 (2+3+2)': [0.5, 1, 1.5, 2, 3.5, 7, 10.5, 14]};
const key = () => ({root: S.root, scale: E.SCALE_BY_ID[S.scale] || E.SCALE_BY_ID.major, accidentals: S.acc});
const filt = () => ({size: S.size, cx: S.cx});
const toKey = kk => ({root: kk.root, scale: E.SCALE_BY_ID[kk.scale] || E.SCALE_BY_ID.major, accidentals: S.acc});
function slotKey(i) { for (let j = Math.min(i, S.prog.length - 1); j >= 0; j--) if (S.prog[j] && S.prog[j].key) return toKey(S.prog[j].key); return key(); }
function keyChangeAt(i) { if (!S.prog[i] || !S.prog[i].key) return null; const a = slotKey(i), b = i > 0 ? slotKey(i - 1) : key(); return MO.sameKey(a, b) ? null : a; }
const liveNoteName = n => E.SHARPS[n % 12].replace('♯', '#') + (Math.floor(n / 12) - 2);

/* ---------------------------------------------------------- song sections
   S.prog / S.R / S.M always mirror the section being edited (S.sections[S.cur]). */
// fill in melody/arp settings added since a section was saved
function normM(M) {
  if (!M) return JSON.parse(JSON.stringify(ML.MEL_DEFAULTS));
  M.mel = Object.assign({}, ML.MEL_DEFAULTS.mel, M.mel); M.arp = Object.assign({}, ML.MEL_DEFAULTS.arp, M.arp);
  if (M.playBass == null) M.playBass = true;
  return M;
}
function ensureSections() {
  if (!Array.isArray(S.sections) || !S.sections.length) S.sections = [{name: 'A', prog: S.prog, R: S.R, M: S.M}];
  if (S.cur == null || S.cur >= S.sections.length) S.cur = 0;
  if (!Array.isArray(S.song)) S.song = [{s: 0, n: 1}];   // an emptied song stays empty (undo / redo / reload agree)
  S.sections.forEach(x => { if (x.M) normM(x.M); if (x.R) x.R = Object.assign({}, RH.R_DEFAULTS, x.R); });
  const sec = S.sections[S.cur]; S.prog = sec.prog || []; S.R = sec.R || S.R; S.M = normM(sec.M || S.M); loadSecKey(sec);
}
// each section has its own key, scale and meter (older sections take the current ones)
function loadSecKey(sec) { if (sec.root != null) S.root = sec.root; if (sec.scale) S.scale = sec.scale; if (sec.meter && RH.METERS[sec.meter]) S.meter = sec.meter; }
function syncCur() { if (S.sections && S.sections[S.cur]) Object.assign(S.sections[S.cur], {prog: S.prog, R: S.R, M: S.M, root: S.root, scale: S.scale, meter: S.meter}); }
const secMeter = sec => (sec && sec.meter && RH.METERS[sec.meter]) ? sec.meter : METER();
const secBar = sec => RH.meterOf(secMeter(sec)).bar;
const nextName = () => { const used = new Set(S.sections.map(x => x.name)); for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!used.has(c)) return c; return 'S' + (S.sections.length + 1); };
function switchSection(i) {
  if (i === S.cur || !S.sections[i]) return;
  syncCur(); S.cur = i;
  const sec = S.sections[i]; S.prog = sec.prog; S.R = sec.R; S.M = normM(sec.M); loadSecKey(sec);
  S.sel = -1; F = null; seatFresh(); changed(); setStatus('Editing section ' + sec.name + ' · ' + MO.keyLabel(key()) + ' · ' + METER());
  if (isPlaying && !songMode() && !S.prog.length) stopPlay();
}
function withSection(i, fn) {
  syncCur();
  const keep = {prog: S.prog, R: S.R, M: S.M, root: S.root, scale: S.scale, meter: S.meter}, sec = S.sections[i];
  S.prog = sec.prog; S.R = sec.R; S.M = sec.M; loadSecKey(sec);
  try { return fn(); } finally { Object.assign(S, keep); }
}
// undo covers chords, rhythm, sections and song; of the melody/arp side only what replaces hand work (bar locks, the step sequencer, the rhythm grid: commit(true)), not its sliders and switches
function snapshot(withM) { syncCur(); return JSON.stringify({prog: S.prog, sel: S.sel, root: S.root, scale: S.scale, R: S.R, sections: S.sections.map(x => ({name: x.name, prog: x.prog, R: x.R, root: x.root, scale: x.scale, meter: x.meter, M: withM ? x.M : undefined})), cur: S.cur, song: S.song, meter: S.meter}); }
let oneStep = false;
// several changes as one step for Undo
function asOne(f, withM) { commit(withM); oneStep = true; try { f(); } finally { oneStep = false; } }
function commit(withM) { if (oneStep) return; undoStack.push(snapshot(withM)); if (undoStack.length > 120) undoStack.shift(); redoStack = []; }
function restore(snap) {
  const o = JSON.parse(snap); S.sel = o.sel; if (o.root != null) S.root = o.root; if (o.scale) S.scale = o.scale;
  if (o.meter) S.meter = o.meter;
  if (o.sections) {
    const now = S.sections || [], used = new Set(), pick = new Array(o.sections.length).fill(null);
    // the snapshot kept its melody settings (meter change, library load, delete…): use them
    o.sections.forEach((x, i) => { if (x.M) pick[i] = 'own'; });
    // otherwise: the current section with the same name first, then the one at the same position
    o.sections.forEach((x, i) => { if (pick[i]) return; const y = now[i]; if (y && y.name === x.name && !used.has(y)) { used.add(y); pick[i] = y; } });   // (two sections may share a name)
    o.sections.forEach((x, i) => { if (pick[i]) return; const same = now.find(y => y.name === x.name && !used.has(y)); if (same) { used.add(same); pick[i] = same; } });
    o.sections.forEach((x, i) => { if (pick[i]) return; const y = now[i]; if (y && !used.has(y)) { used.add(y); pick[i] = y; } });
    o.sections.forEach((x, i) => { x.M = normM(pick[i] === 'own' ? x.M : JSON.parse(JSON.stringify(pick[i] && pick[i].M ? pick[i].M : ML.MEL_DEFAULTS))); });   // never share one M
    S.sections = o.sections; S.cur = o.cur || 0; S.song = o.song; ensureSections(); }
  else { S.prog = o.prog; if (o.R) S.R = o.R; }
}

/* ---------------------------------------------------------- Max bridge */
function toMax(...a) { if (MAX) try { MAX.outlet(...a); } catch (e) { console.error(e); } }
// long messages (whole songs, writes) go in chunks: Max messages and JS argument lists both have limits
function toMaxBulk(cmd, args) {
  if (!MAX) return;
  if (args.length < 6000) return toMax(cmd, ...args);
  toMax('bulkbegin');
  for (let i = 0; i < args.length; i += 6000) toMax('bulkadd', ...args.slice(i, i + 6000));
  toMax('bulkend', cmd);
}
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const b64d = s => decodeURIComponent(escape(atob(s)));
/* The state travels to Max, and is stored in the Live Set, as ONE symbol, and a Max symbol holds at most 32767 characters:
   it is LZW-compressed (9–16 bit codes over the UTF-8 bytes), then base64, with the prefix LZ1. Older Sets hold plain base64 JSON ("eyJ…"). */
function lzwPack(str) {
  const dict = new Map(), out = []; let next = 256, width = 9, w = '', acc = 0, nb = 0;
  const emit = c => { acc |= c << nb; nb += width; while (nb >= 8) { out.push(String.fromCharCode(acc & 255)); acc >>>= 8; nb -= 8; } };
  for (let i = 0; i < str.length; i++) {
    const c = str[i], wc = w + c;
    if (wc.length === 1 || dict.has(wc)) { w = wc; continue; }
    emit(w.length === 1 ? w.charCodeAt(0) : dict.get(w));
    if (next < 65536) { dict.set(wc, next++); if (next > (1 << width) && width < 16) width++; }
    w = c;
  }
  if (w) emit(w.length === 1 ? w.charCodeAt(0) : dict.get(w));
  if (nb > 0) out.push(String.fromCharCode(acc & 255));
  return out.join('');
}
function lzwUnpack(bin) {
  const dict = []; let next = 256, width = 9, acc = 0, nb = 0, pos = 0, prev = null; const out = [];
  const entry = k => k < 256 ? String.fromCharCode(k) : dict[k - 256];
  while (true) {
    const encNext = prev == null ? 256 : Math.min(65536, next + 1);   // the packer is one entry ahead of us
    while (encNext > (1 << width) && width < 16) width++;
    while (nb < width && pos < bin.length) { acc |= bin.charCodeAt(pos++) << nb; nb += 8; }
    if (nb < width) break;
    const k = acc & ((1 << width) - 1); acc >>>= width; nb -= width;
    let e;
    if (k < next) e = entry(k); else if (k === next && prev != null) e = prev + prev[0]; else throw new Error('bad packed state');
    out.push(e);
    if (prev != null && next < 65536) { dict[next - 256] = prev + e[0]; next++; }
    prev = e;
  }
  return out.join('');
}
const STATE_MAX = 32000;   // characters of one Max symbol we allow ourselves (the hard limit is 32767)
const packState = json => 'LZ1' + btoa(lzwPack(unescape(encodeURIComponent(json))));
const unpackState = sym => { sym = String(sym); return sym.slice(0, 3) === 'LZ1' ? decodeURIComponent(escape(lzwUnpack(atob(sym.slice(3))))) : b64d(sym); };
let saveT = null, applyingRemote = false, stateTooBig = false;
// In Live a page stores nothing until Max has sent the state saved in the Live Set ('loadstate') or said there is none ('nostate'):
// a page that is still on its defaults must never overwrite a stored song.
let stateKnown = !MAX; let savePending = false;
function stateIsKnown() { if (stateKnown) return; stateKnown = true; setupNew(); if (ROLE() === 'face') firstRun(); if (savePending) { savePending = false; save(); } }
function save() {
  if (applyingRemote) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    if (!stateKnown) { savePending = true; return; }   // kept for when Max has answered
    syncCur();
    const json = JSON.stringify(S);
    if (!MAX) { try { localStorage.setItem('chordlab', json); } catch (e) {} return; }
    const packed = packState(json);
    // (the plugin keeps a song of any size)
    // too long for one Max symbol: it would arrive cut off and the Set would reopen empty. Keep the last good save and say so.
    if (!VST && packed.length > STATE_MAX) { stateTooBig = true; return setStatus('This song is too big to store in the ' + KEPT + ': the last changes are NOT saved. Save sections to the 📚 Library, or delete sections you no longer need', true); }
    if (stateTooBig) { stateTooBig = false; setStatus('Saved in the ' + KEPT + ' again'); }
    toMax('state', packed);
  }, 350);
}
// a damaged or hand-written state must never stop the page: what cannot be drawn is dropped, what would loop is clamped (a state the editor wrote passes unchanged)
const saneSlots = a => (Array.isArray(a) ? a : []).filter(sl => sl && typeof sl === 'object' && sl.ch && typeof sl.ch === 'object' && Number.isInteger(sl.ch.root) && sl.ch.root >= 0 && sl.ch.root < 12 && typeof sl.ch.t === 'string' && E.TYPE_BY_ID[sl.ch.t] && typeof sl.beats === 'number' && sl.beats > 0 && sl.beats < 1e4);
const sameLen = (a, b) => (Array.isArray(a) && a.length === b.length ? a : b);
function saneState(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('not a ChordWorks state');
  if (o.prog != null) o.prog = sameLen(o.prog, saneSlots(o.prog));
  if (o.sections != null) { o.sections = Array.isArray(o.sections) ? o.sections.filter(x => x && typeof x === 'object' && !Array.isArray(x)) : null;
    if (o.sections) o.sections.forEach(x => { x.name = String(x.name == null ? '?' : x.name); x.prog = sameLen(x.prog, saneSlots(x.prog)); if (x.scale != null && !E.SCALE_BY_ID[x.scale]) delete x.scale; if (x.root != null && !(Number.isInteger(x.root) && x.root >= 0 && x.root < 12)) delete x.root; }); }
  if (o.gtr != null && (typeof o.gtr !== 'object' || Array.isArray(o.gtr))) delete o.gtr;
  if (o.gen && o.gen.like && o.gen.like.name === 'Minor plagal / soul') o.gen.like.name = 'Minor circle of fifths';   // (its name before 0.10.2)
  if (o.mine != null && (typeof o.mine !== 'object' || Array.isArray(o.mine))) delete o.mine;
  if (o.bs != null && (typeof o.bs !== 'object' || Array.isArray(o.bs))) delete o.bs;
  if (o.drum != null && (typeof o.drum !== 'object' || Array.isArray(o.drum))) delete o.drum;
  if (o.song != null) o.song = Array.isArray(o.song) ? sameLen(o.song, o.song.filter(e => e && typeof e === 'object' && Number.isInteger(e.s) && e.s >= 0)) : null;
  if (o.song) o.song.forEach(e => { if (!(e.n >= 1 && e.n <= 64)) e.n = 1; });
  if (o.cur != null && !(Number.isInteger(o.cur) && o.cur >= 0)) o.cur = 0;
  if (o.sel != null && !Number.isInteger(o.sel)) o.sel = -1;
  if (o.scale != null && !E.SCALE_BY_ID[o.scale]) delete o.scale;
  if (o.root != null && !(Number.isInteger(o.root) && o.root >= 0 && o.root < 12)) delete o.root;
  // numbers that drive loops: an integer in its range, or the default
  const int = (h, k, lo, hi) => { if (h && typeof h === 'object' && h[k] != null && !(Number.isInteger(h[k]) && h[k] >= lo && h[k] <= hi)) delete h[k]; };
  int(o, 'oct', -3, 3); int(o, 'vel', 1, 127); int(o.trig, 'base', 0, 127); int(o.V, 'low', 0, 127); int(o.V, 'high', 0, 127); int(o.V, 'topTarget', 0, 127); if (o.V && typeof o.V === 'object' && ![0, 3, 4, 5, 6].includes(o.V.voices)) delete o.V.voices;
  const secs = (o.sections || []).concat([o]);
  secs.forEach(x => { (Array.isArray(x.prog) ? x.prog : []).forEach(sl => { if (sl.oct != null && !(Number.isInteger(sl.oct) && Math.abs(sl.oct) <= 6)) sl.oct = 0; });
    if (x.M && typeof x.M === 'object' && x.M.seed != null && !Number.isFinite(x.M.seed)) delete x.M.seed; if (x.R && x.R.bassGen && typeof x.R.bassGen === 'object' && !Number.isFinite(x.R.bassGen.seed)) x.R.bassGen.seed = 1;
    const mel = x.M && x.M.mel, bg = x.R && x.R.bassGen; int(mel, 'low', 0, 127); int(mel, 'high', 0, 127); int(bg, 'low', 0, 127); int(bg, 'high', 0, 127);
    if (x.R && typeof x.R === 'object') LEAD_KEYS.forEach(k => { const ld = x.R[k]; if (ld && typeof ld === 'object') { int(ld, 'low', 0, 127); int(ld, 'high', 0, 127); int(ld, 'oct', -12, 12); if (ld.busy != null && !Number.isFinite(ld.busy)) delete ld.busy; } }); });
  return o;
}
/* A guitar saved before it was a part of its own played instead of the chords, under the Chords button and with their Gate, Strum and Accents.
   It becomes: the guitar as it was, the chords silent. The mark is on the guitar itself: Library items have no version. play false: it was switched off with that button (pads played it all the same) */
function ownGuitar(x) {
  const g = x && x.R && typeof x.R === 'object' ? x.R.guitar : null; if (!g || typeof g !== 'object' || Array.isArray(g) || g.own) return;
  const R = x.R, G = x.R.guitar = Object.assign({}, g, {own: 1}); if (!g.on) return;
  ['gate', 'strum', 'accent'].forEach(k => { G[k] = Number.isFinite(R[k]) ? R[k] : RH.R_DEFAULTS[k]; });
  if (!x.M || typeof x.M !== 'object') x.M = normM(null);
  if (x.M.playChords === false) G.play = false; x.M.playChords = false;
}
/* A lead guitar saved as a style of the melody: it becomes the lead, the melody gets the settings back it had before and is silent (the lead was what played) */
const LEAD_OLD = ['low', 'high', 'phrase', 'rests', 'pickup', 'contour', 'leap', 'repeat', 'chordTone', 'vel', 'human'];
function ownLead(x) {
  const M = x && x.M, m = M && typeof M === 'object' ? M.mel : null, K = m && typeof m === 'object' ? ML.leadKind(m.style) : null; if (!K) return;
  const L = {on: true, style: m.style, seed: M.seed || 1, busy: m.density, scale: m.scale || '', feel: m.feel, tech: m.tech || 'some', locks: m.locks || null, lockSig: m.lockSig || null}, p = m.pre || {}, plays = M.mode !== 'arp' && m.rsrc !== 'grid';
  LEAD_OLD.forEach(k => { const d = K.set[k] != null ? K.set[k] : ML.MEL_DEFAULTS.mel[k]; if (typeof m[k] === typeof d && m[k] !== d) L[k] = m[k]; });
  Object.keys(K.set).forEach(k => { if (m[k] !== K.set[k]) return; if (p[k] == null) delete m[k]; else m[k] = p[k]; }); delete m.pre; delete m.tech; m.style = ML.MEL_DEFAULTS.mel.style; if (!plays) return;
  m.locks = m.lockSig = null; if (M.playMel === false) L.play = false; M.playMel = false; x.R = x.R && typeof x.R === 'object' ? x.R : {}; if (!x.R.lead) x.R.lead = L;
}
function loadState(json) {
  const keep = S;
  try { const o = saneState(JSON.parse(json)); (o.sections || []).concat([o]).forEach(x => { ownGuitar(x); ownLead(x); }); S = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), o); S.gen = Object.assign({}, DEFAULTS.gen, o.gen); S.trig = Object.assign({}, DEFAULTS.trig, o.trig);
    S.mod = Object.assign({}, DEFAULTS.mod, o.mod);
    S.theory = Object.assign({}, DEFAULTS.theory, o.theory);
    S.R = Object.assign({}, RH.R_DEFAULTS, o.R);
    S.det = Object.assign({}, DEFAULTS.det, o.det);
    S.V = Object.assign({}, DEFAULTS.V, o.V);
    S.perf = Object.assign({}, DEFAULTS.perf, o.perf);
    S.out = Object.assign({}, DEFAULTS.out, o.out); delete S.out.ch;
    ensureSections();
    if (!o.keysPlay && o.M && o.M.keysArp) S.keysPlay = 'arp';
    const m = o.M || {}; S.M = Object.assign(JSON.parse(JSON.stringify(ML.MEL_DEFAULTS)), m); S.M.arp = Object.assign({}, ML.MEL_DEFAULTS.arp, m.arp); S.M.mel = Object.assign({}, ML.MEL_DEFAULTS.mel, m.mel); seatFresh(); return true; }
  catch (e) { console.error('bad state', e); S = keep; return false; }   // all or nothing: never a half-loaded state
}
if (MAX) {
  MAX.bindInlet('nostate', stateIsKnown);
  MAX.bindInlet('loadstate', b64 => { const firstLoad = !stateKnown;
    // this page holds a song that is too big to store: the older state another page just saved must not replace it
    if (stateTooBig && !firstLoad) return setStatus('This song is still too big to store in the ' + KEPT + ': what was changed on the device was not taken over. Save sections to the 📚 Library, or delete sections you no longer need', true);
    gotState = true; stateKnown = true; savePending = false; clearTimeout(saveT); applyingRemote = true; let json = null, ok = false; try { json = unpackState(b64); } catch (e) { console.error('bad state', e); }
    if (json != null) ok = loadState(json); { const I = IDEA(); if (ok && I.at && I.at !== ideaSeen) { if (!firstLoad && I.r && S.prog.length) addRoll(ideaOf(I.r).name); ideaSeen = I.at; } }   // rolled on the device face: it joins the editor's ideas
    if (S.view !== 'learn') earStop(); evMap = null; F = null; render(); sendPads(); if (firstLoad && (GOUT() || leadPlays())) checkParts(); if (!partsMissing()) partsFound(); toMax('sync', S.sync ? 1 : 0); applyingRemote = false;
    if (firstLoad) { if (ok) setStatus('Restored from the ' + KEPT); else setStatus('The song stored in this ' + KEPT + ' could not be read: starting empty (the stored one is replaced when you change something)', true); } });
  MAX.bindInlet('livescale', (root, ...rest) => { liveScale = {root, ivs: rest.filter(x => typeof x === 'number'), name: rest.filter(x => typeof x === 'string').join(' ')}; if (S.followLive) applyLiveScale(); else render(); });
  MAX.bindInlet('tempo', bpm => { liveTempo = bpm; gtrTempoMoved(bpm); });
  MAX.bindInlet('winsize', (w, h) => winSize(w, h));
  MAX.bindInlet('parts', (n, ...f) => { partInfo = []; for (let i = 0; i < n; i++) partInfo.push([f[2 * i] | 0, f[2 * i + 1] | 0, f[2 * n + i] | 0]);
    if (partsMissing() && isPlaying) setStatus(partWarn = 'No ' + partsWanted().find(([p]) => partCount(p) <= 0)[1] + ' Part is listening on bus ' + BUS() + ' (⇶ Outputs)', true); else if (!partsMissing()) partsFound();
    const gp = document.querySelectorAll('.gpart');   // the Guitar tab: only the answer changes, so an open menu stays open
    if (pop === 'outputs') render(); else { gp.forEach(x => { x.innerHTML = partStatusHTML(); }); const b = document.querySelector('[data-act="outpop"]'); if (b) b.textContent = '⇶ Outputs' + outsMark(); } });
  MAX.bindInlet('spos', pos => stepFromSong(pos));
  MAX.bindInlet('clipnotes', (len, name, bar, n, ...rest) => { const notes = []; for (let i = 0; i + 3 < rest.length; i += 4) notes.push({p: rest[i], t: rest[i + 1], d: rest[i + 2], v: rest[i + 3]}); setDetSource(String(name), notes, len, bar); });
  MAX.bindInlet('livein', (p, v) => liveIn(p, v));
  MAX.bindInlet('earnote', (p, v) => earNoteIn(p, v));
  MAX.bindInlet('mods', (...ids) => { liveMods = new Set(ids.map(String).filter(x => x !== 'none')); paintMods(); if (VST || ROLE() === 'face') sendPads(true); });
  MAX.bindInlet('notein', (p, v, kind, slot) => { lastIn = {p, v, kind: String(kind), slot}; paintNoteIn(); });
  MAX.bindInlet('learned', p => {
    learning = false; drumLearn = null;
    let k = p | 0; const black = [1, 3, 6, 8, 10].includes(k % 12);
    if (black) k -= 1;   // trigger slots run on white keys
    S.trig.base = k;
    if (S.trig.mode === 'off') S.trig.mode = 'prog';
    changed();
    setStatus('Trigger keys now start at ' + liveNoteName(k) + (black ? ' (white key below the one you pressed)' : '') + ' — that key plays slot 1');
  });
  MAX.bindInlet('drumnote', (w, p) => { const was = drumLearn; drumLearn = null; learning = false;   // (one Learn at a time, whichever page asked)
     const n = was && drumName(was); if (n) setDrum({[was]: p | 0}, n + ' note: ' + liveNoteName(p | 0)); });   // (the device only knows a drum is waited for: which one, the page that asked remembers. The other page hears it too and leaves it alone)
  MAX.bindInlet('syncstate', (on, live, armed) => { liveRunning = !!live; if (S.sync) { isPlaying = !!armed; if (!armed) playing = -1; paintPlaying(); } const b = document.querySelector('[data-act="sync"]'); if (b) b.title = VST ? (live ? 'The project is playing: ChordWorks follows its bars' : 'The project is stopped') : live ? 'Live is playing: ChordWorks follows its bars' : 'Live is stopped'; });
  MAX.bindInlet('seqpos', i => { if (!S.sync) isPlaying = i >= 0; setPlayingIndex(i);
    if (i < 0) return movePlayhead(-1);
    const m = songPosOf(i), st = ML.slotStarts(S.prog).starts;
    if (!m) movePlayhead(st[i] || 0); else movePlayhead(m.sec === S.cur ? st[m.slot] || 0 : -1); });
  MAX.bindInlet('trig', (i, on) => { if (on) trigOn.add(i); else trigOn.delete(i); paintPlaying(); });
  MAX.bindInlet('msg', (...a) => setStatus(a.join(' '), false));
  MAX.bindInlet('err', (...a) => setStatus(a.join(' '), true));
} else {
  try { const j = localStorage.getItem('chordlab'); if (j) loadState(j); } catch (e) {}
}
let liveScale = null, liveTempo = null, liveRunning = false, learning = false, lastIn = null, liveMods = new Set();
function noteInText() {
  if (!lastIn) return 'in: —';
  const r = lastIn.kind === 'slot' ? '→ slot ' + lastIn.slot : lastIn.kind === 'latched' ? '→ slot ' + lastIn.slot + ' (latched)' : lastIn.kind === 'mod' ? '→ ' + (MOD_INFO[lastIn.slot] ? MOD_INFO[lastIn.slot][1] : 'modifier') : '→ ' + lastIn.kind;
  return `in: ${liveNoteName(lastIn.p)} (${lastIn.p}) ${r}`;
}
function noteInTitle() {
  const keys = padKeys(S.trig.mode === 'prog' ? S.prog.length : 7);
  const range = keys.length ? liveNoteName(keys[0]) + '–' + liveNoteName(keys[keys.length - 1]) : 'off';
  return 'Last MIDI note ChordWorks received (' + (VST ? '' : 'Live naming: ') + 'middle C = C3). Trigger keys: ' + range;
}
function paintNoteIn() {
  document.querySelectorAll('.notein').forEach(el => {
    el.textContent = noteInText(); el.title = noteInTitle();
    el.className = 'notein ' + (lastIn ? 'k-' + lastIn.kind : '');
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  });
}
function applyLiveScale() {
  if (!liveScale) return;
  const ivs = liveScale.ivs.length ? liveScale.ivs.join(',') : null;
  let sc = ivs && E.SCALES.find(s => s.iv.join(',') === ivs);
  if (!sc) sc = E.SCALES.find(s => s.live === liveScale.name);
  if (sc) { S.scale = sc.id; S.root = liveScale.root; setStatus('Following Live: ' + E.noteName(S.root, key()) + ' ' + sc.name); }
  else setStatus('Live scale "' + liveScale.name + '" is not in ChordWorks yet', true);
  render(); save(); sendPads();
}
function setStatus(t, err) { status = {text: t, err: !!err}; const el = document.querySelector('.status'); if (el) { el.textContent = t; el.title = t; el.className = 'status' + (err ? ' err' : ''); } }

/* ---------------------------------------------------------- audio (standalone) */
const Synth = {
  ctx: null, act: [],
  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.comp = this.ctx.createDynamicsCompressor(); this.comp.connect(this.ctx.destination);
    this.master = this.ctx.createGain(); this.master.gain.value = 0.16; this.master.connect(this.comp);
  },
  play(notes, vel) {
    this.ensure(); if (!this.ctx) return; this.stop();
    const t = this.ctx.currentTime, v = (vel || 100) / 127;
    for (const n of notes) {
      const f = 440 * Math.pow(2, (n - 69) / 12);
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.5, t + 0.012); g.gain.exponentialRampToValueAtTime(v * 0.22, t + 0.6);
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(1400, t + 0.8);
      const o1 = this.ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = f; o1.detune.value = -6;
      const o2 = this.ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f; o2.detune.value = 5;
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.master); o1.start(t); o2.start(t);
      this.act.push({g, o: [o1, o2]});
    }
  },
  note(n, vel, when, dur, lead) {
    this.ensure(); if (!this.ctx) return;
    const t = Math.max(when, this.ctx.currentTime), v = (vel || 100) / 127, f = 440 * Math.pow(2, (n - 69) / 12);
    const g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass';
    const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
    if (lead) { o1.type = 'square'; o2.type = 'sawtooth'; o2.detune.value = 7; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(1800, t + 0.25);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.32, t + 0.006); g.gain.exponentialRampToValueAtTime(v * 0.16, t + 0.25); }
    else { o1.type = 'sawtooth'; o2.type = 'triangle'; o1.detune.value = -6; o2.detune.value = 5; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(1200, t + 0.8);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.28, t + 0.02); g.gain.exponentialRampToValueAtTime(v * 0.14, t + 0.7); }
    o1.frequency.value = f; o2.frequency.value = f;
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.master);
    const end = t + Math.max(0.05, dur);
    g.gain.setValueAtTime(lead ? v * 0.16 : v * 0.14, end); g.gain.exponentialRampToValueAtTime(0.0001, end + (lead ? 0.12 : 0.3));
    o1.start(t); o2.start(t); o1.stop(end + 0.35); o2.stop(end + 0.35);
    this.sched.push({g, o: [o1, o2]});
  },
  sched: [],
  stopSched() { if (!this.ctx) return; const t = this.ctx.currentTime; for (const a of this.sched) { try { a.g.gain.cancelScheduledValues(t); a.g.gain.setValueAtTime(0.0001, t + 0.02); a.o.forEach(o => o.stop(t + 0.05)); } catch (e) {} } this.sched = []; },
  stop() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    for (const a of this.act) { a.g.gain.cancelScheduledValues(t); a.g.gain.setValueAtTime(a.g.gain.value, t); a.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); a.o.forEach(o => o.stop(t + 0.4)); }
    this.act = [];
  },
};
const Out = {
  play(notes, gtr) { lastAudition = notes; if (MAX) { const to = gtr ? partOf(0, true) : heardAt(); toMax('audition', ...new Set((!gtr && (GOUT() === 1 || to) ? notes : gChord(notes)).map(p => encP(p, to)))); } else Synth.play([...new Set(notes)], S.vel); },
  stop() { if (MAX) toMax('auditionoff'); else Synth.stop(); },
};

/* ---------------------------------------------------------- voicing */
// global voicing options (style, register, voice count, rootless, range, top-note mode)
function vopts(extra) {
  const V = S.V, o = {style: S.style, inv: 'auto', oct: S.oct, bass: S.bass, voiceLead: S.voiceLead,
    voices: V.voices, rootless: V.rootless, top: V.top, topTarget: V.topTarget};
  if (V.rangeOn) { o.low = Math.min(V.low, V.high); o.high = Math.max(V.low, V.high); }
  return Object.assign(o, extra || {});
}
const customOk = sl => sl.vNotes && sl.vKey === E.chordKey(sl.ch);
function progVoicings(prog) {   // prog: another slot list to voice with the same settings (default: the section being edited)
  const out = []; let prev = null;
  (Array.isArray(prog) ? prog : S.prog).forEach(sl => {
    let v;
    if (customOk(sl)) v = {notes: sl.vNotes.slice(), upper: sl.vNotes.slice(), inv: 0, custom: true};   // hand-edited voicing
    else v = E.voice(sl.ch, vopts({inv: sl.inv, ib: sl.ib ? 1 : 0, oct: S.oct + (sl.oct || 0), prevTop: prev ? prev[prev.length - 1] : null,
      slotTop: sl.top != null && sl.topKey === E.chordKey(sl.ch) ? sl.top : null}), prev);
    out.push(v); prev = v.upper;
  });
  return out;
}
/* ---------------------------------------------------------- inversions
   A slot with an explicit inversion (sl.ib, set by the ‹ › stepper and Transform → All up / down) sounds and is named as that
   inversion: the k-th chord tone is the bass (C, 1st inv → C/E). The slot keeps its plain chord; sch() is the chord as it sounds.
   Slash chords that name their own bass (sl.ch.bass) and slots from older Sets (no ib flag) are left exactly as they were. */
const invSet = sl => !!(sl && sl.ib && typeof sl.inv === 'number');
function sch(sl) {
  if (!invSet(sl) || sl.ch.bass != null || customOk(sl)) return sl.ch;
  const pc = E.invBassPc(sl.ch, sl.inv, vopts());
  return pc == null || pc === sl.ch.root ? sl.ch : Object.assign({}, sl.ch, {bass: pc});
}
// the progression as it sounds (for names, the rhythm's bass, the bass line, writing and export)
const SP = () => S.prog.map(sl => { const c = sch(sl); return c === sl.ch ? sl : Object.assign({}, sl, {ch: c}); });
const octTxt = n => !n ? '' : ' ' + (n > 0 ? '+' : '−') + (Math.abs(n) > 1 ? Math.abs(n) + '×' : '') + '8va';
// what the inspector shows: "Auto · 1st inv", "2nd inv · C/G", "Root +8va"
function invLabel(sl, v, k) {
  if (v.custom) return 'Custom voicing';
  const c = sch(sl), auto = !(typeof sl.inv === 'number'), n = Math.max(1, E.invTones(sl.ch, vopts()).length);
  const slash = c.bass != null && c.bass !== c.root, bi = slash ? E.invIndexOf(c, c.bass) : 0;
  const shape = (((v.inv | 0) % n) + n) % n;   // how the upper voices are stacked
  return (auto ? 'Auto · ' : '') + E.invName(bi > 0 ? bi : shape) + octTxt(v.climb || 0) + (slash ? ' · ' + E.chordName(c, k) : '');
}
const INV_OCT = 2;   // the ladder reaches two octaves either way
// move a slot d steps on the inversion ladder; false when that would leave the range
function stepInv(sl, v, d) {
  let ch = sl.ch, cur;
  if (invSet(sl)) cur = sl.inv;
  else {
    if (ch.bass != null && ch.bass !== ch.root) {   // a slash chord on a chord tone is an inversion already: carry on from it
      const pure = Object.assign({}, ch); delete pure.bass;
      const tones = E.invTones(pure, vopts()), k = tones.findIndex(i => E.mod12(pure.root + i) === ch.bass);
      if (k > 0) { ch = pure; cur = k; }
    }
    if (cur == null) { const n0 = Math.max(1, E.invTones(ch, vopts()).length); cur = (((typeof sl.inv === 'number' ? sl.inv : v.inv | 0) % n0) + n0) % n0; }
    if (typeof sl.inv !== 'number' && v.upper && v.upper.length && !v.custom) {   // from Auto: start in the octave the voice leading had chosen
      const mean = a => a.reduce((x, y) => x + y, 0) / a.length, n0 = Math.max(1, E.invTones(ch, vopts()).length);
      const ref = E.voice(ch, vopts({inv: cur, ib: 1, oct: S.oct + (sl.oct || 0), top: 'free', low: null, high: null}), null).upper;
      cur += n0 * Math.max(-INV_OCT, Math.min(INV_OCT, Math.round((mean(v.upper) - mean(ref)) / 12)));
    }
  }
  const n = Math.max(1, E.invTones(ch, vopts()).length), np = cur + d;
  if (np < -INV_OCT * n || np > INV_OCT * n + n - 1) return false;
  const w = E.voice(ch, vopts({inv: np, ib: 1, oct: S.oct + (sl.oct || 0)}), null);
  if (w.notes.some(x => x < 0 || x > 127)) return false;
  if (ch !== sl.ch) { const was = E.chordKey(sl.ch), now = E.chordKey(ch); if (sl.vKey === was) sl.vKey = now; if (sl.topKey === was) sl.topKey = now; sl.ch = ch; }
  sl.inv = np; sl.ib = 1;
  return true;
}
function auditionVoicing(ch) {
  const ref = lastAudition && lastAudition.length ? lastAudition.slice(S.bass ? 1 : 0) : null;
  return E.voice(ch, vopts({prevTop: ref ? ref[ref.length - 1] : null}), ref);
}

/* ---------------------------------------------------------- pads / MIDI keys */
function whiteKeysFrom(base, n) { const out = []; let k = base; while (out.length < n) { if (![1,3,6,8,10].includes(k % 12)) out.push(k); k++; } return out; }
/* ---------------------------------------------------------- performance: black-key modifiers */
const MOD_INFO = {inv: ['Inv', 'inversion up'], oct: ['8va', 'octave up'], sev: ['7', 'add 7th'], nine: ['9', 'add 9th'], flip: ['±', 'major ↔ minor']};
const MOD_ORDER = ['inv', 'oct', 'sev', 'nine', 'flip'];
const FLIP = {maj: 'm', m: 'maj', maj7: 'm7', m7: 'maj7', '7': 'm7', add9: 'madd9', madd9: 'add9', maj9: 'm9', m9: 'maj9', '9': 'm9', '6': 'm6', m6: '6', sus4: 'sus2', sus2: 'sus4', dim: 'm', m7b5: 'm7', mMaj7: 'maj7'};
function modChord(ch, mods) {
  if (!mods.size || ch.custom || ch.poly) return ch;
  let t = ch.t;
  const sc = new Set(E.scalePcs(key())), inS = iv => sc.has(E.mod12(ch.root + iv));
  if (mods.has('flip') && FLIP[t]) t = FLIP[t];
  if (mods.has('sev')) t = ({maj: inS(11) ? 'maj7' : '7', m: 'm7', dim: inS(10) ? 'm7b5' : 'dim7', aug: 'maj7#5', sus4: '7sus4', sus2: '7sus2', add9: inS(11) ? 'maj9' : '9', madd9: 'm9'})[t] || t;
  if (mods.has('nine')) t = ({maj: 'add9', m: 'madd9', maj7: 'maj9', '7': '9', m7: 'm9', m7b5: 'm9b5', mMaj7: 'mMaj9', '6': '69', m6: 'm69', '7sus4': '9sus4'})[t] || t;
  return t === ch.t ? ch : Object.assign({}, ch, {t, fn: undefined, fnKey: undefined});
}
function withMods(ch, v, slotOct, sl) {
  const set = invSet(sl) && !v.custom;
  if (!liveMods.size) return {ch, sch: sl ? sch(sl) : ch, notes: v.notes, inv: v.inv, hasBass: v.notes.length > (v.upper || v.notes).length};
  const ch2 = modChord(ch, liveMods);
  // Inv is one step up the same ladder as the inspector's › (so it climbs, and the inversion names the bass)
  const up = liveMods.has('inv') ? 1 : 0, ib = set || up ? 1 : 0;
  const inv = (set ? sl.inv : (v.inv || 0)) + up;
  const w = E.voice(ch2, vopts({inv, ib, oct: S.oct + (slotOct || 0)}), null);
  // stay in the original chord's register (8va modifier then lifts it an octave)
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const sh = Math.round((mean(v.upper || v.notes) - mean(w.upper)) / 12) * 12 + (liveMods.has('oct') ? 12 : 0);
  const notes = w.notes.map((x, j) => (j === 0 && w.notes.length > w.upper.length) ? x : x + sh);   // bass stays put
  return {ch: ch2, sch: w.bassPc != null && w.bassPc !== ch2.root ? Object.assign({}, ch2, {bass: w.bassPc}) : ch2, notes, inv: w.inv, hasBass: w.notes.length > w.upper.length};
}
// black keys inside the trigger range → modifier index (repeats every octave from the base key)
function modKeyMap(nPads) {
  if (!S.perf.mods || S.trig.mode === 'off') return [];
  const keys = padKeys(Math.max(nPads, 1)), base = S.trig.base, top = Math.max(keys[keys.length - 1] || base, base + 11);
  const out = [];
  for (let p = base; p <= top; p++) if ([1, 3, 6, 8, 10].includes(p % 12)) {
    const blk = Math.floor((p - base) / 12), k = out.filter(x => Math.floor((x[0] - base) / 12) === blk).length;
    if (k < 5) out.push([p, k]);
  }
  return out;
}
function paintMods() {
  const t = liveMods.size ? 'mods: ' + [...liveMods].map(m => MOD_INFO[m][0]).join(' ') : '';
  document.querySelectorAll('.modsind').forEach(el => { el.textContent = t; el.style.display = t ? '' : 'none'; });
}
function padChords() {
  if (S.trig.mode === 'prog') { const v = progVoicings(); return S.prog.map((sl, i) => withMods(sl.ch, v[i], sl.oct, sl)); }
  if (S.trig.mode === 'degrees') {
    let prev = null;
    return E.diatonic(key(), {size: S.size === 'all' ? 3 : S.size, cx: 5}).map(col => {
      const ch = col.chords.find(c => S.size !== 'all' || ['maj','m','dim','aug'].includes(c.t)) || col.chords[0];
      if (!ch) return null;
      const v = E.voice(ch, vopts({prevTop: prev ? prev[prev.length - 1] : null}), prev); prev = v.upper;
      return withMods(ch, v, 0);
    }).filter(Boolean);
  }
  return [];
}
function padKeys(n) { return S.trig.mode === 'off' ? [] : whiteKeysFrom(S.trig.base, n); }
let padT = null;
function sendPads(retrig) {
  if (!MAX) return;
  clearTimeout(padT);
  const go = () => {
    let pick = null; const pads = padChords(), keys = padKeys(pads.length), gt = chordsToo() && !gtrOn() ? null : GUITAR(), both = !!gt && chordsToo(), plug = GP(), shapes = gt && pads.length ? gShapes(pads.map(p => ({ch: p.sch || p.ch, beats: 4})), null, S.trig.mode === 'prog' ? afterChord() : null) : null, low = shapes && gLowered(shapes);   // guitar pads: one hand position for all of them
    gtrTempo = bpmNow();
    const kp = S.keysPlay === 'rhythm' && S.R.pattern === 'sustain' && !(gt && gt.style !== 'pattern') ? 'chord' : S.keysPlay;
    const loop = kp === 'arp' || kp === 'rhythm' ? 1 : 0;
    if (kp === 'arp') pick = pickShapes(pads.map(p => ({ch: p.sch || p.ch, beats: 4})), null, pads.map(() => key()), null);
    const gm = gt && gt.style !== 'pattern' ? RH.GUITAR_STYLES.find(s => s.id === gt.style).m[METER()] : null;
    const patL = () => (RH.patternString(S.R.pattern, S.R) || '').length * (RH.GRIDS[RH.patternGrid(S.R.pattern, S.R)] || 0.25) > BAR() + 1e-6 ? BAR() * 2 : BAR();
    const gmL = gm ? BAR() * (gm[0].split('|')[0].length * 0.25 > BAR() + 1e-6 ? 2 : 1) : 0, L = kp !== 'rhythm' ? BAR() : !gm ? patL() : both ? Math.max(gmL, patL()) : gmL;
    const mk = modKeyMap(pads.length), layers = S.perf.layers && !loop ? 1 : 0;
    const msg = [S.trig.mode === 'off' ? 0 : 1, S.trig.thru ? 1 : 0, S.vel, pads.length, loop, L, S.perf.latch ? 1 : 0, S.perf.mods ? 1 : 0, mk.length];
    mk.forEach(([p, k]) => msg.push(p, k));
    msg.push(retrig ? 1 : 0, layers);
    pads.forEach((p, i) => {
      const padBass = bassSplit() && (S.bass || p.ch.bass != null || p.hasBass) ? p.notes[0] : null;
      const encPad = arr => [...new Set(padBass == null ? arr : arr.map(x => x === padBass ? encP(RH.G.BASS.note(x, BP()), 2) : x))];   // one note per pitch: a doubled voice (5–6 voices in a drop / open style) would re-strike it
      const sh = low && low[i].notes.map(n => n.p);
      const mix = (g, c) => { const a = encPad(c); return [...new Set(gChord(g.concat(a.filter(x => x < 128))).concat(a.filter(x => x >= 128)))]; };   // the guitar's strings and the chord, one key note for both
      const two = (g, art, c) => (g ? gChord(g, art).map(x => encP(x, partOf(0, true))) : []).concat(c ? encPad(c).map(x => x < 128 ? encP(x, partOf(0)) : x) : []), sep = GOUT(), cn = !gt || both;   // on two tracks: each its own notes, key notes only for the guitar
      const pn = sep ? two(sh, null, cn ? p.notes : null) : both ? mix(sh, p.notes) : sh ? gChord(sh) : plug.keys ? gChord(encPad(p.notes).filter(x => x < 128)).concat(encPad(p.notes).filter(x => x >= 128)) : encPad(p.notes); msg.push(keys[i], pn.length, ...pn);
      if (layers) {   // soft = 3 voices, hard = full voicing + top note an octave up
        let soft = E.voice(p.ch, vopts({voices: 3, inv: p.inv != null ? p.inv : 'auto'}), null).notes;
        const up = Math.round((p.notes[0] - soft[0]) / 12) * 12; soft = soft.map(x => x + up);   // same register as the normal voicing
        const hard = [...new Set(p.notes.concat([p.notes[p.notes.length - 1] + 12]))].sort((a, b) => a - b);
        const own = a => plug.keys ? gChord(encPad(a).filter(x => x < 128)).concat(encPad(a).filter(x => x >= 128)) : encPad(a);
        const es = sep ? two(sh && sh.slice(0, 2), 'pm', cn ? soft : null) : both ? mix(sh.slice(0, 2), soft) : sh ? gChord(sh.slice(0, 2), 'pm') : own(soft), eh = sep ? two(sh, null, cn ? hard : null) : both ? mix(sh, hard) : sh ? gChord(sh) : own(hard); msg.push(es.length, ...es, eh.length, ...eh);
      }
      if (loop) {
        const hasBass = S.bass || p.ch.bass != null || p.hasBass;
        const v = {notes: p.notes, upper: hasBass ? p.notes.slice(1) : p.notes};
        const padPart = x => RH.rhythmEvents([{ch: p.sch || p.ch, beats: L}], [v], Object.assign({}, S.R, S.R.bassGen && typeof S.R.bassGen === 'object' ? {bassGen: bTuned(S.R.bassGen)} : null, {piano: null, push: 0, meter: METER(), _keys: [key()]}, x), bpmNow(), 100, 1);
        let ev = kp === 'arp' ? ML.arpLoopForChord(p.ch, v, key(), S.R.lockGroove || pick ? Object.assign({}, S.M.arp, S.R.lockGroove ? {swing: (+S.R.swing || 0) * 2 / 3} : null, pick ? {_gs: Object.assign({}, pick, {plan: [pick.plan[i]]})} : null) : S.M.arp, BAR(), METER())
          : padPart(gt ? {_gtr: Object.assign(gtrR(), {plan: [shapes[i]]}), _keepBass: bassSplit(), guitar: gt.fill === 'auto' || gt.tech === 'auto' ? Object.assign({}, gt, gt.fill === 'auto' ? {fill: 'off'} : null, gt.tech === 'auto' ? {tech: 'off'} : null) : gt} : {guitar: null});
        if (both && kp === 'rhythm') { const c = padPart({guitar: null}); ev = sep ? withChords(ev, c) : resolveSamePitch(withChords(ev, c)); }
        if (pick) ev = pickTidy(ev, [0], 0, pick.gap);
        if (BP().oct && kp === 'rhythm' && bassSplit()) ev = ev.filter(e => e[4] !== 2).concat(RH.G.BASS.render(ev.filter(e => e[4] === 2), BP(), bpmNow(), L)).sort((a, b) => a[0] - b[0]);
        const code = e => partOf(kp === 'arp' ? 1 : e[4] || 0, RH.G.isTag(e[5])), gAt = partOf(0, true);
        if (sep) { const g = l => l.filter(e => RH.G.isTag(e[5]) && code(e) === gAt), rest = ev.filter(e => !(RH.G.isTag(e[5]) && code(e) === gAt)); ev = rest.filter(e => !RH.G.isTag(e[5])).map(e => [e, code(e)]).concat(RH.G.render(rest.filter(e => RH.G.isTag(e[5])), plug, bpmNow(), L).map(e => [e, 1]), RH.G.render(g(ev), plug, bpmNow(), L).map(e => [e, gAt])).map(([e, c]) => [e[0], e[1], encP(e[2], c), e[3]]).sort((a, b) => a[0] - b[0]);
          msg.push(ev.length); ev.forEach(e => msg.push(+e[0].toFixed(4), +e[1].toFixed(4), e[2], e[3])); return; }
        const away = e => kp === 'arp' ? lineSplit() && !pick : e[4] === 2 && bassSplit(); if (gt || pick || plug.keys) ev = ev.filter(away).concat(RH.G.render(ev.filter(e => !away(e)), plug, bpmNow(), L));
        msg.push(ev.length); ev.forEach(e => msg.push(+e[0].toFixed(4), +e[1].toFixed(4), encP(e[2], kp === 'arp' ? 1 : e[4] || 0), e[3]));
      }
    });
    if (plug.keys) msg.push(plug.open[0], plug.open[1]); if (plug.keys && GOUT()) msg.push(encP(0, partOf(0, true)) >> 7);   // … and, on two tracks, whose notes they are
    toMaxBulk('padmap', msg); sendBus();
  };
  if (retrig) go(); else padT = setTimeout(go, 60);
}

/* ---------------------------------------------------------- rendering helpers */
// what the chord colours mean (shown at the right of the browser filters)
const FAM_LEGEND = [['maj', 'Major', 'C, Cmaj7, C6, Cadd9'], ['min', 'Minor', 'Am, Am7, Dm9'], ['dom', 'Dominant', 'G7, G9, G7♭9: has a ♭7, wants to resolve'],
  ['dim', 'Diminished', 'B°, Bm7♭5, C♯°7'], ['aug', 'Augmented', 'C+, Caug7'], ['sus', 'Suspended', 'Csus2, Gsus4: no 3rd']];
function colorLegend() {
  return `<span class="legend">${FAM_LEGEND.map(([f, l, ex]) => `<span class="lg" title="${esc(l + ': ' + ex)}"><i class="sw" style="background:var(--${f})"></i>${l}</span>`).join('')}
    <span class="lg" title="Already in your progression"><i class="dotlg"></i>in progression</span><span class="lg" title="Notes outside the current scale"><u>+1</u>outside scale</span></span>`;
}
function famClass(ch) { return 'fam-' + (ch.poly ? 'dom' : E.typeOf(ch).fam); }
function chip(ch, opts) {
  opts = opts || {};
  const k = key(), i = reg.push(ch) - 1;
  const out = E.outsideCount(ch, k);
  const inProg = S.prog.some(sl => E.chordKey(sl.ch) === E.chordKey(ch));
  const sel = F && F.from === 'browser' && E.chordKey(F.ch) === E.chordKey(ch);
  return `<button class="chip ${famClass(ch)}${sel ? ' sel' : ''}${inProg ? ' inprog' : ''}" data-ci="${i}" data-ck="${esc(E.chordKey(ch))}" draggable="false" title="${esc(E.longName(ch) + (ch.src ? ' · ' + ch.src : '') + ' — click: play · double-click: add · drag to progression')}">
    <b>${esc(E.chordName(ch, k))}</b><i>${esc(opts.sub != null ? opts.sub : E.roman(ch, k))}</i>${out && opts.showOut !== false ? `<u>+${out}</u>` : ''}</button>`;
}
function keyboardSVG(notes, opts) {
  opts = opts || {};
  const lo = opts.lo != null ? opts.lo : 36, hi = opts.hi != null ? opts.hi : 84;
  const scale = new Set(E.scalePcs(key()));
  const whites = []; for (let n = lo; n <= hi; n++) if (![1,3,6,8,10].includes(n % 12)) whites.push(n);
  const W = 10, H = opts.h || 44, BW = 6.4, BH = H * 0.6;
  const on = new Set(notes), bassN = opts.bass, kact = opts.clickable ? 'vtoggle' : opts.act || '', kattr = n => (kact ? ` data-act="${kact}" data-n="${n}" class="kclick"` : '');
  let s = `<svg class="kb" viewBox="0 0 ${whites.length * W} ${H}" preserveAspectRatio="none">`;
  whites.forEach((n, i) => {
    const hit = on.has(n), col = hit ? (n === bassN ? '#ff8f3d' : '#ffb547') : (scale.has(n % 12) ? '#e9eaec' : '#b9bbc0');
    s += `<rect x="${i * W + 0.5}" y="0" width="${W - 1}" height="${H}" rx="1.5" fill="${col}"${kattr(n)}/>`;
    if (n % 12 === 0 && opts.labels) s += `<text x="${i * W + W / 2}" y="${H - 3}" font-size="5.5" text-anchor="middle" fill="#555">C${Math.floor(n / 12) - 2}</text>`;
  });
  whites.forEach((n, i) => {
    const b = n + 1; if (b > hi || ![1,3,6,8,10].includes(b % 12)) return;
    const hit = on.has(b), col = hit ? (b === bassN ? '#ff8f3d' : '#ffb547') : (scale.has(b % 12) ? '#3b3e45' : '#17181a');
    s += `<rect x="${(i + 1) * W - BW / 2}" y="0" width="${BW}" height="${BH}" rx="1" fill="${col}" stroke="#0e0f10" stroke-width=".6"${kattr(b)}/>`;
  });
  return s + '</svg>';
}

/* ---------------------------------------------------------- browser */
const TABS = [['diatonic','Diatonic'],['stacked','Scale stacks'],['borrowed','Borrowed'],['secondary','Secondary'],['subs','Substitutes'],['chromatic','Chromatic'],['exotic','Exotic']];
const TAB_TIPS = {
  diatonic: 'All chord types that fit the scale, per degree',
  stacked: 'Chords built by stacking scale steps — works for any scale',
  borrowed: 'Modal interchange from parallel modes',
  secondary: 'Dominants & leading-tone chords that tonicize a degree',
  subs: 'Tritone subs, Neapolitan, augmented 6ths, backdoor…',
  chromatic: 'Mediants, passing diminished, planing — less conventional',
  exotic: 'Quartal, altered, mystic, polychords',
};
const CX_LABELS = ['', 'Triads', '+7ths/sus', '+9ths/6/9', '+11/13/alt', 'Everything'];
function renderBrowser() {
  const k = key(), f = filt();
  let body = '';
  if (S.tab === 'diatonic') {
    const cols = E.diatonic(k, f);
    body = `<div class="cols" style="grid-template-columns:repeat(${cols.length},minmax(86px,1fr))">` + cols.map(c => {
      const head = c.home ? E.roman(c.home, k) : E.romanBase(E.mod12(c.root - k.root));
      return `<div class="col"><div class="colh"><b>${esc(head)}</b><i>${esc(E.noteName(c.root, k))}</i></div>${c.chords.map(ch => chip(ch)).join('') || '<div class="empty">—</div>'}</div>`;
    }).join('') + '</div>';
  } else if (S.tab === 'stacked') {
    const L = k.scale.iv.length, step = S.stackStep;
    const ns = [2,3,4,5,6,7].filter(n => n <= L);
    const cols = E.stacked(k, step, ns);
    body = `<div class="cols" style="grid-template-columns:40px repeat(${cols.length},minmax(86px,1fr))">` +
      `<div class="col"><div class="colh"><i>notes</i></div>${ns.map(n => `<div style="height:40px;display:flex;align-items:center;color:var(--tx3)">${n}</div>`).join('')}</div>` +
      cols.map(c => `<div class="col"><div class="colh"><b>${E.romanBase(E.mod12(c.root - k.root))}</b><i>${esc(E.noteName(c.root, k))}</i></div>${c.rows.map(ch => ch ? `<div style="height:40px">${chip(ch, {showOut: false})}</div>` : '').join('')}</div>`).join('') + '</div>';
  } else {
    const groups = S.tab === 'borrowed' ? E.borrowed(k, f) : S.tab === 'secondary' ? E.secondary(k, f) : S.tab === 'subs' ? E.substitutions(k, f) : S.tab === 'chromatic' ? E.chromatic(k, f) : E.exotic(k, f);
    body = groups.filter(g => g.chords.length).map(g => `<div class="group"><h4>${esc(g.title)}</h4><div class="flow">${g.chords.map(ch => chip(ch)).join('')}</div></div>`).join('') || '<div class="empty">No chords for this filter — try "All" sizes or higher complexity.</div>';
  }
  const sizeSeg = `<span class="lbl">Notes</span><span class="seg">${['all',3,4,5,6,7].map(n => `<button data-act="size" data-v="${n}" class="${String(S.size) === String(n) ? 'on' : ''}">${n === 'all' ? 'All' : n}</button>`).join('')}</span>`;
  const CX_SHORT = ['', 'Triads', '+7ths', '+9ths', '+11/13', 'All'];
  const cxSeg = `<span class="lbl">Complexity</span><span class="seg">${[1,2,3,4,5].map(n => `<button data-act="cx" data-v="${n}" class="${S.cx === n ? 'on' : ''}" title="${CX_LABELS[n]}">${CX_SHORT[n]}</button>`).join('')}</span>`;
  const stackSeg = `<span class="lbl">Stack by</span><span class="seg">${[[1,'2nds'],[2,'3rds'],[3,'4ths'],[4,'5ths']].map(([v, l]) => `<button data-act="stack" data-v="${v}" class="${S.stackStep === v ? 'on' : ''}">${l}</button>`).join('')}</span><span style="color:var(--tx3)">scale steps between chord tones</span>`;
  return `<section class="browser">
    <div class="tabs">${TABS.map(([id, l]) => `<button data-act="tab" data-v="${id}" class="${S.tab === id ? 'on' : ''}">${l}</button>`).join('')}<span class="tip">${TAB_TIPS[S.tab]}</span></div>
    <div class="filters">${S.tab === 'stacked' ? stackSeg : sizeSeg + '<span class="sep"></span>' + cxSeg}${colorLegend()}</div>
    <div class="bscroll" id="bscroll">${body}</div></section>`;
}

/* ---------------------------------------------------------- theory hints
   The progression as the analysis (Engine.Theory) sees it: the chords as they sound, each in its slot's key. top / low let it tell a
   perfect from an imperfect cadence; low only counts when the voicing really carries its own bass note (Bass on). */
const HINTS = () => !S.theory || S.theory.on !== false;
function theoryItems() {
  const v = progVoicings();
  return S.prog.map((sl, i) => { const x = v[i] || {}, up = x.upper || [];
    return {ch: sch(sl), key: slotKey(i), beats: sl.beats, top: up.length ? E.mod12(up[up.length - 1]) : undefined, low: S.bass && x.notes && x.notes.length ? E.mod12(x.notes[0]) : undefined}; });
}
function slotCadences(items) { try { return S.prog.length > 1 ? E.Theory.cadences(items || theoryItems(), {bar: BAR()}) : []; } catch (e) { console.error(e); return []; } }
const cadTag = c => c ? `<em class="cad cad-${c.type}" title="${esc(c.name + ' — ' + c.text)}">${c.type}</em>` : '';
// what the "Why?" panel says about the focused chord (a slot is read in its context, a browser chord on its own)
function whyOf(ch, k) {
  try {
    if (F && F.from === 'slot' && S.prog[F.i]) { const items = theoryItems(); return E.Theory.explain(items, F.i, {bar: BAR(), cadences: slotCadences(items)}); }
    return E.Theory.explain([{ch, key: k, beats: BAR()}], 0, {bar: BAR(), cadences: []});
  } catch (e) { console.error(e); return null; }
}
function renderWhy(why) {
  if (!why || !HINTS()) return '';
  const open = S.theory.open !== false;
  return `<div class="card why"><h5 data-act="whyopen" title="${open ? 'Collapse' : 'Show the explanation'}">Why? <span>${open ? '▾' : '▸'}</span></h5>${open ? why.lines.map(l => `<div class="whyl k-${l.k}"><b>${esc(l.h)}</b> ${esc(l.t)}</div>`).join('') : ''}</div>`;
}

/* ---------------------------------------------------------- analyse my song
   A thin layer over Engine.Theory.analyse: build the plain song model from the editor (or from the Detect result), draw the result.
   Nothing here is saved; the panel only reads the song. */
let anUI = {src: 'song', text: false}, anRes = null;
function theoryModel(src) {
  if (src === 'detect') { const r = DET && DET.result; return E.Theory.modelFromChords(r ? r.chords : [], detKey(), {name: DET ? DET.name : '', bar: DET ? DET.bar : 4}); }
  syncCur();
  if (src === 'section') return {title: 'section ' + S.sections[S.cur].name, sections: [{name: S.sections[S.cur].name, key: key(), meter: METER(), items: theoryItems(), ref: S.cur}]};
  return {title: '', sections: S.sections.map((sec, i) => ({name: sec.name, key: secKeyObj(sec), meter: secMeter(sec), ref: i, items: (sec.prog || []).length ? (i === S.cur ? theoryItems() : withSection(i, theoryItems)) : []})),
    chain: S.song.filter(e => S.sections[e.s]).map(e => ({s: e.s, n: e.n || 1}))};
}
const anSources = () => [['song', S.sections.length > 1 || S.song.length > 1 || (S.song[0] && S.song[0].n > 1) ? 'Whole song' : 'My song']].concat(S.sections.length > 1 ? [['section', 'Section ' + S.sections[S.cur].name]] : [], DET && DET.result && DET.result.chords.length ? [['detect', VST ? 'Detected file' : 'Detected clip']] : []);
function analyseNow() {
  if (!anSources().some(x => x[0] === anUI.src)) anUI.src = 'song';
  try { anRes = E.Theory.analyse(theoryModel(anUI.src), {bpm: bpmNow()}); } catch (e) { console.error(e); anRes = null; }
  return anRes;
}
const anFn = f => `<i class="badge fn${f}">${f}</i>`;
function renderAnalysePop() {
  const r = analyseNow(), T = E.Theory, srcs = anSources();
  const head = `<div class="anhead"><h3>📖 Analyse my song</h3>${srcs.length > 1 ? `<span class="seg">${srcs.map(([v, l]) => `<button data-act="ansrc" data-v="${v}" class="${anUI.src === v ? 'on' : ''}">${esc(l)}</button>`).join('')}</span>` : ''}
      <span class="grow"></span>${r && !r.empty ? `<button data-act="antext" class="${anUI.text ? 'on' : ''}" title="The whole analysis as plain text, to copy into your notes">${anUI.text ? '← Back to the analysis' : '⧉ Copy as text'}</button>` : ''}<button data-act="closepop">Close ✕</button></div>`;
  const wrap = body => `<div class="scrim dark" data-act="closepop"></div><div class="pop anpop">${head}${body}</div>`;
  if (!r) return wrap('<div class="anbody"><div class="empty">The analysis failed on this song. Please report the chords that caused it.</div></div>');
  if (r.empty) return wrap(`<div class="anbody"><div class="empty" style="padding:60px 20px">Nothing to analyse yet.<br><br>${anUI.src === 'detect' ? (VST ? 'Import a .mid file' : 'Read a clip or a .mid file') + ' in ◎ Detect first.' : 'Add some chords to the progression (or press ✦ Generate), then come back: ChordWorks explains the key, the cadences, the named progressions in it and how your sections differ.'}</div></div>`);
  if (anUI.text) return wrap(`<div class="antext"><div class="andim">Select all and copy (${MODK}C), or use the button. The text follows the analysis on the other page.</div>
      <textarea id="antextarea" spellcheck="false" readonly>${esc(T.report(r))}</textarea>
      <div class="row" style="gap:6px"><button class="on" data-act="ancopy">Copy</button>${MAX ? '' : '<button data-act="andl" title="Save the text as a .txt file">⤓ Download .txt</button>'}</div></div>`);
  const o = r.overall, many = r.sections.length > 1;
  const row = (l, v) => `<span class="lbl">${l}</span><span>${v}</span>`;
  const overall = `<div class="card ancard"><h5>Overall${r.title ? ' · ' + esc(r.title) : ''}</h5><div class="kv ankv">
      ${row('Key', esc(o.keyText[0].toUpperCase() + o.keyText.slice(1)))}
      ${row('Meter', esc(o.meters.join(', ')))}
      ${row('Length', esc(`${+o.bars.toFixed(2)} bar${Math.abs(o.bars - 1) < 1e-6 ? '' : 's'} · ${o.chords} chord${o.chords === 1 ? '' : 's'}${o.time ? ' · about ' + o.time + ' at ' + Math.round(o.bpm) + ' bpm' : ''}`))}
      ${many || /×/.test(o.form) ? row('Form', `<b class="anform">${esc(o.form)}</b>`) : ''}
      ${row('Harmonic rhythm', esc(o.rhythm.text[0].toUpperCase() + o.rhythm.text.slice(1)) + '<span class="andim"> · how often the chords change</span>')}
      ${o.modulations.map(m => row('Key change', `<b>${esc(m.fromName)} → ${esc(m.toName)}</b> <span class="andim">(${esc(m.where)})</span>: ${esc(m.relation.text)}. Reached by ${esc(m.how.text)}`)).join('')}
    </div></div>`;
  const secs = r.sections.map(s => {
    const cells = s.tokens.map((t, i) => `${t.keyChange ? `<span class="ankey">→ ${esc(T.keyName(t.key))}</span>` : ''}<span class="ancell${t.origin.kind !== 'diatonic' && t.origin.kind !== 'colour' && t.origin.kind !== 'harmonic-minor' ? ' out' : ''}"><b>${esc(t.name)}</b><span>${esc(t.rn)}</span>${anFn(t.fn)}${s.cads[i] ? cadTag(s.cads[i]) : ''}</span>`).join('');
    const lines = [];
    lines.push(`<div class="whyl anstory"><b>Story</b> ${esc(s.story)}</div>`);
    s.cadences.forEach(c => lines.push(`<div class="whyl k-cadence"><b>Bar ${c.bar}: ${esc(c.name)}</b> ${esc(c.text)}</div>`));
    if (!s.cadences.length && s.chords > 1) lines.push(`<div class="whyl"><b>Cadences</b> None at the phrase ends: nothing here stops the music.</div>`);
    s.colours.forEach(c => lines.push(`<div class="whyl k-origin"><b>${c.bars.length > 1 ? 'Bars ' + [...new Set(c.bars)].join(', ') : 'Bar ' + c.bar}: ${esc(c.name)} (${esc(c.rn)})</b> ${esc(c.label)}: ${esc(c.text)}.</div>`));
    if (s.bluesNote) lines.push(`<div class="whyl"><b>Blues</b> ${esc(s.bluesNote)}</div>`);
    if (many) lines.push(`<div class="whyl"><b>Harmonic rhythm</b> ${esc(s.rhythm.text[0].toUpperCase() + s.rhythm.text.slice(1))}.</div>`);
    return `<div class="card ancard"><h5>${many || anUI.src !== 'detect' ? 'Section ' : ''}${esc(s.name)} · ${esc(s.regions[0].keyName)} · ${esc(s.meter)} · ${+s.bars.toFixed(2)} bar${Math.abs(s.bars - 1) < 1e-6 ? '' : 's'}${s.unused ? ' · not in the song' : ''}
        ${anUI.src === 'song' && many && s.ref !== S.cur ? `<button class="ghost" data-act="angoto" data-v="${s.ref}" title="Close and edit this section">Edit ↗</button>` : ''}</h5>
      <div class="ancells">${cells}</div>${lines.join('')}</div>`; }).join('');
  const pats = T.groupPatterns(r.patterns, many);
  const patCard = `<div class="card ancard"><h5>Named progressions</h5>${pats.length ? pats.map(p => `<div class="whyl"><b>${esc(p.name)}</b> <span class="andim">${esc(p.where)} · ${esc(p.numerals)}</span><br>${esc(p.text)}</div>`).join('')
    : '<div class="whyl">None of the well-known named progressions (axis, 50s, ii–V–I, Andalusian, Canon, 12-bar blues, circle of fifths…) appears here. That is no fault: most music is not a stock pattern.</div>'}</div>`;
  const diff = r.differences.length ? `<div class="card ancard"><h5>How the sections differ</h5>${r.differences.map(d => `<div class="whyl">${esc(d.text)}</div>`).join('')}</div>` : '';
  const tips = r.tips.length ? `<div class="card ancard"><h5>Try this <span class="andim" style="text-transform:none;letter-spacing:0">· ideas, not rules. ▶ plays them without changing your song</span></h5>${r.tips.map((t, i) => `<div class="whyl antip"><span>${esc(t.text)}</span>${t.after ? `<span class="anbtns"><button data-act="antry" data-v="${i}" data-w="before" title="Hear this spot as it is now">▶ now</button><button class="on" data-act="antry" data-v="${i}" data-w="after" title="Hear the idea (nothing is changed)">▶ idea</button></span>` : ''}</div>`).join('')}</div>` : '';
  return wrap(`<div class="anbody">${overall}${secs}${patCard}${diff}${tips}<div class="andim" style="padding:2px 4px 8px">T = tonic (home) · S = subdominant / predominant (away) · D = dominant (tension). Orange numerals are chords from outside the key. Tags mark cadences.</div></div>`);
}

/* ---------------------------------------------------------- inspector */
function renderInspector() {
  const k = F && F.from === 'slot' ? slotKey(F.i) : key();
  if (!F) return `<aside class="insp"><div class="empty" style="padding-top:60px">Click a chord to hear it.<br>Double-click or drag to add it to the progression.<br><br>Use <b>Generate</b> for instant ideas.</div></aside>`;
  const ch = F.ch, t = E.typeOf(ch);
  const slot = F.from === 'slot' ? S.prog[F.i] : null;
  const v = slot ? progVoicings()[F.i] : auditionVoicing(ch);
  const iv = E.chordIv(ch);
  const sc = new Set(E.scalePcs(k));
  const why = whyOf(ch, k);
  const fn = why ? why.fn : E.harmonicFunction(ch, k);
  const notes = iv.map(i => { const pc = E.mod12(ch.root + i); return `<div class="note${sc.has(pc) ? '' : ' out'}"><b>${esc(E.toneName(ch, pc, k))}</b><i>${esc(E.intervalLabelIn(t, i))}</i></div>`; }).join('');
  const sugg = E.suggestNext(ch, k, {size: S.size, cx: Math.max(2, S.cx)}, 10);
  const subs = E.substitutesFor(ch, k, 10);
  const snd = slot ? sch(slot) : ch;   // the chord as it sounds (an inversion names its bass)
  const slotCtl = slot ? `<div class="card"><h5>Slot ${F.i + 1}</h5><div class="kv">
      <span class="lbl">Inversion</span><span class="row"><span class="stepper" title="The inversion names the bass: 1st inv = 3rd in the bass (C/E), 2nd = 5th (C/G)…"><button data-act="sinv" data-v="-1" title="Next inversion down: below root position, the last one an octave lower">‹</button><span class="invlbl">${esc(invLabel(slot, v, k))}</span><button data-act="sinv" data-v="1" title="Next inversion up: after the last one, root position an octave higher">›</button></span><button class="ghost" data-act="sinvauto">Auto</button></span>
      <span class="lbl">Top note</span><span class="row"><span class="stepper" title="Which chord tone is on top"><button data-act="stop" data-v="-1">‹</button><span>${liveNoteName(v.upper[v.upper.length - 1])}${slot.top != null && slot.topKey === E.chordKey(slot.ch) ? '' : ' (auto)'}</span><button data-act="stop" data-v="1">›</button></span>${slot.top != null ? '<button class="ghost" data-act="stopauto">Auto</button>' : ''}</span>
      <span class="lbl">Octave</span><span class="stepper"><button data-act="soct" data-v="-1">‹</button><span>${(slot.oct || 0) > 0 ? '+' : ''}${esc(slot.oct || 0)}</span><button data-act="soct" data-v="1">›</button></span>
      <span class="lbl">Length</span><span class="stepper"><button data-act="sbeats" data-v="-1">‹</button><span>${fmtBeats(slot.beats)}</span><button data-act="sbeats" data-v="1">›</button></span>
      <span class="lbl">Rhythm</span><select data-act="slotrh"><option value="">Global (${esc(patName(S.R.pattern))})</option>${RH.rhythmsFor(METER()).map(r => `<option value="${r[0]}"${slot.rh === r[0] ? ' selected' : ''}>${esc(r[1])}</option>`).join('')}</select>
      <span class="lbl">Key</span><span class="row">${esc(MO.keyLabel(k))}${slot.key ? ' <button class="ghost" data-act="clearkey" title="Remove this key change">✕ key change</button>' : ''}</span>
    </div><div class="btnrow">${v.custom || slot.top != null || slot.inv !== 'auto' || slot.oct ? '<button data-act="vreset" title="Back to automatic voicing">↺ Reset voicing</button>' : ''}<button data-act="slock">${slot.lock ? '🔒 Locked' : '🔓 Lock'}</button><button data-act="reroll">🎲 Reroll</button><button data-act="sdup">Duplicate</button><button data-act="sdel">Delete</button><button class="ghost" data-act="vlopen" title="Learn → Voice leading: see how every note moves into and out of this chord">Voice leading ↗</button></div></div>` : '';
  return `<aside class="insp">
    <div><h2>${esc(E.chordName(snd, k))}</h2><div class="sub">${esc(E.longName(ch))}${ch.src ? ' · ' + esc(ch.src) : ''}</div>
      <div class="badges"><span class="badge">${esc(E.roman(snd, k))}</span><span class="badge fn${fn}">${E.FN_NAMES[fn]}</span><span class="badge">${iv.length} notes</span>${E.outsideCount(ch, k) ? `<span class="badge" style="color:var(--acc2)">${E.outsideCount(ch, k)} outside scale</span>` : '<span class="badge">in scale</span>'}</div></div>
    ${renderWhy(why)}
    <div class="card"><h5>Notes${slot ? (v.custom ? ' · <span style="color:var(--acc)">custom voicing</span>' : ' · click keys to edit') : ''}</h5><div class="notes">${notes}</div>${keyboardSVG(v.notes, {lo: 24, hi: 96, h: 40, bass: S.bass || ch.bass != null || v.notes.length > v.upper.length ? v.notes[0] : null, clickable: !!slot})}
      <div style="color:var(--tx3);font-size:11px">Voicing: ${v.notes.map(liveNoteName).join(' · ')}</div></div>
    ${slotCtl}
    <div class="btnrow"><button class="primary" data-act="add">＋ Add to progression</button>${S.sel >= 0 && F.from === 'browser' ? `<button data-act="replace">Replace slot ${S.sel + 1}</button>` : ''}<button data-act="play">▶ Play</button></div>
    <div class="card"><h5>What could come next</h5><div class="flow">${sugg.map(c => chip(c)).join('')}</div></div>
    <div class="card"><h5>Substitutes (shared notes / same function)</h5><div class="flow">${subs.map(c => chip(c)).join('')}</div></div>
  </aside>`;
}
const fmtBeats = b => { const B = BAR(), comp = RH.meterOf(METER()).beat !== 1;
  if (Math.abs(b / B - Math.round(b / B)) < 1e-6) return (b / B) + (b === B ? ' bar' : ' bars');
  if (comp) return (b * 2) + '/8';
  return b + (b === 1 ? ' beat' : ' beats'); };

/* ---------------------------------------------------------- progression */
const secKeyObj = sec => ({root: sec.root != null ? sec.root : S.root, scale: E.SCALE_BY_ID[sec.scale || S.scale] || E.SCALE_BY_ID.major, accidentals: S.acc});
const secKeyLabel = sec => MO.keyLabel(secKeyObj(sec));
const secKeyShort = sec => { const k = secKeyObj(sec); return E.noteName(k.root, k) + (k.scale.iv.includes(3) && !k.scale.iv.includes(4) ? 'm' : '') + (secMeter(sec) !== '4/4' ? ' ' + secMeter(sec).split(' ')[0] : ''); };
const mixedKeys = () => new Set(S.sections.map(x => secKeyShort(x))).size > 1;
function renderSectionBar() {
  syncCur();   // the section being edited may have a new prog array (clear, generate, use…)
  const secs = S.sections.map((sec, i) => `<button class="secchip${i === S.cur ? ' on' : ''}${isPlaying && playingSec === i ? ' playing' : ''}" data-act="secpick" data-v="${i}" data-secchip="${i}" title="${esc(sec.name)}: ${(sec.prog || []).length} chords · ${esc(secKeyLabel(sec))} · ${secMeter(sec)} · click to edit · double-click to rename">${esc(sec.name)}<i>${(sec.prog || []).length}</i>${mixedKeys() ? `<em>${esc(secKeyShort(sec))}</em>` : ''}</button>`).join('');
  const song = S.song.map((e, ei) => S.sections[e.s] ? `<span class="songentry${isPlaying && playingEntry === ei ? ' playing' : ''}" data-songentry="${ei}"><button class="ghost" data-act="songrep" data-v="${ei}" title="Click: more repeats (up to 8, then back to 1)">${esc(S.sections[e.s].name)}${e.n > 1 ? '×' + e.n : ''}</button><button class="ghost x2${e.v && (e.v.mel || e.v.turn || e.v.fill || endOf(e.v) || e.v.res) ? ' von' : ''}" data-act="songopt" data-v="${ei}" title="Repeats & endings: vary melody, turnaround, fill, resolve${e.v ? ' (' + ['mel', 'turn', 'fill', 'end', 'res'].filter(x => x === 'end' ? endOf(e.v) : e.v[x]).map(x => ({mel: 'melody varies', turn: 'turnaround', fill: 'fill', end: 'riff ending', res: 'resolves'})[x]).join(', ') + ')' : ''}">⋯</button><button class="ghost x2" data-act="songdel" data-v="${ei}" title="Remove from song">✕</button></span>`.trim() : '').join('<span class="arr">→</span>');
  syncCur();
  const bars = S.song.reduce((a, e) => a + (S.sections[e.s] ? (S.sections[e.s].prog || []).reduce((x, sl) => x + sl.beats, 0) * (e.n || 1) / secBar(S.sections[e.s]) : 0), 0);
  return `<div class="secbar"><span class="lbl">Sections</span>${secs}
      <button data-act="secnew" title="New empty section">＋</button><button data-act="secdup" title="Duplicate this section">⧉</button><button data-act="secren" title="Rename this section">✎</button>${S.sections.length > 1 ? '<button data-act="secdel" title="Delete this section">🗑</button>' : ''}
      <span class="sep"></span><span class="lbl">Song</span><span class="songchain">${song || '<span style="color:var(--tx3)">empty</span>'}</span>
      <button data-act="songadd" title="Append the section you are editing to the song">＋ ${esc(S.sections[S.cur].name)}</button>
      <span style="color:var(--tx3)">${+bars.toFixed(2)} bars</span>
      <span class="seg" title="What ▶ plays, writes and exports"><button data-act="playmode" data-v="section" class="${S.playMode !== 'song' ? 'on' : ''}">▶ Section</button><button data-act="playmode" data-v="song" class="${S.playMode === 'song' ? 'on' : ''}">▶ Song</button></span>${chChip()}
    </div>`;
}
function renderProg() {
  const k = key(), v = progVoicings(), keys = S.trig.mode === 'prog' ? padKeys(S.prog.length) : [];
  const cads = HINTS() ? slotCadences() : [];
  const shapes = gtrOn() && (S.view === 'guitar' || S.view === 'chords' || !S.view) && S.prog.length ? gSongShapes(v) : null;   // what the guitar holds, under each chord
  const slots = S.prog.map((sl, i) => `<div class="slot ${famClass(sl.ch)}${S.sel === i ? ' sel' : ''}${playing === i ? ' playing' : ''}${trigOn.has(i) && S.trig.mode === 'prog' ? ' trig' : ''}" data-slot="${i}" draggable="false">
      <div class="top"><span>${i + 1}${sl.lock ? ' <span class="lock">🔒</span>' : ''}${sl.rh ? ` <span class="rhm" title="Rhythm: ${esc(RH.RHYTHM_BY_ID[sl.rh] ? patName(sl.rh) : sl.rh)}">▦</span>` : ''}${keyChangeAt(i) ? ` <span class="kchg" title="Key change">→ ${esc(MO.keyLabel(keyChangeAt(i)))}</span>` : ''}</span><span>${keys[i] != null ? liveNoteName(keys[i]) : ''}</span></div>
      <button class="x ghost" data-act="sdelx" data-v="${i}">✕</button>
      <div class="nm">${esc(E.chordName(sch(sl), slotKey(i)))}</div><div class="rn"><span>${esc(E.roman(sch(sl), slotKey(i)))}</span>${cadTag(cads[i])}</div>
      ${keyboardSVG(v[i].notes, {lo: 36, hi: 84, h: 22, bass: (S.bass || sl.ch.bass != null || v[i].notes.length > v[i].upper.length) ? v[i].notes[0] : null})}
      ${shapes ? `<button class="gshape" data-act="gplay" data-i="${i}" title="The guitar's shape, strings from low to high. Click to hear it">🎸 ${esc(gShapeName(shapes[i]))}</button>` : ''}
      <div class="beats"><button data-act="beats" data-i="${i}" data-v="-1">−</button><span>${fmtBeats(sl.beats)}</span><button data-act="beats" data-i="${i}" data-v="1">+</button></div>
    </div>`).join('');
  const total = S.prog.reduce((a, s) => a + s.beats, 0);
  const styleSel = `<select data-act="style">${E.STYLES.map(([id, l]) => `<option value="${id}"${S.style === id ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const keySel = `<select data-act="trigmode" title="Play chords from MIDI keys">${[['off','Keys: off'],['prog','Keys → progression'],['degrees','Keys → scale degrees']].map(([id, l]) => `<option value="${id}"${S.trig.mode === id ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <select data-act="trigbase" title="Lowest trigger key">${[...new Set([24,36,48,60,72,0,12,S.trig.base])].sort((a, b) => a - b).map(n => `<option value="${n}"${S.trig.base === n ? ' selected' : ''}>from ${liveNoteName(n)}</option>`).join('')}</select>
    ${MAX ? `<button data-act="learn" class="${learning ? 'on learnblink' : ''}" title="Press, then hit a key on your MIDI keyboard: that key becomes slot 1">${learning ? '● Press a key…' : '🎹 Learn'}</button><span class="notein ${lastIn ? 'k-' + lastIn.kind : ''}" title="${esc(noteInTitle())}">${esc(noteInText())}</span>` : ''}`;
  return `<section class="prog">
    ${renderIdeaBar()}
    <div class="ptools">
      <button data-act="playprog" class="${isPlaying ? 'on' : ''}" title="${playTitle()}">${playLabel()}</button>
      <button data-act="loop" class="${S.loop ? 'on' : ''}" title="Loop playback">⟲ Loop</button>
      <span class="seg" title="Layers heard on Play. They are this section's: in Song mode every section goes by its own"><button data-act="layer" data-v="playChords" class="${S.M.playChords ? 'on' : ''}">Chords</button><button data-act="gtron" class="${gtrOn() ? 'on' : ''}" title="A guitar riff or strummed part that plays along with the chords. Its settings: the 🎸 Guitar tab">Guitar</button><button data-act="leadon" class="${leadOn('lead') ? 'on' : ''}" title="A lead guitar on a track of its own: solos and melodies with bends. Its settings: the 🎸 Guitar tab">Lead</button><button data-act="layer" data-v="playBass" class="${S.M.playBass !== false ? 'on' : ''}" title="The bass: generated line (𝄢 Bass tab), Rhythm → Bass, or the voicing's bass note">Bass</button><button data-act="layer" data-v="playMel" class="${S.M.playMel ? 'on' : ''}">${S.M.mode === 'arp' ? 'Arp' : 'Melody'}</button></span>
      ${MAX ? `<button data-act="sync" class="${S.sync ? 'on' : ''}" title="${VST ? 'Sync to the project: Play follows its bars and its cycle' : `Sync to Live's transport: play follows Live's bars and loops with your arrangement`}">⛓ Sync</button>` : `<span class="lbl">BPM</span><input type="number" data-act="bpm" value="${esc(S.bpm)}" min="40" max="240">`}
      <span class="sep"></span>
      <button data-act="undo" ${undoStack.length ? '' : 'disabled'} title="Undo (${MODK}Z)">↶</button><button data-act="redo" ${redoStack.length ? '' : 'disabled'} title="Redo (${REDOK})">↷</button>
      <button data-act="transpop" class="${pop === 'transform' ? 'on' : ''}" title="Rotate, invert, shift degrees, transpose, reverse">Transform ▾</button>
      <button data-act="clear">Clear</button>
      <span class="sep"></span>
      <span class="lbl">Voicing</span>${styleSel}
      <button data-act="vl" class="${S.voiceLead ? 'on' : ''}" title="Auto-choose inversions for smooth voice leading">Voice-lead</button>
      <button data-act="bass" class="${S.bass ? 'on' : ''}" title="Add a bass note below the chord: the root, or the bass of the inversion you chose">Bass</button>
      <button data-act="vpop" class="${pop === 'voicing' ? 'on' : ''}" title="Voices, range, rootless, top note, register">Voicing ▾${S.V.voices || S.V.rootless || S.V.rangeOn || S.V.top !== 'free' || S.oct ? ' •' : ''}</button>
      <span class="sep"></span>
      <button data-act="theory" class="${HINTS() ? 'on' : ''}" title="Theory hints: cadence tags on the chords and the Why? panel that explains the selected chord">🎓 Theory</button>
      <button data-act="analyse" class="${pop === 'analyse' ? 'on' : ''}" title="Analyse my song: key, cadences, named progressions, how the sections differ, and ideas to try">📖 Analyse</button>
    </div>
    <div class="ptools" style="border-bottom:0;padding-bottom:0">
      <button class="on" data-act="genpop">✦ Generate…</button>
      <button data-act="quickgen" title="${genLike() ? 'New chords in the style of ' + esc(genLike().name) : 'Generate again with the same settings'} (keeps locked slots)">🎲 Again</button>
      <button data-act="libpop" class="${pop === 'library' ? 'on' : ''}" title="Save and load sections across sets">📚 Library</button>
      <span class="sep"></span>
      ${VST ? dragBar() : `${MAX ? `<button data-act="writeclip" title="Write progression as a MIDI clip">⤓ Write to clip</button><select data-act="wtarget"><option value="0"${S.writeTarget === 0 ? ' selected' : ''}>→ new clip in selected slot</option><option value="1"${S.writeTarget === 1 ? ' selected' : ''}>→ replace notes of clip in Detail View</option><option value="2"${S.writeTarget === 2 ? ' selected' : ''}>→ each section into its own slot (down the track)</option><option value="3"${S.writeTarget === 3 ? ' selected' : ''}>→ whole song into the Arrangement</option><option value="4"${S.writeTarget === 4 ? ' selected' : ''}>→ parts into separate tracks (chords ·${wHasGtr() ? ' guitar ·' : ''} bass · arp${LEADS('lead') ? ' · lead' : ''}${LEADS('lead2') ? ' · second lead' : ''})</option></select>` : `<button data-act="exportmid" title="Download a .mid file of the progression">⤓ Export .mid</button>`}
      <select data-act="wwhat" title="What to write / export">${[['both', gLeftOut() ? 'everything but the guitar' : 'everything'], ['chords', 'chords + bass'], ['harm', 'chords only']].concat(wHasGtr() || WW() === 'gtr' ? [['gtr', 'guitar only']] : [], HARM() || WW() === 'gtr2' ? [['gtr2', 'second guitar only']] : [], LEAD_KEYS.filter(k => LEADS(k) || WW() === k).map(k => [k, k === 'lead' ? 'lead guitar only' : 'second lead only']), [['drums', 'drums only'], ['bass', 'bass only'], ['line', (S.M.mode === 'arp' ? 'arp' : 'melody') + ' only']]).map(([v, l]) => `<option value="${v}"${(S.writeWhat || 'both') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`}
      <span class="sep"></span>${keySel}<select data-act="keysplay" title="What a held trigger key plays">${[['chord','play: chord'],['rhythm','play: rhythm'],['arp','play: arp']].map(([v, l]) => `<option value="${v}"${S.keysPlay === v ? ' selected' : ''}>${l}</option>`).join('')}</select><button data-act="outpop" class="${pop === 'outputs' ? 'on' : ''}" title="Play the chords, the guitar, the bass and the arp or melody on tracks of their own">⇶ Outputs${outsMark()}</button><button data-act="perfpop" class="${pop === 'perform' ? 'on' : ''}" title="Latch, black-key modifiers, velocity layers, key map">🎛 Perform${S.perf.latch ? ' · latch' : ''}</button><span class="modsind" style="display:none"></span>
      <span style="color:var(--tx3)">${S.prog.length} chords · ${total} beats</span>
      <span class="status${status.err ? ' err' : ''}" title="${esc(status.text)}">${esc(status.text)}</span>
    </div>
    ${renderSectionBar()}
    ${S.hintDone ? '' : `<div class="hint"><b>Quick start</b><span>① Click any chord to hear it</span><span>② Double-click or drag it onto the progression</span><span>③ ▶ Play, then ${VST ? 'drag a part (⠿) onto a track' : MAX ? '⤓ Write to clip' : '⤓ Export .mid'}</span><span class="dim">Press ? for shortcuts</span><button class="ghost" data-act="hintok">Got it ✕</button></div>`}
    <div class="slots" id="slots">${slots}<div class="slot add" data-act="addslot" data-slot="${S.prog.length}" title="Add the focused chord">＋</div></div>
  </section>`;
}

/* ---------------------------------------------------------- header */
function scaleSelect(cls) {
  const groups = {}; E.SCALES.forEach(s => (groups[s.group] = groups[s.group] || []).push(s));
  return `<select data-act="scale" class="${cls || ''}">${Object.entries(groups).map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(s => `<option value="${s.id}"${S.scale === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select>`;
}
function renderHeader() {
  const k = key();
  const names = [0,1,2,3,4,5,6,7,8,9,10,11].map(pc => E.noteName(pc, {root: pc, scale: k.scale, accidentals: S.acc}));
  return `<header><div class="logo">Chord<span>Works</span></div>
    <span class="lbl">Key</span><span class="roots">${names.map((n, pc) => `<button data-act="root" data-v="${pc}" class="${S.root === pc ? 'on' : ''}">${esc(n)}</button>`).join('')}</span>
    ${scaleSelect()}
    <select data-act="meter" title="Time signature: bar length, rhythm patterns and melody grid">${Object.keys(RH.METERS).map(m => `<option value="${m}"${METER() === m ? ' selected' : ''}>${m}</option>`).join('')}</select>${MAX && !VST ? `<button data-act="meterlive" class="ghost" title="Set Live's time signature to ${METER()}">→ Live</button>` : ''}
    <select data-act="acc" title="Spelling"><option value="auto"${S.acc === 'auto' ? ' selected' : ''}>♮ auto</option><option value="flat"${S.acc === 'flat' ? ' selected' : ''}>♭</option><option value="sharp"${S.acc === 'sharp' ? ' selected' : ''}>♯</option></select>
    ${MAX && !VST ? `<span class="sep"></span><button data-act="follow" class="${S.followLive ? 'on' : ''}" title="Follow the Scale set in Live's toolbar">Follow Live scale</button><button data-act="pushlive" title="Set Live's Scale to this key">→ Set Live scale</button>` : ''}
    <span class="grow"></span><span class="seg viewseg"><button data-act="view" data-v="chords" class="${S.view === 'chords' || !S.view ? 'on' : ''}">Chords</button><button data-act="view" data-v="melody" class="${S.view === 'melody' ? 'on' : ''}">♪ Melody / Arp</button><button data-act="view" data-v="rhythm" class="${S.view === 'rhythm' ? 'on' : ''}">▦ Rhythm</button><button data-act="view" data-v="guitar" class="${S.view === 'guitar' ? 'on' : ''}" title="The guitar: its sound, style, riff and shapes">🎸 Guitar</button><button data-act="view" data-v="bass" class="${S.view === 'bass' ? 'on' : ''}" title="Bass line generator">𝄢 Bass</button><button data-act="view" data-v="drums" class="${S.view === 'drums' ? 'on' : ''}" title="A drum part for this section, to ${VST ? 'drag' : 'write'} to your drum track">🥁 Drums</button><button data-act="view" data-v="detect" class="${S.view === 'detect' ? 'on' : ''}">◎ Detect</button><button data-act="view" data-v="modulate" class="${S.view === 'modulate' ? 'on' : ''}">⇄ Modulate</button><button data-act="view" data-v="vary" class="${S.view === 'vary' ? 'on' : ''}" title="Alternatives for this section: audition, use, or add as a new section">✧ Variations</button><button data-act="view" data-v="learn" class="${S.view === 'learn' ? 'on' : ''}" title="Learn: ear training on this track's instrument, composing challenges, circle of fifths, voice leading">🎓 Learn</button></span>
    <button class="ghost" data-act="help" title="Keyboard shortcuts (?)">?</button><span class="edname" style="color:var(--tx3)">${VST ? 'Plugin' : MAX ? 'Max for Live' : 'Browser preview'}</span></header>`;
}
function renderScalebar() {
  const k = key();
  return `<div class="scalebar"><span class="lbl">${esc(k.scale.group)}</span>${k.scale.iv.map((iv, i) => `<span class="sn${i === 0 ? ' root' : ''}" data-act="playdeg" data-v="${i}" title="Play ${esc(E.noteName(k.root + iv, k))}"><b>${esc(E.noteName(k.root + iv, k))}</b><i>${i + 1} · ${E.romanBase(iv)}</i></span>`).join('')}
    <button data-act="playscale" class="scaleplay${scalePlaying ? ' on' : ''}" title="Play the scale up and down an octave (click a note to hear just that note)">${scalePlaying ? '■ Stop' : '▶ Play scale'}</button>
    <span style="color:var(--tx3);margin-left:6px">${k.scale.iv.length} notes</span></div>`;
}
/* ---------------------------------------------------------- scale player: up an octave and back down, in 8ths */
let scalePlaying = false, scaleTimers = [];
function scaleBase(k) { return 60 + k.root; }   // Live's C3 (MIDI 60) and up
function scaleMark(i) { document.querySelectorAll('.scalebar .sn').forEach((el, j) => el.classList.toggle('playing', j === i)); }
function stopScale(silent) {
  scaleTimers.forEach(clearTimeout); scaleTimers = []; scaleMark(-1);
  if (!scalePlaying) return; scalePlaying = false;
  if (!silent) { if (MAX) toMaxBulk('preview', [0, 0, 0]); else { Synth.stopSched(); } }
  const b = document.querySelector('[data-act="playscale"]'); if (b) { b.classList.remove('on'); b.textContent = '▶ Play scale'; }
}
function playScale() {
  if (scalePlaying) { stopScale(); return; }
  if (isPlaying) stopPlay();
  earStop();
  const k = key(), base = scaleBase(k), iv = k.scale.iv, n = iv.length;
  // degree indexes: 0..n-1, the octave (n), then back down to 0
  const seq = []; for (let i = 0; i <= n; i++) seq.push(i); for (let i = n - 1; i >= 0; i--) seq.push(i);
  const pitch = i => base + (i === n ? 12 : iv[i]), step = 0.5, vel = S.vel || 100;
  const list = seq.map((d, j) => [j * step, j === seq.length - 1 ? step * 2 : step * 0.9, pitch(d), vel]);
  const total = seq.length * step + step;
  if (MAX) { const msg = [total, 0, list.length], to = heardAt(); list.forEach(e => msg.push(+e[0].toFixed(3), +e[1].toFixed(3), encP(e[2], to), e[3])); toMaxBulk('preview', msg); }
  else { Synth.ensure(); if (!Synth.ctx) return; Synth.stopSched(); const t0 = Synth.ctx.currentTime + 0.05, spb = 60 / S.bpm; list.forEach(e => Synth.note(e[2], e[3], t0 + e[0] * spb, e[1] * spb * 0.97, false)); }
  scalePlaying = true;
  const msb = 60000 / bpmNow();
  seq.forEach((d, j) => scaleTimers.push(setTimeout(() => scaleMark(d === n ? 0 : d), j * step * msb)));
  scaleTimers.push(setTimeout(() => stopScale(true), total * msb));
  const b = document.querySelector('[data-act="playscale"]'); if (b) { b.classList.add('on'); b.textContent = '■ Stop'; }
}
function playDegree(i) {
  const k = key(), p = scaleBase(k) + k.scale.iv[i];
  Out.play([p]); scaleMark(i);
  clearTimeout(playDegree.t); playDegree.t = setTimeout(() => { Out.stop(); if (!scalePlaying) scaleMark(-1); }, 600);
}

/* ---------------------------------------------------------- Learn view (🎓): sub-tabs; ear training is the first one
   All theory and the questions come from Engine.Ear (pure, seeded). This part only plays timelines through the preview path
   (so they sound on the track's own instrument), draws buttons and keeps the score sheet.
   Progress and the quiz settings live in localStorage (like the Library): they belong to the person, not to one Live Set. */
const EAR = E.Ear;
const LEARN_KEY = 'chordworks_learn_v1';
// [id, label, render, the line beside the tabs]: a new sub-tab is one more row here
const LEARN_TABS = [['ear', 'Ear training', () => renderEar(), "Through this track's instrument. Nothing here changes your song."],
  ['challenges', 'Challenges', () => renderChallenges(), 'You write in your own editor. The check only reads the section; the example is never written into it.'],
  ['circle', 'Circle of fifths', () => renderCircle(), 'Click a key to hear and read about it. Only the two buttons on the right change your song.'],
  ['voice', 'Voice leading', () => renderVoiceLead(), 'How each note moves to the next chord, in the voicings you hear. Only Apply and ‹ › change your song.']];
const LEARN_SET = {tab: 'ear', ex: 'interval', keyMode: 'editor', start: 'tonic', auto: true, speed: 1, chId: null, cofPath: true, vlStrict: false, mode: 'learn', drone: false, sing: 0, steps: true, pmode: 'free', ppitch: 'any', ptrack: {}, answer: 'click', pfirst: 'show'};
const EAR_SPEEDS = [[0.7, 'Slow'], [1, 'Normal'], [1.35, 'Fast']];
const EAR_MODES = [['learn', '① Learn', 'What it is, what to listen for, and every answer to click and hear'], ['practice', '② Practice', 'The same questions with no score: hear any answer before you choose, try as often as you like'],
  ['test', '③ Test', 'One answer per question, scored']];
const EAR_SING = [0, 3, 5, 8];
let learnStore = null, learnStoreOk = true;
function learnLoad() {
  if (learnStore) return learnStore;
  let o = null;
  try { o = JSON.parse(localStorage.getItem(LEARN_KEY) || 'null'); } catch (e) { learnStoreOk = false; }
  if (!o || typeof o !== 'object') o = {};
  const s = Object.assign({}, LEARN_SET, o.set && typeof o.set === 'object' ? o.set : {});
  // mode came with the lessons: a store from before them goes on with the test it knows (a level it never answered still opens on its lesson)
  const hadMode = o.set && typeof o.set === 'object' && EAR_MODES.some(m => m[0] === o.set.mode);
  const set = {tab: LEARN_TABS.some(t => t[0] === s.tab) ? s.tab : 'ear', ex: EAR.EX_BY_ID[s.ex] ? s.ex : 'interval', keyMode: s.keyMode === 'random' ? 'random' : 'editor',
    start: s.start === 'any' ? 'any' : 'tonic', auto: s.auto !== false, speed: EAR_SPEEDS.some(x => x[0] === s.speed) ? s.speed : 1,
    chId: typeof s.chId === 'string' && E.Challenge.BY_ID[s.chId] ? s.chId : null, cofPath: s.cofPath !== false, vlStrict: s.vlStrict === true,
    mode: hadMode ? o.set.mode : o.ear && typeof o.ear === 'object' ? 'test' : 'learn', drone: s.drone === true, sing: EAR_SING.includes(s.sing) ? s.sing : 0, steps: s.steps !== false,
    pmode: s.pmode === 'path' ? 'path' : 'free', ppitch: s.ppitch === 'set' ? 'set' : 'any', answer: s.answer === 'play' ? 'play' : 'click', pfirst: s.pfirst === 'hide' ? 'hide' : 'show',
    ptrack: Object.fromEntries(EAR.EXERCISES.map(x => [x.id, s.ptrack && typeof s.ptrack === 'object' ? s.ptrack[x.id] : null]).filter(e => typeof e[1] === 'string' && EAR.PATH_BY_ID[e[1]] && EAR.PATH_BY_ID[e[1]].ex === e[0]))};
  // ch (the completed challenges) and study (lessons seen, practice, per-answer misses) came later than ear: an older store simply has none
  return (learnStore = {set, ear: EAR.sanitize(o.ear), ch: E.Challenge.sanitize(o.ch), study: EAR.sanitizeStudy(o.study)});
}
// → false when this place cannot store anything (the score then lasts until the editor closes)
function learnSave() { try { localStorage.setItem(LEARN_KEY, JSON.stringify(learnStore)); learnStoreOk = true; } catch (e) { learnStoreOk = false; } return learnStoreOk; }

let earQ = null, earAns = null, earSeed = (Date.now() % 1000000007) >>> 0, earTimers = [], earNow = null, earLast = {}, earResetAsk = false;
/* Learn → Practice → Test. earTry = the practice state of the question (tries, done); earRev = a lesson opened by "Review this" (the question
   it came from stays as it is); earMix = a running daily mix; earPair = the comparison open on the lesson card; earVar = the way each
   exercise's lesson is played (direction, block / broken, chord type). */
let earTry = null, earRev = null, earMix = null, earPair = null, earVar = {}, earOpenEx = -1, earHint = false, earTop = false, earLastPlay = null, earLesCache = null, earUp = 0;
let earSing = null, singT = null, droneT = null, droneLeft = 0, droneLive = false;
/* One at a time: the guided path inside Practice (Engine.Ear.path…). A path question is an ordinary practice question (earQ.mode
   'practice') that carries its drill in earQ.path. earP = what the page keeps between questions: the answers heard lately (the engine
   avoids runs with it), a two-answer drill opened from "Review this" (it stays outside the path), the reset question, and whether the
   whole map is open while a question is in front (by default it is folded then, so that the answers stay on screen). */
let earP = {hist: [], adhoc: null, ask: false, full: false};
const pathTracks = () => EAR.pathTracksFor(earEx().id, earStat().level, key());
function pathTrack() { const ts = pathTracks(), want = earSet().ptrack[earEx().id]; return ts.includes(want) ? want : ts[0] || null; }
const pathOn = () => earSet().pmode === 'path' && !!pathTrack();
const pathLeave = () => { earP.adhoc = null; earP.hist = []; earP.ask = false; };   // (full stays: it is how the player likes the map)
const DRONE_LOOPS = 16;   // the drone is struck again this often after the last sound, then it rests (an editor left open and out of sight falls silent)
const earSet = () => learnLoad().set;
const earEx = () => EAR.EX_BY_ID[earSet().ex] || EAR.EXERCISES[0];
const earStat = id => learnLoad().ear.ex[id || earEx().id];
const earSpeed = () => earSet().speed || 1;
// the mode on screen: a lesson opened for review, a running mix, the lesson of a level that was never opened, else the chosen step
function earModeNow() {
  if (earRev) return 'learn'; if (earMix) return 'mix';
  const st = learnLoad(), X = earEx();
  if (earUp && earQ && earAns) return st.set.mode;   // a level was just won: the answer stays on screen, the new lesson is one click away
  return EAR.isSeen(st.study, st.ear, X.id, st.ear.ex[X.id].level) ? st.set.mode : 'learn';
}
// what the lesson card is about: the exercise and level in front, in the editor's key (a review keeps the key of its question)
const earCtx = () => (earRev ? {ex: earRev.ex, level: earRev.level, key: Object.assign({accidentals: S.acc}, earRev.key)} : {ex: earEx().id, level: earStat().level, key: key()});
function earLesson() {
  const c = earCtx(), v = earVar[c.ex] != null ? earVar[c.ex] : null, sig = JSON.stringify([c.ex, c.level, c.key.root, c.key.scale && c.key.scale.id ? c.key.scale.id : c.key.scale, S.acc, S.vel, v, earPair]);
  if (earLesCache && earLesCache.sig === sig) return earLesCache.val;
  const val = EAR.lesson(c.ex, c.level, c.key, {vel: S.vel, variant: v, pair: earPair});
  earLesCache = {sig, val};
  return val;
}
// the lesson in front counts as opened from the first thing done on it; a lesson that was shown because its level was new stays
// in front until the player goes on (it does not flip back to the step that was chosen before)
function earSeenNow() { const st = learnLoad(), c = earCtx(); if (!EAR.isSeen(st.study, st.ear, c.ex, c.level)) { if (!earRev && !earMix) st.set.mode = 'learn'; EAR.markSeen(st.study, c.ex, c.level); learnSave(); } }
function earMark(what, part) {
  earNow = what;
  document.querySelectorAll('.earpart').forEach((el, j) => el.classList.toggle('playing', j === part));
  document.querySelectorAll('[data-earplay]').forEach(el => el.classList.toggle('sounding', what != null && el.dataset.earplay === what));
}
function earSingPaint() { const el = document.querySelector('.earsing'); if (el) { el.classList.toggle('on', !!earSing); el.innerHTML = earSing ? earSingHTML() : ''; } }
const earSingHTML = () => `<b>${earSing.left}</b><span>Sing or hum it back. It plays again in ${earSing.left} second${earSing.left === 1 ? '' : 's'}.</span>`;
function earSingStop() { clearTimeout(singT); singT = null; if (earSing) { earSing = null; earSingPaint(); } }
// after the question: a pause to sing it back, counted down on the page, then the question once more
function earSingStart() {
  const n = earSet().sing;
  if (!n || !earQ || earAns || (earTry && earTry.done)) return;
  earSing = {left: n}; earSingPaint();
  const tick = () => { singT = null; if (!earSing) return; earSing.left--;
    if (earSing.left <= 0) { earSing = null; earSingPaint(); if (earQ && !earAns && !(earTry && earTry.done)) earPlay(earQ.play, 'q', earQ.parts); }
    else { earSingPaint(); singT = setTimeout(tick, 1000); } };
  singT = setTimeout(tick, 1000);
}
/* The drone (tonic + 5th, soft) sounds under lessons and practice. It is made of ordinary preview notes that all carry their own end:
   it is merged into every timeline that plays, and between sounds it is struck again in pieces of EAR.DRONE_LEN beats.
   Every stop path of the ear player stops it, because it only ever lives inside the one preview. */
const droneWanted = () => S.view === 'learn' && ROLE() === 'editor' && learnLoad().set.tab === 'ear' && earSet().drone && ['learn', 'practice'].includes(earModeNow());
const droneKey = () => (earQ && earQ.mode === 'practice' && earModeNow() === 'practice' ? earQ.key : earCtx().key);
function dronePaint() { const el = document.querySelector('.dronest'); if (el) el.textContent = droneText(); }
const droneText = () => (!earSet().drone ? '' : droneLive ? 'sounding' : 'resting: it comes back with the next sound');
function earSend(list, quizBpm) {
  const msb = 60000 / quizBpm, total = EAR.total(list) + 0.1;
  if (MAX) { const f = bpmNow() / quizBpm, msg = [+(total * f).toFixed(3), 0, list.length], to = heardAt(); list.forEach(e => msg.push(+(e[0] * f).toFixed(3), +(e[1] * f).toFixed(3), encP(e[2], to), e[3])); toMaxBulk('preview', msg); }
  else { Synth.ensure(); if (Synth.ctx) { if (Synth.ctx.state === 'suspended') Synth.ctx.resume(); Synth.stop(); Synth.stopSched(); const t0 = Synth.ctx.currentTime + 0.05; list.forEach(e => Synth.note(e[2], e[3], t0 + e[0] * msb / 1000, e[1] * msb / 1000, false)); } }
  return total * msb;
}
function droneLoop() {
  clearTimeout(droneT); droneT = null;
  if (earNow) return;                                                    // something is playing: it carries the drone and calls back when it ends
  if (!droneWanted() || droneLeft <= 0 || isPlaying || scalePlaying) { droneLive = false; dronePaint(); return; }
  droneLeft--;
  const quizBpm = EAR.BPM * earSpeed();
  earSend(EAR.drone(droneKey(), EAR.DRONE_LEN, S.vel), quizBpm);
  droneLive = true; dronePaint();
  droneT = setTimeout(droneLoop, EAR.DRONE_LEN * 60000 / quizBpm);
}
// start (or keep) the drone after something the player did
function droneKick() { if (droneWanted()) { droneLeft = DRONE_LOOPS; if (!earNow && !droneT) droneLoop(); } else if (droneLive && !earNow) earStop(); }
// stop a question / answer / drone that is sounding (the quiz never leaves notes behind: the preview player owns every note-off)
function earStop(keepSound) {
  earTimers.forEach(clearTimeout); earTimers = []; clearTimeout(droneT); droneT = null; earSingStop();
  const was = earNow || droneLive; earMark(null, -1);
  if (!keepSound) droneLive = false;
  if (was && !keepSound) { if (MAX) toMaxBulk('preview', [0, 0, 0]); else Synth.stopSched(); dronePaint(); }
}
/* Play a timeline ([startBeat, durBeats, pitch, vel] in beats at EAR.BPM). The preview player runs at Live's tempo, so the beats are
   rescaled: a question always takes the same time, whatever the Set's tempo. Plain pitches = the chord part, so with Split outputs on
   the notes still sound on this track. then: called when the timeline has run to its end (not when it was cut off). */
function earPlay(list, what, parts, then) {
  if (!list || !list.length) return;
  earStop(true);                                   // the new preview replaces whatever was sounding
  if (isPlaying) stopPlay();
  if (scalePlaying) stopScale(true);
  const dr = droneWanted();
  if (dr) { list = EAR.withDrone(list, droneKey(), S.vel); droneLeft = DRONE_LOOPS; }
  const was = droneLive; droneLive = dr; if (was !== dr) dronePaint();
  const quizBpm = EAR.BPM * earSpeed(), msb = 60000 / quizBpm, total = EAR.total(list) + 0.1;
  earSend(list, quizBpm);
  earMark(what, -1);
  (parts || []).forEach((p, j) => earTimers.push(setTimeout(() => earMark(what, j), p.t * msb)));
  earTimers.push(setTimeout(() => { earTimers = []; earMark(null, -1); if (then) then(); droneLoop(); }, total * msb));
}
const earKeyOf = q => ({root: q.key.root, scale: E.SCALE_BY_ID[q.key.scale] || E.SCALE_BY_ID.major, accidentals: S.acc});
const earToday = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function earNew(play) {
  earStop(play !== false);   // about to play: the new preview replaces the old one
  const st = learnLoad(), set = st.set; earUp = 0; let mode = earModeNow();
  if (mode === 'mix' && (!earMix || earMix.done || !earMix.plan[earMix.i])) { render(); return; }
  // a question asked for from a lesson (▶ Start, Enter): that is the test, and the lesson counts as opened
  if (mode === 'learn') { earRev = null; earSeenNow(); set.mode = mode = 'test'; learnSave(); }   // (set after earSeenNow)
  if (mode === 'practice' && (earP.adhoc || pathOn())) return earPathNew(play);
  const mx = mode === 'mix' ? earMix.plan[earMix.i] : null, X = mx ? EAR.EX_BY_ID[mx.ex] : earEx(); earSeed = (earSeed + 1) >>> 0;
  const r = EAR.rng(earSeed), k = set.keyMode === 'random' ? {root: Math.floor(r() * 12), scale: E.SCALE_BY_ID[r() < 0.5 ? 'major' : 'minor'], accidentals: S.acc} : key();
  const level = mx ? mx.level : earStat(X.id).level, o = {start: set.start, vel: S.vel, avoid: earLast[X.id]};
  if (mx && mx.want != null) o.want = mx.want;
  if (mode === 'practice') { const ps = EAR.pracState(st.study, X.id, level, k, {steps: set.steps}); if (ps.ids) o.only = ps.ids; }
  earQ = EAR.makeQuestion(X.id, level, k, r, o);
  earQ.seed = earSeed; earQ.mode = mode; earAns = null; earLast[X.id] = earQ.answer; earResetAsk = false; earHint = false; earUp = 0;
  earTry = mode === 'practice' ? {wrong: [], done: false, gaveUp: false, first: null, opened: null, ready: false} : null;
  render();
  if (play !== false) earPlay(earQ.play, 'q', earQ.parts, set.sing ? earSingStart : null); else droneKick();
}
/* The next question of the path (or of a two-answer drill). Pitches vary by default: every question gets a new key note, and intervals
   and chords start on it, so that the reference, the drone and the note names all fit. The mode stays (a path of scale degrees is in
   major or in minor). "As in Settings" follows Key and Start on like the rest of Practice. */
function earPathNew(play) {
  const st = learnLoad(), set = st.set; earSeed = (earSeed + 1) >>> 0;
  const r = EAR.rng(earSeed), ad = earP.adhoc, tid = ad ? ad.track : pathTrack(), T = EAR.PATH_BY_ID[tid];
  const D = !T ? null : ad ? EAR.pathPairDrill(tid, ad.a, ad.b, r, {hist: earP.hist}) : EAR.pathDrill(st.study, tid, r, {hist: earP.hist});
  if (!D) { pathLeave(); earQ = null; earTry = null; render(); return; }
  const k0 = key(), fixed = set.ppitch === 'set' && set.keyMode !== 'random';
  const k = {root: fixed ? k0.root : Math.floor(r() * 12), scale: E.SCALE_BY_ID[T.mode || EAR.quizKey(k0).scale.id], accidentals: S.acc};
  earQ = EAR.pathQuestion(D, k, r, {vel: S.vel, start: set.ppitch === 'set' ? set.start : 'tonic', level: earStat(T.ex).level});
  earQ.seed = earSeed; earQ.mode = 'practice'; earAns = null; earResetAsk = false; earHint = false; earUp = 0; earP.ask = false;
  earTry = {wrong: [], done: false, gaveUp: false, first: null, opened: null, ready: false, helped: false, choice: null, event: null};
  earP.hist.push(earQ.path.want); if (earP.hist.length > 6) earP.hist.shift();
  render();
  if (play !== false) earPlay(earQ.play, 'q', earQ.parts, set.sing ? earSingStart : null); else droneKick();
}
/* One answer per path question, and nothing is scored. A first try that was given without hearing a reference first goes into the stage
   (Engine.Ear.pathAnswer) and into the tally of missed answers; after a reference the question is for learning only.
   Wrong: what was played, then the other one, back to back, and both are named on the page. */
function earPathAnswer(id, gaveUp, played) {
  const q = earQ, t = earTry, st = learnLoad(), D = q.path, right = q.choices.find(x => x.id === q.answer), spot = D.kind === 'spot' && !!q.target;
  let pick = q.choices.find(x => x.id === String(id));
  if (!t) return;
  if (t.done) { if (pick && !played) earPlay(pick.play, 'c:' + pick.id); return; }
  if (!gaveUp && !pick && !played) return;
  earSingStop();
  const correct = !gaveUp && (played ? !!played.correct : pick.id === q.answer);
  // played: "spot it" is answered by playing back what sounded, which says yes or no by itself
  if (played) { t.played = earMine(played); if (spot) pick = q.choices.find(x => x.id === (correct ? q.answer : q.answer === 'yes' ? 'no' : 'yes')); }
  t.done = true; t.first = correct; t.gaveUp = !!gaveUp; t.choice = gaveUp || !pick ? null : pick.id;
  if (!t.helped) {
    const res = EAR.pathAnswer(st.study, D, correct); t.event = res.event;
    // the tally is kept by what really sounded: "yes" to a foil is that foil taken for the answer; a played answer is what was played
    const chosen = gaveUp ? null : played ? (correct ? D.want : EAR.PATH_BY_ID[D.track].order.includes(String(played.choice)) ? String(played.choice) : null) : spot ? (correct ? D.want : pick.id === 'yes' ? D.target : null) : pick.id;
    EAR.noteItem(st.study, q.ex, D.want, chosen, correct);
    if (earP.adhoc) { earP.adhoc.last.push(correct ? 1 : 0); if (earP.adhoc.last.length > EAR.PATH_WIN) earP.adhoc.last.shift(); }
    learnSave();
  }
  render();
  if (correct) { droneKick(); return; }
  if (played) earPlay(EAR.join(played.play, spot ? (D.want === D.target ? q.target : q.foil).play : right ? right.play : q.play, 1), 'cmp');   // what was played, then what it was
  else if (spot) { const heard = D.want === D.target ? q.target : q.foil, other = heard === q.target ? q.foil : q.target; earPlay(EAR.join(heard.play, other.play, 1), 'cmp'); }
  else if (right) earPlay(pick ? EAR.join(pick.play, right.play, 1) : right.play, pick ? 'cmp' : 'c:' + right.id, pick ? null : ansParts(q));
}
// the first click on an answer is scored; after that, clicking any answer just plays it (to compare).
// played = an answer given on the keyboard (Engine.Ear.gradePlayed): it counts exactly like the click it stands for
function earAnswer(id, gaveUp, played) {
  if (!earQ) return;
  if (earQ.mode === 'practice') return earPractise(id, gaveUp, played);
  const pick = earQ.choices.find(x => x.id === String(id)), right = earQ.choices.find(x => x.id === earQ.answer);
  if (earAns) { if (pick && !played) earPlay(pick.play, 'c:' + pick.id, pick.id === earQ.answer ? ansParts(earQ) : null); return; }
  if (!gaveUp && !pick && !played) return;
  earSingStop();
  const res = gaveUp ? {correct: false, choice: null} : played ? {correct: !!played.correct, choice: played.choice == null ? null : String(played.choice)} : EAR.check(earQ, pick.id), st = learnLoad();
  if (earQ.mode === 'mix' && earMix) {   // the daily mix is not scored: it only feeds the tally of what is missed
    earMix.n++; if (res.correct) earMix.ok++; else earMix.log.push({rv: EAR.reviewOf(earQ, res.choice), ex: earQ.ex, answer: (right || {}).label || earQ.answer, choice: played ? played.label : pick ? pick.label : null});
    earAns = {choice: res.choice, correct: res.correct, gaveUp: !!gaveUp, levelUp: 0, points: 0, mix: true};
  } else {
    const rec = EAR.record(st.ear, earQ.ex, earQ.level, res.correct, {auto: st.set.auto});
    earAns = {choice: res.choice, correct: res.correct, gaveUp: !!gaveUp, levelUp: rec.levelUp, points: rec.points}; earUp = rec.levelUp;
  }
  if (played) earAns.played = earMine(played);
  EAR.noteItem(st.study, earQ.ex, earQ.answer, res.choice, res.correct);
  learnSave(); render();
  // wrong: your answer first, then the right one, so the difference is heard at once
  if (!res.correct && right) { const mine = played ? played.play : pick ? pick.play : null; earPlay(mine ? EAR.join(mine, right.play, 1) : right.play, 'cmp'); }
}
/* Practice: as many tries as it takes, and nothing is scored. Only the first try of a question goes into the practice window
   (the dots, the step-by-step unlocking and "Ready for the test?") and into the tally of missed answers. */
function earPractise(id, gaveUp, played) {
  if (earQ.path) return earPathAnswer(id, gaveUp, played);
  const q = earQ, t = earTry, st = learnLoad(), pick = q.choices.find(x => x.id === String(id)), right = q.choices.find(x => x.id === q.answer);
  if (!t) return;
  if (t.done) { if (pick && !played) earPlay(pick.play, 'c:' + pick.id, pick.id === q.answer ? ansParts(q) : null); return; }
  if (!gaveUp && !pick && !played) return;
  if (!gaveUp && !played && t.wrong.includes(pick.id)) { earPlay(pick.play, 'c:' + pick.id); return; }   // ruled out already: just hear it again
  earSingStop();
  const correct = !gaveUp && (played ? !!played.correct : pick.id === q.answer);
  if (t.first == null) {
    t.first = correct;
    const r = EAR.practise(st.study, q.ex, q.level, correct, earKeyOf(q), {steps: st.set.steps}); t.opened = r.opened; t.ready = r.state.ready;
    EAR.noteItem(st.study, q.ex, q.answer, gaveUp ? null : played ? (played.choice == null ? null : String(played.choice)) : pick.id, correct); learnSave();
  }
  if (played) t.played = earMine(played);
  if (correct || gaveUp) { t.done = true; t.gaveUp = !!gaveUp; render(); if (gaveUp && right) earPlay(right.play, 'c:' + right.id, ansParts(q)); else droneKick(); }
  else { if (pick && !t.wrong.includes(pick.id)) t.wrong.push(pick.id); t.miss = (t.miss || 0) + 1; render();
    earPlay(EAR.join(played ? played.play : pick.play, q.ex === 'melody' && q.alt ? q.alt.play : q.play, 1), 'cmp'); }   // your choice, then the question again: the difference is heard, nothing is given away
}
// a step of Learn → Practice → Test, chosen by the player
function earGo(mode) {
  if (!EAR_MODES.some(m => m[0] === mode)) return;
  earStop(); earRev = null; earMix = null; earUp = 0; pathLeave(); if (mode !== 'learn') earSeenNow();
  earSet().mode = mode; earQ = null; earAns = null; earTry = null; earPair = null; earOpenEx = -1; earHint = false; earTop = true; earUp = 0;
  learnSave(); render(); droneKick();
}
// one sound of the lesson card (a second click on the one that is sounding stops it)
function earLPlay(what, list, parts) {
  if (earNow === what) { earStop(); droneKick(); return; }
  earSeenNow(); earLastPlay = [what, list, parts];
  earPlay(list, what, parts);
}
function earLesAct(k, v, j) {
  const L = earLesson(), it = L.items.find(x => x.id === v);
  if (k === 'item' && it) earLPlay('li:' + it.id, it.play);
  else if (k === 'ctx' && it && it.ctx) earLPlay('lx:' + it.id, it.ctx.play);
  else if (k === 'pull' && it && it.pull) earLPlay('lp:' + it.id, it.pull.play);
  else if (k === 'alt' && it && it.alts && it.alts[j]) earLPlay('la:' + it.id + ':' + j, it.alts[j].play);
  else if (k === 'extra') { const x = L.extras.find(e => e.id === v); if (x) earLPlay('le:' + x.id, x.play); }
  else if (k === 'ex' && L.examples[j]) { const x = L.examples[j]; if (earOpenEx !== j) { earOpenEx = j; render(); } earLPlay('lg:' + j, x.play, x.parts); }
  else if (k === 'pair') { const ab = String(v).split('|'), p = L.pairs.find(x => x.a === ab[0] && x.b === ab[1]) || (L.pair && L.pair.a === ab[0] && L.pair.b === ab[1] ? L.pair : null); if (!p) return;
    if (!earPair || earPair[0] !== p.a || earPair[1] !== p.b) { earPair = [p.a, p.b]; render(); }
    earLPlay('pr:' + p.a + '|' + p.b, p.play); }
  else if ((k === 'pa' || k === 'pb') && L.pair) { const x = L.items.find(i => i.id === (k === 'pa' ? L.pair.a : L.pair.b)); if (x) earLPlay(k, x.cmp); }
  else if (k === 'song') { const ex = earSongEx()[j]; if (!ex) return; const its = theoryItems().slice(ex.from, ex.to + 1); if (its.length) earLPlay('sg:' + j, EAR.chordsTL(its.map(x => x.ch), S.vel, 2, 3)); }
}
// where the section being edited holds something from the lesson in front
function earSongEx() { const c = earCtx(); try { return S.prog.length ? EAR.songExamples(c.ex, c.level, theoryItems(), {bar: BAR()}) : []; } catch (e) { console.error(e); return []; } }
function earReview(rv, from) {
  if (!rv || !EAR.EX_BY_ID[rv.ex]) return;
  earStop();
  const L = EAR.lesson(rv.ex, rv.level, rv.key, {pair: rv.pair || undefined, variant: rv.variant}), lab = id => (L.items.find(i => i.id === id) || {}).label;
  earRev = {ex: rv.ex, level: rv.level, key: rv.key, from, pair: rv.pair && L.pair ? [String(rv.pair[0]), String(rv.pair[1])] : null,
    track: rv.pair && L.pair ? EAR.pathTrackOf(rv.ex, rv.level, rv.key, rv.variant, rv.pair) : null, note: rv.pair && L.pair ? `It was ${lab(rv.pair[0])}; you chose ${lab(rv.pair[1])}. Hear the two side by side.` : 'The lesson for the question you just heard.'};
  if (rv.variant != null) earVar[rv.ex] = rv.variant;
  earPair = L.pair ? [L.pair.a, L.pair.b] : null; earOpenEx = -1; earTop = true;
  EAR.markSeen(learnLoad().study, rv.ex, rv.level); learnSave(); render(); droneKick();
}
function earMixStart() {
  earStop(); pathLeave(); const st = learnLoad(); earSeed = (earSeed + 1) >>> 0;
  const plan = EAR.dailyMix(st.ear, st.study, EAR.rng((earSeed ^ 0x5bd1e995) >>> 0), {key: key(), n: EAR.MIX_N});
  earRev = null; earQ = null; earAns = null; earTry = null; earTop = true;
  earMix = {plan, i: 0, n: 0, ok: 0, log: [], done: !plan.length, empty: !plan.length};
  if (plan.length) earNew(); else render();
}
function earMixNext() {
  if (!earMix || earMix.done) return;
  earMix.i++;
  if (earMix.i >= earMix.plan.length) { earStop(); earMix.done = true; earQ = null; earAns = null; earTop = true; EAR.dailyDone(learnLoad().study, earToday(), earMix.n, earMix.ok); learnSave(); render(); }
  else earNew();
}
/* ---------------------------------------------------------- answer by playing
   With Answer set to Play, a question of intervals, chord quality, inversions, scale degrees or melody dictation is answered on the
   MIDI keyboard. All the judging is Engine.Ear (playSpec, capFeed, capReady, gradePlayed); here the notes only come in and the result
   goes into the same answer functions as a click.
   The device hands over its MIDI input only while this page asks for it: playSync() is the one place that decides, from what is on
   screen, and it runs before every render. While a question waits for a played answer the page repeats 'earin 1' every second; Max
   performs again by itself when that stops. The page also stops asking when it is hidden, and after PLAY_IDLE_MS without a click, a
   key press or a mouse move here (an editor that was closed with a question open must not hold the keyboard back). */
const PLAY_IDLE_MS = 120000, PLAY_BEAT_MS = 1000;
let earCap = null, capOn = false, capBeat = null, capUser = Date.now(), capKeyT = null;
const playOn = () => earSet().answer === 'play';
const ansParts = q => q.cparts || q.parts;   // the marks that fit an answer played on its own (a phrase without its cadence)
const earMine = p => ({label: p.label, sub: p.sub || '', why: p.why || '', detail: p.detail || null, play: p.play, choice: p.choice == null ? null : String(p.choice)});
// the question on screen, as renderEar shows it
function earShownQ() { const mode = earModeNow(), c = earCtx(); return earQ && (earQ.mode || 'test') === mode && mode !== 'learn' && (mode === 'mix' || earQ.ex === c.ex) ? earQ : null; }
// the question that waits for a played answer, with what is to be played: null when there is none
function playLive() {
  if (S.view !== 'learn' || ROLE() !== 'editor' || learnLoad().set.tab !== 'ear' || !playOn()) return null;
  const q = earShownQ(); if (!q || (q.mode === 'practice' ? !earTry || earTry.done : !!earAns)) return null;
  const spec = EAR.playSpec(q, {first: earSet().pfirst, accidentals: S.acc});
  return spec ? {q, spec} : null;
}
const playIdle = () => Date.now() - capUser >= PLAY_IDLE_MS;
const playHidden = () => typeof document !== 'undefined' && document.hidden === true;
function playSync() {
  const live = playHidden() || playIdle() ? null : playLive();
  if (live) {
    if (!earCap || earCap.q !== live.q) { if (earCap) clearTimeout(earCap.t); earCap = {q: live.q, spec: live.spec, c: EAR.capNew(live.spec), sticky: [], msg: '', t: null, last: 0}; }
    else earCap.spec = live.spec;
    if (!capOn) { capOn = true; toMax('earin', 1); clearTimeout(capBeat); capBeat = setTimeout(playBeat, PLAY_BEAT_MS); }
  } else {
    if (capOn) { capOn = false; toMax('earin', 0); clearTimeout(capBeat); capBeat = null; }
    if (earCap) { clearTimeout(earCap.t); earCap = null; }
  }
}
function playBeat() {
  capBeat = null; if (!capOn) return;
  playSync();
  if (capOn) { toMax('earin', 1); capBeat = setTimeout(playBeat, PLAY_BEAT_MS); } else render();   // it just paused: say so on the page
}
// something was done on this page: the keyboard may be listened to (again)
function playTouch() { const was = playIdle(); capUser = Date.now(); if (was && !capOn && playLive()) render(); }
const playName = p => E.noteName(p, earCap ? earKeyOf(earCap.q) : key());
function playInner() {
  const cp = earCap, sp = cp.spec, P = EAR.capPlayed(cp.c), chord = sp.kind === 'chord', lit = chord ? P.held.concat(cp.sticky) : P.held.concat(P.seq.slice(-1));
  const read = chord ? (lit.length ? [...new Set(lit)].sort((a, b) => a - b).map(playName).join(' + ') : '') : P.seq.map(playName).join(' → ');
  return `<div class="playkb">${keyboardSVG(lit, {lo: 41, hi: 84, h: 40, act: 'earkey', labels: true})}</div>
    <div class="playrow"><span class="playread${read ? '' : ' dim'}">${read ? esc(read) : MAX ? 'Listening to your keyboard…' : 'Click the keys'}</span>${sp.kind === 'melody' ? `<span class="eardim">${P.seq.length} of ${sp.n} notes</span>` : ''}
      <span class="grow"></span>${chord && cp.sticky.length ? `<button data-act="earkeygo" class="on" title="Answer with the keys marked on the picture">✓ Answer with these keys</button>` : ''}<button data-act="earkeyclear" title="Forget what was played so far and start again (Backspace)"${read ? '' : ' disabled'}>Clear</button></div>
    ${cp.msg ? `<div class="playmsg">${esc(cp.msg)} Nothing was counted.</div>` : ''}`;
}
function playPaint() { const el = document.getElementById('earplay'); if (el && earCap) el.innerHTML = playInner(); }
// the panel that takes the place of the answer buttons while a question waits for a played answer ('' when it does not)
function renderPlay(q, spotText) {
  if (!playOn() || !q) return '';
  const spec = EAR.playSpec(q, {first: earSet().pfirst, accidentals: S.acc});
  if (!spec) return '';
  const head = `<div class="playhead"><b>🎹 ${spotText || 'Play your answer'}</b><span>${esc(spec.text)}</span>${spec.first ? `<span class="playfirst">${esc(spec.first.label)}: <b>${esc(spec.first.name)}</b></span>` : ''}</div>`;
  if (!earCap || earCap.q !== q) return `<div class="earplay paused">${head}<div class="playmsg">Paused: nothing was clicked or typed here for two minutes, so your keyboard was given back to ${VST ? 'the plugin' : 'the device'}. Move the mouse over this window to go on.</div></div>`;
  return `<div class="earplay">${head}<div id="earplay">${playInner()}</div>
    <div class="eardim">${esc(spec.free)} ${MAX ? 'You hear your keys on this track\'s instrument. Trigger keys, chord modifiers and Latch rest while the question is open.' : 'No MIDI keyboard reaches a browser page: click the keys on the picture' + (spec.kind === 'chord' ? ', then ✓ Answer.' : '.')}</div></div>`;
}
function playCheck() {
  const cp = earCap; if (!cp) return; clearTimeout(cp.t); cp.t = null;
  const now = performance.now();
  if (EAR.capReady(cp.c, now)) return playCommit();
  if (cp.c.seq.length && now - cp.c.on < EAR.CHORD_MS + 20) cp.t = setTimeout(playCheck, EAR.CHORD_MS + 10);   // a note or two notes become an answer once the chord window is over
}
function playCommit() {
  const cp = earCap; if (!cp) return;
  const res = EAR.gradePlayed(cp.q, EAR.capPlayed(cp.c), {vel: S.vel, accidentals: S.acc});
  clearTimeout(cp.t); cp.t = null; cp.c = EAR.capNew(cp.spec); cp.sticky = [];
  if (res.redo) { cp.msg = res.redo; playPaint(); return; }
  cp.msg = ''; earAnswer(res.choice, false, res);
}
// a note from the keyboard (Max sends it while it is asked to: 'earnote pitch velocity', velocity 0 = key up)
function earNoteIn(p, v) {
  if (!capOn || !earCap) return;
  EAR.capFeed(earCap.c, p, v, performance.now()); if (+v > 0) earCap.msg = '';
  playPaint(); playCheck();
}
// a key of the picture: a note of its own (never part of a chord with the one before); for a chord the keys are marked first
function playKey(p) {
  const cp = earCap; if (!capOn || !cp || !(p >= 0 && p <= 127)) return;
  Out.play([p]); clearTimeout(capKeyT); capKeyT = setTimeout(() => Out.stop(), 350);
  if (cp.spec.kind === 'chord') { cp.sticky = cp.sticky.includes(p) ? cp.sticky.filter(x => x !== p) : cp.sticky.concat([p]); cp.msg = ''; playPaint(); return; }
  const t = Math.max(performance.now(), cp.last + EAR.CHORD_MS + 1); cp.last = t + 1; cp.msg = '';
  EAR.capFeed(cp.c, p, 100, t); EAR.capFeed(cp.c, p, 0, t + 1);
  if (EAR.capReady(cp.c, t + 1)) playCommit(); else playPaint();
}
function playKeysGo() {
  const cp = earCap; if (!capOn || !cp || cp.spec.kind !== 'chord' || !cp.sticky.length) return;
  const t = Math.max(performance.now(), cp.last + EAR.CHORD_MS + 1); cp.last = t + 1; cp.c = EAR.capNew(cp.spec);
  cp.sticky.forEach(p => EAR.capFeed(cp.c, p, 100, t)); cp.sticky.forEach(p => EAR.capFeed(cp.c, p, 0, t + 1));
  playCommit();
}
function playClear() { const cp = earCap; if (!cp) return; clearTimeout(cp.t); cp.t = null; cp.c = EAR.capNew(cp.spec); cp.sticky = []; cp.msg = ''; playPaint(); }
const mineText = (m, verb) => `${verb || 'you played'} <b>${esc(m.label)}</b>${m.sub ? ` (${esc(m.sub)})` : ''}`;
function earKeydown(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key, mode = earModeNow();
  if (mode === 'learn') {   // on a lesson card the number keys play its answers; Space repeats the last sound; nothing starts a question
    if (/^[0-9]$/.test(k)) { const it = earLesson().items[k === '0' ? 9 : +k - 1]; if (it) earLesAct('item', it.id); }
    else if (k.toLowerCase() === 't') earLPlay('tonic', earLesson().ref.tonic);
    else if (k.toLowerCase() === 'c') earLPlay('cadence', earLesson().ref.cadence);
    else if (k === ' ') { e.preventDefault(); if (earLastPlay) earPlay(earLastPlay[1], earLastPlay[0], earLastPlay[2]); }
    else if (k === 'Enter') e.preventDefault();
    return;
  }
  const live = earQ && (earQ.mode || 'test') === mode ? earQ : null, over = earAns || (earTry && earTry.done), byKeys = !!earCap && earCap.q === live;
  if (byKeys && (/^[0-9yn]$/i.test(k) || k === 'Backspace')) { if (k === 'Backspace') { e.preventDefault(); playClear(); } return; }   // the answer comes from the keyboard
  if (k === ' ') { e.preventDefault(); if (live) earPlay(live.play, 'q', live.parts); else if (mode !== 'mix') earNew(); }
  else if (k === 'Enter') { e.preventDefault(); if (mode === 'mix') { if (over) earMixNext(); } else if (!live || over) earNew(); }
  else if (/^[0-9]$/.test(k) && live) { const c = live.choices[k === '0' ? 9 : +k - 1]; if (c) earAnswer(c.id); }
  else if (/^[yn]$/i.test(k) && live && live.path && live.path.kind === 'spot' && live.target) earAnswer(k.toLowerCase() === 'y' ? 'yes' : 'no');
  else if (k.toLowerCase() === 't' && live) earPlay(live.ref.tonic, 'tonic');
  else if (k.toLowerCase() === 'c' && live) earPlay(live.ref.cadence, 'cadence');
}
const pct = s => { const a = EAR.accuracy(s); return a == null ? '–' : a + '%'; };
let earTopCache = null;   // the last level of an exercise holds all its answers: their names, for the "missed most" line
function earTopLesson(ex) { const k = key(), sig = ex + '|' + k.root + '|' + k.scale.id + '|' + S.acc; if (!earTopCache || earTopCache.sig !== sig) earTopCache = {sig, val: EAR.lesson(ex, EAR.levelCount(ex), k)}; return earTopCache.val; }
const aidText = (a, both) => (a.at === 'the first two notes' ? 'the first two notes of ' : '') + `<b>${esc(a.title)}</b>` + (a.at === 'the first two notes' ? '' : ': ' + esc(a.at)) + (both ? ` <i>(${a.dir === 'up' ? 'rising' : 'falling'})</i>` : '');
// the tools that set the key in the ear: reference and drone (lessons and practice)
function earTools(keyName) {
  const set = earSet();
  return `<div class="earctl lestools"><span class="earkey">${esc(keyName)}</span><button data-act="earref" data-v="tonic" data-earplay="tonic" title="The key note and the tonic chord (T)">♪ Tonic</button><button data-act="earref" data-v="cadence" data-earplay="cadence" title="The three main chords of the key, ending at home: it sets the key in your ear (C)">♪ Cadence</button>
    <span class="sep"></span><button data-act="eardrone" class="${set.drone ? 'on' : ''}" title="Holds the key note and its 5th softly under everything you play here, so that home never leaves your ear">∿ Drone</button><span class="eardim dronest">${esc(droneText())}</span></div>`;
}
function renderLesson() {
  const L = earLesson(), c = earCtx(), st = learnLoad(), seen = EAR.isSeen(st.study, st.ear, c.ex, c.level), sec = S.sections[S.cur];
  const both = L.variant === 'harm';
  // One at a time: a card can start the path of its answer (not on a card opened for review: that one offers the two-answer drill)
  const ptid = earRev ? null : EAR.pathTrackOf(c.ex, c.level, c.key, L.variant, []), pst = ptid ? EAR.pathState(st.study, ptid) : null;
  const pbtn = id => { const x = pst && pst.items.find(i => i.id === id); return x ? `<div class="lesbtns"><button class="lespath" data-act="earpathstart" data-v="${esc(id)}" title="Practise this answer on its own in ② Practice: spot it, tell it apart from the one it is mixed up with, then add it to what you have mastered. Now: ${PATH_ST[x.st][1]}">${PATH_ST[x.st][0]} One at a time →</button></div>` : ''; };
  const cards = L.items.map((it, i) => `<div class="lescard${L.pair && (L.pair.a === it.id || L.pair.b === it.id) ? ' cmp' : ''}">
      <button class="lesplay" data-act="earles" data-k="item" data-v="${esc(it.id)}" data-earplay="li:${esc(it.id)}" title="Hear it">${i < 10 ? `<span class="kbd">${(i + 1) % 10}</span>` : ''}<span class="lesgo">▶</span><b>${esc(it.label)}</b>${it.sub ? `<i>${esc(it.sub)}</i>` : ''}</button>
      <div class="lesnotes">${esc(it.notes)}${it.deg ? `<span>${esc(it.deg)}</span>` : ''}${it.formula ? `<span>${esc(it.formula)}</span>` : ''}${it.names ? `<span>${esc(it.names)}</span>` : ''}</div>
      ${it.words ? `<div class="leswords">${esc(it.words)}</div>` : ''}${it.text ? `<div class="eardim">${esc(it.text)}</div>` : ''}
      ${it.pull || it.ctx || (it.alts && it.alts.length) ? `<div class="lesbtns">${it.pull ? `<button data-act="earles" data-k="pull" data-v="${esc(it.id)}" data-earplay="lp:${esc(it.id)}" title="The note, then the note it leans on">▶ ${esc(it.pull.label)}</button>` : ''}${it.ctx ? `<button data-act="earles" data-k="ctx" data-v="${esc(it.id)}" data-earplay="lx:${esc(it.id)}">▶ ${esc(it.ctx.label)}</button>` : ''}${(it.alts || []).map((a, j) => `<button data-act="earles" data-k="alt" data-v="${esc(it.id)}" data-j="${j}" data-earplay="la:${esc(it.id)}:${j}">▶ ${esc(a.label)}</button>`).join('')}</div>` : ''}
      ${it.aids && it.aids.length ? `<div class="lesaid"><i>If you know it:</i> ${it.aids.map(a => aidText(a, both)).join(' · ')}</div>` : ''}${pbtn(it.id)}</div>`).join('');
  const pairs = L.pairs.concat(L.pair && !L.pairs.includes(L.pair) ? [L.pair] : []);
  // the comparison that is open: under the pair buttons, or right at the top when the card was opened by "Review this"
  const pairBox = L.pair ? `<div class="lespair"><b>${esc(L.pair.label)}</b><span>${esc(L.pair.tip)}</span><div class="btnrow"><button class="earmain" data-act="earles" data-k="pair" data-v="${esc(L.pair.a + '|' + L.pair.b)}">▶ One, then the other</button><button data-act="earles" data-k="pa" data-earplay="pa">▶ ${esc((L.items.find(i => i.id === L.pair.a) || {}).label)}</button><button data-act="earles" data-k="pb" data-earplay="pb">▶ ${esc((L.items.find(i => i.id === L.pair.b) || {}).label)}</button></div></div>` : '';
  const cmp = pairs.length ? `<div class="lessec"><h5>Compare: easy to mix up</h5><div class="lespairs">${pairs.map(p => `<button data-act="earles" data-k="pair" data-v="${esc(p.a + '|' + p.b)}" data-earplay="pr:${esc(p.a + '|' + p.b)}" class="${L.pair === p ? 'on' : ''}" title="Plays one, then the other">⇄ ${esc(p.label)}</button>`).join('')}</div>
      ${L.pair ? (earRev ? '' : pairBox) : `<div class="eardim">Click a pair: it plays the first, then the second. Click again as often as you like.</div>`}</div>` : '';
  const exs = L.examples.length ? `<div class="lessec"><h5>${esc(L.exTitle || 'Whole progressions')}</h5><div class="lespairs">${L.examples.map((x, j) => `<button data-act="earles" data-k="ex" data-j="${j}" data-earplay="lg:${j}" class="${earOpenEx === j ? 'on' : ''}">▶ ${esc(x.label)}</button>`).join('')}</div>
      ${L.examples[earOpenEx] ? `<div class="earparts">${L.examples[earOpenEx].parts.map(p => `<span class="earpart shown"><b>${esc(p.label)}</b><i>${esc(p.name)}</i></span>`).join('')}</div>` : ''}</div>` : '';
  const extras = L.extras.length ? `<div class="lesbtns">${L.extras.map(x => `<button data-act="earles" data-k="extra" data-v="${esc(x.id)}" data-earplay="le:${esc(x.id)}">▶ ${esc(x.label)}</button>`).join('')}</div>` : '';
  const song = ['cadence', 'pattern', 'roman', 'quality', 'inversion'].includes(c.ex) ? (() => { const ex = earSongEx();
    return `<div class="lessec"><h5>In your song: section ${esc(sec.name)}</h5>${ex.length ? `<div class="lespairs">${ex.map((x, j) => `<button data-act="earles" data-k="song" data-j="${j}" data-earplay="sg:${j}" title="Plays these chords of your section. Nothing is changed">▶ ${esc(x.label)}<i>${x.bars[0] === x.bars[1] ? 'bar ' + x.bars[0] : 'bars ' + x.bars[0] + '–' + x.bars[1]}</i></button>`).join('')}</div>`
      : `<div class="eardim">${S.prog.length ? 'Nothing from this lesson is in this section yet.' : 'This section has no chords yet.'} When it has, you can hear it here.</div>`}</div>`; })() : '';
  return `${earRev ? `<div class="lesrev"><b>📘 Review</b><span>${esc(earRev.note)}</span><button class="on" data-act="earback">← Back to ${esc(earRev.from)}</button>${earRev.track && earRev.pair && !(earMix && !earMix.done) ? `<button data-act="earpairdrill" title="Two-choice practice on exactly these two answers, at changing pitches, in ② Practice. Not scored. It leaves ${esc(earRev.from)}">⇄ Drill these two</button>` : ''}</div>${pairBox}` : ''}
    <div class="lesfocus"><b>${seen || earRev ? '' : 'New · '}Level ${L.level}: ${esc(L.levelName)}</b><span>${esc(L.focus)}</span>${seen || earRev ? '' : `<span class="eardim lesnew">Read and listen first: every answer below is yours to click as often as you like. Then go on to ② Practice.</span>`}</div>
    <div class="lestext"><div><h5>What it is</h5>${L.what.map(s => `<p>${esc(s)}</p>`).join('')}</div><div><h5>What to listen for</h5><ul>${L.listen.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div></div>
    ${earTools(L.keyName)}
    <div class="lessec"><div class="leshead"><h5>Every answer of this level: click to hear</h5>${L.variants ? `<span class="seg">${L.variants.map(v => `<button data-act="earvar" data-v="${esc(v.id)}" class="${L.variant === v.id ? 'on' : ''}">${esc(v.label)}</button>`).join('')}</span>` : ''}</div>
      <div class="lesgrid">${cards}</div>${extras}</div>
    ${cmp}${exs}${song}
    ${earRev ? '' : `<div class="lesnext"><button class="earbig" data-act="earmode" data-v="practice">② Practise this →</button><button data-act="earmode" data-v="test">③ Straight to the test</button><span class="eardim">Keys: <span class="kbd">1</span>–<span class="kbd">9</span> hear an answer · <span class="kbd">T</span> tonic · <span class="kbd">C</span> cadence · <span class="kbd">Space</span> again</span></div>`}`;
}
const PATH_ST = {new: ['○', 'not started'], spot: ['◔', 'stage 1, spotting it'], pair: ['◑', 'stage 2, telling two apart'], join: ['◕', 'stage 3, joining the mix'], done: ['●', 'mastered']};
const earDots = (l, n) => { const x = l.slice(-n); return x.map(v => `<i class="${v ? 'ok' : 'bad'}"></i>`).join('') + '<i></i>'.repeat(Math.max(0, n - x.length)); };
// the switch at the top of Practice: the guided path, or the free practice of the whole level
function renderPmode(inPanel) {
  const set = earSet(), can = !!pathTrack(), on = !!earP.adhoc || (can && set.pmode === 'path');
  return `${inPanel ? '' : '<div class="pmode">'}<span class="seg pmodeseg"><button data-act="earpmode" data-v="path" class="${on ? 'on' : ''}"${can || on ? '' : ' disabled'} title="One answer at a time: spot it, tell it apart from the one it is mixed up with, then add it to what you have mastered">One at a time</button><button data-act="earpmode" data-v="free" class="${on ? '' : 'on'}" title="Questions from the whole level, as many tries as it takes">Free</button></span>${inPanel ? '' : `
    <span class="eardim">${on ? 'A guided path: one answer is learned in three stages, then the next one. Not scored.' : can ? 'Free: questions from the whole level. One at a time: a guided path, answer after answer.' : 'One at a time is for single sounds: intervals, chord quality, scale degrees and inversions. Progressions are practised in Free.'}</span></div>`}`;
}
// the map of the path: every answer with its state, the stage in front, the rule in plain words and what comes next
function renderPathPanel(folded) {
  const st = learnLoad(), set = st.set, ad = earP.adhoc;
  if (ad) { const a = EAR.pathLabel(ad.track, ad.a), b = EAR.pathLabel(ad.track, ad.b), n = ad.last.length;
    return `<div class="pathbox adhoc"><div class="pathhead">${renderPmode(true)}<b>⇄ ${esc(a.label)} or ${esc(b.label)}?</b><span class="earlvn">${esc(EAR.PATH_BY_ID[ad.track].name)}</span><span class="eardots">${earDots(ad.last, EAR.PATH_WIN)}</span><span class="grow"></span><button data-act="earpathback">← ${pathTrack() ? 'To the path' : 'To Free practice'}</button></div>
      <div class="eardim">Only these two, at changing pitches, for as long as you like${n ? `: ${ad.last.reduce((x, y) => x + y, 0)} of your last ${n} first tries right` : ''}. This drill is outside the path and is not scored.</div></div>`; }
  const tid = pathTrack(), ps = EAR.pathState(st.study, tid), ts = pathTracks(), okN = ps.last.slice(-ps.win).reduce((x, y) => x + y, 0);
  const chips = ps.items.map(it => `<button class="pchip st-${it.st}${it.cur ? ' cur' : ''}" data-act="earpathpick" data-v="${esc(it.id)}" title="${esc(it.label)}: ${PATH_ST[it.st][1]}${it.cur ? ' (in front)' : '. Click to work on it'}"><i>${PATH_ST[it.st][0]}</i>${esc(it.short)}</button>`).join('');
  const stages = ['① Spot it', '② Tell two apart', '③ Join the mix'].map((n, i) => `<span class="pst${ps.stageNo === i + 1 ? ' on' : ps.stageNo > i + 1 ? ' past' : ''}">${n}</span>`).join('');
  const fold = earQ && earQ.path ? `<button data-act="earpathfull" class="ghost" title="${folded ? 'The whole map: the foils, the rule of this stage, what comes next, pitch and reset' : 'Fold the map, so that the answers stay on screen'}">${folded ? '▾ More' : '▴ Less'}</button>` : '';
  if (folded) return `<div class="pathbox folded"><div class="pathhead">${renderPmode(true)}<b>${esc(ps.name)}</b>${ts.length > 1 ? `<span class="seg">${ts.map(t => `<button data-act="earptrack" data-v="${t}" class="${t === tid ? 'on' : ''}">${esc(EAR.PATH_BY_ID[t].way)}</button>`).join('')}</span>` : ''}<span class="grow"></span><span class="earlvn">${ps.mastered.length} of ${ps.total} mastered</span>${fold}</div>
    <div class="pathmap">${chips}</div>
    <div class="pathstages">${stages}${ps.stageNo ? `<span class="eardots" title="Your last first tries at this stage">${earDots(ps.last, ps.win)}</span><span class="eardim">${okN} of the ${ps.need} needed</span>` : ''}</div>
    <div class="pathnow"><b>${esc(ps.text.now)}</b></div></div>`;
  return `<div class="pathbox"><div class="pathhead">${renderPmode(true)}<b>${esc(ps.name)}</b>${ts.length > 1 ? `<span class="seg">${ts.map(t => `<button data-act="earptrack" data-v="${t}" class="${t === tid ? 'on' : ''}">${esc(EAR.PATH_BY_ID[t].way)}</button>`).join('')}</span>` : ''}<span class="earlvn">${ps.mastered.length} of ${ps.total} mastered</span><span class="grow"></span>
      <span class="lbl">Pitch</span><span class="seg"><button data-act="earppitch" data-v="any" class="${set.ppitch === 'any' ? 'on' : ''}" title="A new key note for every question, so that you learn the sound itself and not one pair of notes">Varied</button><button data-act="earppitch" data-v="set" class="${set.ppitch === 'set' ? 'on' : ''}" title="Follows Key and Start on in Settings">As in Settings</button></span>${fold}</div>
    <div class="pathmap">${chips}</div>
    <div class="pathstages">${stages}${ps.stageNo ? `<span class="eardots" title="Your last first tries at this stage">${earDots(ps.last, ps.win)}</span><span class="eardim">${okN} of the ${ps.need} needed</span>` : ''}</div>
    ${ps.ladder.length ? `<div class="pathladder"><span class="eardim">The other sound, from very different to most alike:</span>${ps.ladder.map((f, i) => `<i class="${i < ps.rung ? 'past' : i === ps.rung ? 'on' : ''}">${esc(f.label)}</i>`).join('<em>→</em>')}</div>` : ''}
    <div class="pathnow"><b>${esc(ps.text.now)}</b><span>${esc(ps.text.rule)}</span><span class="eardim">${esc(ps.text.next)}</span></div>
    <div class="pathfoot eardim"><span>${Object.keys(PATH_ST).map(k => PATH_ST[k][0] + ' ' + PATH_ST[k][1].replace(/^stage \d, /, '')).join(' · ')}. Click an answer to work on it.</span><span class="grow"></span>${earP.ask ? `<span>Start this path again from nothing?</span><button data-act="earpathresetok">Yes, reset</button><button data-act="earpathreset" data-v="no">Cancel</button>` : `<button data-act="earpathreset" class="ghost">Reset this path…</button>`}</div></div>`;
}
// what a step on the path brought: said once, in the feedback of the answer that did it
function pathEventText(q, t) {
  const D = q.path, ps = EAR.pathState(learnLoad().study, D.track), lab = id => esc(EAR.pathLabel(D.track, id).label), ev = t.event;
  return ev === 'rung' ? `↗ ${EAR.RUNG_RUN} in a row. The other sound moves closer: ${lab(ps.foil)}.`
    : ev === 'pair' ? `★ Stage 1 done: you can spot ${lab(D.target)}. ${esc(ps.text.now)}`
    : ev === 'block' || ev === 'join' ? `★ Stage 2 done. ${esc(ps.text.now)}`
    : ev === 'mix' ? `★ ${esc(ps.text.now)}`
    : ev === 'mastered' ? `★ ${lab(D.target)} is mastered: ${ps.mastered.length} of ${ps.total}. Next: ${lab(ps.cur)}.`
    : ev === 'complete' ? `★ The path is complete: all ${ps.total} answers are mastered. <button class="on" data-act="earmode" data-v="test">③ Take the test →</button>` : '';
}
// a question of the path: yes / no for "spot it", the answers with ▶ (reference) and name for the other stages
function renderPathQ(q, t) {
  const set = earSet(), D = q.path, spot = D.kind === 'spot' && !!q.target, sh = !!(t && t.done), ph = EAR.pathLabel(D.track, D.target).phrase;
  const cls = ch => (sh ? (ch.id === q.answer ? ' right' : t.choice === ch.id ? ' wrong' : ' dim') : '');
  const heard = spot ? (D.want === D.target ? q.target : q.foil) : null, other = spot ? (heard === q.target ? q.foil : q.target) : null;
  const rightC = q.choices.find(c => c.id === q.answer), pickC = sh && t.choice != null ? q.choices.find(c => c.id === t.choice) : null;
  const choices = spot ? `<div class="earchoices yesno">${q.choices.map((ch, i) => `<button data-act="earans" data-v="${ch.id}" data-earplay="c:${ch.id}" class="earch${cls(ch)}" title="${sh ? 'Hear ' + esc(ch.id === 'yes' ? q.target.label : q.foil.label) : ch.id === 'yes' ? 'Yes (Y)' : 'No (N)'}"><span class="kbd">${ch.id === 'yes' ? 'Y' : 'N'}</span><b>${ch.label}</b><i>${sh ? '▶ ' + esc(ch.id === 'yes' ? q.target.label : q.foil.label) : esc(ch.sub)}</i></button>`).join('')}</div>`
    : `<div class="earchoices prac${q.choices.length > 9 ? ' many' : ''}">${q.choices.map((ch, i) => `<span class="earpc${cls(ch)}"><button class="earhear" data-act="earhear" data-v="${esc(ch.id)}" data-earplay="c:${esc(ch.id)}" title="${sh ? 'Hear it' : 'Hear this answer first. The question then no longer counts towards the stage'}">▶</button><button data-act="earans" data-v="${esc(ch.id)}" class="earch${cls(ch)}" title="${sh ? 'Hear it' : 'This is my answer'}">${i < 10 ? `<span class="kbd">${(i + 1) % 10}</span>` : ''}<b>${esc(ch.label)}</b>${ch.sub ? `<i>${esc(ch.sub)}</i>` : ''}</button></span>`).join('')}</div>`;
  const evt = sh && t.event ? `<div class="earup">${pathEventText(q, t)}</div>` : '', mine = sh ? t.played : null;
  const panel = sh ? '' : renderPlay(q, spot ? 'Play back what you heard' : '');
  const fb = !sh ? `<div class="earfb eardim"><span>${panel ? (spot ? `Playing it back answers the question: it shows whether you heard ${esc(ph)} or not. Not sure? Hear ${esc(ph)} first: the question then stops counting, and nothing is lost.` : 'One answer per question: what you play is your answer. Hearing an answer first makes the question stop counting towards the stage, and nothing is lost.')
        : spot ? `Yes or no: keys <span class="kbd">Y</span> and <span class="kbd">N</span>. Not sure? Hear ${esc(ph)} first: the question then stops counting, and nothing is lost.` : 'One answer per question. <b>▶</b> lets you hear an answer first: the question then stops counting towards the stage, and nothing is lost.'}${t && t.helped ? ` <span class="pathhelp">You heard a reference: this question is for learning and does not count.</span>` : ''}</span></div>`
    : `<div class="earfb ${t.first ? 'ok' : 'bad'}"><div class="earres"><b>${t.first ? '✓ Right' : t.gaveUp ? 'The answer' : '✗ Not quite'}</b>${mine ? `<span>It was <b>${esc(spot ? heard.label : rightC.label)}</b>${t.first ? '.' : `; ${mineText(mine)}. ${mine.why ? esc(mine.why) + ' ' : ''}You hear what you played, then what it was.`}</span>`
        : spot ? `<span>It was <b>${esc(heard.label)}</b>${heard === q.target ? '' : `, not ${esc(q.target.label)}`}.${t.first ? '' : ` You hear it again, then ${esc(other.label)}.`}</span>`
        : t.first ? '' : `<span>It was <b>${esc(rightC.label)}</b>${pickC ? `; you chose ${esc(pickC.label)}. You hear your answer, then the right one.` : '.'}</span>`}
        <span class="grow"></span>${spot ? `<button data-act="earhear" data-v="yes" data-earplay="c:yes">▶ ${esc(q.target.label)}</button><button data-act="earhear" data-v="no" data-earplay="c:no">▶ ${esc(q.foil.label)}</button>`
          : `<button data-act="earhear" data-v="${esc(q.answer)}" data-earplay="c:${esc(q.answer)}">▶ Right answer</button>${mine && !t.first ? `<button data-act="earmine" data-earplay="mine">▶ What you played</button>` : ''}${pickC && !t.first ? `${mine ? '' : `<button data-act="earhear" data-v="${esc(pickC.id)}" data-earplay="c:${esc(pickC.id)}">▶ Your answer</button>`}${D.adhoc || q.choices.length < 3 ? '' : `<button data-act="earpairdrill" data-a="${esc(q.answer)}" data-b="${esc(pickC.id)}" title="Two-choice practice on exactly these two, then back to the path">⇄ Drill these two</button>`}` : ''}`}</div>
        <div class="earwhy">${esc(q.explain)}</div>${t.helped ? `<div class="eardim pathhelp">Not counted: you heard a reference before you answered.</div>` : ''}${evt}</div>`;
  return `<div class="earq"><span class="earkey">${esc(q.keyName)}</span><b>${esc(q.prompt)}</b></div>
      <div class="earctl"><button data-act="earreplay" data-earplay="q" class="earmain" title="Hear the question again (Space)">▶ Hear again</button>${q.alt ? `<button data-act="earalt" data-earplay="alt" title="The same notes, played another way">▶ ${esc(q.alt.label)}</button>` : ''}
        ${spot && !sh ? `<button data-act="earhear" data-v="yes" data-earplay="c:yes" title="What is asked for, on the same notes. After this the question no longer counts towards the stage">▶ Hear ${esc(ph)}</button>` : ''}
        <span class="sep"></span><button data-act="earref" data-v="tonic" data-earplay="tonic" title="The key note and the tonic chord (T)">♪ Tonic</button><button data-act="earref" data-v="cadence" data-earplay="cadence" title="The three main chords of the key, ending at home (C)">♪ Cadence</button><button data-act="eardrone" class="${set.drone ? 'on' : ''}" title="Holds the key note and its 5th softly under everything you play here">∿ Drone</button><span class="eardim dronest">${esc(droneText())}</span>
        <span class="grow"></span>${sh ? '' : `<button data-act="earshow" class="ghost" title="Show the answer">Show answer</button>`}<button data-act="earnext" class="${sh ? 'on' : ''}" title="Next question (Enter)">${sh ? 'Next →' : 'Skip →'}</button></div>
      <div class="earsing${earSing ? ' on' : ''}">${earSing ? earSingHTML() : ''}</div>
      ${panel ? panel + (spot ? '' : hearRow(q)) : choices}
      ${fb}`;
}
// in front of a played answer the answers are still there to be heard (on the path that makes the question stop counting)
const hearRow = q => `<div class="playhear"><span class="eardim">Hear an answer first${q.path ? ' (the question then stops counting)' : ''}:</span>${q.choices.map(ch => `<button data-act="earhear" data-v="${esc(ch.id)}" data-earplay="c:${esc(ch.id)}">▶ ${esc(ch.label)}</button>`).join('')}</div>`;
function renderEar() {
  const st = learnLoad(), set = st.set, P = st.ear, mode = earModeNow(), c = earCtx(), q = earQ && (earQ.mode || 'test') === mode && mode !== 'learn' && (mode === 'mix' || earQ.ex === c.ex) ? earQ : null;
  const X = q ? EAR.EX_BY_ID[q.ex] : EAR.EX_BY_ID[c.ex], stat = earStat(X.id), a = q && mode !== 'practice' ? earAns : null, t = q && mode === 'practice' ? earTry : null;
  const left = EAR.EXERCISES.map(x => { const s = P.ex[x.id]; return `<button class="earex${x.id === X.id && mode !== 'mix' ? ' on' : ''}" data-act="earex" data-v="${x.id}"><i>${x.icon}</i><span><b>${esc(x.name)}</b><em>Level ${s.level}/${x.levels.length} · ${s.n ? pct(s) + ' of ' + s.n : 'not started'}</em></span></button>`; }).join('')
    + `<div class="earmixbox"><button data-act="earmix" class="${mode === 'mix' ? 'on' : ''}" title="${EAR.MIX_N} questions, about five minutes, drawn from the levels you have opened; what you miss most comes up more often. Not scored">☀ Daily mix</button><em>${st.study.daily.day === earToday() ? `Done today: ${st.study.daily.ok} of ${st.study.daily.n}` + (st.study.daily.days > 1 ? ` · ${st.study.daily.days} days in a row` : '') : `${EAR.MIX_N} questions from what you have opened, more of what you miss`}</em></div>`;
  const lv = `<span class="seg">${X.levels.map((l, i) => `<button data-act="earlvl" data-v="${i + 1}" class="${stat.level === i + 1 ? 'on' : ''}" title="${esc(l.name)}">${i + 1}</button>`).join('')}</span>`;
  const steps = `<span class="seg earmodes">${EAR_MODES.map(m => `<button data-act="earmode" data-v="${m[0]}" class="${mode === m[0] ? 'on' : ''}" title="${esc(m[2])}">${m[1]}</button>`).join('')}</span>`;
  const sing = `<div class="earsing${earSing ? ' on' : ''}">${earSing ? earSingHTML() : ''}</div>`;
  let mid;
  if (mode === 'learn') mid = renderLesson();
  else if (mode === 'mix' && earMix && (earMix.done || !q)) {
    const m = earMix;
    mid = m.empty ? `<div class="earstart"><p>The daily mix draws from the levels you have opened. Open a lesson and listen to it, or answer a first question; then come back.</p><button data-act="earmixend">← Back</button></div>`
      : `<div class="earfb ${m.n && m.ok === m.n ? 'ok' : ''}"><div class="earres"><b>☀ Daily mix done</b><span>${m.ok} of ${m.n} right${m.n < m.plan.length ? ` (${m.plan.length - m.n} skipped)` : ''}</span></div>
        ${m.log.length ? `<div class="eardim">What you missed. Open the lesson to hear the two answers side by side:</div><div class="mixlog">${m.log.map((x, j) => `<div><span><b>${esc(EAR.EX_BY_ID[x.ex].name)}</b> · ${esc(x.answer)}${x.choice ? ` <i>(you chose ${esc(x.choice)})</i>` : ''}</span><button data-act="earreview" data-j="${j}">📘 Review this</button></div>`).join('')}</div>` : `<div class="earwhy">Nothing missed.</div>`}
        <div class="btnrow"><button class="on" data-act="earmixend">Done</button><button data-act="earmix">Another mix</button></div></div>`;
  } else if (mode === 'practice' && (earP.adhoc || pathOn()) && (!q || !q.path)) mid = `${renderPathPanel(false)}<div class="earstart pathstart"><p class="eardim">A guided path: one answer is learned in three stages, then the next one. Not scored.</p>${earTools(EAR.keyLabel(key()))}<button class="earbig" data-act="earnext">▶ ${earP.adhoc ? 'Start the drill' : 'Start'}</button>
      <p class="eardim">Keys: <span class="kbd">Space</span> hear it again · <span class="kbd">Y</span> <span class="kbd">N</span> or <span class="kbd">1</span>–<span class="kbd">9</span> answer · <span class="kbd">Enter</span> next · <span class="kbd">T</span> tonic · <span class="kbd">C</span> cadence</p></div>`;
  else if (q && q.path) mid = `${renderPathPanel(!earP.full)}${renderPathQ(q, t)}`;
  else if (!q) mid = `${mode === 'practice' ? renderPmode() : ''}<div class="earstart"><p>${esc(X.blurb)} ${mode === 'practice' ? 'Practice is not scored. You can listen to every answer before you choose, and try as often as it takes.' : "You hear it on this track's instrument, then pick the answer."}</p>
      ${mode === 'practice' ? earTools(EAR.keyLabel(key())) : ''}
      <button class="earbig" data-act="earnext">▶ Start</button>
      <p class="eardim">Keys: <span class="kbd">Space</span> hear it again · <span class="kbd">1</span>–<span class="kbd">9</span> answer · <span class="kbd">Enter</span> next · <span class="kbd">T</span> tonic · <span class="kbd">C</span> cadence</p>
      ${EAR.PLAY_EX.includes(X.id) ? `<p class="eardim playtip">${playOn() ? '🎹 Answer is set to Play: you answer on your MIDI keyboard by playing back what you hear.' : '🎹 With a MIDI keyboard you can play your answers instead of clicking them: Settings → Answer → Play.'}</p>` : playOn() ? `<p class="eardim playtip">🎹 This exercise is answered by clicking: its answers are names, not notes.</p>` : ''}</div>`;
  else {
    const prac = mode === 'practice', sh = prac ? t && t.done : a != null, picked = prac ? null : a && a.choice;
    const why = ch => (sh ? (ch.id === q.answer ? ' right' : picked === ch.id ? ' wrong' : ' dim') : prac && t && t.wrong.includes(ch.id) ? ' wrong' : '');
    const mine = prac ? t && t.played : a && a.played, det = mine && mine.detail, miss = prac && t ? t.miss || t.wrong.length : 0;   // a played answer; the notes of a phrase that were right
    const parts = q.parts ? `<div class="earparts">${q.parts.map((p, i) => `<span class="earpart${p.ask ? ' ask' : ''}${sh ? ' shown' : ''}${det && det[i] ? (det[i].ok ? ' hit' : ' miss') : ''}"><b>${sh || p.known ? esc(p.label) : '?'}</b><i>${sh ? esc(p.name) : i + 1}</i></span>`).join('')}</div>` : '';
    const rightLab = esc((q.choices.find(ch => ch.id === q.answer) || {}).label || q.answer);
    let fb;
    if (prac) {
      const ps = EAR.pracState(st.study, q.ex, q.level, earKeyOf(q), {steps: set.steps}), lab = id => esc((EAR.lesson(q.ex, q.level, earKeyOf(q)).items.find(i => i.id === id) || {}).label || id);
      fb = !sh ? (miss ? `<div class="earfb bad"><div class="earres"><b>✗ Not that one</b><span>${mine ? `${mineText(mine, 'You played')}. ${mine.why ? esc(mine.why) + ' ' : ''}You heard it, then the question again${det ? ': the marks show which notes were right' : ''}. Listen for what is different and play it again.` : 'You heard your choice, then the question again. Listen for what is different and try another.'}</span></div>${earHint ? `<div class="earwhy">Find home first (the cadence), then listen to the question against it.</div>` : ''}</div>`
          : `<div class="earfb eardim">${playOn() && EAR.PLAY_EX.includes(q.ex) ? 'Practice: what you play is your answer. Nothing is scored, and you can try as often as it takes.' : 'Practice: <b>▶</b> lets you hear an answer, the name beside it chooses it. Nothing is scored, and you can try as often as it takes.'}${earHint ? ' Find home first (the cadence), then listen to the question against it.' : ''}</div>`)
        : `<div class="earfb ${t.gaveUp ? 'bad' : 'ok'}"><div class="earres"><b>${t.gaveUp ? 'The answer' : t.first ? '✓ Right, first try' : '✓ Right'}</b>${t.gaveUp ? `<span>It was <b>${rightLab}</b></span>` : t.first ? '' : `<span>after ${miss + 1} tries</span>`}
          <span class="grow"></span><button data-act="earhear" data-v="${esc(q.answer)}" data-earplay="c:${esc(q.answer)}">▶ Hear it again</button></div>
          <div class="earwhy">${esc(q.explain)}</div>${q.reveal && !q.parts ? `<div class="eardim">${esc(q.keyName)}: ${esc(q.reveal)}</div>` : ''}
          ${t.opened ? `<div class="earup">＋ New answer added to your practice: ${lab(t.opened)}. <button data-act="earles" data-k="item" data-v="${esc(t.opened)}" data-earplay="li:${esc(t.opened)}">▶ Hear it</button></div>` : ''}
          ${t.ready ? `<div class="earup earready">★ ${st.study.prac[q.ex] && ps.last.length ? ps.last.reduce((x, y) => x + y, 0) + ' of your last ' + ps.last.length + ' first tries were right. ' : ''}Ready for the test? <button class="on" data-act="earmode" data-v="test">③ Take the test →</button></div>` : ''}</div>`;
    } else fb = !sh ? `<div class="earfb eardim">${playOn() && EAR.PLAY_EX.includes(q.ex) ? 'Listen, then play it. Not sure? Hear the tonic or the cadence again to find the key.' : 'Listen, then choose. Not sure? Hear the tonic or the cadence again to find the key.'}</div>`
      : `<div class="earfb ${a.correct ? 'ok' : 'bad'}"><div class="earres"><b>${a.correct ? '✓ Right' : a.gaveUp ? 'The answer' : '✗ Not quite'}</b>${a.correct ? (a.mix ? '' : `<span class="earpts">+${a.points}</span>`) : `<span>It was <b>${rightLab}</b>${mine ? `; ${mineText(mine)}.${mine.why ? ' ' + esc(mine.why) : ''} You hear what you played, then the right answer.` : ''}</span>`}
          <span class="grow"></span><button data-act="earcmp" data-v="a" data-earplay="c:${esc(q.answer)}">▶ Right answer</button>${mine && !a.correct ? `<button data-act="earmine" data-earplay="mine">▶ What you played</button>` : a.choice != null && !a.correct ? `<button data-act="earcmp" data-v="c" data-earplay="c:${esc(a.choice)}">▶ Your answer</button>` : ''}${a.correct ? '' : `<button data-act="earreview" title="Opens the lesson for this question${a.choice != null ? ', with the two answers ready to compare' : ''}. Your place here is kept">📘 Review this</button>`}</div>
          <div class="earwhy">${esc(q.explain)}</div>${q.reveal && !q.parts ? `<div class="eardim">${esc(q.keyName)}: ${esc(q.reveal)}</div>` : ''}
          ${a.levelUp ? `<div class="earup">★ Level ${a.levelUp}: ${esc(X.levels[a.levelUp - 1].name)}. ${EAR.PASS} right out of the last ${EAR.WINDOW}.</div>` : ''}
          <div class="eardim">Click any answer to hear how it would have sounded.</div></div>`;
    const lvUp = !prac && a && a.levelUp && mode === 'test';
    const next = mode === 'mix' ? `<button data-act="earmixnext" class="${sh ? 'on' : ''}" title="Next question (Enter)">${sh ? (earMix.i + 1 >= earMix.plan.length ? 'Finish →' : 'Next →') : 'Skip →'}</button>`
      : lvUp ? `<button data-act="earnext" title="Go on without the lesson (Enter)">Skip the lesson →</button><button data-act="earmode" data-v="learn" class="on" title="The lesson for the new level">① Lesson for level ${a.levelUp} →</button>`
      : `<button data-act="earnext" class="${sh ? 'on' : ''}" title="Next question (Enter)">${sh ? 'Next →' : 'Skip →'}</button>`;
    const choices = prac ? `<div class="earchoices prac${q.choices.length > 9 ? ' many' : ''}">${q.choices.map((ch, i) => `<span class="earpc${why(ch)}"><button class="earhear" data-act="earhear" data-v="${esc(ch.id)}" data-earplay="c:${esc(ch.id)}" title="Hear this answer. It does not choose it">▶</button><button data-act="earans" data-v="${esc(ch.id)}" class="earch${why(ch)}" title="${sh ? 'Hear it' : 'This is my answer'}">${i < 10 ? `<span class="kbd">${(i + 1) % 10}</span>` : ''}<b>${esc(ch.label)}</b>${ch.sub ? `<i>${esc(ch.sub)}</i>` : ''}</button></span>`).join('')}</div>`
      : `<div class="earchoices${q.choices.length > 9 ? ' many' : ''}">${q.choices.map((ch, i) => `<button data-act="earans" data-v="${esc(ch.id)}" data-earplay="c:${esc(ch.id)}" class="earch${why(ch)}">${i < 10 ? `<span class="kbd">${(i + 1) % 10}</span>` : ''}<b>${esc(ch.label)}</b>${ch.sub ? `<i>${esc(ch.sub)}</i>` : ''}</button>`).join('')}</div>`;
    const panel = sh ? '' : renderPlay(q);
    mid = `${prac ? renderPmode() : ''}${mode === 'mix' ? `<div class="mixhead"><b>☀ Daily mix</b><span>Question ${earMix.i + 1} of ${earMix.plan.length} · ${earMix.ok} right</span><span class="earlvn">${esc(X.name)}, level ${q.level}</span><span class="grow"></span><button data-act="earmixend" class="ghost" title="Leave the mix">✕ End</button></div>` : ''}
      <div class="earq"><span class="earkey">${esc(q.keyName)}</span><b>${esc(q.prompt)}</b></div>
      <div class="earctl"><button data-act="earreplay" data-earplay="q" class="earmain" title="Hear the question again (Space)">▶ Hear again</button>${q.alt ? `<button data-act="earalt" data-earplay="alt" title="The same notes, played another way">▶ ${esc(q.alt.label)}</button>` : ''}
        <span class="sep"></span><button data-act="earref" data-v="tonic" data-earplay="tonic" title="The key note and the tonic chord (T)">♪ Tonic</button><button data-act="earref" data-v="cadence" data-earplay="cadence" title="The three main chords of the key, ending at home (C)">♪ Cadence</button>${prac ? `<button data-act="earhint" data-earplay="hint" title="Plays the cadence, then the question again">💡 Hint</button><button data-act="eardrone" class="${set.drone ? 'on' : ''}" title="Holds the key note and its 5th softly under everything you play here">∿ Drone</button><span class="eardim dronest">${esc(droneText())}</span>` : ''}
        <span class="grow"></span>${sh ? '' : `<button data-act="earshow" class="ghost" title="${prac ? 'Show the answer' : 'Give up: counts as a miss'}">Show answer</button>`}${next}</div>
      ${sing}${parts}
      ${panel ? panel + (prac ? hearRow(q) : '') : choices}${!panel && !sh && playOn() ? `<div class="eardim playtip">🎹 This exercise is answered by clicking: its answers are names, not notes.</div>` : ''}
      ${prac && q.partial ? (() => { const ps = EAR.pracState(st.study, q.ex, q.level, earKeyOf(q), {steps: set.steps}); return `<div class="eardim pracsteps">Step by step: ${ps.open} of ${ps.total} answers of this level so far. The next one is added after ${EAR.STEP_PASS} right first tries out of ${EAR.STEP_WIN}. <button data-act="earsteps" title="Practise with every answer of the level at once">All answers now</button></div>`; })() : prac && !set.steps && EAR.stepOrder(q.ex, q.level, earKeyOf(q)) ? `<div class="eardim pracsteps">All answers of the level. <button data-act="earsteps" title="Start with three answers and add one at a time">Step by step</button></div>` : ''}
      ${fb}`;
  }
  const dots = stat.last.map(v => `<i class="${v ? 'ok' : 'bad'}"></i>`).join('') + '<i></i>'.repeat(Math.max(0, EAR.WINDOW - stat.last.length));
  const pl = ((st.study.prac[X.id] || {})[stat.level] || {last: []}).last, pdots = pl.map(v => `<i class="${v ? 'ok' : 'bad'}"></i>`).join('') + '<i></i>'.repeat(Math.max(0, EAR.WINDOW - pl.length));
  const weak = EAR.weakItems(st.study, X.id, 3).slice(0, 3), LI = weak.length ? earTopLesson(X.id) : null;
  const right = `<div class="card"><h5>Progress</h5><div class="earstats"><span><b>${P.score}</b><i>score</i></span><span><b>${P.streak}</b><i>streak</i></span><span><b>${P.best}</b><i>best streak</i></span><span><b>${pct(P)}</b><i>${P.n} answered</i></span></div>
      <div class="earbars">${EAR.EXERCISES.map(x => { const s = P.ex[x.id], ac = EAR.accuracy(s); return `<span>${esc(x.name)}</span><span class="earbar"><i style="width:${ac == null ? 0 : ac}%"></i></span><span>${pct(s)}</span>`; }).join('')}</div>
      <div class="earlast" title="The last ${EAR.WINDOW} answers at this level"><span>${esc(X.name)}, level ${stat.level}</span><span class="eardots">${dots}</span></div>
      <div class="earlast earplast" title="The last ${EAR.WINDOW} first tries in practice at this level (not scored)"><span>Practice</span><span class="eardots">${pdots}</span></div>
      ${(() => { const tid = mode === 'mix' ? null : EAR.pathTracksFor(X.id, stat.level, key()).find(t => st.study.path && st.study.path[t]); if (!tid) return ''; const ps = EAR.pathState(st.study, tid); return `<div class="earlast" title="${esc(ps.name)}: answers mastered one at a time in ② Practice"><span>One at a time</span><span>${ps.mastered.length} of ${ps.total} mastered</span></div>`; })()}
      ${weak.length ? `<div class="eardim earweak">Missed most: ${weak.map(w => `<b>${esc((LI.items.find(i => i.id === w.id) || {}).label || w.id)}</b> (${w.bad} of ${w.n})`).join(', ')}</div>` : ''}
      ${learnStoreOk ? '' : '<div class="earwarn">Progress cannot be stored here: it lasts until the editor closes.</div>'}</div>
    <div class="card"><h5>Settings</h5><div class="earsetg">
      <span class="lbl">Key</span><span class="seg"><button data-act="earset" data-k="keyMode" data-v="editor" class="${set.keyMode === 'editor' ? 'on' : ''}" title="The key set in the header">${esc(EAR.keyLabel(key()))}</button><button data-act="earset" data-k="keyMode" data-v="random" class="${set.keyMode === 'random' ? 'on' : ''}" title="A new key for every question (lessons stay in the key of the header)">Random</button></span>
      <span class="lbl">Start on</span><span class="seg"><button data-act="earset" data-k="start" data-v="tonic" class="${set.start === 'tonic' ? 'on' : ''}" title="Intervals and single chords start on the key note">Key note</button><button data-act="earset" data-k="start" data-v="any" class="${set.start === 'any' ? 'on' : ''}" title="Intervals and single chords start on any note">Any note</button></span>
      <span class="lbl">Speed</span><span class="seg">${EAR_SPEEDS.map(([v, l]) => `<button data-act="earset" data-k="speed" data-v="${v}" class="${set.speed === v ? 'on' : ''}">${l}</button>`).join('')}</span>
      <span class="lbl">Sing back</span><span class="seg" title="After each new question: a pause to sing or hum it, then it plays once more (practice, test and mix)">${EAR_SING.map(v => `<button data-act="earset" data-k="sing" data-v="${v}" class="${set.sing === v ? 'on' : ''}">${v ? v + ' s' : 'Off'}</button>`).join('')}</span>
      <span class="lbl">Answer</span><span class="seg"><button data-act="earset" data-k="answer" data-v="click" class="${set.answer === 'play' ? '' : 'on'}" title="Click the answer, or press its number">Click</button><button data-act="earset" data-k="answer" data-v="play" class="${set.answer === 'play' ? 'on' : ''}" title="Answer on your MIDI keyboard: play back what you hear. For intervals, chord quality, inversions, scale degrees and melody dictation; the other exercises are still clicked">🎹 Play</button></span>
      ${set.answer === 'play' ? `<span class="lbl">First note</span><span class="seg"><button data-act="earset" data-k="pfirst" data-v="show" class="${set.pfirst === 'hide' ? '' : 'on'}" title="The first note of an interval and the root of a chord are named, so that you can start on them">Shown</button><button data-act="earset" data-k="pfirst" data-v="hide" class="${set.pfirst === 'hide' ? 'on' : ''}" title="Nothing is named: find it by ear. Any starting note counts anyway">Hidden</button></span>` : ''}
      <span class="lbl">Level</span><button data-act="earset" data-k="auto" data-v="${set.auto ? 'false' : 'true'}" class="${set.auto ? 'on' : ''}" title="Move up a level after ${EAR.PASS} right answers out of the last ${EAR.WINDOW}">Auto level up</button></div>
      <div class="btnrow">${earResetAsk ? `<span class="eardim">Clear all scores and levels?</span><button data-act="earresetok">Yes, reset</button><button data-act="earreset" data-v="no">Cancel</button>` : `<button data-act="earreset" class="ghost">Reset progress…</button>`}</div></div>`;
  const head = mode === 'mix' ? `<div class="earhead"><b>Daily mix</b><span class="earlvn">from the levels you have opened</span></div>`
    : `<div class="earhead"><b>${esc(X.name)}</b>${earRev ? `<span class="earlvn">Level ${earRev.level}</span>` : `<span class="lbl">Level</span>${lv}`}<span class="earlvn">${esc(X.levels[(earRev ? earRev.level : stat.level) - 1].name)}</span><span class="grow"></span>${earRev ? '' : steps}</div>`;
  return `<div class="ear"><div class="earleft">${left}</div>
    <div class="earmid">${head}${mid}</div>
    <div class="earright">${right}</div></div>`;
}
function renderLearn() {
  const set = learnLoad().set, tab = LEARN_TABS.find(t => t[0] === set.tab) || LEARN_TABS[0];
  return `<div class="learn"><div class="learnbar"><b>🎓 Learn</b><span class="seg">${LEARN_TABS.map(t => `<button data-act="learntab" data-v="${t[0]}" class="${t[0] === tab[0] ? 'on' : ''}">${esc(t[1])}</button>`).join('')}</span>
    <span class="eardim">${esc(tab[3])}</span></div>${tab[2]()}</div>`;
}

/* ---------------------------------------------------------- Learn → Challenges
   Composing tasks checked by Engine.Challenge (pure: data + checker over Theory.analyse). The player writes in the real editor;
   "Check my section" only reads the section being edited. The example is played through the preview path and never written. */
const CH = E.Challenge;
let chRes = null, chShow = false, chHint = false, chActive = null, chJust = null, chResetAsk = false, chLearn = false, chLesCache = null;
// "Learn first": the ideas the challenge asks for, as cards that can be heard (Engine.Challenge.learn; shared with the ear-training lessons)
function chLesson() {
  const c = chCur(), k = key(), sig = c.id + '|' + k.root + '|' + k.scale.id + '|' + S.acc + '|' + S.vel;
  if (!chLesCache || chLesCache.sig !== sig) { let val = null; try { val = CH.learn(c, k, {vel: S.vel}); } catch (e) { console.error(e); } chLesCache = {sig, val}; }
  return chLesCache.val;
}
const chCur = () => { const st = learnLoad(); return CH.BY_ID[st.set.chId] || CH.BY_ID[CH.stats(st.ch).next] || CH.CHALLENGES[0]; };
const chSig = () => JSON.stringify([S.cur, S.root, S.scale, S.meter, S.prog]);
function chCheck() {
  const c = chCur(); let res = null;
  try { res = CH.check(c, theoryModel('section')); } catch (e) { console.error(e); }
  chRes = {id: c.id, res, sec: S.sections[S.cur].name, sig: chSig()}; chJust = null;
  if (res && res.pass) { const st = learnLoad(); if (CH.complete(st.ch, c.id, Date.now()).first) chJust = c.id; learnSave(); if (chActive && chActive.id === c.id) chActive = null; }
  return res;
}
// the model answer as a timeline for the ear player: voice-led chords at two beats a bar, the melody (if the challenge has one) on top
function chExample() {
  if (earNow === 'chex') { earStop(); return; }
  const ex = CH.example(chCur(), key()), notes = EAR.voiceProg(ex.items.map(it => it.ch)), vel = S.vel || 100, list = []; let t = 0;
  ex.items.forEach((it, i) => { const d = it.beats / 2; notes[i].forEach(p => list.push([+t.toFixed(3), +(d * 0.94).toFixed(3), p, vel])); t += d; });
  (ex.melody || []).forEach((pc, b) => list.push([b * 2, 1.88, 72 + E.mod12(pc), Math.min(127, vel + 12)]));
  earPlay(list, 'chex');
}
// an empty section in the challenge's key, added the way ＋ adds one (one undo step; the song order is not touched)
function chNewSection() {
  const c = chCur(), k = CH.keyFor(c, key());
  earStop(); ACT.secnew();
  S.root = k.root; S.scale = k.scale.id; syncCur();
  chActive = {id: c.id, name: S.sections[S.cur].name}; chRes = null; S.view = 'chords'; pop = null;
  changed(); setStatus(`Section ${S.sections[S.cur].name} (${MO.keyLabel(key())}) is ready for "${c.title}": write your answer, then press 🎯 Check challenge`);
}
function chChip() {
  if (chActive && !S.sections.some(x => x.name === chActive.name)) chActive = null;   // its section is gone (undo, delete, rename)
  return chActive && CH.BY_ID[chActive.id] && S.sections[S.cur] && S.sections[S.cur].name === chActive.name
  ? `<button data-act="chgo" class="chgo" title="Check this section against the challenge: ${esc(CH.BY_ID[chActive.id].title)}">🎯 Check challenge</button>` : '';
}
function renderChallenges() {
  const st = learnLoad(), P = st.ch, c = chCur(), stats = CH.stats(P), done = P.done[c.id], T = E.Theory;
  if (chRes && (chRes.id !== c.id || chRes.sig !== chSig())) chRes = null;   // the section has changed since: an old verdict would mislead
  const left = CH.TIERS.map(t => `<div class="chtier"><b>${t.id} · ${esc(t.name)}</b><i>${stats.tiers[t.id - 1].done}/${stats.tiers[t.id - 1].total}</i></div>`
    + CH.CHALLENGES.filter(x => x.tier === t.id).map(x => `<button class="chitem${x.id === c.id ? ' on' : ''}${P.done[x.id] ? ' done' : ''}" data-act="chpick" data-v="${x.id}"><i>${P.done[x.id] ? '✓' : '○'}</i><span>${esc(x.title)}</span></button>`).join('')).join('');
  const sec = S.sections[S.cur], wantK = CH.keyFor(c, key());
  const keyNote = c.key ? (c.key.root != null ? T.keyName(wantK) : 'any ' + c.key.mode + ' key') : 'any key';
  let exLine = '';
  if (chShow) { const ex = CH.example(c, key()), tk = T.view(ex.items, {bar: 4});
    exLine = `<div class="chex"><b>One answer${c.key && c.key.root != null ? '' : ' (in ' + esc(T.keyName(ex.key)) + ')'}:</b> ${tk.map(t => (t.keyChange ? `<i>→ ${esc(T.keyName(t.key))}</i> ` : '') + `<span>${esc(t.name)}<em>${esc(t.rn)}</em></span>`).join('')}<div class="eardim">There are many right answers; the check reads what you wrote, not this example.</div></div>`; }
  let result;
  if (!chRes) result = `<div class="chres eardim">Section <b>${esc(sec.name)}</b> is the one that will be checked: ${esc(MO.keyLabel(key()))}, ${S.prog.length ? S.prog.length + ' chord' + (S.prog.length === 1 ? '' : 's') + ' (' + esc(S.prog.slice(0, 12).map((sl, i) => E.chordName(sch(sl), slotKey(i))).join(' – ')) + (S.prog.length > 12 ? ' …' : '') + ')' : 'no chords yet'}.</div>`;
  else if (!chRes.res) result = `<div class="chres bad">The check failed on these chords. Please report the progression that caused it.</div>`;
  else { const r = chRes.res;
    result = `<div class="chres ${r.pass ? 'ok' : 'bad'}"><div class="earres"><b>${r.pass ? '✓ Challenge passed' : '✗ Not yet'}</b><span>Section ${esc(chRes.sec)}${r.empty ? '' : ' · ' + esc(r.keyName) + ' · ' + esc(r.line)}</span></div>
      <div class="chlist">${r.items.map(i => `<div class="${i.ok ? 'ok' : 'bad'}"><i>${i.ok ? '✓' : '✗'}</i><span>${esc(i.text)}</span></div>`).join('')}</div>
      ${r.note ? `<div class="chnote">${esc(r.note)}</div>` : ''}
      ${r.pass ? `<div class="btnrow">${chJust === c.id ? `<span class="earup">★ Completed (${stats.done} of ${stats.total})</span>` : ''}${stats.next ? `<button class="on" data-act="chnext">Next challenge →</button>` : '<span class="earup">Every challenge is done.</span>'}</div>` : ''}</div>`; }
  const mid = `<div class="earhead"><b>${esc(c.title)}</b><span class="earkey">${esc(keyNote)}</span>${done ? `<span class="chdone">✓ completed ${esc(new Date(done.t).toLocaleDateString())}</span>` : ''}</div>
    <div class="chprompt">${esc(c.prompt)}</div>
    <div class="earctl"><button data-act="chlearn" class="${chLearn ? 'on' : ''}" title="What this challenge is about, to read and to hear, before you write">📘 Learn first</button><button data-act="chhint" class="${chHint ? 'on' : ''}">💡 Hint</button><button data-act="chex" data-earplay="chex" title="Plays one model answer on this track's instrument. It is never written into your song">▶ Hear an example</button><button data-act="chshow" class="${chShow ? 'on' : ''}" title="Show the chords of that example">👁 Show its chords</button></div>
    ${chLearn ? (() => { const L = chLesson(); return L ? `<div class="chlearn"><h5>Learn first · ${esc(L.keyName)}</h5><div class="eardim">${esc(c.hint)}</div>
      <div class="lesgrid">${L.cards.map((x, j) => `<div class="lescard"><button class="lesplay" data-act="chles" data-j="${j}" data-earplay="chl:${j}" title="Hear it. Nothing is written into your song"><span class="lesgo">▶</span><b>${esc(x.title)}</b></button>
        <div class="lesnotes">${esc(x.label)}</div>${x.words ? `<div class="leswords">${esc(x.words)}</div>` : ''}<div class="eardim">${esc(x.text)}</div>${x.lesson ? `<div class="lesbtns"><button data-act="chlesson" data-j="${j}" title="Opens the lesson in Ear training; ← Back brings you here again">Ear-training lesson →</button></div>` : ''}</div>`).join('')}</div></div>` : ''; })() : ''}
    ${chHint ? `<div class="chhint">${esc(c.hint)}</div>` : ''}${exLine}
    <div class="earctl"><button data-act="chcheck" class="earbig chbig">✓ Check my section</button><button data-act="view" data-v="chords" title="Go to the Chords view to write your answer">✎ Go to the editor</button><button data-act="chnew" title="Adds an empty section in ${esc(MO.keyLabel(wantK))} and opens it (one undo step; your other sections and the song order stay as they are)">＋ Start in a new section</button></div>
    ${result}`;
  const right = `<div class="card"><h5>Progress</h5><div class="earstats"><span><b>${stats.done}</b><i>completed</i></span><span><b>${stats.total}</b><i>challenges</i></span></div>
      <div class="earbars">${stats.tiers.map(t => `<span>${esc(t.name)}</span><span class="earbar"><i style="width:${t.total ? Math.round(100 * t.done / t.total) : 0}%"></i></span><span>${t.done}/${t.total}</span>`).join('')}</div>
      ${learnStoreOk ? '' : '<div class="earwarn">Progress cannot be stored here: it lasts until the editor closes.</div>'}
      <div class="btnrow">${chResetAsk ? `<span class="eardim">Clear the completed list?</span><button data-act="chresetok">Yes, reset</button><button data-act="chreset" data-v="no">Cancel</button>` : `<button data-act="chreset" class="ghost">Reset challenges…</button>`}</div></div>
    <div class="card"><h5>How it works</h5><div class="eardim">1. Read the task. 2. Write your answer in the Chords view, in the section you are editing (or start a new one). 3. Come back and press <b>Check my section</b>.<br>The check reads chords, inversions, lengths and key regions with the same analysis as 📖 Analyse and the Why? card, and tells you what it found for every requirement.</div></div>`;
  return `<div class="ear chal"><div class="earleft">${left}</div><div class="earmid">${mid}</div><div class="earright">${right}</div></div>`;
}

/* ---------------------------------------------------------- Learn → Circle of fifths
   Data from Engine.Theory.circle / circleKey (pure); the drawing shares cofNodes with the small circle of the Modulate view.
   Clicking a key plays its chord and explains it; only "Make … the key" and "＋ Add" change the song (each one undo step). */
let cofSel = null, cofDid = 0, cofTour = -1;   // cofTour: the step of the guided tour that is open (-1 = none)
function cofTourSteps() { try { return EAR.circleTour(key(), {accidentals: S.acc, vel: S.vel}); } catch (e) { console.error(e); return []; } }
function cofTourGo(i, play) { const steps = cofTourSteps(); if (!steps.length) return; cofTour = Math.max(0, Math.min(steps.length - 1, i)); render(); if (play !== false) earPlay(steps[cofTour].play, 'coft'); }
const cofT = ring => (ring === 'minor' ? 'm' : ring === 'dim' ? 'dim' : 'maj');
const cofSelNow = C => cofSel || {root: C.tonic.root, ring: C.tonic.ring};
function cofPlay(root, ring) {
  const ch = E.makeChord(root, cofT(ring)), n = EAR.blockNotes(ch, 0), vel = S.vel || 100;
  earPlay([n[0] - 12].concat(n).map(p => [0, 1.8, p, vel]), 'cof');
}
// where a chord of the progression sits: major-type chords on the outer ring, minor on the middle, diminished on the inner one
function cofSpotOf(ch) { const q = E.Theory.qual(ch), ring = q === 'min' ? 'minor' : q === 'dim' ? 'dim' : 'major'; return {ring, pos: E.Theory.circlePos(ch.root, ring)}; }
const COF = {size: 460, c: 230, rings: [{ring: 'major', R: 176, r: 24, font: 14}, {ring: 'minor', R: 122, r: 20, font: 12}, {ring: 'dim', R: 78, r: 15, font: 9.5}], sigR: 213};
function circleBigSVG(C, sel, showPath, marks) {
  const mk = {}; (marks || []).forEach(m => (mk[m.ring + m.pos] = 1));
  const T = E.Theory, c = COF.c, xy = (pos, R) => { const a = (pos * 30 - 90) * Math.PI / 180; return [+(c + R * Math.cos(a)).toFixed(1), +(c + R * Math.sin(a)).toFixed(1)]; };
  const dia = {}; C.diatonic.forEach(d => (dia[d.ring + d.pos] = d));
  const plain = C.home.exact && (S.scale === 'major' || S.scale === 'minor'), me = plain ? T.circleKey(S.root, S.scale, {accidentals: S.acc}) : null;
  const tag = {}; if (me) [['dominant', 'dom'], ['subdominant', 'sub'], ['relative', 'rel'], ['parallel', 'par']].forEach(([k, l]) => (tag[me[k].mode + me[k].pos] = l));
  let s = `<svg class="cofbig" viewBox="0 0 ${COF.size} ${COF.size}"><defs><marker id="cofarr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#5fd38d"/></marker></defs>
    <circle cx="${c}" cy="${c}" r="203" fill="#1b1c1f" stroke="#2d2f34"/><circle cx="${c}" cy="${c}" r="58" fill="#17181a" stroke="#2d2f34"/>`;
  if (C.home.exact) {   // the seven chords of the key sit together: one wedge, three positions wide
    const a0 = ((C.home.pos - 1.5) * 30 - 90) * Math.PI / 180, a1 = ((C.home.pos + 1.5) * 30 - 90) * Math.PI / 180, P = (a, R) => (c + R * Math.cos(a)).toFixed(1) + ',' + (c + R * Math.sin(a)).toFixed(1);
    s += `<path d="M${P(a0, 203)} A203,203 0 0 1 ${P(a1, 203)} L${P(a1, 58)} A58,58 0 0 0 ${P(a0, 58)} z" fill="rgba(255,181,71,.10)" stroke="rgba(255,181,71,.45)"/>`;
  }
  C.spots.forEach(sp => { const [x, y] = xy(sp.pos, COF.sigR); s += `<text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="10" fill="${C.home.exact && sp.pos === C.home.pos ? '#ffb547' : '#8a8d96'}">${sp.sig.text}</text>`; });
  if (showPath) {
    const pts = []; S.prog.slice(0, 24).forEach((sl, i) => { const p = cofSpotOf(sch(sl)), L = pts[pts.length - 1]; if (!L || L.ring !== p.ring || L.pos !== p.pos) pts.push(p); });
    const RR = Object.fromEntries(COF.rings.map(r => [r.ring, r]));
    for (let i = 0; i + 1 < pts.length; i++) { const A = xy(pts[i].pos, RR[pts[i].ring].R), B = xy(pts[i + 1].pos, RR[pts[i + 1].ring].R), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, ra = RR[pts[i].ring].r + 1, rb = RR[pts[i + 1].ring].r + 3;
      if (L <= ra + rb) continue;
      s += `<line class="cofpath" x1="${(A[0] + dx / L * ra).toFixed(1)}" y1="${(A[1] + dy / L * ra).toFixed(1)}" x2="${(B[0] - dx / L * rb).toFixed(1)}" y2="${(B[1] - dy / L * rb).toFixed(1)}" stroke="#5fd38d" stroke-width="2" stroke-opacity="${i === 0 ? 1 : 0.75}" marker-end="url(#cofarr)"/>`; }
    if (pts.length) { const [x, y] = xy(pts[0].pos, RR[pts[0].ring].R); s += `<circle cx="${x}" cy="${y}" r="${RR[pts[0].ring].r + 4}" fill="none" stroke="#5fd38d" stroke-width="2" stroke-dasharray="3 3"/>`; }
  }
  s += cofNodes(c, c, COF.rings, (i, rg, x, y) => {
    const sp = C.spots[i], nd = sp[rg.ring], d = dia[rg.ring + i], isT = C.tonic.ring === rg.ring && C.tonic.pos === i, isS = sel.ring === rg.ring && E.Theory.circlePos(sel.root, sel.ring) === i, tg = tag[rg.ring + i];
    const fill = isT ? '#ffb547' : d ? '#4d4026' : '#26282d', tx = isT ? '#151515' : d ? '#f0e2c6' : '#b9bbc2';
    x = +x.toFixed(1); y = +y.toFixed(1);
    return `<g class="cofk" data-act="cofpick" data-root="${nd.root}" data-ring="${rg.ring}"><circle cx="${x}" cy="${y}" r="${rg.r}" fill="${fill}" stroke="${isS ? '#5aa9ff' : d ? '#8a6a2c' : '#3a3d44'}" stroke-width="${isS ? 3 : 1}"/>
      <text x="${x}" y="${y + (d ? 0 : rg.font * 0.36)}" text-anchor="middle" font-size="${rg.font}" font-weight="600" fill="${tx}">${esc(nd.name)}${rg.ring === 'minor' ? 'm' : rg.ring === 'dim' ? '°' : ''}</text>${d ? `<text x="${x}" y="${y + rg.font * 0.36 + (rg.ring === 'dim' ? 7 : 9)}" text-anchor="middle" font-size="${rg.ring === 'dim' ? 7.5 : 9}" fill="${isT ? '#3a2a08' : '#ffb547'}">${esc(d.rn)}</text>` : ''}
      ${tg && !isT ? `<text x="${x}" y="${(y - rg.r - 2).toFixed(1)}" text-anchor="middle" font-size="8" fill="#5aa9ff">${tg}</text>` : ''}${mk[rg.ring + i] ? `<circle class="cofmark" cx="${x}" cy="${y}" r="${rg.r + 5}" fill="none" stroke="#5fd3ff" stroke-width="2.5" stroke-dasharray="5 3" pointer-events="none"/>` : ''}</g>`;
  });
  return s + `<text x="${c}" y="${c - 3}" text-anchor="middle" font-size="10" fill="#9a9ca3">circle of</text><text x="${c}" y="${c + 10}" text-anchor="middle" font-size="10" fill="#9a9ca3">fifths</text></svg>`;
}
function renderCircle() {
  const T = E.Theory, k = key(), set = learnLoad().set, C = T.circle(k, {accidentals: S.acc}), sel = cofSelNow(C), o = {accidentals: S.acc};
  const selCh = E.makeChord(sel.root, cofT(sel.ring)), selName = C.spots[T.circlePos(sel.root, sel.ring)][sel.ring].name + (sel.ring === 'minor' ? 'm' : sel.ring === 'dim' ? '°' : '');
  const isKey = sel.ring !== 'dim', K = isKey ? T.circleKey(sel.root, sel.ring, o) : null, selKey = K ? Object.assign({accidentals: S.acc}, K.key) : null, same = selKey && MO.sameKey(selKey, k);
  // the chord in the editor's key, in the words of the Why? card
  let asChord = '';
  try { const why = T.explain([{ch: selCh, key: k, beats: BAR()}], 0, {bar: BAR(), cadences: []}), og = why.lines.find(l => l.k === 'origin');
    asChord = `<b>${esc(E.roman(selCh, k))}</b> · ${esc(why.role)}. ${esc(og ? og.t : why.lines[0].t)}`; } catch (e) { console.error(e); }
  const sigLine = sg => (sg.count ? `${sg.words}: ${sg.notes.join(', ')}` : sg.words);
  const kb = x => `<button data-act="cofpick" data-root="${x.root}" data-ring="${x.mode}" title="${esc(x.rel || '')}">${esc(x.name)}${x.rel ? `<i>${esc(x.rel)}</i>` : ''}</button>`;
  let info;
  if (K) {
    const rel = same ? null : T.keyRelation(k, selKey), shared = MO.commonTones(k, selKey), steps = MO.fifthsDistance(k, selKey);
    const piv = same ? [] : MO.pivotChords(k, selKey).slice(0, 4), dom = E.chordName(E.makeChord(K.root + 7, '7'), selKey);
    info = `<div class="cofrow"><span class="lbl">Key signature</span><span>${esc(sigLine(K.sig))}${K.alt ? ` <i class="eardim">(the same notes written as ${esc(K.alt.name)}: ${esc(K.alt.sig.words)})</i>` : ''}</span></div>
      <div class="cofrow"><span class="lbl">Scale</span><span>${esc(K.notes.join(' '))}</span></div>
      <div class="cofrow"><span class="lbl">From ${esc(MO.keyLabel(k))}</span><span>${same ? 'This is the key you are in.' : `It is ${esc(rel.text)}. ${/shared/.test(rel.text) ? '' : shared + ' of 7 notes shared, '}${steps} step${steps === 1 ? '' : 's'} round the circle.`}</span></div>
      ${same ? '' : `<div class="cofrow"><span class="lbl">Getting there</span><span>${piv.length ? 'Pivot chords (in both keys): ' + piv.map(p => `<b>${esc(E.chordName(p.ch, k))}</b> (${esc(p.inOld)} → ${esc(p.inNew)})`).join(', ') + '. Then' : 'No chord belongs to both keys. Go straight to'} its dominant <b>${esc(dom)}</b> and the new tonic confirm the key. ⇄ Modulate builds the path.</span></div>`}
      <div class="cofrow"><span class="lbl">Closely related</span><span class="cofclose">${K.close.map(kb).join('')}</span></div>
      <div class="cofrow"><span class="lbl">Parallel</span><span class="cofclose">${kb(Object.assign({}, K.parallel, {rel: 'same tonic'}))}</span></div>`;
  } else info = `<div class="cofrow"><span class="lbl">Diminished</span><span>${esc(selName)} is the one diminished chord of this position: vii° of ${esc(C.spots[T.circlePos(sel.root, 'dim')].major.name)} major and ii° of ${esc(C.spots[T.circlePos(sel.root, 'dim')].minor.name)} minor. It is a chord, not a key.</span></div>`;
  const curSig = C.sig ? sigLine(C.sig) : `${esc(k.scale.name)} has no key signature of its own; it is written with the signature of the nearest major or minor key`;
  const right = `<div class="card"><h5>You are in ${esc(MO.keyLabel(k))}</h5><div class="eardim">${curSig}. The marked chords are the chords of the key; click one to hear it.</div>
      <div class="cofdia">${C.diatonic.map(d => `<button data-act="cofpick" data-root="${d.root}" data-ring="${d.ring}" class="${sel.ring === d.ring && sel.root === d.root ? 'on' : ''}"><b>${esc(d.rn)}</b><i>${esc(E.chordName(E.makeChord(d.root, d.t), k))}</i></button>`).join('')}</div></div>
    <div class="card cofinfo"><div class="cofhead"><b>${esc(K ? K.name : selName)}</b><button data-act="cofhear" data-earplay="cof" title="Hear the chord again">▶ Hear</button></div>
      ${info}
      <div class="cofrow"><span class="lbl">As a chord here</span><span>${asChord}</span></div>
      <div class="btnrow">${K && !same ? `<button class="primary" data-act="cofkey" title="Sets the key of the section you are editing, like the Key buttons in the header (one undo step)">Make ${esc(K.name)} the key</button>` : ''}<button data-act="cofadd" title="Appends this chord to the section you are editing (one undo step)">＋ Add ${esc(selName)} to the progression</button>${cofDid > 0 && undoStack.length ? `<button data-act="cofundo" title="Undo the last change to the song">↶ Undo</button>` : ''}</div></div>
    <div class="card"><h5>Reading the circle</h5><div class="eardim">One step clockwise is a 5th up and one more sharp (or one flat fewer); anticlockwise is a 5th down. Neighbours share 6 of their 7 notes, so they are the easiest keys to move to. Outer ring: major keys. Middle: their relative minors (same notes). Inner: the diminished chord of both. Numbers round the edge: sharps or flats in the key signature. Green arrows: your progression. Roots that fall a 5th are neighbours on the outer ring, read anticlockwise (D, G, C for ii – V – I); the arrows jump between the rings because minor and diminished chords sit further in.</div>
</div>`;
  const tourSteps = cofTour >= 0 ? cofTourSteps() : [], ts = tourSteps[Math.min(cofTour, tourSteps.length - 1)] || null, plainKey = S.scale === 'major' || S.scale === 'minor';
  const tourCard = ts ? `<div class="card coftour"><div class="cofhead"><b>🧭 ${esc(ts.title)}</b><span>step ${tourSteps.indexOf(ts) + 1} of ${tourSteps.length}</span></div><p>${esc(ts.text)}</p>
      ${plainKey ? '' : `<div class="eardim">The tour is told from ${esc(E.Theory.keyName(EAR.quizKey(k)))}, the plain key on your key note.</div>`}
      <div class="btnrow"><button data-act="coftour" data-v="prev"${tourSteps.indexOf(ts) === 0 ? ' disabled' : ''}>‹ Back</button><button data-act="coftour" data-v="hear" data-earplay="coft" title="Hear the marked chords">▶ Hear</button>${tourSteps.indexOf(ts) + 1 < tourSteps.length ? `<button class="on" data-act="coftour" data-v="next">Next ›</button>` : `<button class="on" data-act="coftour" data-v="end">Done</button>`}<button data-act="coftour" data-v="end" class="ghost">✕ End tour</button></div>
      <div class="eardim">The dashed rings on the circle mark what this step is about.</div></div>` : '';
  const pathOpt = `<div class="cofopt"><button data-act="coftour" data-v="${ts ? 'end' : 'start'}" class="${ts ? 'on' : ''}" title="A short guided walk round the circle, from your key: ${ts ? 'end it' : '7 steps, each one to read and to hear'}">🧭 Tour</button><button data-act="cofpath" class="${set.cofPath ? 'on' : ''}" title="Draw the chords of the section you are editing as a path on the circle">Show my progression</button>${set.cofPath ? `<span class="eardim">${S.prog.length ? '<b>→</b> section ' + esc(S.sections[S.cur].name) + ', from the dashed ring' : 'this section has no chords yet'}</span>` : ''}</div>`;
  return `<div class="cofwrap"><div class="cofleft">${pathOpt}${circleBigSVG(C, sel, set.cofPath, ts ? ts.marks : null)}</div><div class="cofright">${tourCard}${right}</div></div>`;
}

/* ---------------------------------------------------------- Learn → Voice leading
   How each note of one chord moves to the next, in the voicings that really sound (progVoicings: voicing style, voice leading, inversions,
   hand edits, the bass option). All analysis is Engine.Theory.voiceLeading / smoothVoicings (pure); this part draws it and plays through
   the ear player's preview path. Only Apply, ‹ › and "Automatic voicing" change the song (one undo step each, ↶ Undo beside them);
   an applied voicing is stored like a hand-edited one (vNotes), so ↺ Reset voicing in the inspector removes it too. */
let vlDid = 0, vlCache = null, vlLes = false;   // vlLes: the lesson card "How voices like to move" is open
function vlLessons() { try { return EAR.voiceLessons(key(), {vel: S.vel}); } catch (e) { console.error(e); return []; } }
const vlStrictOn = () => learnLoad().set.vlStrict === true;
const vlInput = prog => progVoicings(prog).map(x => ({notes: x.notes.slice(), bass: S.bass && x.notes.length ? Math.min(...x.notes) : undefined}));
function vlNow() { try { return E.Theory.voiceLeading(vlInput(), S.prog.map(sch), S.prog.map((_, i) => slotKey(i)), {strict: true}); } catch (e) { console.error(e); return null; } }
const vlSel = () => (S.prog.length ? (S.sel >= 0 && S.sel < S.prog.length ? S.sel : Math.min(1, S.prog.length - 1)) : -1);
const vlMoved = prog => E.Theory.voiceLeading(vlInput(prog), null, null, {strict: false}).transitions;
// the smoothest other stacking of slot i's notes: candidates from Theory.smoothVoicings, each one tried in the real voicing chain
function vlSuggest(i) {
  if (i < 1 || !S.prog[i]) return null;
  const sig = JSON.stringify([i, S.prog, S.style, S.oct, S.bass, S.voiceLead, S.V]);
  if (vlCache && vlCache.sig === sig) return vlCache.val;
  let val = null;
  try {
    const inp = vlInput(), cands = E.Theory.smoothVoicings(inp[i - 1], inp[i], inp[i + 1] || null, {max: 6}).list;
    const sum = t => t.reduce((a, x) => a + x.total, 0), now = vlMoved(), cur = sum(now);
    val = {cur, curIn: now[i - 1].total, best: null};
    cands.forEach(c => { if (c.notes.some(p => p < 0 || p > 127)) return;
      const tmp = S.prog.slice(); tmp[i] = Object.assign({}, S.prog[i], {vNotes: c.notes.slice(), vKey: E.chordKey(S.prog[i].ch)});
      const t = vlMoved(tmp), sc = sum(t);
      if (sc < cur && t[i - 1].total < now[i - 1].total && (!val.best || sc < val.best.score)) val.best = {notes: c.notes.slice(), score: sc, into: t[i - 1].total}; });
  } catch (e) { console.error(e); val = null; }
  vlCache = {sig, val};
  return val;
}
// block chords, two beats each, through the ear player (the preview path owns every note-off)
function vlPlay(chords, what) {
  if (earNow === what) { earStop(); return; }
  const vel = S.vel || 100, list = []; let t = 0;
  chords.forEach(ns => { ns.filter(p => p >= 0 && p <= 127).forEach(p => list.push([t, 1.9, p, vel])); t += 2; });
  earPlay(list, what);
}
const VLG = {col: 80, pill: 30, head: 36, foot: 34, left: 12, axis: 30};
const VL_COL = {hold: '#5fd38d', step: '#7fb2ff', leap: '#ffb547', flag: '#ff6b6b'};
function vlSVG(R, sel, strict) {
  const n = R.cols.length, all = R.cols.reduce((a, c) => a.concat(c.notes), []);
  if (!all.length) return '';
  const lo = Math.min(...all) - 2, hi = Math.max(...all) + 2, rows = hi - lo + 1, rowH = Math.max(6, Math.min(11, Math.floor(400 / rows))), ph = Math.min(12, Math.max(10, rowH + 2));
  const G = VLG, W = G.left + n * G.col, H = G.head + rows * rowH + G.foot;
  const y = p => +(G.head + (hi - p) * rowH + rowH / 2).toFixed(1), cx = j => G.left + j * G.col + G.pill / 2 + 6;
  let axis = `<svg class="vlaxis" width="${G.axis}" height="${H}" viewBox="0 0 ${G.axis} ${H}">`, s = `<svg class="vlsvg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  // columns (click = select the slot); the selected chord and the one before it are the transition in the side panel
  for (let j = 0; j < n; j++) { const sl = S.prog[j], k = slotKey(j), nm = E.chordName(sch(sl), k), x0 = G.left + j * G.col;
    s += `<g class="vlcol${j === sel ? ' sel' : j === sel - 1 ? ' from' : ''}" data-act="vlsel" data-i="${j}"><rect x="${x0}" y="0" width="${G.col}" height="${H}" fill="${j === sel ? 'rgba(90,169,255,.10)' : j === sel - 1 ? 'rgba(90,169,255,.04)' : 'rgba(0,0,0,0)'}"/>
      <text x="${cx(j)}" y="15" text-anchor="middle" font-size="12" font-weight="600" fill="${j === sel ? '#fff' : '#d6d7db'}"${nm.length > 8 ? ` textLength="${G.col - 10}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(nm)}</text>
      <text x="${cx(j)}" y="28" text-anchor="middle" font-size="9.5" fill="#ffb547"${E.roman(sch(sl), k).length > 10 ? ` textLength="${G.col - 10}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(E.roman(sch(sl), k))}</text></g>`; }
  for (let p = lo; p <= hi; p++) if (p % 12 === 0) { s += `<line x1="0" y1="${y(p)}" x2="${W}" y2="${y(p)}" stroke="#2d2f34" stroke-width="1" pointer-events="none"/>`; axis += `<text x="${G.axis - 4}" y="${y(p) + 3}" text-anchor="end" font-size="9" fill="#8a8d96">${liveNoteName(p)}</text>`; }
  // voice lines
  R.transitions.forEach((t, j) => { const x1 = cx(j) + G.pill / 2, x2 = cx(j + 1) - G.pill / 2, cur = j + 1 === sel;
    const bad = new Set(); if (strict) t.flags.forEach(f => { if (!f.style) f.notes.forEach(nn => bad.add(nn[0] + '>' + nn[1])); });
    t.moves.forEach(m => { const fl = bad.has(m.a + '>' + m.b), c = fl ? VL_COL.flag : VL_COL[m.kind];
      s += `<line class="vlline k-${m.kind}" x1="${x1}" y1="${y(m.a)}" x2="${x2}" y2="${y(m.b)}" stroke="${c}" stroke-width="${m.kind === 'hold' ? 3 : 2}" stroke-opacity="${cur ? 1 : 0.6}"${fl ? ' stroke-dasharray="5 3"' : m.bass ? ' stroke-dasharray="2 3"' : ''} pointer-events="none"/>`;
      if (cur && m.kind !== 'hold') s += `<text x="${((x1 + x2) / 2).toFixed(1)}" y="${((y(m.a) + y(m.b)) / 2 - 3).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="${c}" pointer-events="none">${m.d > 0 ? '↑' : '↓'}${esc(m.label)}</text>`; });
    t.exit.forEach(p => { s += `<text x="${x1 + 4}" y="${y(p) + 3}" font-size="9" fill="#8a8d96" pointer-events="none">×</text>`; });
    t.enter.forEach(p => { s += `<text x="${x2 - 10}" y="${y(p) + 3}" font-size="9" fill="#8a8d96" pointer-events="none">+</text>`; });
    // under the gap: how far the voices move, and the strict flags
    const mx = ((x1 + x2) / 2).toFixed(1), rc = {same: '#5fd38d', smooth: '#5fd38d', moderate: '#ffb547', jumpy: '#ff8a4c', none: '#8a8d96'}[t.rating], nf = strict ? t.flags.length + R.chords[j + 1].length : 0;
    s += `<g class="vlgap" data-act="vlsel" data-i="${j + 1}"><rect x="${x1 - 2}" y="${H - G.foot + 2}" width="${x2 - x1 + 4}" height="${G.foot - 4}" fill="rgba(0,0,0,0)"/><circle cx="${+mx - 9}" cy="${H - G.foot + 12}" r="3.5" fill="${rc}"/><text x="${+mx - 3}" y="${H - G.foot + 15.5}" font-size="10" fill="#d6d7db">${t.total}</text>${nf ? `<text x="${mx}" y="${H - 5}" text-anchor="middle" font-size="9.5" fill="${VL_COL.flag}">⚑ ${nf}</text>` : ''}</g>`; });
  // notes
  R.cols.forEach((c, j) => { let shifted = false;
    c.notes.forEach((p, q) => { const close = q > 0 && (p - c.notes[q - 1]) * rowH < ph; shifted = close && !shifted;
      const isBass = q === 0 && c.notes.length > 1, held = c.held[q], x = cx(j) - G.pill / 2 + (shifted ? 9 : 0);
      s += `<g pointer-events="none"><rect x="${x}" y="${(y(p) - ph / 2).toFixed(1)}" width="${G.pill}" height="${ph}" rx="5" fill="${held ? '#27523a' : isBass ? '#3b3350' : '#34373e'}" stroke="${held ? '#5fd38d' : isBass ? '#8f7fd6' : '#565a64'}"/><text x="${x + G.pill / 2}" y="${y(p) + 3.2}" text-anchor="middle" font-size="9" fill="#f0f0f2">${esc(E.Theory.toneName(sch(S.prog[j]), p, slotKey(j)))}</text></g>`; }); });
  return `<div class="vlscroll">${axis}</svg>${s}</svg></div>`;
}
function renderVoiceLead() {
  const T = E.Theory, sec = S.sections[S.cur], strict = vlStrictOn();
  const opt = `<div class="cofopt vlopt"><button data-act="vlstrict" class="${strict ? 'on' : ''}" title="Classical part-writing conventions: parallel and hidden 5ths and octaves, overlapping voices, leaps over an octave, the leading tone and the 7th. Off: just how smoothly the voices move">Strict rules</button>
    <span class="vlleg"><i style="background:${VL_COL.hold}"></i>held <i style="background:${VL_COL.step}"></i>step <i style="background:${VL_COL.leap}"></i>leap <i class="vlb"></i>bass${strict ? ` <i style="background:${VL_COL.flag}"></i>flagged` : ''}</span>
    <button data-act="vlles" class="${vlLes ? 'on' : ''}" title="A short lesson: four habits of smooth voice leading, each with two versions to hear">📘 How voices move</button>
    <span class="eardim">Section ${esc(sec.name)} · ${esc(MO.keyLabel(key()))}. Click a chord to select it.</span></div>`;
  const lesCard = vlLes ? (() => { const L = vlLessons(); return L.length ? `<div class="card vlles"><h5>How voices like to move</h5><div class="eardim">Four habits that make chord changes smooth. Each has two versions of the same two chords to hear (in ${esc(L[0].keyName)}); the numbers are the semitones the voices travel. None of this touches your song.</div>
      ${L.map(x => `<div class="vlex"><b>${esc(x.title)}</b><span>${esc(x.text)}</span><span class="eardim">${esc(x.numerals)}: ${esc(x.chords.join(' → '))}</span>
        <div class="lesbtns">${['a', 'b'].map(w => `<button data-act="vllesplay" data-v="${x.id}" data-k="${w}" data-earplay="vll:${x.id}:${w}">▶ ${esc(x[w].label)}<i>${x[w].total} semitones${x[w].held ? ', ' + x[w].held + ' held' : ''}${x[w].flags.length ? ' · ⚑ ' + esc([...new Set(x[w].flags)].join(', ').toLowerCase()) : ''}</i></button>`).join('')}</div></div>`).join('')}</div>` : ''; })() : '';
  const help = `<div class="card"><h5>Reading the diagram</h5><div class="eardim">Every column is one chord as it really sounds, low notes at the bottom; the lowest note is the bass (purple, dotted line). A line follows one voice into the next chord: green = the note stays (a common tone), blue = it moves a step, orange = it leaps. The number under each gap is the total distance in semitones; the dot is green for smooth, amber for some movement, orange for jumpy.<br>Voices are paired so that the total movement is as small as possible and no lines cross${S.bass ? '; the bass note always goes to the next bass note' : ''}. When a chord has more notes than the one before, the extra notes enter (+); when it has fewer, some stop (×).</div></div>`;
  if (!S.prog.length) return `<div class="vlwrap"><div class="vlleft">${opt}<div class="empty" style="padding-top:60px">This section has no chords yet.<br>Add some in the Chords view, then come back to see how the voices move.</div></div><div class="vlright">${lesCard}${help}</div></div>`;
  const R = vlNow();
  if (!R) return `<div class="vlwrap"><div class="vlleft">${opt}<div class="empty" style="padding-top:60px">The voices of this section could not be read. Please report the progression that caused it.</div></div><div class="vlright">${help}</div></div>`;
  const i = vlSel(), sl = S.prog[i], k = slotKey(i), nm = j => E.chordName(sch(S.prog[j]), slotKey(j)), v = progVoicings(), tot = R.totals;
  const rateCls = r => 'vlrate r-' + r;
  const nFlags = tot.flags, verdict = {none: '', smooth: 'Smooth: the chords are connected by small steps and shared notes.', mixed: 'Mixed: some changes glide, some jump.', jumpy: 'Jumpy: most changes move the whole chord. Fine for an energetic part; for a smoother one try the suggestions.'}[tot.rating];
  const totals = `<div class="card"><h5>Section ${esc(sec.name)}: ${S.prog.length} chord${S.prog.length === 1 ? '' : 's'}</h5>
      <div class="earstats"><span><b>${tot.changes ? tot.avg : '–'}</b><i>semitones per change</i></span><span><b>${tot.common}</b><i>common tones held</i></span><span><b>${tot.smooth}/${tot.changes}</b><i>smooth changes</i></span>${strict ? `<span><b>${nFlags}</b><i>strict flags</i></span>` : ''}</div>
      <div class="eardim">${esc(tot.text)}${verdict ? ' ' + esc(verdict) : ''}${strict && nFlags ? ' Flags are classical conventions, not mistakes: ' + esc(Object.keys(tot.byRule).map(r => tot.byRule[r] + ' × ' + T.VL_RULES[r].name.toLowerCase()).join(', ')) + '.' : ''}</div></div>`;
  const flagHTML = fs => fs.map(f => `<div class="vlflag${f.style ? ' style' : ''}"><b>⚑ ${esc(f.name)}${f.style ? ' <i>(a matter of style)</i>' : ''}</b><span>${esc(f.text)}</span><span class="eardim">${esc(T.VL_RULES[f.rule].why)}</span></div>`).join('');
  let detail;
  const custom = v[i].custom, undoBtn = vlDid > 0 && undoStack.length ? `<button data-act="vlundo" title="Undo the last change to the song">↶ Undo</button>` : '';
  const voicingRow = `<div class="cofrow"><span class="lbl">Voicing of ${esc(nm(i))}</span><span class="row">${custom ? `<span>Custom voicing</span><button data-act="vlauto" title="Removes the custom voicing of this chord: the voicing settings decide again (one undo step)">↺ Automatic voicing</button>`
    : `<span class="stepper" title="The inversion of this chord, as in the inspector (one undo step)"><button data-act="vlinv" data-v="-1">‹</button><span class="invlbl">${esc(invLabel(sl, v[i], k))}</span><button data-act="vlinv" data-v="1">›</button></span>`}</span></div>
    <div class="vlnotes">${v[i].notes.map(liveNoteName).join(' · ')}</div>`;
  if (i === 0) {
    detail = `<div class="card vldetail"><div class="cofhead"><b>${esc(nm(0))}</b><button data-act="vlplay" data-earplay="vlplay" title="Hear this chord">▶ Play</button></div>
      <div class="eardim">The first chord of the section: it sets the register, and with voice leading on the chords after it follow from here.${S.prog.length > 1 ? ' Select the next chord to see how the voices move into it.' : ''}</div>
      ${voicingRow}${strict ? flagHTML(R.chords[0]) : ''}<div class="btnrow">${undoBtn}</div></div>`;
  } else {
    const t = R.transitions[i - 1], sg = vlSuggest(i), fl = strict ? t.flags.concat(R.chords[i]) : [];
    const mv = t.moves.slice().reverse().map(m => `<div class="vlmove k-${m.kind}"><i style="background:${VL_COL[m.kind]}"></i><b>${esc(m.part)}</b><span>${esc(m.text)}</span></div>`).join('')
      + (t.enter.length ? `<div class="vlmove"><i></i><b>enters</b><span>${t.enter.map(p => esc(T.toneName(sch(sl), p, k))).join(', ')} (${esc(nm(i))} has more notes)</span></div>` : '')
      + (t.exit.length ? `<div class="vlmove"><i></i><b>stops</b><span>${t.exit.map(p => esc(T.toneName(sch(S.prog[i - 1]), p, slotKey(i - 1)))).join(', ')} (${esc(nm(i))} has fewer notes)</span></div>` : '');
    const outerTxt = {contrary: 'Contrary motion: bass and top voice move in opposite directions, the most independent sound.', similar: 'Similar motion: bass and top voice move the same way by different amounts.', parallel: 'Parallel motion: bass and top voice move the same way by the same amount.', oblique: 'Oblique motion: one of the two outer voices stays, the other moves.', static: 'Both outer voices stay where they are.', none: ''}[t.outer.type];
    let sug;
    if (custom && !(sg && sg.best)) sug = `<div class="eardim">This chord has a custom voicing. ↺ Automatic voicing gives it back to the voicing settings.</div>`;
    else if (sg && sg.best) sug = `<div class="vlsug"><b>Smoothest voicing for ${esc(nm(i))}</b><span class="vlnotes">${sg.best.notes.map(liveNoteName).join(' · ')}</span>
        <span class="eardim">Same notes, stacked differently: ${sg.curIn} → ${sg.best.into} semitones into this chord (whole section ${sg.cur} → ${sg.best.score}).</span>
        <div class="btnrow"><button data-act="vlhear" data-earplay="vlhear" title="Plays ${esc(nm(i - 1))} and then this voicing. Nothing is changed">▶ Hear it</button><button class="primary" data-act="vlapply" title="Stores this voicing on the slot like a hand-edited one (one undo step; ↺ Reset voicing in the inspector removes it)">Apply</button></div></div>`;
    else sug = `<div class="eardim">${t.rating === 'jumpy' ? 'No other stacking of these notes moves less. Try ‹ › for another inversion, or Voice leading in the progression toolbar.' : 'No other stacking of these notes moves less: this is the smoothest voicing of this chord here.'}</div>`;
    detail = `<div class="card vldetail"><div class="cofhead"><b>${esc(nm(i - 1))} → ${esc(nm(i))}</b><span class="${rateCls(t.rating)}">${esc(t.ratingText)}</span><button data-act="vlplay" data-earplay="vlplay" title="Hear these two chords as they are">▶ Play</button></div>
      <div class="eardim">Chord ${i} → ${i + 1} of ${S.prog.length}. ${esc(t.text)}.</div>
      <div class="vlmoves">${mv}</div>
      ${outerTxt ? `<div class="cofrow"><span class="lbl">Outer voices</span><span>${esc(outerTxt)}</span></div>` : ''}
      ${strict ? (fl.length ? `<div class="vlflags">${flagHTML(fl)}</div>` : `<div class="eardim">✓ No classical convention is touched by this change.</div>`) : ''}
      ${voicingRow}${sug}<div class="btnrow">${undoBtn}</div></div>`;
  }
  return `<div class="vlwrap"><div class="vlleft">${opt}${vlSVG(R, i, strict)}</div><div class="vlright">${lesCard}${totals}${detail}${help}</div></div>`;
}

/* ---------------------------------------------------------- generator popover */
function renderTransformPop() {
  const b = (act, v, label, title) => `<button data-act="${act}"${v != null ? ` data-v="${v}"` : ''} title="${title}">${label}</button>`;
  return `<div class="scrim" data-act="closepop"></div><div class="pop transpop" style="left:300px;bottom:${ROLE() === 'face' ? 6 : 220}px">
    <h3>Transform the progression</h3>
    <div class="tgrid">
      <span class="lbl">Rotate order</span>${b('rot', -1, '⇤ First to end', 'First chord moves to the end')}${b('rot', 1, 'Last to front ⇥', 'Last chord moves to the front')}
      <span class="lbl">Inversions</span>${b('invall', -1, 'All down ▼', 'Every chord one inversion down (below root position: the last inversion an octave lower)')}${b('invall', 1, 'All up ▲', 'Every chord one inversion up (after the last inversion: root position an octave higher)')}
      <span class="lbl">Scale degree</span>${b('dshift', -1, 'Down a degree ▼', 'Every chord moves one scale step down, staying in key')}${b('dshift', 1, 'Up a degree ▲', 'Every chord moves one scale step up, staying in key')}
      <span class="lbl">Key</span>${b('transp', -1, '♭ Semitone down', 'Transpose chords and key down a semitone')}${b('transp', 1, '♯ Semitone up', 'Transpose chords and key up a semitone')}
      <span class="lbl">Order</span>${b('reverse', null, 'Reverse', 'Play the progression backwards')}<span></span>
    </div>
    <div style="color:var(--tx3);font-size:11px">Every step can be undone with ↶ (${MODK}Z).</div>
  </div>`;
}
const overlay = (() => { const d = document.createElement('div'); d.id = 'overlay'; document.body.appendChild(d);
  d.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a && ACT[a.dataset.act]) { e.preventDefault(); ACT[a.dataset.act](a); } }); return d; })();
const helpOpen = () => overlay.childElementCount > 0;
function showHelp() { if (!helpOpen()) overlay.innerHTML = renderHelpPop(); }
function hideHelp() { overlay.innerHTML = ''; }
function renderHelpPop() {
  const rows = [['Space', 'Play / stop'], ['1 – 7', 'Hear the chord on that scale degree'], ['← →', 'Select previous / next slot (plays it)'], ['Enter', 'Add the focused chord to the progression'],
    ['Delete / Backspace', 'Remove the selected slot'], ['D', 'Duplicate the selected slot'], ['G', 'Generate a new progression'], [MODK + 'Z / ' + REDOK, 'Undo / redo'], ['?', 'This help'], ['Esc', 'Close menus'],
    ['🎓 Learn', 'Space hear again · 1–9, 0 answer (on a lesson: hear that answer) · Y / N in Spot it · Enter next · T tonic · C cadence · Backspace clears a played answer']];
  return `<div class="scrim" data-act="closepop"></div><div class="pop helppop" style="left:50%;top:80px;transform:translateX(-50%)">
    <h3>Keyboard shortcuts</h3><div class="kv">${rows.map(([k, d]) => `<span class="kbd">${k}</span><span>${d}</span>`).join('')}</div>
    <div style="color:var(--tx3);font-size:11px">Click inside ChordWorks first so it has keyboard focus.</div><div class="btnrow"><button data-act="closepop">Close</button></div></div>`;
}
function renderVoicingPop() {
  const V = S.V;
  const seg = (k, opts) => `<span class="seg">${opts.map(([v, l]) => `<button data-act="vset" data-k="${k}" data-v="${v}" class="${String(V[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</span>`;
  const step = (k, label) => `<span class="stepper"><button data-act="vstep" data-k="${k}" data-v="-1">‹</button><span>${label}</span><button data-act="vstep" data-k="${k}" data-v="1">›</button></span>`;
  return `<div class="scrim" data-act="closepop"></div><div class="pop voicepop" style="right:12px;bottom:${ROLE() === 'face' ? 6 : 220}px">
    <h3>Voicing</h3>
    <div class="kv">
      <span class="lbl">Style</span><select data-act="style">${E.STYLES.map(([id, l]) => `<option value="${id}"${S.style === id ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <span class="lbl">Voices</span>${seg('voices', [[0, 'Natural'], [3, '3'], [4, '4'], [5, '5'], [6, '6']])}
      <span class="lbl">Bass</span><span class="row"><button data-act="bass" class="${S.bass ? 'on' : ''}">${S.bass ? 'On: root, or the inversion\'s bass' : 'Off'}</button><button data-act="vtoggleopt" data-k="rootless" class="${V.rootless ? 'on' : ''}" ${S.bass ? '' : 'disabled'} title="Leave the root to the bass (jazz-style rootless voicings)">Rootless</button></span>
      <span class="lbl">Range</span><span class="row"><button data-act="vtoggleopt" data-k="rangeOn" class="${V.rangeOn ? 'on' : ''}">${V.rangeOn ? 'On' : 'Off'}</button>${V.rangeOn ? step('low', liveNoteName(V.low)) + '<span>to</span>' + step('high', liveNoteName(V.high)) : '<span style="color:var(--tx3)">keep chords between two notes</span>'}</span>
      <span class="lbl">Top note</span><span class="row">${seg('top', [['free', 'Free'], ['smooth', 'Smooth line'], ['target', 'Near']])}${V.top === 'target' ? step('topTarget', liveNoteName(V.topTarget)) : ''}</span>
      <span class="lbl">Register</span>${step('oct', 'Oct ' + (S.oct > 0 ? '+' : '') + S.oct)}
      <span class="lbl">Voice-lead</span><span><button data-act="vl" class="${S.voiceLead ? 'on' : ''}">${S.voiceLead ? 'On: smallest moves' : 'Off'}</button></span>
    </div>
    <div style="color:var(--tx3);font-size:11px">Smooth line keeps the top voice moving as little as possible, so it sings. Pin a top note per chord, or click keys to hand-edit a voicing, in the slot inspector.</div>
  </div>`;
}
function keyMapSVG() {
  const pads = padChords(), keys = padKeys(pads.length), mk = modKeyMap(pads.length);
  if (!keys.length) return '<div style="color:var(--tx3)">Keys are off.</div>';
  const lo = S.trig.base, hi = Math.max(keys[keys.length - 1], ...mk.map(x => x[0]), lo + 11);
  const whites = []; for (let n = lo; n <= hi; n++) if (![1, 3, 6, 8, 10].includes(n % 12)) whites.push(n);
  const W = 46, H = 92, BW = 28, BH = 54, k = key();
  let s = `<svg class="keymap" viewBox="0 0 ${whites.length * W} ${H}" preserveAspectRatio="xMinYMin meet">`;
  whites.forEach((n, i) => { const pi = keys.indexOf(n), p = pads[pi];
    s += `<rect x="${i * W + 1}" y="0" width="${W - 2}" height="${H}" rx="3" fill="${p ? '#e9eaec' : '#9a9ca3'}"/>`;
    s += `<text x="${i * W + W / 2}" y="${H - 22}" font-size="10" font-weight="700" text-anchor="middle" fill="#222">${p ? esc((nm => (nm.length > 7 ? nm.slice(0, 6) + '…' : nm))(E.chordName(p.sch || p.ch, k))) : ''}</text>`;
    s += `<text x="${i * W + W / 2}" y="${H - 8}" font-size="9" text-anchor="middle" fill="#555">${liveNoteName(n)}</text>`; });
  whites.forEach((n, i) => { const b = n + 1; if (b > hi || ![1, 3, 6, 8, 10].includes(b % 12)) return;
    const m = mk.find(x => x[0] === b), id = m ? MOD_ORDER[m[1]] : null;
    s += `<rect x="${(i + 1) * W - BW / 2}" y="0" width="${BW}" height="${BH}" rx="3" fill="${id ? (liveMods.has(id) ? '#ffb547' : '#3b3e45') : '#17181a'}" stroke="#0e0f10"/>`;
    if (id) s += `<text x="${(i + 1) * W}" y="${BH - 10}" font-size="10" font-weight="700" text-anchor="middle" fill="${liveMods.has(id) ? '#111' : '#ffb547'}">${MOD_INFO[id][0]}</text>`; });
  return s + '</svg>';
}
// which ChordWorks Part devices answered the last check (Max collects them for 250 ms)
let partInfo = null;
function partCount(part) { return partInfo ? partInfo.filter(([p, b]) => p === part && b + 1 === BUS()).length : -1; }
function partStatusHTML() {
  if (!partInfo) return '<span style="color:var(--tx3)">checking…</span>';
  const one = (part, name) => { const n = partCount(part); return n > 0 ? `<span class="ok">✓ ${name}${n > 1 ? ' ×' + n : ''}</span>` : `<span class="warn">⚠ no ${name} Part</span>`; };
  const others = partInfo.filter(([p, b]) => p > 0 && b + 1 !== BUS()).map(([, b]) => b + 1);
  return partsWanted().map(([p, n]) => one(p, n)).join(' ') + (others.length ? ` <span style="color:var(--tx3)">(also Parts on bus ${[...new Set(others)].join(', ')})</span>` : '');
}
const partsWanted = () => [bassSplit() && [1, 'Bass'], lineSplit() && [2, S.M.mode === 'arp' ? 'Arp' : 'Melody'], GOUT() === 1 && [3, 'Guitar'], GOUT() === 2 && [0, 'Chords'], HARM() && [4, 'Guitar 2'], ...LEAD_KEYS.map((k, i) => leadHeard(k) && [5 + i, LEAD_NAMES[k]])].filter(Boolean);
const outsMark = () => (VST ? '' : (SPLIT() || GOUT() ? ' · split' : '') + ((SPLIT() || GOUT() || HARM() || leadPlays()) && partsMissing() ? ' ⚠' : ''));
const partsMissing = () => !!partInfo && partsWanted().some(([p]) => partCount(p) <= 0);
// the warning that a Part is missing goes away once it is no longer true (on the device face too, where nothing else may be said for a long time)
let partWarn = '';
function partsFound() { if (partWarn && status.text === partWarn) setStatus(''); partWarn = ''; }
let awaySent = false;   // Chords on a Part: Parts then do not get what this track plays (max.js starts with that off, so nothing is said before it was ever on)
function sendBus() { toMax('bus', BUS()); const a = GOUT() === 2; if (a || awaySent) { awaySent = true; toMax('away', a ? 1 : 0); } }
function checkParts() { if (VST) return; if (MAX) sendBus(); if (MAX && (SPLIT() || GOUT() || HARM() || leadPlays())) { partInfo = null; toMax('partcheck'); } else partsFound(); }
/* ---------------------------------------------------------- library (saved sections, shared by every ChordWorks) */
const LIB_KEY = 'chordlab_library_v1';   // (the project's first name: kept, or saved libraries would not load)
function libLoad() { try { const a = JSON.parse(localStorage.getItem(LIB_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function libSave(a) { try { localStorage.setItem(LIB_KEY, JSON.stringify(a)); return true; } catch (e) { setStatus('Could not save the library: ' + e.message, true); return false; } }
function secSnapshot() { syncCur(); const c = S.sections[S.cur]; return JSON.parse(JSON.stringify({prog: c.prog, R: c.R, M: c.M, root: S.root, scale: S.scale, meter: S.meter})); }
function libItemLabel(it) { const k = {root: it.sec.root, scale: E.SCALE_BY_ID[it.sec.scale] || E.SCALE_BY_ID.major, accidentals: S.acc};
  return {key: MO.keyLabel(k), chords: (it.sec.prog || []).map(sl => E.chordName(sch(sl), k)).join(' '), meter: it.sec.meter || '4/4'}; }
function renderLibraryPop() {
  const lib = libLoad();
  const rows = lib.map((it, i) => { let L; try { if (!libValid(it)) throw 0; L = libItemLabel(it); } catch (e) {
      return `<div class="librow"><div class="libtxt"><b>${esc(String((it && it.name) || 'Unnamed'))}</b><span style="color:var(--bad)">damaged item: it can't be loaded</span></div><button class="ghost" data-act="libdel" data-v="${i}" title="Delete from the library">✕</button></div>`; }
    return `<div class="librow"><div class="libtxt"><b>${esc(it.name)}</b><span>${esc(L.key)} · ${esc(L.meter)} · ${(it.sec.prog || []).length} chords</span><i>${esc(L.chords)}</i></div>
      <button data-act="libload" data-v="${i}" title="Replace section ${esc(S.sections[S.cur].name)} with this">Load</button><button data-act="libadd" data-v="${i}" title="Add as a new section (and to the song)">＋ Section</button><button class="ghost" data-act="libdel" data-v="${i}" title="Delete from the library">✕</button></div>`; }).join('');
  return `<div class="scrim" data-act="closepop"></div><div class="pop outpop libpop" style="left:50%;transform:translateX(-50%);bottom:220px;width:600px">
    <h3>Library</h3>
    <div class="row" style="gap:6px;margin-bottom:8px"><input id="libname" type="text" placeholder="Name, e.g. Verse ballad" value="${esc((S.sections.length > 1 ? S.sections[S.cur].name + ' · ' : '') + progName())}" style="flex:1">
      <button class="on" data-act="libsave" ${S.prog.length ? '' : 'disabled'}>Save section ${esc(S.sections[S.cur].name)}</button></div>
    <div class="librows">${rows || '<div style="color:var(--tx3);padding:10px 0">Nothing saved yet. Saved sections keep their chords, rhythm, melody / arp, key and meter, and are available in every ChordWorks on this computer.</div>'}</div>
    ${libText ? `<div class="libtext"><div style="color:var(--tx3);font-size:11px;margin-bottom:4px">${libText === 'export' ? 'Copy this text and save it as a .json file (or paste it into another ChordWorks\'s Import).' : 'Paste a ChordWorks library (.json text) here, then press Import pasted.'}</div>
      <textarea id="libtextarea" spellcheck="false">${libText === 'export' ? esc(JSON.stringify({chordlab: 1, library: lib})) : ''}</textarea>
      <div class="row" style="gap:6px;margin-top:4px">${libText === 'export' ? '<button data-act="libcopy">Copy</button>' : '<button class="on" data-act="libpaste">Import pasted</button>'}<button class="ghost" data-act="libtextclose">Close</button></div></div>` : ''}
    <div class="row" style="gap:6px;margin-top:8px"><button data-act="libexport" ${lib.length ? '' : 'disabled'}>Export…</button><button data-act="libimport">Import…</button><span style="color:var(--tx3);font-size:11px">Export makes a .json backup you can share or move to another computer.</span></div>
  </div>`;
}
let libText = null;   // null | 'export' | 'import' (text-box fallback)
// an item is usable only if every slot has a known chord and a positive length
function libValid(it) {
  const obj = x => x == null || (typeof x === 'object' && !Array.isArray(x));
  return !!(it && typeof it.name === 'string' && it.sec && typeof it.sec === 'object' && Array.isArray(it.sec.prog) && saneSlots(it.sec.prog).length === it.sec.prog.length
    && it.sec.prog.every(sl => sl.oct == null || (Number.isInteger(sl.oct) && Math.abs(sl.oct) <= 6)) && obj(it.sec.R) && obj(it.sec.M)
    && (it.sec.root == null || (Number.isInteger(it.sec.root) && it.sec.root >= 0 && it.sec.root < 12)) && (!it.sec.scale || (typeof it.sec.scale === 'string' && E.SCALE_BY_ID[it.sec.scale])));
}
function libMerge(items) {
  const lib = libLoad(); let n = 0, bad = 0;
  items.forEach(it => { if (!libValid(it)) { bad++; return; } const i = lib.findIndex(x => x.name === it.name); if (i >= 0) lib[i] = it; else lib.push(it); n++; });
  libSave(lib); return {n, bad};
}
function applyLibSec(sec, target) {   // target: the section object to fill
  const c = JSON.parse(JSON.stringify(sec)); ownGuitar(c); ownLead(c);
  Object.assign(target, {prog: c.prog || [], R: Object.assign({}, RH.R_DEFAULTS, c.R), M: normM(c.M), root: c.root, scale: c.scale, meter: c.meter && RH.METERS[c.meter] ? c.meter : '4/4'});
}
let songOptIdx = 0;
function renderSongOptPop() {
  const e = S.song[songOptIdx]; if (!e || !S.sections[e.s]) return '';
  const V = e.v || {}, name = S.sections[e.s].name, tog = (k, label, desc) => `<span class="lbl">${label}</span><span class="row"><button data-act="songv" data-k="${k}" class="${V[k] ? 'on' : ''}">${V[k] ? 'On' : 'Off'}</button><span style="color:var(--tx3)">${desc}</span></span>`;
  return `<div class="scrim" data-act="closepop"></div><div class="pop outpop" style="left:50%;transform:translateX(-50%);bottom:220px;width:520px">
    <h3>Song entry ${esc(name)}${e.n > 1 ? ' ×' + e.n : ''}: repeats & endings</h3>
    <div class="kv">
      ${tog('mel', 'Vary melody', 'each repeat gets a new melody / arp variation (locked bars stay)')}
      ${tog('turn', 'Turnaround', 'the end of each pass leads into the next one (or the next section) with its V7')}
      ${tog('fill', 'Fill', 'the last bar of the final pass gets busier 16ths')}
      <span class="lbl">Riff ending</span><span class="row"><span class="seg">${[['', 'Off', 'The riff goes on as it is'], ['stop', 'Stop', 'One chord, then silence'], ['walk', 'Walk', 'The guitar and the bass walk up or down the key into what comes next']].map(([x, l, tip]) => `<button data-act="songend" data-v="${x}" class="${(endOf(V) || '') === x ? 'on' : ''}" title="${tip}">${l}</button>`).join('')}</span><span style="color:var(--tx3)">how the guitar riff ends its last pass; the bass goes along</span></span>
      ${tog('res', 'Resolve', 'if this is the end of the song, the last chord becomes the tonic')}
    </div>
    <div class="row" style="margin-top:6px"><span class="lbl">Repeats</span>${[1, 2, 3, 4, 6, 8].map(n => `<button data-act="songn" data-v="${n}" class="${(e.n || 1) === n ? 'on' : ''}">×${n}</button>`).join('')}</div>
  </div>`;
}
function renderOutputsPop() {
  const O = S.out, ln = S.M.mode === 'arp' ? 'arp' : 'melody';
  if (VST) return `<div class="scrim" data-act="closepop"></div><div class="pop outpop" style="left:50%;transform:translateX(-50%);bottom:220px;width:520px">
    <h3>Outputs</h3>
    <div class="kv">${[['Chords', 1], ['Bass', 2], [ln[0].toUpperCase() + ln.slice(1), 3], ['Guitar', 4], ['Guitar 2', 5], ['Lead', 6], ['Lead 2', 7]].map(([n, c]) => `<span class="lbl">${n}</span><span>MIDI channel <b>${c}</b></span>`).join('')}</div>
    <div class="howto"><b>Each part on its own instrument</b>
      <ol><li>Add an instrument track for the part, for example a piano for the chords.</li>
      <li>In its Inspector, under <b>Routing</b>, set the input to <b>ChordWorks</b> (under Plug-ins), and the channel below it from <b>Any Input</b> to the part's channel.</li>
      <li>Turn on the track's <b>Monitor</b> to hear it, or arm it and press Record to get the notes as a MIDI part.</li></ol>
      With <b>Any Input</b> one instrument plays every part.<br><br><b>Dragging MIDI onto a track:</b> if Nuendo or Cubase makes a new track instead (“Time Type mismatch”), click the clock in your track's Inspector so that it shows a note. If it loads HALion Sonic for new tracks, choose <b>MIDI Tracks</b> as the Destination in Preferences → MIDI → MIDI File.</div></div>`;
  return `<div class="scrim" data-act="closepop"></div><div class="pop outpop" style="left:50%;transform:translateX(-50%);bottom:220px;width:520px">
    <h3>Outputs</h3>
    <div class="kv">
      <span class="lbl">Parts</span><span class="row"><button data-act="outsplit" class="${O.split ? 'on' : ''}">${O.split ? 'Split: on' : 'Everything on this track'}</button></span>
      <span class="lbl">To Parts</span><span class="row"><span class="seg">${[['both', 'Bass + ' + ln], ['bass', 'Bass only'], ['line', ln[0].toUpperCase() + ln.slice(1) + ' only']].map(([v, l]) => `<button data-act="outparts" data-v="${v}" class="${PARTS() === v ? 'on' : ''}">${l}</button>`).join('')}</span></span>
      <span></span><span style="color:var(--tx3);font-size:11px">${GOUT() === 2 ? 'What does not go to a Part of its own plays with the chords.' : PARTS() === 'both' ? 'This track keeps only the chords' + (GOUT() || !GUITAR() ? '.' : ' and the guitar.') : PARTS() === 'bass' ? 'This track keeps the chords and the ' + ln + '; only the bass moves.' : 'This track keeps the chords and the bass; only the ' + ln + ' moves.'}</span>
      <span class="lbl">Guitar</span><span class="row"><span class="seg">${[['here', 'With the chords'], ['gtr', 'Guitar on a Part'], ['chords', 'Chords on a Part']].map(([v, l], i) => `<button data-act="outgtr" data-v="${v}" class="${GOUT() === i ? 'on' : ''}">${l}</button>`).join('')}</span></span>
      <span></span><span style="color:var(--tx3);font-size:11px">${['Chords and guitar both play on this track.', 'This track plays the chords. The guitar plays where ChordWorks Part is set to Guitar.', 'This track plays the guitar. The chords, and the bass or ' + ln + ' without a Part of their own, play where ChordWorks Part is set to Chords.'][GOUT()]}</span>
      <span class="lbl">Bus</span><span class="row"><select data-act="outbus">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}"${BUS() === n ? ' selected' : ''}>Bus ${n}</option>`).join('')}</select><span style="color:var(--tx3)">set the same Bus in ChordWorks Part; use different buses for two ChordWorks devices</span></span>
      ${(O.split || GOUT() || HARM() || leadPlays()) && MAX ? `<span class="lbl">Listening</span><span class="row">${partStatusHTML()}<button class="ghost" data-act="partcheck" title="Ask again">↻</button></span>` : ''}
    </div>
    <div class="howto"><b>Bass and ${ln} on their own instruments</b>
      <ol><li>Turn on <b>Split</b> and choose what goes to Parts. The rest stays on this track.</li>
      <li>On another MIDI track, put <b>ChordWorks Part</b> (next to ChordWorks in your User Library), then an instrument after it.</li>
      <li>Choose <b>Bass</b> or <b>Arp / melody</b> in ChordWorks Part. No routing or monitoring needed.</li></ol>
      <b>Chords and guitar on two instruments:</b> choose above which of them moves, and set ChordWorks Part on the other track to <b>Guitar</b> or <b>Chords</b>. Split can stay off.<br>
      <b>Second guitar</b> (🎸 Guitar tab): it always needs a track of its own, with ChordWorks Part set to <b>Guitar 2</b>.<br>
      <b>Lead guitar</b> (🎸 Guitar tab): the same, with ChordWorks Part set to <b>Lead</b>, for a second one to <b>Lead 2</b>.<br>
      The bass part is the voicing's bass note (Bass button) or the Rhythm → Bass line.<br>
      Writing: <b>→ parts into separate tracks</b> puts chords, bass, ${ln} and the guitars into the selected slot's track and the next MIDI tracks to its right.</div>
  </div>`;
}
function renderPerformPop() {
  const P = S.perf;
  return `<div class="scrim" data-act="closepop"></div><div class="pop perfpop" style="left:50%;transform:translateX(-50%);bottom:${ROLE() === 'face' ? 6 : 220}px">
    <h3>Perform from your MIDI keyboard</h3>
    <div class="kv">
      <span class="lbl">Latch</span><span class="row"><button data-act="pset" data-k="latch" class="${P.latch ? 'on' : ''}">${P.latch ? 'On' : 'Off'}</button><span style="color:var(--tx3)">tap a key: it keeps playing · same key again stops · another key switches</span></span>
      <span class="lbl">Black keys</span><span class="row"><button data-act="pset" data-k="mods" class="${P.mods ? 'on' : ''}">${P.mods ? 'Modifiers' : 'Pass through'}</button><span style="color:var(--tx3)">hold while playing: ${MOD_ORDER.map(m => `<b>${MOD_INFO[m][0]}</b> ${MOD_INFO[m][1]}`).join(' · ')}</span></span>
      <span class="lbl">Velocity</span><span class="row"><button data-act="pset" data-k="layers" class="${P.layers ? 'on' : ''}">${P.layers ? 'Layers on' : 'Off'}</button><span style="color:var(--tx3)">soft = 3 voices · hard = big voicing (chord mode)</span></span>
      <span class="lbl">Keys play</span><span class="row"><select data-act="keysplay">${[['chord','Chord'],['rhythm','Rhythm'],['arp','Arp']].map(([v, l]) => `<option value="${v}"${S.keysPlay === v ? ' selected' : ''}>${l}</option>`).join('')}</select><span class="notein ${lastIn ? 'k-' + lastIn.kind : ''}">${esc(noteInText())}</span></span>
    </div>
    <div class="keymapwrap">${keyMapSVG()}</div>
    <div style="color:var(--tx3);font-size:11px">Modifiers combine (e.g. 7 + 9 = 9th chord) and re-voice a held chord instantly.</div>
  </div>`;
}
function renderRenamePop() {
  const cur = S.sections[S.cur];
  return `<div class="scrim" data-act="closepop"></div><div class="pop outpop libpop" style="left:50%;transform:translateX(-50%);bottom:220px;width:380px">
    <h3>Rename section ${esc(cur.name)}</h3>
    <div class="row" style="gap:6px"><input id="secname" type="text" maxlength="16" value="${esc(cur.name)}" style="flex:1"><button class="on" data-act="secrenok">Rename</button><button class="ghost" data-act="closepop">Cancel</button></div>
  </div>`;
}
function renderPop() {
  if (pop === 'secren') return renderRenamePop();
  if (pop === 'perform') return renderPerformPop();
  if (pop === 'outputs') return renderOutputsPop();
  if (pop === 'songopt') return renderSongOptPop();
  if (pop === 'library') return renderLibraryPop();
  if (pop === 'voicing') return renderVoicingPop();
  if (pop === 'transform') return renderTransformPop();
  if (pop === 'analyse') return ROLE() === 'face' ? '' : renderAnalysePop();
  if (pop !== 'gen') return '';
  const g = S.gen, k = key();
  const minorish = k.scale.iv.includes(3) && !k.scale.iv.includes(4);
  return `<div class="scrim" data-act="closepop"></div><div class="pop" style="left:12px;bottom:${ROLE() === 'face' ? 6 : 220}px">
    <h3>Smart generator</h3>
    <div class="kv">
      <span class="lbl">Length</span><span class="seg">${[2,3,4,6,8,12,16].map(n => `<button data-act="glen" data-v="${n}" class="${g.length === n ? 'on' : ''}">${n}</button>`).join('')}</span>
      <span class="lbl">Adventure</span><span class="row"><input type="range" min="0" max="100" value="${Math.round(g.adventure * 100)}" data-act="gadv"><span id="advv">${Math.round(g.adventure * 100)}%</span></span>
      <span class="lbl">Ending</span><span class="seg">${[['loop','Loops back'],['resolve','Resolve'],['free','Free']].map(([id, l]) => `<button data-act="gend" data-v="${id}" class="${g.ending === id ? 'on' : ''}">${l}</button>`).join('')}</span>
      <span class="lbl">Start on tonic</span><span><button data-act="gstart" class="${g.startTonic ? 'on' : ''}">${g.startTonic ? 'Yes' : 'No'}</button></span>
      <span class="lbl">Bass motion</span><span class="seg">${BASS_MOTION.map(([id, l, t]) => `<button data-act="gbass" data-v="${id}" class="${genBass() === id ? 'on' : ''}" title="${esc(t)}">${l}</button>`).join('')}</span>
    </div>
    <div style="color:var(--tx3);font-size:11px">Uses the Notes/Complexity filters for chord size. Locked slots are kept. Bass motion: ${esc(BASS_MOTION.find(x => x[0] === genBass())[2])}. 0% = diatonic only · 50% = borrowed & secondary · 100% = chromatic.</div>
    <div class="btnrow"><button class="primary" data-act="gen">✦ Generate</button><button data-act="closepop">Close</button></div>
    <h3>Templates <span style="color:var(--tx3);font-weight:400">(in ${esc(E.noteName(S.root, k))})</span></h3>
    <label class="tplfollow" title="After you load a template, 🎲 Again makes new chords of the same kind. Off: it generates freely in your key"><input type="checkbox" data-act="gfollow"${g.follow === true ? ' checked' : ''}> 🎲 Again follows the template${genLike() ? ': ' + esc(genLike().name) : ''}</label>
    <div class="tpllist">${E.TEMPLATE_GROUPS.map(([name, l]) => `<h4>${esc(name)}</h4>` + l.map(i => { const t = E.TEMPLATES[i], fits = t[2] === 'any' || ['minor', 'dorian', 'phrygian'].includes(t[2]) === minorish;
      return `<button data-act="tpl" data-v="${i}" style="${fits ? '' : 'opacity:.75'}">${esc(t[0])}<i>${esc(E.templateToks(t).join(' '))}</i></button>`; }).join('')).join('')}</div>
  </div>`;
}

/* ---------------------------------------------------------- face (device view) */
function renderFace() {
  const k = key();
  const pads = padChords();
  const keys = padKeys(pads.length);
  const mode = S.trig.mode;
  const list = mode === 'degrees' ? pads : S.prog.map((sl, i) => ({ch: sch(sl)}));
  const cads = mode !== 'degrees' && HINTS() ? slotCadences() : [];
  const padsHtml = list.length ? list.map((p, i) => `<div class="fpad ${famClass(p.ch)}${playing === i && mode !== 'degrees' ? ' playing' : ''}${trigOn.has(i) ? ' trig' : ''}" data-fpad="${i}" title="${esc(E.chordName(p.ch, k) + ' — ' + E.longName(p.ch) + (keys[i] != null ? ' · MIDI key ' + liveNoteName(keys[i]) : '') + ' · click to hear')}">
      <b>${esc(E.chordName(p.ch, k))}</b><i>${esc(E.roman(p.ch, k))}</i><em>${keys[i] != null ? liveNoteName(keys[i]) : (i + 1)}${cadTag(cads[i])}</em></div>`).join('')
    : `<div class="fempty">Press ✦ Idea for a full loop, or open the Editor ↗ to build one</div>`;
  const deg = E.diatonic(k, {size: 3, cx: 1}).map(c => c.home || c.chords[0]).filter(Boolean);
  return `<div class="fhead"><div class="logo" style="font-size:13px">Chord<span>Works</span></div>
      <select data-act="rootsel" title="Key">${E.SHARPS.map((n, pc) => `<option value="${pc}"${S.root === pc ? ' selected' : ''}>${esc(E.noteName(pc, {root: pc, scale: k.scale, accidentals: S.acc}))}</option>`).join('')}</select>${scaleSelect()}
      <button data-act="openeditor" class="on" title="Open the big editor window">Editor ↗</button>
      ${S.sections.length > 1 ? `<select data-act="secsel" title="Section">${S.sections.map((x, i) => `<option value="${i}"${i === S.cur ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}
      <button data-act="playprog" class="${isPlaying ? 'on' : ''}" title="${playTitle()}">${playLabel()}</button>
      <button data-act="idea" title="A full idea in your key: chords, feel, bass and melody. Parts locked in the editor stay">✦ Idea</button>
      <button data-act="quickgen" title="${genLike() ? 'New chords in the style of ' + esc(genLike().name) : 'Generate a new progression'} (keeps locked slots)">🎲 Chords</button>
      <select data-act="keysplay" title="What a held key plays">${[['chord','Chord'],['rhythm','Rhythm'],['arp','Arp']].map(([v, l]) => `<option value="${v}"${S.keysPlay === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
      ${MAX && !VST ? '<button data-act="writeclip" title="Write progression to a clip">⤓ Clip</button>' : ''}
      <select data-act="trigmode" title="Which MIDI keys trigger chords">${[['off','Keys off'],['prog','Keys→prog'],['degrees','Keys→degrees']].map(([id, l]) => `<option value="${id}"${S.trig.mode === id ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <button data-act="pset" data-k="latch" class="${S.perf.latch ? 'on' : ''}" title="Latch: tapped keys keep playing until you tap again">Latch</button>
      <button data-act="perfpop" title="Perform settings and key map">🎛</button><span class="modsind" style="display:none"></span>
      ${MAX ? `<button data-act="learn" class="${learning ? 'on learnblink' : ''}" title="Press, then hit a key on your MIDI keyboard: that key becomes slot 1">${learning ? '● key…' : '🎹 Learn'}</button><span class="notein ${lastIn ? 'k-' + lastIn.kind : ''}" title="${esc(noteInTitle())}">${esc(noteInText())}</span>` : ''}
      <span class="status${status.err ? ' err' : ''}" title="${esc(status.text)}" style="max-width:200px">${esc(status.text)}</span></div>
    <div class="fpads">${padsHtml}</div>
    <div class="fdeg" title="Scale chords: click to hear">${deg.map(ch => chip(ch, {showOut: false})).join('')}</div>`;
}

/* ---------------------------------------------------------- melody / arp view */
const getPath = (o, p) => p.split('.').reduce((a, k) => a[k], o);
function setPath(o, p, v) { const ks = p.split('.'), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; }
const parseVal = v => v === 'true' ? true : v === 'false' ? false : (v !== '' && !isNaN(+v) && !/^1\/\d/.test(v)) ? +v : v;
function melChanged() { render(); save(); refreshPlay(); if (S.keysPlay !== 'chord') sendPads(); }
function mseg(k, opts, dflt) { const cur = getPath(S.M, k) == null ? dflt : getPath(S.M, k); return `<span class="seg">${opts.map(([v, l]) => `<button data-act="mset" data-k="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</span>`; }
function mslider(k, label) { const v = Math.round(getPath(S.M, k) * 100); return `<span class="lbl">${label}</span><span class="row"><input type="range" min="0" max="100" value="${v}" data-act="mrange" data-k="${k}"><span class="rv">${v}%</span></span>`; }
function mstep(k, fmt, range, step) { step = step || 1; return `<span class="stepper"><button data-act="mstep" data-k="${k}" data-v="${-step}" data-r="${range}">‹</button><span>${esc(fmt(getPath(S.M, k)))}</span><button data-act="mstep" data-k="${k}" data-v="${step}" data-r="${range}">›</button></span>`; }
function melScaleRow() {
  const cur = S.M.mel.scale || '', ms = ML.melScale(key(), S.M.mel), nm = ms && ML.MEL_SCALES.find(x => x[0] === ms.id)[1].toLowerCase();
  const k = key(), iv = ms && E.SCALE_BY_ID[ms.id === 'minblues' ? 'blues' : ms.id].iv;   // spelled as the section spells its notes (same tonic name)
  return `<span class="lbl" title="The scale the melody uses. The chords keep the section's scale">Scale</span><select data-act="mselect" data-k="mel.scale" title="The scale the melody uses. The chords keep the section's scale">${ML.MEL_SCALES.map(([v, l]) => `<option value="${v}"${(ms ? cur : '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
      ${ms ? `<span></span><span class="melscale" style="color:var(--tx3);font-size:11px">${esc(E.noteName(k.root, k) + ' ' + nm + ': ' + iv.map(i => E.noteName(k.root + i, k)).join(' '))}</span>` : ''}`;
}
// choosing a lead sets the range, scale and phrase it needs; leaving it brings back what was there, where nobody changed it since
function renderMelody() {
  const M = S.M, arp = M.mode === 'arp';
  const common = `<div class="card"><h5>Generator</h5><div class="row">${mseg('mode', [['melody', '♪ Melody'], ['arp', '⋰ Arpeggio']])}
      <button data-act="mregen" class="on" style="margin-left:auto">🎲 New ${arp ? 'variation' : 'melody'}</button></div>
      <div class="row" style="color:var(--tx3)">Seed ${mstep('seed', x => x, '1,999999999')}<span>Same seed + same chords = same result.</span></div></div>`;
  const mGrid = gridOn('mel'), mStraight = mGrid ? gridOf('mel').g === '16' : !(METER() === '4/4' && M.mel.feel === 'triplet');
  const mKind = mGrid ? null : ML.melKind(M.mel.style), mFig = !!mKind && mKind.copy === 'figure';   // a repeating figure on the chord's notes: these settings have nothing to do there
  const melCtl = `<div class="card"><h5>Rhythm</h5><div class="kv">
      <span class="lbl" title="Generated: ChordWorks writes the rhythm. Grid: you tap when the notes play, ChordWorks picks the pitches">Source</span>${gridSrcSeg('mel')}
      ${mGrid ? `<span></span><span style="color:var(--tx3);font-size:11px">The grid on the right is the rhythm. The pitches follow the chords and the Pitch settings.</span>` : `<span class="lbl" title="Plain: only how the rhythm moves">Plain</span>${mseg('mel.style', ML.MEL_STYLES)}
      <span class="lbl" title="A kind of music: its own rhythms, phrases and way of moving">Style</span><div class="bstyles melkinds">${ML.MEL_KINDS.map(k => `<button data-act="mset" data-k="mel.style" data-v="${k.id}" class="${M.mel.style === k.id ? 'on' : ''}" title="${esc(k.hint)}">${esc(k.name)}</button>`).join('')}</div>
      ${mKind ? `<span></span><span class="melhint" style="color:var(--tx3);font-size:11px">${esc(mKind.hint)}.</span>` : ''}
      ${METER() === '4/4' ? `<span class="lbl">Feel</span>${mseg('mel.feel', [['straight', 'Straight 16ths'], ['triplet', 'Triplets / shuffle']])}` : `<span class="lbl">Feel</span><span style="color:var(--tx3)">${METER()} grid (from the time signature)</span>`}
      ${mslider('mel.density', 'Density')}${mFig ? '' : mslider('mel.rests', 'Rests')}`}
      ${RH.meterOf(METER()).beat === 1 && mStraight ? (S.R.lockGroove ? `<span class="lbl">Swing</span><span style="color:var(--tx3)">locked to ▦ Rhythm (${Math.round((S.R.swing || 0) * 100)}%)</span>` : mslider('mel.swing', 'Swing')) : ''}
      ${mGrid ? '' : `<span class="lbl">Pickups</span>${mseg('mel.pickup', [[0, 'Off'], [1, '1 note'], [2, 'Run']])}`}
      ${mFig && !M.mel.pickup ? '' : `<span class="lbl"${mFig ? ' title="Where the pickups go: before every phrase"' : ''}>Phrase</span>${mseg('mel.phrase', [[1, '1 bar'], [2, '2 bars'], [4, '4 bars']])}`}
      ${mFig ? '' : mslider('mel.repeat', 'Motif repeat')}
    </div></div>
    <div class="card"><h5>Pitch</h5><div class="kv">
      ${melScaleRow()}
      ${mFig ? '' : `<span class="lbl">Contour</span>${mseg('mel.contour', ML.CONTOURS)}`}
      <span class="lbl">Range</span><span class="row">${mstep('mel.low', liveNoteName, '24,108')}<span>to</span>${mstep('mel.high', liveNoteName, '24,108')}</span>
      ${mFig ? '' : mslider('mel.chordTone', 'Chord tones') + mslider('mel.leap', 'Leaps')}${mslider('mel.human', 'Humanize')}
    </div></div>`;
  const a = M.arp;
  const arpCtl = `<div class="card"><h5>Pattern</h5><div class="kv">
      <span class="lbl">Order</span><select data-act="mselect" data-k="arp.pattern">${ML.ARP_PATTERNS.map(([v, l]) => `<option value="${v}"${a.pattern === v ? ' selected' : ''}>${l}</option>`).join('')}<optgroup label="Guitar picking">${ML.GTR_PICKS.map(([v, l]) => `<option value="${v}"${a.pattern === v ? ' selected' : ''}>${l}</option>`).join('')}</optgroup></select>
      ${PICK() ? pickRows() : `<span class="lbl">Notes from</span>${mseg('arp.source', [['voicing', 'Voicing'], ['bass', 'Voicing + bass'], ['tones', 'Chord tones']])}
      <span class="lbl">Octaves</span>${mseg('arp.octaves', [[1, '1'], [2, '2'], [3, '3'], [4, '4']])}
      <span class="lbl">Register</span>${mstep('arp.oct', x => (x > 0 ? '+' : '') + x + ' oct', '-3,3')}
      <span class="lbl">Restart</span><span><button data-act="mtoggle" data-k="arp.restart" class="${a.restart ? 'on' : ''}">${a.restart ? 'Each chord' : 'Continuous'}</button></span>`}
    </div>${PICK() ? pickNote() : ML.gtrPick(a.pattern) ? '<div class="gnote">Guitar picking needs Steps: Every step. With Euclidean or the step sequencer this pattern plays as Up.</div>' : ''}</div>
    <div class="card"><h5>Rhythm</h5><div class="kv">
      <span class="lbl">Rate</span>${mseg('arp.rate', ML.RATES.map(([r]) => [r, r]))}
      <span class="lbl">Steps</span>${mseg('arp.rhythm', [['straight', 'Every step'], ['euclid', 'Euclidean'], ['steps', 'Step sequencer']])}
      ${a.rhythm === 'euclid' ? `<span class="lbl">Hits / steps</span><span class="row">${mstep('arp.eHits', x => x + ' hits', '1,32')}${mstep('arp.eSteps', x => 'of ' + x, '2,32')}${mstep('arp.eRot', x => 'rot ' + x, '-16,16')}</span>
        <span></span><span class="eu">${ML.euclid(Math.min(a.eHits, a.eSteps), a.eSteps, a.eRot).map(h => `<i class="${h ? 'h' : ''}"></i>`).join('')}</span>` : ''}
      ${mslider('arp.gate', 'Gate')}${S.R.lockGroove ? `<span class="lbl">Swing</span><span style="color:var(--tx3)">locked to ▦ Rhythm (${RH.meterOf(METER()).beat === 1 && !/T/.test(M.arp.rate) ? Math.round((S.R.swing || 0) * 100) + '%' : 'no swing at this rate / meter'})</span>` : mslider('arp.swing', 'Swing')}${mslider('arp.human', 'Humanize')}
      <span class="lbl">Accent</span><span><button data-act="mtoggle" data-k="arp.accent" class="${a.accent ? 'on' : ''}">${a.accent ? 'On beats' : 'Off'}</button></span>
    </div></div>`;
  return `<section class="melpanel">${common}${arp ? arpCtl + (a.rhythm === 'steps' ? renderStepSeq() : '') : melCtl}
      <div style="color:var(--tx3);font-size:11px">Follows the progression below. Edit chords and the ${arp ? 'arp' : 'melody'} updates. ${MAX ? 'With "play: arp" (next to Keys in the header) MIDI keys play this arp live.' : ''}</div></section>
    <section class="roll${!arp && mGrid ? ' hasgrid' : ''}">${arp ? '' : melBarStrip()}${!arp && mGrid ? renderGridCard('mel') : ''}${pianoRoll()}</section>`;
}
/* ---------------------------------------------------------- bass view */
// bass settings of this section: defaults filled in place (the same object, so locks written into it stay)
const BG = () => { if (!S.R.bassGen || typeof S.R.bassGen !== 'object') S.R.bassGen = Object.assign({}, RH.BASS_DEFAULTS); const g = S.R.bassGen;
  for (const k in RH.BASS_DEFAULTS) if (!(k in g)) g[k] = RH.BASS_DEFAULTS[k]; return g; };
// the kind of bass: a line (the styles, the grid; the start), or a bass guitar player (bassGen.kind 'player', see bassPlayerEvents). Its fields are stored only once it is chosen
const bPlayer = () => { const b = S.R.bassGen; return !!(b && b.kind === 'player'); };
const WAY_NAMES = {lock: () => 'locks with the ' + (GUITAR() ? 'riff' : 'chords'), fat: x => ({bar: 'fat, long notes', half: 'fat half notes', beat: 'fat, on the beat', '8th': 'fat 8ths'})[x.pulse] || 'fat, one note a chord', groove: () => 'its own groove', riff: () => 'its own riff'};
function playerCard(B) {
  const plan = []; if (S.prog.length) bassRaw(B.seed, false, plan); const f = plan[0], ph = plan.slice(1).reduce((a, x) => { const q = a[a.length - 1]; if (q && q.way === x.way) q.to = x.to; else a.push(Object.assign({}, x)); return a; }, []);
  const seg = (k, l, v) => `<span class="seg">${l.map(([id, n, tip]) => `<button data-act="bplay" data-k="${k}" data-v="${id}" class="${v === id ? 'on' : ''}" title="${esc(tip)}">${esc(n)}</button>`).join('')}</span>`;
  let play = RH.BASS_PLAYS.some(x => x[0] === B.play) ? B.play : 'auto', feel = RH.BASS_FEELS.some(x => x.id === B.feel) ? B.feel : 'auto', w = GUITAR() ? 'riff' : 'chords', name = f && RH.BASS_FEELS.find(x => x.id === f.feel).name;
  const mine = bfMine(), idle = B.mine && !mine; if (mine) { feel = play = ''; }
  return `<div class="card"><h5>Player</h5><div class="kv">
      <span class="lbl" title="How the bass player plays">Plays</span>${seg('play', [['auto', 'Auto', 'Listens to the ' + w + ' and decides for every four bars'], ['lock', 'Lock with the ' + w, 'The same rhythm as the ' + w], ['fat', 'Fat and long', 'Roots that hold or pulse, whatever the other part mutes or leaves out'], ['groove', 'Groove around it', 'A pattern of its own'], ['riff', 'Own riff', 'The bass leads: a riff of its own that moves with the chords, whatever the other part plays']], play)}
      ${play === 'riff' && RH.bassRiffMeter(METER()) ? `<span class="lbl" title="How far the riff moves from the root">Riff notes</span>${seg('move', [['root', 'Roots', 'Roots and octaves'], ['chord', 'Chord notes', 'Only the notes of the chord'], ['auto', 'In the key', 'Steps of the key too']], ['root', 'chord'].includes(B.move) ? B.move : 'auto')}` : ''}
      <span class="lbl" title="What kind of bass player">Feel</span>${seg('feel', [['auto', 'Auto', 'From the guitar style, the piano style or the chord rhythm']].concat(RH.BASS_FEELS.map(x => [x.id, x.name, x.name + ' bass player'])), feel)}
      ${f && RH.BASS_FEELS.find(x => x.id === f.feel).slap ? `<span class="lbl" title="Thumb slaps and popped octaves, played with the technique of a bass plugin that has it (Bass sound)">Slap</span>${seg('slap', [['off', 'Off', 'Fingers only'], ['auto', 'Some', 'Some phrases are slapped, the others played with the fingers'], ['all', 'All', 'Slapped all through']], ['off', 'all'].includes(B.slap) ? B.slap : 'auto')}` : ''}</div>
      ${mine ? '<div style="color:var(--tx3);font-size:11px;margin-top:6px">Your own riff plays. Choosing how the player plays, or its feel, brings the player back and keeps your riff.</div>' : idle ? '<div style="color:var(--tx3);font-size:11px;margin-top:6px">In this time signature you have no riff yet, so the player plays. Press My riff to start one.</div>' : B.play === 'riff' && !RH.bassRiffMeter(METER()) ? '<div style="color:var(--tx3);font-size:11px;margin-top:6px">The player makes riffs in 4/4 and 3/4. In this time signature it plays a groove, which you can turn into a riff of your own with My riff.</div>' : ''}
      ${f ? `<div style="color:var(--tx3);font-size:11px;margin-top:6px">${f.from ? `Feel: ${esc(name)}, from ${esc(f.from)}. ` : ''}Now: ${ph.map(x => (ph.length > 1 ? (x.to - x.from > 1 ? 'bars ' + (x.from + 1) + '–' + x.to : 'bar ' + (x.from + 1)) + ' ' : '') + WAY_NAMES[x.way](x)).join(' · ')}.${f.slaps.length ? (BP().keys && BP().keys[4] ? ` Slapped: ${f.slaps.map(([a, z]) => z - a > 1 ? 'bars ' + (a + 1) + '–' + z : 'bar ' + (a + 1)).join(', ')}.` : BP().keys ? ` ${BP().name} plays the slapped notes as ordinary ones.` : ' You hear the slap when Bass sound is EZbass, DjinnBass 2, NocturnalBass or OmniBass; other sounds play ordinary notes.') : ''}</div>` : ''}</div>`;
}
/* A bass player tunes down with the guitar: under a six-string in a lower tuning, a Range that still starts at the usual low E goes down to the octave below the guitar's lowest string. Your own Range stays (own: a low E you set yourself) */
const lowSix = () => { const p = GP(), n = Math.min(...RH.G.OPEN(p.tuning)); return bPlayer() && gtrOn() && !RH.G.DEEP(p.tuning).length && n < 40 ? n - 12 : null; };
const bTuned = B => { const to = lowSix(); return to != null && B.low === 28 && B.high >= 28 && !B.own ? Object.assign({}, B, {low: to}) : B; };
/* the bass guitar under a guitar with a 7th or 8th string: how far down its Range should go. Seven strings: to the octave below the lowest string (a five-string bass), so it stays an octave under the whole riff.
   Eight: that octave is below any bass; from low E the two play the same notes */
const bassLowTo = () => { if (lowSix() != null) return lowSix(); const p = GP(), deep = RH.G.DEEP(p.tuning), b = BP(); const want = Math.min(...deep) - 12, floor = b.tru ? b.lo - b.up : 0; return bPlayer() && gtrOn() && deep.length && (b.tru && floor - want <= 4 || deep.length === 1) ? Math.max(want, floor) : null; };   // (As written, under eight strings, it cannot get near that octave: there the old line stands)
   // (SubMission Audio's basses reach that low, measured: an octave below an eight-string guitar too)
// what the owner of one of them sets as Bass Tuning in the plugin, by its own preset names, so its low string is the guitar's
const TRU_TUNE = {'7b': 'B Standard', '7a': 'Drop A', '8fs': '-2 1/2 Step (F# B E A D)', '8e': 'Drop E'};
function bassLowNote(B) {
  const p = GP(), deep = RH.G.DEEP(p.tuning), to = bassLowTo(), low = Math.min(B.low, B.high), w = t => `<div class="blow" style="color:var(--tx3);font-size:11px;margin-top:6px">${t}</div>`; if (!bPlayer() || !gtrOn()) return '';
  if (lowSix() != null) { const t = esc((RH.G.TUNINGS.find(x => x[0] === p.tuning) || [])[1]); return low <= to ? w(`The guitar is in ${t}, so the bass is tuned down with it: it plays down to ${liveNoteName(low)} and can stay an octave below.`)
    : w(`The guitar is in ${t}: its lowest notes go below this Range, and the bass plays those an octave higher. <button data-act="blow" title="Sets the lower end of Range for this section">Range down to ${liveNoteName(to)}</button>`); }
  if (!deep.length) return '';
  if (to == null) return low > Math.min(...deep) && low > 28 ? w(`The guitar's low strings go below this Range: the bass plays those notes an octave higher. With Range down to ${liveNoteName(28)} the two play the same notes down there.`) : w('The guitar\'s eighth string is as low as a bass goes: down there the two play the same notes.');
  const bot = Math.min(...deep), all = to === bot - 12, g = deep.length > 1 ? 'eight-string' : 'seven-string', tune = BP().tru && TRU_TUNE[p.tuning] ? ` In ${BP().name}, choose Bass Tuning → Preset → <b>${esc(TRU_TUNE[p.tuning])}</b> (behind its ⚙), so these notes lie on its lowest string.` : '';
  return low <= to ? w((all ? `The bass can play an octave below the ${g} guitar all the way down.` : `The bass can play an octave below the ${g} guitar down to ${liveNoteName(to)}. Only the guitar\'s very lowest notes meet it.`) + tune)
    : w(`${low > bot ? `The ${g} guitar goes below this Range: the bass plays its lowest notes an octave higher.` : `The ${g} guitar goes as low as the bass: its lowest notes are the same.`} ${BP().tru ? BP().name : `A five-string bass${to < 23 ? ', tuned down to A,' : ''}`} can stay an octave below${all ? '' : ' nearly all the way'}. <button data-act="blow" title="Sets the lower end of Range for this section. Your bass sound has to reach that low${BP().tru ? `: ${BP().name} does` : ': EZbass does'}">Range down to ${liveNoteName(to)}</button>`);
}
// the card's text for SubMission Audio's basses, with a way out for an owner who moved the plugin an octave
const truNote = () => { const p = BP(), n = p.name; return `<div class="row" style="margin-top:6px"><span class="lbl" title="${n} sounds an octave lower than it is written, so the notes go an octave up. As written is for a plugin you moved an octave yourself">Octave</span><span class="seg">${[['up', 'Up'], ['written', 'As written']].map(([v, l]) => `<button data-act="bsoct" data-v="${v}" class="${(p.up ? 'up' : 'written') === v ? 'on' : ''}">${l}</button>`).join('')}</span></div>
      <div style="color:var(--tx3);font-size:11px;margin-top:6px">${bassSplit() ? `${VST ? 'The bass channel' : 'The bass Part'} sends ${n} its notes and its key switches (very low notes that choose the technique).` : `<b style="color:var(--acc)">${n} needs the bass on its own track:</b> ⇶ Outputs → Split, with a ChordWorks Part (Bass) before it. On a shared track the bass stays as it is; “bass only” clips, separate tracks and .mid are already written for ${n}.`} Keep its key switches as they come.</div>`; };
const BASS_HINT = {root: 'a root on every beat', rock8: 'driving root 8ths', root5: 'root and fifth, country / pop', octave: 'root–octave 8ths, disco / dance',
  walk: 'stepwise quarter notes leading into each chord, jazz / blues', groove: 'syncopated pop bass with approach notes', funk: '16ths, octave pops and ghost notes',
  reggae: 'one-drop: the downbeat is left open', tumbao: 'Latin: 5th on the and of 2, the next chord\'s root anticipated on 4', pedal: 'one long note, a pickup into the next chord', arp: 'chord tones up and down in 8ths',
  sub808: 'long, deep notes with space between them: for an 808 or a sub sound', boombap: 'short and lazy around the kick; a little Swing in ▦ Rhythm suits it', deephouse: 'mostly between the beats, with octaves: room for the kick',
  techno: 'rolling 16ths on one note around the kick', trance: 'driving off-beats, sometimes doubled or with the octave', dnb: 'long notes over two bars: for a Reese or a deep sub at 170 and up', garage2: 'skipping and syncopated; try some Swing in ▦ Rhythm'};
function renderBass() {
  const B = BG(), on = S.R.bass === 'gen', grid = gridOn('bass'), pl = bPlayer(), mine = bfMine();
  const bsl = (k, label, tip) => { const v = Math.round((B[k] || 0) * 100); return `<span class="lbl" title="${esc(tip)}">${label}</span><span class="row"><input type="range" min="0" max="100" value="${v}" data-act="brange" data-k="${k}"><span class="rv">${v}%</span></span>`; };
  const bst = (k, d) => `<span class="stepper"><button data-act="bstep" data-k="${k}" data-v="${-d}">‹</button><span>${k === 'seed' ? esc(B[k]) : liveNoteName(bTuned(B)[k])}</span><button data-act="bstep" data-k="${k}" data-v="${d}">›</button></span>`;
  return `<section class="melpanel">
    <div class="card"><h5>Bass</h5><div class="row"><span class="seg">${[['line', 'Bass line', 'Styles and the rhythm grid: for synths and every other bass'], ['player', 'Bass guitar', 'A bass player who listens to the guitar or the chords and decides how to play']].map(([v, l, tip]) => `<button data-act="bkind" data-v="${v}" class="${(v === 'player') === pl ? 'on' : ''}" title="${tip}">${l}</button>`).join('')}</span></div><div class="row">
      <button data-act="bon" class="${on ? 'on' : ''}" title="Use the generated bass line instead of the chord's bass note">${on ? 'On' : 'Off'}</button>
      <button data-act="bregen" class="on" style="margin-left:auto" ${on && !bfMine() ? '' : 'disabled'}${bfMine() ? ' title="Your own riff plays: 🎲 never changes it"' : ''}>🎲 New bass</button></div>
      <div class="row" style="color:var(--tx3)">Seed ${bst('seed', 1)}<span>Same seed + same chords = same line.</span></div>
      ${pl ? '' : `<div class="row"><span class="lbl" title="Generated: a bass style writes the rhythm. Grid: you tap when the bass plays, ChordWorks picks the notes from the chords">Rhythm</span>${gridSrcSeg('bass')}</div>`}</div>
    ${pl ? playerCard(B) : grid ? `<div class="card"><h5>Rhythm grid</h5><div style="color:var(--tx3);font-size:11px">The grid on the right says when the bass plays. Each step's Note says what it plays, worked out from the chord under it: Auto, Root, 5th, Octave, 3rd or Approach (leads into the next chord). 🎲 New bass changes the Auto steps only.</div></div>` : `<div class="card"><h5>Style</h5>
      ${[['', RH.BASS_STYLES], ['Electronic and hip-hop', RH.BASS_SYNTHS.map(x => [x.id, x.name])]].map(([t, l]) => (t ? `<div class="lbl" style="margin:6px 0 4px">${t}</div>` : '') + `<div class="bstyles">${l.map(([id, n]) => `<button data-act="bstyle" data-v="${id}" class="${B.style === id ? 'on' : ''}" title="${esc(BASS_HINT[id] || '')}">${esc(n)}</button>`).join('')}</div>`).join('')}
      <div style="color:var(--tx3);font-size:11px;margin-top:6px">${esc(BASS_HINT[B.style] || '')}</div></div>`}
    <div class="card"><h5>Shape${grid ? ' <span style="font-weight:400;text-transform:none;letter-spacing:0">· Auto steps</span>' : ''}</h5><div class="kv">
      ${mine ? '' : `${grid ? '' : bsl('density', 'Density', pl && B.play === 'riff' ? 'simpler or busier riffs' : pl ? 'simpler or busier: low is one note a chord, or only the riff\'s big strokes' : 'fewer or more notes')}
      ${bsl('approach', 'Approach', grid ? 'how often an Auto step right before a chord change leads into the next chord' : 'notes leading into the next chord (chromatic or scale step)')}
      ${pl && (B.play === 'riff' && RH.bassRiffMeter(METER()) || RH.bassFeel(Object.assign({}, S.R, {meter: METER()})).row.tpl === 'walk') ? '' : bsl('oct', 'Octave jumps',   // (a walking line goes where it leads: it has no octave pops)
       grid ? 'how often an Auto step off the beat jumps an octave' : pl ? 'octave pops, when it grooves' : 'occasional octave pops')}
      ${grid ? '' : bsl('ghost', 'Ghost notes', pl ? 'soft short notes, when it grooves' : 'short muted repeats a 16th later')}
`}      ${bsl('gate', 'Gate', 'staccato ↔ legato')}
      <span class="lbl">Range</span><span class="row">${bst('low', 1)}<span>to</span>${bst('high', 1)}</span>
      ${grid || pl ? '' : `<span class="lbl" title="Put the bass notes where the ${GUITAR() ? 'guitar (🎸 Guitar) or the chords hit' : 'chord rhythm hits (▦ Rhythm pattern)'} instead of the style's own rhythm">Rhythm</span><span class="row"><span class="seg">${[['0', "Style's own", !B.follow]].concat(GUITAR() ? [['1', 'Follow the guitar', B.follow && !bassWithChords()]].concat(chordsToo() ? [['2', 'Follow the chords', bassWithChords()]] : []) : [['1', 'Follow chord rhythm', B.follow]]).map(([v, l, x]) => `<button data-act="bfollow" data-v="${v}" class="${x ? 'on' : ''}">${l}</button>`).join('')}</span></span>`}
    </div>${pl ? bassLowNote(bTuned(B)) : ''}</div>
    <div class="card"><h5>Bass sound <span style="font-weight:400;text-transform:none;letter-spacing:0">· the whole song</span></h5><div class="row"><span class="seg">${RH.G.BASS.PLUGS.map(x => `<button data-act="bsound" data-v="${x.id}" class="${BP().id === x.id ? 'on' : ''}" title="${x.tru ? 'Notes and key switches for SubMission Audio ' + x.name : x.oct ? 'Notes are sent the way Toontrack EZbass wants them' : 'Synths and every other bass: the notes as they are'}">${x.name}</button>`).join('')}</span></div>
      ${BP().tru ? truNote() : BP().oct ? `<div style="color:var(--tx3);font-size:11px;margin-top:6px">${bassSplit() ? (VST ? 'The bass channel' : 'The bass Part') + ' sends notes an octave up: EZbass sounds an octave lower than it is written, and its lowest keys are switches, not notes. No two notes overlap, so there are no hammer-ons by accident.' : '<b style="color:var(--acc)">EZbass needs the bass on its own track:</b> ⇶ Outputs → Split, with a ChordWorks Part (Bass) before EZbass. On a shared track the bass stays as it is; “bass only” clips, separate tracks and .mid are already written for EZbass.'}</div>` : ''}</div>
    <div style="color:var(--tx3);font-size:11px">Swing and Push come from the ▦ Rhythm view. ${VST ? 'The bass goes out on MIDI channel 2 (⇶ Outputs).' : 'With ⇶ Outputs → Split, the bass plays on a ChordWorks Part (Bass) track.'} Turn on the Bass toggle to hear it.</div>
  </section>
  <section class="roll${grid ? ' hasgrid' : ''}${bfHere() ? ' hasriff' : ''}">${bfMine() ? '' : bassBarStrip()}${grid ? renderGridCard('bass') : ''}${bfHere() ? bassRiffCard() : ''}${pianoRoll()}</section>`;
}

/* ---------------------------------------------------------- rhythm grid (bass and melody)
   kind 'bass' → this section's S.R.bassGen, 'mel' → S.M.mel. Fields: rsrc 'gen' | 'grid', grid {g, s, n} (see melody.js).
   The engine reads the grid through SG.norm(), so whatever is stored plays; the page writes it back normalised on every edit. */
const SG = ML.SG;
const gridHost = kind => (kind === 'bass' ? BG() : S.M.mel);
const gridOn = kind => gridHost(kind).rsrc === 'grid' && !(kind === 'bass' && bPlayer());
const gridOf = kind => SG.norm(gridHost(kind).grid, METER(), kind);
const GRID_NAMES = {'16': '16ths', '8T': '8th triplets', '16T': '16th triplets'};
const gridSrcSeg = kind => `<span class="seg">${[['gen', 'Generated'], ['grid', 'Grid']].map(([v, l]) => `<button data-act="gsrc" data-kind="${kind}" data-v="${v}" class="${(gridOn(kind) ? 'grid' : 'gen') === v ? 'on' : ''}">${l}</button>`).join('')}</span>`;
function gridChanged(kind) { if (kind === 'bass') rhChanged(); else melChanged(); }
// every grid edit is one undo step (the melody's settings ride along in the snapshot)
function setGrid(kind, g, msg) { commit(kind !== 'bass'); gridHost(kind).grid = SG.out(SG.norm(g, METER(), kind), kind); gridChanged(kind); if (msg) setStatus(msg); }
const GS_CYCLE = {'.': 'x', x: 'X', X: '-', '-': '.'};
const gsNext = (kind, lane, i, mod) => { const G = gridOf(kind);
  i = Math.max(0, Math.min(G.s.length - 1, i | 0));
  if (lane === 'n') return G.n ? SG.ROLES[(SG.ROLES.indexOf(G.n[i]) + 1) % SG.ROLES.length] : null;
  const c = G.s[i]; return mod === 'tie' ? (c === '-' ? '.' : '-') : mod === 'acc' ? (c === 'X' ? 'x' : 'X') : GS_CYCLE[c] || 'x'; };
function renderGridCard(kind) {
  const G = gridOf(kind), L = G.s.length, bass = kind === 'bass', pul = new Set(G.pulses);
  const cls = i => `${pul.has(i % G.N) ? ' beat' : ''}${i % G.N === 0 ? ' bar' : ''}`;
  const play = G.s.split('').map((c, i) => `<button data-act="gcell" data-kind="${kind}" data-k="s" data-i="${i}" class="sq gs s${cls(i)}${c === 'X' ? ' a' : c === 'x' ? ' h' : c === '-' ? ' t' : ''}" title="step ${i + 1}">${c === 'X' ? '●' : c === 'x' ? '•' : c === '-' ? '—' : ''}</button>`).join('');
  const note = bass ? G.s.split('').map((c, i) => { const r = G.n[i], hit = c === 'x' || c === 'X';
    return `<button data-act="gcell" data-kind="${kind}" data-k="n" data-i="${i}" class="sq gs n${cls(i)}${hit ? '' : ' off'}${r !== 'a' ? ' fixed' : ''}" title="step ${i + 1} · ${SG.ROLE_NAMES[r]}">${hit ? (r === 'a' ? '·' : r === 'A' ? '↗' : r) : ''}</button>`; }).join('') : '';
  const lane = (label, tip, cells) => `<div class="sqlane"><span class="lbl" title="${esc(tip)}">${label}</span><div class="sqcells" style="grid-template-columns:repeat(${L},1fr)">${cells}</div></div>`;
  return `<div class="card sqcard gscard" data-gkind="${kind}">
    <div class="row" style="flex-wrap:wrap;gap:6px"><h5 style="margin-right:auto">Rhythm grid <span style="color:var(--tx3);font-weight:400;text-transform:none;letter-spacing:0">· ${L} steps of ${GRID_NAMES[G.g]}, ${G.bars} bar${G.bars > 1 ? 's' : ''} of ${METER()}, looping</span></h5>
      <select data-act="gpreset" data-kind="${kind}" title="Load a preset rhythm"><option value="">Presets…</option>${SG.presets(kind).map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join('')}<option value="chord">From chord rhythm (▦ Rhythm)</option></select>
      ${METER() === '4/4' ? `<span class="seg" title="Step size">${Object.entries(GRID_NAMES).map(([v, l]) => `<button data-act="ggrid" data-kind="${kind}" data-v="${v}" class="${G.g === v ? 'on' : ''}">${l}</button>`).join('')}</span>` : ''}
      <span class="seg">${[[1, '1 bar'], [2, '2 bars']].map(([v, l]) => `<button data-act="gbars" data-kind="${kind}" data-v="${v}" class="${G.bars === v ? 'on' : ''}">${l}</button>`).join('')}</span>
      <span class="gstools"><button data-act="gshift" data-kind="${kind}" data-v="-1" title="Shift one step left">◀</button><button data-act="gshift" data-kind="${kind}" data-v="1" title="Shift one step right">▶</button>
      <button data-act="gmutate" data-kind="${kind}" class="on" title="Change 2–3 steps a little">🎲 Mutate</button><button data-act="gclear" data-kind="${kind}" title="Empty the grid">Clear</button></span>
    </div>
    ${lane('Play', 'click: hit → accent → tie (holds the note before it) → rest · drag to paint · Shift+click: tie · Alt+click: accent', play)}
    ${bass ? lane('Note', 'click: Auto → Root → 5th → Octave → 3rd → Approach (↗ leads into the next chord)', note) : ''}
    <div class="gshint">${G.s.includes('x') || G.s.includes('X') ? '' : '<b style="color:var(--acc)">The grid is empty: click steps or pick a preset. </b>'}Click a step: • hit → ● accent → — tie → rest · drag to paint · Shift+click tie · Alt+click accent${bass ? ' · Note: · Auto, R, 5, 8 octave, 3, ↗ approach' : ''}</div>
  </div>`;
}

/* ---------------------------------------------------------- melody bar locks */
const melBars = () => Math.ceil(ML.slotStarts(S.prog).total / BAR() - 1e-9);
// the chords under a bar (to notice when a locked bar's harmony changed)
function barSig(b) { const B = BAR(), st = ML.slotStarts(S.prog).starts;
  return S.prog.map((sl, i) => st[i] < (b + 1) * B - 1e-6 && st[i] + sl.beats > b * B + 1e-6 ? E.chordKey(sl.ch) + '@' + (st[i] - b * B) : null).filter(Boolean).join(' '); }
const lockStale = (b, T) => { T = T || S.M.mel; const sg = T.lockSig; return !!(T.locks && T.locks[b] && sg && sg[b] != null && sg[b] !== barSig(b)); };
function setLock(b, notes, T) { const M = T || S.M.mel; M.locks = Object.assign({}, M.locks); M.lockSig = Object.assign({}, M.lockSig);
  if (notes) { M.locks[b] = notes; M.lockSig[b] = barSig(b); } else { delete M.locks[b]; delete M.lockSig[b]; } }
// move a locked bar's notes onto the current chords: on-beat notes to the nearest chord tone, others to the nearest usable scale tone
function refitBar(b, T) {
  T = T || S.M.mel; const lead = LEAD_KEYS.some(k => T === S.R[k]), isBass = T !== S.M.mel && !lead;
  const B = BAR(), st = ML.slotStarts(S.prog).starts, notes = (T.locks || {})[b]; if (!notes) return;
  const near = (p, ok) => { for (let d = 0; d < 12; d++) for (const q of [p - d, p + d]) if (ok(((q % 12) + 12) % 12)) return q; return p; };
  setLock(b, notes.map(e => {
    const t = b * B + e[0]; let i = 0; while (i + 1 < st.length && st[i + 1] <= t + 1e-6) i++;
    const sl = S.prog[i]; if (!sl) return e;
    const all = E.chordPcs(sl.ch), ms = isBass ? null : ML.melScale(slotKey(i), lead ? leadMel(T) : T), inMel = ms ? all.filter(pc => ms.pcs.has(pc)) : [];
    const own = inMel.length > 0, cs = new Set(own ? inMel : all), sc = new Set(own ? [...ms.pcs].filter(pc => !ms.blue.has(pc) && !all.includes(E.mod12(pc + 1))) : E.scalePcs(slotKey(i)));
    const onBeat = Math.abs(e[0] - Math.round(e[0])) < 1e-6, onChange = Math.abs(t - st[i]) < 1e-6;
    const sc0 = sch(sl), root = sc0.bass != null ? sc0.bass : sc0.root;
    const p = isBass && onChange ? near(e[2], pc => pc === E.mod12(root)) : onBeat ? near(e[2], pc => cs.has(pc)) : near(e[2], pc => cs.has(pc) || (sc.has(pc) && !all.includes((pc + 11) % 12)));
    return [e[0], e[1], p, e[3]].concat(e.slice(4));
  }), T);
}
// the chord after the end of what's played: the loop start, unless a song pass sets it
const afterChord = () => S.R && S.R._after !== undefined ? S.R._after : (S.loop && S.prog.length ? sch(S.prog[0]) : null);
// the bass as generated, before push and swing (locks store straight positions)
function bassRaw(seed, withLocks, plan) {
  const B = BG(), R = Object.assign({}, S.R, {meter: METER(), _keys: S.prog.map((_, i) => slotKey(i)), _after: afterChord(), push: 0, swing: 0, _push: +S.R.push || 0, _plan: plan,
    bassGen: Object.assign({}, bTuned(B), {seed, locks: withLocks ? B.locks : null}), bass: 'gen'});
  if (bassWithChords()) R.guitar = null; else if (GUITAR()) Object.assign(R, {_gtr: gtrR()}, roomR());   // the hits it follows are those of the part you hear
  return RH.rhythmEvents(SP(), progVoicings(), R, bpmNow(), S.vel, S.M.seed).filter(e => e[4] === 2).map(e => e.slice(0, 4).concat(e[5] > 1 ? [e[5]] : []));   // (a ghost or a dead note stays one in a locked bar)
}
function bassBarStrip() {
  if (!S.prog.length || S.R.bass !== 'gen') return '';
  const B = BG(), n = melBars(), L = B.locks || {}, nl = Object.keys(L).filter(b => +b < n).length;
  return `<div class="barstrip"><span class="lbl" title="Locked bars keep their bass notes when you press 🎲 or change settings">Bars</span>
    <div class="bars">${Array.from({length: n}, (_, b) => `<span class="barcell${L[b] ? ' locked' : ''}${lockStale(b, B) ? ' stale' : ''}"${lockStale(b, B) ? ' title="The chords under this locked bar changed since you locked it"' : ''}><b>${b + 1}</b>
      <button data-act="block" data-v="${b}" title="${L[b] ? 'Unlock bar ' + (b + 1) : 'Lock bar ' + (b + 1) + ': keep these bass notes'}">${L[b] ? '🔒' : '🔓'}</button>
      <button data-act="breroll" data-v="${b}" title="New bass for bar ${b + 1} only (then locked)">🎲</button>${lockStale(b, B) ? `<button data-act="brefit" data-v="${b}" title="Move the locked notes onto the new chords">↻ fit</button>` : ''}</span>`).join('')}</div>
    ${nl ? `<button data-act="bunlock" class="ghost" title="Unlock every bar">Unlock all (${nl})</button>` : ''}</div>`;
}
function melBarStrip() {
  if (!S.prog.length) return '';
  const n = melBars(), L = S.M.mel.locks || {}, nl = Object.keys(L).filter(b => +b < n).length;
  return `<div class="barstrip"><span class="lbl" title="Locked bars keep their notes when you generate a new melody or change its settings">Bars</span>
    <div class="bars">${Array.from({length: n}, (_, b) => `<span class="barcell${L[b] ? ' locked' : ''}${lockStale(b) ? ' stale' : ''}"${lockStale(b) ? ' title="The chords under this locked bar changed since you locked it"' : ''}><b>${b + 1}</b>
      <button data-act="mlock" data-v="${b}" title="${L[b] ? 'Unlock bar ' + (b + 1) : 'Lock bar ' + (b + 1) + ': keep these notes'}">${L[b] ? '🔒' : '🔓'}</button>
      <button data-act="mreroll" data-v="${b}" title="New notes for bar ${b + 1} only (then locked)">🎲</button>${lockStale(b) ? `<button data-act="mrefit" data-v="${b}" title="Move the locked notes onto the new chords">↻ fit</button>` : ''}</span>`).join('')}</div>
    ${nl ? `<button data-act="munlock" class="ghost" title="Unlock every bar">Unlock all (${nl})</button>` : ''}</div>`;
}
// the melody as generated (no swing: locks store straight positions, swing is applied on top)
function melRaw(seed, withLocks) {
  const m = Object.assign({}, S.M.mel, {swing: 0, _raw: true}); if (!withLocks) m.locks = null;
  return ML.melodyEvents(S.prog, progVoicings(), key(), m, seed, S.prog.map((_, i) => slotKey(i)), METER());
}
function barNotes(ev, b) { const B = BAR(); return ev.filter(e => e[0] >= b * B - 1e-6 && e[0] < (b + 1) * B - 1e-6).map(e => [+(e[0] - b * B).toFixed(4), e[1], e[2], e[3]].concat(e[4] > 1 ? [e[4]] : [])); }

/* ---------------------------------------------------------- arp step sequencer */
const SEQ = () => { const a = S.M.arp; if (!Array.isArray(a.steps) || !a.steps.length) a.steps = ML.stepPreset('straight'); return a.steps; };
const LANES = [
  ['on', 'Play', [1, 2, 0], v => v === 1 ? '●' : v === 2 ? '—' : '·', 'click: play → tie (hold the previous note) → rest'],
  ['n', 'Note', ['p', 1, 2, 3, 4, 5, 6, 'c'], v => v === 'p' ? '↗' : v === 'c' ? '♯♯' : String(v), '↗ next note of the Order pattern · 1–6 chord tone from the bottom · ♯♯ whole chord'],
  ['o', 'Octave', [0, 1, 2, -1], v => v ? (v > 0 ? '+' : '') + v : '0', 'octave shift'],
  ['v', 'Velocity', [1, 2, 0], v => v === 2 ? 'A' : v === 0 ? 's' : '·', 'normal → accent → soft'],
  ['x', 'Ratchet', [1, 2, 3, 4], v => v > 1 ? '×' + v : '', 'repeat the note 2–4 times inside the step'],
  ['p', 'Chance', [100, 75, 50, 25], v => v === 100 ? '' : v + '', 'probability the step plays'],
];
function renderStepSeq() {
  const st = SEQ(), L = st.length;
  const lanes = LANES.map(([k, label, , fmt, tip]) => `<div class="sqlane"><span class="lbl" title="${esc(tip)}">${label}</span><div class="sqcells" style="grid-template-columns:repeat(${L},1fr)">${st.map((c, i) => {
    const v = c[k], off = k !== 'on' && c.on !== 1;
    return `<button data-act="sqcell" data-k="${k}" data-i="${i}" class="sq ${k}${i % 4 === 0 ? ' beat' : ''}${off ? ' off' : ''}${k === 'on' ? (v === 1 ? ' play' : v === 2 ? ' tie' : '') : ''}${k === 'v' && v === 2 ? ' acc' : ''}${k === 'x' && v > 1 ? ' rat' : ''}${k === 'p' && v < 100 ? ' prob' : ''}${k === 'n' && v !== 'p' ? ' fixed' : ''}${k === 'o' && v ? ' oct' : ''}" title="step ${i + 1} · ${esc(tip)}">${fmt(v)}</button>`; }).join('')}</div></div>`).join('');
  return `<div class="card sqcard"><h5>Step sequencer <span style="color:var(--tx3);font-weight:400">· ${L} steps of ${S.M.arp.rate}, looping over the chords</span></h5>
    <div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:6px">
      <select data-act="sqpreset" title="Load a preset pattern"><option value="">Presets…</option>${ML.STEP_PRESETS.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join('')}</select>
      <select data-act="sqlen" title="Number of steps">${[4, 6, 8, 12, 16, 24, 32].map(n => `<option value="${n}"${L === n ? ' selected' : ''}>${n} steps</option>`).join('')}</select>
      <button data-act="sqshift" data-v="-1" title="Shift left">◀</button><button data-act="sqshift" data-v="1" title="Shift right">▶</button>
      <button data-act="sqmutate" class="on" title="Change 2–3 steps a little">🎲 Mutate</button><button data-act="sqrandom" title="A new random pattern">Randomize</button><button data-act="sqclear" title="Every step plays the next pattern note">Clear</button>
    </div>
    ${lanes}
    <div style="color:var(--tx3);font-size:11px;margin-top:4px">Order, Notes from, Octaves and Rate above still apply. ↗ steps walk the Order pattern; numbered steps pick a chord tone.</div>
  </div>`;
}
function pianoRoll() {
  if (!S.prog.length) return `<div class="empty" style="padding-top:80px">Build or generate a chord progression first. The ${S.M.mode === 'arp' ? 'arpeggio' : 'melody'} is generated over it.</div>`;
  const ev = buildEvents(), k = key(), v = progVoicings(), gv = S.view === 'guitar', rv = gv || S.view === 'rhythm';
  const lead = gv ? [].concat(...LEAD_KEYS.map(k => (ev[k] ? ev[k].line.map(e => Object.assign(e.slice(), {k})) : []))) : [];
  if (gv) { ev.chords = ev.gtr; if (!ev.gtr.length && !lead.length) return '<div class="empty" style="padding-top:60px">The guitar plays nothing here.</div>'; }   // the guitar alone
  if (harmOn() && S.M.playMel && ev.lineWith && !lineSplit()) ev.line = ev.lineWith;   // draw the arp where it actually plays
  const all = gv ? ev.chords.concat(ev.gtr2 || [], lead) : (rv || S.view === 'bass') && ev.chords.length ? ev.chords : ev.chords.concat(ev.line);   // these views do not draw the line
  let lo = Math.min(...all.map(e => e[2])) - 2, hi = Math.max(...all.map(e => e[2])) + 2;
  const W = ev.total, H = hi - lo + 1, sc = new Set(E.scalePcs(k));
  let s = `<svg class="pr" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`;
  for (let p = lo; p <= hi; p++) { const y = hi - p; s += `<rect x="0" y="${y}" width="${W}" height="1" fill="${[1,3,6,8,10].includes(p % 12) ? '#18191c' : '#1e2023'}"/>`; if (!sc.has(p % 12)) s += `<rect x="0" y="${y}" width="${W}" height="1" fill="#000" opacity=".18"/>`; }
  { const barL = BAR(), gst = E.groupStarts(METER());   // bar lines and beat (group) lines of this section's time signature
    for (let bar = 0; bar * barL <= W + 1e-6; bar++) gst.forEach((g, gi) => { const b = +(bar * barL + g).toFixed(4); if (b <= W + 1e-6) s += `<line x1="${b}" x2="${b}" y1="0" y2="${H}" stroke="${gi === 0 ? '#3a3d44' : '#26282d'}" stroke-width="${gi === 0 ? 0.04 : 0.02}" vector-effect="non-scaling-stroke"/>`; }); }
  const famCol = {maj: '#5aa9ff', min: '#b48cff', dom: '#ff9a4d', dim: '#ff6b7a', aug: '#f2d14b', sus: '#4fd1b5'};
  const slotOf = t => { let i = 0; while (i + 1 < ev.starts.length && ev.starts[i + 1] <= t + 0.13) i++; return i; };
  const chOp = rv ? 0.7 : (harmOn() ? 0.3 : 0.12);
  ev.chords.forEach(e => { const i = slotOf(e[0]); const col = e[4] === 2 && S.R.bass === 'gen' ? '#5fd38d' : RH.G.isTag(e[5]) && !gv && chordsToo() ? '#e8e9ec' : e[5] === 1 ? '#4fd1b5' : famCol[S.prog[i].ch.poly ? 'dom' : E.typeOf(S.prog[i].ch).fam];
    const mute = RH.G.isTag(e[5]) && ['pm', 'pmc', 'dead'].includes(RH.G.untag(e[5]).art) ? 0.55 : 1;
    s += `<rect x="${e[0] + 0.01}" y="${hi - e[2] + 0.08}" width="${Math.max(0.04, e[1] - 0.02)}" height=".84" rx=".12" fill="${col}" opacity="${(chOp * mute * (0.55 + e[3] / 280)).toFixed(2)}"/>`; });
  if (gv && ev.gtr2) ev.gtr2.forEach(e => { if (!ev.chords.some(x => x[2] === e[2] && Math.abs(x[0] - e[0]) < 0.02)) s += `<rect x="${e[0] + 0.01}" y="${hi - e[2] + 0.08}" width="${Math.max(0.04, e[1] - 0.02)}" height=".84" rx=".12" fill="#5fd38d" opacity="${(['pm', 'pmc', 'dead'].includes(RH.G.untag(e[5]).art) ? 0.5 : 0.85)}"/>`; });   // (where both play the same note, the first guitar's shows)
  lead.forEach(e => { s += `<rect x="${e[0]}" y="${hi - e[2] + 0.06}" width="${Math.max(0.05, e[1])}" height=".88" rx=".12" fill="${e.k === 'lead' ? '#ffb547' : '#ff7a59'}" opacity="${leadOn(e.k) ? 0.9 : 0.3}"/>`; });
  if (!rv && S.view !== 'bass') ev.line.forEach(e => { s += `<rect x="${e[0]}" y="${hi - e[2] + 0.06}" width="${Math.max(0.05, e[1])}" height=".88" rx=".12" fill="#ffb547" opacity="${S.M.playMel ? (0.55 + e[3] / 300) : 0.3}" stroke="#1b1b1b" stroke-width=".02"/>`; });
  s += `<line id="playhead" x1="0" x2="0" y1="0" y2="${H}" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke" style="display:none"/>`;
  s += '</svg>';
  const labels = ev.starts.map((st, i) => `<span style="left:${st / W * 100}%;width:${S.prog[i].beats / W * 100}%">${esc(E.chordName(sch(S.prog[i]), k))}</span>`).join('');
  const keysCol = []; for (let p = hi; p >= lo; p--) keysCol.push(`<i class="${[1,3,6,8,10].includes(p % 12) ? 'bk' : ''}">${p % 12 === 0 ? liveNoteName(p) : ''}</i>`);
  return `<div class="prhead">${labels}</div><div class="prbody"><div class="prkeys" style="grid-template-rows:repeat(${H},1fr)">${keysCol.join('')}</div>${s}</div>
    <div class="prfoot">${S.view === 'bass' ? (() => { const b = ev.chords.filter(e => e[4] === 2); return b.length + ' bass notes · ' + ev.total + ' beats · range ' + (b.length ? liveNoteName(Math.min(...b.map(e => e[2]))) + '–' + liveNoteName(Math.max(...b.map(e => e[2]))) : '—'); })() : (rv ? ev.chords.length + (gv ? ' guitar notes' + (ev.gtr2 ? ' · <span style="color:#5fd38d">' + (doubles() ? 'the second guitar plays the same notes' : 'second guitar in green') + '</span>' : '') + (lead.length ? ' · <span style="color:#ffb547">lead in orange</span>' + (ev.lead2 ? ' · <span style="color:#ff7a59">second lead in red</span>' : '') : '') : ' chord' + (ev.gtr.length ? ' and guitar' : '') + ' notes') : ev.line.length + ' ' + (S.M.mode === 'arp' ? 'arp' : 'melody') + ' notes') + ' · ' + ev.total + ' beats · range ' + (r => liveNoteName(Math.min(...r.map(e => e[2]).concat([127]))) + '–' + liveNoteName(Math.max(...r.map(e => e[2]).concat([0]))))(gv ? all : rv ? ev.chords : ev.line)}</div>`;
}

/* ---------------------------------------------------------- detect view */
let DET = null;                    // {name, notes, len, result}
const liveHeld = new Map(); let livePeak = null, liveListen = false, midiAccess = null;
function setDetSource(name, notes, len, bar) {
  { const p = GP(), up = p.pow ? notes.filter(n => n.v === 1 && p.pow.keys.includes(n.p)) : []; if (p.keys) notes = Object.assign([].concat(...notes.map(n => up.some(k => n.p >= p.lo && n.p <= p.hi && k.t <= n.t + 1e-6 && k.t + k.d > n.t + 1e-6) ? [n, Object.assign({}, n, {p: n.p + 7})] : [n])).filter(n => n.v !== 1 || n.p >= p.lo && n.p <= p.hi), {meter: notes.meter}); }   // a guitar plugin's key notes are not music
  { const m = notes.meter, l = notes.filter(n => n.v !== 1 || n.p >= 36 && n.p <= 100); if (l.length < notes.length) notes = Object.assign(l, {meter: m}); }   // nor are those of a bass or guitar plugin nobody chose here: as soft as a note can be, and below or above what is played
  if (notes.length > 4000) setTimeout(() => setStatus('Large file: analysed the first 4000 notes', true), 50);
  DET = {name, notes, len: len || Math.max(4, ...notes.map(n => n.t + n.d)), bar: bar || notes.meter || 4};
  runDetect();
  setStatus(notes.length ? `Read ${notes.length} notes from ${name}` : `${name} has no notes`, !notes.length);
  if (S.view !== 'detect') S.view = 'detect';
  render();
}
function runDetect() { if (DET) DET.result = DT.analyze(DET.notes, {res: S.det.res, ignoreShort: S.det.ignoreShort, len: DET.len, bar: DET.bar}); }
function detKey() { const k = DET && DET.result && DET.result.keys[0]; return k ? toKey({root: k.root, scale: k.scale}) : key(); }
function liveChordNow() {
  const ps = [...liveHeld.keys()].sort((a, b) => a - b);
  if (ps.length < 2) return null;
  const c = DT.detectChord(ps, ps[0] % 12);
  return c.length ? {ch: c[0].ch, alts: c.slice(1, 4).map(x => x.ch), ps} : null;
}
function paintLive() {
  const el = document.getElementById('livechord'); if (!el) return;
  const k = key(), lc = liveChordNow();
  const ps = [...liveHeld.keys()].sort((a, b) => a - b);
  el.innerHTML = lc ? `<div class="lcname">${esc(E.chordName(lc.ch, k))}</div><div class="lcsub">${esc(E.roman(lc.ch, k))} in ${esc(MO.keyLabel(k))} · ${esc(E.longName(lc.ch))}</div>
      <div class="lcalt">${lc.alts.map(c => esc(E.chordName(c, k))).join(' · ')}</div>${keyboardSVG(ps, {lo: 24, hi: 96, h: 34})}`
    : `<div class="lcname dim">${ps.length ? ps.map(liveNoteName).join(' ') : '—'}</div><div class="lcsub">${liveListen ? 'Play a chord (2+ notes)…' : 'Turn on Listen to name what you play'}</div>${keyboardSVG(ps, {lo: 24, hi: 96, h: 34})}`;
}
function liveIn(p, v) {
  if (v > 0) liveHeld.set(p, v); else liveHeld.delete(p);
  const lc = liveChordNow();
  if (lc && (!livePeak || lc.ps.length >= livePeak.ps.length)) livePeak = lc;
  if (liveHeld.size === 0 && livePeak) {
    if (S.det.capture) {
      commit(); S.prog.push(Object.assign(newSlot(livePeak.ch), {beats: S.det.capBeats}));
      setStatus('Captured ' + E.chordName(livePeak.ch, key()) + ' → slot ' + S.prog.length);
      livePeak = null; changed(); return;
    }
    livePeak = null;
  }
  paintLive();
}
async function toggleListen() {
  liveListen = !liveListen; liveHeld.clear(); livePeak = null;
  if (MAX) toMax('listen', liveListen ? 1 : 0);
  else if (liveListen) {
    try {
      midiAccess = midiAccess || await navigator.requestMIDIAccess();
      midiAccess.inputs.forEach(inp => { inp.onmidimessage = m => { const [st, a, b] = m.data; const ty = st & 0xf0; if (ty === 0x90) liveIn(a, b); else if (ty === 0x80) liveIn(a, 0); }; });
      setStatus(midiAccess.inputs.size ? 'Listening to ' + midiAccess.inputs.size + ' MIDI input(s)' : 'No MIDI inputs found', !midiAccess.inputs.size);
    } catch (e) { liveListen = false; setStatus('Web MIDI not available in this browser', true); }
  }
  render();
}
function detRoll(notes, chords, len) {
  if (!notes.length) return '';
  let lo = Math.min(...notes.map(n => n.p)) - 1, hi = Math.max(...notes.map(n => n.p)) + 1;
  const H = hi - lo + 1, W = Math.max(len, ...notes.map(n => n.t + n.d));
  let s = `<svg class="pr" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><rect width="${W}" height="${H}" fill="#1b1c1f"/>`;
  chords.forEach((c, i) => { s += `<rect x="${c.t}" y="0" width="${c.d}" height="${H}" fill="${i % 2 ? '#202227' : '#1b1c1f'}"/><line x1="${c.t}" x2="${c.t}" y1="0" y2="${H}" stroke="#ffb547" stroke-width="1" vector-effect="non-scaling-stroke" opacity=".6"/>`; });
  notes.forEach(n => { s += `<rect x="${n.t}" y="${hi - n.p + 0.1}" width="${Math.max(0.04, n.d)}" height=".8" fill="#5aa9ff" opacity="${0.35 + (n.v || 100) / 250}"/>`; });
  return s + '</svg>';
}
function renderDetect() {
  const D = S.det, r = DET && DET.result, k = detKey();
  const resSeg = `<span class="seg">${[[0, 'Auto'], [2, '½ bar'], [4, '1 bar'], [8, '2 bars']].map(([v, l]) => `<button data-act="detres" data-v="${v}" class="${D.res === v ? 'on' : ''}">${l}</button>`).join('')}</span>`;
  const keys = r ? r.keys.slice(0, 6) : [];
  const chips = r ? r.chords.map((c, i) => { const j = reg.push(c.ch) - 1;
      return `<div class="detc"><button class="chip ${famClass(c.ch)}" data-ci="${j}" data-ck="${esc(E.chordKey(c.ch))}" draggable="false" title="click: play · drag to progression"><b>${esc(E.chordName(c.ch, k))}</b><i>${esc(E.roman(c.ch, k))} · ${fmtBeats(c.d)}</i></button>
        ${c.alts.length ? `<div class="alts">${c.alts.map((a, ai) => `<button class="ghost" data-act="detalt" data-i="${i}" data-a="${ai}" title="Use this reading instead">${esc(E.chordName(a, k))}</button>`).join('')}</div>` : ''}</div>`; }).join('') : '';
  return `<section class="detleft">
      <div class="card"><h5>${VST ? 'Read a MIDI file' : 'Read a clip'}</h5>
        ${MAX && !VST ? `<div class="btnrow"><button class="on" data-act="readclip" data-v="0">Read clip in Detail View</button><button data-act="readclip" data-v="1">Read selected slot</button></div>` : ''}
        <div class="btnrow"><label class="filebtn">Import .mid file…<input type="file" accept=".mid,.midi,audio/midi" data-act="midfile" hidden></label></div>
        ${DET ? `<div style="color:var(--tx3);font-size:11px">Source: ${esc(DET.name)} · ${DET.notes.length} notes · ${fmtBeats(Math.round(DET.len))} · ${DET.bar === 3 ? '3/4' : DET.bar === 6 ? '6/4' : DET.bar === 2 ? '2/4' : DET.bar + '-beat bars'}${DET.result && DET.result.phase ? ' · downbeat on beat ' + (DET.result.phase + 1) : ''}</div>` : ''}</div>
      <div class="card"><h5>Analysis</h5><div class="kv">
        <span class="lbl">Chord changes</span>${resSeg}
        <span class="lbl">Short notes</span><span><button data-act="detshort" class="${D.ignoreShort ? 'on' : ''}">${D.ignoreShort ? 'Ignore (melody / passing)' : 'Include'}</button></span>
      </div></div>
      <div class="card"><h5>Play to detect</h5>
        <div class="btnrow"><button data-act="listen" class="${liveListen ? 'on' : ''}">● ${liveListen ? 'Listening' : 'Listen to MIDI input'}</button>
          <button data-act="capture" class="${D.capture ? 'on' : ''}" title="Add each chord you play (on release) to the progression">⤓ Capture to progression</button></div>
        ${D.capture ? `<div class="row"><span class="lbl">Each chord</span><span class="seg">${[[2, '2 beats'], [4, '1 bar'], [8, '2 bars']].map(([v, l]) => `<button data-act="capbeats" data-v="${v}" class="${D.capBeats === v ? 'on' : ''}">${l}</button>`).join('')}</span></div>` : ''}
        <div id="livechord" class="livechord"></div>
        ${MAX ? '<div style="color:var(--tx3);font-size:11px">Play into this track. Tip: set "Keys" to off so trigger keys don\'t intercept your notes.</div>' : ''}</div>
      ${keys.length ? `<div class="card"><h5>Likely key / scale</h5><div class="keylist">${keys.map((x, i) => { const kk = toKey({root: x.root, scale: x.scale});
        return `<button data-act="detkey" data-root="${x.root}" data-scale="${x.scale}" class="${i === 0 ? 'top' : ''}"><b>${esc(MO.keyLabel(kk))}</b><i>${Math.round(x.fit * 100)}% of notes fit</i></button>`; }).join('')}</div></div>` : ''}
    </section>
    <section class="detright">
      ${r ? `<div class="card"><div class="row"><h5 style="margin-right:auto">Detected chords · ${r.chords.length} · in ${esc(MO.keyLabel(k))}</h5>
          <button class="primary" data-act="detuse" data-v="replace">Use as progression</button><button data-act="detuse" data-v="append">Append</button>
          <button data-act="detuse" data-v="replacekey">Use + set key to ${esc(MO.keyLabel(k))}</button>${r.chords.length ? '<button data-act="analyse" data-v="detect" title="Explain these chords: cadences, named progressions, harmonic rhythm">📖 Analyse</button>' : ''}</div>
          <div class="detchips">${chips || '<div class="empty">No chords found</div>'}</div></div>
        <div class="roll detroll">${detRoll(DET.notes, r.chords, DET.len)}</div>`
      : `<div class="empty" style="padding-top:80px">${VST ? 'Import a .mid file, or turn on <b>Listen</b> and play your MIDI keyboard.' : MAX ? 'Open a MIDI clip and press <b>Read clip in Detail View</b>, import a .mid file, or turn on <b>Listen</b> and play.' : 'Import a .mid file, or turn on <b>Listen</b> and play a MIDI keyboard (Web MIDI).'}<br><br>ChordWorks names the chords, suggests the key, and can turn them into a progression.</div>`}
    </section>`;
}

/* ---------------------------------------------------------- rhythm view */
const rTarget = () => (S.R.target === 'slot' && S.sel >= 0 && S.prog[S.sel]) ? S.prog[S.sel] : null;
function curPatternId() { const sl = rTarget(); return sl ? (sl.rh || S.R.pattern) : S.R.pattern; }
function curPatternGrid() { const sl = rTarget(), id = curPatternId(); if (sl && sl.rh === 'custom' && sl.rhCustom) return sl.rhGrid || '16'; return RH.patternGrid(id, S.R); }
function curPatternString() {
  const sl = rTarget(), id = curPatternId();
  if (sl && sl.rh === 'custom' && sl.rhCustom) return sl.rhCustom;
  return RH.patternString(id, S.R) || ('X' + '-'.repeat(Math.round(BAR() / (RH.GRIDS[curPatternGrid()] || 0.25)) - 1));
}
function setCustom(str, grid) {   // write the edited pattern to the slot (own copy) or to the global custom pattern
  grid = grid || curPatternGrid();
  commit();
  const sl = rTarget();
  if (sl) { sl.rh = 'custom'; sl.rhCustom = str; sl.rhGrid = grid; } else { S.R.custom = str; S.R.pattern = 'custom'; S.R.grid = grid; }
  rhChanged();
}
function setR(k, v) { commit(); S.R[k] = v; rhChanged(); }
function rhChanged() { render(); save(); refreshPlay(); if (S.keysPlay === 'rhythm' || (S.keysPlay === 'arp' && S.R.lockGroove)) sendPads(); }
function stepBars(str) {
  return `<span class="mini">${str.split('').map(c => `<i class="${c === 'X' ? 'a' : c === 'x' ? 'h' : c === '-' ? 't' : ''}"></i>`).join('')}</span>`;
}
const PIANO = () => RH.pianoNorm(S.R.piano);
function setPiano(o) { commit(); S.R.piano = Object.assign({}, RH.PIANO_DEFAULTS, S.R.piano && typeof S.R.piano === 'object' ? S.R.piano : {}, o); rhChanged(); }
// boogie is a shuffle: choosing it brings its swing, leaving it (for another style, or for Block) takes that swing away again (a swing you set yourself stays)
function pianoSwing(was) {
  const sw = id => (RH.PIANO_STYLES.find(s => s.id === id) || {}).swing || 0, P = PIANO(), a = sw(was), b = sw(P && P.style), now = S.R.swing || 0;
  if (b && !now) { S.R.swing = b; rhChanged(); setStatus('Swing set to ' + Math.round(b * 100) + '% for the shuffle (under Feel)'); }
  else if (a && !b && now === a && !swingOf('gtr')) { S.R.swing = 0; rhChanged(); }   // (not while a guitar shuffle still needs it)
}
// the swing a part's style asks for (a Blues piano, a guitar shuffle), 0 if none: one part leaving its shuffle does not take the other's swing away
const swingOf = part => part === 'gtr' ? (GUITAR() && (RH.GUITAR_STYLES.find(x => x.id === GUITAR().style) || {}).swing) || 0 : (PIANO() && (RH.PIANO_STYLES.find(x => x.id === PIANO().style) || {}).swing) || 0;
/* What you chose last for your own instruments (guitar sound and tuning, bass sound, drum notes) is remembered on this computer, and a new song starts with it (S.mine, set once: see stateIsKnown).
   The guitar and bass sounds wait until the song has a guitar, or a bass guitar player: until then chords and synth basses stay as they are, on whatever track they play. Songs saved before keep what they have */
const SETUP_KEY = 'chordworks-setup', setupGet = () => { try { const o = JSON.parse(localStorage.getItem(SETUP_KEY) || 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
const setupKeep = (k, v) => { try { localStorage.setItem(SETUP_KEY, JSON.stringify(Object.assign(setupGet(), {[k]: v}))); } catch (e) {} };
const mySet = k => { const v = S.mine && S.mine[k]; return v && typeof v === 'object' && !Array.isArray(v) ? v : null; };
const hasPart = f => f(S) || (S.sections || []).some(x => x && f(x)), myGtr = () => hasPart(x => x.R && (x.R.guitar && x.R.guitar.on || x.R.lead && x.R.lead.on)) ? mySet('gtr') : null;
const drumClean = o => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(RH.DRUM_VOICES.map(x => [x[0], o[x[0]]]).filter(x => Number.isInteger(x[1]) && x[1] >= -1 && x[1] < 128)) : {};
function setupNew() { const o = setupGet(), d = drumClean(o.drum), own = drumClean(o.drum && o.drum.mine); if (Object.keys(own).length) d.mine = own;
  if (o.gtr || o.bs) S.mine = {gtr: o.gtr, bs: o.bs}; if (Object.keys(d).length && !S.drum) S.drum = d; }
/* ---- 🎸 Guitar, a part beside the chords: its settings are the section's (S.R.guitar), the sound it plays is the song's (S.gtr; absent = General, standard tuning).
   With Chords off a section with a guitar has no block chords at all: not in clips either, and pads play the guitar alone */
const GUITAR = () => RH.guitarNorm(S.R.guitar, METER()), gtrOn = () => { const g = GUITAR(); return !!g && g.play !== false; }, chordsToo = () => !GUITAR() || !!S.M.playChords, harmOn = () => !!S.M.playChords || gtrOn(), GP = () => RH.G.plug(S.gtr || myGtr());
// the bass sound the song's bass plays (S.bs; absent = any sound, a synth: the notes as they are)
const BP = () => RH.G.BASS.plug(S.bs || (hasPart(x => x.R && x.R.bass === 'gen' && x.R.bassGen && x.R.bassGen.kind === 'player') ? mySet('bs') : null));
function setBassOct(v) { if (!BP().tru) return; S.bs = Object.assign({plug: BP().id}, v === 'written' ? {as: 'written'} : null); setupKeep('bs', S.bs); render(); save(); refreshPlay(); sendPads(); setStatus(BP().name + ': ' + (v === 'written' ? 'notes as written' : 'notes an octave up')); }
function setBassSound(id) { if (BP().id === id && (S.bs || !mySet('bs'))) return; if (id === 'any') { delete S.bs; if (S.mine) delete S.mine.bs; } else S.bs = {plug: id}; setupKeep('bs', S.bs); render(); save(); refreshPlay(); sendPads(); setStatus('Bass sound: ' + BP().name + (BP().oct && !bassSplit() ? '. It needs the bass on its own track: ⇶ Outputs → Split' : '')); }
const gtrR = () => { const p = GP(); return {tuning: p.tuning, lowPow: p.lowPow, gap: p.gap, lead: p.lead, auto: p.auto, trem: !!(p.keys && p.keys.trem), tremm: !!(p.keys && p.keys.tremm)}; };
const gRank = e => e[5] >= 8192 ? e[5] - 8192 : 2;   // articulation key, string key, note
// notes that sound together, for a click or a pad: a plugin with key notes gets its "open" key first
const gChord = (notes, art) => { const p = GP(); if (!p.keys) return notes; const at = n => RH.G.fold(n + p.oct, p.lo, p.hi);
  if (p.pow && !art && RH.G.isPow(notes)) return [p.pow.keys[1] != null ? p.pow.keys[1] : p.pow.keys[0], at(Math.min(...notes))];   // the plugin's own power chord
  const k = p.keys[art || 'open'] || p.keys.open; return [k[0]].concat(notes.map(at)); };
// the shapes the song plays (slots: S.prog; with its inversions, and the way back to the first chord, exactly as buildEvents asks for them), or those of the pads
const gShapes = (slots, v, after) => { const own = slots === S.prog; return RH.G.plan(own ? SP() : slots, v, Object.assign({}, S.R, {_gtr: gtrR(), _keys: slots.map((_, i) => own ? slotKey(i) : key()), _after: own ? afterChord() : after || null}), GUITAR()); };
// guitar picking in the arpeggio (♪ Melody / Arp → Order → Guitar): the shapes it plays over, for the song or for the pads
const PICK = () => S.M.mode === 'arp' && S.M.arp.rhythm === 'straight' ? ML.gtrPick(S.M.arp.pattern) : null;
function pickShapes(slots, v, keys, after) {
  const K = ML.gtrPick(S.M.arp.pattern); if (!K || S.M.arp.rhythm !== 'straight' || !slots.length) return null;
  const g = GUITAR(), p = GP(), plan = RH.G.plan(slots, v, Object.assign({}, S.R, {_gtr: gtrR(), _keys: keys, _after: after}), RH.guitarNorm({on: true, shape: K[3], pos: K[4] !== 'auto' ? K[4] : g ? g.pos : 'auto', ped: 'key'}));
  return {plan, tag: RH.G.tag, gap: p.keys && p.use !== 'off' ? 16 * bpmNow() / 60000 : 0};
}
// after swing and push: nothing rings into the next chord, and a string plays one note at a time
function pickTidy(line, starts, push, gap) {
  if (gap > 0) { const l = line.slice().sort((a, b) => a[0] - b[0] || RH.G.untag(b[5]).str - RH.G.untag(a[5]).str); let z = 0;   // a pinch for a plugin with string keys: the thumb first, the next string one gap later
    l.forEach((e, i) => { z = i && RH.G.isTag(e[5]) && Math.abs(e[0] - l[i - 1][0] + z * gap) < 1e-6 ? z + 1 : 0; if (z) { e[0] += z * gap; e[1] = Math.max(0.03, e[1] - z * gap); } }); }
  if (push > 0) starts.slice(1).forEach(c => { const to = c - push; line.forEach(e => { if (e[0] < to - 0.02 && e[0] + e[1] > to) e[1] = Math.max(0.03, to - e[0] - 0.005); }); });
  return RH.G.oneNote(line);
}
function setGuitar(o) {
  commit(); S.R.guitar = Object.assign({}, RH.GUITAR_DEFAULTS, S.R.guitar && typeof S.R.guitar === 'object' ? S.R.guitar : {}, o);
  rhChanged(); sendPads();
}
// a shuffle style turns Swing up if it was at 0, and gives it back when you leave it, like the Blues piano
function guitarSwing(was) {
  const of = id => (RH.GUITAR_STYLES.find(s => s.id === id) || {}).swing || 0, P = GUITAR(), a = of(was), b = of(P && P.style), now = S.R.swing || 0;
  if (b && !now && RH.meterOf(METER()).beat === 1) { S.R.swing = b; rhChanged(); setStatus('Swing set to ' + Math.round(b * 100) + '% for the shuffle (▦ Rhythm, under Feel)'); }
  else if (a && !b && now === a && !swingOf('piano')) { S.R.swing = 0; rhChanged(); }   // (not while a Blues piano still needs it)
}
// the guitar comes on and Chords goes off: a plugin with keys shares its track with them
const gtrAlone = () => !gtrOn() && !!RH.G.plug(S.gtr || mySet('gtr')).keys && !!S.M.playChords && !GOUT();
// the Guitar button. A guitar plugin would play the chords as well: with one, the guitar comes on alone
function switchGuitar(on) {
  const g = S.R.guitar && typeof S.R.guitar === 'object' ? S.R.guitar : null;
  if (!on) { setGuitar({on: false}); return setStatus('Guitar off' + (S.M.playChords ? '' : '. Chords is off too: turn it on to hear the chords')); }
  const alone = gtrAlone(); commit(alone);
  S.R.guitar = Object.assign({}, RH.GUITAR_DEFAULTS, {gate: S.R.gate, strum: S.R.strum, accent: S.R.accent}, g || {style: S.R.pattern === 'sustain' ? 'rock8' : 'pattern'}, {on: true}); delete S.R.guitar.play;
  if (alone) S.M.playChords = false; gSeat = 'g1';
  rhChanged(); sendPads(); setStatus(alone ? 'Guitar on. Chords turned off: they would play through ' + GP().name + ' too' : S.M.playChords ? 'Guitar on: it plays along with the chords' : 'Guitar on');
}
function setGtr(o) { const first = !S.gtr && !myGtr() && mySet('gtr'); S.gtr = Object.assign({plug: 'general', tuning: 'std', str: 'auto', maps: {}}, S.gtr && typeof S.gtr === 'object' ? S.gtr : myGtr() || {}, o); setupKeep('gtr', first ? Object.assign({}, first, o) : S.gtr);   // (first: set before the song has a guitar. Only that one setting is new, the plugin stays remembered)
  render(); save(); refreshPlay(); sendPads(); }
/* ---- 🥁 drums: a part for the whole kit (RH.drumPart). The groove is the section's (S.R.drums, see RH.drumNorm; absent = the style that fits the rest). The drum map is the song's (S.drum: one note a voice, k and s among them, -1 = not in this kit; kick 'acc' and sn as in kickGuide; absent = General MIDI). Only ever written, never played live */
let drumLearn = null, dMap = false;
const drumName = v => (RH.DRUM_VOICES.find(x => x[0] === v) || [])[1];
const DR = () => { const o = S.drum || {}, n = (x, d) => Number.isInteger(x) && x >= 0 && x < 128 ? x : d; return {k: n(o.k, 36), s: n(o.s, 38), kick: o.kick === 'acc' ? 'acc' : 'all', sn: ['back', 'half', 'off'].includes(o.sn) ? o.sn : 'auto'}; };
function setDrum(o, msg) { S.drum = Object.assign({}, S.drum, DR(), drumNow(), o); setupKeep('drum', S.drum); render(); save(); if (msg) setStatus(msg); }
// the note of a voice. One the kit does not have goes to its nearest neighbour, or is left out
const DRUM_ELSE = {c: 's', r: 's', o: 'h', p: 'h', d: 'h', b: 'd', x: 'd', a: 'x', 3: '2', 2: '1', 1: 's', q: 'u'};
// (notes set by hand before there was a China: where theirs is, nobody knows, so the crash plays as it did)
const drumOff = v => { const o = S.drum || {}; return v !== 'k' && v !== 's' && (o[v] === -1 || v === 'a' && !Number.isInteger(o.a) && RH.DRUM_VOICES.some(([q, , n]) => Number.isInteger(o[q]) && o[q] !== n)); };
function drumNote(v) { for (let i = 0; i < 6 && drumOff(v); i++) v = DRUM_ELSE[v]; const d = RH.DRUM_VOICES.find(x => x[0] === v), n = d && (S.drum || {})[v]; return d ? Number.isInteger(n) && n >= 0 && n < 128 ? n : d[2] : null; }
const drumSec = () => { const P = GUITAR(), pi = PIANO(), B = S.R.bass === 'gen' ? BG() : null; return RH.drumNorm(S.R.drums, {guitar: P && gtrOn() ? P.style : null, piano: pi && harmOn() ? pi.style : null, bass: B && B.kind !== 'player' ? B.style : null, feel: B && B.kind === 'player' ? B.feel : null, pattern: S.R.pattern}); };
const drumRiff = ev => (GUITAR() && gtrOn() && ev.riff ? ev.riff : []);
// this section's hits: [start, voice, velocity]
const drumHits = ev => { const P = GUITAR(); return RH.drumPart(METER(), ev.total, bpmNow(), drumSec(), Object.assign({swing: S.R.swing, riff: drumRiff(ev), guide: DR(), gstyle: P ? P.style : '', bass: ev.back.filter(e => e[4] === 2).map(e => [e[0], e[3]])}, S.R._dr)); };
function drumEvents(ev) { const last = {}, out = [], near = Math.min(0.1, Math.max(0.02, bpmNow() / 2000));   // (30 ms: what Human can put between two drums that hit together)
  (ev.drum || drumHits(ev)).map(h => [h[0], 0, drumNote(h[1]), h[2]]).filter(e => e[2] != null).sort((a, b) => a[0] - b[0]).forEach(e => { const p = last[e[2]]; if (p && e[0] - p[0] < near) { p[3] = Math.max(p[3], e[3]); return; } if (p) p[1] = Math.min(0.1, e[0] - p[0]); e[1] = Math.min(0.1, ev.total - e[0]); last[e[2]] = e; out.push(e); }); return out.sort((a, b) => a[0] - b[0] || a[2] - b[2]); }   // (two drums on one note: one hit, the louder. A note ends before it is hit again)
const drumNone = () => drumSec().style === 'off' ? 'The drums are off in this section: choose a groove in the 🥁 Drums tab' : drumSec().style === 'guide' && !gtrOn() ? 'The kick guide follows the guitar: turn it on in the 🎸 Guitar tab, or choose another groove' : drumSec().style === 'guide' ? 'Nothing for the kick or the snare to play here' : 'Nothing for the drums to play here';
function setDrums(o, msg) { commit(); const d = S.R.drums; S.R.drums = Object.assign({}, d && typeof d === 'object' && !Array.isArray(d) ? d : {}, o); Object.keys(S.R.drums).forEach(k => { if (S.R.drums[k] === undefined) delete S.R.drums[k]; }); render(); save(); if (msg) setStatus(msg); }
const DRUM_CYCLE = {'.': 'x', x: 'X', X: 'o', o: 'g', g: '.', r: '.', t: '.'}, DRUM_MARK = {X: '●', x: '•', o: '∘', g: '·', r: '≈', t: '≋'}, DRUM_LVL = {X: ' a', x: ' h', o: ' o', g: ' g', r: ' h', t: ' h'};
const drumStyleName = id => (RH.DRUM_STYLES.find(x => x.id === id) || {name: 'Off'}).name;
const drumWay = (D, own) => { const st = RH.DRUM_STYLES.find(x => x.id === D.style) || {}, g = !!GUITAR() && gtrOn(); return D.kick === 'auto' ? !own && st.gtr && g ? 'guitar' : 'style' : D.kick === 'guitar' && !g || D.kick === 'bass' && S.R.bass === 'none' ? 'style' : D.kick; };
// a cell clicked: the groove on screen becomes your own, with that step changed
function drumEdit(fn, msg) { const D = drumSec(); if (D.style === 'off') return; const L = RH.drumLoop(D, METER()), o = {m: METER(), bars: L.bars, trip: L.trip || undefined, l: Object.assign({}, L.l)}, w = drumWay(D, L.own); fn(o, L.n); setDrums({style: D.style, own: o, kick: D.kick === 'auto' && w !== 'style' ? w : D.kick}, msg); }
// which ready-made map the notes are, or 'own'. Notes of your own are kept (S.drum.mine) when a map is chosen, to come back to
const drumNow = () => Object.fromEntries(RH.DRUM_VOICES.map(([v, , n]) => [v, drumOff(v) ? -1 : Number.isInteger((S.drum || {})[v]) && S.drum[v] >= 0 && S.drum[v] < 128 ? S.drum[v] : n]));
const drumMapId = () => { const o = drumNow(); return (RH.DRUM_MAPS.find(([id]) => { const m = RH.drumMap(id); return RH.DRUM_VOICES.every(([v]) => m[v] === o[v]); }) || ['own'])[0]; };
const drumMine = () => { const m = drumClean((S.drum || {}).mine); return Object.keys(m).length ? m : null; };
function drumMapCard(hits) {
  const now = drumMapId(), row = ([v, l]) => { const n = drumNote(v), off = drumOff(v), must = v === 'k' || v === 's'; return `<span class="lbl">${l}</span><span class="row"><select data-act="drumset" data-k="${v}" title="The note that plays the ${l.toLowerCase()} in your drum library">${must ? '' : `<option value="-1"${off ? ' selected' : ''}>Not in this kit</option>`}${Array.from({length: 128}, (_, i) => `<option value="${i}"${!off && n === i ? ' selected' : ''}>${liveNoteName(i)} · ${i}</option>`).join('')}</select>${MAX ? `<button data-act="drumlearn" data-k="${v}" class="${drumLearn === v ? 'on learnblink' : ''}" title="Press, then hit the ${l.toLowerCase()} on your pads or keys. This track has to receive them">${drumLearn === v ? '● Hit it…' : '🎹 Learn'}</button>` : ''}</span>`; };
  return `<div class="card drummap"><div class="row"><h5 style="margin-right:auto">Drum notes <span style="font-weight:400;text-transform:none;letter-spacing:0">· the whole song</span></h5><button data-act="dmap">${dMap ? 'Close' : 'Change'}</button></div>
      <div class="row" style="margin-top:8px"><select data-act="dmapset" style="flex:1" title="The notes of your drum library. You can still change each one">${RH.DRUM_MAPS.map(([id, l]) => `<option value="${id}"${now === id ? ' selected' : ''}>${l}</option>`).join('')}${now === 'own' || drumMine() ? `<option value="own"${now === 'own' ? ' selected' : ''}>Your own notes</option>` : ''}</select></div>
      ${dMap ? `<div class="kv" style="margin-top:8px">${RH.DRUM_VOICES.map(row).join('')}</div>` : ''}
      <div class="gnote">Kick ${liveNoteName(drumNote('k'))}, snare ${liveNoteName(drumNote('s'))}. ${dMap ? 'A drum that is not in your kit goes to the nearest one, or is left out. ' : ''}Drum libraries use different notes: set yours once, the ${KEPT} keeps them.${(hits || []).some(h => h[1] === 'a') ? drumOff('a') ? ` This groove has a China cymbal, and ${now === 'ezd3' ? 'the Core kit has none' : 'your kit has none'}: the crash plays instead.${now === 'ezd3' ? ' Metal kits for EZdrummer usually have one on ' + liveNoteName(52) + ' · 52: set it under Change.' : ''}` : ` The China cymbal plays ${liveNoteName(drumNote('a'))} · ${drumNote('a')}.` : ''}</div></div>`;
}
function drumGridCard(D, hits) {
  const L = RH.drumLoop(D, METER()), len = L.n * L.bars, bar = BAR(), way = drumWay(D, L.own), at = RH.meterOf(METER()), pul = new Set(); { let t = 0; (at.odd ? at.groups.map(g => g / 2) : Array(Math.round(at.bar / at.beat)).fill(at.beat)).forEach(g => { pul.add(Math.round(t * L.n / bar)); t += g; }); }
  const cls = i => `${pul.has(i % L.n) ? ' beat' : ''}${i % L.n === 0 ? ' bar' : ''}`, follow = v => v === 'k' && way !== 'style', has = v => L.l[v] || follow(v), shown = RH.DRUM_VOICES.filter(x => has(x[0]));
  const played = i => hits.some(h => h[1] === 'k' && h[0] < bar * L.bars && Math.min(len - 1, Math.round(h[0] * L.n / bar)) === i);
  const cells = v => Array.from({length: len}, (_, i) => { const c = follow(v) ? played(i) ? 'x' : '.' : L.l[v][i]; return `<button data-act="dcell" data-k="${v}" data-i="${i}" ${follow(v) ? 'disabled ' : ''}class="sq gs s${cls(i)}${DRUM_LVL[c] || ''}" title="${follow(v) ? 'The kick plays with the ' + way : 'step ' + (i + 1)}">${DRUM_MARK[c] || ''}</button>`; }).join('');
  return `<div class="card sqcard gscard drumgrid"><div class="row" style="flex-wrap:wrap;gap:6px"><h5 style="margin-right:auto">${L.own ? 'Your own groove' : esc(drumStyleName(D.style))} <span style="color:var(--tx3);font-weight:400;text-transform:none;letter-spacing:0">· ${L.bars} bar${L.bars > 1 ? 's' : ''} of ${METER()}, looping</span></h5>
      <span class="seg">${[[1, '1 bar'], [2, '2 bars']].map(([v, l]) => `<button data-act="dbars" data-v="${v}" class="${L.bars === v ? 'on' : ''}">${l}</button>`).join('')}</span>
      <select data-act="dadd" title="One more drum in this groove"><option value="">＋ Drum…</option>${RH.DRUM_VOICES.filter(x => !has(x[0])).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      ${L.own ? '<button data-act="dreset" title="Back to the groove of the style">↺ Back to the style</button>' : ''}</div>
    ${shown.map(([v, l]) => `<div class="sqlane"><span class="lbl" title="${follow(v) ? 'The kick plays with the ' + way : l}">${l}</span><div class="sqcells" style="grid-template-columns:repeat(${len},1fr)">${cells(v)}</div></div>`).join('')}
    <div class="gshint">Click a step: • hit → ● accent → ∘ soft → · ghost → none. ${L.own ? 'Busy, Energy and 🎲 leave your steps alone.' : 'Your first change makes this groove your own.'}${way !== 'style' ? ' The kick plays with the ' + way + '.' : ''}</div></div>`;
}
// the whole section, with its fills and crashes
function drumRoll(hits, total) {
  const vs = RH.DRUM_VOICES.filter(x => hits.some(h => h[1] === x[0])).reverse(), bar = BAR(), n = vs.length; if (!n) return '';
  let g = ''; for (let b = 0; b * bar < total - 0.01; b++) g += `<line x1="${b * bar}" x2="${b * bar}" y1="0" y2="${n}" stroke="#4a4d55" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  hits.forEach(h => { g += `<rect x="${h[0].toFixed(3)}" y="${vs.findIndex(x => x[0] === h[1]) + 0.12}" width="${Math.max(0.09, total / 260)}" height=".76" fill="#ffb547" opacity="${(0.25 + h[2] / 170).toFixed(2)}"/>`; });
  return `<div class="card"><h5>The whole section · ${Math.round(total / bar * 10) / 10} bars</h5><div class="drumroll"><div class="names">${vs.map(x => `<span>${x[1]}</span>`).join('')}</div><svg viewBox="0 0 ${total} ${n}" preserveAspectRatio="none" style="height:${n * 17}px">${g}</svg></div></div>`;
}
function renderDrums() {
  if (!S.prog.length) return '<section class="rhleft"></section><section class="rhright"><div class="empty" style="padding-top:80px">Add chords first: the drums play as long as they do.</div></section>';
  const D = drumSec(), o = DR(), ev = buildEvents(), hits = drumHits(ev), off = D.style === 'off', own = !off && RH.drumLoop(D, METER()).own, way = off ? '' : drumWay(D, own), guide = D.style === 'guide' && !own, auto = D.auto, grp = [...new Set(RH.DRUM_STYLES.map(x => x.grp))];
  const sel = (act, k, opts, now, tip) => `<select data-act="${act}" data-k="${k}" title="${tip}">${opts.map(([v, t]) => `<option value="${v}"${now === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const sl = (k, l, v, tip) => `<span class="lbl" title="${tip}">${l}</span><span class="row"><input type="range" min="0" max="100" value="${Math.round(v * 100)}" data-act="drange" data-k="${k}" title="${tip}"><span class="rv">${Math.round(v * 100)}%</span></span>`;
  return `<section class="rhleft">
    <div class="card drumcard"><div class="row"><h5 style="margin-right:auto">🥁 Drums</h5>${VST ? dragBtn('drums', 'Drag to your drum track', 'Drag it onto your drum track in the project') : `<button data-act="drumwrite" class="on" title="${MAX ? 'A MIDI clip in the selected clip slot: select an empty slot on your drum track first' : 'Download it as a .mid file'}">⤓ ${MAX ? 'Write drum clip' : 'Export .mid'}</button>`}</div>
      <div class="gnote">${VST ? 'It is only dragged out' : 'It is only written'}, never played from here. ${songMode() ? 'In Song mode: every section with its own groove.' : ''}</div></div>
    <div class="card"><div class="row"><h5 style="margin-right:auto">Groove</h5>${off || own || guide ? '' : '<button data-act="droll" title="Another variation of the same groove, with other fills">🎲 New variation</button>'}</div>
      <div class="row"><select data-act="dstyle" style="flex:1" title="Auto: the groove that fits the guitar, the bass or the chord rhythm of this section"><option value="auto"${auto ? ' selected' : ''}>Auto${auto ? ' · ' + esc(drumStyleName(D.style)) : ' · what fits the section'}</option><option value="off"${off ? ' selected' : ''}>Off · no drums in this section</option>${grp.map(g => `<optgroup label="${esc(g)}">${RH.DRUM_STYLES.filter(x => x.grp === g).map(x => `<option value="${x.id}"${!auto && D.style === x.id ? ' selected' : ''}>${esc(x.name)}${x.guide ? ' · only kick and snare' : ''}</option>`).join('')}</optgroup>`).join('')}</select></div></div>
    ${off ? '' : `<div class="card"><h5>How it is played</h5><div class="kv" style="margin-top:8px">
        ${guide ? '' : `${own ? '' : `<span class="lbl">Energy</span><span class="seg">${[[0, 'Light', 'A verse or an intro: fewer drums, softer'], [1, 'Normal', 'The groove as it is'], [2, 'Full', 'A chorus: ride, more drums, louder']].map(([v, l, t]) => `<button data-act="denergy" data-v="${v}" class="${D.energy === v ? 'on' : ''}" title="${t}">${l}</button>`).join('')}</span>${sl('busy', 'Busy', D.busy, 'More kicks and ghost notes, longer fills')}`}
        ${sl('human', 'Human', D.human, 'How loose the player is: louder and softer hits, a few milliseconds early or late')}
        <span class="lbl">Kick</span>${sel('dset', 'kick', RH.DRUM_KICK, D.kick, 'Auto: with the guitar in metal grooves, otherwise the groove\'s own')}
        <span class="lbl">Fills</span>${sel('dset', 'fill', RH.DRUM_FILL, D.fill, 'In a song, a fill at the end comes after the last repeat')}
        <span class="lbl">Crash</span><span class="row"><button data-act="dcrash" class="${D.crash ? 'on' : ''}" title="At the start of the section and after each fill">${D.crash ? 'On' : 'Off'}</button></span>`}
        ${guide || way === 'guitar' ? `<span class="lbl">Kick on</span>${sel('drumset', 'kick', [['all', 'Every stroke'], ['acc', 'Accents and open notes']], o.kick, 'Which strokes of the guitar the kick doubles')}` : ''}
        ${guide ? `<span class="lbl">Snare</span>${sel('drumset', 'sn', [['auto', 'From the style'], ['back', 'On the backbeat'], ['half', 'Half time'], ['off', 'Off']], o.sn, 'From the style: on 2 and 4, for breakdowns on 3')}` : ''}</div>
      ${!own && D.kick !== 'auto' && D.kick !== 'style' && way === 'style' ? `<div class="gnote">There is no ${D.kick} here to follow: the kick plays its own part.</div>` : ''}${guide && !gtrOn() ? `<div class="gnote">${drumNone()}.</div>` : ''}${!guide && +D.fill > Math.ceil(ev.total / BAR() - 1e-6) ? `<div class="gnote">This section is shorter than ${D.fill} bars: its fills come in a song, where it repeats.</div>` : ''}</div>`}
    ${drumMapCard(hits)}</section>
    <section class="rhright">${off ? '<div class="empty" style="padding-top:80px">No drums in this section.</div>' : (guide ? '' : drumGridCard(D, hits)) + drumRoll(hits, ev.total)}</section>`;
}
let gSetup = false, gtrTempo = 120, gtrT = null;
// key notes and mutes are timed in milliseconds: after a clear tempo change they are worked out again
function gtrTempoMoved(bpm) {
  if (!(bpm > 0) || !(GP().keys || BP().oct || GUITAR() || PICK() || LEAD()) || Math.abs(bpm / gtrTempo - 1) <= 0.03) return;
  clearTimeout(gtrT); gtrT = setTimeout(() => { gtrTempo = bpmNow(); refreshPlay(); sendPads(); }, 150);
}
function pickRows() {
  const K = PICK(), on = S.M.arp.ring !== false;
  return (K[5] ? `<span class="lbl">Let ring</span><span><button data-act="aring" class="${on ? 'on' : ''}" title="Each string rings until it is picked again or the chord changes">${on ? 'On' : 'Off'}</button></span>` : '')
    + `<span class="lbl" title="The sound this song's guitar parts are made for. The same setting as in the 🎸 Guitar tab">Guitar sound</span><select data-act="gset" data-k="plug">${RH.G.PLUGS.map(x => `<option value="${x.id}"${GP().id === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <span class="lbl">Tuning</span><select data-act="gset" data-k="tuning">${RH.G.TUNINGS.map(x => `<option value="${x[0]}"${GP().tuning === x[0] ? ' selected' : ''}>${esc(x[1])}</option>`).join('')}</select>`;
}
function pickNote() {
  const K = PICK(), seen = new Set(), gs = S.prog.length ? pickShapes(SP(), progVoicings(), S.prog.map((_, i) => slotKey(i)), afterChord()) : null; if (gs) gs.plan.forEach((x, i) => seen.add(E.chordName(sch(S.prog[i]), slotKey(i)) + ' ' + RH.G.name(x)));
  const tip = [gtrOn() && !lineSplit() ? 'The guitar riff and the picking share this track. Give the arpeggio its own track under ⇶ Outputs, or turn Guitar off.' : '', K[5] && S.M.arp.ring !== false && GP().keys ? 'If notes slide into each other, turn Auto Slide off in the plugin, or turn Let ring off.' : ''].filter(Boolean).join(' ');
  return (seen.size ? `<div class="gfrets" title="Strings from low to high: the fret, 0 open, x not played">${[...seen].map(s => `<span>${esc(s)}</span>`).join('')}</div>` : '') + (tip ? `<div class="gnote">${tip}</div>` : '');
}
function playAsSeg() {
  const now = !chordsToo() ? -1 : PIANO() ? 1 : 0, b = (v, l, tip) => `<button data-act="pmode" data-v="${v}" class="${now === v ? 'on' : ''}" title="${tip}">${l}</button>`;
  return `<span class="seg">${b(0, 'Block', 'The whole chord on every hit')}${b(1, '🎹 Piano', "Split between a pianist's two hands")}</span>`;
}
/* the riff on a grid: what the style plays, or your own (S.R.guitar.src 'riff'). Which bar is shown and what the brush paints belong to the page, not to the song */
let rfBar = 0, rfBrush = 'P', rfAcc = false, rfNote = '+', rfTwo = false, rfPalm = '', rfMute = '', rfString = 'É';   // rfMute: the palm mute the Muted brushes paint ('': as the Palm mute menu says); rfNote: what a click on a number does; rfTwo, rfPalm: the Tremolo brush paints power chords; '' open, 'own' the plugin's own muted tremolo, 'strokes'
const rfLetter = () => rfBrush === 'Á' ? rfString : rfMute && /[CM]/.test(rfBrush) ? Object.keys(RH.RIFF_PALM).find(k => RH.RIFF_PALM[k][0] === rfBrush && RH.RIFF_PALM[k][1] === rfMute) : rfBrush === 'T' ? ({'': 'IB', own: 'EF', strokes: 'VW'})[rfPalm][+rfTwo] : {S: 'G', U: 'J', D: 'L'}[rfBrush] || rfBrush;   // (a slide, hammer-on or pull-off you paint comes from the note before it; those of the styles from a neighbour in the key)
const rfBars = () => /^[34]\/4$/.test(METER());   // where a style writes four-bar phrases, whose bars can be locked. Riffs of your own go in every time signature
const rfGridOf = q => RH.riffShape(q, BAR());   // the cells of a bar
const rfMine = () => { const P = GUITAR(); return !!(P && P.src === 'riff'); };
const rfHere = () => { const P = GUITAR(); return !!(P && RH.riffOf(P.style)); };
const rfNow = (o, all) => RH.guitarRiff(SP(), progVoicings(), Object.assign({}, S.R, {meter: METER(), _gtr: gtrR(), _keys: S.prog.map((_, i) => slotKey(i)), _after: afterChord(), _bpm: bpmNow()}, roomR(), o ? {guitar: Object.assign({}, (roomR() || S.R).guitar, o)} : null), all);   // (the tempo: a style writes a technique only where there is time to hear it)
/* locked bars of the style: each keeps its strokes and its steps up and down the key when the style, its settings or the variation change, and follows the chords */
const gLocks = () => (GUITAR() || {}).locks || {};
const gBar = (b, o) => { const q = rfNow(Object.assign({src: 'style'}, o), true); return q && q.bars[b] != null ? {r: q.bars[b], nt: q.nt[b], s: (o && o.seed) || GUITAR().seed} : null; };
function gLockSet(b, q) { const L = Object.assign({}, gLocks()); if (q) L[b] = q; else delete L[b]; if (rfNowBars() && b != null) rfBar = b % rfNowBars(); S.R.guitar = Object.assign({}, RH.GUITAR_DEFAULTS, S.R.guitar, {locks: Object.keys(L).length ? L : null}); rhChanged(); sendPads(); }
// a bar where a chord plays a rhythm of its own (▦ on the chord): the style does not play there, so there is nothing of it to lock
const gBarOwn = b => { const B = BAR(); let t = 0; return SP().some(sl => { const a = t; t += sl.beats; return !!sl.rh && a < (b + 1) * B - 1e-6 && t > b * B + 1e-6; }); };
const rfNowBars = () => { const q = rfNow(); return q ? q.bars.length : 0; };
function gBarStrip() {
  if (!S.prog.length || rfMine() || !rfHere() || !rfBars()) return '';
  const n = melBars(), L = gLocks(), nl = Object.keys(L).filter(b => +b < n).length;
  return `<div class="barstrip gbars"><span class="lbl" title="Locked bars keep their riff when you press 🎲 New variation or change the style">Lock</span>
    <div class="bars">${Array.from({length: n}, (_, b) => `<span class="barcell${L[b] ? ' locked' : ''}"><b>${b + 1}</b>
      <button data-act="glock" data-v="${b}" title="${L[b] ? 'Unlock bar ' + (b + 1) : 'Lock bar ' + (b + 1) + ': keep this riff'}">${L[b] ? '🔒' : '🔓'}</button>
      <button data-act="greroll" data-v="${b}" title="New riff for bar ${b + 1} only (then locked)">🎲</button></span>`).join('')}</div>
    ${nl ? `<button data-act="gunlock" class="ghost" title="Unlock every bar">Unlock all (${nl})</button>` : ''}</div>`;
}
const rfStored = () => RH.riffNorm(RH.riffIn(S.R.guitar, METER()));
const rfOn = c => c !== '-' && c !== '.', rfPlain = c => /^[-.TYBIVWEF]$/.test(c);   // steps without an accent
const RF_TIP = {Á: 'Picks one string of the chord and lets it ring', S: 'Slides into this note from the note before it', U: 'Hammers this note on from the note before it, without picking again', D: 'Pulls off to this note from the note before it, without picking again', T: 'Picks fast for as long as it is held', Z: 'The low note as a pinch harmonic (with Odin; other sounds play the note)'};
const RF_TAG = {P: 'Ch', C: 'M', M: 'MC', R: 'Lo', H: 'Hi', T: 'Tr', Y: 'Tr', I: 'Tr', B: 'T5', E: 'tm', F: 'm5', V: 'ts', W: 's5', A: 'Ml', Æ: 'Mt', O: 'Md', Q: 'Cl', N: 'Ct', Ø: 'Cd', Á: '1', É: '2', Í: '3', Ó: '4', G: '↗', J: 'h', L: 'p', X: '✕', S: '↗', U: 'h', D: 'p', Z: '◆'};
// the pitches a riff would play, as one string (to see whether a change of placement is heard)
function rfPitches(q) { const was = S.R.guitar; let l; S.R.guitar = Object.assign({}, RH.GUITAR_DEFAULTS, was, {src: 'riff'}, RH.riffInto(was, q)); try { l = buildEvents().gtr; } finally { S.R.guitar = was; } return JSON.stringify(l.filter(e => RH.G.isTag(e[5])).map(e => [Math.round(e[0] * 48), e[2]])); }
// which guitar the riff grid on the page belongs to: the second one while its card is open. Only the grid asks this; what plays never depends on it
const rfSecond = () => S.view === 'guitar' && seatNow() === 'g2' && seatOn('g2');
const rf2Mine = () => (GUITAR() || {}).harm === 'own', rf2Stored = () => RH.riff2In(S.R.guitar, METER()), rf2Now = () => { const P = GUITAR(), g = doubles() ? null : RH.gSecondLike(P); return g ? rfNow(g) : rfMine() ? P.riff : rfNow(); };
const rfOf = two => (two ? {mine: rf2Mine, stored: rf2Stored, now: rf2Now, cur: rf2Stored, write: q => { const P = GUITAR(); S.R.guitar = Object.assign({}, RH.GUITAR_DEFAULTS, S.R.guitar, P.harm === 'own' ? null : {hpl: P.harm}, {harm: 'own'}, RH.riff2Into(S.R.guitar, q)); }}
  : {mine: rfMine, stored: rfStored, now: () => rfNow(), cur: () => GUITAR().riff, write: rfWrite});
function rfWrite(q) { S.R.guitar = Object.assign({}, RH.GUITAR_DEFAULTS, S.R.guitar, {src: 'riff'}, RH.riffInto(S.R.guitar, q)); }
function setRiff(q, msg) { const g = rfOf(rfSecond()); if (!q) return; if (g.mine() && JSON.stringify(q) === JSON.stringify(g.cur())) return render();   // nothing changed: no undo step
  commit(); g.write(q); rhChanged(); if (msg) setStatus(msg); }
// the riff an edit starts from: your own; with none stored yet, a copy of the one that plays
/* the riff that plays, in a new section beside this one: opened for a chorus, or at half time for a breakdown. This section stays as it is */
const RF_VARY = {open: ['open', 'Open chorus', 'Open chorus: the same riff with ringing chords instead of palm mutes'], half: ['half', 'Half-time breakdown', 'Half-time breakdown: the same riff, every stroke twice as long']};
function riffSection(kind) {
  const v = RF_VARY[kind], q = v && S.prog.length && rfHere() ? (rfMine() ? GUITAR().riff : rfNow()) : null, to = q && RH[kind === 'open' ? 'riffOpen' : 'riffHalf'](q, BAR()); if (!to) return;
  commit(); syncCur(); const cur = S.sections[S.cur], sec = JSON.parse(JSON.stringify(cur)), R = sec.R, used = new Set(S.sections.map(x => x.name)), base = cur.name.replace(/ (open|half)( \d+)?$/, '').trim(), short = base.length > 8 ? base.slice(0, 9).replace(/\s+\S*$/, '').slice(0, 8).trim() : base, full = short + ' ' + v[0]; let name = full; for (let i = 2; used.has(name); i++) name = full + ' ' + i;
  sec.name = name; R.guitar = Object.assign({}, R.guitar, {src: 'riff', locks: null}, RH.riffInto(R.guitar, to)); if (GUITAR().harm === 'own') { const to2 = RH[kind === 'open' ? 'riffOpen' : 'riffHalf'](GUITAR().riff2, BAR()); if (to2) Object.assign(R.guitar, RH.riff2Into(R.guitar, to2)); } let bass = false;
  if (R.bassGen && typeof R.bassGen === 'object') { bass = R.bass === 'gen' && !!RH.bassMine(R.bassGen, METER()); R.bassGen = Object.assign({}, R.bassGen, {locks: null, lockSig: null}, bass ? {mine: 0} : null); }   // (a bass riff of your own was made for the other rhythm: the player takes over, the riff stays stored)
  { const d = drumSec(), st = RH.GUITAR_STYLES.find(s => s.id === to.from) || {}; if (!d.own && d.style !== 'off') R.drums = Object.assign({}, R.drums, kind === 'open' ? {energy: 2} : {style: d.style === 'guide' ? 'guide' : st.fam === 'metal' ? 'breakdown' : 'half'}); }
  S.sections.splice(S.cur + 1, 0, sec); S.song.forEach(e => { if (e.s > S.cur) e.s++; }); rfBar = 0; switchSection(S.cur + 1);
  setStatus('New section ' + name + '. ' + v[2] + (bass ? '. The bass player follows it; your own bass riff is kept' : ''));
}
// a song entry's Riff ending (V.end), for its last pass: needs a guitar riff, whole bars, and a last bar without a rhythm of the chord's own. → 'stop', 'walk' or null
const endOf = V => V && ['stop', 'walk'].includes(V.end) ? V.end : null;
function riffEnding(V, open) {   // open: nothing follows, so there is nowhere to walk to
  const how = endOf(V); if (!how || !gtrOn() || !rfHere() || !S.prog.length) return null; const n = S.prog.reduce((a, s) => a + s.beats, 0) / BAR();
  return n < 1 - 1e-6 || Math.abs(n - Math.round(n)) > 1e-6 || gBarOwn(Math.round(n) - 1) ? null : open ? 'stop' : how;
}
function rfEdit() { const g = rfOf(rfSecond()); if (g.mine()) return g.cur(); if (g.stored()) { setStatus('You already have a riff of your own. Press My riff to edit it, or Replace my riff to start from this one'); return null; } return g.now(); }
// what a click on a step writes: the brush, or an accent when that note is already there
function rfNext(q, beat, i, mod) {
  const c = (RH.riffBeats(q.bars[rfBar] || '', rfGridOf(q))[beat] || '')[i], up = c && c.toUpperCase(), L = rfLetter(); if (!c) return null;
  if (mod === 'tie') return c === '-' ? '.' : '-';
  const same = up === L || 'SUD'.includes(rfBrush) && RH.riffKind(up) === rfBrush;   // (a slide of a style and one you painted look the same: a click with that brush accents either, and leaves it what it is)
  if (mod === 'acc' || mod !== 'drag' && same && !rfPlain(c) && (c === up) === rfAcc) return rfPlain(c) ? c : c === up ? c.toLowerCase() : up;
  return rfPlain(L) || rfAcc ? L : L.toLowerCase();
}
// what a click on the number under a step writes (down: Shift+click, the other way round)
const RF_NOTE = [['+', '+1', 'Each click moves the note one step up the key'], ['-', '−1', 'Each click moves the note one step down the key'], ['8', 'Octave up', 'Moves the note an octave up'], ['-8', 'Octave down', 'Moves the note an octave down'], ['#', '♯', 'A half tone up, for notes outside the key; click again to take it back'], ['0', '0', 'Back to the chord\'s own note']];
function rfNoteNext(m, down) { const n = E.scalePcs(key()).length || 7, d = {'+': 1, '-': -1, '8': n, '-8': -n}[rfNote], sh = m - Math.floor(m);
  if (d) { const to = m + (down ? -d : d); return to < RH.RIFF_LOW || to >= RH.RIFF_TOP + 1 ? null : to; } return rfNote === '0' ? 0 : sh ? m - 0.5 : m + 0.5; }
const rfPitch = s => { const n = Math.floor(s); return (n ? (n > 0 ? '+' : '−') + Math.abs(n) : '0') + (s > n ? '♯' : ''); };
// a cell of six 16ths is wider, and has no triplet
const rfCols = beats => beats.some(b => b.length > 4) ? beats.map(b => (b.length > 4 ? 6 : 4) + 'fr').join(' ') : `repeat(${beats.length},1fr)`;
const rfTripBtn = (act, b, k) => b.length > 4 ? '' : `<button data-act="${act}" data-b="${k}" class="rftrip${b.length === 3 ? ' on' : ''}" title="Beat ${k + 1}: four 16ths or a triplet">${b.length === 3 ? 'Triplet' : '16ths'}</button>`;
function riffCard(two) {
  const P = GUITAR(), G = rfOf(two), mine = G.mine(), q = mine ? G.cur() : G.now(), have = !!G.stored(), n = rfGridOf(q), nc = n.length || n, st = RH.GUITAR_STYLES.find(s => s.id === (two && q ? q.from : P.style)) || {name: ''}; if (!q) return '';
  rfBar = Math.max(0, Math.min(q.bars.length - 1, rfBar)); const bars = q.bars.map(b => RH.riffBeats(b, n).slice(0, nc)), beats = bars[rfBar];
  let held = '.'; for (let k = 1; k <= bars.length && !rfOn(held); k++) { const s = bars[(rfBar - k + bars.length) % bars.length].join('').replace(/-+$/, ''); if (s) { held = s[s.length - 1]; break; } }
  const mini = l => `<span class="rfmini">${l.map(b => `<span>${[...b].map(c => `<i class="${rfOn(c) ? 'k' + cls(c) : c === '-' ? 'kt' : ''}"></i>`).join('')}</span>`).join('')}</span>`;
  const notes = RH.riffNotes(q.bars[rfBar], q.nt && q.nt[rfBar], n.length && n), say = s => { const n = Math.floor(s); return (n ? Math.abs(n) + (Math.abs(n) === 1 ? ' step' : ' steps') + (n > 0 ? ' up' : ' down') + ' the key from the chord\'s own note' : 'the chord\'s own note') + (s > n ? ', a half tone higher' : ''); }, cls = c => { const u = c.toUpperCase(); return RH.riffKind(u) + (/[VWEF]/.test(u) ? ' palm' : ''); };
  const cells = beats.map((b, k) => `<div class="rfbeat"><div class="rfcells" style="grid-template-columns:repeat(${b.length},1fr)">${[...b].map((c, i) => { if (c !== '-') held = c; const up = c.toUpperCase(), a = rfOn(c) && !rfPlain(c) && c === up, name = (RH.RIFF_STRING[up] ? 'string' : (RH.RIFF_KINDS.find(x => x[0] === RH.riffKind(up)) || ['', ''])[1]) + ({Y: ', one note', I: ', one note', B: ', power chord', E: ', one note, muted', F: ', power chord, muted', V: ', one note, muted strokes', W: ', power chord, muted strokes'}[up] || (RH.RIFF_PALM[up] ? ', ' + {pm: 'loose', pmc: 'tight', dead: 'dead'}[RH.RIFF_PALM[up][1]] : RH.RIFF_STRING[up] ? ' ' + RH.RIFF_STRING[up] + ' of 4' : ''));
    return `<button data-act="rfcell" data-b="${k}" data-i="${i}" class="rf ${rfOn(c) ? 'k' + cls(c) : c === '-' && rfOn(held) ? 't k' + cls(held) : ''}${a ? ' a' : ''}" title="beat ${k + 1}, step ${i + 1}: ${name}${a ? ', accented' : ''}">${rfOn(c) ? RF_TAG[up] : c === '-' && rfOn(held) ? '—' : ''}</button>`; }).join('')}</div>
      <div class="rfcells rfnotes" style="grid-template-columns:repeat(${b.length},1fr)">${[...b].map((c, i) => { const s = RH.riffStep((notes[k] || '')[i]); return RH.riffPitched(c) ? `<button data-act="rfnote" data-b="${k}" data-i="${i}" class="rfn${s ? ' on' : ''}" title="Beat ${k + 1}, step ${i + 1}: ${say(s)}. Click: ${{'+': 'a step up. Shift+click: a step down', '-': 'a step down. Shift+click: a step up', '8': 'an octave up. Shift+click: an octave down', '-8': 'an octave down. Shift+click: an octave up', '#': 'a half tone up, or back', '0': 'back to 0'}[rfNote]}">${rfPitch(s)}</button>` : '<span></span>'; }).join('')}</div>
      ${rfTripBtn('rftrip', b, k)}</div>`).join('');
  return `<div class="card riffcard${mine ? '' : ' gen'}">
    <div class="row"><h5 style="margin-right:auto">${two ? 'Guitar 2 · riff' : 'Riff · ' + esc(st.name)}</h5>${two ? '' : (l => l.length ? `<select data-act="rfready" class="rfready" title="Riffs written for this time signature. The one you choose becomes My riff: change it as you like. Undo brings yours back"><option value="">Ready-made riffs…</option>${l.map(([g, n]) => `<optgroup label="${g}">${n.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</optgroup>`).join('')}</select>` : '')(RH.guitarReady(METER()))}${!mine && have ? '<button data-act="rfcopy" title="Your riff becomes a copy of the one shown here">Replace my riff</button>' : ''}
      <span class="seg">${[two ? ['style', 'From the player', 'It plays what is chosen under Plays'] : ['style', 'From the style', 'The style writes the riff'], ['riff', 'My riff', have ? 'Play and edit your own riff' : 'Start your own riff from the one that plays']].map(([v, l, tip]) => `<button data-act="rfsrc" data-v="${v}" class="${(mine ? 'riff' : 'style') === v ? 'on' : ''}" title="${tip}">${l}</button>`).join('')}</span></div>
    <div class="row"><span class="lbl">Bar</span>${bars.map((l, i) => `<button data-act="rfbar" data-v="${i}" data-bar="${i}" class="rftab${i === rfBar ? ' on' : ''}" title="Show bar ${i + 1}">${i + 1}${mini(l)}</button>`).join('')}
      ${mine ? `<span class="seg" style="margin-left:auto" title="How long the riff is before it repeats">${RH.RIFF_LEN.map(v => `<button data-act="rflen" data-v="${v}" class="${bars.length === v ? 'on' : ''}">${v}</button>`).join('')}</span><span class="lbl">bars</span>` : ''}</div>
    ${two ? '' : gBarStrip()}
    <div class="row rfpal"><span class="lbl">Paint</span>${RH.RIFF_KINDS.map(([v, l]) => `<button data-act="rfbrush" data-v="${v}" title="${RF_TIP[v] || l}" class="rfb k${v === '-' ? 't' : v === '.' ? 'r' : v}${rfBrush === v ? ' on' : ''}">${l}</button>`).join('')}
      <button data-act="rfacc" class="${rfAcc ? 'on' : ''}" title="Paint accented notes">Accent</button></div>
    ${/[CM]/.test(rfBrush) ? `<div class="row rfpal"><span class="lbl">Palm mute</span><span class="seg">${[['', 'From the menu', 'As the Palm mute menu of the guitar says, and it changes with it'], ['pm', 'Loose', 'The palm rests lightly: the note still rings a little'], ['pmc', 'Tight', 'Short and dry'], ['dead', 'Dead', 'Almost no pitch left']].map(([v, l, tip]) => `<button data-act="rfmute" data-v="${v}" class="${rfMute === v ? 'on' : ''}" title="${tip}">${l}</button>`).join('')}</span></div>` : ''}
    ${rfBrush === 'Á' ? `<div class="row rfpal"><span class="lbl" title="The chord's four upper strings, from the lowest to the highest. On a chord with fewer strings the lowest numbers play the same one">String</span><span class="seg">${[['Á', '1 lowest'], ['É', '2'], ['Í', '3'], ['Ó', '4 highest']].map(([v, l]) => `<button data-act="rfstring" data-v="${v}" class="${rfString === v ? 'on' : ''}" title="Paint string ${RH.RIFF_STRING[v]} of the chord's four upper strings">${l}</button>`).join('')}</span><span class="gshint">The chord's own low note is under Low note.</span></div>` : ''}
    ${rfBrush === 'T' ? `<div class="row rfpal"><span class="lbl">Tremolo</span><span class="seg">${[[0, 'One note', 'Picks the chord\'s low note'], [1, 'Power chord', 'Picks the low note and its fifth together']].map(([v, l, tip]) => `<button data-act="rftwo" data-v="${v}" class="${+rfTwo === v ? 'on' : ''}" title="${tip}">${l}</button>`).join('')}</span><span class="seg">${[['', 'Open', 'The strings ring'], ['own', 'Muted', 'The muted tremolo of Odin x Ari itself; other sounds get muted strokes'], ['strokes', 'Muted strokes', 'Fast single palm-muted notes, with every sound']].map(([v, l, tip]) => `<button data-act="rfpalm" data-v="${v}" class="${rfPalm === v ? 'on' : ''}" title="${tip}">${l}</button>`).join('')}</span></div>` : ''}
    <div class="row rfpal"><span class="lbl" title="What a click on the number under a note does">Note</span>${RF_NOTE.map(([v, l, tip]) => `<button data-act="rfpitch" data-v="${v}" title="${tip}" class="${rfNote === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="rfgrid${nc > 4 ? ' many' : ''}" style="grid-template-columns:${rfCols(beats)}">${cells}</div>
    <div class="row"><span class="gshint" style="flex:1;min-width:200px">${mine ? 'Click or drag to paint. Click a note again to accent it. Shift+click: hold. Click the number under a note to move it as chosen under Note.' : two && /^[3568]$/.test(P.harm) ? 'This is the first guitar\'s riff, which it plays in harmony. Paint on it for a riff of its own; from then on it plays these notes.' : have ? (two ? 'The player' : 'The style') + ' plays. Your own riff is kept under My riff.' : `This is ${two && RH.gHarmPart(P) === 'pick' ? 'close to ' : ''}what the ${two ? 'second guitar' : 'style'} plays. Paint on it to make it your own.`}</span>
      ${mine ? `${bars.length > 1 ? '<button data-act="rfdup" data-v="next" title="Copy this bar onto the next one">Copy to next bar</button><button data-act="rfdup" data-v="all" title="Every bar plays this one">Copy to all</button>' : ''}<button data-act="rfclear" title="Only rests in this bar">Clear bar</button>` : ''}</div>
    ${S.prog.length && !two ? `<div class="row"><span class="lbl" title="The same riff for another part of the song. This section stays as it is">New section</span>${Object.keys(RF_VARY).map(k => `<button data-act="rfvary" data-v="${k}" title="${RF_VARY[k][2]}, in a new section next to this one">${RF_VARY[k][1]}</button>`).join('')}</div>` : ''}
  </div>`;
}
/* the bass guitar's riff on a grid (𝄢 Bass → Bass guitar): what the player plays, or your own (S.R.bassGen.mine, .riff; see bassRiffEvents). The same handling as the guitar's riff card */
let bfBar = 0, bfBrush = 'N', bfNote = 'R', bfAcc = false;
const bfHere = () => bPlayer() && S.R.bass === 'gen' && S.prog.length > 0;
const bfMine = () => S.R.bass === 'gen' && !!RH.bassMine(S.R.bassGen, METER());
const bfStored = () => RH.bassRiffNorm(RH.riffIn(BG(), METER()));
// the player's line (or another way of playing it) as a riff
function bfFrom(o) { const B = Object.assign({}, BG(), {mine: 0}, o), was = S.R.bassGen; let evs; S.R.bassGen = B; try { evs = bassRaw(B.seed, !o); } finally { S.R.bassGen = was; }
  return RH.bassRiffFrom(evs, SP(), Object.assign({}, S.R, {meter: METER(), _keys: S.prog.map((_, i) => slotKey(i)), _after: afterChord()}), bTuned(B), S.vel); }
const bfNow = () => bfFrom(null);
const BF_TAG = {N: '●', G: 'g', X: '✕', S: 'S', P: 'P', M: 'M', L: '↗', H: 'h', D: 'p', F: '↘', Z: '◇'}, BF_COL = {N: 'R', G: 'X', X: 'X', S: 'P', P: 'T', M: 'C', L: 'S', H: 'U', D: 'D', F: 'M', Z: 'Z'};   // the guitar card's colours
const BF_TIP = {N: 'An ordinary note', G: 'A soft, short ghost note', X: 'A dead note: a click without a clear pitch', S: 'Slapped with the thumb', P: 'Popped with a finger: best on the octave', M: 'Short and a little softer', L: 'Slides into the note from two steps of the key below', H: 'Picks the note and hammers on the next note of the key', D: 'Picks the next note of the key and pulls off to the note', F: 'Slides off at the end of the note', Z: 'A harmonic, an octave up', '-': 'Holds the note before it', '.': 'Silence'};
const bfPlain = c => c === '-' || c === '.', bfNoteName = c => { const s = RH.bassStep(c); return s == null ? RH.BASS_NOTE_NAMES[c] || 'Root' : Math.abs(s) + (Math.abs(s) === 1 ? ' step' : ' steps') + (s > 0 ? ' up' : ' down') + ' the key from the root'; };
function bfWrite(q) { const B = BG(); Object.assign(B, RH.riffInto(B, q)); B.mine = 1; }
function setBassRiff(q, msg) { if (!q) return; if (bfMine() && JSON.stringify(q) === JSON.stringify(bfStored())) return render(); commit(); bfWrite(q); rhChanged(); if (msg) setStatus(msg); }
function bfEdit() { if (bfMine()) return bfStored(); if (bfStored()) { setStatus('You already have a bass riff of your own. Press My riff to edit it, or Replace my riff to start from this one'); return null; } return bfNow(); }
function bfNext(q, beat, i, mod) {
  const c = (RH.bassRiffBeats(q.bars[bfBar] || '', rfGridOf(q))[beat] || '')[i], up = c && c.toUpperCase(); if (!c) return null;
  if (mod === 'tie') return c === '-' ? '.' : '-';
  if (mod === 'acc' || mod !== 'drag' && up === bfBrush && !bfPlain(c) && (c === up) === bfAcc) return bfPlain(c) ? c : c === up ? c.toLowerCase() : up;
  return bfPlain(bfBrush) || bfAcc ? bfBrush : bfBrush.toLowerCase();
}
// a step that was empty gets the note of the Note row; a note that is there keeps its own
const bfPut = (q, b, i, v) => { const c = (RH.bassRiffBeats(q.bars[bfBar] || '', rfGridOf(q))[b] || '')[i]; return RH.bassRiffSet(q, bfBar, b, i, v, c && !RH.bassHit(c) && v && RH.bassHit(v) ? (/^[-+]$/.test(bfNote) ? 'R' : bfNote) : null, BAR()); };
// what a click on the note under a step writes: the chosen note, or a step of the key up or down from the one it has
function bfNoteNext(c, down) { if (!down && !/^[-+]$/.test(bfNote)) return bfNote; const s = RH.bassStep(c), at = s != null ? s : {3: 2, 5: 4, 8: 7}[c] || 0, d = down || bfNote === '-' ? -1 : 1; return RH.bassStepChar(Math.max(-7, Math.min(13, at + d))); }
function bassRiffCard() {
  const mine = bfMine(), q = mine ? bfStored() : bfNow(), have = !!bfStored(), n = rfGridOf(q), nc = n.length || n; if (!q) return '';
  bfBar = Math.max(0, Math.min(q.bars.length - 1, bfBar)); const bars = q.bars.map(b => RH.bassRiffBeats(b, n).slice(0, nc)), beats = bars[bfBar], notes = RH.bassRiffNotes(q.bars[bfBar], q.nt[bfBar], n.length && n), hit = RH.bassHit, kind = c => 'k' + BF_COL[c.toUpperCase()];
  let held = '.'; for (let k = 1; k <= bars.length && !hit(held); k++) { const s = bars[(bfBar - k + bars.length) % bars.length].join('').replace(/-+$/, ''); if (s) { held = s[s.length - 1]; break; } }
  const mini = l => `<span class="rfmini">${l.map(b => `<span>${[...b].map(c => `<i class="${hit(c) ? kind(c) : c === '-' ? 'kt' : ''}"></i>`).join('')}</span>`).join('')}</span>`;
  const label = c => { const s = RH.bassStep(c); return s == null ? (c === '>' ? '→' : c) : (s > 0 ? '+' : '−') + Math.abs(s); };
  const cells = beats.map((b, k) => `<div class="rfbeat"><div class="rfcells" style="grid-template-columns:repeat(${b.length},1fr)">${[...b].map((c, i) => { if (c !== '-') held = c; const up = c.toUpperCase(), a = hit(c) && c === up, name = (RH.BASS_KINDS.find(x => x[0] === up) || ['', ''])[1];
    return `<button data-act="bfcell" data-b="${k}" data-i="${i}" class="rf ${hit(c) ? kind(c) : c === '-' && hit(held) ? 't ' + kind(held) : ''}${a ? ' a' : ''}" title="beat ${k + 1}, step ${i + 1}: ${name}${a ? ', accented' : ''}">${hit(c) ? BF_TAG[up] : c === '-' && hit(held) ? '—' : ''}</button>`; }).join('')}</div>
      <div class="rfcells rfnotes" style="grid-template-columns:repeat(${b.length},1fr)">${[...b].map((c, i) => { const x = (notes[k] || '')[i] || 'R'; return hit(c) ? `<button data-act="bfnote" data-b="${k}" data-i="${i}" class="rfn${x !== 'R' ? ' on' : ''}" title="Beat ${k + 1}, step ${i + 1}: ${esc(bfNoteName(x))}. Click: the note chosen above. Shift+click: a step down the key">${label(x)}</button>` : '<span></span>'; }).join('')}</div>
      ${rfTripBtn('bftrip', b, k)}</div>`).join('');
  return `<div class="card riffcard bassriff${mine ? '' : ' gen'}">
    <div class="row"><h5 style="margin-right:auto">Riff</h5>${!mine && have ? '<button data-act="bfcopy" data-v="now" title="Your riff becomes a copy of the one shown here">Replace my riff</button>' : ''}${mine ? `<button data-act="bfcopy" data-v="lock" title="Your riff becomes the rhythm and the notes of the ${GUITAR() ? 'guitar riff' : 'chords'}, as a bass player would play them">Copy the ${GUITAR() ? 'guitar' : 'chords'}</button>` : ''}
      <span class="seg">${[['player', 'From the player', 'The player decides what to play'], ['mine', 'My riff', have ? 'Play and edit your own bass riff' : 'Start your own bass riff from the one that plays']].map(([v, l, tip]) => `<button data-act="bfsrc" data-v="${v}" class="${(mine ? 'mine' : 'player') === v ? 'on' : ''}" title="${tip}">${l}</button>`).join('')}</span></div>
    <div class="row"><span class="lbl">Bar</span>${bars.map((l, i) => `<button data-act="bfbar" data-v="${i}" data-bar="${i}" class="rftab${i === bfBar ? ' on' : ''}" title="Show bar ${i + 1}">${i + 1}${mini(l)}</button>`).join('')}
      ${mine ? `<span class="seg" style="margin-left:auto" title="How long the riff is before it repeats">${RH.RIFF_LEN.map(v => `<button data-act="bflen" data-v="${v}" class="${bars.length === v ? 'on' : ''}">${v}</button>`).join('')}</span><span class="lbl">bars</span>` : ''}</div>
    <div class="row rfpal"><span class="lbl">Paint</span>${RH.BASS_KINDS.map(([v, l]) => `<button data-act="bfbrush" data-v="${v}" title="${BF_TIP[v]}" class="rfb ${v === '-' ? 'kt' : v === '.' ? 'kr' : kind(v)}${bfBrush === v ? ' on' : ''}">${l}</button>`).join('')}
      <button data-act="bfacc" class="${bfAcc ? 'on' : ''}" title="Paint accented notes">Accent</button></div>
    <div class="row rfpal"><span class="lbl" title="Which note a new step plays, and what a click on the letter under a step writes">Note</span>${[['R', 'Root', 'The bass note of the chord'], ['3', '3rd', 'The chord\'s third'], ['5', '5th', 'The chord\'s fifth'], ['8', 'Octave', 'The root an octave up'], ['>', '→ Lead', 'Leads into the next chord, on the last note before it changes'], ['+', '+1 step', 'Each click under a step moves its note one step up the key'], ['-', '−1 step', 'Each click under a step moves its note one step down the key']].map(([v, l, tip]) => `<button data-act="bfpitch" data-v="${v}" title="${tip}" class="${bfNote === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="rfgrid${nc > 4 ? ' many' : ''}" style="grid-template-columns:${rfCols(beats)}">${cells}</div>
    <div class="row"><span class="gshint" style="flex:1;min-width:200px">${mine ? 'Click or drag to paint. Click a note again to accent it. Shift+click: hold. Click the letter under a note to give it the note chosen above.' : have ? 'The player plays. Your own riff is kept under My riff.' : 'This is what the player plays. Paint on it to make it your own.'}</span>
      ${mine ? `${bars.length > 1 ? '<button data-act="bfdup" data-v="next" title="Copy this bar onto the next one">Copy to next bar</button><button data-act="bfdup" data-v="all" title="Every bar plays this one">Copy to all</button>' : ''}<button data-act="bfclear" title="Only rests in this bar">Clear bar</button>` : ''}</div>
  </div>`;
}
// the guitar styles by their groups, for the menus
const famOf = f => RH.GUITAR_STYLES.filter(s => (s.grp || (s.modern ? 'modern' : s.fam)) === f);
const fams = [['rock', 'Rock'], ['metal', 'Metal'], ['modern', 'Modern metal'], ['clean', 'Clean'], ['picked', 'Picked'], ['soul', 'Funk and soul'], ['pop', 'Pop and indie'], ['post', 'Post-rock'], ['roots', 'Blues and country'], ['jazz', 'Jazz']];
let gMore = false;
function guitarCard() {
  const P = GUITAR(), G = RH.G, plug = GP(), st = RH.GUITAR_STYLES.find(s => s.id === P.style), opt = (v, l, cur) => `<option value="${v}"${cur === v ? ' selected' : ''}>${esc(l)}</option>`;
  const sel = (k, opts, tip) => `<select data-act="gsel" data-k="${k}" title="${tip}">${opts.map(([v, l]) => opt(v, l, P[k])).join('')}</select>`;
  const set = (k, opts, cur, tip) => `<select data-act="gset" data-k="${k}" title="${tip}">${opts.map(([v, l]) => opt(v, l, cur)).join('')}</select>`;
  const styles = `<select data-act="gsel" data-k="style" title="How the guitar plays the chords">${opt('pattern', 'Your pattern', P.style)}${fams.map(([f, l]) => `<optgroup label="${l}">${famOf(f).map(s => opt(s.id, s.name, P.style)).join('')}</optgroup>`).join('')}</select>`;
  let info = '';
  if (S.prog.length) {
    const pl = gSongShapes(), seen = new Set(), l = []; pl.forEach((x, i) => { const s = E.chordName(sch(S.prog[i]), slotKey(i)) + ' ' + gShapeName(x); if (!seen.has(s)) { seen.add(s); l.push(`<span>${esc(s)}</span>`); } });
    const fr = [].concat(...pl.map(x => x.notes.map(n => n.f))), chug = P.style !== 'pattern' && /[Cc]/.test(JSON.stringify(st.m)), own = P.ped === 'chord' || P.ped === 'auto' && st.chug !== 'pedal', deep = G.DEEP(plug.tuning), d = st.fam === 'metal' && G.sink(pl[0].ped, pl[0].pos, G.OPEN(plug.tuning), deep) || pl[0].ped;
    info = `<div class="gfrets" title="Strings from low to high: the fret, 0 open, x not played">${l.join('')}<span>frets ${Math.min(...fr)}–${Math.max(...fr)}</span></div>`
      + (chug ? `<div class="gnote">${own ? deep.length && st.fam === 'metal' ? 'Chugs on the lowest note of each chord, on the low strings where the guitar has it there.' : 'Chugs on the lowest note of each chord.' : `Chugs stay on ${esc(E.noteName(E.mod12(d.p), key()))}: ${d.f ? 'fret ' + d.f + ' of the' : 'the open'} ${d.s}th string.`}</div>` : '');
  }
  const also = chordsToo(), bass = S.R.bass !== 'gen' && also ? '' : S.R.bass === 'gen' ? bassSplit() ? ' Your 𝄢 Bass line keeps playing on its own track.' : plug.keys && !GOUT() ? ' The bass shares the guitar\'s track: give it its own under ⇶ Outputs.' : ' Your 𝄢 Bass line keeps playing.' : bassSplit() ? ' The bass keeps playing on its own track.' : ' The guitar\'s low strings are the bass.';
  const seg = `<span class="seg">${RH.GUITAR_POS.map(([v, l]) => `<button data-act="gpos" data-v="${v}" class="${P.pos === v ? 'on' : ''}">${l}</button>`).join('')}</span>`;
  const still = !!(st && st.pick) && !rfMine();   // a picked style rings by itself and strums nothing: Gate, Strum and Palm mute would do nothing
  const pct = (k, l, tip) => { const v = Math.round((P[k] == null ? S.R[k] || 0 : P[k]) * 100); return `<span class="lbl" title="${tip}">${l}</span><span class="row"><input type="range" min="0" max="100" value="${v}" data-act="grange" data-k="${k}"><span class="rv">${v}%</span></span>`; };
  const strum = P.strum == null ? S.R.strum || 0 : P.strum;
  return `<div class="card pianocard"><h5>🎸 Guitar</h5><div class="row"><button data-act="gtron" class="${gtrOn() ? 'on' : ''}">${gtrOn() ? 'On' : 'Off'}</button>${rfMine() ? '' : '<button data-act="groll" class="on" style="margin-left:auto" title="Another variation of the same style">🎲 New variation</button>'}</div>
      ${also && plug.keys && gtrOn() && !GOUT() ? `<div class="gnote gwarn">Chords and guitar share this track, so ${esc(plug.name)} plays the chords too. Give one of them its own track under Guitar setup, or turn Chords off.</div>` : ''}
      <div class="kv" style="margin-top:8px">
        <span class="lbl">Style</span>${styles}
        <span class="lbl">Chords</span>${sel('shape', st && st.pick ? RH.GUITAR_SHAPE.filter(x => RH.gPickShape(x[0])) : RH.GUITAR_SHAPE, 'Which notes of the chord the guitar plays. Thirds and Sixths: two high notes, low notes and chugs stay on the root. Blues shuffle: the fifth on one beat, the sixth on the next; turn Swing up for the shuffle')}
        ${still && !st.mut ? '' : `<span class="lbl">Palm mute</span>${sel('mute', RH.GUITAR_MUTE, 'How the muted hits of a style sound')}`}
        <span class="lbl">Fills</span>${sel('fill', RH.GUITAR_FILL, 'Short runs or chugs at the end of a bar that lead into the next chord')}
        ${rfMine() ? '' : `<span class="lbl" title="From the plain riff to more variation, extra chugs and fills">Simple–Busy</span><span class="row"><input type="range" min="0" max="100" value="${Math.round(P.amt * 100)}" data-act="grange" data-k="amt"><span class="rv">${Math.round(P.amt * 100)}%</span></span>`}
</div>
      <button class="ghost gsetbtn" data-act="gmore" title="The finer settings of the style">${gMore ? '▾' : '▸'} More${gMore ? '' : ': notes, techniques, picking, strum'}</button>
      ${gMore ? `<div class="kv">${!rfMine() && P.style !== 'pattern' && (st.fam === 'rock' || st.fam === 'metal') && /^[34]\/4$/.test(METER()) ? `<span class="lbl">Muted notes in</span>${sel('sub', RH.GUITAR_SUB, 'The subdivision of the muted runs')}` : ''}
        ${!rfMine() && P.style !== 'pattern' && (st.fam === 'rock' || st.fam === 'metal') && (/^[34]\/4$/.test(METER()) || st.id === 'tremline') && (P.shape === 'auto' ? st.shape : P.shape) !== 'boogie' ? `<span class="lbl">Riff notes</span>${sel('move', RH.GUITAR_MOVE, 'Rock and metal riffs step away to other notes of the key and come home again. Darker: also to two tense notes, the one right above the key\'s home note and the tritone (in E minor F and B flat), under every chord. Best in minor keys. Or every hit stays on the chord')}` : ''}
        ${!rfMine() && !/^(pattern|trem|arena)$/.test(P.style) && (st.fam === 'rock' || st.fam === 'metal') && /^[34]\/4$/.test(METER()) ? `<span class="lbl">Techniques</span>${sel('tech', RH.GUITAR_TECH, 'Slides, hammer-ons, pull-offs and, in metal, squeals. A few: at most one at the end of every fourth bar. More: every second bar')}` : ''}
        ${!/^(trem|tremline|pattern)$/.test(st.id) ? `<span class="lbl">Picking</span>${sel('pick', RH.GUITAR_PICK, 'From the style: downstrokes for 8ths and slower, alternate for faster notes. Or all downstrokes, or alternate throughout')}` : ''}
        ${still ? '' : `<span class="lbl" title="How fast the guitar's strokes go through the strings. Off: as the style plays them">Strum</span><span class="seg">${[[0, 'Off'], [12, 'Tight'], [25, 'Guitar'], [45, 'Slow'], [80, 'Harp']].map(([v, l]) => `<button data-act="gstrum" data-v="${v}" class="${strum === v ? 'on' : ''}">${l}</button>`).join('')}</span>${pct('gate', 'Gate', 'How long the guitar\'s notes last')}`}${pct('accent', 'Accents', 'How much louder the guitar\'s accents are')}</div>` : ''}
      ${info}<div class="gnote">${P.style === 'pattern' ? 'The guitar strums the pattern chosen in ▦ Rhythm.' : rfMine() ? 'Your own riff plays. Choosing a style plays the style again and keeps your riff.' : P.src === 'riff' ? 'Your own riff plays in 4/4 and 3/4. In this time signature the style plays.' : also ? 'The style sets the guitar\'s rhythm. The patterns in ▦ Rhythm are for the chords; a chord with its own rhythm brings the guitar along.' : 'The style sets the rhythm. The patterns in ▦ Rhythm only apply to chords with their own rhythm.'}${bass}</div>
      <button class="ghost gsetbtn" data-act="gsetup" title="The guitar sound, its track, the tuning and where the hand plays">${gSetup ? '▾' : '▸'} Guitar setup: ${esc(plug.name)} · ${esc(G.TUNINGS.find(x => x[0] === plug.tuning)[1])}</button>
      ${gSetup ? `${VST ? '<div class="gnote">The guitar goes out on MIDI channel 4, the chords on channel 1 (⇶ Outputs).</div>' : `<div class="row"><span class="seg" title="Which track the guitar and the chords play on (the same setting as in ⇶ Outputs)">${[['here', 'With the chords'], ['gtr', 'Guitar on a Part'], ['chords', 'Chords on a Part']].map(([v, l], i) => `<button data-act="outgtr" data-v="${v}" class="${GOUT() === i ? 'on' : ''}">${l}</button>`).join('')}</span></div>
      ${GOUT() ? `<div class="gnote">${GOUT() === 1 ? 'The guitar plays on its own track (ChordWorks Part: Guitar).' : 'The guitar plays on this track, the chords on theirs (ChordWorks Part: Chords).'}</div>` : ''}`}<div class="kv" style="margin-top:8px"><span class="lbl">Guitar sound</span>${set('plug', G.PLUGS.map(x => [x.id, x.name]), plug.id, 'General works with every guitar sound. For Odin, ChordWorks also sends the notes that choose the articulation and the string')}
        <span class="lbl">Tuning</span>${set('tuning', G.TUNINGS.map(x => [x[0], x[1]]), plug.tuning, 'Six strings, or seven or eight for low riffs. In My riff, notes moved down reach the low strings')}
        ${G.DEEP(plug.tuning).length ? `<span class="lbl">Low power chords</span>${set('lowPow', [['on', 'On the low strings'], ['off', 'On the usual six']], plug.lowPow ? 'on' : 'off', 'Where rock and metal styles play their power chords. In a drop tuning one finger holds them on the low strings. A chord whose root has no lower octave stays where it is')}` : ''}
        <span class="lbl">Position</span>${seg}
        <span class="lbl">Chugs on</span>${sel('ped', RH.GUITAR_PED, 'The note of the single muted hits')}
        ${plug.keys ? `<span class="lbl">Notes</span>${set('oct', [['0', 'As written'], ['12', 'An octave up'], ['-12', 'An octave down']], String(plug.oct), 'Change this if the plugin plays in the wrong octave')}
        ${G.DEEP(plug.tuning).length ? '' : `<span class="lbl">Strings</span>${set('str', G.STR, plug.auto ? 'auto' : plug.use, 'Which notes get a string key, so the plugin plays them where ChordWorks places them on the neck. Automatic: single notes and the plugin\'s own power chords; other chords are struck in one quick stroke')}`}
        ${G.PLUGS.find(x => x.id === plug.id).pow ? `<span class="lbl">Power chords</span>${set('pow', G.POW, plug.powMode, 'Automatic: one note and the plugin\'s own power chord key, which adds the fifth; chords it cannot build are struck with all strings together. Every string: ChordWorks sends the root, the fifth and the octave')}` : ''}` : ''}</div>
        ${G.DEEP(plug.tuning).length ? `<div class="gnote">${plug.keys ? 'In the plugin: the tuning 8str F# Standard, Keyswitch Latching off. ' : ''}The line of a metal style (chugs, single notes, tremolo) plays on the low strings; ${plug.lowPow ? 'the power chords of rock and metal styles go there too' : 'chords stay on the usual six'}. In My riff: Note → Octave down.</div>` : plug.keys ? '<div class="gnote">In the plugin: the same six-string tuning, Keyswitch Latching off.</div>' : ''}` : ''}</div>`;
}
// the second guitar's card
function secondCard() {
  const P = GUITAR(), on = gtrOn() && !!P.harm, opt = (v, l, cur) => `<option value="${v}"${cur === v ? ' selected' : ''}>${esc(l)}</option>`;
  return `<div class="card pianocard"><h5>🎸 Second guitar</h5><div class="row"><button data-act="g2on" class="${on ? 'on' : ''}">${on ? 'On' : 'Off'}</button>${on && RH.gHarmOwn(P.harm) && P.harm !== 'own' && !doubles() ? '<button data-act="g2roll" class="on" style="margin-left:auto" title="Another variation for the second guitar. The first one stays as it is">🎲 New variation</button>' : ''}</div>
      ${on ? `<div class="kv" style="margin-top:8px"><span class="lbl">Plays</span><select data-act="gsel" data-k="harm" title="With the first guitar: its riff again, as a second player would play it, or a third, a fifth, a sixth or an octave higher, low chugs doubled. Or a part of its own: long chords over a chugging riff, picked chords beside strumming, or any other style. With “Fits the first guitar”, ChordWorks chooses the part">${(o => `<optgroup label="With the first guitar">${o.filter(x => /^[13568]$/.test(x[0])).map(([v, l]) => opt(v, l, P.harm)).join('')}</optgroup><optgroup label="A part of its own">${P.harm === 'own' || rf2Stored() ? opt('own', 'My riff', P.harm) : ''}${o.filter(x => RH.gHarmOwn(x[0])).map(([v, l]) => opt(v, l, P.harm)).join('')}</optgroup>`)(RH.GUITAR_HARM)}${fams.map(([f, l]) => `<optgroup label="${l}">${famOf(f).map(s => opt('s:' + s.id, s.name, P.harm)).join('')}</optgroup>`).join('')}</select></div>
      <div class="gnote">${P.harm === 'auto' ? `Second guitar: ${doubles() ? 'doubles the first one under the solo' : esc(RH.gHarmName(P))}. ` : P.harm === '1' ? 'The first guitar\'s part again, a hair later or softer on each stroke. Pan the two apart. ' : P.harm === 'own' ? 'Your own riff plays. Choosing something else under Plays keeps it. ' : ''}${VST ? 'It goes out on MIDI channel 5: give it an instrument track of its own.' : 'It plays on a track of its own (ChordWorks Part: Guitar 2).'}</div>` : `<div class="gnote">Another player beside the first guitar: the same riff, the riff in harmony, or a part of its own.${gtrOn() ? '' : ' It needs the first guitar, which comes on with it.'}</div>`}</div>`;
}
/* ---- the band: the four guitars in a row, and line-ups to start from.
   g: the first guitar's style, h: what the second plays (P.harm), l and l2: the leads. A band sets only these; chords, bass, drums and tempo stay */
const BANDS = [
  {id: 'twin', grp: 'Metal', name: 'Classic metal: twin leads', g: 'gallop', h: '1', l: {style: 'lg:twin', role: 'all'}, l2: {role: 'harm', with: '3'}},
  {id: 'msolo', grp: 'Metal', name: 'Metal solo over chugs', g: 'chug8', h: '1', l: {style: 'lg:shred', role: 'all'}},
  {id: 'mtrade', grp: 'Metal', name: 'Metal: two solos trade', g: 'chug8', h: '1', l: {style: 'lg:shred', role: 'all'}, l2: {role: 'turns', turn: 2, with: '3', style: 'lg:blues'}},
  {id: 'neo', grp: 'Metal', name: 'Metal: neoclassical, solo in harmony', g: 'chug8', h: '1', l: {style: 'lg:neo', role: 'all'}, l2: {role: 'harm', with: '3', style: 'lg:neo'}},
  {id: 'tapsolo', grp: 'Metal', name: 'Metal: tapping solo', g: 'chug8', h: '1', l: {style: 'lg:tap', role: 'all'}},
  {id: 'fast', grp: 'Metal', name: 'Fast riff with lead fills', g: 'chug16', h: '1', l: {style: 'lg:shred', role: 'fill'}},
  {id: 'harmriff', grp: 'Metal', name: 'Gallop, open notes in thirds', g: 'gallop', h: '3'},
  {id: 'black', grp: 'Metal', name: 'Tremolo line in thirds', g: 'tremline', h: '3'},
  {id: 'modern', grp: 'Metal', name: 'Modern metal: riff, long chords and a clean line', g: 'synco2', h: 'long', l: {style: 'lg:clean', role: 'all'}},
  {id: 'blackm', grp: 'Metal', name: 'Tremolo riff and tremolo melody', g: 'trem', h: '1', l: {style: 'lg:trem', role: 'all'}},
  {id: 'rsolo', grp: 'Rock and blues', name: 'Rock solo over driving 8ths', g: 'rock8', h: '1', l: {style: 'lg:rock', role: 'all'}},
  {id: 'hard', grp: 'Rock and blues', name: 'Hard rock with answers', g: 'open8', h: 'long', l: {style: 'lg:rock', role: 'answer'}},
  {id: 'rtrade', grp: 'Rock and blues', name: 'Rock: two solos trade', g: 'rock8', h: '1', l: {style: 'lg:rock', role: 'all'}, l2: {role: 'turns', turn: 2, with: '3', style: 'lg:blues'}},
  {id: 'blues', grp: 'Rock and blues', name: 'Blues with answers', g: 'shuffle', l: {style: 'lg:blues', role: 'answer', feel: 'triplet'}},
  {id: 'ballad', grp: 'Rock and blues', name: 'Ballad with a slow solo', g: 'pickintro', l: {style: 'lg:ballad', role: 'all'}},
  {id: 'intro', grp: 'Clean and pop', name: 'Clean intro, two guitars', g: 'pickintro', h: 's:pickdark'},
  {id: 'pop', grp: 'Clean and pop', name: 'Pop: mutes, picked chords and a hook', g: 'popmute', h: 'pick', l: {style: 'lg:pop', role: 'all'}},
  {id: 'indie', grp: 'Clean and pop', name: 'Indie: 8ths, octaves and a clean line', g: 'indie8', h: 's:indieoct', l: {style: 'lg:clean', role: 'all'}},
  {id: 'post', grp: 'Clean and pop', name: 'Post-rock: tremolo and long chords', g: 'postrock', h: 'long'},
  {id: 'postlead', grp: 'Clean and pop', name: 'Post-rock: big chords and a tremolo melody', g: 'arena', h: 'long', l: {style: 'lg:trem', role: 'all'}},
  {id: 'funk', grp: 'Groove and roots', name: 'Funk: chords and a muted line', g: 'funk16', h: 's:funkline'},
  {id: 'funks', grp: 'Groove and roots', name: 'Funk: chords and a soul lead', g: 'funk16', l: {style: 'lg:soul', role: 'all'}},
  {id: 'soul', grp: 'Groove and roots', name: 'Soul: backbeat, double stops and answers', g: 'soul', h: 's:soul3', l: {style: 'lg:soul', role: 'answer'}},
  {id: 'country', grp: 'Groove and roots', name: 'Country: boom-chick, sixths and fills', g: 'country', h: 's:country6', l: {style: 'lg:country', role: 'fill'}},
  {id: 'csolo', grp: 'Groove and roots', name: 'Country: boom-chick and a lead', g: 'country', l: {style: 'lg:country', role: 'all'}},
  {id: 'jazz', grp: 'Groove and roots', name: 'Jazz: four to the bar and a jazz line', g: 'four', l: {style: 'lg:jazz', role: 'all'}},
  {id: 'tune', grp: 'No rhythm guitar', name: 'One lead: a melody', l: {style: 'lg:twin', role: 'all'}},
  {id: 'slow', grp: 'No rhythm guitar', name: 'One lead: slow solo', l: {style: 'lg:ballad', role: 'all'}},
  {id: 'solo', grp: 'No rhythm guitar', name: 'One lead: metal solo', l: {style: 'lg:shred', role: 'all'}},
  {id: 'hook', grp: 'No rhythm guitar', name: 'One lead: pop hook', l: {style: 'lg:pop', role: 'all'}},
  {id: 'dot', grp: 'No rhythm guitar', name: 'One lead: dotted line for a delay', l: {style: 'lg:delay', role: 'all'}},
  {id: 'amb', grp: 'No rhythm guitar', name: 'One lead: clean line', l: {style: 'lg:clean', role: 'all'}},
  {id: 'disco', grp: 'No rhythm guitar', name: 'One lead: muted funk line', l: {style: 'lg:funk', role: 'all'}},
  {id: 'duo', grp: 'No rhythm guitar', name: 'Two leads in thirds', l: {style: 'lg:twin', role: 'all'}, l2: {role: 'harm', with: '3'}},
  {id: 'duel', grp: 'No rhythm guitar', name: 'Two solos trade', l: {style: 'lg:shred', role: 'all'}, l2: {role: 'turns', turn: 2, with: '3', style: 'lg:blues'}}];
// the line-up that plays now, if it is one of the list
const bandNow = () => { const P = GUITAR(), g = gtrOn(), is = (k, w) => { const L = LEAD(k); return !w ? !leadOn(k) : leadOn(k) && (!w.style || L.style === w.style) && (leadTrip(L) ? 'triplet' : 'straight') === (w.feel || 'straight') && (k === 'lead' ? L.role || 'auto' : leadRole(L)) === w.role && (!w.with || String(L.with || '3') === w.with) && (!w.turn || +(L.turn || 2) === w.turn); };
  return BANDS.find(b => (b.g ? g && !rfMine() && P.style === b.g && (P.harm || '') === (b.h || '') : !g) && is('lead', b.l) && is('lead2', b.l2) && !LEAD_KEYS.some(k => leadOn(k) && ldMine(k))); };
function setBand(id) {
  const b = BANDS.find(x => x.id === id); if (!b) return; const was = (S.R.guitar || {}).style, sw = S.R.swing || 0, chords = S.M.playChords, locks = LEAD_KEYS.some((k, i) => b[i ? 'l2' : 'l'] && S.R[k] && S.R[k].locks && Object.keys(S.R[k].locks).length);
  asOne(() => {
    if (b.g) { if (!gtrOn()) switchGuitar(true); S.R.guitar = Object.assign({}, S.R.guitar, {style: b.g, src: 'style', shape: 'auto', harm: b.h || ''}); }
    else if (GUITAR()) S.R.guitar = Object.assign({}, S.R.guitar, {on: false});
    guitarSwing(was);
    LEAD_KEYS.forEach((k, i) => { const w = b[i ? 'l2' : 'l'], old = S.R[k] && typeof S.R[k] === 'object' ? S.R[k] : null; if (!w) { if (old) S.R[k] = Object.assign({}, old, {on: false}); return; }
      S.R[k] = Object.assign({style: b.l.style, seed: 1 + Math.floor(Math.random() * 999999)}, old, {on: true, play: true, tech: 'some', busy: undefined, scale: undefined, oct: undefined, feel: undefined, mine: undefined, pstyle: undefined}, ...LEAD_OLD.map(x => ({[x]: undefined})), w); if (!ML.leadKind(S.R[k].style)) S.R[k].style = b.l.style; });
  }, !!b.g && gtrAlone());
  gSeat = b.g ? 'g1' : 'lead'; rhChanged(); sendPads(); checkParts(); render(); const now = S.R.swing || 0;
  setStatus('Band: ' + b.name + (now !== sw ? '. Swing ' + Math.round(now * 100) + '%' : '') + (locks ? '. Locked lead bars keep their notes' : '') + (chords && !S.M.playChords ? '. Chords turned off: they would play through ' + GP().name + ' too' : !b.g && !S.M.playChords ? '. Chords is off: turn it on to hear the chords' : ''));
}
// the seat whose card is shown: the one chosen last, else the first that plays
let gSeat = null;
function seatFresh() { if (gSeat && !seatOn(gSeat)) gSeat = null; }   // another section or song: not on a guitar that is off there
const seatNow = () => gSeat || (gtrOn() || !leadOn('lead') ? 'g1' : 'lead');
const seatOn = v => (v === 'g1' ? gtrOn() : v === 'g2' ? gtrOn() && !!GUITAR().harm : leadOn(v));
function seatSays(v) {
  if (!seatOn(v)) return 'Off'; const P = GUITAR(), L = LEAD(v);
  if (v === 'g1') return rfMine() ? 'My riff' : (RH.GUITAR_STYLES.find(x => x.id === P.style) || {}).name;
  if (v === 'g2') return doubles() ? 'The same part' : RH.gHarmName(P);
  const r = leadRole(L), n = ML.leadKind(L.style).name; if (leadMine(L)) return 'My line'; return v === 'lead2' && r === 'harm' ? {3: 'In thirds', 5: 'In fifths', 6: 'In sixths', 8: 'An octave apart', 1: 'The same notes'}[L.with || 3] || 'In thirds' : n + ({answer: ' · answers', fill: ' · fills', turns: ' · takes turns'}[r] || '');
}
function bandCard() {
  const at = seatNow(), b = bandNow(), grps = [...new Set(BANDS.map(x => x.grp))], part = MAX && !VST && (GOUT() || HARM() || leadPlays());
  return `<div class="card bandcard"><div class="row"><h5>🎸 Band</h5><select data-act="band" title="A line-up to start from: which guitars play, and what. Your chords, bass, drums and tempo stay as they are">${b ? '' : `<option value="" selected>${SEATS.some(x => seatOn(x[0])) ? 'Your own line-up' : 'Choose a line-up'}</option>`}${grps.map(g => `<optgroup label="${g}">${BANDS.filter(x => x.grp === g).map(x => `<option value="${x.id}"${b === x ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
    <div class="seats">${SEATS.map(([v, n, ch]) => `<div class="seat s-${v}${v === at ? ' on' : ''}${seatOn(v) ? '' : ' off'}"><button class="sdot" data-act="seaton" data-v="${v}" title="${seatOn(v) ? 'Switch it off' : 'Switch it on'}" aria-label="${n}: ${seatOn(v) ? 'on' : 'off'}"></button><button class="sname" data-act="seat" data-v="${v}" title="Show its settings${VST ? ' (MIDI channel ' + ch + ')' : ''}"><b>${n}</b><span>${esc(seatSays(v))}</span></button></div>`).join('')}</div>${part ? `<div class="gnote"><span class="gpart">${partStatusHTML()}</span></div>` : ''}</div>`;
}
const SEATS = [['g1', 'Guitar 1', 4], ['g2', 'Guitar 2', 5], ['lead', 'Lead', 6], ['lead2', 'Lead 2', 7]];
// the lead guitar's card: what it plays, how busy, and the few things a style does not decide
let leadMore = false;
const leadOf = el => (el && el.dataset && el.dataset.l === 'lead2' ? 'lead2' : 'lead');   // which lead a button belongs to
function setLead(o, k) { k = k || 'lead'; commit(); S.R[k] = Object.assign({style: k === 'lead2' && LEAD('lead') ? LEAD('lead').style : 'lg:twin', seed: 1 + Math.floor(Math.random() * 999999), tech: 'some'}, S.R[k] && typeof S.R[k] === 'object' ? S.R[k] : {}, o); if (!ML.leadKind(S.R[k].style)) S.R[k].style = 'lg:twin'; render(); save(); refreshPlay(); }
const leadWhere = () => VST ? ' (MIDI channel 6)' : '. It plays where ChordWorks Part is set to Lead';
function switchLead(on, k) { const tune = !on && leadOn('lead') && !S.M.playMel; k = k || 'lead'; const had = LEADS(k); if (on) gSeat = k; setLead(on ? {on: true, play: true} : {play: false}, k); if (on && !had) { checkParts(); render(); }
  setStatus(on ? 'Lead guitar on' + leadWhere() : 'Lead guitar off' + (tune ? '. The melody is off too: Melody, next to Play, brings it back' : '')); }
function leadBarStrip(L, w) {
  if (!S.prog.length) return ''; const n = melBars(), K = L.locks || {}, nl = Object.keys(K).filter(b => +b < n).length;
  return `<div class="barstrip"><span class="lbl" title="Locked bars keep their notes when you press 🎲 or change settings">Bars</span>
    <div class="bars">${Array.from({length: n}, (_, b) => `<span class="barcell${K[b] ? ' locked' : ''}${lockStale(b, L) ? ' stale' : ''}"${lockStale(b, L) ? ' title="The chords under this locked bar changed since you locked it"' : ''}><b>${b + 1}</b>
      <button data-act="llock" data-l="${w}" data-v="${b}" title="${K[b] ? 'Unlock bar ' + (b + 1) : 'Lock bar ' + (b + 1) + ': keep these notes'}">${K[b] ? '🔒' : '🔓'}</button>
      <button data-act="lreroll" data-l="${w}" data-v="${b}" title="New notes for bar ${b + 1} only (then locked)">🎲</button>${lockStale(b, L) ? `<button data-act="lrefit" data-l="${w}" data-v="${b}" title="Move the locked notes onto the new chords">↻ fit</button>` : ''}</span>`).join('')}</div>
    ${nl ? `<button data-act="lunlock" data-l="${w}" class="ghost" title="Unlock every bar">Unlock all (${nl})</button>` : ''}</div>`;
}
// what the lead does, in a line under its settings
const leadSays = (L, K) => { const r = leadRole(L), who = leadHears() ? 'the melody' : gtrOn() ? 'the guitar' : 'the chords', g = on => on && K.solo && soloOn() && GUITAR() ? (GUITAR().harm === 'auto' && doubles() ? ' Under the solo the second guitar doubles the first one.' : '') : '';
  return r === 'answer' ? `It answers ${who}, in short phrases in this style.` : r === 'fill' ? `Short phrases in this style at the end of every ${(L.busy == null ? K.set.density : +L.busy) >= 0.5 ? 'second' : 'fourth'} bar.` : esc(K.hint) + '.' + (leadHears() && L.role === 'all' ? ' The melody plays too.' : '') + g(true); };
const leadSel = (w, k, opts, cur, tip) => `<select data-act="lsel" data-l="${w}" data-k="${k}" title="${tip}">${opts.map(([v, l]) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
// the second lead's card: it plays beside the first
function leadCard2() {
  const L = LEAD('lead2'), head = on => `<div class="card pianocard leadcard"><h5>🎸 Second lead</h5><div class="row"><button data-act="lead2on" class="${on ? 'on' : ''}">${on ? 'On' : 'Off'}</button>`; if (!L) return head(false) + `</div><div class="gnote">Two leads in harmony, or two players who take turns.${leadOn('lead') ? '' : ' It needs the first lead, which comes on with it.'}</div></div>`;
  const w = 'lead2', r = leadRole(L), K = ML.leadKind(L.style), sel = (...a) => leadSel(w, ...a), busy = Math.round((L.busy == null ? K.set.density : L.busy) * 100), own = r !== 'harm' && r !== 'mine', hears = own && S.prog.length ? buildEvents().hears : {};
  if (r === 'mine') return head(leadOn('lead2')) + `</div><div class="kv" style="margin-top:8px"><span class="lbl">Style</span>${sel('style', ML.LEAD_KINDS.map(k => [k.id, k.name]), L.style, 'What the second lead plays')}${L.role === 'turns' ? `<span class="lbl">First lead</span>${sel('over', [['', 'Keeps to its turns'], ['1', 'Plays all the time']], L.over || '', 'What the first lead does beside your line')}` : ''}</div>
      <div class="gnote">${leadOn('lead') ? '' : 'It waits for the first lead: switching it on brings both back. '}Your own line plays, with the techniques you painted. Choosing a style, or From the player above the grid, brings the player back and keeps your line.</div>
      <div class="gnote">${VST ? 'It goes out on MIDI channel 7: give it an instrument track of its own.' : 'It plays on a track of its own (ChordWorks Part: Lead 2).'}</div></div>`;
  return head(leadOn('lead2')) + `${own ? `<button data-act="lroll" data-l="${w}" class="on" style="margin-left:auto" title="Another line in the same style. Locked bars stay">🎲 New variation</button>` : ''}</div>
      <div class="kv" style="margin-top:8px"><span class="lbl">Plays</span>${sel('role', [['harm', 'In harmony'], ['turns', 'Takes turns'], ['answer', 'Answers'], ['fill', 'Fills']], r, 'In harmony: the first lead\'s line on other notes. Takes turns: one plays, then the other. Answers and Fills: short phrases in the gaps of the first lead')}
        ${r === 'turns' ? `<span class="lbl">Turns of</span>${sel('turn', [['1', '1 bar'], ['2', '2 bars'], ['4', '4 bars']], [1, 2, 4].includes(+L.turn) ? L.turn : 2, 'How long each of them plays')}` : ''}
        ${r === 'harm' || r === 'turns' ? `<span class="lbl">Harmony</span>${sel('with', [['3', 'Thirds'], ['5', 'Fifths'], ['6', 'Sixths'], ['8', 'Octave'], ['1', 'The same notes']], ['5', '6', '8', '1'].includes(String(L.with)) ? L.with : 3, 'How far from the first lead\'s notes, in the key')}` : ''}
        ${own ? `<span class="lbl">Style</span>${sel('style', ML.LEAD_KINDS.map(k => [k.id, k.name]), L.style, 'What the second lead plays')}
        ${METER() === '4/4' && !K.straight ? `<span class="lbl">Notes</span>${sel('feel', [['straight', '8ths and 16ths'], ['triplet', 'Triplets']], L.feel || 'straight', 'What the beat is divided into')}` : ''}
        <span class="lbl" title="From a few long notes to a full line">Simple–Busy</span><span class="row"><input type="range" min="0" max="100" value="${busy}" data-act="lrange" data-l="${w}" data-k="busy"><span class="rv">${busy}%</span></span>
        ${K.plain ? '' : `<span class="lbl">Techniques</span>${sel('tech', [['off', 'Off'], ['some', 'Some'], ['more', 'More']], L.tech || 'some', 'How often the player slides, hammers on, bends and so on' + (K.tap ? '. The tapped figures are played with any of them' : ''))}`}` : ''}
        <span class="lbl">Octave</span>${sel('oct', [['', 'By itself'], ['-12', 'Lower'], ['0', 'As written'], ['12', 'Higher']], L.oct == null ? '' : L.oct, 'How high on the neck it plays')}</div>
      <div class="gnote">${leadOn('lead') ? '' : 'It waits for the first lead: switching it on brings both back. '}${r === 'harm' ? 'It follows the first lead: the same rhythm, bends and slides, on other notes.' : r === 'turns' ? (!hears.lead2 ? 'There is room for one turn only, so both play it in harmony.' : 'The first lead begins.' + (hears.both ? ' The last turn is for both, in harmony.' : '')) : r === 'answer' ? 'Short phrases in this style where the first lead leaves room.' : 'Short phrases in this style at the ends of bars, where the first lead leaves room.'}</div>${own && hears.lead2 ? leadBarStrip(L, w) : ''}
      <div class="gnote">${VST ? 'It goes out on MIDI channel 7: give it an instrument track of its own.' : 'It plays on a track of its own (ChordWorks Part: Lead 2). Is there no Lead 2 in that menu? Replace the file ChordWorks Part.amxd with the new one.'}</div></div>`;
}
function leadCard() {
  const L = LEAD('lead'), on = leadOn('lead'); if (!L) return `<div class="card pianocard leadcard"><h5>🎸 Lead guitar</h5><div class="row"><button data-act="leadon">Off</button></div><div class="gnote">Solos and melodies with bends and vibrato, on a track of their own, for a guitar sound or a synth. It plays with or without the guitar, and beside a melody.</div></div>`;
  const mine = !!leadMine(L), K = ML.leadKind(L.style), sel = (...a) => leadSel('lead', ...a), busy = Math.round((L.busy == null ? K.set.density : L.busy) * 100), own = (S.gtr || myGtr() || {}).lead || '';
  return `<div class="card pianocard leadcard"><h5>🎸 Lead guitar</h5><div class="row"><button data-act="leadon" class="${on ? 'on' : ''}">${on ? 'On' : 'Off'}</button>${mine ? '' : '<button data-act="lroll" class="on" style="margin-left:auto" title="Another line in the same style. Locked bars stay">🎲 New variation</button>'}</div>
      <div class="kv" style="margin-top:8px"><span class="lbl">Style</span>${sel('style', ML.LEAD_KINDS.map(k => [k.id, k.name]), L.style, 'What the lead guitar plays')}
        ${mine ? '' : `<span class="lbl">Plays</span>${sel('role', [['auto', 'Fits the others'], ['all', 'All the time'], ['answer', 'Answers'], ['fill', 'Fills']], L.role || 'auto', 'When it plays. Fits the others: it answers a melody, and plays all the time without one. Answers: in the gaps of the melody, the guitar or the chords, or every second bar. Fills: at the end of every second or fourth bar')}
        ${METER() === '4/4' && !K.straight ? `<span class="lbl">Notes</span>${sel('feel', [['straight', '8ths and 16ths'], ['triplet', 'Triplets']], L.feel || 'straight', 'What the beat is divided into')}` : ''}
        <span class="lbl" title="From a few long notes to a full line">Simple–Busy</span><span class="row"><input type="range" min="0" max="100" value="${busy}" data-act="lrange" data-k="busy"><span class="rv">${busy}%</span></span>
        ${K.plain ? '' : `<span class="lbl">Techniques</span>${sel('tech', [['off', 'Off'], ['some', 'Some'], ['more', 'More']], L.tech || 'some', 'How often the player slides, hammers on, bends and so on' + (K.tap ? '. The tapped figures are played with any of them' : ''))}`}`}</div>
      <div class="gnote">${mine ? 'Your own line plays, with the techniques you painted. Choosing a style brings the player back and keeps your line.' : leadSays(L, K)}</div>${mine ? '' : leadBarStrip(L, 'lead')}
      <button class="ghost gsetbtn" data-act="leadmore" title="Octave, scale, sound and pitch wheel">${leadMore ? '▾' : '▸'} More</button>
      ${leadMore ? `<div class="kv">${mine ? '' : `<span class="lbl">Octave</span>${sel('oct', [['', 'By itself'], ['-12', 'Lower'], ['0', 'As written'], ['12', 'Higher']], L.oct == null ? '' : L.oct, 'How high on the neck it plays. By itself: above what rings on the first guitar')}
        <span class="lbl">Scale</span>${sel('scale', ML.MEL_SCALES, L.scale == null ? K.set.scale : L.scale, 'The notes it chooses from')}`}
        <span class="lbl">Lead sound</span>${sel('sound', [['', 'The guitar\'s: ' + GP().name]].concat(RH.G.PLUGS.map(x => [x.id, x.id === 'general' ? 'General (any guitar or synth)' : x.name])), own, 'The plugin on the lead\'s track, if it is not the same as the guitar\'s. A synth: General. For the whole song')}
        <span class="lbl">Pitch wheel</span>${sel('wheel', [['on', 'On'], ['off', 'Off']], WHEEL() ? 'on' : 'off', 'How the lead bends and shakes its notes. The sound, guitar or synth, has to bend by 2 half tones, the usual setting (Odin: Pitch Bend Range or Bend Intensity 2). Off: slides instead of bends. For the whole song')}</div>` : ''}
      <div class="gnote">${VST ? 'The lead goes out on MIDI channel 6: give it an instrument track of its own.' : 'The lead plays on a track of its own (ChordWorks Part: Lead). Is there no Lead in that menu? Replace the file ChordWorks Part.amxd with the new one.' + (K.plain ? '' : ' Clips written into Live have slides instead of bends.')}</div></div>`;
}
/* a lead's line on a grid: what the player plays, or your own (S.R.lead.mine, .riff; see RH.leadLineEvents). The same handling as the guitar's riff card. The lead whose card is open is the one it shows */
let ldBar = {lead: 0, lead2: 0}, ldBrush = 'N', ldNote = '+', ldAcc = false;
const ldSeat = () => { const s = seatNow(); return s === 'lead2' ? 'lead2' : 'lead'; };
const leadMine = L => (L && L.mine && typeof L === 'object' ? RH.leadLineNorm(RH.riffIn(L, METER())) : null), ldStored = w => { const L = LEAD(w); return L ? RH.leadLineNorm(RH.riffIn(L, METER())) : null; }, ldMine = w => !!leadMine(LEAD(w));
const ldRange = () => { const o = RH.G.OPEN(LP().tuning); return {lo: o[0], hi: o[5] + 21}; };
const ldEvents = (L, q, at) => RH.leadLineEvents(q, SP(), S.prog.map((_, i) => slotKey(i)), METER(), Object.assign({vel: ML.MEL_DEFAULTS.mel.vel, at}, ldRange()));
const ldMark = n => (n.scoop ? 's' : n.twang ? 'g' : n.bend ? 'b' : n.duo || n.pair ? 'd' : n.trem ? 't' : n.mute ? 'm' : n.art === 'slide' ? 's' : n.art === 'hammer' || n.art === 'pull' ? 'h' : n.vib ? 'v' : 'n');
// the line that plays as one of your own: its notes on the straight grid, before Swing, Push and a late hand, each with the technique that is heard
function ldNow(w) {
  const L = LEAD(w), A = LEAD('lead'), ev = S.prog.length ? buildEvents() : {}; if (!L || !S.prog.length) return null; const Z = ev[w], H = (ev.hears || {})[w], raw = H ? leadRaw(L, L.seed || 1, true, H) : [], one = w === 'lead2' && ev.hears.lead ? leadRaw(A, A.seed || 1, true, ev.hears.lead) : [], list = [], seen = new Set(); let from = 1e9;
  (Z ? Z.notes : []).forEach(n => { if (n.twang && !n.art) return; const e = n.with ? one[n.with.id] : raw[n.id]; if (!e) return; if (n.with) from = Math.min(from, e[0]); else seen.add(n.id); list.push({t: e[0], d: e[1], p: n.p, v: n.with ? e[3] - 4 : e[3], m: ldMark(n)}); });
  if (w !== 'lead2' || leadRole(L) !== 'harm') raw.forEach((e, i) => { if (!seen.has(i) && e[0] < from - 0.05) list.push({t: e[0], d: e[1], p: e[2], v: e[3], m: 'n'}); });
  const q = RH.leadLineFrom(list, SP(), S.prog.map((_, i) => slotKey(i)), METER(), ML.MEL_DEFAULTS.mel.vel), T = w === 'lead2' && leadRole(L) === 'harm' ? A : L; return q && Object.assign(q, {from: T.style}, leadTrip(T) && METER() === '4/4' ? {even: 1} : null);
}
const ldLong = () => Math.ceil(SP().reduce((a, s) => a + s.beats, 0) / BAR() - 1e-6);   // the section in bars
function ldWrite(q, w) { w = w || ldSeat(); const L = LEAD(w); if (!L) return; S.R[w] = Object.assign({}, L, L.mine ? null : {pstyle: L.style, style: ML.leadKind(q.from) ? q.from : L.style}, {mine: 1}, RH.riffInto(L, q)); }   // (a line is played in the style it was written in; pstyle: the player's own, to go back to)
function setLine(q, msg) { if (!q) return; const w = ldSeat(); if (ldMine(w) && JSON.stringify(q) === JSON.stringify(ldStored(w))) return render(); commit(); ldWrite(q, w); render(); save(); refreshPlay(); if (msg) setStatus(msg); }
function ldEdit() { const w = ldSeat(); if (ldMine(w)) return ldStored(w); if (ldStored(w)) { setStatus('You already have a line of your own. Press My line to edit it, or Replace my line to start from this one'); return null; } return ldNow(w); }
// where a step of the shown bar plays for the first time: its chord
function ldPlace(q, bar, beat, i) { const mt = RH.meterOf(METER()), sh = RH.lineShape(q), l = RH.lineBeats(q.bars[bar] || '', sh), c = sh.slice(0, beat).reduce((a, x) => a + x / 4, 0), t = bar * mt.bar + c + i * sh[beat] / 4 / l[beat].length, st = ML.slotStarts(SP()).starts; let k = 0; while (k + 1 < st.length && st[k + 1] <= t + 1e-4) k++; return k; }
const ldPitch = (q, bar, beat, i) => { const k = ldPlace(q, bar, beat, i), R = ldRange(); return RH.linePitch(SP()[k].ch, slotKey(k), RH.lineNotes(q.bars[bar], q.nt[bar], RH.lineShape(q))[beat][i], R.lo, R.hi); };
const ldStepOf = (q, bar, beat, i, p) => { const k = ldPlace(q, bar, beat, i); return RH.lineStep(SP()[k].ch, slotKey(k), p); };
function ldNext(q, beat, i, mod) {
  const c = (RH.lineBeats(q.bars[ldBar[ldSeat()]] || '', RH.lineShape(q))[beat] || '')[i], up = c && c.toUpperCase(); if (!c) return null;
  if (mod === 'tie') return c === '-' ? '.' : '-';
  if (mod === 'acc' || mod !== 'drag' && up === ldBrush && !bfPlain(c) && (c === up) === ldAcc) return bfPlain(c) ? c : c === up ? c.toLowerCase() : up;
  return bfPlain(ldBrush) || ldAcc ? ldBrush : ldBrush.toLowerCase();
}
// a step that was empty gets the pitch of the note before it; a note that is there keeps its own
function ldPut(q, b, i, v) {
  const w = ldSeat(), bar = ldBar[w], sh = RH.lineShape(q), l = RH.lineBeats(q.bars[bar] || '', sh), c = (l[b] || '')[i]; if (!c || !v) return q; let note = null;
  if (!RH.bassHit(c) && RH.bassHit(v)) { let p = null; for (let k = bar; k >= 0 && p == null; k--) { const r = k === bar ? l : RH.lineBeats(q.bars[k], sh); for (let x = k === bar ? b : r.length - 1; x >= 0 && p == null; x--) for (let y = (k === bar && x === b ? i : r[x].length) - 1; y >= 0; y--) if (RH.bassHit(r[x][y])) { p = ldPitch(q, k, x, y); break; } } note = p == null ? 0 : ldStepOf(q, bar, b, i, p); }
  return RH.leadLineSet(q, bar, b, i, v, note);
}
// what a click on the note under a step makes of it (down: Shift+click, the other way round); null: off the neck
function ldMove(q, b, i, down) {
  const w = ldSeat(), bar = ldBar[w], p = ldPitch(q, bar, b, i), k = ldPlace(q, bar, b, i), sc = E.scalePcs(slotKey(k)), has = x => sc.includes(E.mod12(x)), R = ldRange(); let to = p, d = {'+': 1, '-': -1}[ldNote];
  if (d) { if (down) d = -d; do to += d; while (!has(to) && Math.abs(to - p) < 13); } else if (ldNote === '8' || ldNote === '-8') to = p + (ldNote === '8' ? 12 : -12) * (down ? -1 : 1); else if (ldNote === '#') { const v = RH.lineNotes(q.bars[bar], q.nt[bar], RH.lineShape(q))[b][i], n = Math.floor(v); return p >= R.hi && v === n ? null : v > n ? n : n + 0.25; } else { const r = SP()[k].ch.root; for (let x = 0; x < 12; x++) { if (E.mod12(p - x) === E.mod12(r)) { to = p - x; break; } if (E.mod12(p + x) === E.mod12(r)) { to = p + x; break; } } if (to < R.lo) to += 12; }
  return to < R.lo || to > R.hi ? null : ldStepOf(q, bar, b, i, to);
}
const LD_TAG = {N: '●', B: '⤴', V: '~', S: '↗', H: 'h', G: 'g', D: '2', M: 'M', T: 'Tr'}, LD_COL = {N: 'R', B: 'Z', V: 'H', S: 'S', H: 'U', G: 'D', D: 'P', M: 'C', T: 'T'};   // the guitar card's colours
const LD_TIP = {N: 'A picked note', B: 'Bends up into the note. A long one gets vibrato', V: 'A held note with vibrato', S: 'Slides into the note from the one before it', H: 'Hammers the note on or pulls it off, on the string of the note before it. Far apart: tapped', G: 'Struck a half tone lower and hammered on at once', D: 'A second note of the chord below it', M: 'Short, with the palm on the strings', T: 'Picks fast for as long as it is held', '-': 'Holds the note before it', '.': 'Silence'};
const LD_NOTE = [['+', '+1', 'Each click moves the note one step up the key'], ['-', '−1', 'Each click moves the note one step down the key'], ['8', 'Octave up', 'Moves the note an octave up'], ['-8', 'Octave down', 'Moves the note an octave down'], ['#', '♯', 'A half tone up, for notes outside the key; click again to take it back'], ['0', 'Root', 'The nearest root of the chord']];
function leadLineCard(w) {
  const L = LEAD(w); if (!L || !S.prog.length) return ''; const mine = ldMine(w), q = mine ? ldStored(w) : ldNow(w), have = !!ldStored(w), sh = q && RH.lineShape(q), nc = RH.riffCells(q && q.m ? sh : null, RH.meterOf(METER())).length; if (!q) return '';
  const at = ldBar[w] = Math.max(0, Math.min(q.bars.length - 1, ldBar[w])), bars = q.bars.map(b => RH.lineBeats(b, sh).slice(0, nc)), beats = bars[at], hit = RH.bassHit, kind = c => 'k' + LD_COL[c.toUpperCase()], ev = buildEvents(), H = (ev.hears || {})[w] || {}, B = BAR(), rest = b => mine && H.own && !H.own(b);
  // what is really played, for the marks that could not be: the line's own numbers
  const no = new Set(); if (mine && ev[w]) { const from = [], raw = ldEvents(L, q, from), own = H.own ? raw.map((e, i) => i).filter(i => H.own(Math.floor(raw[i][0] / B + 1e-6))) : raw.map((e, i) => i); ev[w].notes.forEach(n => { if (n.with || n.id == null || n.twang && !n.art) return; const x = from[own[n.id]], m = raw[own[n.id]] && raw[own[n.id]][5]; if (x && x.bar === at && m !== 'n' && m !== ldMark(n) && !(m === 'v' && n.bend)) no.add(x.beat + ':' + x.i); }); }
  let held = '.'; for (let k = 1; k <= at && !hit(held); k++) { const s = bars[at - k].join('').replace(/-+$/, ''); if (s) { held = s[s.length - 1]; break; } }
  const mini = l => `<span class="rfmini">${l.map(b => `<span>${[...b].map(c => `<i class="${hit(c) ? kind(c) : c === '-' ? 'kt' : ''}"></i>`).join('')}</span>`).join('')}</span>`;
  const cells = beats.map((b, k) => `<div class="rfbeat"><div class="rfcells" style="grid-template-columns:repeat(${b.length},1fr)">${[...b].map((c, i) => { if (c !== '-') held = c; const up = c.toUpperCase(), a = hit(c) && c === up, name = (RH.LEAD_MARKS.find(x => x[0] === up) || ['', ''])[1], bad = no.has(k + ':' + i);
    return `<button data-act="ldcell" data-b="${k}" data-i="${i}" class="rf ${hit(c) ? kind(c) : c === '-' && hit(held) ? 't ' + kind(held) : ''}${a ? ' a' : ''}${bad ? ' cannot' : ''}" title="beat ${k + 1}, step ${i + 1}: ${name}${a ? ', accented' : ''}${bad ? '. It cannot be played like this here, so it is played the nearest way' : ''}">${hit(c) ? LD_TAG[up] : c === '-' && hit(held) ? '—' : ''}</button>`; }).join('')}</div>
      <div class="rfcells rfnotes ldnotes" style="grid-template-columns:repeat(${b.length},1fr)">${[...b].map((c, i) => { if (!hit(c)) return '<span></span>'; const p = liveNoteName(ldPitch(q, at, k, i)); return `<button data-act="ldnote" data-b="${k}" data-i="${i}" class="rfn on" title="Beat ${k + 1}, step ${i + 1}: ${esc(p)}. Click: as chosen under Note. Shift+click: the other way">${esc(p)}</button>`; }).join('')}</div>
      ${sh[k] !== 4 ? '' : `<button data-act="ldtrip" data-b="${k}" class="rftrip${b.length !== 4 ? ' on' : ''}" title="Beat ${k + 1}: four 16ths, a triplet, or a fast triplet of six">${{4: '16ths', 3: 'Triplet', 6: 'Fast'}[b.length]}</button>`}</div>`).join('');
  const long = ldLong();
  return `<div class="card riffcard leadline${mine ? '' : ' gen'}">
    <div class="row"><h5 style="margin-right:auto">${w === 'lead2' ? 'Lead 2' : 'Lead'} · line</h5>${!mine && have ? '<button data-act="ldcopy" title="Your line becomes a copy of the one shown here">Replace my line</button>' : ''}
      <span class="seg">${[['player', 'From the player', 'The player decides what to play'], ['mine', 'My line', have ? 'Play and edit your own line' : 'Start your own line from the one that plays']].map(([v, l, tip]) => `<button data-act="ldsrc" data-v="${v}" class="${(mine ? 'mine' : 'player') === v ? 'on' : ''}" title="${tip}">${l}</button>`).join('')}</span></div>
    <div class="row ldbars"><span class="lbl">Bar</span>${bars.map((l, i) => `<button data-act="ldbar" data-v="${i}" data-bar="${i}" class="rftab${i === at ? ' on' : ''}${rest(i) ? ' off' : ''}" title="Show bar ${i + 1}${rest(i) ? ': the other lead\'s turn' : ''}">${i + 1}${mini(l)}</button>`).join('')}</div>
    ${mine ? `<div class="row"><span class="lbl">Length</span><span class="seg" title="How long the line is before it repeats">${RH.LEAD_LEN.map(v => `<button data-act="ldlen" data-v="${v}" class="${bars.length === v ? 'on' : ''}">${v}</button>`).join('')}</span><span class="lbl">bars</span></div>` : ''}
    <div class="row rfpal"><span class="lbl">Paint</span>${RH.LEAD_MARKS.map(([v, l]) => `<button data-act="ldbrush" data-v="${v}" title="${LD_TIP[v]}" class="rfb ${v === '-' ? 'kt' : v === '.' ? 'kr' : kind(v)}${ldBrush === v ? ' on' : ''}">${l}</button>`).join('')}
      <button data-act="ldacc" class="${ldAcc ? 'on' : ''}" title="Paint accented notes">Accent</button></div>
    <div class="row rfpal"><span class="lbl" title="What a click on the note under a step does">Note</span>${LD_NOTE.map(([v, l, tip]) => `<button data-act="ldpitch" data-v="${v}" title="${tip}" class="${ldNote === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="rfgrid${nc > 4 ? ' many' : ''}${rest(at) ? ' off' : ''}" style="grid-template-columns:${rfCols(beats)}">${cells}</div>
    <div class="row"><span class="gshint" style="flex:1;min-width:200px">${rest(at) ? 'The other lead\'s turn: your line is silent in this bar.' : mine ? 'Click or drag to paint. Click a note again to accent it. Shift+click: hold. Click the name under a note to move it.' + (long > bars.length ? ' The names are those of the first time; later it follows the chords there.' : long < bars.length ? ` The section has ${long} ${long === 1 ? 'bar' : 'bars'}: what comes after is not heard.` : '') : have ? 'The player plays. Your own line is kept under My line.' : 'This is what the player plays. Paint on it to make it your own.'}</span>
      ${mine ? `${bars.length > 1 ? '<button data-act="lddup" data-v="next" title="Copy this bar onto the next one">Copy to next bar</button><button data-act="lddup" data-v="all" title="Every bar plays this one">Copy to all</button>' : ''}<button data-act="ldclear" title="Only rests in this bar">Clear bar</button>` : ''}</div>
  </div>`;
}
// the 🎸 Guitar tab: the part's settings on the left, its riff (or the pattern it strums) and its notes on the right
function renderGuitar() {
  const P = GUITAR(), at = seatNow(), first = at === 'g1', id = S.R.pattern, pat = RH.patternString(id, S.R);
  const card = at === 'g2' ? secondCard() : at === 'lead' ? leadCard() : at === 'lead2' ? leadCard2() : P ? guitarCard() : '<div class="card pianocard"><h5>🎸 Guitar</h5><div class="row"><button data-act="gtron">Off</button></div><div class="gnote">A riff or strummed part that plays along with the chords, or alone. Works with every guitar sound; for Odin it also sends the notes that choose the articulation and the string.</div></div>';
  const strums = P && P.style === 'pattern' ? `<div class="card"><div class="row"><h5 style="margin-right:auto">Strums · ${esc(patName(id))}</h5><button data-act="view" data-v="rhythm" title="Choose or edit the pattern the guitar strums">▦ Edit in Rhythm</button></div>${pat ? stepBars(pat) : ''}<div class="gnote">The guitar strums the same pattern as the chords. Choose a style for a riff of its own.</div></div>`
    : '';
  return `<section class="rhleft">${bandCard()}${card}${first && gtrOn() ? `<div class="card drumcard"><div class="row"><h5 style="margin-right:auto">🥁 Drums</h5><button data-act="view" data-v="drums">Open Drums</button></div><div class="gnote">A drum part for this riff: its kick can play with the guitar's strokes.</div></div>` : ''}</section>
    <section class="rhright">${P || LEAD('lead') && S.prog.length ? `${P && first ? rfHere() ? riffCard() : strums : at === 'g2' && seatOn('g2') && S.prog.length ? riffCard(true) : ''}
      ${at === 'lead' || at === 'lead2' ? leadLineCard(at) : ''}<div class="roll">${pianoRoll()}</div>` : `<div class="empty" style="padding-top:80px">No guitar plays in this section.<br><br>Choose a line-up under Band, or<br><br><button class="on" data-act="gtron">🎸 Turn the guitar on</button></div>`}</section>`;
}
function pianoCard() {
  const off = !chordsToo(), P = off ? null : PIANO(), sel = (k, opts, tip) => `<select data-act="psel" data-k="${k}" title="${tip}">${opts.map(([v, l]) => `<option value="${v}"${P[k] === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  return `<div class="card pianocard"><h5>Play chords as</h5><div class="row">${playAsSeg()}
      ${P ? '<button data-act="proll" class="on" style="margin-left:auto" title="Another variation of the same style">🎲 New variation</button>' : ''}</div>${off ? '<div class="gnote">Chords is off. Choose one to play them along with the guitar.</div>' : ''}
      ${P ? `<div class="kv" style="margin-top:8px"><span class="lbl">Style</span>${sel('style', RH.PIANO_STYLES.map(s => [s.id, s.name]), 'How the two hands play together')}
        <span class="lbl">Left hand</span>${sel('lh', RH.PIANO_LH, 'What the left hand plays')}
        <span class="lbl">Right hand</span>${sel('rh', RH.PIANO_RH, 'Which notes of the chord the right hand plays')}
        <span class="lbl">Fills</span>${sel('fill', RH.PIANO_FILL, 'Short right-hand runs at the end of a bar that lead into the next chord. They leave room when a melody plays there')}
        <span class="lbl" title="From a few plain hits to more variation and little answers between the chords">Simple–Busy</span><span class="row"><input type="range" min="0" max="100" value="${Math.round(P.amt * 100)}" data-act="prange" data-k="amt"><span class="rv">${Math.round(P.amt * 100)}%</span></span></div>
        <div style="color:var(--tx3);font-size:11px;margin-top:6px">${P.style === 'pattern' ? 'The right hand plays the pattern chosen below.' : 'The style sets the rhythm. The patterns and the step editor only apply to chords with their own rhythm.'}${S.R.bass === 'gen' ? ' Your 𝄢 Bass line keeps playing; the left hand stays above it.' : bassSplit() ? ' The bass keeps playing on its own track; the left hand stays above it.' : P.lh === 'off' ? ' The bass plays as set under Feel.' : ' The left hand plays the bass.'}</div>` : ''}</div>`;
}
function renderRhythm() {
  const R = S.R, sl = rTarget(), cur = curPatternId(), str = curPatternString();
  const groups = {}; RH.rhythmsFor(METER()).forEach(r => (groups[r[3]] = groups[r[3]] || []).push(r));
  const g = curPatternGrid(), stepB = RH.GRIDS[g] || 0.25, mt = RH.meterOf(METER()), beatN = Math.round(mt.beat / stepB), barN = Math.round(mt.bar / stepB);
  const gStarts = new Set(E.groupStarts(METER()).map(x => Math.round(x / stepB)));
  const isBeat = i => mt.odd ? gStarts.has(i % barN) : i % beatN === 0;
  const lib = Object.entries(groups).map(([g, list]) => `<div class="rgroup"><h5>${esc(g)}</h5><div class="rlist">${list.map(r => {
    const ps = r[0] === 'custom' ? (sl && sl.rhCustom ? sl.rhCustom : RH.patternString('custom', R)) : r[2];
    return `<button data-act="rpat" data-v="${r[0]}" class="rpat${cur === r[0] ? ' on' : ''}"><b>${esc(r[1])}</b>${ps ? stepBars(ps) : '<span class="mini sus"><i class="a"></i></span>'}</button>`; }).join('')}</div></div>`).join('');
  const rseg = (k, opts) => `<span class="seg">${opts.map(([v, l]) => `<button data-act="rset" data-k="${k}" data-v="${v}" class="${String(R[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</span>`;
  const rsl = (k, l) => { const v = Math.round((R[k] || 0) * 100); return `<span class="lbl">${l}</span><span class="row"><input type="range" min="0" max="100" value="${v}" data-act="rrange" data-k="${k}"><span class="rv">${v}%</span></span>`; };
  const grid = str.split('').map((c, i) => `<button data-act="rstep" data-i="${i}" class="st ${c === 'X' ? 'a' : c === 'x' ? 'h' : c === '-' ? 't' : ''}${isBeat(i) ? ' beat' : ''}${i % barN === 0 ? ' bar' : ''}" title="step ${i + 1}">${c === 'X' ? '●' : c === 'x' ? '•' : c === '-' ? '—' : ''}</button>`).join('');
  const P = chordsToo() ? PIANO() : GUITAR(), named = P && P.style !== 'pattern' && !(sl && sl.rh);
  return `<section class="rhleft">
      ${pianoCard()}
      <div class="card"><h5>Apply to</h5><div class="row">${rseg('target', [['all', 'All chords'], ['slot', S.sel >= 0 ? 'Slot ' + (S.sel + 1) + ' only' : 'Selected slot']])}
        ${sl && sl.rh ? '<button class="ghost" data-act="rclearslot">Use global</button>' : ''}</div>
        ${R.target === 'slot' && S.sel < 0 ? '<div style="color:var(--tx3);font-size:11px">Select a slot in the progression first.</div>' : ''}</div>
      <div class="card"><h5>Feel</h5><div class="kv">
        <span class="lbl">Strum</span>${rseg('strum', [[0, 'Off'], [12, 'Tight'], [25, 'Guitar'], [45, 'Slow'], [80, 'Harp']])}
        <span class="lbl">Up-strums</span><span><button data-act="rtoggle" data-k="strumUp" class="${R.strumUp ? 'on' : ''}">${R.strumUp ? 'Alternate D/U' : 'All down'}</button></span>
        <span class="lbl">Push</span>${rseg('push', [[0, 'None'], [0.25, '1/16 early'], [0.5, '1/8 early']])}
        <span class="lbl" title="Swing and Push here also drive the melody / arp (the bass and the guitar always follow them)">Lock groove</span><span class="row"><button data-act="rtoggle" data-k="lockGroove" class="${R.lockGroove ? 'on' : ''}">${R.lockGroove ? 'On: melody / arp follow' : 'Off'}</button><span style="color:var(--tx3);font-size:11px">${R.lockGroove ? 'Swing and Push apply to everything' : 'Swing and Push: chords, guitar, bass'}</span></span>
        <span class="lbl">Bass</span><select data-act="rselect" data-k="bass">${RH.BASS_MODES.map(([v, l]) => `<option value="${v}"${R.bass === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
        ${rsl('gate', 'Gate')}${rsl('swing', 'Swing')}${rsl('accent', 'Accents')}${rsl('human', 'Humanize')}
      </div>${GUITAR() ? '<div class="gnote">Push, Swing and Humanize also move the guitar. Its own Strum, Gate and Accents are in the 🎸 Guitar tab.</div>' : ''}</div>
      <div class="rlib${named ? ' dim' : ''}">${lib}</div>
    </section>
    <section class="rhright">
      <div class="card${named ? ' dim' : ''}"><div class="row"><h5 style="margin-right:auto">Step pattern · ${esc(patName(cur))}${sl ? ' · slot ' + (S.sel + 1) : ''}</h5>
        <span style="color:var(--tx3);font-size:11px">${named ? 'not played: the ' + (chordsToo() ? 'piano' : 'guitar') + ' style sets the rhythm' : 'click: hit → accent → tie → rest'}</span>
        ${METER() === '4/4' ? `<span class="seg" title="Step grid">${[['16', '16ths'], ['8T', '8th triplets'], ['16T', '16th triplets']].map(([v, l]) => `<button data-act="rgrid" data-v="${v}" class="${g === v ? 'on' : ''}">${l}</button>`).join('')}</span>` : ''}
        <span class="seg">${[[barN, '1 bar'], [barN * 2, '2 bars']].map(([v, l]) => `<button data-act="rset" data-k="len" data-v="${v}" class="${str.length === v ? 'on' : ''}">${l}</button>`).join('')}</span><button data-act="rclear">Clear</button></div>
        <div class="grid" style="grid-template-columns:repeat(${str.length},1fr)">${grid}</div></div>
      <div class="roll">${pianoRoll()}</div>
    </section>`;
}
function editStep(i) {
  let str = curPatternString().split('');
  const cyc = {'.': 'x', 'x': 'X', 'X': '-', '-': '.'};
  str[i] = cyc[str[i]] || 'x';
  if (i === 0 && str[0] === '-') str[0] = '.';
  setCustom(str.join(''));
}

/* ---------------------------------------------------------- modulate view */
function modFrom() {   // key where the modulation starts: at the selected slot, else at the end of the progression
  const i = S.sel >= 0 ? S.sel : S.prog.length - 1;
  return i >= 0 ? slotKey(i) : key();
}
function modTarget() {
  const a = modFrom();
  const t = S.mod.root == null ? null : MO.mkKey(S.mod.root, S.mod.scale);
  if (!t || MO.sameKey(t, a)) { const r = MO.relations(a)[0]; return Object.assign(r.key, {accidentals: S.acc}); }
  return Object.assign(t, {accidentals: S.acc});
}
// the twelve positions of a circle of fifths, clockwise from the top, on each ring: node(i, ring, x, y) draws one (shared with Learn → Circle of fifths)
function cofNodes(cx, cy, rings, node) {
  let s = '';
  for (let i = 0; i < 12; i++) { const ang = (i * 30 - 90) * Math.PI / 180; for (const rg of rings) s += node(i, rg, cx + rg.R * Math.cos(ang), cy + rg.R * Math.sin(ang)); }
  return s;
}
function circleSVG(a, b) {
  const cx = 150, cy = 150, R1 = 128, R2 = 86;
  let s = `<svg class="cof" viewBox="0 0 300 300">`;
  s += `<circle cx="${cx}" cy="${cy}" r="${R1 + 18}" fill="#1b1c1f" stroke="#2d2f34"/><circle cx="${cx}" cy="${cy}" r="${R2 - 20}" fill="#17181a" stroke="#2d2f34"/>`;
  s += cofNodes(cx, cy, [{sc: 'major', R: R1, r: 19}, {sc: 'minor', R: R2, r: 16}], (i, rg, x, y) => {
    const sc = rg.sc, maj = (i * 7) % 12, root = sc === 'major' ? maj : (maj + 9) % 12, r = rg.r;
    const kk = MO.mkKey(root, sc); kk.accidentals = S.acc;
    const isA = MO.sameKey(kk, a), isB = MO.sameKey(kk, b), d = MO.fifthsDistance(a, kk);
    const fill = isA ? '#ffb547' : isB ? '#5aa9ff' : `rgba(255,255,255,${0.13 - d * 0.017})`;
    return `<g class="cofk" data-act="modpick" data-root="${root}" data-scale="${sc}"><circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${isB ? '#cfe4ff' : '#3a3d44'}"/>
        <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="${sc === 'major' ? 12 : 10}" font-weight="600" fill="${isA || isB ? '#111' : '#d9dadc'}">${esc(E.noteName(root, kk))}${sc === 'minor' ? 'm' : ''}</text></g>`;
  });
  return s + `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="10" fill="#9a9ca3">circle of</text><text x="${cx}" y="${cy + 9}" text-anchor="middle" font-size="10" fill="#9a9ca3">fifths</text></svg>`;
}
let modCache = [];
/* ---------------------------------------------------------- variations view */
let varSeed = 1, varCache = [], varPlaying = -1;
const varModeSeg = () => `<span class="seg"><button data-act="varmode" data-v="vary" class="${S.varMode !== 'nr' ? 'on' : ''}">✧ Variations</button><button data-act="varmode" data-v="nr" class="${S.varMode === 'nr' ? 'on' : ''}" title="Neo-Riemannian chains: P / L / R moves between triads">◬ Neo-Riemannian</button></span>`;
function renderVariations() {
  if (S.varMode === 'nr') return renderNR();
  const k = key(), sec = S.sections[S.cur];
  if (!S.prog.length) return `<div class="varwrap"><div class="varbar">${varModeSeg()}</div></div><div class="varempty">Section ${esc(sec.name)} is empty. Add chords or press ✦ Generate, then come back for variations.</div>`;
  varCache = E.variations(S.prog, k, varSeed);
  const name = ch => esc(E.chordName(ch, k));
  const orig = S.prog.map(sl => `<span class="vch">${name(sl.ch)}<i>${esc(E.roman(sl.ch, k))}</i></span>`).join('');
  const cards = varCache.map((v, i) => {
    const chs = v.prog.map((x, j) => `<span class="vch${v.changed[j] ? ' new' : ''}" style="flex:${x.beats}">${name(x.ch)}<i>${esc(E.roman(x.ch, k))}</i></span>`).join('');
    return `<div class="varcard${varPlaying === i ? ' playing' : ''}">
      <div class="vhead"><b>${esc(v.name)}</b><span>${esc(v.desc)}</span></div>
      <div class="vrow">${chs}</div>
      <div class="vbtns"><button data-act="varplay" data-v="${i}" title="Listen (uses this section's rhythm and voicing)">▶</button><button data-act="varuse" data-v="${i}" title="Replace section ${esc(sec.name)} with this (↶ undo)">Use</button><button data-act="varsec" data-v="${i}" title="Keep ${esc(sec.name)} and add this as a new section after it">＋ Section</button></div>
    </div>`;
  }).join('');
  return `<div class="varwrap">
    <div class="varbar">${varModeSeg()}<span class="lbl">Section ${esc(sec.name)}</span><div class="vrow orig">${orig}</div>
      <button data-act="varorig" title="Listen to the original">▶ Original</button><button data-act="varmore" title="New reharmonisation ideas">🎲 More ideas</button></div>
    <div class="vargrid">${cards || '<div class="varempty">No variations for this progression.</div>'}</div>
  </div>`;
}
/* ---------------------------------------------------------- neo-Riemannian chains */
const NRS = () => (S.nr = Object.assign({ops: '', sev: false, beats: 4, seed: 1, len: 8, basic: false}, S.nr));
function nrStart() {
  const k = key(), i = S.sel >= 0 && S.prog[S.sel] ? S.sel : S.prog.length - 1;
  if (i >= 0) return {ch: S.prog[i].ch, idx: i, label: 'slot ' + (i + 1)};
  return {ch: E.makeChord(k.root, k.scale.iv.includes(3) && !k.scale.iv.includes(4) ? 'm' : 'maj'), idx: -1, label: 'the tonic'};
}
let nrCache = null;
function tonnetzSVG(ch) {
  const k = key(), D = 46, H = D * 0.866;
  const X = (a, b) => (a + b / 2) * D, Y = (a, b) => -b * H;
  const pts = [].concat(...ch.path.map(E.nrNotes));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  pts.forEach(([a, b]) => { x0 = Math.min(x0, X(a, b)); x1 = Math.max(x1, X(a, b)); y0 = Math.min(y0, Y(a, b)); y1 = Math.max(y1, Y(a, b)); });
  const padX = D * 1.2, padY = H * 0.7; x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
  const w = Math.max(x1 - x0, D * 7), h = Math.max(y1 - y0, H * 3); if (x1 - x0 < w) { const c = (x0 + x1) / 2; x0 = c - w / 2; x1 = c + w / 2; } if (y1 - y0 < h) { const c = (y0 + y1) / 2; y0 = c - h / 2; y1 = c + h / 2; }
  const bMin = Math.floor(-y1 / H) - 1, bMax = Math.ceil(-y0 / H) + 1;
  let grid = '', nodes = '';
  for (let b = bMin; b <= bMax; b++) {
    const aMin = Math.floor(x0 / D - b / 2) - 1, aMax = Math.ceil(x1 / D - b / 2) + 1;
    for (let a = aMin; a <= aMax; a++) {
      const x = X(a, b), y = Y(a, b);
      if (x < x0 - D || x > x1 + D || y < y0 - H || y > y1 + H) continue;
      [[1, 0], [0, 1], [1, -1]].forEach(([da, db]) => { grid += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${X(a + da, b + db).toFixed(1)}" y2="${Y(a + da, b + db).toFixed(1)}"/>`; });
      nodes += `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.5"/><text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}">${esc(E.noteName(7 * a + 4 * b, k))}</text></g>`;
    }
  }
  const cen = n => { const p = E.nrNotes(n); return [p.reduce((s, q) => s + X(q[0], q[1]), 0) / 3, p.reduce((s, q) => s + Y(q[0], q[1]), 0) / 3]; };
  const tris = ch.nodes.map((n, i) => `<polygon class="${n.minor ? 'mi' : 'ma'}${i === 0 ? ' st' : ''}" points="${E.nrNotes(n).map(([a, b]) => X(a, b).toFixed(1) + ',' + Y(a, b).toFixed(1)).join(' ')}"/>`).join('');
  const line = ch.path.map(n => cen(n).map(v => v.toFixed(1)).join(',')).join(' ');
  const nums = ch.nodes.map((n, i) => { const [x, y] = cen(n); return `<text class="num" x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}">${i + 1}</text>`; }).join('');
  return `<svg class="tonnetz" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}"><g class="tg">${grid}</g>${tris}<polyline class="tp" points="${line}"/>${nodes}${nums}</svg>`;
}
function renderNR() {
  const k = key(), N = NRS(), st = nrStart();
  const chain = nrKeepStart(E.nrChain(st.ch, N.ops.split('').filter(Boolean), {sevenths: N.sev}), st);
  const t0 = E.typeOf(st.ch), reduced = !['maj', 'm'].includes(st.ch.t) || st.ch.bass != null;
  nrCache = chain;
  const row = (chords, cls) => `<div class="vrow ${cls || ''}">${chords.map((c, i) => `<span class="vch${i && E.outsideCount(c, k) ? ' new' : ''}">${esc(E.chordName(c, k))}<i>${esc(E.roman(c, k))}</i></span>`).join('')}</div>`;
  const opb = E.NR_OPS ? Object.keys(E.NR_OPS).map(o => `<button class="nrop" data-act="nrop" data-v="${o}" title="${esc(E.NR_INFO[o])}">${o}</button>`).join('') : '';
  const presets = E.NR_PRESETS.map(p => { const c = nrKeepStart(E.nrChain(st.ch, p.ops.split(''), {sevenths: N.sev}), st);
    return `<div class="varcard"><div class="vhead"><b>${esc(p.name)} <span class="nrops">${p.ops.split('').join('·')}</span></b><span>${esc(p.desc)}</span></div>${row(c.chords)}
      <div class="vbtns"><button data-act="nrpplay" data-v="${p.id}" title="Listen">▶</button><button data-act="nrpload" data-v="${p.id}" title="Load into the chain builder">Load</button></div></div>`; }).join('');
  return `<div class="varwrap">
    <div class="varbar">${varModeSeg()}<span style="color:var(--tx3)">Moves between major and minor triads that keep two notes (P, L, R) or one (N, S, H). Starts from ${esc(E.chordName(st.ch, k))} (${st.label}${st.idx >= 0 ? ', select another slot to change' : ''})${reduced ? ` — moves use its ${t0.fam === 'min' || t0.fam === 'dim' ? 'minor' : 'major'} triad` : ''}.</span></div>
    <div class="nrtop">
      <div class="card nrbuild"><h5>Chain builder</h5>
        <div class="row nrops">${opb}<button data-act="nrback" title="Remove the last move">⌫</button><button data-act="nrclear">Clear</button></div>
        <div class="row"><span class="lbl">Moves</span><span class="nrseq">${N.ops ? N.ops.split('').join(' · ') : '<span style="color:var(--tx3)">tap P, L, R… (hover for what each does)</span>'}</span></div>
        ${row(chain.chords, 'nrres')}
        <div class="row"><button data-act="nrrand" title="Random chain">🎲 Random</button><select data-act="nrlen" title="Chords in a random chain">${[4, 6, 8, 12].map(n => `<option value="${n}"${N.len === n ? ' selected' : ''}>${n} chords</option>`).join('')}</select>
          <label title="Only P, L and R (smoothest)"><input type="checkbox" data-act="nrbasic"${N.basic ? ' checked' : ''}> P/L/R only</label>
          <label title="maj7 / m7 instead of triads"><input type="checkbox" data-act="nrsev"${N.sev ? ' checked' : ''}> 7ths</label>
          <select data-act="nrbeats" title="Length of each chord">${[[0.25, '¼ bar'], [0.5, '½ bar'], [1, '1 bar'], [2, '2 bars']].map(([f, l]) => `<option value="${f * BAR()}"${nrBeats() === f * BAR() ? ' selected' : ''}>${l} each</option>`).join('')}</select></div>
        <div class="row vbtns"><button data-act="nrplay" ${chain.chords.length < 2 ? 'disabled' : ''}>▶ Listen</button><button data-act="nrins" ${chain.chords.length < 2 ? 'disabled' : ''} title="Insert the new chords after ${st.idx >= 0 ? 'slot ' + (st.idx + 1) : 'the start'}">Insert after ${st.idx >= 0 ? st.idx + 1 : ''}</button><button data-act="nruse" ${chain.chords.length < 2 ? 'disabled' : ''} title="Replace section ${esc(S.sections[S.cur].name)} with the whole chain">Use as section</button><button data-act="nrsec" ${chain.chords.length < 2 ? 'disabled' : ''} title="Add the chain as a new section and append it to the song">＋ Section</button></div>
      </div>
      <div class="card nrtonnetz"><h5>Tonnetz <span style="color:var(--tx3);font-weight:400">→ fifths · ↗ major thirds · ↘ minor thirds · numbered triangles = your chain</span></h5>${tonnetzSVG(chain)}</div>
    </div>
    <h5 class="nrh">Classic chains from ${esc(E.chordName(st.ch, k))}</h5>
    <div class="vargrid">${presets}</div>
  </div>`;
}
const nrBeats = () => { const b = NRS().beats, B = BAR(); return [B / 4, B / 2, B, 2 * B].some(x => Math.abs(x - b) < 1e-6) ? b : B; };
const nrSlots = chords => chords.map(c => Object.assign(newSlot(c), {beats: nrBeats()}));
// the moves work on the start chord's major/minor triad; the chain itself keeps the real start chord
const nrKeepStart = (chain, st) => { chain.chords[0] = Object.assign({}, st.ch); return chain; };
function varSlots(v) {
  // keep each original slot's settings where its timing is unchanged
  let t = 0; const at = {}; let u = 0; S.prog.forEach(sl => { at[u.toFixed(3) + ':' + sl.beats] = sl; u += sl.beats; });
  return v.prog.map(x => { const o = at[t.toFixed(3) + ':' + x.beats]; t += x.beats;
    const sl = o ? Object.assign(JSON.parse(JSON.stringify(o)), {ch: Object.assign({}, x.ch)}) : Object.assign(newSlot(x.ch), {beats: x.beats});
    if (o && E.chordKey(o.ch) !== E.chordKey(x.ch)) { delete sl.vNotes; delete sl.vKey; delete sl.top; delete sl.topKey; }
    return sl; });
}
function previewSlots(slots, idx) {
  const keep = S.prog; let ev;
  S.prog = slots; try { ev = buildEvents(); } finally { S.prog = keep; }
  const list = playEvents(ev);
  if (isPlaying) stopPlay();
  earStop();
  varPlaying = idx; document.querySelectorAll('.varcard').forEach((el, i) => el.classList.toggle('playing', i === idx));
  clearTimeout(previewSlots.t); previewSlots.t = setTimeout(() => { varPlaying = -1; document.querySelectorAll('.varcard.playing').forEach(el => el.classList.remove('playing')); }, ev.total * 60000 / bpmNow());
  if (MAX) { const msg = [ev.total, 0, list.length]; list.forEach(e => msg.push(+e[0].toFixed(3), +e[1].toFixed(3), encP(e[2], e[4] === 4 ? heardAt() : e[4]), e[3])); toMaxBulk('preview', msg); }
  else { Synth.ensure(); if (!Synth.ctx) return; Synth.stop(); Synth.stopSched(); const t0 = Synth.ctx.currentTime + 0.05, spb = 60 / S.bpm; list.forEach(e => Synth.note(e[2], e[3], t0 + e[0] * spb, e[1] * spb * 0.97, e[4] === 1)); }
}
function renderModulate() {
  const a = modFrom(), b = modTarget(), M = S.mod;
  const rels = MO.relations(a);
  const pivots = MO.pivotChords(a, b).slice(0, 10), mix = MO.pivotChords(a, b, true).slice(0, 6);
  const paths = MO.paths(a, b, {cadence: M.cadence, sevenths: M.sevenths});
  modCache = paths;
  const at = S.sel >= 0 ? `after slot ${S.sel + 1}` : 'at the end';
  const lastIdx = S.sel >= 0 ? S.sel : S.prog.length - 1;
  const fromCh = lastIdx >= 0 ? S.prog[lastIdx].ch : MO.tonicChord(a);
  const scaleOpts = ['major', 'minor', 'dorian', 'mixolydian', 'lydian', 'phrygian', 'harmminor', 'melminor'].map(id => `<option value="${id}"${b.scale.id === id ? ' selected' : ''}>${esc(E.SCALE_BY_ID[id].name)}</option>`).join('');
  const pchip = (p) => chip(p.ch, {sub: p.inOld + ' → ' + p.inNew, showOut: false});
  return `<section class="modleft">
      <div class="card"><h5>From → To</h5>
        <div class="modkeys"><span class="kfrom">${esc(MO.keyLabel(a))}</span><span>→</span><span class="kto">${esc(MO.keyLabel(b))}</span></div>
        <div style="color:var(--tx3);font-size:11px">${MO.fifthsDistance(a, b)} steps on the circle · ${MO.commonTones(a, b)} of ${a.scale.iv.length} notes shared · starts ${S.prog.length ? at : 'from the tonic'}</div>
        ${circleSVG(a, b)}
        <div class="row"><span class="lbl">Target scale</span><select data-act="modscale">${scaleOpts}</select></div>
      </div>
      <div class="card"><h5>Common destinations</h5><div class="rels">${rels.map(r => `<button data-act="modpick" data-root="${r.key.root}" data-scale="${r.key.scale.id}" class="${MO.sameKey(r.key, b) ? 'on' : ''}" title="${esc(r.desc)}"><b>${esc(r.label)}</b><i>${esc(MO.keyLabel(Object.assign(r.key, {accidentals: S.acc})))} · ${r.common}/${r.of}</i></button>`).join('')}</div></div>
    </section>
    <section class="modright">
      <div class="card"><h5>Pivot chords (in both keys)</h5>${pivots.length ? `<div class="flow">${pivots.map(pchip).join('')}</div>` : '<div style="color:var(--tx3)">No shared diatonic chords. Use a borrowed pivot or a dominant/diminished technique below.</div>'}
        ${mix.length ? `<h5 style="margin-top:6px">Borrowed pivots (via parallel ${MO.isMinorScale(a.scale) ? 'major' : 'minor'})</h5><div class="flow">${mix.map(pchip).join('')}</div>` : ''}</div>
      <div class="card"><div class="row" style="flex-wrap:wrap"><h5 style="margin-right:auto">Ways to get there</h5>
        <button data-act="modopt" data-k="cadence" class="${M.cadence ? 'on' : ''}" title="Add IV–V7–I after arriving to establish the new key">+ Cadence</button>
        <button data-act="modopt" data-k="sevenths" class="${M.sevenths ? 'on' : ''}">7th tonic</button>
        <span class="seg">${[[2, '½ bar'], [4, '1 bar']].map(([v, l]) => `<button data-act="modbeats" data-v="${v}" class="${M.beats === v ? 'on' : ''}">${l}</button>`).join('')}</span>
        <button data-act="modopt" data-k="region" class="${M.region ? 'on' : ''}" title="Mark the new key on the progression so roman numerals and melodies follow it">Key region</button></div>
        <div class="paths">${paths.map((p, pi) => `<div class="path"><div class="ph"><b>${esc(p.name)}</b><span class="grow"></span>
            <button data-act="modprev" data-v="${pi}">▶ Preview</button><button class="primary" data-act="modins" data-v="${pi}">＋ Insert ${esc(at)}</button></div>
            <div class="pd">${esc(p.desc)}</div>
            <div class="flow"><span class="fromchip">${esc(E.chordName(fromCh, a))}</span>${p.steps.map(st => `<span class="arr">→</span>` + chip(st.ch, {sub: st.lab || E.roman(st.ch, st.region === 'old' ? a : b), showOut: false})).join('')}</div></div>`).join('')}</div>
      </div>
      <div class="btnrow"><button data-act="modmain" title="Make the target the main key of ChordWorks (browser, generator, scale)">Make ${esc(MO.keyLabel(b))} the main key</button></div>
    </section>`;
}
function insertModPath(pi) {
  const p = modCache[pi]; if (!p) return;
  const b = modTarget(), at = S.sel >= 0 ? S.sel + 1 : S.prog.length;
  const prevKey = at > 0 ? slotKey(at - 1) : key();
  commit();
  const slots = p.steps.map(st => Object.assign(newSlot(st.ch), {beats: S.mod.beats}));
  if (S.mod.region) {
    const first = Math.max(0, p.steps.findIndex(st => st.region === 'pivot' || st.region === 'new'));
    slots[first].key = {root: b.root, scale: b.scale.id};
    // keep chords after the insertion in their original key
    if (S.prog[at] && !S.prog[at].key) S.prog[at].key = {root: prevKey.root, scale: prevKey.scale.id};
  }
  S.prog.splice(at, 0, ...slots);
  S.sel = at + slots.length - 1; F = null;
  setStatus('Inserted ' + p.name.toLowerCase() + ' → ' + MO.keyLabel(b));
  changed();
}
function previewModPath(pi) {
  const p = modCache[pi]; if (!p) return;
  const a = modFrom(), lastIdx = S.sel >= 0 ? S.sel : S.prog.length - 1;
  const chords = [lastIdx >= 0 ? S.prog[lastIdx].ch : MO.tonicChord(a)].concat(p.steps.map(s => s.ch));
  const slots = chords.map(ch => ({ch, beats: Math.min(S.mod.beats, 2)}));
  let prev = null; const v = slots.map(sl => { const x = E.voice(sl.ch, vopts({prevTop: prev ? prev[prev.length - 1] : null}), prev); prev = x.upper; return x; });
  const ev = ML.chordEvents(slots, v, S.vel), total = slots.length * slots[0].beats;
  if (isPlaying) stopPlay();
  earStop();
  if (MAX) { const msg = [total, 0, ev.length], to = heardAt(); ev.forEach(e => msg.push(+e[0].toFixed(3), +e[1].toFixed(3), encP(e[2], to), e[3])); toMaxBulk('preview', msg); }
  else { Synth.ensure(); if (!Synth.ctx) return; Synth.stopSched(); const t0 = Synth.ctx.currentTime + 0.05, spb = 60 / S.bpm; ev.forEach(e => Synth.note(e[2], e[3], t0 + e[0] * spb, e[1] * spb * 0.97, false)); }
}

/* ---------------------------------------------------------- render */
// one bad value must never freeze the editor: on an error, close panels, fall back to the Chords view and say so
function render() {
  try { renderInner(); }
  catch (e) {
    console.error(e);
    const retry = pop || S.view !== 'chords'; pop = null; libText = null; if (S.view !== 'chords') S.view = 'chords';
    if (retry) try { renderInner(); } catch (e2) { console.error(e2); }
    setStatus('Display error (' + (e && e.message || e) + '): switched back to Chords', true);
  }
}
// a slot focus that no longer points at its chord (section replaced by a chain, a variation, a library item…) is dropped
function fixFocus() { if (F && F.from === 'slot' && (!S.prog[F.i] || S.prog[F.i].ch !== F.ch)) F = null; if (S.sel >= S.prog.length) S.sel = -1; }
function renderInner() {
  reg = []; fixFocus(); playSync();   // (who has the MIDI keyboard is decided from the state, before anything is drawn)
  const bs = document.getElementById('bscroll'), sl = document.getElementById('slots');
  const scroll = [bs ? bs.scrollTop : 0, sl ? sl.scrollLeft : 0];
  // every scrolled panel keeps its position across a re-render (step edits, toggles…), keyed by tag.class + order
  const sig = el => el.tagName + '.' + (el.classList[0] || '');
  const kept = [], seen = {};
  $app.querySelectorAll('*').forEach(el => { const k = sig(el); seen[k] = (seen[k] || 0) + 1; if (el.scrollTop || el.scrollLeft) kept.push([k, seen[k], el.scrollTop, el.scrollLeft]); });
  const viewWas = render.lastView; render.lastView = S.view + (ROLE() === 'face' ? ':face' : '');
  if (ROLE() === 'face') { $app.className = 'face'; $app.innerHTML = renderFace() + renderPop(); paintMods(); }
  else {
    $app.className = 'editor';
    $app.innerHTML = renderHeader() + renderScalebar() + (S.view === 'learn' ? `<main class="learnmain">${renderLearn()}</main>` : S.view === 'melody' ? `<main class="melmain">${renderMelody()}</main>` : S.view === 'modulate' ? `<main class="modmain">${renderModulate()}</main>` : S.view === 'vary' ? `<main class="varmain">${renderVariations()}</main>` : S.view === 'rhythm' ? `<main class="rhmain">${renderRhythm()}</main>` : S.view === 'guitar' ? `<main class="rhmain">${renderGuitar()}</main>` : S.view === 'bass' ? `<main class="melmain">${renderBass()}</main>` : S.view === 'drums' ? `<main class="rhmain">${renderDrums()}</main>` : S.view === 'detect' ? `<main class="detmain">${renderDetect()}</main>` : `<main>${renderBrowser()}${renderInspector()}</main>`) + (S.view === 'learn' ? '' : renderProg()) + renderPop();
    const nbs = document.getElementById('bscroll'), nsl = document.getElementById('slots');
    if (nbs) nbs.scrollTop = scroll[0]; if (nsl) nsl.scrollLeft = scroll[1];
    if (kept.length && viewWas === render.lastView) {
      const n = {}, want = {}; kept.forEach(([k, i, t, l]) => (want[k + '#' + i] = [t, l]));
      $app.querySelectorAll('*').forEach(el => { const k = sig(el); n[k] = (n[k] || 0) + 1; const w = want[k + '#' + n[k]]; if (w) { el.scrollTop = w[0]; el.scrollLeft = w[1]; } });
    }
    afterRender();
  }
}
function afterRender() { if (S.view === 'detect') paintLive(); paintMods(); if (earTop) { earTop = false; const m = document.querySelector('.earmid'); if (m) m.scrollTop = 0; } }
const armedWaiting = () => MAX && S.sync && isPlaying && !liveRunning;
function playLabel() { const f = ROLE() === 'face'; if (!isPlaying) return f ? '▶' : '▶ Play'; if (armedWaiting()) return f ? '●' : '● Armed'; return f ? '■' : '■ Stop'; }
function playTitle() { if (!isPlaying) return MAX && S.sync ? VST ? 'Play in sync with the project: ChordWorks starts when the project plays' : 'Play in sync with Live (starts Live\'s transport)' : 'Play'; if (armedWaiting()) return 'Armed: waiting for ' + (VST ? 'the project to play' : 'Live\'s transport') + '. Click to disarm'; return 'Stop'; }
let playingRaw = -1, playingSec = -1, playingEntry = -1;
/* step playhead: each chord change (seqpos) anchors the position; between changes it runs on at the tempo */
let stepAnchor = null, stepRaf = 0, stepLastK = -1;
function anchorStep(i) {
  if (i < 0) { stepAnchor = null; return paintStep(-1); }
  if (stepAnchor && stepAnchor.exact && performance.now() - stepAnchor.t < 500) return;   // Max position ticks are running: they win
  const m = songPosOf(i);
  if (m && m.sec !== S.cur) { stepAnchor = null; return paintStep(-1); }
  const slot = m ? m.slot : i, st = ML.slotStarts(S.prog).starts;
  if (slot >= S.prog.length) { stepAnchor = null; return paintStep(-1); }
  stepAnchor = {beat: st[slot] || 0, len: S.prog[slot].beats, t: performance.now()};
  if (!stepRaf) stepRaf = requestAnimationFrame(stepLoop);
}
function stepFromSong(pos) {
  if (!isPlaying) return;
  let beat = pos;
  if (songMode()) {
    if (!evMap) evMap = buildSong().map;
    const st = buildSongStarts();
    let i = 0; while (i + 1 < st.length && st[i + 1] <= pos + 1e-6) i++;
    const m = evMap[i]; if (!m || m.sec !== S.cur) { stepAnchor = null; return paintStep(-1); }
    beat = (ML.slotStarts(S.prog).starts[m.slot] || 0) + (pos - st[i]);
  }
  stepAnchor = {beat, len: 0.25, t: performance.now(), exact: true};   // interpolate at most one 16th until the next tick
  paintStep(beat);
  if (!stepRaf) stepRaf = requestAnimationFrame(stepLoop);
}
let songStartsCache = null;
function buildSongStarts() { if (!songStartsCache || songStartsCache.k !== JSON.stringify(S.song) + S.sections.map(x => (x.prog || []).map(sl => sl.beats).join()).join('|')) {
  const k = JSON.stringify(S.song) + S.sections.map(x => (x.prog || []).map(sl => sl.beats).join()).join('|'); songStartsCache = {k, st: buildSong().starts}; } return songStartsCache.st; }
function stepLoop() {
  stepRaf = 0;
  if (!isPlaying || !stepAnchor) return paintStep(-1);
  let off = (performance.now() - stepAnchor.t) / 60000 * bpmNow();
  if (off >= stepAnchor.len) off = !songMode() && S.prog.length === 1 && S.loop ? off % stepAnchor.len : stepAnchor.len - 1e-3;   // one chord: no new mark ever comes
  paintStep(stepAnchor.beat + Math.max(0, off));
  stepRaf = requestAnimationFrame(stepLoop);
}
// the riff grid: the bar that plays on its tab, and its step when that bar is shown
let rfMark = '';
function paintRiff(beat) {
  const tabs = S.view === 'guitar' || S.view === 'bass' ? document.querySelectorAll('.rftab') : []; if (!tabs.length) { rfMark = ''; return; }
  let mark = ''; if (beat >= 0) { const n = BAR(), at = Math.floor(beat / n + 1e-6), x = beat - at * n, l = RH.riffCells(RH.riffShape({m: RH.riffBarOf(METER())}), RH.meterOf(METER())); let b = l.length - 1; while (b > 0 && l[b].at > x + 1e-6) b--;
    const cells = document.querySelectorAll('.rf[data-b="' + b + '"]').length || l[b].w; mark = [at % tabs.length, b, Math.min(cells - 1, Math.floor((x - l[b].at) / l[b].len * cells + 1e-6))].join(':'); }
  if (mark === rfMark && (!mark || document.querySelector('.rftab.now'))) return; rfMark = mark;
  document.querySelectorAll('.rf.now,.rftab.now').forEach(el => el.classList.remove('now')); if (!mark) return;
  const [bar, b, i] = mark.split(':').map(Number); if (tabs[bar]) tabs[bar].classList.add('now');
  if (bar === rfGrid().bar()) { const c = document.querySelector('.rf[data-b="' + b + '"][data-i="' + i + '"]'); if (c) c.classList.add('now'); }
}
function paintStep(beat) {
  paintRiff(beat);
  const a = S.M.arp, gk = S.view === 'bass' ? 'bass' : S.view === 'melody' && S.M.mode !== 'arp' ? 'mel' : null, gOn = beat >= 0 && gk && gridOn(gk) && (gk !== 'bass' || S.R.bass === 'gen');
  const on = gOn || (beat >= 0 && S.view === 'melody' && S.M.mode === 'arp' && a.rhythm === 'steps' && Array.isArray(a.steps) && a.steps.length);
  const k = gOn ? (G => Math.floor(beat / G.st + 1e-6) % G.s.length)(gridOf(gk)) : on ? Math.floor(beat / (ML.RATE[a.rate] || 0.25) + 1e-6) % a.steps.length : -1;
  if (k === stepLastK && (k < 0 || document.querySelector('.sq.now'))) return;
  stepLastK = k;
  document.querySelectorAll('.sq.now').forEach(el => el.classList.remove('now'));
  if (k >= 0) document.querySelectorAll('.sq[data-i="' + k + '"]').forEach(el => el.classList.add('now'));
}
function setPlayingIndex(i) {
  playingRaw = i; anchorStep(i);
  const m = songPosOf(i);
  if (i < 0) { playing = -1; playingSec = -1; playingEntry = -1; }
  else if (m) { playingSec = m.sec; playingEntry = m.entry; playing = m.sec === S.cur ? m.slot : -1; }
  else { playingSec = S.cur; playingEntry = -1; playing = i; }
  paintPlaying();
  document.querySelectorAll('[data-secchip]').forEach(el => el.classList.toggle('playing', +el.dataset.secchip === playingSec && isPlaying));
  document.querySelectorAll('[data-songentry]').forEach(el => el.classList.toggle('playing', +el.dataset.songentry === playingEntry && isPlaying));
}
function paintPlaying() {
  document.querySelectorAll('[data-slot]').forEach(el => { const i = +el.dataset.slot; el.classList.toggle('playing', i === playing); el.classList.toggle('trig', trigOn.has(i) && S.trig.mode === 'prog'); });
  document.querySelectorAll('[data-fpad]').forEach(el => { const i = +el.dataset.fpad; el.classList.toggle('playing', i === playing && S.trig.mode !== 'degrees'); el.classList.toggle('trig', trigOn.has(i)); });
  const b = document.querySelector('[data-act="playprog"]'); if (b) { b.classList.toggle('on', isPlaying); b.innerHTML = playLabel(); b.title = playTitle(); }
}
function changed(opts) { render(); save(); if (!opts || opts.pads !== false) sendPads(); refreshPlay(); }

/* ---------------------------------------------------------- progression ops */
function newSlot(ch) { const c = Object.assign({}, ch); delete c.adv; return {ch: c, beats: BAR(), inv: 'auto', oct: 0, lock: false}; }
// a template's chords, a bar each. Two that share a bar change on the beat (or group of an odd meter) nearest its middle
function templateSlots(t, k) {
  const half = E.templateHalves(t), B = BAR(), mt = RH.meterOf(METER()), marks = (mt.odd ? E.groupStarts(METER()) : Array.from({length: Math.round(B / mt.beat)}, (_, q) => q * mt.beat)).filter(x => x > 0.4 && x < B - 0.4);
  const cut = marks.length ? marks.reduce((a, x) => Math.abs(x - B / 2) <= Math.abs(a - B / 2) ? x : a) : B / 2; let first = true;
  return E.applyTemplate(t, k).map((ch, i) => { const s = newSlot(ch); if (half[i]) { s.beats = first ? cut : B - cut; first = !first; } return s; });
}
function addChord(ch, at) {
  commit();
  const i = at == null ? S.prog.length : at;
  S.prog.splice(i, 0, newSlot(ch)); S.sel = i; F = {ch: S.prog[i].ch, from: 'slot', i};
  changed();
}
const BASS_MOTION = [['roots', 'Roots', 'Every chord stands on its root'], ['smooth', 'Smooth', 'Smooth inversions: inversions (slash chords) chosen so the bass moves as little as possible'],
  ['step', 'Stepwise', 'Stepwise bass: inversions and passing slash chords so the bass walks by step: C – G/B – Am – Am/G – F']];
const genBass = () => (BASS_MOTION.some(x => x[0] === S.gen.bassMotion) ? S.gen.bassMotion : 'roots');
/* 🎲 Again in the style of the template you loaded: S.gen.like {name, n} is the last one (n: its length, until you choose a Length), S.gen.follow the check box.
   ✦ Generate and ✦ Idea make chords of their own, so Again then repeats those */
const genLike = () => { const g = S.gen, l = g.like; return g.follow === true && l && typeof l === 'object' && E.templateStyle(l.name) ? {name: l.name, n: Math.max(1, Math.min(16, Math.round(+l.n) || g.length))} : null; };
let likeLast = [];   // the last few, so that Again gives something else
function again() { const l = genLike(); generate(l ? {like: l} : undefined); }
function generate(o) {   // o: {adv, size, idea}: rolled as a part of ✦ Idea (one undo step for all of it); {like}: in the style of a template
  const g = o && o.idea ? Object.assign({}, S.gen, {adventure: o.adv}) : o && o.like ? Object.assign({}, S.gen, {length: o.like.n}) : S.gen;
  const locked = []; for (let i = 0; i < g.length; i++) locked.push(S.prog[i] && S.prog[i].lock ? S.prog[i].ch : null);
  const gp = size => E.generateProgression(key(), {length: g.length, adventure: g.adventure, size, cx: S.cx, ending: g.ending, startTonic: g.startTonic, seed: (Math.random() * 1e9) | 0}, locked);
  const keys = l => l.map(E.chordKey), like = o && o.like, was = S.gen.like;
  let chords = like ? E.templateLike(like.name, key(), {length: g.length, ending: g.ending, startTonic: g.startTonic, seed: 1 + Math.floor(Math.random() * 1e9), avoid: likeLast.concat([keys(S.prog.map(s => s.ch))])}, locked) : o && o.size && S.size === 'all' ? gp(o.size) : [];   // an idea's own chord size (triads, sevenths) only while Notes is on All, and only where the scale has such chords
  if (!chords.length) chords = gp(S.size);
  if (like) likeLast = likeLast.concat([keys(chords)]).slice(-4); else delete S.gen.like;
  if (!chords.length) { setStatus('Nothing fits these filters — try Notes: All', true); return false; }
  if (!(o && o.idea)) commit();
  const old = S.prog, sum = l => l.reduce((a, s) => a + s.beats, 0), tp = was && E.TEMPLATES.find(x => x[0] === was.name), odd = !tp || !E.templateHalves(tp)[chords.length - 1] || sum(old) % BAR() ? 0 : sum(old.slice(0, chords.length)) % BAR();   // (a template with two chords in one bar, cut between them: the first fills the bar. Lengths of your own stay)
  const beatsOf = i => old[i] ? old[i].beats + (odd && i === chords.length - 1 && !old[i].lock ? BAR() - odd : 0) : BAR(), isLock = i => !!(old[i] && old[i].lock);
  // bass motion: inversions / passing slash chords on top of the generated roots (a chord splits in two only if both halves keep a whole beat)
  const bm = like && chords.some(c => c.t === '5' || c.bass != null) ? 'roots' : genBass(), mt = RH.meterOf(METER()), half = i => beatsOf(i) / 2;
  const plan = E.bassMotion(chords, key(), bm, {ending: g.ending, fixed: chords.map((_, i) => isLock(i)),
    canSplit: chords.map((_, i) => half(i) >= mt.beat - 1e-6 && Math.abs(half(i) / mt.beat - Math.round(half(i) / mt.beat)) < 1e-6)});
  let ci = -1; S.prog = [];
  plan.forEach(x => {
    if (x.part !== 2) ci++;
    if (isLock(ci)) { if (x.part !== 2) S.prog.push(old[ci]); return; }
    S.prog.push(Object.assign(newSlot(x.ch), {beats: x.part ? half(ci) : beatsOf(ci)}));
  });
  S.sel = -1; F = null;
  const nSlash = S.prog.filter((sl, i) => !sl.lock && sl.ch.bass != null && sl.ch.bass !== sl.ch.root).length;
  setStatus('Generated ' + chords.length + ' chords' + (like ? ' in the style of ' + like.name : '') + (bm !== 'roots' && nSlash ? ' · ' + (bm === 'step' ? 'stepwise bass' : 'smooth bass') + ': ' + nSlash + ' inversion' + (nSlash > 1 ? 's' : '') : '') + (locked.some(Boolean) ? ' (locks kept)' : ''));
  if (!(o && o.idea)) changed();
}
/* ---------------------------------------------------------- ✦ Idea: chords, feel, bass and melody that suit each other
   S.idea {lock: {chords, feel, gtr, lead, bass, mel}, r: recipe id, at: when} is absent until used. The key, scale and meter stay the user's. */
const IDEA_PARTS = [['chords', 'Chords'], ['feel', 'Feel'], ['gtr', 'Guitar'], ['lead', 'Lead'], ['bass', 'Bass'], ['mel', 'Melody']];
// adv: adventure of the chords, size: their notes (3 triads, 4 sevenths) while Notes is on All; piano or pat (block patterns: the first names are 4/4, the others the same idea in 3/4, 6/8, 12/8 and odd meters); bass styles (lh: a piano's left hand is enough on one track); mel or arp settings; lead: the lead guitar's styles, where it plays. [a, b] = a range
const IDEAS = [
  {id: 'warm', name: 'Warm ballad', adv: [0.1, 0.3], piano: 'ballad', amt: [0.3, 0.75], lh: true, bass: ['root', 'pedal'], bd: [0.2, 0.4], mel: {style: ['hook', 'theme'], density: [0.35, 0.5], rests: [0.2, 0.4], leap: [0.2, 0.35], phrase: [2, 4]}, lead: ['ballad', 'pop', 'clean']},
  {id: 'soul', name: 'Late-night soul', adv: [0.45, 0.65], size: 4, piano: 'neosoul', amt: [0.4, 0.8], swing: [0.15, 0.35], lh: true, bass: ['groove'], bd: [0.35, 0.55], mel: {style: ['soul', 'syncopated'], density: [0.4, 0.6], rests: [0.25, 0.45], leap: [0.25, 0.4], scale: ['pent', '']}, lead: ['soul', 'jazz']},
  {id: 'sunday', name: 'Sunday lift', adv: [0.3, 0.55], piano: 'gospel', amt: [0.35, 0.7], swing: [0, 0.25], lh: true, bass: ['groove', 'root5'], bd: [0.4, 0.6], mel: {style: ['soul', 'call'], density: [0.4, 0.6], rests: [0.15, 0.3], leap: [0.25, 0.45], scale: ['pent']}, lead: ['soul', 'ballad']},
  {id: 'club', name: 'Club keys', adv: [0.15, 0.35], piano: 'house', amt: [0.3, 0.6], bass: ['octave', 'groove'], bd: [0.5, 0.7], mel: {style: ['hook', 'synth'], density: [0.35, 0.55], rests: [0.2, 0.4], leap: [0.15, 0.3], repeat: [0.6, 0.85], scale: ['pent', '']}, lead: ['funk', 'delay', 'pop']},
  {id: 'jazz', name: 'Small-room jazz', adv: [0.55, 0.8], size: 4, piano: 'jazz', amt: [0.35, 0.75], swing: [0.5, 0.65], bass: ['walk'], bd: [0.5, 0.6], mel: {style: ['jazz'], density: [0.5, 0.7], rests: [0.2, 0.35], leap: [0.3, 0.5], pickup: [1, 2]}, lead: ['jazz']},
  {id: 'box', name: 'Music box', adv: [0.05, 0.25], size: 3, piano: 'alberti', amt: [0.3, 0.6], lh: true, bass: ['root'], bd: [0.2, 0.3], mel: {style: ['folk', 'straight'], density: [0.45, 0.6], rests: [0.1, 0.2], leap: [0.2, 0.4], phrase: [4], repeat: [0.6, 0.8]}, lead: ['clean', 'pop']},
  {id: 'river', name: 'Flowing keys', adv: [0.1, 0.35], size: 3, piano: 'flow', amt: [0.3, 0.6], lh: true, bass: ['root', 'pedal'], bd: [0.2, 0.35], mel: {style: ['theme', 'sparse'], density: [0.3, 0.45], rests: [0.3, 0.45], leap: [0.2, 0.35], phrase: [4]}, lead: ['clean', 'ballad']},
  {id: 'dusty', name: 'Dusty lo-fi', adv: [0.35, 0.6], size: 4, piano: 'lofi', amt: [0.3, 0.6], swing: [0.25, 0.45], lh: true, bass: ['root', 'groove'], bd: [0.25, 0.4], mel: {style: ['soul', 'sparse'], density: [0.3, 0.45], rests: [0.35, 0.5], leap: [0.2, 0.35], scale: ['pent']}, lead: ['soul', 'jazz', 'clean']},
  {id: 'salsa', name: 'Salsa night', adv: [0.15, 0.4], piano: 'montuno', amt: [0.3, 0.6], bass: ['tumbao'], bd: [0.45, 0.6], mel: {style: ['call', 'syncopated'], density: [0.35, 0.5], rests: [0.35, 0.5], leap: [0.2, 0.4], phrase: [2, 4]}, lead: ['soul', 'jazz']},
  {id: 'film', name: 'Big screen', adv: [0.25, 0.5], piano: 'cinema', amt: [0.2, 0.5], lh: true, bass: ['pedal', 'root'], bd: [0.2, 0.3], mel: {style: ['theme'], density: [0.3, 0.4], rests: [0.2, 0.35], leap: [0.35, 0.55], phrase: [4]}, lead: ['ballad', 'trem', 'twin']},
  {id: 'boogie', name: 'Roadhouse boogie', adv: [0.05, 0.25], size: 3, piano: 'boogie', amt: [0.35, 0.65], swing: [0.75, 0.9], lh: true, bass: ['walk'], bd: [0.5, 0.6], mel: {style: ['call', 'straight'], density: [0.35, 0.5], rests: [0.35, 0.5], leap: [0.2, 0.35], scale: ['blues']}, lead: ['blues', 'rock', 'country']},
  {id: 'dub', name: 'Sunny dub', adv: [0.05, 0.3], size: 3, piano: 'reggae', amt: [0.25, 0.5], bass: ['reggae'], bd: [0.4, 0.55], mel: {style: ['call', 'sparse'], density: [0.3, 0.45], rests: [0.35, 0.5], leap: [0.15, 0.3], scale: ['pent']}, lead: ['clean', 'delay', 'soul']},
  {id: 'radio', name: 'Radio pop', adv: [0.1, 0.3], pat: ['poppush', 'tresillo', 'dotted', 'quarters', 'waltz8', 'six8lilt', 'twelve8', 'longshort'], bass: ['groove', 'rock8'], bd: [0.45, 0.65], mel: {style: ['hook'], density: [0.45, 0.65], rests: [0.15, 0.3], leap: [0.15, 0.3], repeat: [0.6, 0.85], scale: ['pent', '']}, lead: ['pop', 'clean', 'delay']},
  {id: 'camp', name: 'Campfire', adv: [0, 0.2], size: 3, pat: ['strum8', 'strum16', 'waltz', 'six8', 'doowop', 'eighths'], strum: 25, bass: ['root5'], bd: [0.3, 0.4], mel: {style: ['folk', 'hook'], density: [0.4, 0.55], rests: [0.15, 0.3], leap: [0.15, 0.3], scale: ['pent']}, lead: ['country', 'pop', 'clean']},
  {id: 'cafe', name: 'Beach café', adv: [0.4, 0.6], size: 4, pat: ['bossa', 'jazzwaltz', 'six8lilt', 'shuffle128', 'longshort'], strum: 12, bass: ['root5', 'tumbao'], bd: [0.35, 0.5], mel: {style: ['jazz', 'syncopated'], density: [0.4, 0.55], rests: [0.25, 0.4], leap: [0.25, 0.4], phrase: [2, 4]}, lead: ['jazz', 'soul']},
  {id: 'funk', name: 'Tight funk', adv: [0.25, 0.5], pat: ['funk', 'charleston', 'jazzwaltz', 'six8off', 'shuffle128', 'stabs'], gate: 0.5, swing: [0.05, 0.25], bass: ['funk'], bd: [0.5, 0.75], mel: {style: ['call', 'busy'], density: [0.35, 0.5], rests: [0.35, 0.5], leap: [0.2, 0.4], scale: ['pent', 'blues']}, lead: ['funk', 'soul']},
  {id: 'blue', name: 'Slow blue', adv: [0.25, 0.45], size: 3, pat: ['shuffle', 'halfshuf', 'jazzwaltz', 'six8ballad', 'slowblues', 'shuffle128', 'longshort'], bass: ['walk', 'root'], bd: [0.3, 0.5], mel: {style: ['call', 'straight'], feel: 'triplet', density: [0.4, 0.55], rests: [0.25, 0.45], leap: [0.2, 0.35], scale: ['blues']}, lead: ['blues', 'ballad']},
  {id: 'drift', name: 'Wide drift', adv: [0.3, 0.55], pat: ['bars', 'halves', 'waltzbar', 'six8dot', 'dot128', 'pulse'], bass: ['pedal', 'root'], bd: [0.2, 0.3], arp: {pattern: ['converge', 'up', 'walk'], rate: ['1/16', '1/8'], octaves: [2], gate: [0.8, 0.95]}, lead: ['clean', 'delay', 'trem']},
  {id: 'drive', name: 'Night drive', adv: [0.15, 0.35], pat: ['eighths', 'halves', 'waltz8', 'six8', 'twelve8', 'drive'], gate: 0.7, bass: ['rock8', 'octave'], bd: [0.6, 0.8], arp: {pattern: ['up', 'updown', 'broken'], rate: ['1/16'], octaves: [1, 2], gate: [0.5, 0.75]}, lead: ['delay', 'pop', 'tap']},
  {id: 'crypt', name: 'Candlelight', adv: [0.15, 0.4], size: 3, piano: 'gothic', amt: [0.35, 0.75], lh: true, bass: ['pedal', 'root'], bd: [0.2, 0.3], mel: {style: ['theme'], density: [0.3, 0.45], rests: [0.25, 0.4], leap: [0.25, 0.45], phrase: [4]}, lead: ['ballad', 'twin', 'neo']},
  {id: 'encore', name: 'Encore', adv: [0.05, 0.3], size: 3, piano: 'rock', amt: [0.35, 0.7], lh: true, bass: ['rock8', 'root5'], bd: [0.45, 0.65], mel: {style: ['hook', 'call'], density: [0.4, 0.6], rests: [0.2, 0.35], leap: [0.2, 0.4], repeat: [0.5, 0.75], scale: ['pent', '']}, lead: ['rock', 'ballad', 'twin']},
  {id: 'neon', name: 'Neon pulse', adv: [0.1, 0.3], piano: 'synth', amt: [0.3, 0.6], lh: true, bass: ['octave', 'rock8'], bd: [0.6, 0.8], arp: {pattern: ['up', 'updown', 'broken'], rate: ['1/16'], octaves: [2], gate: [0.5, 0.75]}, lead: ['delay', 'pop', 'shred']},
  {id: 'rain', name: 'Rainy window', adv: [0.05, 0.3], size: 3, piano: 'indie', amt: [0.3, 0.6], lh: true, bass: ['root', 'pedal'], bd: [0.2, 0.35], mel: {style: ['hook', 'sparse'], density: [0.3, 0.4], rests: [0.35, 0.5], leap: [0.15, 0.3], phrase: [4], repeat: [0.5, 0.75]}, lead: ['clean', 'delay', 'pop']},
  {id: 'tide', name: 'Slow tide', adv: [0.2, 0.5], piano: 'organ', amt: [0.3, 0.6], lh: true, bass: ['pedal'], bd: [0.2, 0.3], mel: {style: ['theme', 'sparse'], density: [0.3, 0.45], rests: [0.25, 0.4], leap: [0.2, 0.4], phrase: [4]}, lead: ['ballad', 'clean', 'trem']},
  {id: 'after', name: 'After hours', adv: [0.35, 0.6], size: 4, pat: ['deepstab', 'offbeat', 'garagestab', 'gate34', 'gate68', 'gate128', 'stabs'], gate: 0.6, bass: ['deephouse'], bd: [0.4, 0.65], mel: {style: ['soul', 'hook'], density: [0.3, 0.45], rests: [0.35, 0.5], leap: [0.15, 0.3], repeat: [0.6, 0.85], scale: ['pent']}, lead: ['funk', 'soul', 'delay']},
  {id: 'warehouse', name: 'Warehouse', adv: [0.2, 0.5], pat: ['technostab', 'gate34', 'gate68', 'gate128', 'stabs'], gate: 0.5, bass: ['techno'], bd: [0.45, 0.75], arp: {pattern: ['up', 'broken', 'converge'], rate: ['1/16'], octaves: [1], gate: [0.35, 0.55]}, lead: ['delay', 'clean']},
  {id: 'sunrise', name: 'Sunrise set', adv: [0.1, 0.3], size: 3, pat: ['trancegate', 'tranceoff', 'bars', 'gate34', 'gate68', 'gate128', 'eighths'], gate: 0.7, bass: ['trance'], bd: [0.45, 0.7], mel: {style: ['synth', 'theme'], density: [0.4, 0.6], rests: [0.1, 0.3], leap: [0.25, 0.45], phrase: [2, 4], repeat: [0.6, 0.85]}, lead: ['delay', 'pop', 'clean']},
  {id: 'orbit', name: 'Liquid orbit', adv: [0.3, 0.55], size: 4, pat: ['liquid', 'bars', 'waltzbar', 'six8dot', 'dot128', 'pulse'], bass: ['dnb'], bd: [0.35, 0.65], mel: {style: ['soul', 'hook', 'theme'], density: [0.3, 0.45], rests: [0.3, 0.45], leap: [0.2, 0.4], phrase: [2, 4]}, lead: ['clean', 'delay', 'soul']},
  {id: 'twostep', name: 'Two-step', adv: [0.3, 0.55], size: 4, pat: ['garagestab', 'deepstab', 'gate34', 'gate68', 'gate128', 'stabs'], gate: 0.6, swing: [0.25, 0.45], bass: ['garage2'], bd: [0.4, 0.65], mel: {style: ['soul', 'hook'], density: [0.35, 0.5], rests: [0.3, 0.45], leap: [0.15, 0.3], scale: ['pent', '']}, lead: ['soul', 'funk']},
  {id: 'midnight', name: 'Midnight 808', adv: [0.1, 0.35], size: 3, pat: ['trappad', 'trapbell', 'bars', 'waltzbar', 'six8dot', 'dot128', 'pulse'], bass: ['sub808'], bd: [0.3, 0.6], mel: {style: ['hook', 'synth'], density: [0.3, 0.5], rests: [0.3, 0.45], leap: [0.15, 0.35], repeat: [0.65, 0.9], scale: ['pent', '']}, lead: ['clean', 'soul', 'delay']},
  {id: 'crate', name: 'Crate digger', adv: [0.35, 0.6], size: 4, pat: ['boombapchop', 'lofichop', 'jazzwaltz', 'six8lilt', 'shuffle128', 'longshort'], swing: [0.3, 0.55], bass: ['boombap'], bd: [0.35, 0.6], mel: {style: ['soul', 'jazz', 'call'], density: [0.3, 0.45], rests: [0.35, 0.5], leap: [0.2, 0.35], scale: ['pent']}, lead: ['soul', 'jazz', 'funk']},
  // with 🎸 Guitar on: these instead. side: how the chords beside it play, a piano style or '' = long held chords (they leave the riff room)
  {id: 'highway', name: 'Highway rock', adv: [0.1, 0.3], size: 3, gtr: ['rock8', 'verse'], side: ['', 'ballad'], amt: [0.4, 0.85], bass: ['rock8'], bd: [0.45, 0.65], mel: {style: ['hook', 'call'], density: [0.4, 0.6], rests: [0.25, 0.4], leap: [0.2, 0.4], scale: ['pent']}, lead: ['rock', 'blues']},
  {id: 'garage', name: 'Garage punk', adv: [0, 0.2], size: 3, gtr: ['punk', 'open8'], side: [''], amt: [0.4, 0.85], bass: ['rock8'], bd: [0.45, 0.65], mel: {style: ['hook', 'straight'], density: [0.4, 0.55], rests: [0.2, 0.35], leap: [0.15, 0.3], repeat: [0.6, 0.85], scale: ['pent', '']}, lead: ['rock', 'pop']},
  {id: 'anthem', name: 'Arena anthem', adv: [0.1, 0.35], size: 3, gtr: ['arena', 'stabs'], side: ['cinema', 'organ', ''], amt: [0.4, 0.85], bass: ['root', 'pedal'], bd: [0.45, 0.65], mel: {style: ['theme', 'hook'], density: [0.3, 0.45], rests: [0.2, 0.35], leap: [0.35, 0.55], phrase: [4]}, lead: ['ballad', 'rock', 'twin']},
  {id: 'irongallop', name: 'Iron gallop', adv: [0.15, 0.4], gtr: ['gallop', 'rgallop'], side: ['', 'cinema'], amt: [0.4, 0.85], bass: ['rock8'], bd: [0.45, 0.65], follow: true, mel: {style: ['busy'], density: [0.5, 0.7], rests: [0.2, 0.35], leap: [0.25, 0.45], scale: ['pent', '']}, lead: ['twin', 'shred', 'neo']},
  {id: 'heavy', name: 'Heavy chug', adv: [0.15, 0.4], gtr: ['chug8', 'chug16', 'synco', 'trip', 'build'], side: ['', 'cinema', 'organ'], amt: [0.4, 0.85], bass: ['rock8'], bd: [0.45, 0.65], follow: true, mel: {style: ['sparse'], density: [0.3, 0.45], rests: [0.35, 0.5], leap: [0.2, 0.35]}, lead: ['shred', 'twin', 'tap']},
  {id: 'drop', name: 'Breakdown', adv: [0.1, 0.35], gtr: ['break'], side: ['cinema', ''], amt: [0.4, 0.85], bass: ['root'], bd: [0.45, 0.65], follow: true, mel: {style: ['sparse'], density: [0.25, 0.4], rests: [0.4, 0.55], leap: [0.2, 0.4]}, lead: ['trem', 'shred']},
  {id: 'frost', name: 'Frost tremolo', adv: [0.2, 0.45], gtr: ['trem', 'tremline'], side: ['', 'cinema', 'gothic'], amt: [0.4, 0.85], bass: ['pedal'], bd: [0.45, 0.65], mel: {style: ['theme', 'sparse'], density: [0.3, 0.4], rests: [0.2, 0.35], leap: [0.25, 0.4], phrase: [4]}, lead: ['trem', 'twin']},
  {id: 'porch', name: 'Porch strum', adv: [0, 0.2], size: 3, gtr: ['strum', 'ballad'], side: ['ballad', 'alberti', ''], amt: [0.4, 0.85], bass: ['root5'], bd: [0.45, 0.65], mel: {style: ['folk', 'straight'], density: [0.4, 0.55], rests: [0.15, 0.3], leap: [0.15, 0.3], scale: ['pent']}, lead: ['country', 'pop', 'ballad']},
  {id: 'mixtape', name: 'Indie mixtape', adv: [0.1, 0.35], size: 3, gtr: ['indie8', 'indieoct', 'popmute'], side: ['', 'ballad'], amt: [0.4, 0.85], bass: ['rock8', 'root'], bd: [0.45, 0.65], mel: {style: ['hook', 'syncopated'], density: [0.4, 0.55], rests: [0.2, 0.35], leap: [0.2, 0.35], repeat: [0.6, 0.85], scale: ['pent', '']}, lead: ['pop', 'clean', 'delay']},
  {id: 'juke', name: 'Juke joint', adv: [0.1, 0.3], size: 3, gtr: ['shuffle', 'slowblues'], swing: [0.8, 0.8], side: ['boogie', ''], amt: [0.4, 0.85], bass: ['walk', 'root'], bd: [0.45, 0.65], mel: {style: ['call', 'straight'], density: [0.4, 0.55], rests: [0.25, 0.45], leap: [0.2, 0.35], scale: ['blues']}, lead: ['blues']},
  {id: 'dustroad', name: 'Dust road', adv: [0, 0.2], size: 3, gtr: ['country', 'country6'], side: [''], amt: [0.4, 0.85], bass: ['root5'], bd: [0.45, 0.65], mel: {style: ['folk', 'call'], density: [0.4, 0.55], rests: [0.15, 0.3], leap: [0.15, 0.3], scale: ['pent']}, lead: ['country']},
  {id: 'scratch', name: 'Scratch funk', adv: [0.25, 0.5], gtr: ['funk16', 'funkline'], side: ['neosoul', 'lofi', ''], amt: [0.4, 0.85], bass: ['funk'], bd: [0.45, 0.65], mel: {style: ['call', 'busy'], density: [0.35, 0.5], rests: [0.35, 0.5], leap: [0.2, 0.4], scale: ['pent', 'blues']}, lead: ['funk', 'soul']},
  {id: 'sunday', name: 'Sunday soul', adv: [0.2, 0.45], gtr: ['soul', 'soul3'], side: ['neosoul', ''], amt: [0.4, 0.85], bass: ['groove', 'root5'], bd: [0.45, 0.65], mel: {style: ['soul', 'call'], density: [0.3, 0.5], rests: [0.3, 0.45], leap: [0.2, 0.4], scale: ['pent', '']}, lead: ['soul', 'blues']},
  {id: 'dawn', name: 'Long dawn', adv: [0.1, 0.35], gtr: ['postrock'], side: ['cinema', 'ballad'], amt: [0.4, 0.85], bass: ['pedal', 'root'], bd: [0.45, 0.65], mel: {style: ['theme', 'sparse'], density: [0.25, 0.4], rests: [0.3, 0.45], leap: [0.2, 0.4], phrase: [4]}, lead: ['trem', 'clean', 'delay']},
  {id: 'island', name: 'Island skank', adv: [0.05, 0.3], size: 3, gtr: ['skank'], side: ['reggae'], amt: [0.4, 0.85], bass: ['reggae'], bd: [0.45, 0.65], mel: {style: ['call', 'sparse'], density: [0.3, 0.45], rests: [0.35, 0.5], leap: [0.15, 0.3], scale: ['pent']}, lead: ['clean', 'soul']},
];
// the dice shown: with 🎸 Guitar on it has its own (and there is one for a lead: ✦ Idea rolls a lead that plays, its own dice also brings one in), and Feel is how the chords beside it play (none when they are off)
const ideaParts = () => IDEA_PARTS.filter(([k]) => k === 'gtr' ? !!GUITAR() : k === 'lead' ? !!GUITAR() || leadOn('lead') : k !== 'feel' || chordsToo());
const ideaOf = id => IDEAS.find(x => x.id === id);
const IDEA = () => { const o = S.idea && typeof S.idea === 'object' && !Array.isArray(S.idea) ? S.idea : {}, l = o.lock && typeof o.lock === 'object' ? o.lock : {}; return {lock: Object.fromEntries(IDEA_PARTS.map(([k]) => [k, (k === 'gtr' && l.gtr === undefined ? l.feel : l[k]) === true])), r: ideaOf(o.r) ? o.r : null, at: Number.isFinite(o.at) ? o.at : 0}; };
const anyOf = a => a[Math.floor(Math.random() * a.length)], between = a => +(a[0] + Math.random() * (a[1] - a[0])).toFixed(2);
function ideaFeel(x, lh) {   // lh: a locked bass is the piano's left hand, so it has to stay a piano
  const R = S.R, ids = RH.rhythmsFor(METER()).map(r => r[0]).filter(id => id !== 'sustain' && id !== 'custom');
  ideaGroove(x);
  const pno = x.gtr ? anyOf(lh && x.side.some(Boolean) ? x.side.filter(Boolean) : x.side) || (lh ? 'cinema' : '') : x.piano, pat = x.gtr ? ideaOf('drift').pat : x.pat;
  R.strum = x.strum || 0; R.gate = x.gate || RH.R_DEFAULTS.gate;
  if (R.guitar && !x.gtr) R.guitar = Object.assign({}, R.guitar, {on: false});
  if (pno) R.piano = {on: true, style: pno, lh: 'auto', rh: 'auto', amt: between(x.gtr ? [0.2, 0.45] : x.amt), seed: 1 + Math.floor(Math.random() * 999999)};
  else { const fit = pat.map(id => ids.includes(id) ? id : ids.find(q => q.startsWith('odd:' + id + ':'))).filter(Boolean); R.pattern = anyOf(fit.length ? fit : ids); if (R.piano) R.piano = Object.assign({}, R.piano, {on: false}); }
}
const ideaGroove = x => { S.R.push = 0; S.R.swing = x.swing ? between(x.swing) : 0; S.R.lockGroove = true; };   // one swing for chords, guitar, bass and melody / arp
function ideaGuitar(x) {
  const R = S.R;
  R.guitar = Object.assign({}, RH.GUITAR_DEFAULTS, {gate: RH.R_DEFAULTS.gate, strum: 0, accent: R.guitar && R.guitar.accent != null ? R.guitar.accent : R.accent, style: anyOf(x.gtr), amt: between(x.amt), seed: 1 + Math.floor(Math.random() * 999999)}, R.guitar && (R.guitar.riff || R.guitar.riffs) ? {src: 'style', riff: R.guitar.riff, riffs: R.guitar.riffs} : null, R.guitar && R.guitar.locks ? {locks: R.guitar.locks} : null, R.guitar && R.guitar.play === false ? {play: false} : null, R.guitar && R.guitar.harm ? {harm: R.guitar.harm === 'own' ? RH.gHarmIs(R.guitar.hpl) && R.guitar.hpl !== 'own' ? R.guitar.hpl : 'auto' : R.guitar.harm, hseed: R.guitar.hseed} : null, ...['riff2', 'riffs2', 'hwas'].map(k => (R.guitar && R.guitar[k] ? {[k]: R.guitar[k]} : null)));   // (a guitar that was switched off with the old Chords button stays silent)
}
function ideaBass(x, line) {   // line: a real bass line, even where the piano's left hand would do
  const P = PIANO(); line = line || S.R.bass === 'gen' && bPlayer();   // (a bass guitar player stays)
  S.M.playBass = true;
  if (!line && x.lh && P && P.lh !== 'off' && !bassSplit()) { S.R.bass = 'with'; return; }
  if (!line && x.gtr && GUITAR() && !bassSplit()) { S.R.bass = 'with'; return; }   // the guitar's low strings carry it
  const B = BG(); S.R.bass = 'gen'; if (bfMine()) return;   // your own riff stays as you painted it
  B.seed = 1 + Math.floor(Math.random() * 999999);
  if (bPlayer()) { B.density = between(x.bd); return; }
  if (!gridOn('bass')) { B.style = anyOf(x.bass); B.density = between(x.bd); B.follow = !!x.follow; }   // your own grid keeps its rhythm
}
/* the lead guitar: a style of the recipe. Its role is mostly auto (it answers a melody, and plays throughout without one), so it still fits when the melody is switched on or off later; only fills are for beside a melody.
   A second lead goes along: in harmony by itself, else with a style of the recipe too */
const LEAD_LIKE = {synco2: 'heavy', break2: 'drop', four: 'jazz', pickdark: 'crypt', pickintro: 'drift', pickflow: 'drift', pickfolk: 'camp', pickmute: 'mixtape', pickfifth: 'dawn'};   // guitar styles that no idea rolls: whose leads suit them
// the lead's own dice: the players of what is playing, by the guitar's style, else by the idea it came from
const leadRecipe = r => { const g = GUITAR(), o = ideaOf(r), fit = q => !!q && !!q.gtr && q.gtr.includes(g.style); return g ? (fit(o) ? o : IDEAS.find(fit) || ideaOf(LEAD_LIKE[g.style])) : o && !o.gtr ? o : null; };
function ideaLead(x) {
  const roll = (k, st) => { const K = ML.leadKind(st), L = S.R[k]; S.R[k] = Object.assign({tech: 'some'}, L && typeof L === 'object' ? L : {}, {on: true, play: true, style: st, seed: 1 + Math.floor(Math.random() * 999999), busy: Math.max(0.05, Math.min(1, +(K.set.density + between([-0.15, 0.2])).toFixed(2))), scale: undefined, mine: undefined, pstyle: undefined, feel: x.mel && x.mel.feel === 'triplet' || (S.R.swing || 0) >= 0.7 && !K.line && !K.straight ? 'triplet' : 'straight'}, ...LEAD_OLD.map(q => ({[q]: undefined}))); };
  const st = () => 'lg:' + anyOf(x.lead), two = leadOn('lead2') && !leadMine(LEAD('lead2')) ? leadRole(LEAD('lead2')) : null;
  roll('lead', st()); S.R.lead.role = !leadHears() || Math.random() < 0.7 ? 'auto' : 'fill'; if (two && two !== 'harm') roll('lead2', st());
}
// a melody that hardly pauses leaves a lead almost nothing to say: other lines and fills are tried first, then the lead takes the tune (free: the melody was rolled too), or keeps the fullest of them; it never plays over the melody
function ideaHeard(free) {
  const n = () => ((buildEvents().lead || {notes: []}).notes.length), L0 = S.R.lead; let best = L0, most = n();
  for (let i = 0; i < 7 && most < 3; i++) { S.R.lead = Object.assign({}, L0, {seed: 1 + Math.floor(Math.random() * 999999), role: i < 4 || !leadHears() ? L0.role : 'fill'}); const k = n(); if (k > most) { most = k; best = S.R.lead; } }
  S.R.lead = best;
  if (most < 3 && (free || !leadHears())) { if (free) S.M.playMel = false; S.R.lead = Object.assign({}, best, {role: 'auto'}); }
}
function ideaMel(x) {
  const M = S.M, set = (o, d) => { for (const k in d) o[k] = !Array.isArray(d[k]) ? d[k] : typeof d[k][0] === 'number' && !['phrase', 'pickup', 'octaves'].includes(k) ? between(d[k]) : anyOf(d[k]); };
  M.seed = 1 + Math.floor(Math.random() * 999999999); M.playMel = true; M.touched = true;
  M.mel.swing = +S.R.swing || 0; M.arp.swing = +(M.mel.swing * 2 / 3).toFixed(2);   // the feel's swing, also where Lock groove is off (a locked feel of your own)
  if (x.arp) { M.mode = 'arp'; if (M.arp.rhythm !== 'steps') set(M.arp, x.arp); return; }
  M.mode = 'melody';
  if (!gridOn('mel')) set(M.mel, {style: x.mel.style, density: x.mel.density, rests: x.mel.rests, feel: x.mel.feel || 'straight', pickup: x.mel.pickup || [0, 0, 1], phrase: x.mel.phrase || [2]});
  set(M.mel, {leap: x.mel.leap, repeat: x.mel.repeat || [0.4, 0.65], contour: ['arch', 'wave', 'valley', 'free'], scale: x.mel.scale || ['']});
}
// locked bars keep their rhythm; when the chords under them changed, their notes move onto the new ones
function ideaRefit() { [BG0(), S.M.mel].concat(LEAD_KEYS.map(k => LEAD(k))).forEach(T => { if (T && T.locks) Object.keys(T.locks).forEach(b => { if (+b < melBars() && lockStale(+b, T)) refitBar(+b, T === S.M.mel ? undefined : T); }); }); }
const BG0 = () => S.R.bassGen && typeof S.R.bassGen === 'object' ? S.R.bassGen : null;
// only: roll just this part (whatever its lock)
function rollIdea(only) {
  const I = IDEA(), shown = ideaParts(), on = k => shown.some(p => p[0] === k) && (only ? k === only : !I.lock[k] && (k !== 'lead' || leadOn('lead') && !ldMine('lead')));   // (a line you painted stays, as a painted bass riff does; its own dice brings the player back)
  if (!shown.some(([k]) => on(k))) return setStatus('Every part is locked: unlock one to get a new idea', true);
  const gtr = !!GUITAR();   // Guitar on: guitar ideas, otherwise the others
  const lhBass = !gtr && I.lock.bass && on('feel') && !!PIANO() && S.R.bass === 'with' && !S.bass;   // a locked bass that the piano's left hand plays: the new feel is a piano too
  // a lead that stays as it is goes on with what it does: beside a melody it answers there is a melody again, and where it carries the tune none comes in
  const ld = LEAD('lead'), stays = !only && leadOn('lead') && !on('lead') && (ldMine('lead') || ld.role !== 'all' && leadRole(ld) !== 'fill'), heard = leadHears(), arp = S.M.playMel && !heard, hadLead = LEADS('lead');
  const pick = anyOf(IDEAS.filter(q => q.id !== I.r && !(stays && heard && q.arp && on('mel')) && !!q.gtr === gtr && (!lhBass || q.piano) && (only !== 'mel' || S.M.mode !== 'arp' || gtr || q.arp || Math.random() < 0.5)));
  const x = only === 'lead' && leadRecipe(I.r) || pick, snap = snapshot(true), start = !rolls.length && S.prog.length ? secSnapshot() : null;
  if (on('chords') || !S.prog.length) { if (generate({adv: between(x.adv), size: x.size, idea: true}) === false) return; }
  const gSw = () => { const P = GUITAR(); return P && (RH.GUITAR_STYLES.find(q => q.id === P.style) || {}).swing || 0; }, wasSw = gSw(); if (on('gtr')) { if (!chordsToo() && !I.lock.feel) ideaGroove(x); ideaGuitar(x); }
  if (on('feel')) { ideaFeel(x, gtr && I.lock.bass && !!PIANO() && S.R.bass === 'with'); if (only && !PIANO() && !GUITAR() && S.R.bass === 'with' && !S.bass && !I.lock.bass) ideaBass(x, true); }   // from two hands back to block chords: the bass went with the left hand
  { const b = gSw(); if (b && !S.R.swing && RH.meterOf(METER()).beat === 1) S.R.swing = b; else if (wasSw && !b && S.R.swing === wasSw && !on('feel')) S.R.swing = 0; }   // a guitar shuffle always swings, whichever dice was rolled, and takes its swing away again
  if (on('bass')) ideaBass(x, only === 'bass');
  if (on('mel') && !(stays && arp && !x.arp)) ideaMel(x);   // (an arp under a lead that stays: it stays too)
  // the lead may take the tune, but not from a melody with a rhythm or bars of your own
  const free = !only && on('mel') && !x.arp && !gridOn('mel') && !Object.keys(S.M.mel.locks || {}).some(b => +b < melBars());
  if (on('lead')) { if (free && Math.random() < 0.4) S.M.playMel = false; ideaLead(x); } else if (stays && !heard && !arp && on('mel') && !x.arp) S.M.playMel = false;
  ideaRefit();
  if (on('lead')) ideaHeard(free);
  undoStack.push(snap); if (undoStack.length > 120) undoStack.shift(); redoStack = [];
  if (start) addRoll('Before', start);
  S.idea = {lock: I.lock, r: only === 'lead' ? I.r : x.id, at: Date.now()};
  const part = only && IDEA_PARTS.find(p => p[0] === only)[1];
  const player = on('lead') ? ML.leadKind(LEAD('lead').style).name : '';
  S.sel = -1; F = null; addRoll(only ? part + ': ' + (player || x.name) : x.name); ideaSeen = S.idea.at;
  changed(); if (on('lead') && !hadLead) { checkParts(); render(); }
  const lead = on('lead') ? ' · ' + player + {all: leadHears() || S.M.playMel ? '' : ' plays the tune', answer: ' answers', fill: ' fills'}[leadRole(LEAD('lead'))] : '';
  setStatus(only ? 'New ' + part.toLowerCase() + (only === 'lead' ? lead + (hadLead ? '' : leadWhere()) : ' · ' + x.name) : '✦ ' + x.name + lead + (shown.some(([k]) => I.lock[k]) ? ' (locked parts kept)' : '') + (on('gtr') && Object.keys(gLocks()).some(b => +b < melBars()) && rfHere() ? ' (locked guitar bars kept)' : '') + (isPlaying ? '' : ' · press ▶'));
}
/* the last eight ideas (this session only): click one to bring it back */
let rolls = [], rollNo = 0, ideaSeen = 0;
function addRoll(name, sec) { rolls.push({n: name === 'Before' ? 0 : ++rollNo, name, sec: sec || secSnapshot()}); if (rolls.length > 8) rolls.shift(); }
const rollSig = sec => JSON.stringify([sec.prog, sec.R, sec.M, sec.root, sec.scale, sec.meter]);
function renderIdeaBar() {
  const I = IDEA(), now = rolls.length ? rollSig(secSnapshot()) : '', k = key();
  const parts = ideaParts().map(([id, l]) => { const L = I.lock[id], nm = id === 'mel' && S.M.mode === 'arp' ? 'Arp' : l;
    return `<span class="ideapart${L ? ' locked' : ''}"><button data-act="ideapart" data-v="${id}" title="${id === 'lead' && !leadOn('lead') ? 'Adds a lead guitar that suits the song, ' + (VST ? 'on MIDI channel 6' : 'on a track of its own') : 'Roll only this part: ' + nm.toLowerCase()}">🎲 ${nm}</button><button data-act="idealock" data-v="${id}" title="${L ? 'Unlock: ✦ Idea changes it again' : 'Lock: ✦ Idea leaves it as it is'}">${L ? '🔒' : '🔓'}</button></span>`; }).join('');
  const chips = rolls.map((r, i) => `<button data-act="roll" data-v="${i}" class="rollchip${rollSig(r.sec) === now ? ' on' : ''}" title="${esc(r.name + ' · ' + r.sec.prog.map(sl => E.chordName(sch(sl), k)).join(' '))}">${r.n || '⟲'}</button>`).join('');
  return `<div class="ideabar"><button class="on" data-act="idea" title="Chords, feel,${GUITAR() ? ' guitar,' : ''}${leadOn('lead') ? ' lead,' : ''} bass and melody that suit each other, in your key. Locked parts stay">✦ Idea</button>${parts}
    ${rolls.length ? `<span class="sep"></span><span class="lbl" title="Your last ideas, until ${VST ? 'this window' : 'the device'} is closed. Keep the ones you like">Ideas</span>${chips}<button data-act="rollkeep" title="Copy what you hear now into a new section, and go on here">★ Keep as section</button>` : '<span class="ideahint">One click for a full loop in your key. Lock what you like, roll the rest.</span>'}</div>`;
}

/* ---------------------------------------------------------- playback */
const bpmNow = () => MAX ? (liveTempo || 120) : S.bpm;
// Lock groove: the chords' swing by position (the "&" moves swing/6 beat, the "e" and "a" swing/12), straight-16th meters only
const grooveShift = (t, sw) => { const f = t - Math.floor(t + 1e-9); return Math.abs(f - 0.5) < 1e-4 ? sw / 6 : (Math.abs(f - 0.25) < 1e-4 || Math.abs(f - 0.75) < 1e-4) ? sw / 12 : 0; };
function swingLine(line, sw, six) {
  if (!(sw > 0) || RH.meterOf(METER()).beat !== 1) return line;
  const starts = line.map(e => e[0]);
  // a note only swings if it doesn't jump past the next note (32nd lines stay straight)
  return line.map(e => { const d = six && starts.some(t => Math.abs(t - e[0] - 1 / 6) < 1e-3) ? 0 : grooveShift(e[0], sw); return d && !starts.some(t => t > e[0] + 1e-6 && t < e[0] + d + 0.06) ? [e[0] + d, Math.max(0.05, e[1] - d)].concat(e.slice(2)) : e; });
}
// anticipate chord changes like the chords do (after swing, so a swung change is found where the chords put it):
// the note on the change (a ratchet moves as one) goes `push` earlier, notes in the gap give way, the note before is cut (or dropped if only a stub would remain)
function pushLine(line, starts, push, sw) {
  let out = line.map(e => e.slice()).sort((a, b) => a[0] - b[0]);
  const swung = RH.meterOf(METER()).beat === 1 && sw > 0;
  starts.forEach((c0, i) => {
    if (i === 0) return;
    const c = c0 + (swung ? grooveShift(c0, sw) : 0), ns = c - push;
    const on = out.filter(e => Math.abs(e[0] - c) < 0.03);
    if (!on.length) return;   // nothing lands on this change: leave the line alone
    const grp = new Set(on);
    on.forEach(n => {   // ratchet: following hits of the same pitch, same length, tightly spaced
      let last = n;
      for (const e of out) {
        if (e[0] <= last[0] + 1e-6 || e[2] !== n[2]) continue;
        if (e[0] - last[0] < 0.2 && e[0] - (last[0] + last[1]) < 0.05 && Math.abs(e[1] - n[1]) < 0.02) { grp.add(e); last = e; } else if (e[0] > last[0] + 0.2) break;
      }
    });
    const ratchet = grp.size > on.length;
    out = out.filter(e => grp.has(e) || !(e[0] >= ns - 1e-6 && e[0] < c - 0.03));
    out = out.filter(e => {
      if (grp.has(e) || !(e[0] < ns && e[0] + e[1] > ns)) return true;
      const nd = ns - e[0] - 0.01;
      if (nd < Math.max(0.1, e[1] / 2)) return false;   // no 30-ms stubs
      e[1] = nd; return true;
    });
    grp.forEach(e => { e[0] -= push; if (!ratchet) e[1] += push; });
  });
  out.sort((a, b) => a[0] - b[0]);
  out.forEach((e, k) => { const n = out.find((f, j) => j > k && f[2] === e[2]); if (n && e[0] + e[1] > n[0] - 0.01) e[1] = Math.max(0.03, n[0] - e[0] - 0.01); });   // a lengthened note never rings into its own next hit
  return out;
}
/* The parts of a section or a song, each a list of [start, length, pitch, velocity, part, tag]:
   gtr    the guitar (always tagged)
   back   the block chords or the piano, and the bass (part 2). Never tagged
   chords both of them in one list, as the page draws them
   riff   the guitar's strokes as data, for a bass that plays along (none without a guitar; see gRiffData)
   line   the arp or the melody; lineWith the same moved clear of chords on its own track */
const splitGuitar = l => { const gtr = [], back = []; l.forEach(e => (RH.G.isTag(e[5]) ? gtr : back).push(e)); return {gtr, back}; };
// a guitar note of a section whose Chords are off: there the guitar plays the chords (alone: the whole section, solo: those notes of a song)
const gAlone = (ev, e) => !!(ev.alone || ev.solo && ev.solo.has(e));
// guitar and chords together. The bass: a line of its own follows the guitar's hits; any other belongs to the chords' voicing
// which of the two a bass line that follows plays along with: the guitar while there is one, or the chords if you chose them (bassGen.src 'chords')
const bassWithChords = () => { const b = S.R.bassGen; return !!(b && b.kind !== 'player' && b.follow && b.src === 'chords' && GUITAR() && chordsToo()); };
const withChords = (g, c) => { const gen = S.R.bass === 'gen' && !bassWithChords(); return g.filter(e => e[4] !== 2 || gen).concat(c.filter(e => e[4] !== 2 || !gen)).sort((a, b) => a[0] - b[0]); };
/* ---- the lead guitars (S.R.lead and S.R.lead2 {on, play, style, seed, busy, feel, role, oct, scale, tech, locks, lockSig; LEAD_OLD: from older songs, where the melody's settings shaped it}): a part of its own, always on a track of its own. The styles: melody.js, LEAD_KINDS; how it is played: rhythm.js, leadPlay.
   S.R.lead2 plays only beside the first: role 'harm' in harmony with it (with: '3', '5', '6', '8', '1' the same notes), 'turns' they take turns (turn: 1, 2 or 4 bars), 'answer' or 'fill' in its gaps.
   ev.lead (ev.lead2) = {line, wline, wheel}: line for an output without a pitch wheel (slides), wline and wheel for one with it (bends and vibrato) */
const LEAD_KEYS = ['lead', 'lead2'], LEAD_NAMES = {lead: 'Lead', lead2: 'Lead 2'}, LEAD_PART = {lead: 6, lead2: 7};   // the part's number in blockOf
const leadSet = (R, k) => { const L = R && R[k || 'lead']; return L && typeof L === 'object' && !Array.isArray(L) && L.on && ML.leadKind(L.style) && (k !== 'lead2' || leadSet(R)) ? L : null; };
const leadLoud = (R, k) => { const L = leadSet(R, k); return !!L && L.play !== false && (k !== 'lead2' || leadLoud(R)); }, LEAD = k => leadSet(S.R, k), leadOn = k => leadLoud(S.R, k);
const leadHeard = k => (songMode() ? S.song.some(e => !!S.sections[e.s] && leadLoud(e.s === S.cur ? S.R : S.sections[e.s].R, k)) : leadOn(k)), leadPlays = () => LEAD_KEYS.some(leadHeard);   // a lead that is heard: it needs a track
const LEADS = k => !!LEAD(k) || songMode() && S.song.some(e => S.sections[e.s] && e.s !== S.cur && !!leadSet(S.sections[e.s].R, k));   // here or in the song
// the sound of the leads: the guitar's, or a plugin of their own (S.gtr.lead)
const LP = () => { const g = S.gtr || myGtr(); return RH.G.plug(g && RH.G.PLUGS.some(x => x.id === g.lead) ? Object.assign({}, g, {plug: g.lead}) : g); };
const WHEEL = () => (S.gtr || myGtr() || {}).wheel !== false;   // bends and vibrato travel as the pitch wheel. Off: S.gtr.wheel false
// a lead's settings as the melody writer takes them. The groove is the guitars' (Swing and Push of the section), put on afterwards
/* ---- what the others play, for a lead that listens (role: 'auto', 'all' it plays throughout, 'answer' in the gaps of the others, 'fill' at the ends of bars).
   It answers the melody if one plays, else the guitar, else the chords. auto: it answers a melody, otherwise it plays throughout */
const leadHears = () => S.M.playMel && S.M.mode !== 'arp', leadRole = L => (leadMine(L) ? (L === S.R.lead2 ? 'mine' : 'all') : L === S.R.lead2 ? (['turns', 'answer', 'fill'].includes(L.role) ? L.role : 'harm') : L.role === 'all' || L.role === 'answer' || L.role === 'fill' ? L.role : leadHears() ? 'answer' : 'all');
// under a solo the guitars make room, where they are left to choose: the first plays no fills of its own, the second doubles it
const soloOn = () => leadOn('lead') && leadRole(LEAD('lead')) === 'all' && LEAD_KEYS.some(k => leadOn(k) && (k === 'lead' || LEAD(k).role === 'turns') && (ML.leadKind(LEAD(k).style) || {}).solo), doubles = () => { const g = GUITAR(); return !!g && (g.harm === '1' || g.harm === 'auto' && soloOn()); };
const roomR = () => { const g = GUITAR(); return g && soloOn() && (g.fill === 'auto' || g.harm === 'auto') ? {guitar: Object.assign({}, S.R.guitar, g.fill === 'auto' ? {fill: 'off'} : null, g.harm === 'auto' ? {harm: ''} : null)} : null; };
// the same strokes by a second player: a few ms later or not, a little softer
const doubled = l => { const h = t => Math.round(t * 48) * 7919 % 9; return l.map(e => { const d = h(e[0]) * bpmNow() / 60000; return [e[0] + d, Math.max(0.03, e[1] - d), e[2], Math.max(1, e[3] - 5 + h(e[0]) % 3)].concat(e.slice(4)); }); };
/* the others as a lead hears them: wins the windows for answers and fills on the straight grid (null: throughout), acc the accents, ring what sounds long [start, end, pitch], top the usual highest ringing note of the guitar.
   A melody leaves room where it is silent, or holds a note, for a beat or more (the longer gaps, if there are enough of them); guitar and chords where they stop for a beat. Without such gaps: every second bar, or its last half beside a melody */
function bandHears(L, mel, riff, chords, total, as) {   // (as: in another role than its own)
  const role = as || leadRole(L), B = BAR(), gt = gtrOn() ? chords.filter(e => RH.G.isTag(e[5])) : [], back = gt.length ? gt : S.M.playChords ? chords.filter(e => e[4] !== 2 && !RH.G.isTag(e[5])) : [];
  const soft = e => RH.G.isTag(e[5]) && ['pm', 'pmc', 'dead'].includes(RH.G.untag(e[5]).art), ring = back.filter(e => e[1] >= 0.75 && !soft(e)).concat(mel ? mel.filter(e => e[1] >= 0.75) : []).map(e => [e[0], e[0] + e[1], e[2]]);
  let acc = []; if (gt.length && riff) acc = riff.filter(h => h.acc).map(h => Math.round(h.t * 4) / 4); else { const at = {}; back.forEach(e => { const t = Math.round(e[0] * 4) / 4; at[t] = Math.max(at[t] || 0, e[3]); }); const max = Math.max(0, ...Object.values(at)); acc = Object.keys(at).filter(t => at[t] >= max - 6).map(Number); }
  const tops = {}; gt.filter(e => e[1] >= 0.75 && !soft(e)).forEach(e => { const b = Math.floor(e[0] / B + 1e-6); tops[b] = Math.max(tops[b] || 0, e[2]); }); const tl = Object.values(tops).sort((a, b) => a - b), top = tl.length ? tl[tl.length >> 1] : null;
  if (role !== 'answer' && role !== 'fill') return {wins: null, acc, ring, top};
  const up = t => Math.ceil((t - 0.2) * 2) / 2, down = t => Math.floor((t + 0.2) * 2) / 2, gaps = [], src = (mel || back).slice().sort((a, b) => a[0] - b[0]); let z = 0, on = -1;
  const gap = to => { let a = Math.max(0, up(z)); if (a < on + 0.1) a += 0.5; const b = Math.min(total, down(to)); if (b - a >= 1 - 1e-6) gaps.push({t: a, z: b}); };
  src.forEach(e => { if (e[0] > z + 0.02) gap(e[0]); on = Math.max(on, e[0]); z = Math.max(z, e[0] + (mel ? Math.min(e[1], 1) : e[1])); }); gap(total);
  const bars = Math.ceil(total / B - 1e-6), pulse = RH.meterOf(METER()).beat === 1.5 ? 1.5 : 1, half = pulse > 1 ? Math.max(1.5, B / 2) : Math.ceil(B / 2), busy = L.busy == null ? ML.leadKind(L.style).set.density : +L.busy, endOf = b => Math.min(total, (b + 1) * B); let wins;
  if (role === 'answer') {   // (to a riff: after the first beat of every second bar, by turns to the end of that bar and into the next one)
    const wide = gaps.filter(g => g.z - g.t >= (mel ? 1.5 : 2)); wins = (wide.length * 4 >= bars ? wide : mel ? gaps : []).slice();
    if (!wins.length) for (let b = 1; b < bars; b += 2) wins.push({t: mel ? Math.max(b * B, endOf(b) - half) : b * B + (B > 2 ? pulse : 0), z: endOf(b), land: !mel && b % 4 === 1 && b < bars - 1});
  } else { const n = busy >= 0.5 ? 2 : 4, ends = []; for (let b = Math.min(n, bars) - 1; b < bars; b += n) ends.push(b); if (ends[ends.length - 1] !== bars - 1 && bars > n) ends.push(bars - 1);
    const at = ends.map(b => ({t: Math.max(b * B, endOf(b) - (pulse > 1 ? Math.min(3, half) : Math.min(2, half))), z: endOf(b), land: !mel}));
    if (mel && gaps.length) { const own = gaps.filter(g => at.some(w => g.t < w.z - 0.4 && g.z > w.t + 0.4)); wins = own.length ? own : gaps.slice().sort((a, b) => b.z - b.t - a.z + a.t).slice(0, ends.length); }
    else wins = at.concat(mel ? [] : gaps.filter(g => g.z - g.t >= 2 && !at.some(w => g.t < w.z + 1 && g.z > w.t)));
    wins.sort((a, b) => a.t - b.t); }
  wins = wins.filter(w => w.z - w.t > 0.9); if (!wins.length) wins.push({t: Math.max(0, total - half), z: total});
  return {wins, acc, ring, top, part: mel && gaps.length ? mel : null};
}
const leadTrip = L => L.feel === 'triplet' && !(ML.leadKind(L.style) || {}).straight;
const leadSwing = L => { const q = leadMine(L); return (q ? q.even : leadTrip(L) && METER() === '4/4') ? 0 : +S.R.swing || 0; };   // triplets are never swung
function leadMel(L, H) {
  const K = ML.leadKind(L.style), lift = H && H.top != null && L.oct == null && L.low == null && L.high == null ? Math.max(0, Math.min(K.mute ? 0 : K.ring || K.duo ? 3 : 7, H.top + 5 - K.set.low)) : 0, up = +L.oct || lift, of = (k, d) => (Number.isFinite(L[k]) ? L[k] : d), D = ML.MEL_DEFAULTS.mel, a = of('low', K.set.low), b = of('high', K.set.high), top = Math.min(Math.max(a, b) + up, RH.G.OPEN(LP().tuning)[5] + 21);
  // (lift: by itself it keeps a fourth above what usually rings on the first guitar)
  return Object.assign({}, D, K.set, ...LEAD_OLD.map(k => (typeof L[k] === typeof D[k] && (typeof L[k] !== 'number' || Number.isFinite(L[k])) ? {[k]: L[k]} : null)), {style: L.style, density: L.busy == null ? K.set.density : +L.busy, scale: L.scale == null ? K.set.scale : L.scale, feel: leadTrip(L) ? 'triplet' : 'straight', high: top, low: Math.min(Math.min(a, b) + up, top - (Number.isFinite(L.low) || Number.isFinite(L.high) ? 0 : 14)), locks: L.locks || null, lockSig: L.lockSig || null,
    swing: 0, _raw: true, _bpm: bpmNow(), _sw: 2 * leadSwing(L), _tapMs: {odin3: 120, odinari: 62}[LP().id] || 70, _sweepMs: {odin3: 95, odinari: 80}[LP().id] || 80}, H && H.wins ? {_wins: H.wins} : null, H && H.own ? {_own: H.own, phrase: H.size} : null, H ? {_acc: H.acc} : null);   // (_bpm, _sw: how fast a solo may play)
}
// long notes a half tone from something that rings along (ring) move to the nearest note of the chord; ok(e, p): may this one move, may it be p
function unrub(line, ring, slots, st, lo, hi, ok) {
  line.forEach((e, i) => { if (e[1] < 0.9 || !ok(e)) return; let q = 0; while (q + 1 < st.length && st[q + 1] <= e[0] + 1e-6) q++; const on = ring.filter(x => Math.min(x[1], e[0] + e[1]) - Math.max(x[0], e[0]) >= 0.5).map(x => x[2]), rubs = p => on.some(x => [1, 11].includes(E.mod12(x - p))), cs = E.chordPcs(slots[q].ch);
    if (!rubs(e[2])) return; const l = []; for (let p = Math.max(lo, e[2] - 5); p <= Math.min(hi, e[2] + 5); p++) if (p !== e[2] && cs.includes(E.mod12(p)) && !rubs(p) && ok(e, p) && !(line[i - 1] && line[i - 1][2] === p)) l.push(p); if (l.length) e[2] = l.reduce((a, p) => Math.abs(p - e[2]) < Math.abs(a - e[2]) ? p : a); });
}
// the straight line. A long note a half tone from something that rings along moves to the nearest note of the chord (a locked bar is left alone)
const leadRaw = (L, seed, withLocks, H) => { const q = leadMine(L), m = leadMel(L, H), slots = SP(), st = ML.slotStarts(slots).starts; if (!withLocks) m.locks = null; let line = q ? ldEvents(L, q) : ML.melodyEvents(slots, progVoicings(), key(), m, seed, S.prog.map((_, i) => slotKey(i)), METER());
  if (H && H.own) { const B = BAR(); line = line.filter(e => H.own(Math.floor(e[0] / B + 1e-6))); line.forEach(e => { let b = Math.floor(e[0] / B + 1e-6) + 1; while (b * B < e[0] + e[1] && H.own(b)) b++; if (!H.own(b)) e[1] = Math.max(0.06, Math.min(e[1], b * B - e[0] - 0.05)); }); }   // (only its own turns)
  if (H && !q) unrub(line, H.ring, slots, st, Math.min(m.low, m.high), Math.max(m.low, m.high), e => !(m.locks && m.locks[Math.floor(e[0] / BAR() + 1e-6)]));
  return line; };
function leadEvents(L, slots, starts, total, H, more) {
  if (!slots.length) return undefined; const m = leadMel(L, H), sw = leadSwing(L), push = +S.R.push || 0; const raw = H ? leadRaw(L, L.seed || 1, true, H) : []; raw.forEach((e, i) => { e[4] = undefined; e[6] = i; }); let line = swingLine(raw, sw, !!(ML.leadKind(L.style).solo || {}).figs || !!leadMine(L));   // (sextuplets are never swung)
  if (push > 0) { const was = {}; line.forEach(e => { was[e[6]] = e[0]; }); line = pushLine(line, (ML.leadKind(L.style).solo || {}).figs || leadMine(L) ? starts.filter((c, i) => !i || !line.some(e => Math.abs(e[0] - c - 1 / 6) < 1e-3)) : starts, push, sw);   // (a figure in sextuplets that begins on the change stays whole there: its bar alone decides, so a locked one keeps it)
    const ps = starts.slice(1).map(t => t - push), near = bpmNow() / 1000;
    line = line.filter((e, i) => { const x = line[i + 1]; return !x || !(x[2] === e[2] && x[0] - e[0] < 0.36 || x[0] - e[0] < near) || leadMine(L) && was[x[6]] - x[0] < push / 2 || !ps.some(t => Math.abs(x[0] - t) < 0.12); }); }   // (a run into a pushed chord: the note before it goes if it is the same one, or a stub of 60 ms)
  { const K = ML.leadKind(L.style), late = K.late ? Math.max(15, Math.min(30, K.late * 60000 / bpmNow())) * bpmNow() / 60000 : 0;   // (behind the beat: 15 to 30 ms at any tempo; and with Swing the notes of a running line still meet)
    if (late) line.forEach(e => { const d = Math.min(late, e[1] / 3); if (e[0] > 1e-6) { e[0] += d; e[1] -= d; } });
    if (K.line && sw > 0) line.forEach((e, i) => { const x = line[i + 1], gap = x ? x[0] - e[0] - e[1] : 9; if (gap > 0 && gap < 0.25) e[1] += gap; }); }
  if (H && H.part) line = line.filter(e => { const x = H.part.find(p => p[0] > e[0] + 0.02 && p[0] < e[0] + e[1]); if (x) e[1] = x[0] - e[0] - 0.02; return e[1] >= 0.1; });   // (an answer ends when the melody comes in, wherever Swing and Push have put it)
  if (more && more.length) { const t0 = more[0][0]; line = line.filter(e => e[0] < t0 - 0.05); line.forEach(e => { e[1] = Math.min(e[1], t0 - e[0]); }); line = line.concat(more); }
  if (!line.length) return undefined;
  const at = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-6) i++; return i; }, mt = RH.meterOf(METER()), plug = LP();
  const K = ML.leadKind(L.style); return RH.leadPlay(line, {style: L.style, solo: !!K.solo, tap: !!K.tap, sweep: !!(K.solo && K.solo.figs && K.solo.figs.includes('sweep')), plain: !!K.plain, ring: !!K.ring, trem: !!K.trem, mute: !!K.mute, still: !!K.still, bends: !!K.bends, twang: !!K.twang, duo: K.duo || null, duoTo: H && H.from != null ? H.from - push - 0.06 : null, third: i => (E.chordIv(slots[i].ch).map(E.mod12).includes(4) ? E.mod12(slots[i].ch.root + 4) : -1), tremKey: !!(plug.keys && plug.keys.trem), tech: L.tech || 'some', bpm: bpmNow(), tuning: plug.tuning, plug: plug.id, bar: BAR(), beat: mt.odd ? 1 : mt.beat, phrase: m.phrase, total, slotAt: at, push, until: (i, t) => { let z = i + 1 < starts.length ? starts[i + 1] - push : total; if (H && H.own) { const B = BAR(); let b = Math.floor(t / B + 1e-6) + 1; while (b * B < z && H.own(b)) b++; z = Math.min(z, b * B); } if (H && H.wins) { const w = H.wins.find(w => t < w.z - 0.05); if (w) z = Math.min(z, w.z); } if (H && H.part) { const x = H.part.find(p => p[0] > t + 0.02); if (x) z = Math.min(z, x[0]); } return z; }, chord: i => E.chordPcs(slots[i].ch), root: i => E.mod12(slotKey(i).root),
    scale: i => { const s = ML.melScale(slotKey(i), m); return s ? [...s.pcs] : E.scalePcs(leadKey(L, i, slots[i].ch)); }});
}
// the key as this lead plays it over a chord
const leadKey = (L, i, ch) => { const k = slotKey(i); return (ML.leadKind(L.style) || {}).harm && !ML.melScale(k, leadMel(L)) && ML.leadHarm(k, new Set(E.chordPcs(ch))) ? Object.assign({}, k, {scale: E.SCALE_BY_ID.harmminor}) : k; };
// the first lead's notes from the time from on, in harmony: next to it, all of them an octave lower where the neck ends. The other hand is a few ms behind and a little softer
function leadHarmony(notes, L, slots, starts, total, from, ring) {
  const by = ['5', '6', '8', '1'].includes(String(L.with)) ? +L.with : 3, open = RH.G.OPEN(LP().tuning), top = open[5] + 21, keyAt = i => leadKey(LEAD('lead') || L, i, slots[i].ch), at = t => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + (+S.R.push || 0) + 1e-6) i++; return i; };
  // (a third that is hammered on is one note here)
  notes = notes.filter(n => !(n.twang && !n.art)).map(n => { const q = n.twang && notes[notes.indexOf(n) - 1]; return q ? Object.assign({}, n, {t: q.t, d: n.t + n.d - q.t, art: null}) : n; });
  const l = notes.filter(n => n.t >= from - 1e-6).map(n => { const i = at(n.t), late = (3 + Math.round(n.t * 48) * 7919 % 6) * bpmNow() / 60000; return [n.t + late, Math.max(0.03, Math.min(n.d, total - n.t - late)), n.p + (by === 1 ? 0 : by === 8 ? 12 : Math.max(3, RH.gUp(n.p, by, keyAt(i), slots[i].ch))), Math.max(1, n.v - 4), n]; }).filter(e => e[0] < total - 0.02);
  // (two moving notes that would become one note twice: the one that is no chord note takes the plain step of the key)
  if (by !== 1 && by !== 8) l.forEach((e, j) => { const q = l[j - 1]; if (!q || e[2] !== q[2] || e[4].p === q[4].p) return; for (const x of [q, e]) { const n = x[4], i = at(n.t), K = E.scalePcs(keyAt(i)); if (n.d > 0.6 || K.length !== 7 || !K.includes(E.mod12(n.p)) || E.chordPcs(slots[i].ch).includes(E.mod12(n.p))) continue; let p = n.p; for (let c = by - 1; c;) if (K.includes(E.mod12(++p))) c--; if (p !== x[2]) { x[2] = p; break; } } });
  const hi = Math.max(...l.map(e => e[2])), sh = L.oct === -12 || hi > top ? (by === 8 ? -24 : -12) : L.oct === 12 && hi + 12 <= top ? 12 : 0; l.forEach(e => { e[2] += sh; while (e[2] < open[0]) e[2] += 12; });
  if (by !== 1 && by !== 8) unrub(l, ring, slots, starts, open[0], top, (e, p) => p == null || E.mod12(p - e[4].p) > 2 && E.mod12(p - e[4].p) < 10);
  return l;
}
/* who of the two leads plays when. Turns: the bars go by turns, the first lead begins, and the last turn is for both in harmony (from three turns on). A lead that answers or fills shares its windows in the same way */
function leadsPlay(line, riff, chords, slots, starts, total) {
  const ev = {lead: undefined, lead2: undefined}, hears = {}, A = LEAD('lead'), Z = LEAD('lead2'), B = BAR(); if (!A) return {ev, hears};
  const H = hears.lead = bandHears(A, leadHears() && line.length ? line : null, riff, chords, total), mine = !!leadMine(Z), r = !Z ? null : !mine ? leadRole(Z) : Z.over ? 'mine' : ['turns', 'answer', 'fill'].includes(Z.role) ? Z.role : 'harm', push = +S.R.push || 0;   // (a line of the second lead's own changes nothing in what the first one plays: it keeps the turns it had, unless over says it plays throughout)
   let H2 = null, from = Z && r === 'harm' ? 0 : null;
  if (r === 'turns') {
    const W = H.wins, bars = Math.ceil(total / B - 1e-6), size = Math.max(1, Math.min([1, 2, 4].includes(+Z.turn) ? +Z.turn : 2, bars >> 1)), n = W ? W.length : Math.ceil(bars / size), both = n > 2 ? n - 1 : -1, first = i => i % 2 === 0 || i === both, second = i => i % 2 === 1 && i !== both, turn = b => Math.floor(b / size);
    if (n < 2) from = 0; else { from = both < 0 ? null : W ? W[both].t : both * size * B; H2 = Object.assign({}, H, W ? {wins: W.filter((_, i) => second(i))} : {own: b => second(turn(b)), size}); Object.assign(H, W ? {wins: W.filter((_, i) => first(i))} : {own: b => first(turn(b)), size}); }
  }
  if (from != null) H.from = from;
  ev.lead = leadEvents(A, slots, starts, total, H); if (!Z) return {ev, hears};
  const one = ev.lead ? ev.lead.notes : [];
  if (r === 'answer' || r === 'fill') { // it leaves room for the melody too. Where the two together leave none, the leads share the windows of the first
    const tune = leadHears() ? line : [], both = one.map(n => [n.t, n.d, n.p, n.v]).concat(tune).sort((a, b) => a[0] - b[0]); H2 = bandHears(Z, both.length ? both : null, riff, chords, total, r); H2.ring = H2.ring.concat(H.ring);
    if (tune.length && !H2.part && H.wins && H.wins.length > 1) { const W = H.wins; H.wins = W.filter((_, i) => i % 2 === 0); H2 = Object.assign({}, H, {wins: W.filter((_, i) => i % 2 === 1)}); ev.lead = leadEvents(A, slots, starts, total, H); } }
  if (mine) { hears.lead2 = bandHears(Z, null, riff, chords, total); ev.lead2 = leadEvents(Z, slots, starts, total, hears.lead2); return {ev, hears}; }   // its own line: throughout
  hears.lead2 = H2; ev.lead2 = leadEvents(r === 'harm' ? A : Z, slots, starts, total, H2, from != null ? leadHarmony(one, Z, slots, starts, total, from ? from - push - 0.05 : 0, H.ring) : null); hears.both = from != null;   // (both: they end together)
  return {ev, hears};
}
function buildEvents() {
  const v = progVoicings(), slots = SP();
  const {starts, total} = ML.slotStarts(slots);
  // Lock groove (optional): the Rhythm page's swing and push drive the melody / arp too
  const lockG = !!S.R.lockGroove, sw = +S.R.swing || 0;
  // the line is built straight, then gets the chords' own swing by position, then their push
  const Mg = lockG ? Object.assign({}, S.M, {mel: Object.assign({}, S.M.mel, {swing: 0, _raw: true}), arp: Object.assign({}, S.M.arp, {swing: 0})}) : S.M;
  const gs = S.M.mode === 'arp' ? pickShapes(slots, v, slots.map((_, i) => slotKey(i)), afterChord()) : null;
  let line = slots.length ? ML.lineEvents(slots, v, key(), gs ? Object.assign({}, Mg, {arp: Object.assign({}, Mg.arp, {_gs: gs})}) : Mg, slots.map((_, i) => slotKey(i)), METER()) : [];
  const tripGrid = S.M.mode !== 'arp' && S.M.mel && S.M.mel.rsrc === 'grid' && SG.norm(S.M.mel.grid, METER(), 'mel').g !== '16';   // a melody on a triplet grid is never swung
  if (lockG && line.length) { if (!tripGrid) line = swingLine(line, sw); if (+S.R.push > 0) line = pushLine(line, starts, +S.R.push, tripGrid ? 0 : sw); if (S.M.mode !== 'arp') ML.melLate(line, S.M.mel); }   // (a style that plays behind the beat does it after the groove)
  if (gs) line = pickTidy(line, starts, lockG ? +S.R.push || 0 : 0, gs.gap);
  // the piano's hands leave room for a melody that plays, and for a bass on its own track
  const gt = GUITAR(), both = !!gt && chordsToo(), pno = PIANO() ? {_mel: S.M.playMel && S.M.mode !== 'arp' ? line : null, _melLow: S.M.mel.low, _keepBass: bassSplit()} : null;
  const part = x => RH.rhythmEvents(slots, v, Object.assign({}, S.R, S.R.bassGen && typeof S.R.bassGen === 'object' ? {bassGen: bTuned(S.R.bassGen)} : null, {meter: METER(), _keys: slots.map((_, i) => slotKey(i)), _after: afterChord()}, x), bpmNow(), S.vel, S.M.seed);
  const room = gt ? roomR() : null, dbl = doubles(), riff = gt ? [] : undefined;   // the guitar's strokes as data (gRiffData)
  const gtr2 = [];   // the second guitar's notes. A list of their own everywhere: they never share a track with the first guitar
  const ends = [];   // the guitar's strokes in a Riff ending: the bass of the chords ends with them too
  let chords = gt ? part(Object.assign({_gtr: gtrR(), _keepBass: bassSplit(), _riff: riff, _ends: ends, _gtr2: gtr2}, room)) : part(pno);
  if (both) { const c = part(Object.assign({guitar: null}, pno)); chords = withChords(chords, ends.length ? c.filter(e => e[4] !== 2).concat(RH.gEndBass(c.filter(e => e[4] === 2), ends)) : c); }
  if (dbl) gtr2.push(...doubled(chords.filter(e => RH.G.isTag(e[5]))));
  // when chords and an arp play together on the same pitches, each arp note-off would cut the held chord note:
  // the combined version moves the arp up by the octave that collides least (none if it is already clear)
  let lineWith = line;
  if (S.M.mode === 'arp' && line.length && !RH.G.isTag(line[0][5])) {
    const hits = sh => line.reduce((n, e) => n + (chords.some(c => !(GOUT() && RH.G.isTag(c[5])) && c[2] === e[2] + sh && c[0] < e[0] + e[1] - 1e-6 && e[0] < c[0] + c[1] - 1e-6) ? 1 : 0), 0);
    const best = [0, 12, 24].map(sh => ({sh, n: hits(sh)})).reduce((a, b) => b.n < a.n ? b : a);
    if (best.sh) lineWith = line.map(e => [e[0], e[1], Math.min(127, e[2] + best.sh), e[3]]);
  }
  const leads = leadsPlay(line, riff, chords, slots, starts, total);
  return Object.defineProperty(Object.assign({chords, line, lineWith, total, starts, alone: !!gt && !both || undefined, riff, gtr2: gtr2.length ? gtr2 : undefined}, leads.ev, splitGuitar(chords)), 'hears', {value: leads.hears});
}
// split outputs: chords play on this track; bass (pitch + 128) and arp/melody (pitch + 256) go to ChordWorks Part devices
const SPLIT = () => VST || !!(S.out && S.out.split);
const BUS = () => VST ? 1 : Math.max(1, Math.min(8, (S.out && S.out.bus) | 0 || 1));
// what goes to ChordWorks Part devices: 'both' (bass + melody/arp), 'bass' (melody/arp stays here) or 'line' (bass stays here)
const PARTS = () => (!VST && S.out && ['both', 'bass', 'line'].includes(S.out.parts) ? S.out.parts : 'both');
const bassSplit = () => SPLIT() && PARTS() !== 'line';
const lineSplit = () => SPLIT() && PARTS() !== 'bass';
// the guitar and the chords on two tracks (S.out.gtr, also without Split): 1 the guitar goes to a Part, 2 the chords do and the guitar stays on this track; 0 both here
const GOUT = () => (VST || S.out && S.out.gtr === 'gtr' ? 1 : S.out && S.out.gtr === 'chords' ? 2 : 0);
// where a note plays: 7 second lead, 6 lead and 5 second guitar (always tracks of their own), 1 arp / melody Part, 2 bass Part, 3 guitar Part, 4 chords Part, 0 this track. gtr: a note of the guitar (or picked on its shapes). What has no Part of its own stays with the chords
const partOf = (part, gtr) => (part === 2 && bassSplit() ? 2 : part === 1 && lineSplit() ? 1 : gtr ? (GOUT() === 1 ? 3 : 0) : GOUT() === 2 ? 4 : 0);
// a clicked chord, a scale, a preview: with the chords; on this track while no Part plays them
const heardAt = () => (GOUT() === 2 && !(partInfo && partCount(0) < 1) ? 4 : 0);
/* Where a part's notes travel: pitch + 128 × block, block 0 is this track. The one table of it; bus n = 1 to 8.
   The Max for Live devices (6271, the highest one) go by the same numbers */
const BLOCKS = {bass: n => 2 * n - 1, line: n => 2 * n, gtr: n => 16 + n, chords: n => 24 + n, gtr2: n => 32 + n, lead: n => 40 + n, lead2: n => 48 + n};
const blockOf = part => part === 7 ? BLOCKS.lead2(BUS()) : part === 6 ? BLOCKS.lead(BUS()) : part === 5 ? BLOCKS.gtr2(BUS()) : part === 3 ? BLOCKS.gtr(BUS()) : part === 4 ? BLOCKS.chords(BUS()) : part === 2 && bassSplit() ? BLOCKS.bass(BUS()) : part === 1 && lineSplit() ? BLOCKS.line(BUS()) : 0;
const encP = (p, part) => p + 128 * blockOf(part);
// same pitch, overlapping: the later note wins, the earlier one is cut where it starts (one MIDI channel)
function resolveSamePitch(list) {
  const byP = {};
  list.forEach(e => (byP[e[2]] = byP[e[2]] || []).push(e));
  const drop = new Set();
  for (const p in byP) {
    const a = byP[p].sort((x, y) => x[0] - y[0] || y[4] - x[4]);
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length && a[j][0] < a[i][0] + a[i][1] - 1e-6; j++) {
      if (drop.has(a[j])) continue;
      if (a[j][0] - a[i][0] < 0.04) { drop.add(a[i][4] === 1 ? a[j] : a[i]); if (a[i][4] !== 1) break; }   // same start (strum / humanize apart at most): keep the line note; a stub cut here would end after the next note began
      else a[i][1] = Math.max(0.02, a[j][0] - a[i][0] - 0.005);
    }
  }
  return list.filter(e => !drop.has(e));
}
// which layers to include: on Play the toggles, on Write / Export the "what to write" menu
const WW = () => S.writeWhat || 'both';
// (the buttons are the section's: in a song each section goes by its own, see buildSong)
const incLayer = (which, layer) => which === 'write'
  ? ({gtr: ['both', 'gtr'], gtr2: ['both', 'gtr', 'gtr2'], lead: ['both', 'lead'], lead2: ['both', 'lead2'], chords: ['both', 'chords', 'harm'], bass: ['both', 'chords', 'bass'], line: ['both', 'line']})[layer].includes(WW())
  : (LEAD_KEYS.includes(layer) ? leadOn(layer) : layer === 'gtr' ? (GUITAR() ? gtrOn() : S.M.playChords) : layer === 'chords' ? harmOn() : layer === 'bass' ? S.M.playBass !== false : S.M.playMel);
// the guitar in a written clip or file: 'chords' and 'chords + bass' hold it only where it stands in for them. own: it gets a clip of its own there
const wGtr = (ev, e, own) => own ? incLayer('write', 'gtr') || incLayer('write', 'chords') && gAlone(ev, e) : WW() === 'both' ? !GOUT() : WW() === 'gtr' || incLayer('write', 'chords') && gAlone(ev, e);
// the second guitar as it goes out: through the same guitar plugin as the first. Into one clip only by itself
function g2Events(ev, which) {
  if (!ev.gtr2 || (which === 'write' ? WW() !== 'gtr2' : !ev.off && !incLayer(which, 'gtr'))) return []; const l = ev.gtr2.filter(e => which === 'write' || !ev.off || !ev.off.has(e)).map(e => e.slice(0, 6));
  return RH.G.render(resolveSamePitch(l), MAX || which === 'write' ? GP() : RH.G.plug(null), bpmNow(), ev.total).map(e => { if (which !== 'write') e[4] = 5; return e; });
}
// a lead as it goes out. Into one clip only by itself, and with slides: Live lets nobody write a pitch wheel into a clip
const leadBends = () => !!MAX && WHEEL();
function leadOut(ev, k, which) {
  const x = ev[k]; if (!x || (which === 'write' ? WW() !== k : !ev.off && !incLayer(which, k))) return []; const l = (which !== 'write' && leadBends() ? x.wline : x.line).filter(e => which === 'write' || !ev.off || !ev.off.has(e)).map(e => e.slice(0, 6));
  return RH.G.render(resolveSamePitch(l), MAX || which === 'write' ? LP() : RH.G.plug(null), bpmNow(), ev.total).map(e => { if (which !== 'write') e[4] = LEAD_PART[k]; return e; });
}
function playEvents(ev, which) {
  which = which || 'play'; if (which === 'write' && WW() === 'drums') return drumEvents(ev);
  const incG = incLayer(which, 'gtr'), incC = incLayer(which, 'chords'), incB = incLayer(which, 'bass');
  const incL = incLayer(which, 'line');
  const plug = MAX || which === 'write' ? GP() : RH.G.plug(null), tagged = l => l.some(e => RH.G.isTag(e[5])), tag = e => RH.G.isTag(e[5]) || e[4] === 2 && e[5] > 1 ? [e[5]] : [];   // the browser preview has no plugin
  const song = which === 'play' && ev.off, off = e => ev.off.has(e);   // a whole song: what each section's own buttons switch off
  const both = (incC || incG) && incL && ev.line.length && (which === 'write' || !lineSplit());   // the arp moves up an octave only when it shares a track with the chords
  // (from the one list, not from gtr and back: notes that start together go out in the order they always had)
  const out = [].concat(ev.chords.filter(e => song ? !off(e) : (RH.G.isTag(e[5]) ? (which === 'write' ? wGtr(ev, e) : incG) : e[4] === 2 ? incB : incC)).map(e => [e[0], e[1], e[2], e[3], e[4] || 0].concat(tag(e))), song || incL ? (song ? ev.heard : both ? ev.lineWith || ev.line : ev.line).map(e => [e[0], e[1], e[2], e[3], 1].concat(tag(e))) : []);
  // same-pitch overlaps are resolved per destination: one written clip, or each track the notes actually play on
  const sep = which !== 'write' && GOUT(), dest = e => which === 'write' ? 'clip' : sep ? ['main', 'line', 'bass', 'gtr', 'chords'][partOf(e[4], RH.G.isTag(e[5]))] : (e[4] === 2 && bassSplit() ? 'bass' : e[4] === 1 && lineSplit() ? 'line' : 'main');
  // the instrument each destination plays on: the guitar's plugin, or null = the notes as they are. A bass plugin's keys belong here too
  const profile = (d, l) => {
    if (d === 'gtr') return plug;
    if (d === 'chords' || d === 'bass' || sep === 1 && d === 'main') return null;   // key notes, mutes and the plugin's octave are never for a bass or for chords of their own
    if (d === 'clip') { if (WW() !== 'line' && !l.some(e => e[4] !== 1 && RH.G.isTag(e[5])) && (GOUT() || ev.gtr.length)) return null;   // the guitar is left out of this clip: it is for another instrument
      return incC || tagged(l) ? plug : null; }
    return d === 'line' && !tagged(l) ? null : plug; };
  // the bass sound (S.bs): only where the bass is alone, on its own Part or in a clip of its own. On a shared track it stays as it is
  const bs = BP(), forBass = d => !!bs.oct && (d === 'bass' && MAX || d === 'clip' && WW() === 'bass');
  const groups = {}; out.forEach(e => (groups[dest(e)] = groups[dest(e)] || []).push(e));
  const res = [].concat(...Object.entries(groups).map(([d, l]) => { const r = resolveSamePitch(l), p = profile(d, l), o = forBass(d) ? RH.G.BASS.render(r, bs, bpmNow(), ev.total) : p ? RH.G.render(r, p, bpmNow(), ev.total) : r; if (MAX && (d === 'gtr' || d === 'chords')) o.forEach(e => { e[4] = d === 'gtr' ? 3 : 4; }); return o; }), ...[g2Events(ev, which)], ...LEAD_KEYS.map(k => leadOut(ev, k, which))).sort((a, b) => a[0] - b[0] || gRank(a) - gRank(b));
  if (which === 'write' && ev.total > 0) res.forEach(e => { if (e[0] + e[1] > ev.total) e[1] = Math.max(0.02, ev.total - e[0]); });   // nothing is written past the end of the clip (a pushed last note could overhang by a few ms)
  return res;
}
// one part on its own track / clip (Export .mid, parts into separate tracks): same clean-up as a written clip
const oneTrack = (evs, total, gtr, bs, lead) => { let l = resolveSamePitch(evs.map(e => [e[0], e[1], e[2], e[3], e[4] || 0].concat(RH.G.isTag(e[5]) || bs && e[5] > 1 ? [e[5]] : []))).sort((a, b) => a[0] - b[0]); if (gtr || l.some(e => RH.G.isTag(e[5]))) l = RH.G.render(l, lead ? LP() : GP(), bpmNow(), total); if (bs) l = RH.G.BASS.render(l, bs, bpmNow(), total); if (total > 0) l.forEach(e => { if (e[0] + e[1] > total) e[1] = Math.max(0.02, total - e[0]); }); return l; };
// a track (or clip) for each part that is to be written: chords, guitar, bass, melody / arp. The first one goes to the selected track: the chords', or the guitar's where the chords play elsewhere
// why there is nothing to write (nothing is sent then: an empty write would only wipe the clip)
const noneTxt = () => WW() === 'bass' ? 'No bass to ' + TAKE + ' here: turn it on in the 𝄢 Bass tab or under Bass in ▦ Rhythm' : WW() === 'line' ? 'No ' + (S.M.mode === 'arp' ? 'arp' : 'melody') + ' to ' + TAKE + ' here' : WW() === 'drums' ? drumNone() : WW() === 'gtr2' ? 'No second guitar to ' + TAKE + ': turn it on in the 🎸 Guitar tab' : LEAD_KEYS.includes(WW()) ? 'No ' + (WW() === 'lead' ? '' : 'second ') + 'lead guitar to ' + TAKE + ': turn it on in the 🎸 Guitar tab' : WW() === 'gtr' ? 'No guitar to ' + TAKE + ': turn it on in the 🎸 Guitar tab' : WW() === 'both' && LEADS('lead') ? 'Only the lead guitar plays here: choose “lead guitar only” to write it' : WW() === 'both' && gLeftOut() ? 'Only the guitar plays here: choose “guitar only” to write it' : 'Nothing to ' + TAKE;
function writeTracks(ev, file) {   // file: a .mid, which can carry the pitch wheel; Live lets nobody write it into a clip
  const bent = file && WHEEL();
  if (WW() === 'drums') { const events = drumEvents(ev); return events.length ? [{name: 'Drums', drums: true, events}] : []; }
  const C = {name: 'Chords', events: incLayer('write', 'chords') ? oneTrack(ev.back.filter(e => e[4] !== 2), ev.total, !ev.gtr.length && !GOUT()) : []}, G = {name: 'Guitar', events: oneTrack(ev.gtr.filter(e => wGtr(ev, e, true)), ev.total, true)}, G2 = {name: 'Guitar 2', events: ev.gtr2 && incLayer('write', 'gtr2') ? oneTrack(ev.gtr2, ev.total, true) : []};
  return (GOUT() === 2 ? [G, G2, C] : [C, G, G2]).concat([{name: 'Bass', events: incLayer('write', 'bass') ? oneTrack(ev.back.filter(e => e[4] === 2), ev.total, false, BP()) : []},
    {name: S.M.mode === 'arp' ? 'Arp' : 'Melody', events: incLayer('write', 'line') ? oneTrack(ev.line, ev.total) : []}],
    LEAD_KEYS.map(k => ({name: LEAD_NAMES[k], wheel: bent && ev[k] ? ev[k].wheel : undefined, events: ev[k] && incLayer('write', k) ? oneTrack(bent ? ev[k].wline : ev[k].line, ev.total, true, null, true) : []}))).filter(t => t.events.length);
}
const wHasGtr = () => !!GUITAR() || songMode() && S.song.some(e => S.sections[e.s] && !!RH.guitarNorm((S.sections[e.s].R || {}).guitar));   // a guitar in what would be written: in a song, any section's
const secHarm = R => { const g = RH.guitarNorm(R && R.guitar); return !!(g && g.harm); }, HARM = () => secHarm(S.R) || songMode() && S.song.some(e => S.sections[e.s] && e.s !== S.cur && secHarm(S.sections[e.s].R));   // a second guitar, here or in the song
const gLeftOut = () => MAX && GOUT() && wHasGtr() && S.writeTarget !== 4;   // everything in one clip: not the guitar, when it plays on another track than the chords
let pTimer = null, pState = null;
// whole song: every chain entry × its repeats, each section with its own progression / rhythm / melody
function buildSong() {
  let t = 0; const chords = [], gtr = [], gtr2 = [], back = [], line = [], lineWith = [], starts = [], map = [], sigs = [], solo = new Set(), riff = [], drum = [], off = new Set(), heard = [], leads = {};   // off: the notes a section's own buttons switch off. heard: the melodies / arps that play
  const firstSec = (S.song.map(e => S.sections[e.s]).find(q => q && (q.prog || []).length)) || null;
  S.song.forEach((e, ei) => {
    if (!S.sections[e.s] || !(S.sections[e.s].prog || []).length) return;
    const V = e.v || {}, n = e.n || 1;
    // the next section in the song that has chords (for a turnaround out of this entry)
    let nx = null; for (let k = ei + 1; k < S.song.length; k++) { const q = S.sections[S.song[k].s]; if (q && (q.prog || []).length) { nx = q; break; } }
    const isLastEntry = !nx;
    for (let r = 0, played = 0; r < n; r++) {   // played: the bars of this entry so far (fills every 4 or 8 bars count on over its repeats)
      const last = r === n - 1;
      const ev = withSection(e.s, () => {
        const orig = S.prog, origM = S.M, origR = S.R;
        // the bass leads into what follows: this section again, the next one, or (looping) the song's start
        const after = !last ? (S.prog[0] || {}).ch : nx ? nx.prog[0].ch : (S.loop && firstSec ? firstSec.prog[0].ch : null);
        const end = last ? riffEnding(V, !after || V.res && isLastEntry) : null, W = end ? Object.assign({}, V, {fill: false}) : V;   // (the riff's ending takes the place of the fill)
        S.R = Object.assign({}, S.R, {_after: after || null, _gend: end, _fill: !!(W.fill && last), _dr: {first: r === 0, last, before: played}}, V.mel && r > 0 ? Object.assign({}, ...LEAD_KEYS.filter(k => leadSet(S.R, k)).map(k => ({[k]: Object.assign({}, S.R[k], {seed: (S.R[k].seed || 1) + r * 7919})}))) : null);
        const mod = varyPass(W, r, last, isLastEntry, nx);
        if (mod) { S.prog = mod.prog; S.M = mod.M; }
        try { const x = buildEvents(); if (WW() === 'drums') x.drum = drumHits(x); x.on = ['gtr', 'chords', 'bass', 'line'].concat(LEAD_KEYS).map(p => incLayer('play', p)); if (mod) x.slotMap = mod.slotMap; return x; } finally { S.prog = orig; S.M = origM; S.R = origR; }
      });
      const [onG, onC, onB, onL, ...onLead] = ev.on, mute = x => x[4] === 1 ? !onL : x[4] === 2 ? !onB : RH.G.isTag(x[5]) ? !onG : !onC;
      const add = (to, l, line) => l.forEach(x => { const y = [x[0] + t].concat(x.slice(1)); to.push(y); if (line ? !onL : mute(x)) off.add(y); if (ev.alone && RH.G.isTag(x[5])) solo.add(y); });
      add(chords, ev.chords); add(gtr, ev.gtr); add(gtr2, ev.gtr2 || []); (ev.riff || []).forEach(h => riff.push(Object.assign({}, h, {t: h.t + t, slot: h.slot + starts.length}))); (ev.drum || []).forEach(h => drum.push([h[0] + t, h[1], h[2]])); add(back, ev.back); add(line, ev.line, true); add(lineWith, ev.lineWith || ev.line, true); if (onL) add(heard, (onC || onG) && !lineSplit() && ev.lineWith || ev.line, true);
      LEAD_KEYS.forEach((k, q) => { const x = ev[k]; if (!x) return; const to = leads[k] = leads[k] || {line: [], wline: [], wheel: []}; ['line', 'wline'].forEach(w => x[w].forEach(n => { const y = [n[0] + t].concat(n.slice(1)); to[w].push(y); if (!onLead[q]) off.add(y); })); x.wheel.forEach(w => to.wheel.push([w[0] + t, w[1]])); });
      ev.starts.forEach((st, j) => { starts.push(st + t); map.push({sec: e.s, slot: ev.slotMap ? ev.slotMap[j] : j, entry: ei}); });
      { const sg = RH.meterOf(secMeter(S.sections[e.s])).sig, lst = sigs[sigs.length - 1];   // time signature changes along the song
        if (!lst || lst.n !== sg[0] || lst.d !== sg[1]) sigs.push({t, n: sg[0], d: sg[1]}); }
      t += ev.total; played += Math.ceil(ev.total / RH.meterOf(secMeter(S.sections[e.s])).bar - 1e-6);
    }
  });
  return Object.defineProperties({chords, gtr, gtr2: gtr2.length ? gtr2 : undefined, back, line, lineWith, total: t, starts, map, sigs, solo: solo.size ? solo : undefined, riff: riff.length ? riff : undefined, drum: WW() === 'drums' ? drum : undefined, ...leads}, {off: {value: off}, heard: {value: heard}});
}
/* repeats that vary: build one pass of the section being played (S.prog/S.M are that section's) with
   V.mel: new melody on each repeat (locked bars stay) · V.turn: V7 into the next pass / next section at the end
   V.fill: 16th fill on the final bar of the last pass · V.res: the song's very end resolves to the tonic */
function varyPass(V, r, last, isLastEntry, nx) {
  if (!V.mel && !V.turn && !V.fill && !V.res) return null;
  let prog = S.prog.map(sl => JSON.parse(JSON.stringify(sl))), slotMap = prog.map((_, j) => j), M = S.M;
  const k = key(), B = BAR();
  if (V.mel && r > 0) M = Object.assign({}, S.M, {seed: (S.M.seed || 1) + r * 7919});
  const splitAt = (j, cut) => { const sl = prog[j]; const a = Object.assign({}, sl, {beats: cut}), b = JSON.parse(JSON.stringify(sl)); b.beats = sl.beats - cut; prog.splice(j, 1, a, b); slotMap.splice(j, 1, slotMap[j], slotMap[j]); };
  const lastIdx = () => prog.length - 1;
  if (V.res && last && isLastEntry) {   // land on the tonic
    const minor = k.scale.iv.includes(3) && !k.scale.iv.includes(4);
    const sl = prog[lastIdx()]; sl.ch = E.makeChord(k.root, minor ? 'm' : 'maj'); delete sl.vNotes; delete sl.top; if (sl.ib) { sl.inv = 'auto'; delete sl.ib; }   // the landing chord stands on its root
  } else if (V.turn && (!last || nx)) {   // V7 of where we go next
    const target = last ? sch(nx.prog[0]) : sch(S.prog[0]);
    const j = lastIdx(), sl = prog[j];
    if (sl.beats >= 2) {   // split on a beat (group start in odd meters) near the middle of the chord
      const slotStart = prog.slice(0, j).reduce((a, x) => a + x.beats, 0), mt = RH.meterOf(METER());
      const marks = []; for (let b = Math.floor(slotStart / mt.bar) * mt.bar; b < slotStart + sl.beats; b += mt.bar) (mt.odd ? E.groupStarts(METER()) : Array.from({length: Math.round(mt.bar / mt.beat)}, (_, q) => q * mt.beat)).forEach(g => marks.push(b + g - slotStart));
      const ok = marks.filter(x => x > 0.4 && x < sl.beats - 0.4);
      const cut = ok.length ? ok.reduce((a, x) => Math.abs(x - sl.beats / 2) < Math.abs(a - sl.beats / 2) ? x : a) : sl.beats / 2;
      splitAt(j, cut);
    }
    const t = prog[lastIdx()]; t.ch = E.makeChord(target.root + 7, '7'); delete t.vNotes; delete t.top; delete t.vKey; delete t.topKey; if (t.ib) { t.inv = 'auto'; delete t.ib; }
  }
  if (V.fill && last) {   // busier last bar: 8ths, then 16ths into the next section
    const total = prog.reduce((a, sl) => a + sl.beats, 0), from = Math.max(0, total - B);
    let t = 0; for (let j = 0; j < prog.length; j++) { if (t < from - 1e-6 && t + prog[j].beats > from + 1e-6) { splitAt(j, from - t); } t += prog[j].beats; }
    const steps = Math.round(B / 0.25), half = Math.floor(steps / 2);
    const fill = Array.from({length: steps}, (_, i) => i < half ? (i % 2 ? '-' : (i === 0 ? 'X' : 'x')) : (i >= steps - 2 ? 'X' : 'x')).join('');
    t = 0; prog.forEach(sl => { if (t >= from - 1e-6) { sl.rh = 'custom'; sl.rhCustom = fill; sl.rhGrid = '16'; } t += sl.beats; });
  }
  return {prog, M, slotMap};
}
const songName = () => 'Song ' + S.song.filter(e => S.sections[e.s]).map(e => S.sections[e.s].name + (e.n > 1 ? '×' + e.n : '')).join(' ');
const songMode = () => S.playMode === 'song' && S.song.some(e => S.sections[e.s] && (S.sections[e.s].prog || []).length);
let evMap = null;   // seqpos index → {sec, slot, entry} while playing the song
function playEventsNow() { const ev = songMode() ? buildSong() : buildEvents(); evMap = ev.map || null; return ev; }
function songPosOf(i) {
  if (!songMode()) return null;
  if (!evMap) evMap = buildSong().map;   // the other page, or after a mode change: build it here
  return evMap[i] || null;
}
function sendEv() {
  const ev = playEventsNow(), list = playEvents(ev);
  const msg = [+ev.total.toFixed(4), ev.starts.length, ...ev.starts.map(x => +x.toFixed(4)), list.length];
  list.forEach(e => msg.push(+e[0].toFixed(4), +e[1].toFixed(4), encP(e[2], e[4]), e[3]));
  { const w = leadBends() ? [].concat(...LEAD_KEYS.map(k => ev[k] && list.some(e => e[4] === LEAD_PART[k]) ? ev[k].wheel.map(x => [x[0], blockOf(LEAD_PART[k]), x[1]]) : [])) : []; if (w.length) { msg.push(w.length); w.forEach(x => msg.push(+x[0].toFixed(4), x[1], x[2])); } }   // after the notes: the pitch wheel, (time, block, 0 … 16383)
  toMaxBulk('evload', msg);
}
function startPlay() {
  if (scalePlaying) stopScale();
  earStop();
  if (!S.prog.length && !songMode()) return setStatus('This section is empty', true);
  checkParts();
  if (MAX && S.sync && songMode()) { const ms = new Set(S.song.map(e => S.sections[e.s]).filter(q => q && (q.prog || []).length).map(q => secMeter(q).split(' ')[0]));
    if (ms.size > 1) setTimeout(() => setStatus('This song mixes ' + [...ms].join(' / ') + ': it plays correctly, but ' + (VST ? 'the bar lines of the project only match if its Signature Track changes along with the sections' : 'Live shows one time signature, so its bar lines won\'t match every section'), true), 400); }
  isPlaying = true;
  if (MAX) { sendEv(); toMax('evplay', S.loop ? 1 : 0); paintPlaying(); return; }
  Synth.ensure(); if (!Synth.ctx) return;
  if (Synth.ctx.state === 'suspended') Synth.ctx.resume();
  pState = {base: Synth.ctx.currentTime + 0.08, idx: 0, ev: playEventsNow(), prev: null};   // base = when the pass being scheduled starts
  pState.list = playEvents(pState.ev);
  const tick = () => {
    if (!isPlaying) return;
    const spb = 60 / S.bpm, now = Synth.ctx.currentTime, P = pState;
    while (true) {
      if (P.idx >= P.list.length) {
        if (!S.loop) break;
        const next = P.base + P.ev.total * spb;
        if (next > now + 0.2) break;   // the next pass is not due yet
        P.prev = {base: P.base, ev: P.ev}; P.base = next; P.idx = 0; P.ev = playEventsNow(); P.list = playEvents(P.ev);   // pick up edits each loop
        if (!P.list.length) break;
      }
      const e = P.list[P.idx], when = P.base + e[0] * spb;
      if (when > now + 0.2) break;
      Synth.note(e[2], e[3], when, e[1] * spb, e[4] === 1); P.idx++;
    }
    const cur = now < P.base && P.prev ? P.prev : P;   // the pass that is sounding (the next one is scheduled a little ahead)
    const cyclePos = (now - cur.base) / spb;
    if (!S.loop && cyclePos > P.ev.total + 0.3) return stopPlay();
    let i = 0; while (i + 1 < cur.ev.starts.length && cur.ev.starts[i + 1] <= cyclePos) i++;
    if (cyclePos >= 0 && i !== playingRaw) { setPlayingIndex(i); }
    movePlayhead(cyclePos);
    pTimer = setTimeout(tick, 25);
  };
  tick();
}
function stopPlay() { isPlaying = false; playing = -1; playingRaw = -1; playingSec = -1; playingEntry = -1; clearTimeout(pTimer); if (MAX) toMax('evstop'); else { Synth.stopSched(); Synth.stop(); } paintPlaying(); movePlayhead(-1); }
function refreshPlay() { if (isPlaying && MAX) sendEv(); }
function movePlayhead(beat) {
  const ph = document.getElementById('playhead'); if (!ph) return;
  if (beat < 0) { ph.style.display = 'none'; return; }
  ph.style.display = ''; ph.setAttribute('x1', beat); ph.setAttribute('x2', beat);
}

/* ---------------------------------------------------------- MIDI export */
function midiFile(tracks, bpm, sigs, total) {   // total: the length in beats, also where the last bar ends in silence
  const TPQ = 480;
  const vlq = n => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
  const chunk = (id, bytes) => [...id].map(c => c.charCodeAt(0)).concat([(bytes.length >>> 24) & 255, (bytes.length >>> 16) & 255, (bytes.length >>> 8) & 255, bytes.length & 255], bytes);
  const us = Math.round(60000000 / (bpm || 120));
  let out = chunk('MThd', [0, 1, 0, tracks.length + 1, (TPQ >> 8) & 255, TPQ & 255]);
  const tb = [0, 0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]; let lastT = 0;
  (sigs && sigs.length ? sigs : [{t: 0, n: 4, d: 4}]).forEach(g => { const at = Math.round(g.t * TPQ); tb.push(...vlq(at - lastT), 0xff, 0x58, 4, g.n, Math.round(Math.log2(g.d)), 24, 8); lastT = at; });
  tb.push(0, 0xff, 0x2f, 0);
  out = out.concat(chunk('MTrk', tb));
  const order = x => x[1] === 0x80 ? 0 : x[1] === 0xe0 ? 1 : 2;   // at one moment: ends, the wheel, beginnings
  for (const tr of tracks) {
    const ev = [];
    tr.events.forEach(([st, d, p, v]) => { const a = Math.round(st * TPQ), b = Math.max(a + 1, Math.round((st + d) * TPQ) - 1); ev.push([a, 0x90, p, v], [b, 0x80, p, 0]); }); (tr.wheel || []).forEach(([t, v]) => ev.push([Math.round(t * TPQ), 0xe0, v & 127, v >> 7])); const ch = tr.drums ? 9 : 0;   // drums on channel 10, as every program expects them
    ev.sort((x, y) => x[0] - y[0] || (tr.wheel ? order(x) - order(y) : x[1] === 0x80 ? -1 : 1));
    const bytes = [0, 0xff, 0x03, ...vlq(tr.name.length), ...[...tr.name].map(c => c.charCodeAt(0) & 127)];
    let last = 0; ev.forEach(([t, s, p, v]) => { bytes.push(...vlq(t - last), s | ch, p, v); last = t; });
    bytes.push(...vlq(Math.max(0, Math.round((total || 0) * TPQ) - last)), 0xff, 0x2f, 0);
    out = out.concat(chunk('MTrk', bytes));
  }
  return new Uint8Array(out);
}
/* the plugin: parts, songs and single chords are dragged out of the window as MIDI files (the plugin makes the file and carries it: 'dragmidi') */
const dragBtn = (what, label, tip) => `<button class="mdrag" data-mdrag="${what}" title="${tip}. A new track appears instead? Click the clock in your track's Inspector: it has to show a note">⠿ ${label}</button>`;
function dragBar() {
  const of = songMode() ? 'the whole song' : 'this section', line = S.M.mode === 'arp' ? 'Arp' : 'Melody';
  return `<span class="lbl" title="Hold a button and drag it onto a track or an empty place in your project">Drag to a track</span>${dragBtn('all', 'All parts', 'The parts of ' + of + ' that are on next to Play, each on a new track. For tracks you already have, drag the parts one by one')}${dragBtn('chords', 'Chords', 'The chords of ' + of)}${wHasGtr() ? dragBtn('gtr', 'Guitar', 'The guitar of ' + of) : ''}${HARM() ? dragBtn('gtr2', 'Guitar 2', 'The second guitar of ' + of) : ''}${LEAD_KEYS.filter(LEADS).map(k => dragBtn(k, LEAD_NAMES[k], 'The ' + (k === 'lead' ? '' : 'second ') + 'lead guitar of ' + of)).join('')}${dragBtn('bass', 'Bass', 'The bass of ' + of)}${dragBtn('line', line, 'The ' + line.toLowerCase() + ' of ' + of)}`;
}
const plainName = s => String(s).replace(/[♯]/g, '#').replace(/[♭]/g, 'b').replace(/°/g, 'dim').replace(/ø/g, 'm7b5').replace(/×/g, 'x').replace(/[^\x20-\x7e]/g, '');
// what: a part, or a chord {name, notes, beats}. The same notes as the clips and files of the Live device
function dragFile(what) {
  let tracks, total, sigs, name; const sg = RH.meterOf(METER()).sig;
  if (typeof what === 'object') { name = plainName(what.name); total = what.beats; tracks = [{name, events: what.notes.filter(p => p >= 0 && p < 128).map(p => [0, total, p, S.vel])}]; }
  else {
    if (!S.prog.length && !songMode()) return {err: 'Progression is empty'};
    syncCur(); const was = S.writeWhat, part = {lead: 'Lead', lead2: 'Lead 2', chords: 'Chords', gtr: 'Guitar', gtr2: 'Guitar 2', bass: 'Bass', line: S.M.mode === 'arp' ? 'Arp' : 'Melody'}[what];
    try {
      S.writeWhat = what === 'drums' ? 'drums' : 'both'; const ev = songMode() ? buildSong() : buildEvents(); if (what === 'all' && ev.off) { ['gtr', 'gtr2', 'back', 'line'].forEach(k => { if (ev[k]) ev[k] = ev[k].filter(e => !ev.off.has(e)); }); LEAD_KEYS.forEach(k => { if (ev[k]) ['line', 'wline'].forEach(w => { ev[k][w] = ev[k][w].filter(e => !ev.off.has(e)); }); }); }   // (a song collects each section's kick guide only while it is asked for)
      total = ev.total; sigs = songMode() ? ev.sigs : null; tracks = writeTracks(ev, true).filter(t => part ? t.name === part : what === 'drums' || ev.off || incLayer('play', {Chords: 'chords', Guitar: 'gtr', 'Guitar 2': 'gtr', Lead: 'lead', 'Lead 2': 'lead2', Bass: 'bass'}[t.name] || 'line'));   // all: what is heard, by the buttons next to Play
      if (!tracks.length && what === 'all') return {err: 'Nothing to drag: every part is off next to Play'};
      if (!tracks.length) { S.writeWhat = {chords: 'harm', all: 'both'}[what] || what; return {err: what === 'chords' ? 'No chords here: the guitar plays them' : noneTxt()}; }
    } finally { S.writeWhat = was; }
    name = plainName((tracks.length > 1 ? '' : tracks[0].name + ' - ') + (songMode() ? songName() : (S.sections.length > 1 ? S.sections[S.cur].name + ' ' : '') + progName()));
  }
  return {name: name.slice(0, 60).trim(), data: midiFile(tracks, S.bpm, sigs || [{t: 0, n: sg[0], d: sg[1]}], total)};
}
function dragOut(what) {
  const f = dragFile(what); if (f.err) return setStatus(f.err, true);
  let s = ''; f.data.forEach(b => { s += String.fromCharCode(b); }); toMax('dragmidi', f.name, btoa(s)); setStatus('Drop it on a track in your project');
}
let mdrag = null;
if (VST) {
  MAX.bindInlet('dragged', ok => { mdrag = null; setStatus(ok > 0 ? 'Dropped' : ok < 0 ? 'The MIDI file could not be written' : 'Not dropped: hold the button and drag it onto a track', ok < 0); });
  $app.addEventListener('pointerdown', e => { const b = e.button === 0 && e.target.closest ? e.target.closest('[data-mdrag]') : null; mdrag = b ? {what: b.dataset.mdrag, x: e.clientX, y: e.clientY} : null; });
  window.addEventListener('pointermove', e => { const m = mdrag; if (!m) return; if (!(e.buttons & 1)) { mdrag = null; return; } if (Math.hypot(e.clientX - m.x, e.clientY - m.y) >= 6) { mdrag = null; dragOut(m.what); } });
  window.addEventListener('pointerup', () => { if (mdrag) { mdrag = null; setStatus('Hold it and drag it onto a track in your project'); } });
  // a file let go over this window (the dragged one, or any other) is refused: the web view would open it in place of the page
  const fileOver = e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'none'; } };
  ['dragenter', 'dragover', 'drop'].forEach(n => window.addEventListener(n, fileOver, true));
}
function progName() { const k = key(); return S.prog.map(sl => E.chordName(sch(sl), k)).join(' '); }

/* ---------------------------------------------------------- events */
// the inspector's slot controls act on the focused slot: without one (a control of a page drawn before the slot went away) they do nothing
const SLOT_ACTS = new Set(['sinv', 'sinvauto', 'soct', 'sbeats', 'slock', 'sdup', 'sdel', 'reroll', 'stop', 'stopauto', 'vreset', 'clearkey', 'slotrh']);
const slotFocus = () => !!(F && F.from === 'slot' && S.prog[F.i]);
const ACT = {
  root: el => { if (+el.dataset.v === S.root) return; commit(); S.root = +el.dataset.v; changed(); },
  tab: el => { S.tab = el.dataset.v; render(); save(); },
  size: el => { S.size = el.dataset.v === 'all' ? 'all' : +el.dataset.v; changed(); },
  cx: el => { S.cx = +el.dataset.v; render(); save(); },
  stack: el => { S.stackStep = +el.dataset.v; render(); save(); },
  add: () => { if (F) addChord(F.ch, F.from === 'slot' ? F.i + 1 : null); },
  replace: () => { if (F && S.sel >= 0) { commit(); S.prog[S.sel].ch = Object.assign({}, F.ch); F = {ch: S.prog[S.sel].ch, from: 'slot', i: S.sel}; changed(); } },
  play: () => { if (!F) return; const v = F.from === 'slot' ? progVoicings()[F.i] : auditionVoicing(F.ch); Out.play(v.notes); setTimeout(() => Out.stop(), 900); },
  addslot: () => { if (F) addChord(F.ch); else setStatus('Pick a chord first'); },
  sinv: el => { const i = F.i, sl = S.prog[i], d = +el.dataset.v, v = progVoicings()[i], dry = o => JSON.parse(JSON.stringify(o));
    if (!stepInv(dry(sl), v, d)) return setStatus(d > 0 ? 'That is the highest position' : 'That is the lowest position', true);
    commit(); stepInv(sl, v, d); F = {ch: sl.ch, from: 'slot', i}; changed(); auditionSlot(i); },
  sinvauto: () => { commit(); S.prog[F.i].inv = 'auto'; delete S.prog[F.i].ib; changed(); auditionSlot(F.i); },
  soct: el => { commit(); S.prog[F.i].oct = (S.prog[F.i].oct || 0) + +el.dataset.v; changed(); auditionSlot(F.i); },
  sbeats: el => { commit(); bumpBeats(F.i, +el.dataset.v); changed(); },
  beats: el => { commit(); bumpBeats(+el.dataset.i, +el.dataset.v); changed(); },
  slock: () => { commit(); S.prog[F.i].lock = !S.prog[F.i].lock; changed({pads: false}); },
  sdup: () => { commit(); S.prog.splice(F.i + 1, 0, JSON.parse(JSON.stringify(S.prog[F.i]))); changed(); },
  sdel: () => { delSlot(F.i); },
  sdelx: el => { delSlot(+el.dataset.v); },
  reroll: () => {
    const i = F.i, k = key(), prev = S.prog[i - 1], next = S.prog[i + 1], cur = S.prog[i].ch;
    const pool = E.substitutesFor(cur, k, 14).concat(prev ? E.suggestNext(prev.ch, k, filt(), 10) : []);
    const scored = pool.filter(c => E.chordKey(c) !== E.chordKey(cur)).map(c => ({c, s: Math.random() * 3 + (next ? 0.3 * (E.suggestNext(c, k, filt(), 12).some(x => E.chordKey(x) === E.chordKey(next.ch)) ? 3 : 0) : 0)}));
    scored.sort((a, b) => b.s - a.s);
    if (!scored.length) return;
    commit(); S.prog[i].ch = Object.assign({}, scored[0].c); delete S.prog[i].ch.adv; F = {ch: S.prog[i].ch, from: 'slot', i}; changed(); auditionSlot(i);
  },
  rot: el => { if (S.prog.length < 2) return; commit(); if (+el.dataset.v < 0) S.prog.push(S.prog.shift()); else S.prog.unshift(S.prog.pop()); S.sel = -1; F = null; changed(); },
  invall: el => { const v = progVoicings(), d = +el.dataset.v;
    if (!S.prog.some((sl, i) => stepInv(JSON.parse(JSON.stringify(sl)), v[i], d))) return setStatus(d > 0 ? 'Every chord is at its highest position' : 'Every chord is at its lowest position', true);
    commit(); let moved = 0; S.prog.forEach((sl, i) => { if (stepInv(sl, v[i], d)) moved++; });
    if (F && F.from === 'slot' && S.prog[F.i]) F.ch = S.prog[F.i].ch; changed(); setStatus('Every chord one inversion ' + (d > 0 ? 'up' : 'down') + (moved < S.prog.length ? ' (' + (S.prog.length - moved) + ' already at the end of the range)' : '')); },
  dshift: el => { commit(); const k = key(); S.prog.forEach(sl => { if (!sl.lock) sl.ch = E.diatonicShift(sl.ch, k, +el.dataset.v); }); F = null; changed(); },
  transp: el => { commit(); const d = +el.dataset.v; S.root = E.mod12(S.root + d); S.prog.forEach(sl => { sl.ch = Object.assign({}, sl.ch, {root: E.mod12(sl.ch.root + d)}); if (sl.ch.bass != null) sl.ch.bass = E.mod12(sl.ch.bass + d); if (sl.ch.target != null) sl.ch.target = E.mod12(sl.ch.target + d); if (sl.ch.sp) sl.ch.sp = [E.mod12(sl.ch.sp[0] + d), sl.ch.sp[1]]; if (sl.ch.fnKey) sl.ch.fnKey = S.root + ':' + S.scale; if (sl.key) sl.key = {root: E.mod12(sl.key.root + d), scale: sl.key.scale};
    if (sl.vNotes) { sl.vNotes = sl.vNotes.map(n => n + d); sl.vKey = E.chordKey(sl.ch); } if (sl.top != null) { sl.top += d; sl.topKey = E.chordKey(sl.ch); } }); F = null; changed(); },
  reverse: () => { commit(); S.prog.reverse(); S.sel = -1; F = null; changed(); },
  undo: () => { if (!undoStack.length) return; redoStack.push(snapshot(true)); restore(undoStack.pop()); F = null; changed(); },
  redo: () => { if (!redoStack.length) return; undoStack.push(snapshot(true)); restore(redoStack.pop()); F = null; changed(); },
  clear: () => { if (!S.prog.length) return; commit(); S.prog = []; S.sel = -1; F = null; stopPlay(); changed(); setStatus('Cleared — ↶ to undo'); },
  vl: () => { S.voiceLead = !S.voiceLead; changed(); },
  bass: () => { S.bass = !S.bass; changed(); },
  oct: el => { S.oct = Math.max(-3, Math.min(3, S.oct + +el.dataset.v)); changed(); },
  loop: () => { S.loop = !S.loop; render(); save(); refreshPlay(); if (MAX) toMax('evloop', S.loop ? 1 : 0); if (MAX && S.sync) setStatus(S.loop ? 'Loop on' : VST ? 'In Sync mode ChordWorks always follows the project (use its cycle)' : 'In Sync mode ChordWorks always follows Live (use Live\'s loop brace)'); },
  playprog: () => { isPlaying ? stopPlay() : startPlay(); },
  genpop: () => { pop = 'gen'; render(); },
  closepop: () => { if (helpOpen()) { hideHelp(); return; } pop = null; render(); },
  gfollow: el => { S.gen.follow = !!el.checked; render(); save(); },
  glen: el => { S.gen.length = +el.dataset.v; if (S.gen.like && typeof S.gen.like === 'object') S.gen.like = Object.assign({}, S.gen.like, {n: S.gen.length}); render(); save(); },
  gend: el => { S.gen.ending = el.dataset.v; render(); save(); },
  gstart: () => { S.gen.startTonic = !S.gen.startTonic; render(); save(); },
  gbass: el => { S.gen.bassMotion = el.dataset.v; render(); save(); },
  gen: () => { generate(); },
  quickgen: () => { again(); },
  idea: () => { rollIdea(); },
  ideapart: el => { rollIdea(el.dataset.v); },
  idealock: el => { const I = IDEA(), k = el.dataset.v; I.lock[k] = !I.lock[k]; if (!GUITAR()) I.lock.gtr = I.lock.feel; S.idea = I; render(); save(); setStatus(IDEA_PARTS.find(p => p[0] === k)[1] + (I.lock[k] ? ' locked: ✦ Idea leaves it as it is' : ' unlocked')); },
  roll: el => { const r = rolls[+el.dataset.v]; if (!r) return; commit(true); syncCur(); const cur = S.sections[S.cur]; applyLibSec(r.sec, cur);
    S.prog = cur.prog; S.R = cur.R; S.M = cur.M; loadSecKey(cur); S.sel = -1; F = null; changed(); setStatus((r.n ? 'Idea ' + r.n + ' · ' : '') + r.name + (r.n ? '' : ' the first idea')); },
  rollkeep: () => { if (!S.prog.length) return; commit(true); const ns = {name: nextName()}; applyLibSec(secSnapshot(), ns); S.sections.push(ns); S.song.push({s: S.sections.length - 1, n: 1}); changed(); setStatus('★ Kept as section ' + ns.name + '. Go on rolling in section ' + S.sections[S.cur].name); },
  tpl: el => {
    const t = E.TEMPLATES[+el.dataset.v], k = key();
    commit(); S.prog = templateSlots(t, k); S.sel = -1; F = null; pop = null; S.gen.like = {name: t[0], n: S.prog.length}; likeLast = [];
    setStatus('Template: ' + t[0]); changed();
  },
  follow: () => { S.followLive = !S.followLive; if (S.followLive) { toMax('getlive'); applyLiveScale(); } render(); save(); },
  pushlive: () => { const sc = key().scale; if (!sc.live) return setStatus(sc.name + ' has no equivalent in Live\'s scale list', true); toMax('setlivescale', S.root, sc.live); setStatus('Set Live scale to ' + E.noteName(S.root, key()) + ' ' + sc.live); },
  openeditor: () => { toMax('openeditor'); },
  secpick: el => { const i = +el.dataset.v; if (i === S.cur && Date.now() - (ACT._lastSec || 0) < 400) { ACT.secren(); return; } ACT._lastSec = Date.now(); switchSection(i); },
  secnew: () => { commit(); syncCur(); S.sections.push({name: nextName(), prog: [], R: Object.assign(JSON.parse(JSON.stringify(S.R)), S.R.bassGen ? {bassGen: Object.assign(JSON.parse(JSON.stringify(S.R.bassGen)), {locks: null, lockSig: null})} : {}, S.R.guitar && S.R.guitar.locks ? {guitar: Object.assign(JSON.parse(JSON.stringify(S.R.guitar)), {locks: null})} : {}, ...LEAD_KEYS.filter(k => S.R[k]).map(k => ({[k]: Object.assign(JSON.parse(JSON.stringify(S.R[k])), {locks: null, lockSig: null})}))), M: JSON.parse(JSON.stringify(S.M)), root: S.root, scale: S.scale, meter: S.meter}); switchSection(S.sections.length - 1); setStatus('New section ' + S.sections[S.cur].name + ': add chords or press ✦ Generate'); },
  secdup: () => { commit(); syncCur(); const src = JSON.parse(JSON.stringify(S.sections[S.cur])); src.name = nextName(); S.sections.splice(S.cur + 1, 0, src);
    S.song.forEach(e => { if (e.s > S.cur) e.s++; }); switchSection(S.cur + 1); setStatus('Duplicated into section ' + src.name); },
  // rename in a small panel of our own (no window.prompt: an embedded web view may not show browser dialogs)
  secren: () => { pop = 'secren'; render(); const t = document.getElementById('secname'); if (t) { t.focus(); t.select(); } },
  secrenok: () => { const cur = S.sections[S.cur], t = document.getElementById('secname'), n = t ? t.value.trim().slice(0, 16) : '';
    pop = null; if (n && n !== cur.name) { commit(); cur.name = n; save(); setStatus('Section renamed to ' + n); } render(); },
  secdel: () => {
    if (S.sections.length < 2) return; commit(true); syncCur();
    const d = S.cur, name = S.sections[d].name; S.sections.splice(d, 1);
    S.song = S.song.filter(e => e.s !== d).map(e => Object.assign({}, e, {s: e.s > d ? e.s - 1 : e.s}));
    const to = Math.max(0, d - 1), sec = S.sections[to]; S.cur = to; S.prog = sec.prog; S.R = sec.R; S.M = normM(sec.M); loadSecKey(sec); S.sel = -1; F = null;
    if (!S.song.length) S.song = [{s: 0, n: 1}];
    changed(); setStatus('Deleted section ' + name + ' (↶ to undo)');
  },
  songadd: () => { commit(); const last = S.song[S.song.length - 1]; if (last && last.s === S.cur && last.n < 8) last.n++; else S.song.push({s: S.cur, n: 1}); render(); save(); refreshPlay(); },
  songrep: el => { commit(); const e = S.song[+el.dataset.v]; e.n = e.n >= 8 ? 1 : e.n + 1; render(); save(); refreshPlay(); },
  songdel: el => { commit(); S.song.splice(+el.dataset.v, 1); render(); save(); refreshPlay(); },
  playmode: el => { S.playMode = el.dataset.v; evMap = null; render(); save(); refreshPlay(); setStatus(S.playMode === 'song' ? 'Play / Write / Export use the whole song' : 'Play / Write / Export use the section you are editing'); },
  varplay: el => { const v = varCache[+el.dataset.v]; if (v) previewSlots(varSlots(v), +el.dataset.v); },
  varorig: () => previewSlots(S.prog, -1),
  meterlive: () => { const [n, d] = RH.meterOf(METER()).sig; toMax('setsig', n, d); setStatus('Live\'s time signature → ' + n + '/' + d); },
  varmode: el => { S.varMode = el.dataset.v; render(); save(); },
  nrop: el => { NRS().ops += el.dataset.v; render(); save(); const c = nrCache.chords; Out.play(auditionVoicing(c[c.length - 1]).notes); clearTimeout(auditionSlot.t); auditionSlot.t = setTimeout(() => Out.stop(), 700); },
  nrback: () => { NRS().ops = S.nr.ops.slice(0, -1); render(); save(); },
  nrclear: () => { NRS().ops = ''; render(); save(); },
  nrrand: () => { const N = NRS(); N.seed++; N.ops = E.nrRandom(nrStart().ch, N.len, N.seed, {basic: N.basic}); render(); save(); },
  nrplay: () => previewSlots(nrSlots(nrCache.chords), -1),
  nrpplay: el => { const p = E.NR_PRESETS.find(x => x.id === el.dataset.v); previewSlots(nrSlots(nrKeepStart(E.nrChain(nrStart().ch, p.ops.split(''), {sevenths: NRS().sev}), nrStart()).chords), -1); },
  nrpload: el => { const p = E.NR_PRESETS.find(x => x.id === el.dataset.v); NRS().ops = p.ops; render(); save(); setStatus('Loaded ' + p.name + ' into the builder'); },
  nrins: () => { const st = nrStart(); commit(); const add = nrSlots(st.idx >= 0 ? nrCache.chords.slice(1) : nrCache.chords);
    S.prog.splice(st.idx + 1, 0, ...add); S.sel = st.idx + add.length; changed(); setStatus('Inserted ' + add.length + ' chords (↶ to undo)'); },
  nruse: () => { commit(); S.prog = nrSlots(nrCache.chords); S.sel = -1; changed(); setStatus('Section ' + S.sections[S.cur].name + ' replaced by the chain (↶ to undo)'); },
  nrsec: () => { commit(); syncCur(); const src = S.sections[S.cur], ns = {name: nextName(), prog: nrSlots(nrCache.chords), R: JSON.parse(JSON.stringify(src.R)), M: JSON.parse(JSON.stringify(src.M))};
    S.sections.splice(S.cur + 1, 0, ns); S.song.forEach(e => { if (e.s > S.cur) e.s++; }); S.song.push({s: S.cur + 1, n: 1}); switchSection(S.cur + 1); setStatus('New section ' + ns.name + ' from the chain, added to the song'); },
  varmore: () => { varSeed++; render(); setStatus('New reharmonisation ideas'); },
  varuse: el => { const v = varCache[+el.dataset.v]; if (!v) return; commit(); S.prog = varSlots(v); S.sel = -1; changed(); setStatus('Section ' + S.sections[S.cur].name + ' → ' + v.name.toLowerCase() + ' (↶ to undo)'); },
  varsec: el => { const v = varCache[+el.dataset.v]; if (!v) return; commit(); syncCur();
    const src = S.sections[S.cur], ns = {name: nextName(), prog: varSlots(v), R: JSON.parse(JSON.stringify(src.R)), M: JSON.parse(JSON.stringify(src.M))};
    S.sections.splice(S.cur + 1, 0, ns); S.song.forEach(e => { if (e.s > S.cur) e.s++; });
    S.song.push({s: S.cur + 1, n: 1}); switchSection(S.cur + 1); setStatus('New section ' + ns.name + ' (' + v.name.toLowerCase() + '), added to the song'); },
  libpop: () => { pop = pop === 'library' ? null : 'library'; render(); },
  libsave: () => { const inp = document.getElementById('libname'), name = (inp && inp.value.trim()) || progName();
    const lib = libLoad(); const i = lib.findIndex(x => x.name === name), item = {name, date: Date.now(), sec: secSnapshot()};
    if (i >= 0) lib[i] = item; else lib.unshift(item);
    if (libSave(lib)) { render(); setStatus((i >= 0 ? 'Updated' : 'Saved') + ' “' + name + '” in the library'); } },
  libload: el => { const it = libLoad()[+el.dataset.v]; if (!it) return; commit(true); syncCur(); const cur = S.sections[S.cur]; applyLibSec(it.sec, cur);
    S.prog = cur.prog; S.R = cur.R; S.M = cur.M; loadSecKey(cur); S.sel = -1; pop = null; changed(); setStatus('Loaded “' + it.name + '” into section ' + cur.name + ' (↶ to undo)'); },
  libadd: el => { const it = libLoad()[+el.dataset.v]; if (!it) return; commit(); syncCur(); const ns = {name: nextName()}; applyLibSec(it.sec, ns);
    S.sections.push(ns); S.song.push({s: S.sections.length - 1, n: 1}); pop = null; switchSection(S.sections.length - 1); setStatus('“' + it.name + '” added as section ' + ns.name); },
  libdel: el => { const lib = libLoad(), it = lib[+el.dataset.v]; if (!it) return; lib.splice(+el.dataset.v, 1); libSave(lib); render(); setStatus('Deleted “' + it.name + '” from the library'); },
  libexport: () => {
    if (MAX) { libText = 'export'; render(); const t = document.getElementById('libtextarea'); if (t) { t.focus(); t.select(); } return setStatus('Library as text: copy it and save as .json'); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({chordlab: 1, library: libLoad()}, null, 1)], {type: 'application/json'}));
    a.download = 'ChordWorks library.json'; a.click(); setStatus('Exported the library'); },
  libimport: () => {
    if (MAX) { libText = 'import'; render(); const t = document.getElementById('libtextarea'); if (t) t.focus(); return; }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { const o = JSON.parse(rd.result), items = Array.isArray(o) ? o : o.library; if (!Array.isArray(items)) throw new Error('not a ChordWorks library');
        const r = libMerge(items); render(); setStatus('Imported ' + r.n + ' item' + (r.n === 1 ? '' : 's') + (r.bad ? ' · skipped ' + r.bad + ' damaged' : '')); } catch (e) { setStatus('Import failed: ' + e.message, true); } };
      rd.readAsText(f); };
    inp.click(); },
  libcopy: () => { const t = document.getElementById('libtextarea'); if (!t) return; t.focus(); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    if (!ok && navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => setStatus('Copied the library'), () => setStatus('Select the text and press ' + MODK + 'C', true));
    else setStatus(ok ? 'Copied the library' : 'Select the text and press ' + MODK + 'C', !ok); },
  libpaste: () => { const t = document.getElementById('libtextarea'); if (!t) return;
    try { const o = JSON.parse(t.value), items = Array.isArray(o) ? o : o.library; if (!Array.isArray(items)) throw new Error('not a ChordWorks library');
      const r = libMerge(items); libText = null; render(); setStatus('Imported ' + r.n + ' item' + (r.n === 1 ? '' : 's') + (r.bad ? ' · skipped ' + r.bad + ' damaged' : '')); }
    catch (e) { setStatus('Import failed: ' + e.message, true); } },
  libtextclose: () => { libText = null; render(); },
  songopt: el => { songOptIdx = +el.dataset.v; pop = 'songopt'; render(); },
  songend: el => { const e = S.song[songOptIdx], v = el.dataset.v; if (!e || (endOf(e.v) || '') === v) return; commit(); e.v = Object.assign({}, e.v); if (['stop', 'walk'].includes(v)) e.v.end = v; else delete e.v.end; evMap = null; render(); save(); refreshPlay(); },
  songv: el => { const e = S.song[songOptIdx]; if (!e) return; commit(); e.v = Object.assign({}, e.v); e.v[el.dataset.k] = !e.v[el.dataset.k]; evMap = null; render(); save(); refreshPlay(); },
  songn: el => { const e = S.song[songOptIdx]; if (!e) return; commit(); e.n = +el.dataset.v; evMap = null; render(); save(); refreshPlay(); },
  outpop: () => { pop = pop === 'outputs' ? null : 'outputs'; if (pop) checkParts(); render(); },
  partcheck: () => { checkParts(); render(); },
  outgtr: el => { const v = el.dataset.v, was = isPlaying; if (GOUT() === ['here', 'gtr', 'chords'].indexOf(v)) return; if (was) stopPlay(); toMax('panic'); S.out.gtr = v; checkParts(); render(); save(); sendPads(true); if (was) startPlay();
    setStatus(v === 'gtr' ? 'The guitar plays on the track with ChordWorks Part set to Guitar' : v === 'chords' ? 'The chords play on the track with ChordWorks Part set to Chords' : 'Chords and guitar on this track'); },
  outparts: el => { const was = isPlaying && SPLIT(); if (was) stopPlay(); S.out.parts = el.dataset.v; checkParts(); render(); save(); sendPads(); if (was) startPlay();
    setStatus(S.out.parts === 'both' ? 'Bass and ' + (S.M.mode === 'arp' ? 'arp' : 'melody') + ' go to ChordWorks Parts' : S.out.parts === 'bass' ? 'Only the bass goes to a ChordWorks Part' : 'Only the ' + (S.M.mode === 'arp' ? 'arp' : 'melody') + ' goes to a ChordWorks Part'); },
  outsplit: () => { const was = isPlaying; if (was) stopPlay(); S.out.split = !S.out.split; checkParts(); render(); save(); sendPads(); if (was) startPlay(); setStatus(S.out.split ? (PARTS() === 'both' ? 'Bass and ' + (S.M.mode === 'arp' ? 'arp' : 'melody') : PARTS() === 'bass' ? 'The bass' : 'The ' + (S.M.mode === 'arp' ? 'arp' : 'melody')) + ' now plays on ChordWorks Part tracks' : 'All parts on this track'); },
  perfpop: () => { pop = pop === 'perform' ? null : 'perform'; render(); },
  pset: el => { S.perf[el.dataset.k] = !S.perf[el.dataset.k]; if (el.dataset.k === 'mods' && !S.perf.mods) liveMods.clear(); render(); save(); sendPads(); },
  vpop: () => { pop = pop === 'voicing' ? null : 'voicing'; render(); },
  vset: el => { S.V[el.dataset.k] = parseVal(el.dataset.v); changed(); },
  vtoggleopt: el => { S.V[el.dataset.k] = !S.V[el.dataset.k]; changed(); },
  vstep: el => {
    const k = el.dataset.k, d = +el.dataset.v;
    if (k === 'oct') S.oct = Math.max(-3, Math.min(3, S.oct + d));
    else { S.V[k] = Math.max(24, Math.min(108, S.V[k] + d)); if (k === 'low' && S.V.low > S.V.high - 7) S.V.high = S.V.low + 7; if (k === 'high' && S.V.high < S.V.low + 7) S.V.low = S.V.high - 7; }
    changed();
  },
  stop: el => {
    // move the top voice to the next chord tone above / below
    const i = F.i, sl = S.prog[i], v = progVoicings()[i], cur = v.upper[v.upper.length - 1], d = +el.dataset.v;
    const pcs = new Set(E.chordPcs(sl.ch)); let n = cur + d; while (!pcs.has(E.mod12(n)) && Math.abs(n - cur) < 13) n += d;
    commit(); sl.top = n; sl.topKey = E.chordKey(sl.ch); changed(); auditionSlot(i);
  },
  stopauto: () => { commit(); delete S.prog[F.i].top; changed(); auditionSlot(F.i); },
  vtoggle: el => {
    if (!F || F.from !== 'slot') return;
    const i = F.i, sl = S.prog[i], n = +el.dataset.n, cur = progVoicings()[i].notes.slice();
    const at = cur.indexOf(n);
    if (at >= 0) { if (cur.length <= 1) return; cur.splice(at, 1); } else cur.push(n);
    commit(); sl.vNotes = cur.sort((a, b) => a - b); sl.vKey = E.chordKey(sl.ch); changed();
    Out.play(sl.vNotes); clearTimeout(auditionSlot.t); auditionSlot.t = setTimeout(() => Out.stop(), 600);
  },
  vreset: () => { commit(); const sl = S.prog[F.i]; delete sl.vNotes; delete sl.top; sl.inv = 'auto'; delete sl.ib; sl.oct = 0; changed(); auditionSlot(F.i); },
  transpop: () => { pop = pop === 'transform' ? null : 'transform'; render(); },
  hintok: () => { S.hintDone = true; render(); save(); },
  analyse: el => { if (pop === 'analyse' && !(el && el.dataset.v)) { pop = null; return render(); } anUI.src = (el && el.dataset.v) || (anUI.src === 'detect' ? 'song' : anUI.src); anUI.text = false; pop = 'analyse'; render(); },
  ansrc: el => { anUI.src = el.dataset.v; render(); const b = document.querySelector('.anbody'); if (b) b.scrollTop = 0; },
  antext: () => { anUI.text = !anUI.text; render(); const t = document.getElementById('antextarea'); if (t) { t.focus(); t.select(); } },
  ancopy: () => { const t = document.getElementById('antextarea'); if (!t) return; t.focus(); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    if (!ok && navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => setStatus('Copied the analysis'), () => setStatus('Select the text and press ' + MODK + 'C', true));
    else setStatus(ok ? 'Copied the analysis' : 'Select the text and press ' + MODK + 'C', !ok); },
  andl: () => { if (!anRes) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([E.Theory.report(anRes)], {type: 'text/plain'})); a.download = 'ChordWorks analysis.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); },
  angoto: el => { pop = null; switchSection(+el.dataset.v); },
  // audition an idea (or the spot as it is) with the section's own rhythm and voicing; the song is not touched
  antry: el => { const t = anRes && anRes.tips[+el.dataset.v], list = t && (el.dataset.w === 'before' ? t.before : t.after); if (!list || !list.length) return;
    const mk = () => { const slots = list.map(x => Object.assign(newSlot(x.ch), {beats: x.beats})), k = list[0].key;
      if (k && (k.root !== S.root || k.scale.id !== S.scale)) slots[0].key = {root: k.root, scale: k.scale.id};
      previewSlots(slots, -1); };
    try { if (anUI.src === 'song' && t.ref != null && t.ref !== S.cur && S.sections[t.ref]) withSection(t.ref, mk); else mk(); } catch (e) { console.error(e); setStatus('Could not play this idea', true); return; }
    setStatus(el.dataset.w === 'before' ? 'Playing this spot as it is now' : 'Playing the idea: your song is not changed'); },
  theory: () => { S.theory.on = !HINTS(); render(); save(); setStatus(S.theory.on ? 'Theory hints on: cadence tags on the chords, Why? in the inspector' : 'Theory hints off'); },
  whyopen: () => { S.theory.open = S.theory.open === false; refreshFocus(); save(); },
  help: () => { showHelp(); },
  learn: () => {
    drumLearn = null; learning = !learning; toMax('learn', learning ? 1 : 0); render();
    setStatus(learning ? 'Learn: press the key on your MIDI keyboard that should play slot 1' : 'Learn cancelled');
  },
  readclip: el => { toMax('readclip', +el.dataset.v); setStatus('Reading clip…'); },
  detres: el => { S.det.res = +el.dataset.v; runDetect(); render(); save(); },
  detshort: () => { S.det.ignoreShort = !S.det.ignoreShort; runDetect(); render(); save(); },
  listen: () => { toggleListen(); },
  capture: () => { S.det.capture = !S.det.capture; render(); save(); if (S.det.capture && !liveListen) toggleListen(); },
  capbeats: el => { S.det.capBeats = +el.dataset.v; render(); save(); },
  detalt: el => { const c = DET.result.chords[+el.dataset.i], a = c.alts[+el.dataset.a]; c.alts[+el.dataset.a] = c.ch; c.ch = a; render(); },
  detkey: el => { commit(); S.root = +el.dataset.root; S.scale = el.dataset.scale; changed(); setStatus('Key set to ' + MO.keyLabel(key())); },
  detuse: el => {
    if (!DET || !DET.result || !DET.result.chords.length) return;
    const slots = DET.result.chords.map(c => Object.assign(newSlot(c.ch), {beats: Math.max(0.5, Math.round(c.d * 4) / 4)}));
    commit();
    if (el.dataset.v === 'append') S.prog = S.prog.concat(slots); else S.prog = slots;
    if (el.dataset.v === 'replacekey') { const k = DET.result.keys[0]; if (k) { S.root = k.root; S.scale = k.scale; } }
    S.sel = -1; F = null; changed(); setStatus((el.dataset.v === 'append' ? 'Appended ' : 'Loaded ') + slots.length + ' detected chords' + (el.dataset.v === 'append' ? '' : ' — ↶ undo restores your previous progression'));
  },
  sync: () => { S.sync = !S.sync; toMax('sync', S.sync ? 1 : 0); render(); save(); setStatus(S.sync ? 'Synced to ' + HOST + ': Play arms ChordWorks and it follows ' + (VST ? 'its' : 'Live\'s') + ' bars' : 'Free-running: Play starts immediately at ' + HOST + '\'s tempo'); },
  rpat: el => { const sl = rTarget(); commit(); if (sl) { sl.rh = el.dataset.v; delete sl.rhCustom; } else S.R.pattern = el.dataset.v; rhChanged(); setStatus('Rhythm: ' + patName(el.dataset.v) + (sl ? ' (slot ' + (S.sel + 1) + ')' : '')); },
  rset: el => { const v = el.dataset.v; const n = parseVal(v);
    if (el.dataset.k === 'len') { const str = curPatternString(), half = Math.round(BAR() / (RH.GRIDS[curPatternGrid()] || 0.25)); return setCustom(n > half ? (str + str).slice(0, n) : str.slice(0, n)); }
    setR(el.dataset.k, n); },
  pmode: el => { const v = +el.dataset.v, was = PIANO(), off = !chordsToo(); if (!off && v === (was ? 1 : 0)) return;
    if (off) { commit(true); S.M.playChords = true; S.R.piano = v === 1 ? Object.assign({}, RH.PIANO_DEFAULTS, S.R.piano || (S.R.pattern === 'sustain' ? {style: 'ballad'} : null), {on: true}) : S.R.piano ? Object.assign({}, S.R.piano, {on: false}) : S.R.piano; rhChanged(); sendPads(); }   // choosing how the chords play turns them on
    else if (v === 1) setPiano(!S.R.piano && S.R.pattern === 'sustain' ? {on: true, style: 'ballad'} : {on: true});
    else setPiano({on: false});
    pianoSwing(was && was.style); setStatus(['Block: the whole chord on every hit', 'Piano: the chords are played with two hands'][v] + (off && gtrOn() && GP().keys && !GOUT() ? '. They share the guitar\'s track, so ' + GP().name + ' plays them too' : '')); },
  aring: () => { S.M.arp.ring = S.M.arp.ring === false; melChanged(); },
  groll: () => { const n = rfHere() ? melBars() : 0, L = gLocks(), k = Object.keys(L).filter(b => +b < n).length; if (n && k === n) return setStatus('Every guitar bar is locked: unlock one to get a new variation', true);
    setGuitar({seed: 1 + Math.floor(Math.random() * 999999)}); setStatus('New guitar variation' + (k ? ' (locked bars kept)' : '')); },
  g2roll: () => { const P = GUITAR(); if (!P || !RH.gHarmOwn(P.harm)) return; setGuitar({hseed: (P.hseed || 1) % 999999 + 1}); setStatus('Second guitar: ' + RH.gHarmName(GUITAR()) + ', another variation'); },
  glock: el => { const b = +el.dataset.v, on = !!gLocks()[b]; if (!on && gBarOwn(b)) return setStatus('Bar ' + (b + 1) + ' has a chord with a rhythm of its own: the style does not play there, so there is nothing to lock', true); const q = on ? null : gBar(b); if (!on && !q) return; commit(); gLockSet(b, q); setStatus('Guitar bar ' + (b + 1) + (on ? ' unlocked' : ' locked: it keeps this riff')); },
  greroll: el => { const b = +el.dataset.v, same = q => q.r + '|' + q.nt; if (gBarOwn(b)) return setStatus('Bar ' + (b + 1) + ' has a chord with a rhythm of its own: the style does not play there, so the dice has nothing to roll', true); const now = gBar(b); if (!now) return; let q, n = 0;
    do q = gBar(b, {locks: null, seed: 1 + Math.floor(Math.random() * 999999)}); while (same(q) === same(now) && ++n < 24);
    if (same(q) === same(now)) return setStatus('This style has no other riff for bar ' + (b + 1) + '. Try more Simple–Busy or another style', true);
    commit(); gLockSet(b, q); setStatus('Guitar bar ' + (b + 1) + ' re-rolled and locked'); },
  gunlock: () => { commit(); S.R.guitar = Object.assign({}, S.R.guitar, {locks: null}); rhChanged(); sendPads(); setStatus('All guitar bars unlocked'); },
  gpos: el => setGuitar({pos: el.dataset.v}),
  gstrum: el => setGuitar({strum: +el.dataset.v}),
  ldsrc: el => { const v = el.dataset.v, w = ldSeat(); if ((v === 'mine') === ldMine(w)) return;
    if (v === 'player') { setLead({mine: undefined, style: ML.leadKind(LEAD(w).pstyle) ? LEAD(w).pstyle : LEAD(w).style, pstyle: undefined}, w); setStatus('The player plays. Your own line is kept'); } else { const q = ldStored(w); setLine(q || ldNow(w), q ? 'Your own line plays' : 'Your own line: a copy of ' + (ldLong() > 16 ? 'the first 16 bars; from bar 17 it repeats' : 'what the player played') + '. Paint on it'); } },
  ldcopy: () => { const w = ldSeat(); ldBar[w] = 0; setLine(ldNow(w), 'Your line is now a copy of what the player plays. Undo brings the old one back'); },
  ldbar: el => { ldBar[ldSeat()] = +el.dataset.v; render(); },
  ldbrush: el => { ldBrush = el.dataset.v; render(); }, ldacc: () => { ldAcc = !ldAcc; render(); }, ldpitch: el => { ldNote = el.dataset.v; render(); },
  ldcell: (el, e) => { const q = ldEdit(), b = +el.dataset.b, i = +el.dataset.i; if (q) setLine(ldPut(q, b, i, ldNext(q, b, i, e && e.shiftKey ? 'tie' : e && e.altKey ? 'acc' : null))); },
  ldnote: (el, e) => { const q = ldEdit(), b = +el.dataset.b, i = +el.dataset.i; if (!q) return; const n = ldMove(q, b, i, !!(e && e.shiftKey)); if (n == null) return setStatus('The guitar has no such note'); setLine(RH.leadLineSet(q, ldBar[ldSeat()], b, i, null, n)); },
  ldtrip: el => { const q = ldEdit(); if (q) setLine(RH.leadLineTrip(q, ldBar[ldSeat()], +el.dataset.b)); },
  ldlen: el => { const q = ldEdit(); if (q && +el.dataset.v !== q.bars.length) setLine(RH.leadLineSize(q, +el.dataset.v), 'The line is ' + el.dataset.v + (+el.dataset.v === 1 ? ' bar' : ' bars') + ' long'); },
  lddup: el => { const q = ldEdit(), w = ldSeat(); if (!q) return; const all = el.dataset.v === 'all', from = ldBar[w], to = (from + 1) % q.bars.length; if (!all) ldBar[w] = to; setLine(RH.leadLineCopy(q, from, all ? 'all' : to), all ? 'Every bar plays bar ' + (from + 1) : 'Bar ' + (from + 1) + ' copied to bar ' + (to + 1)); },
  ldclear: () => { const q = ldEdit(), w = ldSeat(); if (!q) return; q.bars[ldBar[w]] = ''; setLine(RH.leadLineNorm(q), 'Bar ' + (ldBar[w] + 1) + ' is empty'); },
  bfsrc: el => { const v = el.dataset.v; if ((v === 'mine') === bfMine()) return;
    if (v === 'player') { commit(); delete BG().mine; rhChanged(); setStatus('The player plays. Your own bass riff is kept'); } else { const q = bfStored(); const long = Math.ceil(SP().reduce((a, x) => a + x.beats, 0) / BAR() - 1e-6) > 8;   // (a riff is eight bars at most)
      setBassRiff(q || bfNow(), q ? 'Your own bass riff plays' : long ? 'Your own bass riff: a copy of the first 8 bars the player played. From bar 9 it repeats. Paint on it' : 'Your own bass riff: a copy of what the player played. Paint on it'); } },
  bfcopy: el => { const lock = el.dataset.v === 'lock'; bfBar = 0; setBassRiff(lock ? bfFrom({play: 'lock', density: 0.5, locks: null}) : bfNow(), 'Your bass riff is now a copy of ' + (lock ? GUITAR() ? 'the guitar riff' : 'the chords\' rhythm' : 'what the player plays') + '. Undo brings the old one back'); },
  bfbar: el => { bfBar = +el.dataset.v; render(); },
  bfbrush: el => { bfBrush = el.dataset.v; render(); }, bfacc: () => { bfAcc = !bfAcc; render(); }, bfpitch: el => { bfNote = el.dataset.v; render(); },
  bfcell: (el, e) => { const q = bfEdit(), b = +el.dataset.b, i = +el.dataset.i; if (q) setBassRiff(bfPut(q, b, i, bfNext(q, b, i, e && e.shiftKey ? 'tie' : e && e.altKey ? 'acc' : null))); },
  bfnote: (el, e) => { const q = bfEdit(), b = +el.dataset.b, i = +el.dataset.i; if (q) setBassRiff(RH.bassRiffSet(q, bfBar, b, i, null, bfNoteNext((RH.bassRiffNotes(q.bars[bfBar], q.nt[bfBar], RH.riffShape(q))[b] || '')[i], !!(e && e.shiftKey)), BAR())); },
  bftrip: el => { const q = bfEdit(); if (q) setBassRiff(RH.bassRiffTrip(q, bfBar, +el.dataset.b, BAR())); },
  bflen: el => { const q = bfEdit(); if (q && +el.dataset.v !== q.bars.length) setBassRiff(RH.bassRiffSize(q, +el.dataset.v), 'The bass riff is ' + el.dataset.v + (+el.dataset.v === 1 ? ' bar' : ' bars') + ' long'); },
  bfdup: el => { const q = bfEdit(); if (!q) return; const all = el.dataset.v === 'all', to = (bfBar + 1) % q.bars.length, from = bfBar; if (!all) bfBar = to; setBassRiff(RH.bassRiffCopy(q, from, all ? 'all' : to), all ? 'Every bar plays bar ' + (from + 1) : 'Bar ' + (from + 1) + ' copied to bar ' + (to + 1)); },
  bfclear: () => { const q = bfEdit(); if (!q) return; q.bars[bfBar] = q.m ? '' : Array(4).fill('....').join(' '); setBassRiff(RH.bassRiffNorm(q), 'Bar ' + (bfBar + 1) + ' is empty'); },
  rfsrc: el => { const v = el.dataset.v, g2 = rfSecond(); if ((v === 'riff') === rfOf(g2).mine()) return;
    if (g2) { const G = rfOf(true), q = G.stored(), h = S.R.guitar.hpl; if (v === 'style') CHANGE.gsel({dataset: {k: 'harm'}, value: RH.gHarmIs(h) && h !== 'own' ? h : 'auto'}); else setRiff(q || G.now(), q ? 'The second guitar plays your own riff' : /^[3568]$/.test(GUITAR().harm) ? 'The second guitar has a riff of its own now, a copy of the first one\'s. Paint on it' : 'The second guitar\'s own riff: a copy of what it played. Paint on it'); return; }
    if (v === 'style') { setGuitar({src: 'style'}); setStatus('The style plays. Your own riff is kept'); } else { const q = rfStored(); setRiff(q || rfNow(), q ? 'Your own riff plays' : 'Your own riff: a copy of what the style played. Paint on it'); } },
  rfcopy: () => { rfBar = 0; setRiff(rfOf(rfSecond()).now(), 'Your riff is now a copy of the one that played. Undo brings the old one back'); },
  rfbar: el => { rfBar = +el.dataset.v; render(); },
  rfbrush: el => { rfBrush = el.dataset.v; render(); }, rfmute: el => { rfMute = el.dataset.v; render(); }, rfstring: el => { rfString = el.dataset.v; render(); }, rfacc: () => { rfAcc = !rfAcc; render(); },
  rftwo: el => { rfTwo = el.dataset.v === '1'; render(); }, rfpalm: el => { rfPalm = el.dataset.v; render(); }, rfpitch: el => { rfNote = el.dataset.v; render(); },
  rfcell: (el, e) => { const q = rfEdit(), b = +el.dataset.b, i = +el.dataset.i; if (q) setRiff(RH.riffSet(q, rfBar, b, i, rfNext(q, b, i, e && e.shiftKey ? 'tie' : e && e.altKey ? 'acc' : null), BAR())); },
  rfnote: (el, e) => { const q = rfEdit(), b = +el.dataset.b, i = +el.dataset.i; if (!q) return;
    const m = rfNoteNext(RH.riffNoteAt(q, rfBar, b, i), !!(e && e.shiftKey)); if (m == null) return setStatus('A note goes from ' + -RH.RIFF_LOW + ' steps down to ' + RH.RIFF_TOP + ' steps up');
    // the first number set by hand: from now on every note of the riff goes to the string where it has room. Where that moves other notes (they had jumped an octave on their string), say so
    const moved = !rfSecond() && !q.wide && q.nt && rfPitches(q) !== rfPitches(Object.assign({}, q, {wide: 1}));
    setRiff(RH.riffNoteSet(q, rfBar, b, i, m), moved ? 'Notes of this riff now go to the string where they have room: some that had jumped an octave sound where their number says. Undo brings the old riff back' : null); },
  rfvary: el => riffSection(el.dataset.v),
  rftrip: el => { const q = rfEdit(); if (q) setRiff(RH.riffTrip(q, rfBar, +el.dataset.b, BAR())); },
  rflen: el => { const q = rfEdit(); if (q && +el.dataset.v !== q.bars.length) setRiff(RH.riffSize(q, +el.dataset.v), 'The riff is ' + el.dataset.v + (+el.dataset.v === 1 ? ' bar' : ' bars') + ' long'); },
  rfdup: el => { const q = rfEdit(); if (!q) return; const all = el.dataset.v === 'all', to = (rfBar + 1) % q.bars.length, from = rfBar; if (!all) rfBar = to; setRiff(RH.riffCopy(q, from, all ? 'all' : to), all ? 'Every bar plays bar ' + (from + 1) : 'Bar ' + (from + 1) + ' copied to bar ' + (to + 1)); },
  rfclear: () => { const q = rfEdit(); if (!q) return; q.bars[rfBar] = q.m ? '' : Array(4).fill('....').join(' '); setRiff(RH.riffNorm(q), 'Bar ' + (rfBar + 1) + ' is empty'); },
  gplay: el => auditionShape(+el.dataset.i),
  drumlearn: el => { const k = drumName(el.dataset.k) ? el.dataset.k : 'k'; learning = false; drumLearn = drumLearn === k ? null : k; toMax('learn', !drumLearn ? 0 : k === 's' ? 3 : 2); render(); setStatus(drumLearn ? 'Hit the ' + drumName(k).toLowerCase() + ' on your pads or keys' : 'Learn cancelled'); },
  dstyle: el => { const v = el.dataset.v; setDrums({style: v === 'auto' ? undefined : v, own: undefined}, 'Drums: ' + (v === 'auto' ? 'whatever fits' : drumStyleName(v))); },
  droll: () => setDrums({seed: 1 + Math.floor(Math.random() * 1e6)}),
  denergy: el => setDrums({energy: +el.dataset.v}),
  dcrash: () => setDrums({crash: !drumSec().crash}),
  dcell: el => { const v = el.dataset.k, i = +el.dataset.i; drumEdit(o => { const s = o.l[v]; if (s && i < s.length) o.l[v] = s.slice(0, i) + DRUM_CYCLE[s[i]] + s.slice(i + 1); }); },
  dbars: el => drumEdit((o, n) => { const b = +el.dataset.v === 2 ? 2 : 1; if (b === o.bars) return; Object.keys(o.l).forEach(v => { o.l[v] = b === 2 ? o.l[v] + o.l[v] : o.l[v].slice(0, n); }); o.bars = b; }),
  dreset: () => setDrums({own: undefined}, 'Back to the groove of the style'),
  dmap: () => { dMap = !dMap; render(); },
  drumwrite: () => { const was = [S.writeWhat, S.writeTarget]; S.writeWhat = 'drums'; S.writeTarget = 0; try { ACT[MAX ? 'writeclip' : 'exportmid'](); } finally { [S.writeWhat, S.writeTarget] = was; } },   // (the menus stay as they are)
  gmore: () => { gMore = !gMore; render(); },
  seat: el => { gSeat = el.dataset.v; render(); },
  seaton: el => { const v = el.dataset.v; gSeat = v; ACT[{g1: 'gtron', g2: 'g2on', lead: 'leadon', lead2: 'lead2on'}[v]](); },
  g2on: () => { const on = !seatOn('g2'); asOne(() => { if (on && !gtrOn()) switchGuitar(true); const g = S.R.guitar = Object.assign({}, S.R.guitar), was = GUITAR().harm; if (!on) g.hwas = was; gSeat = 'g2'; CHANGE.gsel({dataset: {k: 'harm'}, value: on ? was || (RH.gHarmIs(g.hwas) ? g.hwas : 'auto') : ''}); }, gtrAlone()); },
  gsetup: () => { gSetup = !gSetup; render(); },
  proll: () => { setPiano({seed: 1 + Math.floor(Math.random() * 999999)}); setStatus('New piano variation'); },
  rtoggle: el => { setR(el.dataset.k, !S.R[el.dataset.k]); },
  rstep: el => { editStep(+el.dataset.i); },
  rgrid: el => { const g = el.dataset.v; if (g === curPatternGrid()) return; const n = Math.round(BAR() / RH.GRIDS[g]);
    setCustom('X' + '.'.repeat(n - 1), g); setStatus('Custom pattern on a ' + (g === '16' ? '16th' : g === '8T' ? '8th-triplet' : '16th-triplet') + ' grid'); },
  rclear: () => { setCustom('.'.repeat(curPatternString().length).replace(/^./, 'X')); },
  rclearslot: () => { const sl = rTarget(); if (sl) { commit(); delete sl.rh; rhChanged(); } },
  modpick: el => { S.mod.root = +el.dataset.root; S.mod.scale = el.dataset.scale; render(); save(); },
  modopt: el => { S.mod[el.dataset.k] = !S.mod[el.dataset.k]; render(); save(); },
  modbeats: el => { S.mod.beats = +el.dataset.v; render(); save(); },
  modins: el => { insertModPath(+el.dataset.v); },
  modprev: el => { previewModPath(+el.dataset.v); },
  playscale: () => { playScale(); },
  learntab: el => { earStop(); if (earRev && earRev.tab) earRev = null; cofTour = -1; learnLoad().set.tab = el.dataset.v; cofDid = 0; vlDid = 0; chResetAsk = false; learnSave(); render(); },
  chpick: el => { if (!CH.BY_ID[el.dataset.v]) return; earStop(); learnLoad().set.chId = el.dataset.v; chRes = null; chShow = false; chHint = false; chJust = null; learnSave(); render(); },
  chhint: () => { chHint = !chHint; render(); },
  chlearn: () => { chLearn = !chLearn; if (!chLearn && earNow && String(earNow).startsWith('chl:')) earStop(); render(); },
  chles: el => { const L = chLesson(), x = L && L.cards[+el.dataset.j]; if (!x) return; if (earNow === 'chl:' + (+el.dataset.j)) { earStop(); return; } earPlay(x.play, 'chl:' + (+el.dataset.j)); },
  // from a challenge to the ear-training lesson on the same idea, in the challenge's key (← Back returns to the challenge)
  chlesson: el => { const L = chLesson(), x = L && L.cards[+el.dataset.j]; if (!x || !x.lesson) return; const st = learnLoad(); st.set.tab = 'ear'; learnSave();
    earReview({ex: x.lesson.ex, level: x.lesson.level, key: L.key, pair: null, variant: null}, 'the challenge'); if (earRev) { earRev.tab = 'challenges'; earRev.note = 'The lesson behind the challenge "' + chCur().title + '".'; render(); } },
  chshow: () => { chShow = !chShow; render(); },
  chex: () => chExample(),
  chcheck: () => { earStop(); chCheck(); render(); },
  chnew: () => chNewSection(),
  chnext: () => { const all = CH.CHALLENGES, P = learnLoad().ch, i = all.indexOf(chCur()), nx = all.slice(i + 1).concat(all.slice(0, i)).find(x => !P.done[x.id]); if (nx) ACT.chpick({dataset: {v: nx.id}}); },
  // from the section bar: back to Learn → Challenges with this section checked
  chgo: () => { if (!chActive || !CH.BY_ID[chActive.id]) return; if (isPlaying) stopPlay(); if (scalePlaying) stopScale(); const st = learnLoad(); st.set.tab = 'challenges'; st.set.chId = chActive.id; learnSave(); S.view = 'learn'; pop = null; chCheck(); render(); save(); },
  chreset: el => { chResetAsk = el.dataset.v !== 'no' && !chResetAsk; render(); },
  chresetok: () => { learnLoad().ch = CH.newProgress(); chResetAsk = false; chRes = null; chJust = null; learnSave(); render(); },
  // Learn → Voice leading
  vlles: () => { vlLes = !vlLes; if (!vlLes && earNow && String(earNow).startsWith('vll:')) earStop(); render(); },
  vllesplay: el => { const x = vlLessons().find(l => l.id === el.dataset.v), w = el.dataset.k === 'b' ? 'b' : 'a', what = 'vll:' + el.dataset.v + ':' + w; if (!x) return; if (earNow === what) { earStop(); return; } earPlay(x[w].play, what); },
  vlstrict: () => { const st = learnLoad(); st.set.vlStrict = !st.set.vlStrict; learnSave(); render(); },
  vlsel: el => { const i = +el.dataset.i; if (!S.prog[i]) return; S.sel = i; F = {ch: S.prog[i].ch, from: 'slot', i}; render(); const v = progVoicings()[i]; if (v) { if (earNow === 'vlcol') earStop(true); vlPlay([v.notes], 'vlcol'); } },
  vlplay: () => { const i = vlSel(), v = progVoicings(); if (i < 0) return; vlPlay(i > 0 ? [v[i - 1].notes, v[i].notes] : [v[i].notes], 'vlplay'); },
  vlhear: () => { const i = vlSel(), sg = vlSuggest(i); if (!sg || !sg.best) return; vlPlay([progVoicings()[i - 1].notes, sg.best.notes], 'vlhear'); },
  // the suggested voicing goes onto the slot the way a hand-edited voicing does (vNotes), committed first: one undo step
  vlapply: () => { const i = vlSel(), sg = vlSuggest(i), sl = S.prog[i]; if (!sg || !sg.best || !sl) return; earStop(); commit(); sl.vNotes = sg.best.notes.slice().sort((a, b) => a - b); sl.vKey = E.chordKey(sl.ch);
    S.sel = i; F = {ch: sl.ch, from: 'slot', i}; vlDid++; changed(); setStatus('Voicing applied to ' + E.chordName(sch(sl), slotKey(i)) + ' (↶ Undo brings the old one back)'); },
  vlauto: () => { const i = vlSel(), sl = S.prog[i]; if (!sl || !sl.vNotes) return; earStop(); commit(); delete sl.vNotes; delete sl.vKey; S.sel = i; F = {ch: sl.ch, from: 'slot', i}; vlDid++; changed(); setStatus('Automatic voicing again for ' + E.chordName(sch(sl), slotKey(i))); },
  vlinv: el => { const i = vlSel(), sl = S.prog[i]; if (!sl || customOk(sl)) return; earStop(); S.sel = i; F = {ch: sl.ch, from: 'slot', i}; const n0 = undoStack.length; ACT.sinv(el); if (undoStack.length > n0) vlDid++; render(); },
  vlundo: () => { if (vlDid > 0) { vlDid--; earStop(); ACT.undo(); setStatus('Undone'); } },
  // from the inspector: Learn → Voice leading with this slot selected
  vlopen: () => { if (F && F.from === 'slot' && S.prog[F.i]) S.sel = F.i; if (isPlaying) stopPlay(); if (scalePlaying) stopScale(); const st = learnLoad(); st.set.tab = 'voice'; learnSave(); cofDid = 0; vlDid = 0; S.view = 'learn'; pop = null; render(); save(); },
  cofpick: el => { const root = E.mod12(+el.dataset.root || 0), ring = ['major', 'minor', 'dim'].includes(el.dataset.ring) ? el.dataset.ring : 'major'; cofSel = {root, ring}; render(); cofPlay(root, ring); },
  coftour: el => { const v = el.dataset.v; if (v === 'end') { if (earNow === 'coft') earStop(); cofTour = -1; render(); } else if (v === 'start') cofTourGo(0); else if (v === 'next') cofTourGo(cofTour + 1); else if (v === 'prev') cofTourGo(cofTour - 1);
    else if (v === 'hear' && cofTour >= 0) { if (earNow === 'coft') { earStop(); return; } const st = cofTourSteps()[cofTour]; if (st) earPlay(st.play, 'coft'); } },
  cofhear: () => { const s = cofSelNow(E.Theory.circle(key())); cofPlay(s.root, s.ring); },
  cofpath: () => { const st = learnLoad(); st.set.cofPath = !st.set.cofPath; learnSave(); render(); },
  // the key of the section being edited, as the header's Key buttons set it; committed first, so it is one undo step
  cofkey: () => { const s = cofSelNow(E.Theory.circle(key())); if (s.ring === 'dim' || (s.root === S.root && s.ring === S.scale)) return; earStop(); commit(); S.root = s.root; S.scale = s.ring; if (S.followLive) S.followLive = false;
    S.prog.forEach(sl => { if (sl.key && sl.key.root === S.root && sl.key.scale === S.scale) delete sl.key; }); cofDid++; changed(); setStatus('Key is now ' + MO.keyLabel(key()) + ' (↶ Undo brings the old key back)'); },
  cofadd: () => { const s = cofSelNow(E.Theory.circle(key())), ch = E.makeChord(s.root, cofT(s.ring)); addChord(ch); F = null; cofDid++; render(); setStatus('Added ' + E.chordName(ch, key()) + ' to section ' + S.sections[S.cur].name + ' (' + S.prog.length + ' chords)'); },
  cofundo: () => { if (cofDid > 0) { cofDid--; ACT.undo(); setStatus('Undone'); } },
  earex: el => { if (!EAR.EX_BY_ID[el.dataset.v]) return; earStop(); pathLeave(); earRev = null; earMix = null; earLastPlay = null; earSet().ex = el.dataset.v; earQ = null; earAns = null; earTry = null; earPair = null; earOpenEx = -1; earTop = true; earUp = 0; learnSave(); render(); droneKick(); },
  // a level that was never opened shows its lesson first; otherwise the step you are on goes on at the new level
  earlvl: el => { const X = earEx(); pathLeave(); earRev = null; earMix = null; earLastPlay = null; EAR.setLevel(learnLoad().ear, X.id, +el.dataset.v); earPair = null; earOpenEx = -1; earTop = true; earUp = 0; learnSave();
    if (earModeNow() === 'learn') { earStop(); earQ = null; earAns = null; earTry = null; render(); droneKick(); } else if (earQ) earNew(); else render(); },
  earmode: el => earGo(el.dataset.v),
  earles: el => earLesAct(el.dataset.k, el.dataset.v, el.dataset.j == null ? 0 : +el.dataset.j),
  earvar: el => { const c = earCtx(); earStop(); earVar[c.ex] = String(el.dataset.v); earPair = null; render(); droneKick(); },
  eardrone: () => { const set = earSet(); set.drone = !set.drone; learnSave(); earStop(); droneKick(); render(); },   // on: it starts at once, alone; off: silence at once
  earsteps: () => { const set = earSet(); set.steps = !set.steps; learnSave(); if (earQ && earQ.mode === 'practice' && earTry && !earTry.done) earNew(); else render(); },
  // practice: hear an answer without choosing it
  earhear: el => { if (!earQ) return; const c = earQ.choices.find(x => x.id === String(el.dataset.v)); if (!c) return; if (earNow === 'c:' + c.id) { earStop(); droneKick(); return; }
    if (earQ.path && earTry && !earTry.done && !earTry.helped) { earTry.helped = true; render(); }   // a reference before the answer: the question stops counting
    earSingStop(); earPlay(c.play, 'c:' + c.id, earTry && earTry.done && c.id === earQ.answer ? ansParts(earQ) : null); },
  earhint: () => { if (!earQ) return; earHint = true; render(); earPlay(EAR.join(earQ.ref.cadence, earQ.play, 1), 'hint'); },
  earreview: el => { const j = el.dataset.j; if (j != null && j !== '' && earMix && earMix.log[+j]) earReview(earMix.log[+j].rv, 'the daily mix'); else if (earQ && earAns && !earAns.correct) earReview(EAR.reviewOf(earQ, earAns.choice), earQ.mode === 'mix' ? 'the daily mix' : 'the test'); },
  earback: () => { if (!earRev) return; earStop(); if (earRev.tab && LEARN_TABS.some(t => t[0] === earRev.tab)) { learnLoad().set.tab = earRev.tab; learnSave(); } earRev = null; earPair = null; earOpenEx = -1; earTop = true; render(); },
  // One at a time
  earpmode: el => { const set = earSet(), v = el.dataset.v === 'path' ? 'path' : 'free'; if (v === 'path' && !pathTrack()) return; earStop(); pathLeave(); set.pmode = v; earQ = null; earAns = null; earTry = null; earTop = true; learnSave(); render(); droneKick(); },
  earptrack: el => { const v = el.dataset.v; if (!pathTracks().includes(v)) return; earStop(); pathLeave(); earSet().ptrack[earEx().id] = v; earQ = null; earTry = null; learnSave(); render(); droneKick(); },
  earppitch: el => { earSet().ppitch = el.dataset.v === 'set' ? 'set' : 'any'; learnSave(); render(); },
  earpathpick: el => { const tid = pathTrack(); if (!tid || earP.adhoc || !EAR.PATH_BY_ID[tid].order.includes(String(el.dataset.v))) return; EAR.pathPick(learnLoad().study, tid, el.dataset.v); earP.hist = []; earP.ask = false; learnSave(); if (earQ && earQ.path) earNew(); else render(); },
  earpathreset: el => { earP.ask = el.dataset.v !== 'no' && !earP.ask; if (earP.ask) earP.full = true; render(); },
  earpathresetok: () => { const tid = pathTrack(); if (!tid) return; earStop(); EAR.pathReset(learnLoad().study, tid); pathLeave(); earQ = null; earTry = null; learnSave(); render(); droneKick(); },
  // a lesson card starts the path of its answer
  earpathstart: el => { if (earRev) return; const c = earCtx(), L = earLesson(), id = String(el.dataset.v), tid = EAR.pathTrackOf(c.ex, c.level, c.key, L.variant, [id]); if (!tid) return;
    earStop(); earSeenNow(); pathLeave(); const st = learnLoad(); st.set.mode = 'practice'; st.set.pmode = 'path'; st.set.ptrack[c.ex] = tid; EAR.pathPick(st.study, tid, id); earMix = null; earPair = null; earOpenEx = -1; earTop = true; learnSave(); earNew(); },
  // only two answers, outside the path: from "Review this" (the pair that was mixed up) or from a wrong answer in the mix of the path
  earpairdrill: el => { const st = learnLoad(); let ad = null;
    if (el.dataset.a != null && el.dataset.b != null) { if (earQ && earQ.path && !earP.adhoc && EAR.pathPairDrill(earQ.path.track, el.dataset.a, el.dataset.b)) ad = {track: earQ.path.track, a: String(el.dataset.a), b: String(el.dataset.b), last: []}; }
    else if (earRev && earRev.track && earRev.pair && !(earMix && !earMix.done) && EAR.pathPairDrill(earRev.track, earRev.pair[0], earRev.pair[1])) { ad = {track: earRev.track, a: earRev.pair[0], b: earRev.pair[1], last: []}; st.set.ex = earRev.ex; }
    if (!ad) return;
    earStop(); earRev = null; earMix = null; earPair = null; earOpenEx = -1; earUp = 0; st.set.mode = 'practice'; earP = {hist: [], adhoc: ad, ask: false, full: earP.full}; earQ = null; earAns = null; earTry = null; earTop = true; learnSave(); earNew(); },
  earpathfull: () => { earP.full = !earP.full; earP.ask = false; render(); },
  earpathback: () => { earStop(); pathLeave(); earQ = null; earTry = null; earTop = true; render(); droneKick(); },
  earmix: () => earMixStart(),
  earmixnext: () => earMixNext(),
  earmixend: () => { earStop(); earMix = null; earRev = null; earQ = null; earAns = null; earTop = true; render(); droneKick(); },
  earnext: () => earNew(),
  earreplay: () => { if (earQ) earPlay(earQ.play, 'q', earQ.parts); },
  earalt: () => { if (earQ && earQ.alt) earPlay(earQ.alt.play, 'alt'); },
  earref: el => { const v = el.dataset.v, mode = earModeNow(), q = mode !== 'learn' && earQ && (earQ.mode || 'test') === mode ? earQ : null;
    if (q) { if (q.ref[v]) earPlay(q.ref[v], v); } else if (mode === 'learn' || mode === 'practice') { const ref = earLesson().ref; if (ref[v]) earLPlay(v, ref[v]); } },
  earans: el => earAnswer(el.dataset.v),
  earkey: el => playKey(+el.dataset.n),
  earkeygo: () => playKeysGo(),
  earkeyclear: () => playClear(),
  earmine: () => { const m = earQ && (earQ.mode === 'practice' ? earTry && earTry.played : earAns && earAns.played); if (!m) return; if (earNow === 'mine') { earStop(); droneKick(); return; } earPlay(m.play, 'mine'); },
  earshow: () => earAnswer(null, true),
  earcmp: el => { if (!earQ || !earAns) return; const id = el.dataset.v === 'c' ? earAns.choice : earQ.answer, c = earQ.choices.find(x => x.id === id); if (c) earPlay(c.play, 'c:' + c.id, id === earQ.answer ? ansParts(earQ) : null); },
  earset: el => { const set = earSet(), k = el.dataset.k, v = parseVal(el.dataset.v);
    if (k === 'keyMode') set.keyMode = v === 'random' ? 'random' : 'editor'; else if (k === 'start') set.start = v === 'any' ? 'any' : 'tonic';
    else if (k === 'speed') { if (EAR_SPEEDS.some(x => x[0] === v)) set.speed = v; } else if (k === 'auto') set.auto = v === true; else if (k === 'sing') { if (EAR_SING.includes(v)) set.sing = v; earSingStop(); }
    else if (k === 'answer') set.answer = v === 'play' ? 'play' : 'click'; else if (k === 'pfirst') set.pfirst = v === 'hide' ? 'hide' : 'show'; else return;
    learnSave(); render(); },
  earreset: el => { earResetAsk = el.dataset.v !== 'no' && !earResetAsk; render(); },
  earresetok: () => { earStop(); const st = learnLoad(); st.ear = EAR.newProgress(); st.study = EAR.newStudy(); earResetAsk = false; earQ = null; earAns = null; earTry = null; earRev = null; earMix = null; earPair = null; earUp = 0; pathLeave(); learnSave(); render(); },
  playdeg: el => { if (scalePlaying) stopScale(); playDegree(+el.dataset.v); },
  modmain: () => { const b = modTarget(); commit(); S.root = b.root; S.scale = b.scale.id; S.prog.forEach(sl => { if (sl.key && sl.key.root === b.root && sl.key.scale === b.scale.id) delete sl.key; }); S.mod.root = null; changed(); setStatus('Main key is now ' + MO.keyLabel(key())); },
  clearkey: () => { commit(); delete S.prog[F.i].key; changed(); },
  view: el => { if (S.view === 'learn' && el.dataset.v !== 'learn') { earStop(); cofDid = 0; vlDid = 0; } if (el.dataset.v === 'learn' && S.view !== 'learn') { if (isPlaying) stopPlay(); if (scalePlaying) stopScale(); }
    S.view = el.dataset.v; if (S.view === 'melody' && !S.M.touched) { S.M.touched = true; S.M.playMel = true; } pop = null; if (S.view === 'guitar' && (GOUT() || leadPlays())) checkParts(); render(); save(); refreshPlay(); },
  layer: el => { const k = el.dataset.v; S.M[k] = !S.M[k]; S.M.touched = true; render(); save(); refreshPlay();
    if (k === 'playChords' && GUITAR()) { sendPads(); setStatus(!S.M.playChords ? 'Chords off: ' + (gtrOn() ? 'the guitar plays alone' : 'nothing plays the chords') : gtrOn() && GP().keys && !GOUT() ? 'Chords on. They share the guitar\'s track, so ' + GP().name + ' plays them too' : 'Chords on'); } },
  gtron: () => switchGuitar(!gtrOn()),
  leadon: () => switchLead(!leadOn('lead')),
  leadmore: () => { leadMore = !leadMore; render(); },
  lead2on: () => { const on = !leadOn('lead2'), had = LEADS('lead2'); gSeat = 'lead2'; asOne(() => { if (on && !leadOn('lead')) setLead({on: true, play: true}); setLead(on ? {on: true, play: true} : {on: false}, 'lead2'); }); if (on && !had) { checkParts(); render(); } setStatus(on ? 'Second lead on' + (VST ? ' (MIDI channel 7)' : '. It plays where ChordWorks Part is set to Lead 2') : 'Second lead off'); },
  lroll: el => { const k = leadOf(el); setLead({seed: 1 + Math.floor(Math.random() * 999999)}, k); setStatus('New lead line' + (Object.keys(LEAD(k) && LEAD(k).locks || {}).length ? ' (locked bars kept)' : '')); },
  llock: el => { const b = +el.dataset.v, k = leadOf(el), L = LEAD(k); if (!L) return; const was = !!(L.locks || {})[b], notes = was ? null : barNotes(leadRaw(L, L.seed || 1, true, buildEvents().hears[k]), b); if (notes && !notes.length && (buildEvents().hears[k] || {}).own) { setStatus('This lead has no line of its own in bar ' + (b + 1)); return; } commit(); setLock(b, notes, L); render(); save(); refreshPlay(); setStatus('Lead bar ' + (b + 1) + (was ? ' unlocked' : ' locked: it keeps these notes')); },
  lreroll: el => { const b = +el.dataset.v, k = leadOf(el), L = LEAD(k); if (!L) return; commit(); const H = buildEvents().hears[k], old = JSON.stringify(barNotes(leadRaw(L, L.seed || 1, true, H), b)); let notes = [], tries = 0;
    do { notes = barNotes(leadRaw(L, 1 + Math.floor(Math.random() * 999999), false, H), b); tries++; } while ((JSON.stringify(notes) === old || !notes.length) && tries < 8); if (!notes.length) { setStatus('The lead does not play in bar ' + (b + 1)); return; } setLock(b, notes, L); render(); save(); refreshPlay(); setStatus('Lead bar ' + (b + 1) + ' re-rolled and locked'); },
  lrefit: el => { const b = +el.dataset.v, L = LEAD(leadOf(el)); if (!L) return; commit(); refitBar(b, L); render(); save(); refreshPlay(); setStatus('Lead bar ' + (b + 1) + ': locked notes moved onto the new chords'); },
  lunlock: el => { setLead({locks: null, lockSig: null}, leadOf(el)); setStatus('All lead bars unlocked'); },

  mset: el => { setPath(S.M, el.dataset.k, parseVal(el.dataset.v)); melChanged(); },
  mstep: el => { const [lo, hi] = (el.dataset.r || '0,127').split(',').map(Number); setPath(S.M, el.dataset.k, Math.max(lo, Math.min(hi, getPath(S.M, el.dataset.k) + +el.dataset.v))); melChanged(); },
  mtoggle: el => { setPath(S.M, el.dataset.k, !getPath(S.M, el.dataset.k)); melChanged(); },
  sqcell: el => { commit(true); const st = SEQ(), c = st[+el.dataset.i], k = el.dataset.k, lane = LANES.find(l => l[0] === k);
    if (k === 'on' && +el.dataset.i === 0 && c.on === 1) { c.on = 0; }
    else { const vals = lane[2], j = vals.findIndex(v => String(v) === String(c[k])); c[k] = vals[(j + 1) % vals.length]; }
    if (k === 'on' && +el.dataset.i === 0 && c.on === 2) c.on = 0;   // the first step can't tie to nothing
    melChanged(); },
  sqshift: el => { commit(true); const st = SEQ(), d = +el.dataset.v; S.M.arp.steps = d > 0 ? [st[st.length - 1]].concat(st.slice(0, -1)) : st.slice(1).concat([st[0]]); melChanged(); },
  sqmutate: () => { commit(true); S.M.arp.steps = ML.stepMutate(SEQ(), (Math.random() * 1e9) | 0); melChanged(); setStatus('Mutated 2–3 steps'); },
  sqrandom: () => { commit(true); S.M.arp.steps = ML.stepRandom(SEQ().length, (Math.random() * 1e9) | 0); melChanged(); setStatus('Random step pattern'); },
  sqclear: () => { commit(true); S.M.arp.steps = SEQ().map((_, i) => ({on: 1, n: 'p', o: 0, v: i % 4 === 0 ? 2 : 1, x: 1, p: 100})); melChanged(); },
  mlock: el => { commit(true); const b = +el.dataset.v;
    if ((S.M.mel.locks || {})[b]) { setLock(b, null); setStatus('Bar ' + (b + 1) + ' unlocked'); }
    else { setLock(b, barNotes(melRaw(S.M.seed, true), b)); setStatus('Bar ' + (b + 1) + ' locked: it keeps these notes'); }
    S.M.playMel = true; melChanged(); },
  mrefit: el => { commit(true); const b = +el.dataset.v; refitBar(b); melChanged(); setStatus('Bar ' + (b + 1) + ': locked notes moved onto the new chords'); },
  mreroll: el => { commit(true); const b = +el.dataset.v;
    let notes = [], tries = 0; const old = JSON.stringify(barNotes(melRaw(S.M.seed, true), b));
    do { notes = barNotes(melRaw((Math.random() * 1e9) | 0, false), b); tries++; } while ((JSON.stringify(notes) === old || !notes.length) && tries < 8);
    setLock(b, notes); S.M.playMel = true; melChanged(); setStatus('Bar ' + (b + 1) + ' re-rolled and locked'); },
  munlock: () => { commit(true); S.M.mel.locks = null; S.M.mel.lockSig = null; melChanged(); setStatus('All bars unlocked'); },
  bon: () => { commit(); if (S.R.bass === 'gen') { S.R.bass = S.R._prevBass || 'with'; } else { S.R._prevBass = S.R.bass; S.R.bass = 'gen'; BG(); } rhChanged(); setStatus(S.R.bass === 'gen' ? 'Generated bass line on' : 'Generated bass line off'); },
  bstyle: el => { commit(); BG().style = el.dataset.v; if (S.R.bass !== 'gen') { S.R._prevBass = S.R.bass; S.R.bass = 'gen'; } rhChanged(); setStatus('Bass: ' + (RH.BASS_STYLES.find(x => x[0] === el.dataset.v) || [0, (RH.BASS_SYNTHS.find(x => x.id === el.dataset.v) || {}).name])[1]); },
  bregen: () => { commit(); const B = BG(), own = bPlayer() && B.play === 'riff', line = () => own ? JSON.stringify(bassRaw(B.seed, false)) : '', was = line(); let n = 0; do B.seed = 1 + ((Math.random() * 99999) | 0); while (own && ++n < 12 && line() === was);   // another riff, not the same one again
    rhChanged(); setStatus('New bass line (seed ' + S.R.bassGen.seed + ')'); },
  bkind: el => { const pl = el.dataset.v === 'player'; if (pl === bPlayer() && S.R.bass === 'gen') return; commit(); const B = BG(); if (pl) B.kind = 'player'; else delete B.kind; if (S.R.bass !== 'gen') { S.R._prevBass = S.R.bass; S.R.bass = 'gen'; }
    rhChanged(); setStatus(pl ? 'Bass guitar: it listens to the ' + (GUITAR() ? 'riff' : 'chords') : 'Bass line'); },
  bplay: el => { const B = BG(), k = ['feel', 'slap', 'move'].includes(el.dataset.k) ? el.dataset.k : 'play', v = el.dataset.v; if ((B[k] || 'auto') === v && !bfMine()) return; commit(); delete B.mine; if (v === 'auto') delete B[k]; else B[k] = v; if (S.R.bass !== 'gen') { S.R._prevBass = S.R.bass; S.R.bass = 'gen'; }
    rhChanged(); setStatus('Bass player: ' + el.textContent); },
  bsound: el => setBassSound(el.dataset.v), bsoct: el => setBassOct(el.dataset.v),
  bfollow: el => { commit(); const v = el.dataset.v, B = BG(); B.follow = v !== '0'; if (v === '2') B.src = 'chords'; else if (v === '1') delete B.src; rhChanged(); setStatus(B.follow ? 'Bass plays on the ' + (GUITAR() && !bassWithChords() ? 'guitar' : 'chord rhythm') + '\'s hits' : 'Bass uses the style\'s own rhythm'); },
  block: el => { commit(); const b = +el.dataset.v, B = BG();
    if ((B.locks || {})[b]) { setLock(b, null, B); setStatus('Bass bar ' + (b + 1) + ' unlocked'); }
    else { setLock(b, barNotes(bassRaw(B.seed, true), b), B); setStatus('Bass bar ' + (b + 1) + ' locked'); }
    rhChanged(); },
  breroll: el => { commit(); const b = +el.dataset.v, B = BG(); const old = JSON.stringify(barNotes(bassRaw(B.seed, true), b));
    let notes = [], tries = 0; do { notes = barNotes(bassRaw(1 + ((Math.random() * 99999) | 0), false), b); tries++; } while ((JSON.stringify(notes) === old || !notes.length) && tries < 8);
    setLock(b, notes, B); rhChanged(); setStatus('Bass bar ' + (b + 1) + ' re-rolled and locked'); },
  brefit: el => { commit(); const b = +el.dataset.v; refitBar(b, BG()); rhChanged(); setStatus('Bass bar ' + (b + 1) + ': locked notes moved onto the new chords'); },
  bunlock: () => { commit(); const B = BG(); B.locks = null; B.lockSig = null; rhChanged(); setStatus('All bass bars unlocked'); },
  blow: () => { const to = bassLowTo(), B = BG(); if (to == null || Math.min(B.low, B.high) <= to) return; commit(); if (B.high < B.low) B.high = B.low; B.low = to; rhChanged(); setStatus('Bass Range: down to ' + liveNoteName(to)); },
  bstep: el => { commit(); const B = BG(), k = el.dataset.k, d = +el.dataset.v; B[k] = k === 'seed' ? Math.max(1, B[k] + d) : Math.max(16, Math.min(72, bTuned(B)[k] + d)); if (k === 'low') { if (B.low === 28 && lowSix() != null) B.own = 1; else delete B.own; } rhChanged(); },
  gsrc: el => { const kind = el.dataset.kind, H = gridHost(kind), v = el.dataset.v === 'grid' ? 'grid' : 'gen'; if ((gridOn(kind) ? 'grid' : 'gen') === v) return;
    commit(kind !== 'bass'); H.rsrc = v;
    if (v === 'grid') { H.grid = SG.out(gridOf(kind), kind); if (kind === 'bass') { if (S.R.bass !== 'gen') { S.R._prevBass = S.R.bass; S.R.bass = 'gen'; } } else S.M.playMel = true; }
    gridChanged(kind); setStatus(v === 'grid' ? (kind === 'bass' ? 'Bass rhythm: your grid. The notes still follow the chords' : 'Melody rhythm: your grid. The pitches still follow the chords') : (kind === 'bass' ? 'Bass rhythm: generated by the style' : 'Melody rhythm: generated')); },
  gcell: (el, e) => { const kind = el.dataset.kind === 'bass' ? 'bass' : 'mel', lane = el.dataset.k === 'n' ? 'n' : 's', i = +el.dataset.i; if (lane === 'n' && kind !== 'bass') return;
    setGrid(kind, SG.setStep(gridHost(kind).grid, METER(), kind, lane, i, gsNext(kind, lane, i, e && e.shiftKey ? 'tie' : e && e.altKey ? 'acc' : null))); },
  ggrid: el => { const kind = el.dataset.kind, g = el.dataset.v; if (g === gridOf(kind).g) return; setGrid(kind, SG.regrid(gridHost(kind).grid, METER(), kind, g), 'Rhythm grid: ' + GRID_NAMES[g]); },
  gbars: el => { const kind = el.dataset.kind; setGrid(kind, SG.setBars(gridHost(kind).grid, METER(), kind, +el.dataset.v), +el.dataset.v === 2 ? 'Rhythm grid: 2 bars' : 'Rhythm grid: 1 bar'); },
  gshift: el => { const kind = el.dataset.kind; setGrid(kind, SG.shift(gridHost(kind).grid, METER(), kind, +el.dataset.v)); },
  gmutate: el => { const kind = el.dataset.kind; setGrid(kind, SG.mutate(gridHost(kind).grid, METER(), kind, (Math.random() * 1e9) | 0), 'Mutated 2–3 steps'); },
  gclear: el => { const kind = el.dataset.kind; setGrid(kind, SG.clear(gridHost(kind).grid, METER(), kind), 'Grid cleared: click steps to add notes'); },
  mregen: () => { S.M.seed = (Math.random() * 1e9) | 0; S.M.playMel = true; melChanged(); setStatus('New ' + (S.M.mode === 'arp' ? 'arp variation' : 'melody') + ' (seed ' + S.M.seed + ')'); },
  mprev: () => { S.M.seed = Math.max(1, S.M.seed - 1); melChanged(); },
  mnext: () => { S.M.seed = S.M.seed + 1; melChanged(); },
  writeclip: () => {
    syncCur();
    { const first = songMode() ? (S.song.map(e => S.sections[e.s]).find(q => q && (q.prog || []).length)) : S.sections[S.cur], sg = RH.meterOf(secMeter(first)).sig; toMax('meter', sg[0], sg[1]); }
    const pack = (ev, name) => { const list = playEvents(ev, 'write'); const m = [name, +ev.total.toFixed(4), list.length]; list.forEach(e => m.push(+e[0].toFixed(4), +e[1].toFixed(4), e[2], e[3])); return m; };

    const none = n => !n ? (setStatus(noneTxt(), true), true) : false;
    if (S.writeTarget === 2) {   // every section into its own clip slot, going down the track
      const secs = S.sections.map((sec, i) => ({i, sec})).filter(x => (x.sec.prog || []).length);
      if (!secs.length) return setStatus('No sections with chords', true);
      let msg = [secs.length], sum = 0; secs.forEach(x => { const pk = pack(withSection(x.i, () => { const ev = buildEvents(); if (WW() === 'drums') ev.drum = drumHits(ev); return ev; }), x.sec.name + ' · ' + withSection(x.i, progName)), sg = RH.meterOf(secMeter(x.sec)).sig; sum += pk[2]; msg = msg.concat([pk[0], sg[0], sg[1]], pk.slice(1)); });
      if (none(sum)) return;
      toMaxBulk('writeclips', msg); return setStatus('Writing ' + secs.length + ' section clips…');
    }
    if (S.writeTarget === 4) {   // chords, guitar, bass and line each into its own MIDI track, same scene
      const ev = songMode() ? buildSong() : buildEvents(); if (!ev.total) return setStatus('Nothing to write', true);
      const base = songMode() ? songName() : (S.sections.length > 1 ? S.sections[S.cur].name + ' · ' : '') + progName();
      const parts = writeTracks(ev).map(t => { const m = [t.name + ' · ' + base, +ev.total.toFixed(4), t.events.length]; t.events.forEach(e => m.push(+e[0].toFixed(4), +e[1].toFixed(4), e[2], e[3])); return m; });
      if (!parts.length) return none(0) || setStatus('Nothing to write', true);
      let msg = [parts.length]; parts.forEach(p => { msg = msg.concat(p); });
      toMaxBulk('writeparts', msg); return setStatus('Writing ' + parts.length + ' parts…');
    }
    if (S.writeTarget === 3) {   // the whole song into the Arrangement at the insert marker
      const ev = buildSong(); if (!ev.total) return setStatus('The song is empty', true);
      const pa = pack(ev, songName()); if (none(pa[2])) return;
      toMaxBulk('writearr', pa.concat([BAR()])); return setStatus('Writing the song to the Arrangement…');
    }
    if (!S.prog.length && !songMode()) return setStatus('Progression is empty', true);
    const ev = songMode() ? buildSong() : buildEvents();
    const base = songMode() ? songName() : (S.sections.length > 1 ? S.sections[S.cur].name + ' · ' : '') + progName();
    const name = WW() === 'line' ? (S.M.mode === 'arp' ? 'Arp' : 'Melody') + ' · ' + base : WW() === 'bass' ? 'Bass · ' + base : WW() === 'gtr' ? 'Guitar · ' + base : WW() === 'gtr2' ? 'Guitar 2 · ' + base : LEAD_KEYS.includes(WW()) ? LEAD_NAMES[WW()] + ' · ' + base : WW() === 'drums' ? 'Drums · ' + base : base;
    const p = pack(ev, name); if (none(p[2])) return;
    toMaxBulk('writeclip', [S.writeTarget, p[1], p[0]].concat(p.slice(2))); setStatus('Writing clip…');
  },
  exportmid: () => {
    if (!S.prog.length && !songMode()) return setStatus('Progression is empty', true);
    const ev = songMode() ? buildSong() : buildEvents(), tracks = writeTracks(ev, true);
    if (!ev.gtr.length && incLayer('write', 'chords') && !(tracks[0] && tracks[0].name === 'Chords')) tracks.unshift({name: 'Chords', events: []});
    if (!tracks.length) return setStatus(noneTxt(), true);
    const sg = RH.meterOf(METER()).sig, data = midiFile(tracks, S.bpm, songMode() ? ev.sigs : [{t: 0, n: sg[0], d: sg[1]}], ev.total);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type: 'audio/midi'}));
    a.download = 'ChordWorks ' + (songMode() ? songName() : (S.sections.length > 1 ? S.sections[S.cur].name + ' ' : '') + progName()).replace(/[\/\\:*?"<>|]/g, '_').replace(/[♯]/g, '#').replace(/[♭]/g, 'b') + '.mid'; a.click();
    setStatus('Exported .mid');
  },
};
const CHANGE = {
  midfile: el => { const f = el.files && el.files[0]; if (!f) return; f.arrayBuffer().then(buf => { try { setDetSource(f.name, DT.parseMidi(buf)); } catch (e) { setStatus('Could not read ' + f.name + ': ' + e.message, true); } }); },
  scale: el => { commit(); S.scale = el.value; if (S.followLive) S.followLive = false; changed(); },
  rootsel: el => { commit(); S.root = +el.value; changed(); },
  acc: el => { S.acc = el.value; changed({pads: false}); },
  style: el => { S.style = el.value; changed(); },
  trigmode: el => { S.trig.mode = el.value; changed(); },
  trigbase: el => { S.trig.base = +el.value; changed(); },
  wtarget: el => { S.writeTarget = +el.value; if (GOUT() && wHasGtr()) render(); save(); },
  wwhat: el => { S.writeWhat = el.value; save(); },
  meter: el => { setMeter(el.value); },
  outbus: el => { const was = isPlaying && (SPLIT() || GOUT() || HARM() || leadPlays()); if (was) stopPlay();   // (the notes that sound end on the bus they began on)
    S.out.bus = +el.value; checkParts(); render(); save(); sendPads(); if (was) startPlay(); },
  gpreset: el => { if (!el.value) return; const kind = el.dataset.kind, G = gridOf(kind);
    if (el.value === 'chord') { const id = S.R.pattern; setGrid(kind, SG.fromPattern(RH.patternString(id, S.R), RH.patternGrid(id, S.R), METER(), kind), 'Grid copied from the chord rhythm (' + patName(id) + ')'); }
    else setGrid(kind, SG.preset(kind, el.value, METER(), G.g), 'Grid preset: ' + SG.presets(kind).find(p => p[0] === el.value)[1]); },
  sqpreset: el => { if (!el.value) return; commit(true); S.M.arp.steps = ML.stepPreset(el.value); const n = ML.STEP_PRESETS.find(p => p[0] === el.value)[1]; melChanged(); setStatus('Step preset: ' + n); },
  sqlen: el => { commit(true); const st = SEQ(), n = +el.value; S.M.arp.steps = Array.from({length: n}, (_, i) => Object.assign({}, st[i % st.length])); melChanged(); },
  nrlen: el => { NRS().len = +el.value; save(); },
  nrbasic: el => { NRS().basic = el.checked; save(); },
  nrsev: el => { NRS().sev = el.checked; render(); save(); },
  nrbeats: el => { NRS().beats = +el.value; render(); save(); },
  secsel: el => { switchSection(+el.value); },
  keysplay: el => { S.keysPlay = el.value; render(); save(); sendPads(); setStatus('MIDI keys play: ' + el.value); },
  rselect: el => { setR(el.dataset.k, el.value); },
  psel: el => { const k = el.dataset.k, was = PIANO(); setPiano({[k]: el.value});
    if (k === 'style') pianoSwing(was && was.style); },
  prange: el => { setPiano({amt: +el.value / 100}); },
  rfready: el => { const q = RH.guitarReadyRiff(el.value, METER()), was = GUITAR(), had = !!rfStored(); if (!q) return; rfBar = 0; setRiff(q, el.value + ' is now your riff. Paint on it to change it' + (had ? '. Undo brings your old one back' : '')); guitarSwing(was && was.style); },
  gsel: el => { if (el.dataset.k === 'harm') { const had = HARM(), was = (GUITAR() || {}).harm; setGuitar(Object.assign({harm: el.value}, el.value === 'own' && was && was !== 'own' ? {hpl: was} : null)); if (HARM() !== had) { checkParts(); render(); } return setStatus(el.value ? 'Second guitar: ' + RH.gHarmName(GUITAR()) + (VST ? ' (MIDI channel 5)' : '. It plays where ChordWorks Part is set to Guitar 2') : 'Second guitar off'); }
    const was = GUITAR(); setGuitar(Object.assign({[el.dataset.k]: el.value}, el.dataset.k === 'style' && (rfStored() || S.R.guitar && S.R.guitar.src === 'riff') ? {src: 'style'} : null)); if (el.dataset.k === 'style') guitarSwing(was && was.style); },
  band: el => setBand(el.value),
  lsel: el => { const k = el.dataset.k, v = el.value; if (k === 'wheel') { setGtr({wheel: v === 'on' ? undefined : false}); return; } if (k === 'sound') return setGtr({lead: v || undefined});
    if (k === 'style') return setLead(Object.assign({style: v, busy: undefined, scale: undefined, mine: undefined, pstyle: undefined}, ...LEAD_OLD.map(k => ({[k]: undefined}))), leadOf(el)); setLead({[k]: k === 'oct' ? (v === '' ? undefined : +v) : v}, leadOf(el)); },   // (a style brings its own density and scale)
  lrange: el => setLead({busy: +el.value / 100}, leadOf(el)),
  grange: el => { const k = (el.dataset || {}).k; setGuitar({[k === 'gate' || k === 'accent' ? k : 'amt']: +el.value / 100}); },
  dmapset: el => { const id = el.value, was = drumMapId(); if (id === was) return; const to = id === 'own' ? drumMine() : RH.drumMap(id); if (!to) return render();
    setDrum(Object.assign({}, to, was === 'own' ? {mine: drumNow()} : null), 'Drum notes: ' + (id === 'own' ? 'your own' : (RH.DRUM_MAPS.find(x => x[0] === id) || ['', ''])[1]) + (was === 'own' ? '. Your own notes are kept: choose them again in the same menu' : '')); },
  drumset: el => { const k = el.dataset.k, v = el.value; setDrum({[k]: drumName(k) ? +v : v}); },
  dstyle: el => ACT.dstyle({dataset: {v: el.value}}),
  dset: el => setDrums({[el.dataset.k]: el.value}),
  drange: el => setDrums({[el.dataset.k]: +el.value / 100}),
  dadd: el => { const v = el.value; if (drumName(v)) drumEdit((o, n) => { o.l[v] = ('X' + '.'.repeat(n - 1)).repeat(o.bars); }, drumName(v) + ': click its steps'); },
  gset: el => { const k = el.dataset.k, v = el.value;
    if (k !== 'oct') return setGtr(k === 'tuning' ? {tuning: v, lowPow: undefined} : {[k]: v}); const id = GP().id, g0 = S.gtr || myGtr(), m = g0 && g0.maps && typeof g0.maps === 'object' ? g0.maps : {}; setGtr({maps: Object.assign({}, m, {[id]: Object.assign({}, m[id], {oct: +v})})}); },
  rrange: el => { setR(el.dataset.k, +el.value / 100); },
  slotrh: el => { commit(); if (el.value) S.prog[F.i].rh = el.value; else delete S.prog[F.i].rh; changed(); },
  modscale: el => { const b = modTarget(); S.mod.root = b.root; S.mod.scale = el.value; render(); save(); },
  mselect: el => { setPath(S.M, el.dataset.k, parseVal(el.value)); const K = el.dataset.k === 'arp.pattern' && ML.gtrPick(el.value); if (K) { S.M.arp.rate = K[2]; if (S.M.arp.rhythm !== 'straight') S.M.arp.rhythm = 'straight'; } melChanged(); },
  mrange: el => { setPath(S.M, el.dataset.k, +el.value / 100); melChanged(); },
  brange: el => { commit(); BG()[el.dataset.k] = +el.value / 100; rhChanged(); },
  bpm: el => { S.bpm = Math.max(40, Math.min(240, +el.value || 110)); save(); },
};
SLOT_ACTS.forEach(k => [ACT, CHANGE].forEach(T => { const f = T[k]; if (f) T[k] = (el, e) => { if (slotFocus()) return f(el, e); }; }));
// change the time signature: every section's slots keep their length in bars, rhythms fall back if they don't fit
function setMeter(m) {
  if (!RH.METERS[m] || m === METER()) return;
  commit(true); syncCur();
  const from = BAR(), to = RH.meterOf(m).bar;
  const snap = b => Math.max(0.5, Math.round(b * 2) / 2);   // 8th-note grid: proportional lengths still add up to whole bars
  const ok = id => !id || id === 'custom' || RH.rhythmsFor(m).some(r => r[0] === id);
  // only the section being edited: other sections keep their own meter
  if (S.M && S.M.mel) { S.M.mel.locks = null; S.M.mel.lockSig = null; }   // bar-relative notes mean nothing in a new bar length
  if (S.R && S.R.bassGen) { S.R.bassGen.locks = null; S.R.bassGen.lockSig = null; }
  LEAD_KEYS.forEach(k => { if (S.R && S.R[k]) S.R[k] = Object.assign({}, S.R[k], {locks: null, lockSig: null}); });
  if (S.R && S.R.guitar && S.R.guitar.locks) S.R.guitar = Object.assign({}, S.R.guitar, {locks: null});
  { let pos = 0, prevB = 0; S.prog.forEach(sl => { pos += sl.beats / from * to; const b = Math.max(prevB + 0.5, snap(pos)); sl.beats = b - prevB; prevB = b; }); }   // boundaries snap to 8ths, so whole bars stay whole
  S.prog.forEach(sl => { if (sl.rh && !ok(sl.rh)) delete sl.rh; if (sl.rh === 'custom') { delete sl.rh; delete sl.rhCustom; delete sl.rhGrid; } });
  if (S.R && !ok(S.R.pattern)) S.R.pattern = 'sustain';
  if (S.R && S.R.pattern === 'custom') S.R.pattern = 'sustain';
  if (S.R && m !== '4/4' && S.R.grid && S.R.grid !== '16') { S.R.grid = '16'; S.R.custom = RH.R_DEFAULTS.custom; }   // the triplet step grids exist in 4/4 only
  S.meter = m; syncCur(); changed();
  setStatus((S.sections.length > 1 ? 'Section ' + S.sections[S.cur].name + ': ' : '') + 'time signature ' + m + (MAX && !VST ? ' · press → Live to set Live\'s signature too' : ''));
}
function bumpBeats(i, d) { const steps = LEN_STEPS[METER()]; const sl = S.prog[i]; let j = steps.indexOf(sl.beats); if (j < 0) j = Math.max(0, steps.indexOf(BAR())); sl.beats = steps[Math.max(0, Math.min(steps.length - 1, j + d))]; }
function delSlot(i) { commit(); S.prog.splice(i, 1); S.sel = -1; F = null; changed(); }
// the shapes as this style plays them: with low power chords on, those an octave down (the plan itself stays on the six strings). own: a chord with its own rhythm does not go down
function gLowered(plan, own) {
  const g = GUITAR(), p = GP(), st = g && RH.GUITAR_STYLES.find(s => s.id === g.style); if (!g || !p.lowPow || g.src === 'riff' && rfMine() || !RH.G.lowFam(st) || (g.shape === 'auto' ? st.shape : g.shape) !== 'power') return plan;
  return plan.map((x, i) => { const l = own && own(i) ? null : RH.G.lowChord(x, RH.G.OPEN(p.tuning), RH.G.DEEP(p.tuning)); return l ? Object.assign({}, x, {notes: l}) : x; });
}
const gSongShapes = v => gLowered(gShapes(S.prog, v || progVoicings()), i => !!S.prog[i].rh), gShapeName = x => RH.G.name(x, 6 + RH.G.DEEP(GP().tuning).length);
function auditionShape(i) { const x = GUITAR() && S.prog[i] && gSongShapes()[i]; if (!x) return; Out.play(x.notes.map(n => n.p), true); clearTimeout(auditionSlot.t); auditionSlot.t = setTimeout(() => Out.stop(), 700); }
function auditionSlot(i) { const v = progVoicings()[i]; if (!v) return; Out.play(GUITAR() && !chordsToo() ? gSongShapes()[i].notes.map(n => n.p) : v.notes, !!GUITAR() && !chordsToo()); clearTimeout(auditionSlot.t); auditionSlot.t = setTimeout(() => Out.stop(), 700); }

let held = false, pending = null, lastTap = {k: null, t: 0};
function refreshFocus() {
  if (ROLE() !== 'editor') return;
  fixFocus();
  const a = document.querySelector('aside.insp'); if (a) a.outerHTML = renderInspector();
  const fk = F && F.from === 'browser' ? E.chordKey(F.ch) : null;
  document.querySelectorAll('.browser .chip').forEach(x => x.classList.toggle('sel', x.dataset.ck === fk));
  document.querySelectorAll('.slot[data-slot]').forEach(x => x.classList.toggle('sel', +x.dataset.slot === S.sel && !x.classList.contains('add')));
}
/* pointer drag (works inside Max's jweb, where native drag & drop doesn't):
   a slot or browser chord becomes a drag once the pointer moves 6 px; drop on a slot / ＋ */
let drag = null, suppressClick = false;
function dragTarget(x, y) { const el = document.elementFromPoint(x, y); return el && el.closest('[data-slot]'); }
// where a dragged slot would land: the gap before slot k (k = number of slots → at the end)
function insertIndex(x) {
  const els = [...document.querySelectorAll('#slots .slot:not(.add)')];
  for (let k = 0; k < els.length; k++) { const b = els[k].getBoundingClientRect(); if (x < b.left + b.width / 2) return {k, x: b.left - 3, el: els[k]}; }
  const lb = els.length ? els[els.length - 1].getBoundingClientRect() : null; return {k: els.length, x: lb ? lb.right + 3 : 0, el: null};
}
function dragTick() {   // auto-scroll the slot row near its edges
  if (!drag || !drag.on) return;
  const row = document.getElementById('slots'); if (!row) return;
  const b = row.getBoundingClientRect(), x = drag.px, y = drag.py;
  if (y > b.top - 40 && y < b.bottom + 40) { if (x < b.left + 50) row.scrollLeft -= 14; else if (x > b.right - 50) row.scrollLeft += 14; }
  showDrop(x, y);
}
function showDrop(x, y) {
  let mk = document.querySelector('.insmark');
  if (drag.kind === 'slot') {
    const row = document.getElementById('slots'), rb = row && row.getBoundingClientRect(), inRow = rb && y > rb.top - 30 && y < rb.bottom + 30;
    document.querySelectorAll('.slot.drop').forEach(z => z.classList.remove('drop'));
    if (!inRow) { if (mk) mk.remove(); drag.ins = null; return; }
    const ins = insertIndex(x); drag.ins = ins.k;
    if (!mk) { mk = document.createElement('div'); mk.className = 'insmark'; document.body.appendChild(mk); }
    mk.style.left = ins.x + 'px'; mk.style.top = rb.top + 6 + 'px'; mk.style.height = (rb.height - 12) + 'px';
    return;
  }
  const t = dragTarget(x, y);
  document.querySelectorAll('.slot.drop').forEach(z => z !== t && z.classList.remove('drop'));
  if (t) t.classList.add('drop');
}
window.addEventListener('blur', () => endDrag(null));   // leaving the window never leaves a drag hanging
window.addEventListener('pointermove', e => {
  if (!drag) return;
  if (drag.on && e.buttons === 0) { endDrag(null); return; }   // the button was released outside
  if (!drag.on) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.on = true; held = false; pending = null; Out.stop();
    const g = drag.ghost = document.createElement('div'); g.className = 'dragghost'; g.textContent = drag.label; document.body.appendChild(g);
    document.body.classList.add('dragging');
  }
  drag.ghost.style.left = (e.clientX + 12) + 'px'; drag.ghost.style.top = (e.clientY + 10) + 'px';
  if (VST && (e.clientX < 0 || e.clientY < 0 || e.clientX >= innerWidth || e.clientY >= innerHeight)) {   // out of the window: the chord goes along as a MIDI file
    const d = drag, sl = d.kind === 'slot' && S.prog[d.i], c = sl ? {notes: progVoicings()[d.i].notes, beats: sl.beats} : d.ch && {notes: auditionVoicing(d.ch).notes, beats: BAR()};
    endDrag(null); if (c) dragOut(Object.assign(c, {name: d.label})); return;
  }
  drag.px = e.clientX; drag.py = e.clientY;
  if (!drag.timer) drag.timer = setInterval(dragTick, 30);
  showDrop(e.clientX, e.clientY);
});
function endDrag(e) {
  const d = drag; drag = null; if (!d || !d.on) return false;
  clearInterval(d.timer); const mk = document.querySelector('.insmark'); if (mk) mk.remove();
  d.ghost.remove(); document.body.classList.remove('dragging');
  document.querySelectorAll('.slot.drop').forEach(x => x.classList.remove('drop'));
  suppressClick = true; setTimeout(() => { suppressClick = false; }, 50);
  if (d.kind === 'slot') {   // reorder: drop into the marked gap
    const k = d.ins; if (k == null || !e || !S.prog[d.i]) return true;
    const to = k > d.i ? k - 1 : k; if (to === d.i) return true;
    commit(); const [m] = S.prog.splice(d.i, 1); S.prog.splice(to, 0, m); S.sel = to; F = null; changed(); setStatus('Moved chord ' + (d.i + 1) + ' → ' + (to + 1));
    return true;
  }
  const t = e && dragTarget(e.clientX, e.clientY); if (!t) return true;
  const to = +t.dataset.slot;
  if (d.kind === 'chip') {
    if (t.classList.contains('add')) addChord(d.ch);
    else if (S.prog[to]) { commit(); S.prog[to].ch = Object.assign({}, d.ch); delete S.prog[to].ch.adv; delete S.prog[to].vNotes; delete S.prog[to].top; S.sel = to; F = {ch: S.prog[to].ch, from: 'slot', i: to}; changed(); setStatus('Replaced slot ' + (to + 1)); }
  } else if (d.kind === 'slot' && !t.classList.contains('add') && to !== d.i && S.prog[d.i]) {
    commit(); const [m] = S.prog.splice(d.i, 1); S.prog.splice(Math.min(to, S.prog.length), 0, m);
    S.sel = Math.min(to, S.prog.length - 1); F = null; changed(); setStatus('Moved chord ' + (d.i + 1) + ' → ' + (to + 1));
  }
  return true;
}
$app.addEventListener('click', e => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
$app.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const c = e.target.closest('[data-ci]');
  if (c && ROLE() === 'editor') { const ch0 = reg[+c.dataset.ci]; if (ch0) drag = {kind: 'chip', ch: ch0, label: E.chordName(ch0, key()), x: e.clientX, y: e.clientY}; }
  const s0 = e.target.closest('[data-slot]');
  if (s0 && !c && ROLE() === 'editor' && !e.target.closest('[data-act]') && !s0.classList.contains('add') && S.prog[+s0.dataset.slot]) {
    const i0 = +s0.dataset.slot; drag = {kind: 'slot', i: i0, label: E.chordName(sch(S.prog[i0]), key()), x: e.clientX, y: e.clientY};
  }
  if (c) {
    const ch = reg[+c.dataset.ci]; if (!ch) return;
    const k = E.chordKey(ch), now = Date.now();
    if (lastTap.k === k && now - lastTap.t < 380) { lastTap = {k: null, t: 0}; Out.stop(); pending = null; addChord(ch); return; }
    lastTap = {k, t: now};
    const v = auditionVoicing(ch); Out.play(v.notes); held = true;
    pending = () => { F = {ch, from: 'browser'}; refreshFocus(); };
    return;
  }
  const s = e.target.closest('[data-slot]');
  if (s && !e.target.closest('[data-act]') && !s.classList.contains('add')) {
    const i = +s.dataset.slot; if (!S.prog[i]) return;
    const v = progVoicings()[i]; Out.play(v.notes); held = true;
    pending = () => { S.sel = i; F = {ch: S.prog[i].ch, from: 'slot', i}; refreshFocus(); };
    return;
  }
  const fp = e.target.closest('[data-fpad]');
  if (fp) {
    const i = +fp.dataset.fpad;
    const notes = S.trig.mode === 'degrees' ? (padChords()[i] || {}).notes : (progVoicings()[i] || {}).notes;
    if (notes) { Out.play(notes); held = true; trigOn.add(i); paintPlaying(); }
  }
});
/* rhythm grid: drag across steps to paint them with the value the first step takes (one undo step for the whole stroke) */
let gsPaint = null;
function gsPaintAt(el) {
  const p = gsPaint; if (!p || !el || el.dataset.kind !== p.kind || el.dataset.k !== p.lane) return;
  const i = +el.dataset.i; if (i === p.last) return;
  if (!p.on) { if (i === p.i) return; p.on = true; commit(p.kind !== 'bass'); gridHost(p.kind).grid = SG.setStep(gridHost(p.kind).grid, METER(), p.kind, p.lane, p.i, p.v); }
  p.last = i; gridHost(p.kind).grid = SG.setStep(gridHost(p.kind).grid, METER(), p.kind, p.lane, i, p.v);
  render(); save();
}
$app.addEventListener('pointerdown', e => { const c = e.button === 0 && e.target.closest ? e.target.closest('.gs') : null; gsPaint = null;
  if (c) { const kind = c.dataset.kind, lane = c.dataset.k, i = +c.dataset.i; gsPaint = {kind, lane, i, last: i, on: false, v: gsNext(kind, lane, i, e.shiftKey ? 'tie' : e.altKey ? 'acc' : null)}; } });
$app.addEventListener('pointermove', e => { if (!gsPaint) return; if (!(e.buttons & 1)) { gsPaintEnd(); return; } gsPaintAt(e.target.closest ? e.target.closest('.gs') : null); });
/* the riff grid: the same, with the brush */
let rfPaint = null;
// which riff the grid on the page is: the guitar's, or the bass guitar's
const rfGrid = () => S.view === 'guitar' && /^lead/.test(seatNow()) ? {mine: () => ldMine(ldSeat()), stored: () => ldStored(ldSeat()), now: () => ldNow(ldSeat()), cur: () => ldStored(ldSeat()), next: ldNext, put: ldPut, write: ldWrite, bar: () => ldBar[ldSeat()]} : S.view === 'bass' ? {mine: bfMine, stored: bfStored, now: bfNow, cur: bfStored, next: bfNext, put: bfPut, write: bfWrite, bar: () => bfBar}
  : {...rfOf(rfSecond()), next: rfNext, put: (q, b, i, v) => RH.riffSet(q, rfBar, b, i, v, BAR()), bar: () => rfBar};
$app.addEventListener('pointerdown', e => { const c = e.button === 0 && e.target.closest ? e.target.closest('.rf') : null; rfPaint = null; const g = rfGrid(); if (!c || !g.mine() && g.stored()) return;
  const q = g.mine() ? g.cur() : g.now(), b = +c.dataset.b, i = +c.dataset.i; if (q) rfPaint = {b, i, last: b + ':' + i, on: false, v: g.next(q, b, i, e.shiftKey ? 'tie' : e.altKey ? 'acc' : 'drag')}; });   // a stroke paints the brush; only a click on the same note accents it
$app.addEventListener('pointermove', e => { const p = rfPaint; if (!p) return; if (!(e.buttons & 1)) { rfPaintEnd(); return; }
  const c = e.target.closest ? e.target.closest('.rf') : null, at = c && c.dataset.b + ':' + c.dataset.i; if (!c || at === p.last) return;
  const g = rfGrid(); let q = g.mine() ? g.cur() : g.now(); if (!q) return;
  if (!p.on) { p.on = true; commit(); q = g.put(q, p.b, p.i, p.v); }
  // a quick stroke jumps over steps: paint those as well
  const all = [...document.querySelectorAll('.rf')], z = all.indexOf(c), was = all.findIndex(x => x.dataset.b + ':' + x.dataset.i === p.last), d = z < was ? -1 : 1;
  for (let k = was < 0 ? z : was + d; ; k += d) { q = g.put(q, +all[k].dataset.b, +all[k].dataset.i, p.v); if (k === z) break; }
  p.last = at; g.write(q); render(); save(); });
function rfPaintEnd() { const p = rfPaint; rfPaint = null; if (!p || !p.on) return; suppressClick = true; setTimeout(() => { suppressClick = false; }, 50); rhChanged(); }
function gsPaintEnd() { const p = gsPaint; gsPaint = null; if (!p || !p.on) return false; suppressClick = true; setTimeout(() => { suppressClick = false; }, 50); gridChanged(p.kind); return true; }
const release = () => { if (held) { held = false; Out.stop(); if (trigOn.size && ROLE() === 'face') { trigOn.clear(); paintPlaying(); } } if (pending) { const p = pending; pending = null; p(); } };
window.addEventListener('pointerup', e => { rfPaintEnd(); gsPaintEnd(); if (endDrag(e)) return; release(); });
window.addEventListener('pointercancel', () => { rfPaintEnd(); gsPaintEnd(); endDrag(null); if (held) { held = false; Out.stop(); } });
$app.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (!a || a.tagName === 'SELECT' || a.tagName === 'INPUT') return; const f = ACT[a.dataset.act]; if (f) { e.preventDefault(); f(a, e); } });
$app.addEventListener('change', e => { const a = e.target.closest('[data-act]'); if (!a) return; const f = CHANGE[a.dataset.act]; if (f) f(a); });
$app.addEventListener('input', e => { const a = e.target;
  if (a.dataset.act === 'mrange' || a.dataset.act === 'brange' || a.dataset.act === 'prange' || a.dataset.act === 'grange') { const l = a.parentElement.querySelector('.rv'); if (l) l.textContent = a.value + '%'; return; }
  if (a.dataset.act === 'gadv') { S.gen.adventure = +a.value / 100; const s = document.getElementById('advv'); if (s) s.textContent = a.value + '%'; save(); } });
// drag & drop: chords → slots (replace) / add slot (append); slots → reorder
$app.addEventListener('dragstart', e => {
  const c = e.target.closest('[data-ci]'), s = e.target.closest('[data-slot]');
  Out.stop(); held = false; pending = null;
  if (c) e.dataTransfer.setData('text/plain', 'ci:' + c.dataset.ci);
  else if (s && !s.classList.contains('add')) e.dataTransfer.setData('text/plain', 'slot:' + s.dataset.slot);
  e.dataTransfer.effectAllowed = 'copyMove';
});
$app.addEventListener('dragover', e => { const s = e.target.closest('[data-slot]'); if (s) { e.preventDefault(); document.querySelectorAll('.slot.drop').forEach(x => x.classList.remove('drop')); s.classList.add('drop'); } });
$app.addEventListener('dragleave', e => { const s = e.target.closest('[data-slot]'); if (s) s.classList.remove('drop'); });
$app.addEventListener('drop', e => {
  const s = e.target.closest('[data-slot]'); if (!s) return; e.preventDefault(); s.classList.remove('drop');
  const d = e.dataTransfer.getData('text/plain'), to = +s.dataset.slot;
  if (d.startsWith('ci:')) {
    const ch = reg[+d.slice(3)]; if (!ch) return;
    if (s.classList.contains('add')) addChord(ch);
    else { commit(); S.prog[to].ch = Object.assign({}, ch); delete S.prog[to].ch.adv; S.sel = to; F = {ch: S.prog[to].ch, from: 'slot', i: to}; changed(); }
  } else if (d.startsWith('slot:')) {
    const from = +d.slice(5); if (from === to) return;
    commit(); const [m] = S.prog.splice(from, 1); S.prog.splice(Math.min(to, S.prog.length), 0, m); S.sel = Math.min(to, S.prog.length - 1); F = null; changed();
  }
});
window.addEventListener('keydown', e => {
  if (e.target.id === 'antextarea' && e.key === 'Escape') { pop = null; render(); return; }
  if (e.target.id === 'secname') { if (e.key === 'Enter') { e.preventDefault(); ACT.secrenok(); } else if (e.key === 'Escape') { pop = null; render(); } return; }
  if (e.key === 'Escape' && (pop || helpOpen())) { if (helpOpen()) hideHelp(); else { pop = null; libText = null; render(); } return; }   // Esc closes a panel from inside its fields too
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;
  if (S.view === 'learn' && ROLE() === 'editor' && e.key !== '?' && e.key !== 'Escape') { if (!pop && !helpOpen() && learnLoad().set.tab === 'ear') earKeydown(e); return; }   // the song's shortcuts (generate, delete, undo…) are off while the song is out of sight
  if (pop && ROLE() === 'editor' && e.key !== '?' && e.key !== ' ') return;   // a panel is open: the song's shortcuts (generate, delete, undo…) wait until it is closed
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) ACT.playprog(); }
  else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? ACT.redo() : ACT.undo(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && F && F.from === 'slot') { delSlot(F.i); }
  else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && S.prog.length) {
    const i = Math.max(0, Math.min(S.prog.length - 1, (S.sel < 0 ? 0 : S.sel + (e.key === 'ArrowRight' ? 1 : -1))));
    S.sel = i; F = {ch: S.prog[i].ch, from: 'slot', i}; render(); auditionSlot(i);
  } else if (e.key === 'Enter' && F) { e.preventDefault(); ACT.add(); }   // (a button that still has the focus must not be clicked by the same key)
  else if (e.key === 'Escape' && helpOpen()) { hideHelp(); }
  else if (e.key === 'Escape' && pop) { pop = null; render(); }
  else if (e.key === '?') { if (!e.repeat) showHelp(); }   // opens only (Esc / Close dismiss); no full redraw
  else if (e.metaKey || e.ctrlKey || e.altKey) return;
  else if (/^[1-7]$/.test(e.key)) {
    const cols = E.diatonic(key(), {size: S.size === 'all' ? 3 : S.size, cx: 5}), col = cols[+e.key - 1];
    const ch = col && (col.chords.find(c => S.size !== 'all' || ['maj','m','dim','aug'].includes(c.t)) || col.chords[0]);
    if (ch) { F = {ch, from: 'browser'}; const v = auditionVoicing(ch); Out.play(v.notes); clearTimeout(auditionSlot.t); auditionSlot.t = setTimeout(() => Out.stop(), 800); if (ROLE() === 'editor') refreshFocus(); }
  }
  else if (e.key.toLowerCase() === 'g') { if (!e.repeat) again(); }
  else if (e.key.toLowerCase() === 'd' && F && F.from === 'slot') { ACT.sdup(); }
});
if (typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => { if (document.hidden) earStop(); playSync(); playPaint(); });
['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(n => window.addEventListener(n, playTouch, true));   // someone is at this page: a played answer may be listened for
// The layout follows the window by itself (CSS): only the switch between device face and editor needs a redraw, so an open menu or a field
// being typed in survives a resize. But the web view in Max now and then stops at an older size after a resize, and stays there, with its
// picture stretched over the window, until the page draws something new; each new picture then takes it one size further. So after every
// resize a dot is drawn again, and the editor's patch says which size it has set (winsize): the dot is drawn until the page has that size.
let rT = null, winWant = null, winT = null, nudgeN = 0;
function nudge() {
  let k = document.getElementById('nudge');
  if (!k) { k = document.createElement('div'); k.id = 'nudge'; k.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;pointer-events:none;z-index:99999'; document.body.appendChild(k); }
  k.style.background = (nudgeN++ & 1) ? '#000' : '#010101';
}
function winCheck(n) {
  clearTimeout(winT);
  if (!winWant || (window.innerWidth === winWant[0] && window.innerHeight === winWant[1])) return;
  nudge(); if (n < 80) winT = setTimeout(() => winCheck(n + 1), n < 40 ? 60 : 250);   // 2.4 s closely, then 10 s slowly, then it gives up
}
function winSize(w, h) { isEditorWin = true; winWant = [w | 0, h | 0]; if (!$app.classList.contains(ROLE())) render(); clearTimeout(winT); winT = setTimeout(() => winCheck(0), 60); }
window.addEventListener('resize', () => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(nudge);
  clearTimeout(rT); rT = setTimeout(() => { nudge(); if (!$app.classList.contains(ROLE())) render(); if (winWant) winCheck(0); }, 80);
});

ensureSections();
let gotState = false;
function firstRun() {
  if (gotState || S.prog.length || S.hintDone) return;
  S.prog = E.applyTemplate(E.TEMPLATES[0], key()).map(newSlot);   // a ready 4-chord loop to start from
  setStatus('Here is a starter loop: press ▶, click chords to explore, ✦ Idea for a new one');
  changed();
}
render();
// Max answers 'ready' with the stored state or 'nostate'; the timer only covers a device that never answers (an older ChordWorks.amxd)
if (MAX) { toMax('ready', ROLE()); toMax('sync', S.sync ? 1 : 0); sendPads(); setTimeout(stateIsKnown, 4000); }
else firstRun();
