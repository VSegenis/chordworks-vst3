// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// The chord templates: the list by style, the chords they give, and that every part can play them
const load=require('./page.js'),J=JSON.stringify; let pass=0,fail=0; const ok=(c,m,x)=>{ if(c) pass++; else if(++fail<25) console.log('FAIL',m,x===undefined?'':J(x).slice(0,400)); };
const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); const {RH,E}=A,S=A.S,T=E.TEMPLATES,m12=x=>((x%12)+12)%12;
{ const l=[].concat(...E.TEMPLATE_GROUPS.map(g=>g[1])); ok(l.length===T.length&&new Set(l).size===T.length&&l.every(i=>T[i]),'every template once',[l.length,T.length]); ok(new Set(T.map(t=>t[0])).size===T.length,'no name twice'); ok(T[0][0]==='Pop axis','the start loop stays'); }
const at=n=>T.findIndex(t=>t[0]===n);
{ // the new ones, in E: root, third (4 major, 3 minor, null none)
  const W={'Hard rock riff':[[4,null],[7,null],[9,null],[4,null]],'Grunge':[[4,null],[9,null],[7,null],[0,null]],'Minor rock climb':[[4,3],[7,4],[9,4],[0,4]],'Thrash':[[4,null],[5,null],[4,null],[10,null]],'Tritone doom':[[4,null],[4,null],[10,null],[9,null]],
    'Chromatic descent':[[4,null],[10,null],[9,null],[7,null]],'Metal anthem':[[4,3],[0,4],[2,4],[4,3]],'Black metal minors':[[4,3],[0,3],[4,3],[7,3]],'Symphonic metal':[[4,3],[0,4],[7,4],[11,4]],'Gothic rock':[[4,3],[2,4],[9,3],[0,4]],'Gothic organ':[[4,3],[9,3],[3,3],[4,3]],'Neapolitan drama':[[4,3],[5,4],[11,4],[4,3]]};
  const k={root:4,scale:E.SCALE_BY_ID.minor}; for(const n in W) { const c=E.applyTemplate(T[at(n)],k), g=c.map(x=>{ const p=E.chordPcs(x).map(q=>m12(q-x.root)); return [x.root,p.includes(3)?3:p.includes(4)?4:null]; }); ok(J(g)===J(W[n]),'chords of '+n,g); }
  ok(E.applyTemplate(T[at('Neapolitan drama')],k)[1].bass===9,'the Neapolitan stands on its third'); }
{ // a chord over a bass note is that chord: G over B, never the dominant of VII
  const k={root:0,scale:E.SCALE_BY_ID.major},p=E.parseRoman('V//VII',k); ok(p.root===7&&p.bass===11&&p.target===undefined,'V//VII is G/B',p); ok(E.parseRoman('V/V',k).root===2&&E.parseRoman('V/VII',k).root===6,'applied dominants as before');
  for(const n of ['Canon','Country ballad','Country walk-up','Folk song','Three-chord country']) for(let s=1;s<=40;s++) for(const c of E.templateLike(n,k,{length:8,ending:'loop',seed:s})) ok([0,2,4,5,7,9].includes(c.root)&&(c.bass==null||[0,2,4,5,7,9,11].includes(c.bass)),n+' stays in its key',[s,c.root,c.bass]);
  { let both=0; for(const [n,want,other] of [['Country ballad',11,4],['Country walk-up',4,11]]) for(let s=1;s<=40;s++) for(const length of [4,8]) { const l=E.templateLike(n,k,{length,ending:'loop',seed:s}); ok(l.some(c=>c.bass===want),n+' Again keeps its own bass step',[s,length,l.map(c=>c.root+'/'+c.bass)]); if(l.some(c=>c.bass===other)) both++; } ok(both>0,'and may borrow the other one',both); }   // (the two share a graph; a list of typical chords was never found in an answer)
  const cb=E.applyTemplate(T[at('Country ballad')],k); ok(cb[1].root===7&&cb[1].bass===11,'Country ballad: C G/B Am F',cb[1]); }
for(const root of [4,10]) for(const scale of ['minor','major','phrygian']) T.forEach((t,i)=>{ const id=[t[0],root,scale].join(' '); S.root=root; S.scale=scale; A.ACT.tpl({dataset:{v:String(i)}});
  ok(S.prog.length===t[1].split(/\s+/).length,'as many chords as written '+id,S.prog.length); ok(S.root===root&&S.scale===scale,'key and scale stay '+id);
  S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{style:'gallop'}); S.R.bass='gen'; S.gtr={plug:'odinari',tuning:'std'}; const ev=A.buildEvents(), n=ev.gtr.filter(e=>!RH.G.isKey(e[5])); ok(n.length>8&&n.every(e=>e[2]>=28&&e[2]<=100&&e[1]>0),'the guitar plays it '+id,n.length); ok(J(ev).indexOf('null')<0||!ev.gtr.some(e=>e.slice(0,4).some(x=>typeof x!=='number'||!isFinite(x))),'whole numbers '+id);
  A.ACT.undo({dataset:{}}); });
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
