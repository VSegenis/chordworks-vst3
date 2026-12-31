// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* chords and guitar together: each part is exactly what it is on its own; the button, undo, pads, a click, songs, saving, old saves */
const load=require('./page.js'), J=JSON.stringify; let pass=0, fail=0; const ok=(c,m,x)=>{ if(c) pass++; else { fail++; if(fail<25) console.log('FAIL '+m+(x!==undefined?' '+J(x).slice(0,240):'')); } };
const mk=()=>{ const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); A.S.M.playMel=false; return A; };
const act=(A,n,d)=>A.ACT[n]({dataset:d||{}}), key=l=>l.map(J).sort().join('|'), msgs=(A,n)=>{ A.flush(); const o=A.out.filter(m=>m[0]===n); A.out.length=0; return o[o.length-1]; };
const prog=(A,root,sc,l)=>{ A.S.root=root; A.S.scale=sc; A.S.prog=l.map(x=>({ch:A.E.parseRoman(x,{root,scale:A.E.SCALE_BY_ID[sc]}),beats:A.S.meter==='6/8'?3:4,inv:'auto',oct:0,lock:false})); A.syncCur(); };
const A=mk(), G=A.RH.G, nb=l=>l.filter(e=>e[4]!==2), bs=l=>l.filter(e=>e[4]===2);

// 1. the parts, alone and together
for(const st of A.RH.GUITAR_STYLES.map(s=>s.id)) for(const pno of [null,'ballad']) for(const bass of ['with','gen','root5']) for(const split of [false,true]) for(const meter of ['4/4','6/8']){ const id=[st,pno,bass,split,meter].join(' '), S=A.S;
  S.meter=meter; S.bass=true; prog(A,4,'minor',['i','bVI','iv','v']); Object.assign(S.R,{pattern:'eighths',bass,bassGen:null,push:0.25,swing:0.3,gate:0.8,strum:12,accent:0.6}); S.out={split,bus:1,parts:'both'}; S.gtr={plug:'general'};
  S.R.piano=pno?{on:true,style:pno,lh:'auto',rh:'auto',amt:0.5,seed:3}:null; const g=Object.assign({},A.RH.GUITAR_DEFAULTS,{style:st,seed:2,amt:0.6,gate:0.7,strum:0,accent:0.9});
  S.R.guitar=null; S.M.playChords=true; const c=A.buildEvents(); S.R.guitar=g; S.M.playChords=false; const o=A.buildEvents(); S.M.playChords=true; const b=A.buildEvents();
  ok(!o.back.some(e=>e[4]!==2)&&o.gtr.length,'Chords off: only the guitar '+id); ok(key(b.gtr)===key(o.gtr),'the guitar is the one of its own '+id); ok(key(nb(b.back))===key(nb(c.back))&&nb(b.back).length,'the chords are the ones without a guitar '+id);
  ok(key(bs(b.back))===key(bs((bass==='gen'?o:c).back)),'the bass '+id); ok(b.chords.every((e,i)=>!i||e[0]>=b.chords[i-1][0]),'in time '+id);
  if(!pno&&bass==='with'&&!split){ S.R.gate=0.3; S.R.strum=45; S.R.accent=0.1; ok(key(A.buildEvents().gtr)===key(b.gtr),'the chords\' Gate, Strum and Accents leave the guitar alone '+id); Object.assign(S.R,{gate:0.8,strum:12,accent:0.6}); g.gate=0.3; g.strum=45; g.accent=0.1; const x=A.buildEvents(); ok(key(x.back)===key(b.back),'and the other way round '+id); ok(/^(trem|postrock)/.test(st)||key(x.gtr)!==key(b.gtr),'the guitar\'s own change it '+id); } }

