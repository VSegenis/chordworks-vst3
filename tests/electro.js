// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// Electronic and hip-hop: the synth basses, the chord rhythms and the Idea recipes
const load=require('./page.js'),J=JSON.stringify; let pass=0,fail=0; const ok=(c,m,x)=>{ if(c) pass++; else if(++fail<25) console.log('FAIL',m,x===undefined?'':J(x).slice(0,400)); };
const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); const {RH,E}=A,S=A.S,m12=x=>((x%12)+12)%12;
const METERS=Object.keys(E.METERS), odd=METERS.filter(m=>E.meterOf(m).odd); ok(METERS.length>6&&odd.length>1,'meters known',METERS);
// the patterns as written
for(const s of RH.BASS_SYNTHS) for(const m in s.m) { const n=Math.round(E.meterOf(m).bar*4); for(const k of ['o','e']) s.m[m][k].forEach(p=>{ ok(p.length===n||k==='o'&&p.length===2*n,'length '+s.id+m,p); ok(/^[R587Arqoa.-]+$/.test(p)&&p[0]!=='-','letters '+s.id+m,p); if(k==='o') ok(/[rqoa]/.test(p),'Density has something to add '+s.id+m,p); if(!s.open) ok(p[0]==='R','starts on the root '+s.id+m,p); }); }
for(const s of RH.BASS_SYNTHS) for(const m of odd) { const M=E.meterOf(m); for(const e of [false,true]) M.groups.forEach((g,i)=>ok(s.odd(g,i,e).length===g*2,'odd group '+s.id+m,[g,i,s.odd(g,i,e)])); }
const K={root:9,scale:E.SCALE_BY_ID.minor},rom=l=>l.split(' ').map(x=>E.parseRoman(x,K));
const play=(chs,beats,o)=>{ const sl=chs.map((c,i)=>({ch:c,beats:Array.isArray(beats)?beats[i]:beats})); return {sl,ev:RH.rhythmEvents(sl,chs.map(()=>({notes:[60,64,67],upper:[60,64,67]})),Object.assign({pattern:'sustain',gate:.85,human:0,bass:'gen',_keys:chs.map(()=>K),_after:chs[0]},o,{bassGen:Object.assign({seed:1},o.bassGen)}),120,100,1).filter(e=>e[4]===2)}; };
const sets=[rom('i ♭VI ♭III ♭VII'),rom('i7 iv7 iiø7 V7♭9'),rom('i v/♭VII iv/♭VI V'),rom('i5 ♭II5 i5 ♭V5')];
for(const s of RH.BASS_SYNTHS) for(const m of METERS) { const bar=E.meterOf(m).bar;
  for(const [ci,chs] of sets.entries()) for(const beats of [bar,bar*2,bar/2]) for(let seed=1;seed<=6;seed++) for(const dens of [0,.5,1]) for(const range of [[28,52],[24,35]]) {
    const id=[s.id,m,ci,beats,seed,dens,range], {sl,ev}=play(chs,beats,{meter:m,_fill:seed===6,bassGen:{style:s.id,seed,density:dens,approach:seed%3/2,oct:seed%2?.15:1,ghost:seed%2?.15:1,low:range[0],high:range[1]}}), tot=sl.length*beats;
    ok(ev.length>=sl.length,'it plays',id); ok(ev.every(e=>e.slice(0,4).every(Number.isFinite)&&e[1]>=.05&&e[3]>0&&e[3]<128),'numbers',id); ok(ev.every(e=>e[2]>=range[0]&&e[2]<=range[1]),'inside the range',id.concat(ev.map(e=>e[2])));
    ok(ev.every((e,i)=>!ev[i+1]||e[0]+e[1]<=ev[i+1][0]+1e-6),'one note at a time',id); ok(ev.every(e=>e[0]+e[1]<=tot+1e-6),'ends in time',id);
    sl.forEach((x,i)=>{ const a=i*beats,z=a+beats,own=ev.filter(e=>e[0]>=a-1e-6&&e[0]<z-1e-6),f=own.find(e=>e[3]>60); const b=x.ch.bass!=null?x.ch.bass:x.ch.root;
      ok(f&&f[0]-a<=(s.open?.75:0)+1e-6,'a chord is heard at once',id.concat(i,f)); ok(f&&m12(f[2])===m12(b),'on its root',id.concat(i,f)); ok(own.every(e=>e[0]+e[1]<=z+1e-6),'nothing rings into the next chord',id.concat(i));
      const okp=new Set(E.chordPcs(x.ch).concat(b,E.scalePcs(K)).map(m12)); own.slice(0,-1).forEach(e=>ok(okp.has(m12(e[2]))||e[3]<60,'chord or scale',id.concat(i,e))); });
  }
  // every slider does something, Density only adds, a seed is a line of its own
  const chs=sets[0], line=o=>play(chs,bar,{meter:m,bassGen:Object.assign({style:s.id,density:.5},o)}).ev, any=(k,a,b)=>[1,2,3,4,5,6,7,8].some(seed=>J(line({seed,[k]:a}))!==J(line({seed,[k]:b})));
  for(const k of ['density','approach','oct','ghost','gate']) ok(any(k,0,1),'slider '+k,[s.id,m]);
  for(let seed=1;seed<9;seed++) { let w=0; for(let d=0;d<=1.001;d+=.1) { const n=line({seed,density:d,ghost:0}).length; ok(n>=w,'denser is never thinner',[s.id,m,seed,d,n,w]); w=n; } }
  ok(new Set([1,2,3,4,5,6,7,8].map(seed=>J(line({seed})))).size>=(E.meterOf(m).odd?2:3),'🎲 finds others',[s.id,m]); ok(J(line({seed:5}))===J(line({seed:5})),'the same seed is the same line');
}
// it is a loop: bars 1, 2 and 3 of a phrase are alike on one chord (one-bar loops), bar 4 is not always
{ const c=rom('i i i i'); let same=0; for(const s of RH.BASS_SYNTHS) for(let seed=1;seed<=12;seed++) { const ev=play(c,4,{meter:'4/4',bassGen:{style:s.id,seed,ghost:0,approach:0}}).ev, b=n=>J(ev.filter(e=>e[0]>=n*4-1e-6&&e[0]<n*4+3).map(e=>[+(e[0]-n*4).toFixed(3),e[2]])); if(b(0)===b(2)) same++; else ok(false,'bar 3 is bar 1',[s.id,seed]); } ok(same>80,'loops',same); }
// five bars: one ending, not two in a row
{ const c=rom('i i i i i'); for(const s of RH.BASS_SYNTHS) for(let seed=1;seed<=12;seed++) { const ev=play(c,4,{meter:'4/4',bassGen:{style:s.id,seed,ghost:0,approach:0}}).ev, b=n=>J(ev.filter(e=>e[0]>=n*4-1e-6&&e[0]<n*4+3).map(e=>[+(e[0]-n*4).toFixed(3),e[2]])); ok(b(3)===b(1),'bar 4 of 5 is still the loop',[s.id,seed]); } }
// swing moves only the notes between the 8ths and the off-beat, and stays off in triple meters
{ const c=sets[0],x=play(c,4,{meter:'4/4',bassGen:{style:'garage2',seed:2}}).ev,y=play(c,4,{meter:'4/4',swing:.6,bassGen:{style:'garage2',seed:2}}).ev; ok(x.length===y.length&&y.some((e,i)=>e[0]>x[i][0]+.04)&&y.every((e,i)=>e[0]>=x[i][0]-1e-6),'swing'); }
// follow: where the chords are
{ const o={meter:'4/4',pattern:'quarters',bassGen:{style:'techno',follow:true}}; ok(play(sets[0],4,o).ev.every(e=>Math.abs(e[0]-Math.round(e[0]))<.03||e[3]<60),'follows the chord rhythm'); }
// chord rhythms
{ const L={'4/4':16,'3/4':12,'6/8':12,'12/8':24}; ok(new Set(RH.RHYTHMS.map(r=>r[0])).size===RH.RHYTHMS.length,'no rhythm twice'); RH.RHYTHMS.filter(r=>r[2]&&(!r[5]||r[5]==='16')).forEach(r=>ok([1,2].includes(r[2].length/L[r[4]||'4/4']),'bars of '+r[0],r[2].length)); }
// the page
A.ACT.tpl({dataset:{v:'0'}}); S.view='bass'; for(const s of RH.BASS_SYNTHS) { A.ACT.bstyle({dataset:{v:s.id}}); ok(S.R.bassGen.style===s.id&&S.R.bass==='gen','chosen '+s.id); const h=A.renderBass?A.renderBass():''; if(h) ok(h.includes(s.name.replace('&','&amp;'))&&h.includes('Electronic and hip-hop'),'on the page '+s.id); const ev=A.buildEvents(); ok(ev.back.some(e=>e[4]===2),'heard '+s.id); }
for(const x of A.IDEAS) { x.bass.forEach(b=>ok(RH.BASS_STYLES.some(q=>q[0]===b)||RH.BASS_SYNTHS.some(q=>q.id===b),'a bass that exists',[x.id,b])); if(x.pat) x.pat.forEach(p=>ok(RH.RHYTHMS.some(r=>r[0]===p)||['pulse','eighths','stabs','push','longshort','drive'].includes(p),'a rhythm that exists',[x.id,p])); }
for(const id of ['after','warehouse','sunrise','orbit','twostep','midnight','crate']) for(const m of METERS) { const x=A.IDEAS.find(q=>q.id===id); ok(x&&x.pat.some(p=>RH.rhythmsFor(m).some(r=>r[0]===p||r[0].startsWith('odd:'+p+':'))),'has a rhythm in '+m,id); }
// where the beat is the kick's (House, Techno, Trance), nothing but a chord's first note falls on a beat: no pattern note, no ghost, no ending; in 5/4 and 7/4 the beat is every quarter
for(const s of RH.BASS_SYNTHS.filter(x=>x.open)) for(const m of METERS.filter(m=>E.meterOf(m).beat>=1)) { const mt=E.meterOf(m); let n=0;
  for(let seed=1;seed<=24;seed++) for(const dens of [0,.5,1]) for(const ghost of [0,1]) { const ev=play(sets[seed%sets.length],mt.bar,{meter:m,bassGen:{style:s.id,seed,density:dens,ghost,oct:seed%2,approach:seed%3/2}}).ev;
    ev.forEach(e=>{ const q=(e[0]%mt.bar)/mt.beat, beat=Math.abs(q-Math.round(q))<1e-6; n++; ok(!beat||e[0]%mt.bar<1e-6,'the beat is left to the kick',[s.id,m,seed,dens,ghost,e]); }); }
  ok(n>100,'it was heard',[s.id,m,n]); }
