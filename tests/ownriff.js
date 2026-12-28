// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* Own riff (Bass guitar, Plays): the bass leads with a riff of its own; the feels Disco, Soul and Blues. node ownriff.js */
const load=require('./page.js'), J=JSON.stringify; let pass=0, fail=0;
const ok=(c,m,x)=>{ if(c) pass++; else { fail++; if(fail<20) console.log('FAIL '+m,x===undefined?'':J(x).slice(0,400)); } };
const act=(A,n,d,e)=>A.ACT[n]({dataset:d||{},textContent:''},e);
const mk=(o,rom,meter,maj)=>{ const A=load({max:false}), S=A.S; A.ensureSections(); S.root=4; S.scale=maj?'major':'minor'; const k={root:4,scale:A.E.SCALE_BY_ID[S.scale]}; if(meter) A.setMeter(meter); S.prog=(rom||['i','bVI','bIII','bVII']).map(r=>A.newSlot(A.E.parseRoman(r,k))); Object.assign(S.R,{human:0,strum:0}); A.syncCur(); act(A,'bkind',{v:'player'}); Object.assign(S.R.bassGen,{play:'riff'},o); S.view='bass'; return A; };
const L=(A,plan)=>A.bassRaw(A.S.R.bassGen.seed,true,plan), Z=l=>J(l.map(e=>[+e[0].toFixed(3),e[2],e[3],e[4]||0]));
const RH=mk({}).RH, FE=RH.BASS_FEELS.map(f=>f.id), PR=[[['i','bVI','bIII','bVII'],0],[['I','V','vi','IV'],1],[['ii','V','I','vi'],1],[['i','iv','V7','i'],0],[['I','I','I','I'],1]];
// the data: every feel has its riffs, 16 steps a bar, two beats an ending, only known signs
for(const f of FE) { const D=RH.BASS_RIFFS[f]; ok(D&&D.bars.length>=9&&D.end.length>=5,'riffs for every feel',f); D.bars.forEach(s=>s.split(' ').forEach(b=>ok(/^[R2-8bg.-]{16}$/.test(b),'a bar',[f,b]))); D.end.forEach(b=>ok(/^[R2-8bAg.-]{8}$/.test(b),'an ending',[f,b])); ok(new Set(D.bars).size===D.bars.length,'no riff twice',f); }
for(const f of FE) { const seen=new Set();
  for(let s=1;s<=24;s++) { const q=PR[s%5], m=s%4===0?'3/4':null, o={feel:f,seed:s,density:[.5,0,1,.3,.8][s%5],ghost:s%3?.15:.6}; if(s%6===0) o.move='root'; if(s%7===0) o.move='chord'; const A=mk(o,q[0],m,q[1]), S=A.S; if(s%9===0) { S.prog.forEach((x,i)=>x.beats=i%2?2:6); A.syncCur(); }
    const a=L(A), tot=S.prog.reduce((x,y)=>x+y.beats,0); seen.add(Z(a)); ok(Z(L(A))===Z(a),'the same seed, the same riff'); ok(a.length&&a.every((e,i)=>e[2]>=28&&e[2]<=52&&e[1]>0&&e[0]+e[1]<=(a[i+1]?a[i+1][0]:tot)+1e-6),'in range, one note at a time',[f,s]);
    let at=0; S.prog.forEach((x,i)=>{ const l=a.filter(e=>e[0]>=at-1e-4&&e[0]<at+x.beats-1e-4&&e[4]!==2), rt=x.ch.bass??x.ch.root; ok(l.length>0,'every chord sounds',[f,s,i]); if(l.length&&Math.abs(l[0][0]-at)<.01) ok(l[0][2]%12===rt%12,'a chord starts on its bass note',[f,s,i]);
      if(o.move==='root') ok(l.every(e=>e[2]%12===rt%12),'Roots',[f,s,i]); if(f!=='metal') ok(!l.some(e=>e[0]<at+x.beats-1.01&&[1,6].includes((e[2]-rt+120)%12)),'nothing that rubs',[f,s,i,l]); at+=x.beats; });
    act(A,'bfsrc',{v:'mine'}); ok(Z(L(A))===Z(a),'My riff starts as exactly this',[f,s]); }
  ok(seen.size>=20,'many different ones',[f,seen.size]);
  const n=d=>{ let c=0; for(let s=1;s<=8;s++) c+=L(mk({feel:f,seed:s,density:d,ghost:0})).length; return c; }; const lo=n(0), hi=n(1); ok(hi>lo*1.2,'Density: simple to busy',[f,lo,hi]);
  // it repeats: bars 1 to 3 of a phrase over one chord are the riff, the fourth turns round
  { const A=mk({feel:f,seed:3,ghost:0},['i','i','i','i']), a=L(A), bar=b=>J(a.filter(e=>e[0]>=b*4-1e-4&&e[0]<b*4+4-1e-4).map(e=>[+(e[0]-b*4).toFixed(3),e[2]])); ok(bar(0)===bar(2),'bar 3 is bar 1 again',f); ok(L(mk({feel:f,seed:3,ghost:0},['i','i','i','i'])).length===a.length,'steady'); } }
