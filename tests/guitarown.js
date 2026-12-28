// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* Your own guitar riff: tremolo (one note, a power chord, muted), notes from 7 steps down to 12 up and half tones, slides, hammer-ons and pull-offs from the note before.
   node guitarown.js */
const load=require('./page.js'), J=JSON.stringify; let pass=0, fail=0; const ok=(c,m,x)=>{ if(c) pass++; else { fail++; if(fail<20) console.log('FAIL '+m,x===undefined?'':J(x).slice(0,500)); } };
let seed=11; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }, pick=l=>l[Math.floor(rnd()*l.length)], near=(a,b,e)=>Math.abs(a-b)<(e||1e-6), m12=x=>((x%12)+12)%12;
const mk=()=>{ const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); return A; }, A=mk(), {RH,E}=A, G=RH.G;
const song=(l,beats,root,scale)=>{ A.S.root=root==null?4:root; A.S.scale=scale||'minor'; A.S.prog=l.map(x=>({ch:E.parseRoman(x,{root:A.S.root,scale:E.SCALE_BY_ID[A.S.scale]}),beats,inv:'auto',oct:0,lock:false})); A.syncCur(); };
const riff=(bars,nt,o)=>{ A.S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{src:'riff',strum:0,gate:0.85,accent:0.6,shape:'power',ped:'chord'},o,{riff:Object.assign({from:(o&&o.from)||'rock8',bars},nt?{nt,wide:1}:null)}); return A.buildEvents(); };
const notes=ev=>ev.gtr.filter(e=>G.isTag(e[5])).sort((a,b)=>a[0]-b[0]||a[2]-b[2]).map(e=>Object.assign({t:e[0],d:e[1],p:e[2],v:e[3]},G.untag(e[5]))), sent=()=>A.playEvents(A.buildEvents()).filter(e=>e[4]!==2);
const tempo=b=>{ A.inlets.tempo(b); A.flush(); }; A.S.meter='4/4'; Object.assign(A.S.R,{push:0,swing:0,human:0,bass:'with',piano:null}); A.S.M.playChords=false;

// 1. tremolo
for(const plug of ['general','odin3','odinari']) for(const bpm of [80,120,180]) for(const c of 'IYBVW'){ tempo(bpm); song(['i'],4); A.S.gtr={plug}; const id=[plug,bpm,c].join(' '), n=notes(riff([c+'--- ---- ---- ----'])), two=/[BW]/.test(c), palm=/[VW]/.test(c), key=plug!=='general'&&!palm, step=plug==='general'&&bpm<100?0.125:0.25, w=two?2:1;
  ok(n.length===(key?w:4/step*w),'how many '+id,n.length); ok(n.every(x=>x.p===40||two&&x.p===47)&&(!two||n.filter(x=>x.p===47).length===n.length/2),'which notes '+id,n.slice(0,3)); ok(n.every(x=>x.art===(key?'trem':palm?'pm':'open')),'how '+id,n[0]);
  if(key) ok(n.every(x=>x.d>3.8),'held '+id,n[0]); else ok(n.every(x=>near(x.t/step,Math.round(x.t/step))&&x.d<=step),'even strokes '+id,n.slice(0,3));
  if(palm&&plug!=='general'){ const l=sent().filter(e=>!(e[5]>=8192)); ok(l.length===(two&&plug==='odinari'?n.length/2:n.length)&&l.every(e=>e[3]<=32),'soft notes are what mutes Odin '+id,l.slice(0,3)); ok(!sent().some(e=>e[2]===20||e[2]===12&&plug==='odinari'),'no tremolo key '+id); } }
tempo(120); song(['i'],4); A.S.gtr={plug:'odinari'}; { const a=notes(riff(['T--- ---- ---- ----'])), b=notes(riff(['Y--- ---- ---- ----'])); const f=l=>J(l.map(x=>Object.assign({},x,{dir:0}))); ok(f(a)===f(b),'the tremolo of the styles is what it was: one note'); }
song(['i','iv'],2); { const n=notes(riff(['B--- ---- ---- ----'])); ok(n.length===4&&n[2].t===2&&m12(n[2].p)===9,'a tremolo goes on over a chord change, on the new chord',n); }
for(const shape of ['full','octave','single']){ song(['i','VI'],4); const n=notes(riff(['B--- ---- ---- ----'],null,{shape})); ok(n.filter(x=>x.t===0).length===2&&[7,12].includes(n[1].p-n[0].p),'a power chord (or the octave) of any shape '+shape,n); }