// 2. the button, one undo step, Odin or not
{ const B=mk(), S=B.S; prog(B,4,'minor',['i','bVI','bIII','bVII']); S.view='rhythm'; let u=B.undoStack.length; ok(/data-act="gtron"/.test(B.renderRhythm()),'the button on the page'); act(B,'gtron'); ok(B.GUITAR().style==='rock8'&&S.M.playChords&&B.undoStack.length===u+1,'General: both play');
  ok(S.R.guitar.gate===S.R.gate&&S.R.guitar.strum===S.R.strum&&S.R.guitar.accent===S.R.accent,'starts with the chords\' Gate, Strum, Accents'); act(B,'gmore'); ok(!/gwarn/.test(B.renderRhythm())&&/data-act="gstrum"/.test(B.renderRhythm())&&/data-act="pmode" data-v="0" class="on"/.test(B.renderRhythm()),'both cards');
  act(B,'gtron'); ok(!B.GUITAR()&&S.M.playChords,'off again'); B.setGtr({plug:'odinari'}); u=B.undoStack.length; act(B,'gtron'); ok(B.GUITAR()&&!S.M.playChords&&B.undoStack.length===u+1,'Odin: the guitar alone'); act(B,'undo'); ok(!B.GUITAR()&&B.S.M.playChords,'one undo brings the chords back'); act(B,'redo'); ok(B.GUITAR()&&!B.S.M.playChords,'redo');
  act(B,'layer',{v:'playChords'}); ok(/gwarn/.test(B.renderRhythm()),'a warning when Odin gets both'); act(B,'layer',{v:'playChords'}); ok(!/gwarn/.test(B.renderRhythm()),'none for the guitar alone'); act(B,'pmode',{v:'1'}); ok(B.GUITAR()&&B.PIANO()&&B.S.M.playChords,'Piano turns the chords on, the guitar stays'); act(B,'undo'); ok(B.GUITAR()&&!B.PIANO()&&!B.S.M.playChords,'one undo');
  act(B,'gstrum',{v:'25'}); ok(B.S.R.guitar.strum===25&&B.S.R.strum!==25,'own Strum'); B.CHANGE.grange({dataset:{k:'gate'},value:'40'}); ok(B.S.R.guitar.gate===0.4&&B.S.R.gate!==0.4,'own Gate'); B.CHANGE.grange({dataset:{k:'accent'},value:'0'}); ok(B.GUITAR().accent===0,'own Accents, also 0');
  const L=mk(); ok(L.loadState(J(B.S))&&J(L.S.R.guitar)===J(B.S.R.guitar)&&L.S.M.playChords===B.S.M.playChords,'saved with the Set'); act(L,'layer',{v:'playChords'}); const L2=mk(); L2.loadState(J(L.S)); ok(L2.S.M.playChords&&L2.GUITAR(),'both on stay on after a reload');
  // ideas keep the way the chords play
  let r=7; const R0=Math.random; Math.random=()=>(r=(r*16807)%2147483647)/2147483647; for(let i=0;i<40;i++){ L2.rollIdea(); if(!(L2.GUITAR()&&L2.S.R.guitar.own&&L2.S.M.playChords&&nb(L2.buildEvents().back).length&&L2.buildEvents().gtr.length)) ok(false,'ideas',i); } ok(true); Math.random=R0; }

// 3. what is sent: playing, a clip, pads, a click
for(const plug of ['general','odinari']){ const B=mk(), S=B.S; prog(B,4,'minor',['i','bVI','bIII','bVII']); S.gtr={plug}; S.R.pattern='eighths'; S.trig.mode='prog'; S.R.guitar=Object.assign({},B.RH.GUITAR_DEFAULTS,{style:'rock8',seed:2,strum:0,gate:0.8,accent:0.6});
  const n=()=>{ B.startPlay(); return msgs(B,'evload').length; }, cl=()=>{ S.writeTarget=0; act(B,'writeclip'); return msgs(B,'writeclip')[4]; }, set=(c,g)=>{ S.M.playChords=c; S.R.guitar.on=g; B.out.length=0; }; set(true,false); const c=n(), cc=cl(); set(false,true); const g=n(), cg=cl(); set(true,true); const b=n(), cb=cl(); ok(b>c&&b>g,'more notes together '+plug,[c,g,b]); ok(cb>cc&&cb>cg,'and in a clip '+plug,[cc,cg,cb]);
  S.keysPlay='chord'; const pad=()=>{ B.out.length=0; B.sendPads(); const m=msgs(B,'padmap'), k=10+2*m[9]+2; return m.slice(k+2,k+2+m[k+1]); }; set(false,true); const pg=pad(); set(true,false); const pc=pad(); set(true,true); const pb=pad(); ok(pc.concat(pg).every(x=>pb.includes(x)||plug!=='general')&&new Set(pb).size===pb.length&&pb.every(Number.isFinite),'a pad plays both '+plug,[pg,pc,pb]);
  if(plug!=='general') ok(pb.filter(x=>x<36||x>100).length===1,'one key note for both',pb);
  S.keysPlay='rhythm'; const pl=()=>{ B.out.length=0; B.sendPads(); return msgs(B,'padmap').length; }; set(false,true); const lg=pl(); set(true,false); const lc=pl(); set(true,true); const lb=pl(); ok(lb>lg&&lb>lc,'a looped pad too '+plug,[lg,lc,lb]);
  B.out.length=0; B.auditionSlot(0); const a1=msgs(B,'audition'); set(false,true); B.auditionSlot(0); const a2=msgs(B,'audition'); ok(J(a1)!==J(a2),'a click: the chords\' voicing, or the shape when the guitar is alone'); }