// the Gate in 3/4 pulses on the three beats (not on two, as in 6/8)
{ const g=RH.RHYTHM_BY_ID.gate34[2]; ok([0,4,8].every(k=>/[xX]/.test(g[k]))&&g[6]==='x'&&RH.RHYTHM_BY_ID.gate68[2][6]==='X','gate in 3/4',g); }
// a meter or a style nobody knows plays (as 4/4, as the old styles do) and never stops the page
{ const line=(m,st)=>{ try { return J(play(sets[0],4,{meter:m,bassGen:{style:st,seed:3}}).ev); } catch(e) { return 'threw '+e.message; } };
  for(const st of RH.BASS_SYNTHS.map(x=>x.id).concat('groove')) for(const m of ['9/9','2/4','constructor','__proto__','toString',5,null]) ok(line(m,st)===line('4/4',st)&&line(m,st).length>20,'unknown meter',[st,m,line(m,st).slice(0,80)]);
  for(const st of ['constructor','__proto__','toString','hasOwnProperty','nope',5,null,['techno'],{}]) ok(!/^threw/.test(line('4/4',st))&&line('4/4',st).length>20,'unknown style',[String(st),line('4/4',st).slice(0,80)]);
  for(const st of ['nope','constructor']) ok(line('4/4',st)===line('4/4','valueOf'),'unknown styles are alike',st); }
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