{ // the plugin's own muted tremolo, and one held note for a tremolo painted on step after step
  song(['i'],4); for(const c of 'EF'){ const two=c==='F', w=two?2:1; A.S.gtr={plug:'odinari'}; const n=notes(riff([c+'--- ---- ---- ----'])), l=sent(); ok(n.length===w&&n.every(x=>x.art==='tremm'&&x.d>3.8),'Odin x Ari '+c,n); ok(l.filter(e=>e[5]===8192).map(e=>e[2]).join()==='12'&&l.some(e=>e[2]===52)&&(!two||l.some(e=>e[2]===59)),'its key, held '+c,l);
    for(const plug of ['general','odin3']){ A.S.gtr={plug}; const a=notes(riff([c+'--- ---- ---- ----'])), b=notes(riff([(two?'W':'V')+'--- ---- ---- ----'])); ok(J(a)===J(b)&&a.length===16*w,'elsewhere: strokes '+plug,a.slice(0,2)); } }
  A.S.gtr={plug:'odinari'}; for(const c of 'IBEF'){ const a=notes(riff([c.repeat(4)+' '+c.repeat(4)+' .... ....'])), b=notes(riff([c+'--- ---- .... ....'])); ok(J(a)===J(b),'dragged is held '+c,a);
    riff([c+'--- '+c+'-.. '+c+'--- ....'],['0000 2000 2000 0000']); const l=sent(), key=l.filter(e=>e[5]===8192), m=l.filter(e=>!(e[5]>=8192)); ok(key.every((e,i)=>!i||e[0]>=key[i-1][0]+key[i-1][1]-1e-6),'the key is let go first '+c,key); const lows=m.filter(e=>[52,55].includes(e[2])); ok(lows.every((e,i)=>!i||e[2]!==lows[i-1][2]||key.some(k=>k[0]>lows[i-1][0]+1e-6&&k[0]<e[0])),'the same note again gets its key again '+c,[key,m]); }
  song(['i','i'],2); riff(['E--- ---- ---- ----']); const l=sent(); ok(l.filter(e=>e[5]===8192&&e[2]===12).length===2,'also when a new chord has the same note',l); }

{ // the Tremolo style too (it was silent there): only its key is new, every note stays what it was, and only in Odin x Ari
  let more=0; for(const plug of ['general','odin3','odinari']) for(const bpm of [80,140]) for(const push of [0,0.25]) for(let sd=1;sd<=25;sd++){ tempo(bpm); song(pick([['i','i'],['i','bVI'],['i','iv','i','v']]),pick([2,4]),pick([4,9,2])); A.S.gtr={plug}; A.S.R.push=push; const P=G.PLUGS.find(x=>x.id==='odinari');
    A.S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{style:'trem',seed:sd,amt:0.6}); const now=sent(); P.again=false; const old=sent(); P.again=true; const id=[plug,bpm,push,sd].join(' '), nt=l=>l.filter(e=>!(e[5]>=8192)), k=l=>l.filter(e=>e[5]===8192&&e[2]===20);
    if(plug!=='odinari'){ ok(J(now)===J(old),'unchanged '+id); continue; }
    ok(nt(now).length===nt(old).length&&nt(now).every((e,i)=>e[2]===nt(old)[i][2]&&e[3]===nt(old)[i][3]&&Math.abs(e[0]-nt(old)[i][0])<0.05),'the same notes '+id); more+=k(now).length-k(old).length;
    const m=nt(now); m.forEach((e,i)=>{ if(i&&m[i-1][2]===e[2]&&G.untag(e[5]).art==='trem') ok(k(now).some(q=>q[0]>m[i-1][0]&&q[0]<e[0]&&q[0]+q[1]>e[0]),'its key goes down before every repeated note '+id,[m[i-1],e]); }); }
  ok(more>20,'keys pressed again',more); A.S.R.push=0; tempo(120); }

