// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* Locked guitar bars and one bar rolled at a time.   node guitarlock.js */
const load=require('./page.js'), J=JSON.stringify; let pass=0, fail=0; const ok=(c,m,x)=>{ if(c) pass++; else { fail++; if(fail<20) console.log('FAIL '+m,x===undefined?'':J(x).slice(0,600)); } };
let seed=7; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }, pick=l=>l[Math.floor(rnd()*l.length)];
const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); const {RH,E}=A, G=RH.G, act=(k,d,e)=>A.ACT[k]({dataset:d||{}},e||{});
const STY=RH.GUITAR_STYLES.map(s=>s.id).filter(RH.riffOf), g=()=>A.S.R.guitar;
const song=(l,beats,meter)=>{ A.S.meter=meter||'4/4'; A.S.root=pick([4,9,2]); A.S.scale=pick(['minor','major']); const k={root:A.S.root,scale:E.SCALE_BY_ID[A.S.scale]}; A.S.prog=l.map((x,i)=>({ch:E.parseRoman(x,k),beats:Array.isArray(beats)?beats[i%beats.length]:beats,inv:'auto',oct:0,lock:false})); A.syncCur(); };
const set=o=>{ A.S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,o); }, evs=()=>A.buildEvents().gtr.map(e=>e.slice(0,6)), inBar=(l,b,B)=>l.filter(e=>e[0]>=b*B-0.02&&e[0]<(b+1)*B-0.02).map(e=>[+(e[0]-b*B).toFixed(4),e[2],e[5]]);
A.S.M.playChords=false; Object.assign(A.S.R,{bass:'with',piano:null});

// 1. a lock changes nothing by itself: every bar locked sounds, note for note, as before
for(const st of STY) for(let k=0;k<24;k++){ const m=k%4===3?'3/4':'4/4', B=m==='3/4'?3:4; song(pick([['i','VI','III','VII'],['i','i','iv','v'],['i','iv']]),pick([B,B*2,[B/2*2,B],m==='4/4'?2:3]),m); Object.assign(A.S.R,{push:pick([0,0,0.5]),swing:pick([0,0.5]),human:pick([0,0.4])}); A.S.gtr={plug:pick(['general','odin3','odinari'])};
  set({style:st,seed:1+Math.floor(rnd()*99999),amt:pick([0.1,0.4,0.6,0.9]),tech:pick(['auto','more','off']),move:pick(['auto','off']),sub:pick(['auto','auto','mixed','trip'])}); const was=evs(), n=Math.ceil(A.S.prog.reduce((a,s)=>a+s.beats,0)/B-1e-6);
  for(let b=0;b<n;b++) act('glock',{v:String(b)}); ok(Object.keys(g().locks||{}).length===n,'all locked '+st,g().locks); const now=evs(); ok(J(now)===J(was),'the same notes '+[st,m,k].join(' '),[was.filter((e,i)=>J(e)!==J(now[i])).slice(0,3),now.filter((e,i)=>J(e)!==J(was[i])).slice(0,3),g()]);
  // … and a new variation, another Simple–Busy, no moves: still the same
  g().seed+=17; g().amt=0.5; g().move='off'; g().tech='off'; g().sub='auto'; const later=evs(); ok(J(later)===J(was),'kept through every setting '+[st,m,k].join(' '),[was.filter((e,i)=>J(e)!==J(later[i])).slice(0,3),later.filter((e,i)=>J(e)!==J(was[i])).slice(0,3)]); }

// 2. one bar locked: it stays, the others are what the new variation plays without a lock
A.S.gtr={plug:'general'}; Object.assign(A.S.R,{push:0,swing:0,human:0});
let moved=0; for(const st of STY) for(let k=0;k<30;k++){ song(['i','VI','iv','v'],4); const b=k%4; set({style:st,seed:100+k,amt:pick([0.3,0.6,0.9])}); const was=evs(); act('glock',{v:String(b)}); act('groll'); const now=evs(), L=g().locks; g().locks=null; const free=evs(); g().locks=L;
  ok(J(inBar(now,b,4))===J(inBar(was,b,4)),'the locked bar stays '+[st,k],[inBar(was,b,4),inBar(now,b,4)]); for(let o=0;o<4;o++) if(o!==b){ ok(J(inBar(now,o,4))===J(inBar(free,o,4)),'the others roll freely '+[st,k,o]); if(J(inBar(now,o,4))!==J(inBar(was,o,4))) moved++; } }
