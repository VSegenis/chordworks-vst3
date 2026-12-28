// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* the guitar as a part of its own: gtr and back are the chord list taken apart, nothing lost, nothing twice, nothing in the wrong one */
const load=require('./page.js'), J=JSON.stringify; let pass=0, fail=0; const ok=(c,m,x)=>{ if(c) pass++; else { fail++; if(fail<20) console.log('FAIL '+m+(x!==undefined?' '+J(x).slice(0,240):'')); } };
const A=load({max:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); const {RH,E}=A, G=RH.G, key=l=>l.map(J).sort().join();
const prog=(root,sc,l)=>l.map(x=>({ch:E.parseRoman(x,{root,scale:E.SCALE_BY_ID[sc]}),beats:4,inv:'auto',oct:0,lock:false}));
const check=(ev,id)=>{ ok(ev.gtr.every(e=>G.isTag(e[5])&&!e[4]),'only guitar in gtr '+id); ok(!ev.back.some(e=>G.isTag(e[5])),'no guitar in back '+id); ok(key(ev.gtr.concat(ev.back))===key(ev.chords),'nothing lost '+id); ok([ev.gtr,ev.back].every(l=>l.every((e,i)=>!i||e[0]>=l[i-1][0])),'in time '+id); };
for(const st of [null].concat(RH.GUITAR_STYLES.map(s=>s.id))) for(const bass of ['with','gen','root5']) for(const split of [false,true]) for(const plug of ['general','odinari']) for(const meter of ['4/4','6/8']){ const id=[st,bass,split,plug,meter].join(' ');
  A.S.root=4; A.S.scale='minor'; A.S.meter=meter; A.S.bass=true; A.S.prog=prog(4,'minor',['i','bVI','iv','v']); A.S.R.bass=bass; A.S.R.bassGen=null; A.S.out={split,bus:1,parts:'both'}; A.S.gtr={plug}; A.S.R.push=0.25; A.S.R.swing=0.4; if(st) A.setGuitar({on:true,style:st,seed:2,amt:0.6}); else A.setGuitar({on:false}); A.syncCur();
  const ev=A.buildEvents(); check(ev,id); ok(st?ev.gtr.length>0&&!ev.back.some(e=>e[4]!==2):!ev.gtr.length&&ev.back.length>0,'the guitar on: no block chords yet; off: no guitar '+id); }
{ // a song: a section with the guitar, one without
  A.S.meter='4/4'; A.S.R.push=0; A.setGuitar({on:true,style:'rock8',seed:1}); A.syncCur(); const s2=JSON.parse(J(A.S.sections[0])); s2.name='B'; s2.R.guitar.on=false; A.S.sections.push(s2); A.S.song=[{s:0,n:1},{s:1,n:2},{s:0,n:1}]; A.S.playMode='song'; const ev=A.buildSong(); check(ev,'song'); ok(ev.total===64,'its length',ev.total);
  ok(ev.gtr.every(e=>e[0]<16.01||e[0]>47.8),'the guitar where it is on'); const blk=ev.back.filter(e=>e[4]!==2); ok(blk.length>0&&blk.every(e=>e[0]>15.8&&e[0]<48),'the chords where it is off'); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