// 2. the notes: the right pitch, in its octave as far as the guitar goes, a sharp one half tone more
const pcs=['4','9','2','7'].map(Number);
for(const root of pcs) for(const pos of ['auto','high']) for(const kind of ['R','P','C','Y','V','B','S','Z']) for(let m=-7;m<=12;m++) for(const sh of [0,0.5]){ A.S.gtr={plug:'general'}; song(['i'],4,root); const home=notes(riff([kind+'--- ---- ---- ----'],null,{pos}))[0], o0=RH.riffNorm(A.S.R.guitar.riff); A.S.R.guitar.riff=RH.riffNoteSet(o0,0,0,0,m+sh); const q=notes(A.buildEvents()), id=[root,pos,kind,m,sh].join(' ');
  const S=E.scalePcs({root,scale:E.SCALE_BY_ID.minor}), base=kind==='S'?notes(riff(['R--- ---- ---- ----'],null,{pos}))[0].p:home.p; let p=base,k=Math.abs(m); while(k){ p+=m<0?-1:1; if(S.includes(m12(p))) k--; } p+=sh?1:0; const main=kind==='S'?q[q.length-1]:q[0]; ok(m12(main.p)===m12(p),'the right note '+id,[main,p]);
  if(kind!=='S'&&p>=40&&p<=76) ok(main.p===p,'in its octave '+id,[main.p,p]); ok(q.every(x=>x.p>=40&&x.p<=88),'on the guitar '+id,q); if((kind==='P'||kind==='B')&&main.p<=74) ok(q.filter(x=>x.t<0.01).length>=2&&q[1].p-q[0].p===7,'moves as a power chord '+id,q.slice(0,3)); }

// 3. from the note before: one string, grown out of it, up is hammered and down is pulled
const N=(a,b)=>[a+' '+b+' 0000 0000'];
for(const plug of ['general','odin3','odinari']){ A.S.gtr={plug}; song(['i'],4,9);
  for(const [c,from,to,art] of [['G',0,2,'hammer'],['G',1,3,'slide'],['G',3,1,'slide'],['G',2,0,'pull'],['J',0,2,'hammer'],['J',0,4,'hammer'],['J',3,1,'pull'],['L',4,2,'pull'],['L',1,2,'hammer'],['G',2,6,'slide']]){ const s=x=>x<0?'?':String(x), n=notes(riff(['R--- '+c+'--- .... ....'],N(s(from)+'000',s(to)+'000'))), id=[plug,c,from,to].join(' ');
    ok(n.length===2,'two notes, picked once '+id,n); const [a,b]=n; if(b){ ok(near(b.t,1)&&b.str===a.str,'on time, on one string '+id,n); if(!(c==='G'&&art!=='slide')) ok(b.art===art,'how '+id,n); else ok(['slide',art].includes(b.art),'an open string is hammered or pulled '+id,n); ok(near(a.t+a.d,1.06,1e-4),'they overlap by 30 ms '+id,n); }
    if(plug!=='general'){ const l=sent(), k=l.filter(e=>e[5]===8192).map(e=>e[2]); ok(k.includes({hammer:13,pull:14,slide:18}[b.art]),'its key '+id,k); if(plug==='odin3'&&b.art==='slide') ok(!l.some(e=>e[5]===8193),'a slide in Odin III picks its own string '+id,l); } }
  { const n=notes(riff(['R-.. G--- .... ....'],N('1000','3000'))); ok(n.length===3&&n[1].p===n[0].p&&n[1].art==='open'&&n[2].art==='slide'&&n[2].t-n[1].t<0.2,'after a rest the note before is picked again, briefly',n); }
  { const n=notes(riff(['C--- G--- .... ....'],N('1000','3000'))); ok(n.length===3&&n[1].p===n[0].p&&n[1].art==='open'&&n[2].art==='slide','after a muted note too',n); }
  { const n=notes(riff(['R--- J--- .... ....'])), o=notes(riff(['R--- U--- .... ....'])); ok(J(n)===J(o),'the same note before: a neighbour in the key',[n,o]); }
  { const n=notes(riff(['R--- J--- .... ....'],N('b000','C000'))); ok(n.length===2&&n[1].art==='open','too far for a hand: picked',n); }
  { const n=notes(riff(['R-J- L-J- L--- ....'],['0020 0020 0000 0000'])); ok(n.length===5&&n.map(x=>x.art).join()==='open,hammer,pull,hammer,pull'&&new Set(n.map(x=>x.str)).size===1,'a trill on one pick',n); }
  song(['i','iv'],4,9); { const n=notes(riff(['.... .... .... R---','G--- .... .... ....'],['0000 0000 0000 1000','1000 0000 0000 0000'])); ok(n.length===2&&n[1].art==='slide'&&near(n[1].t,4)&&n[0].t+n[0].d>4,'over a chord change',n);
    A.S.R.push=0.5; const q=notes(A.buildEvents()); ok(q.length===3&&q[2].art==='slide'&&q[1].t<4,'with Push it is picked again',q); A.S.R.push=0; } }

