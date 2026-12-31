// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// the band: four seats, line-ups from the list, the same part twice, one step for Undo
const load=require('./page.js'), J=JSON.stringify; let pass=0,fail=0; const ok=(c,m,x)=>{ if(c) pass++; else { fail++; console.log('FAIL',m,x===undefined?'':J(x)); } };
const mk=(max,meter,roms,chords)=>{ const A=load({max,both:true}); if(max) A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); A.S.meter=meter||'4/4'; A.S.root=4; A.S.scale='minor'; A.S.prog=(roms||['i','bVI','bIII','bVII']).map(r=>A.newSlot(A.E.parseRoman(r,{root:4,scale:'minor'}))); A.S.M.playChords=chords!==false; A.S.song=[]; A.S.view='guitar'; A.syncCur(); A.render(); return A; };
const seatsOf=A=>['g1','g2','lead','lead2'].map(v=>{ const h=A.guitarPage(), m=h.match(new RegExp('class="seat s-'+v+'( on)?( off)?"')); return m?(m[2]?0:1):null; }).join('');
const parts=ev=>[ev.gtr.length?1:0, ev.gtr2&&ev.gtr2.length?1:0, ev.lead&&ev.lead.line.length?1:0, ev.lead2&&ev.lead2.line.length?1:0].join('');
for(const max of [true,false]) for(const meter of ['4/4','3/4','6/8','7/8 (2+2+3)']) { const A=mk(max,meter), act=(a,d)=>A.ACT[a]({dataset:d||{}});
  ok(A.seatNow()==='g1'&&seatsOf(A)==='0000','empty',seatsOf(A));
  for(const b of A.BANDS) { const before=J([A.S.R,A.S.prog,A.S.M]), k=A.buildEvents().chords.length; A.setBand(b.id); const ev=A.buildEvents(), want=[b.g,b.h,b.l,b.l2].map(x=>x?1:0).join('');
    ok(parts(ev)===want,'the parts it promises',[b.id,meter,parts(ev),want]); ok(seatsOf(A)===want,'the seats',[b.id,seatsOf(A)]); ok((A.bandNow()||{}).id===b.id,'the list shows it',[b.id,(A.bandNow()||{}).id]); ok(A.S.M.playChords,'chords stay',b.id);
    for(const v of ['g1','g2','lead','lead2']) { act('seat',{v}); const h=A.guitarPage(); ok(A.seatNow()===v&&!/undefined|NaN|\[object/.test(h),'its card',[b.id,v,(h.match(/.{30}(undefined|NaN|\[object).{20}/)||[])[0]]); }
    act('undo'); ok(J([A.S.R,A.S.prog,A.S.M])===before,'one step back',b.id); act('redo'); }
  // saved and loaded again
  A.setBand('mtrade'); A.syncCur(); const B=load({max,both:true}); ok(B.loadState(J(A.S)),'loads'); B.S.view='guitar'; ok(B.bandNow()&&B.bandNow().id==='mtrade'&&J(B.buildEvents().lead2.line)===J(A.buildEvents().lead2.line),'saved'); }
{ // the same part twice: same notes, a few ms later at most, softer; the first is left alone
  const A=mk(true); A.setGuitar({on:true,style:'gallop'}); const one=J(A.buildEvents().gtr); A.setGuitar({harm:'1'}); const ev=A.buildEvents(), a=ev.gtr.filter(e=>A.RH.G.isTag(e[5])), b=ev.gtr2;
  ok(J(ev.gtr)===one,'the first stays'); ok(a.length===b.length&&b.every((e,i)=>a.some(x=>x[2]===e[2]&&e[0]-x[0]>=-1e-9&&e[0]-x[0]<0.05&&e[3]<=x[3])),'the same strokes',[a.length,b.length]); ok(!A.RH.gHarmOwn('1')&&!/g2roll/.test(A.secondCard()),'no dice'); ok(b.some((e,i)=>e[3]<a[i].v||a.some(x=>x[2]===e[2]&&Math.abs(x[0]-e[0])<0.05&&x[3]>e[3])),'softer'); }
{ // each seat by its button
  const A=mk(true), act=(a,d)=>A.ACT[a]({dataset:d||{}}), snap=()=>J([A.S.R,A.S.M]); let s0=snap();
  act('seaton',{v:'g2'}); ok(seatsOf(A)==='1100'&&A.seatNow()==='g2','the second brings the first',seatsOf(A)); act('undo'); ok(snap()===s0,'one step');
  act('seaton',{v:'lead2'}); ok(seatsOf(A)==='0011'&&A.seatNow()==='lead2','the second lead brings the first',seatsOf(A)); act('undo'); ok(snap()===s0,'one step');
  act('seaton',{v:'g1'}); A.CHANGE.gsel({dataset:{k:'harm'},value:'6'}); act('seaton',{v:'g2'}); ok(seatsOf(A)==='1000','off'); act('seaton',{v:'g2'}); ok(A.GUITAR().harm==='6','comes back as it was',A.GUITAR().harm);
  act('seaton',{v:'g1'}); ok(seatsOf(A)==='0000','without the first no second'); act('seaton',{v:'g2'}); ok(seatsOf(A)==='1100'&&A.GUITAR().harm==='6','both back');
  act('seaton',{v:'lead'}); act('seaton',{v:'lead2'}); act('seaton',{v:'lead'}); ok(seatsOf(A)==='1100','without the first lead no second',seatsOf(A)); act('seaton',{v:'lead2'}); ok(seatsOf(A)==='1111','all four',seatsOf(A));
  A.S.R.guitar.harm=''; A.S.R.guitar.hwas='x'; act('seaton',{v:'g2'}); ok(A.GUITAR().harm==='auto','a damaged memory'); }
{ // a guitar plugin with keys on the chords' track: chords go off, in the same step; a riff of your own and locked lead bars are kept
  const A=mk(true), act=(a,d)=>A.ACT[a]({dataset:d||{}}); A.setGtr({plug:'odin3',tuning:'std'}); const s0=J([A.S.R,A.S.M]); A.setBand('twin'); ok(!A.S.M.playChords,'chords off'); act('undo'); ok(J([A.S.R,A.S.M])===s0&&A.S.M.playChords,'and back');
  A.setBand('twin'); act('llock',{v:'0'}); const l=J(A.S.R.lead.locks); ok(l,'locked'); A.setBand('msolo'); ok(J(A.S.R.lead.locks)===l,'kept');
  A.CHANGE.rfready({dataset:{},value:'Runaway gallop'}); ok(!A.bandNow()||A.GUITAR().src!=='riff','a riff of your own is no band'); const riff=J(A.S.R.guitar.riff); A.setBand('hard'); ok(A.GUITAR().src==='style'&&J(A.S.R.guitar.riff)===riff,'the riff is kept');
  A.setBand('nothing'); ok(A.bandNow().id==='hard','unknown'); A.setBand('blues'); ok(A.S.R.swing>0,'the shuffle swings'); A.setBand('hard'); ok(!A.S.R.swing,'and gives it back'); }
{ // Undo leaves later melody settings alone; a waiting second lead; Swing given back; a damaged lead; another song or section
  const A=mk(true), act=(a,d)=>A.ACT[a]({dataset:d||{}}); A.setBand('twin'); A.S.M.mel.density=0.9; A.S.M.playMel=true; act('undo'); ok(A.S.M.mel.density===0.9&&A.S.M.playMel&&seatsOf(A)==='0000','melody settings stay');
  A.setBand('twin'); act('seaton',{v:'lead'}); ok(/data-act="lead2on" class="">Off/.test(A.leadCard2())&&A.leadCard2().includes('waits for the first lead'),'it waits'); act('lead2on'); ok(seatsOf(A)==='1111','both back',seatsOf(A));
  for(const [to,sw] of [['hard',0],['tune',0]]) { A.setBand('blues'); act('gtron'); A.setBand(to); ok(!A.S.R.swing,'Swing given back',to); }
  for(const bad of [{on:true,style:'gone'},{on:true,style:7},'x']) { A.S.R.lead2=bad; A.setBand('twin'); ok(A.bandNow()&&A.bandNow().id==='twin'&&A.buildEvents().lead2.line.length,'a damaged lead is mended',bad); }
  act('seat',{v:'lead2'}); act('secnew'); A.S.R.lead={on:false}; A.S.R.lead2={on:false}; ok(A.seatNow()==='lead2','still there'); act('secpick',{v:'0'}); ok(A.seatNow()==='lead2','it plays here'); act('secpick',{v:'1'}); ok(A.seatNow()==='g1','not where it is off',A.seatNow());
  act('secpick',{v:'0'}); act('seat',{v:'lead2'}); const B=mk(true); B.setBand('hard'); B.syncCur(); A.loadState(J(B.S)); ok(A.seatNow()==='g1','another song opens on a guitar that plays'); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