// the bass leads: another guitar part or chord rhythm changes nothing
{ const A=mk({feel:'rock',seed:5}), a=Z(L(A)); for(const s of ['gallop','rock8','funk16','strum']) { A.S.R.guitar=Object.assign({},A.RH.GUITAR_DEFAULTS,{style:s,seed:2}); ok(Z(L(A))===a,'the guitar changes nothing',s); } delete A.S.R.guitar; A.S.R.pattern='funk'; ok(Z(L(A))===a,'nor the chord rhythm'); const p=[]; L(A,p); ok(p.slice(1).every(x=>x.way==='riff'),'the plan says so',p); }
// the one-bar dice: that bar only
{ const A=mk({feel:'pop',seed:7}), B=b=>J(L(A).filter(e=>e[0]>=b*4-1e-4&&e[0]<b*4+4-1e-4).map(e=>[+e[0].toFixed(3),e[2]])), was=[0,1,2,3].map(B); let moved=0; for(let i=0;i<6;i++) { act(A,'breroll',{v:'1'}); if(B(1)!==was[1]) moved++; ok([0,2,3].every(b=>B(b)===was[b]),'the dice on bar 2 leaves the others alone'); } ok(moved>=3,'and changes bar 2',moved); }
// slap, meters, buttons, Auto as before
{ const m=o=>new Set(L(mk(Object.assign({feel:'funk',seed:2,ghost:1},o))).map(e=>e[4]||0)); ok(m({slap:'all'}).has(4)&&m({slap:'all'}).has(5),'Funk slaps and pops'); ok(!m({slap:'off'}).has(4),'Slap off'); ok(m({}).has(2),'ghosts'); ok(!new Set(L(mk({feel:'funk',seed:2,ghost:0})).map(e=>e[4])).has(2),'no ghosts at 0'); }
for(const m of ['6/8','12/8','5/4 (3+2)','7/8 (2+2+3)']) { const A=mk({feel:'soul'},null,m), p=[], B=mk({feel:'soul',play:'groove'},null,m); ok(Z(L(A,p))===Z(L(B))&&p[1].way==='groove','other meters: a groove',m); ok(/The player makes riffs in 4.4 and 3.4/.test(A.renderBass()),'and says so',m); }
{ const A=mk({seed:1}), S=A.S; ok(/data-k="play" data-v="riff" class="on"/.test(A.renderBass())&&/data-k="move"/.test(A.renderBass())&&!/data-k="oct"/.test(A.renderBass()),'the buttons'); act(A,'bplay',{k:'move',v:'root'}); ok(S.R.bassGen.move==='root','Riff notes'); act(A,'bplay',{k:'move',v:'auto'}); ok(!('move' in S.R.bassGen),'and back leaves nothing stored'); for(let i=0;i<12;i++) { const a=Z(L(A)); act(A,'bregen'); ok(Z(L(A))!==a,'New bass is always another riff'); } act(A,'bplay',{k:'play',v:'auto'}); ok(!('play' in S.R.bassGen)&&!/data-k="move"/.test(A.renderBass())&&/data-k="oct"/.test(A.renderBass()),'Auto again'); }
{ const A=mk({feel:'metal',seed:4,density:1}), S=A.S; const c=b=>{ S.bpm=b; return L(A).length; }; ok(c(240)<c(120),'very fast songs: 8ths instead of 16ths'); }
for(const f of ['disco','soul','blues']) for(const w of ['lock','fat','groove']) for(const m of ['4/4','3/4','6/8']) { const l=L(mk({feel:f,play:w,seed:2},null,m)); ok(l.length>3&&l.every(e=>e.every(x=>x===undefined||Number.isFinite(x))),'the new feels play every way',[f,w,m]); }
{ // more cases
  const only=(A,m)=>{ A.RH.BASS_RIFFS[A.S.R.bassGen.feel].bars=[m]; return L(A).filter(e=>e[0]<3.9); };   // (each page has its own copy of the riffs)
  // the data: no rest written before a hold (it did nothing), and no riff that is another feel's with rests for holds
  { const seen={}; for(const f of FE) RH.BASS_RIFFS[f].bars.forEach(m=>{ ok(!/\.-/.test(m)&&!/^-| -/.test(m),'no hold after a rest or at the start of a bar',[f,m]); const k=m.replace(/\./g,'-'); ok(!seen[k]||seen[k]===f,'not the riff of another feel',[f,seen[k],m]); seen[k]=seen[k]||f; }); }
  // the step below a root on the lowest note of Range: not a jump of a seventh up from low notes (it folded an octave); it stays where the line is
  { const l=only(mk({feel:'metal',seed:3},['i','i','i','i']),'R-R-R-R-R-R-b-R-'); ok(l.length===8&&Math.max(...l.map(e=>e[2]))-28<=3,'low E: the neighbour above, not a seventh up',l.map(e=>e[2]));
    const h=only(mk({feel:'funk',seed:3,ghost:0},['i','i','i','i']),'R-..g.R.5.7.g.b.'); ok(h.length===5&&h[4][2]===h[3][2]&&h[3][2]===38,'after the seventh up there: the same note again',h.map(e=>e[2]));
    const c=only(mk({feel:'metal',seed:3},['bVI','bVI','bVI','bVI']),'R-R-R-R-R-R-b-R-'); ok(c.length===8&&c[6][2]===c[0][2]-1,'where there is room below: the step below, as written',c.map(e=>e[2])); }
  // a chord that comes in during a rest: the first note in it is its bass note (it was the riff's fifth or third)
  { const A=mk({feel:'soul',seed:3},['i','bVI','i','bVI']); A.S.prog[0].beats=1; A.S.prog[1].beats=3; A.syncCur(); const l=only(A,'R-....5-..5-6-5-'); ok(l.length===5&&l[0][2]===28&&l[1][0]===1.5&&l[1][2]===36&&l[2][2]===43,'the chord that comes in the rest at beat 2 starts on its C, then the riff goes on',l.map(e=>[e[0],e[2]]));
    const r=only(mk({feel:'reggae',seed:3},['i','bVI','i','bVI']),'..5-R---..5-R---'); ok(r.length===4&&r[0][2]%12===11&&r[1][2]===28,'Reggae keeps its pick-up',r.map(e=>e[2])); }
}
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