// 4. the bass and whoever reads the riff get the letters they know
A.S.gtr={plug:'odinari'}; song(['i'],4,9); { const q=riff(['B--- V--- R-G- J-L-'],['0000 0000 1030 5030']).riff; ok(q.map(h=>h.c).join('')==='TYRSUD','letters',q.map(h=>h.c)); ok(q[0].kind==='trem'&&q[1].kind==='trem','both are tremolo'); ok(q.slice(3).every(h=>h.to===h.base&&h.p===h.to),'the line is where they arrive',q.slice(3)); }
{ A.S.R.bass='gen'; A.S.R.bassGen=Object.assign({},RH.BASS_DEFAULTS,{kind:'player',play:'lock',feel:'auto',follow:true}); const ev=riff(['B--- V--- R-G- J-L-'],['0000 0000 1030 5030']); ok(ev.back.concat(ev.gtr).some(e=>e[4]===2),'the bass player plays along'); A.S.R.bass='with'; }

// 5. anything you can paint, in any song
const K='PpCcMmRrHhTYXxSsUuDdZzBIVWEFGgJjLl---..', NT='gfedcba0123456789ABCnmlkjihqrstuvwxyzDEF000000'; let many=0;
for(let z=0;z<1500;z++){ const meter=pick(['4/4','3/4']), B=meter==='4/4'?4:3; A.S.meter=meter; tempo(pick([60,97,120,200])); song(pick([['i','bVI','iv','v'],['i'],['i','bVII','bVI','v','iv']]),pick([B,B/2,2*B,1]),pick([4,9,2,6,0]),pick(['minor','major','phrygian','minpent'].filter(x=>E.SCALE_BY_ID[x]))); const plug=pick(['general','odin3','odinari']); A.S.gtr={plug,tuning:pick(G.TUNINGS)[0]}; Object.assign(A.S.R,{push:pick([0,0,0.25,0.5]),swing:pick([0,0.5]),human:pick([0,0.5])});
  const n=pick([1,2,4]), bars=[], nt=[]; for(let b=0;b<n;b++){ const w=Array.from({length:B},()=>pick([4,4,4,3])); bars.push(w.map(x=>Array.from({length:x},()=>pick([...K])).join('')).join(' ')); nt.push(w.map(x=>Array.from({length:x},()=>pick([...NT])).join('')).join(' ')); }
  const ev=riff(bars,nt,{from:pick(['rock8','gallop','chug8','funk16','ballad']),shape:pick(['auto','full','octave','single']),pos:pick(['auto','high','low']),mute:pick(['auto','pm','pmc','dead'])}), l=notes(ev), id=J([z,meter,plug,A.S.R.push,bars,nt]);  many+=l.length;
  ok(l.every(x=>[x.t,x.d,x.p,x.v].every(Number.isFinite)&&x.d>0&&x.p>=Math.min(33,...G.DEEP(A.S.gtr.tuning))&&x.p<=88&&x.v>0&&x.v<128&&x.t>-0.6&&x.t<ev.total+0.01),'real notes '+id,l.find(x=>!(x.p>=Math.min(33,...G.DEEP(A.S.gtr.tuning))&&x.p<=88)||!(x.d>0)));
  const last={}; let bad=null; l.forEach(x=>{ const q=last[x.str]; if(q&&q.t+q.d>x.t+(/slide|hammer|pull/.test(x.art)&&q.p!==x.p?0.11:0.001)) bad=[q,x]; last[x.str]=x; }); ok(!bad,'a string sounds one note at a time '+id,bad);
  l.forEach(x=>{ if(/slide|hammer|pull/.test(x.art)&&!A.S.R.push){ const q=l.filter(y=>y.str===x.str&&y.t<x.t-1e-6).pop(); ok(q&&q.p!==x.p&&Math.abs(q.p-x.p)<=12&&q.t+q.d>x.t&&(x.art==='pull'?q.p>x.p:x.art==='hammer'?q.p<x.p:true),'grows out of a note '+id,[q,x]); } });
  const s=sent(); ok(s.every(e=>Number.isFinite(e[0])&&e[1]>0&&e[2]>=0&&e[2]<128),'what is sent '+id); ok(ev.riff.every(h=>'PMCRHXTYSUDZ'.includes(h.c)&&Number.isFinite(h.base)&&Number.isFinite(h.step)),'the riff as data '+id);
  const q=A.GUITAR().riff; ok(J(RH.riffNorm(q))===J(q),'clean data '+id); if(z%10===0){ const C=mk(); tempo(120); ok(C.loadState(J(A.S))&&J(C.GUITAR().riff)===J(q),'saved with the Set '+id); } }
