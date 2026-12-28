// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* Loose, Tight and Dead for each muted note of a riff of your own.   node palmstep.js */
const load=require('./page.js'), J=JSON.stringify; let pass=0, fail=0; const ok=(c,m,x)=>{ if(c) pass++; else { fail++; if(fail<25) console.log('FAIL '+m,x===undefined?'':J(x).slice(0,500)); } };
let seed=9; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }, pick=l=>l[Math.floor(rnd()*l.length)];
const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); const {RH,E}=A, G=RH.G, act=(k,d,e)=>A.ACT[k]({dataset:d||{},textContent:''},e||{}), P=RH.RIFF_PALM, g=()=>A.S.R.guitar;
const song=(l,meter)=>{ A.S.meter=meter||'4/4'; A.S.root=4; A.S.scale='minor'; const k={root:4,scale:E.SCALE_BY_ID.minor}; A.S.prog=l.map(x=>({ch:E.parseRoman(x,k),beats:meter==='3/4'?3:4,inv:'auto',oct:0,lock:false})); A.syncCur(); };
const riff=(bars,o)=>{ A.S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{src:'riff',seed:3},o,{riff:{from:(o&&o.from)||'chug8',bars:[].concat(bars),nt:o&&o.nt}}); }, evs=()=>A.buildEvents().gtr.map(e=>e.slice(0,6)), arts=()=>A.buildEvents().gtr.filter(e=>G.isTag(e[5])).sort((a,b)=>a[0]-b[0]).map(e=>G.untag(e[5]).art);
A.S.M.playChords=false; Object.assign(A.S.R,{bass:'with',piano:null,push:0,swing:0,human:0});
const LET=Object.keys(P), low=c=>c.toLowerCase(), swap=(bar,mu)=>[...bar].map(c=>{ const k=LET.find(x=>P[x][0]===c.toUpperCase()&&P[x][1]===mu); return k?(c===c.toUpperCase()?k:low(k)):c; }).join('');
ok(LET.length===6&&new Set(LET.concat(LET.map(low))).size===12,'six kinds, each with an accent');

// 1. the same sound as the menu gives, and the menu no longer matters
const STY=RH.GUITAR_STYLES.map(s=>s.id).filter(RH.riffOf);
for(const plug of ['general','odin3','odinari']) for(const mu of ['pm','pmc','dead']) for(let k=0;k<60;k++) { const meter=k%4?'4/4':'3/4', B=meter==='3/4'?3:4; song(pick([['i','VI'],['i','iv','v'],['i']]),meter); A.S.gtr={plug,str:pick(['auto','chords','single','off']),pow:pick(['auto','key','strings'])}; Object.assign(A.S.R,{push:pick([0,0.5]),swing:pick([0,0.6]),human:pick([0,0.4])});
  const bar=Array.from({length:B},()=>pick(['C-c-','Cccc','C-cc','Ccc','M-m-','M-C-','P---','P-c-','R-c-','C---','X-c-','.-C-','M--m'])).join(' '), nt=Array.from(bar.split(' '),b=>[...b].map(()=>pick(['0','0','0','2'])).join('')).join(' '), o={from:pick(STY),nt:[nt],shape:pick(['auto','auto','third','boogie','full'])};
  riff(bar,Object.assign({mute:mu},o)); const want=J(evs()); for(const menu of ['auto','pm','pmc','dead']) { riff(swap(bar,mu),Object.assign({mute:menu},o)); ok(J(evs())===want,'as the menu would '+[plug,mu,menu,bar,o.from,o.shape]); } }
Object.assign(A.S.R,{push:0,swing:0,human:0}); A.S.gtr={plug:'general'};

// 2. mixed in one bar, note for note; plain Muted still follows the menu
song(['i']); riff('A-æ- o-c- Q--- ØnnN',{mute:'auto'}); { const a=arts(); ok(J([...a.slice(0,4)])==='["pm","pmc","dead","pm"]','loose, tight, dead, menu',a); ok(a.includes('pmc')&&a.includes('dead'),'chords too'); const w=J(evs()); g().mute='pmc'; const b=arts(); ok(b[3]==='pmc'&&b[0]==='pm'&&b[2]==='dead','only the plain one follows',b); ok(J(evs())!==w,'heard'); }
{ riff('A--- a--- Æ--- æ---'); const v=A.buildEvents().gtr.filter(e=>G.isTag(e[5])).sort((a,b)=>a[0]-b[0]).map(e=>e[3]); ok(v[0]>v[1]&&v[2]>v[3],'accents',v); }
// Odin: soft notes, each mute its own strength
for(const plug of ['odin3','odinari']) { A.S.gtr={plug}; riff('Aaaa Ææææ Oooo P---',{pick:'alt'}); const n=A.buildEvents().gtr.filter(e=>G.isTag(e[5])).sort((a,b)=>a[0]-b[0]), out=G.render(A.buildEvents().gtr,G.plug(A.S.gtr),120,4).filter(e=>!G.isKey(e[5])).sort((a,b)=>a[0]-b[0]), m=(a,z)=>{ const l=out.filter(e=>e[0]>=a-0.02&&e[0]<z-0.02).map(e=>e[3]); return l.reduce((x,y)=>x+y,0)/l.length; }; ok(m(0,1)>m(1,2)&&m(1,2)>m(2,3)&&m(0,1)<45,'loose, tight, dead by strength '+plug,[m(0,1),m(1,2),m(2,3)]); }
A.S.gtr={plug:'general'};