// 4. a song of three sections: the guitar alone, both, chords alone
{ const B=mk(), S=B.S; prog(B,4,'minor',['i','bVI','bIII','bVII']); S.R.pattern='eighths'; S.R.guitar=Object.assign({},B.RH.GUITAR_DEFAULTS,{style:'rock8',seed:2}); S.M.playChords=false; B.syncCur(); const cp=(nm,f)=>{ const s=JSON.parse(J(S.sections[0])); s.name=nm; f(s); S.sections.push(s); }; cp('B',s=>{ s.M.playChords=true; }); cp('C',s=>{ s.M.playChords=true; s.R.guitar.on=false; }); S.song=[{s:0,n:1},{s:1,n:1},{s:2,n:1}]; S.playMode='song';
  const ev=B.buildSong(), at=(l,i)=>l.filter(e=>e[0]>=i*16-0.05&&e[0]<i*16+15.9).length; ok(at(ev.gtr,0)&&!at(nb(ev.back),0),'the guitar alone'); ok(at(ev.gtr,1)&&at(nb(ev.back),1),'both'); ok(!at(ev.gtr,2)&&at(nb(ev.back),2),'the chords alone');
  const p=B.playEvents(ev,'play'); ok([0,1,2].every(i=>at(p,i)),'the guitar section in front: the whole song sounds'); }

// 5. songs from before: the guitar instead of the chords
{ const old=(on,pc,extra)=>{ const B=mk(); prog(B,4,'minor',['i','bVI']); const s=JSON.parse(J(B.S)); const f=x=>{ x.R=Object.assign({},x.R,{gate:0.55,strum:25,accent:0.3,guitar:Object.assign({on,style:'gallop',seed:9},extra)}); x.M=Object.assign({},x.M,{playChords:pc}); }; f(s); s.sections.forEach(f); return s; };
  for(const on of [true,false]) for(const pc of [true,false]){ const L=mk(); ok(L.loadState(J(old(on,pc))),'loads'); const g=L.S.R.guitar; ok(g.own===1&&g.on===on,'marked'); ok(L.S.M.playChords===(on?false:pc),'Chords '+on+pc); ok(on?g.gate===0.55&&g.strum===25&&g.accent===0.3&&(g.play===false)===!pc:g.gate==null,'its Gate, Strum and Accents '+on+pc,g);
    const s1=J(L.S), M=mk(); M.loadState(s1); ok(J(M.S.R.guitar)===J(g)&&M.S.M.playChords===L.S.M.playChords,'only once'); if(on&&!pc){ act(M,'gtron'); ok(M.GUITAR()&&M.GUITAR().play!==false&&!M.S.M.playChords,'the button turns it on'); } }
  for(const bad of [{gate:'x',strum:null},{own:0}]) { const L=mk(); ok(L.loadState(J(old(true,true,bad)))&&Number.isFinite(L.S.R.guitar.gate)&&!L.S.M.playChords&&L.buildEvents().gtr.length,'odd values'); }
  const L=mk(), it=old(true,true).sections[0]; prog(L,4,'minor',['i']); L.libSave([{name:'x',date:1,sec:{prog:it.prog,R:it.R,M:it.M,root:4,scale:'minor',meter:'4/4'}}]); for(const w of ['libload','libadd']){ act(L,w,{i:0,v:0}); ok(L.S.R.guitar&&L.S.R.guitar.own&&!L.S.M.playChords&&!nb(L.buildEvents().back).length,'from the Library: '+w,[L.S.R.guitar,L.S.M.playChords]); } }
{ // an old guitar that was switched off with the Chords button stays silent when ✦ Idea rolls a new guitar feel (the idea made a fresh guitar and lost the mark)
  const B=mk(); prog(B,4,'minor',['i','bVI']); const st=JSON.parse(J(B.S)), f=x=>{ x.R=Object.assign({},x.R,{guitar:{on:true,style:'gallop',seed:9}}); x.M=Object.assign({},x.M,{playChords:false}); }; f(st); st.sections.forEach(f);
  const L=mk(); L.loadState(J(st)); const heard=()=>L.playEvents(L.buildEvents()).some(e=>G.isTag(e[5])&&!G.isKey(e[5])); ok(L.GUITAR()&&L.S.R.guitar.play===false&&!heard(),'silent as it was');
  const r0=Math.random; let z=5; Math.random=()=>{ z=(Math.imul(z,1103515245)+12345)>>>0; return (z>>>8)%65536/65536; }; let loud=0, n=0; for(let i=0;i<25;i++){ L.rollIdea(); if(L.GUITAR()){ n++; if(L.S.R.guitar.play!==false||heard()) loud++; } } Math.random=r0;
  ok(n>10&&!loud,'ideas keep it silent',loud+' of '+n); act(L,'gtron'); ok(heard(),'the Guitar button turns it on'); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