A.S.meter='4/4'; tempo(120); Object.assign(A.S.R,{push:0,swing:0,human:0});

// 6. the page
{ song(['i'],4,9); A.S.gtr={plug:'odinari'}; riff(['R--- .... .... ....']); A.S.view='guitar'; const act=(k,d,e)=>A.ACT[k]({dataset:d||{}},e||{}), R=()=>A.GUITAR().riff, html=()=>A.riffCard?A.riffCard():A.renderRhythm();
  const paint=(brush,b)=>{ act('rfbrush',{v:brush}); act('rfcell',{b:String(b),i:'0'}); return R().bars[0].split(' ')[b][0]; };
  ok(paint('T',1)==='I','tremolo: one note'); ok(/data-act="rfpalm"/.test(html())&&/data-act="rftwo"/.test(html()),'its choices are there with the brush'); act('rfpalm',{v:'own'}); ok(paint('T',1)==='E','muted'); act('rfpalm',{v:'strokes'}); ok(paint('T',1)==='V','muted strokes'); act('rftwo',{v:'1'}); ok(paint('T',1)==='W','a muted power chord'); act('rfpalm',{v:'own'}); ok(paint('T',1)==='F','the plugin\'s own'); act('rfpalm',{v:''}); ok(paint('T',1)==='B','a power chord'); const h=J(R()); act('rfcell',{b:'1',i:'0'}); ok(J(R())===h,'a tremolo has no accent');
  ok(paint('S',2)==='g'&&paint('U',2)==='j'&&paint('D',2)==='l','techniques from the note before'); act('rfcell',{b:'2',i:'0'}); ok(R().bars[0].split(' ')[2][0]==='L','clicked again: accented'); ok(!/data-act="rfpalm"/.test(html()),'the tremolo choices are gone with the brush');
  const at=()=>RH.riffNoteAt(R(),0,0,0), num=(v,e)=>{ act('rfpitch',{v}); act('rfnote',{b:'0',i:'0'},e); return at(); };
  ok(num('+')===1&&num('+')===2&&num('-')===1&&num('+',{shiftKey:true})===0,'steps'); ok(num('8')===7&&num('-8')===0&&num('-8')===-7&&num('-8')===-7,'octaves, and a stop at the end'); ok(num('0')===0&&num('#')===0.5&&/0♯/.test(html())&&num('+')===1.5&&num('#')===1,'a half tone'); ok(num('8')===8&&/\+8</.test(html()),'its number is shown'); for(let i=0;i<9;i++) num('+'); ok(at()===12,'twelve at most',at());
  A.ACT.undo({dataset:{}}); ok(at()===11,'undo',at()); }