// 3. the grid: paint, accent, note, triplet, copy, save, undo, strict mode
const html=()=>{ A.S.view='guitar'; return A.riffCard?A.riffCard():A.renderRhythm(); }, at=(b,i)=>RH.riffBeats(g().riff.bars[0],4)[b][i], cell=(b,i,e)=>act('rfcell',{b:String(b),i:String(i)},e);
song(['i','VI']); riff(['P--- C-c- P--- M---','P--- ---- ---- ----']); act('rfbar',{v:'0'}); act('rfbrush',{v:'P'}); ok(!/data-act="rfmute"/.test(html()),'no row for other brushes');
for(const br of ['C','M']) for(const mu of ['pm','pmc','dead']) { act('rfbrush',{v:br}); act('rfmute',{v:mu}); ok((html().match(/data-act="rfmute"/g)||[]).length===4,'the row'); cell(1,0); const c=at(1,0), q=P[c.toUpperCase()]; ok(q&&q[0]===br&&q[1]===mu,'painted '+[br,mu],c); cell(1,0); ok(at(1,0)!==c&&at(1,0).toUpperCase()===c.toUpperCase(),'a second click accents',at(1,0)); ok(new RegExp({pm:'loose',pmc:'tight',dead:'dead'}[mu]).test(html()),'named'); ok(RH.riffPitched(c)&&RH.riffKind(c)===br,'its number and colour'); }
act('rfmute',{v:''}); act('rfbrush',{v:'C'}); cell(1,0); ok(/^[Cc]$/.test(at(1,0)),'back to the menu',at(1,0)); act('rfmute',{v:'pmc'}); cell(1,0); act('rfnote',{b:'1',i:'0'}); ok(/[1-9]/.test((g().riff.nt||[''])[0]),'it moves up the key',g().riff);
{ const c=at(1,0); act('rftrip',{b:'1'}); ok(at(1,0)===c&&RH.riffBeats(g().riff.bars[0],4)[1].length===3,'as a triplet'); act('rfdup',{v:'all'}); ok(g().riff.bars.every(b=>b===g().riff.bars[0]),'copied'); const n=RH.riffNorm(JSON.parse(J(g().riff))); ok(J(n)===J(RH.riffNorm(g().riff))&&n.bars[0].includes(c),'saved and loaded',n); act('undo'); ok(g().riff.bars[1]!==g().riff.bars[0],'undo'); }
{ const fs=require('fs'), M=new module.constructor(); M.filename=__dirname+'/page_strict.js'; M.paths=module.paths; const hs=fs.readFileSync(__dirname+'/page.js','utf8'), cut="  vm.runInContext(src,sandbox,{filename:'bundle.js'});"; ok(hs.includes(cut),'(the page loader is as this check expects)'); M._compile(hs.replace(cut,"  src=\"'use strict';\\n\"+src;\n"+cut),M.filename); const B=M.exports({max:true,both:true}); B.inlets.nostate(); B.S.hintDone=true; B.ensureSections(); B.S.prog=['i','VI'].map(x=>({ch:B.E.parseRoman(x,{root:4,scale:B.E.SCALE_BY_ID.minor}),beats:4,inv:'auto',oct:0,lock:false})); B.S.R.guitar=Object.assign({},B.RH.GUITAR_DEFAULTS,{style:'chug8'});
  let threw=null; for(const [n,d] of [['rfsrc',{v:'riff'}],['rfbrush',{v:'C'}],['rfmute',{v:'pmc'}],['rfcell',{b:'0',i:'1'}],['rfbrush',{v:'M'}],['rfmute',{v:'dead'}],['rfcell',{b:'1',i:'0'}],['rfcell',{b:'1',i:'0'}]]) try{ B.ACT[n]({dataset:d,textContent:''},{}); B.buildEvents(); }catch(e){ threw=threw||[n,String(e)]; } ok(!threw,'no click throws in strict mode',threw); }
// 4. the bass hears a muted note as a muted note
{ const hear=b=>{ const l=[]; song(['i']); riff(b); RH.rhythmEvents(A.SP(),A.progVoicings(),Object.assign({},A.S.R,{_riff:l}),120,100,1); return l.map(h=>[h.c,h.kind]); }; ok(J(hear('A-æ- O--- Q--- N---'))==='[["C","pm"],["C","pmc"],["C","dead"],["M","pm"],["M","pmc"]]','the bass hears them',hear('A-æ- O--- Q--- N---')); }
{ // the letters in a locked bar of a style (only a damaged song can hold them there). N was taken for the engine's own stroke of a fill run and played an open chord
  song(['i','VI']); A.S.gtr={plug:'general'}; A.S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{on:true,style:'rock8',seed:3,locks:{0:{r:'N--- Ø--- Æ--- o---',s:3}}}); A.syncCur(); const l=A.buildEvents().gtr.filter(e=>G.isTag(e[5])&&e[0]<4).sort((a,b)=>a[0]-b[0]), at=t=>[...new Set(l.filter(e=>Math.abs(e[0]-t)<0.05).map(e=>G.untag(e[5]).art))].join();
  ok(at(0)==='pmc'&&at(1)==='dead'&&at(2)==='pmc'&&at(3)==='dead','in a locked bar they are the same mutes',[at(0),at(1),at(2),at(3)]);
  // Æ and Ø come back from a saved song as they went in
  const st=JSON.parse(J(A.S)); st.R.guitar={on:true,src:'riff',riff:{from:'rock8',bars:['Æ-ø- Ø-æ- A-q- N-o-']}}; st.sections[st.cur].R.guitar=st.R.guitar; const B=load({max:true,both:true}); B.inlets.nostate(); ok(B.loadState(J(st))&&B.S.R.guitar.riff.bars[0]==='Æ-ø- Ø-æ- A-q- N-o-','saved and loaded',B.S.R.guitar&&B.S.R.guitar.riff); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