ok(moved>200,'new variations are new',moved);

// 3. one bar rolled: it changes, it is locked, the rest stays
let none=0; for(const st of STY) for(let k=0;k<20;k++){ song(['i','VI','iv','v'],4); const b=k%4; set({style:st,seed:300+k,amt:0.6}); const was=evs(); act('greroll',{v:String(b)}); const now=evs(); if(!g().locks){ none++; ok(J(now)===J(was),'nothing else: nothing changed '+st); continue; }
  ok(J(Object.keys(g().locks))===J([String(b)]),'only this bar is locked',g().locks); ok(J(now)!==J(was),'a new riff '+[st,k]); for(let o=0;o<4;o++) if(o!==b) ok(J(inBar(now,o,4))===J(inBar(was,o,4)),'the rest stays '+[st,k,o]); act('greroll',{v:String(b)}); ok(Object.keys(g().locks).length===1,'and again'); }
ok(none<20,'nearly every style has another bar',none);

// 4. another style, other chords: the same strokes, on the new chords; long songs have a lock for every bar
for(let k=0;k<60;k++){ song(['i','VI','iv','v'],4); const a=pick(STY), z=pick(STY); set({style:a,seed:k+1,amt:0.6}); act('glock',{v:'1'}); const r=J(g().locks); set(Object.assign({},g(),{style:z})); ok(J(g().locks)===r,'another style keeps it'); const L=g().locks[1], riff=evs().filter(e=>e[0]>=3.98&&e[0]<7.98); ok(riff.length>0&&L.r.split(' ').length===4,'it plays '+[a,z],L);
  const t=[...new Set(riff.map(e=>Math.round((e[0]-4)*12)))].sort((p,q)=>p-q), want=[]; L.r.split(' ').forEach((b,i)=>[...b].forEach((c,j)=>{ if(!/[-.TY]/i.test(c)) want.push(i*12+j*12/b.length); })); ok(want.every(x=>t.includes(x)),'in its rhythm '+[a,z],[want,t]); }
song(Array(12).fill('i'),4); set({style:'gallop',seed:5,amt:0.6}); for(const b of ['0','8','11']) act('greroll',{v:b}); ok(J(Object.keys(g().locks))==='["0","8","11"]','twelve bars',g().locks); { const L=g().locks, w=evs(); act('groll'); const n=evs(); for(const b of [0,8,11]) ok(J(inBar(n,b,4))===J(inBar(w,b,4)),'bar '+(b+1)+' of a long song stays'); }