console.log(many+' notes'); { // more cases
  // the page runs in strict mode in Live (the test page does not): a click on a number under a note threw "b is not defined"
  const fs=require('fs'), M=new module.constructor(); M.filename=__dirname+'/page_strict.js'; M.paths=module.paths; const hs=fs.readFileSync(__dirname+'/page.js','utf8'), cut="  vm.runInContext(src,sandbox,{filename:'bundle.js'});"; ok(hs.includes(cut),'(the page loader is as this check expects)');
  M._compile(hs.replace(cut,"  src=\"'use strict';\\n\"+src;\n"+cut),M.filename); const B=M.exports({max:true,both:true}); B.inlets.nostate(); B.S.hintDone=true; B.ensureSections(); const act=(n,d,e)=>B.ACT[n]({dataset:d||{},textContent:''},e);
  B.S.root=4; B.S.scale='minor'; B.S.prog=['iv','i'].map(x=>({ch:B.E.parseRoman(x,{root:4,scale:B.E.SCALE_BY_ID.minor}),beats:4,inv:'auto',oct:0,lock:false})); B.S.gtr={plug:'general',tuning:'std'}; Object.assign(B.S.R,{push:0,swing:0,human:0}); B.S.R.guitar=Object.assign({},B.RH.GUITAR_DEFAULTS,{on:true,src:'riff',shape:'power',ped:'chord',riff:{from:'rock8',bars:['R--- R--- R--- R---'],nt:['b000 0000 0000 0000']}}); B.syncCur(); B.S.view='guitar';
  const low=()=>B.buildEvents().gtr.filter(e=>B.RH.G.isTag(e[5])).sort((a,b)=>a[0]-b[0])[0][2], was=low(); let threw=null;
  for(const [n,d,e] of [['rfpitch',{v:'+'}],['rfnote',{b:'1',i:'0'}],['rfnote',{b:'1',i:'0'},{shiftKey:true}],['rfpitch',{v:'8'}],['rfnote',{b:'2',i:'0'}],['rfpitch',{v:'#'}],['rfnote',{b:'2',i:'0'}],['rfbrush',{v:'T'}],['rftwo',{v:'1'}],['rfpalm',{v:'own'}],['rfcell',{b:'3',i:'0'}],['rfbrush',{v:'S'}],['rfcell',{b:'3',i:'2'}]]) try{ act(n,d,e); if(n==='rfnote'&&d.b==='1'&&!e){ ok(/where they have room/.test(B.status.text),'the first number set by hand moves the other notes: the page says so',B.status.text); ok(low()===was-12,'(the note two steps down now sounds there, on the string below)',[was,low()]); } }catch(x){ threw=n+': '+x.message; break; }
  ok(!threw,'no click on the riff card throws in strict mode',threw);
 const q=B.S.R.guitar.riff; ok(q.wide===1&&B.RH.riffStep(q.nt[0].split(' ')[2][0])===7.5&&/^F/.test(q.bars[0].split(' ')[3]),'and they wrote what they say',q);
  { B.S.R.guitar.riff={from:'rock8',bars:['R--- s--- R--- R---']}; B.syncCur(); act('rfbrush',{v:'S'}); act('rfcell',{b:'1',i:'0'}); ok(B.RH.riffBeats(B.S.R.guitar.riff.bars[0],4)[1]==='S---','a click with the Slide brush on a style\'s slide accents it and leaves it what it is',B.S.R.guitar.riff.bars); B.S.R.guitar.riff={from:'rock8',bars:['R--- R--- R--- R---'],nt:['b000 0000 0000 0000']}; B.syncCur(); }
  // a slide of a style kind on the thinnest string near the nut (only a note set by hand gets there): it started below the open string
  let off=0, n=0; for(const [rom,m] of [['v','F'],['VI','E'],['v','D'],['VI','C']]) for(const c of 'SsDU') { tempo(100); song([rom],4,2,'phrygian'); A.S.gtr={plug:'general',tuning:'std'}; const l=notes(riff(['R--- '+c+'--- R--- '+c+'---'],['0000 '+m+'000 0000 '+m+'000'],{shape:'open'})), open=G.OPEN('std'); l.forEach(e=>{ if(e.str>0){ n++; if(e.p-open[6-e.str]<0) off++; } }); }
  ok(n>60&&!off,'no note below its open string',[off,n]);
}
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