// 5. the page: a strip under the style's riff, not under your own; unlock, undo, all locked, the state, the meter
const html=()=>{ A.S.view='guitar'; return A.riffCard?A.riffCard():A.renderRhythm(); };
song(['i','VI','iv','v'],4); set({style:'punk',seed:3}); act('glock',{v:'2'}); act('glock',{v:'2'}); ok(!g().locks,'unlocked again'); for(let b=0;b<4;b++) act('glock',{v:String(b)}); { const s=g().seed; act('groll'); ok(g().seed===s,'every bar locked: nothing to roll'); } act('gunlock'); ok(!g().locks,'all unlocked'); act('undo'); ok(Object.keys(g().locks||{}).length===4,'undo brings them back',g());
{ const n=RH.guitarNorm(g()); ok(J(RH.guitarNorm(JSON.parse(J(g()))).locks)===J(n.locks),'saved and loaded'); }
for(const bad of [5,'x',[],{a:1},{1:null},{1:{r:5}},{1:{}},{'-1':{r:'P---'}}]) ok(RH.guitarNorm({on:true,style:'punk',locks:bad}).locks===undefined,'nonsense is left out',bad); { const n=RH.guitarNorm({on:true,style:'punk',locks:{1:{r:'<b> P--- qqqq',nt:7,s:'x'}}}).locks; ok(/^[A-Za-z.\- ]+$/.test(n[1].r)&&n[1].s===1,'a broken bar is mended',n); }
{ ok(/data-act="glock"/.test(html())&&(html().match(/data-act="greroll"/g)||[]).length===4,'the strip has every bar'); act('rfsrc',{v:'riff'}); ok(!/data-act="glock"/.test(html()),'not under your own riff'); act('rfsrc',{v:'style'}); ok(Object.keys(g().locks).length===4,'and the locks are still there'); }
{ // strict mode, as in Live
  const fs=require('fs'), M=new module.constructor(); M.filename=__dirname+'/page_strict.js'; M.paths=module.paths; const hs=fs.readFileSync(__dirname+'/page.js','utf8'), cut="  vm.runInContext(src,sandbox,{filename:'bundle.js'});"; ok(hs.includes(cut),'(the page loader is as this check expects)');
  M._compile(hs.replace(cut,"  src=\"'use strict';\\n\"+src;\n"+cut),M.filename); const B=M.exports({max:true,both:true}); B.inlets.nostate(); B.S.hintDone=true; B.ensureSections(); const k={root:4,scale:E.SCALE_BY_ID.minor}; B.S.prog=['i','VI','iv','v'].map(x=>({ch:B.E.parseRoman(x,k),beats:4,inv:'auto',oct:0,lock:false})); B.S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{style:'gallop'});
  let threw=null; for(const [n,v] of [['glock','0'],['greroll','1'],['groll'],['glock','0'],['glock','3'],['gunlock'],['greroll','2'],['idea'],['secnew']]) try{ B.ACT[n]({dataset:{v},textContent:''},{}); B.buildEvents(); }catch(e){ threw=threw||[n,String(e)]; } ok(!threw,'no click throws in strict mode',threw); }
A.S.sections[A.S.cur]&&A.syncCur(); act('secnew'); ok(!(g()&&g().locks),'a new section starts without locks'); 
{ // a bar where a chord plays a rhythm of its own. The style does not play there; the lock stored the style's bar, which nobody had heard, and showed 🔒
  const B=load({max:true,both:true}); B.inlets.nostate(); B.S.hintDone=true; B.ensureSections(); const k={root:4,scale:B.E.SCALE_BY_ID.minor}, a2=(n,v)=>B.ACT[n]({dataset:{v},textContent:''},{}); B.S.root=4; B.S.scale='minor';
  B.S.prog=['i','bVI','bIII','bVII'].map(x=>({ch:B.E.parseRoman(x,k),beats:4,inv:'auto',oct:0,lock:false})); B.S.prog[1].rh='offbeat'; B.S.prog[2].beats=2; B.S.prog.splice(3,0,{ch:B.E.parseRoman('iv',k),beats:2,inv:'auto',oct:0,lock:false,rh:'eighths'}); B.S.R.guitar=Object.assign({},B.RH.GUITAR_DEFAULTS,{on:true,style:'rock8',seed:7}); B.syncCur(); B.S.view='guitar';
  a2('glock','1'); ok(!(B.S.R.guitar.locks||{})[1]&&/rhythm of its own/.test(B.status.text),'a bar with a chord of its own rhythm is not locked, and the page says why',[B.S.R.guitar.locks,B.status.text]); a2('greroll','1'); ok(!(B.S.R.guitar.locks||{})[1],'nor rolled'); a2('greroll','2'); ok(!(B.S.R.guitar.locks||{})[2],'nor a bar where it holds half');
  a2('glock','0'); a2('greroll','3'); ok(B.S.R.guitar.locks&&B.S.R.guitar.locks[0]&&B.S.R.guitar.locks[3],'the other bars lock and roll as ever',B.S.R.guitar.locks); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
