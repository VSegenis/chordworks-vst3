// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* The pop, blues and country styles of the guitar.   node popblues.js */
const load=require('./page.js'), J=JSON.stringify; let pass=0, fail=0; const ok=(c,m,x)=>{ if(c) pass++; else { fail++; if(fail<25) console.log('FAIL '+m,x===undefined?'':J(x).slice(0,500)); } };
let seed=5; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }, pick=l=>l[Math.floor(rnd()*l.length)], m12=x=>((x%12)+12)%12;
const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); const {RH,E}=A, G=RH.G, act=(k,d)=>A.ACT[k]({dataset:d||{},textContent:''},{}), chg=(k,key,v)=>A.CHANGE[k]({dataset:{k:key},value:v});
const NEW=['funkline','soul','soul3','postrock','indie8','indieoct','popmute','shuffle','slowblues','country','country6'], TUN=G.TUNINGS.map(x=>x[0]), g=()=>A.S.R.guitar;
const song=(l,o)=>{ o=o||{}; A.S.meter=o.meter||'4/4'; A.S.root=o.root!=null?o.root:pick([4,9,2,0,7]); A.S.scale=o.scale||pick(['minor','major']); const k={root:A.S.root,scale:E.SCALE_BY_ID[A.S.scale]}; A.S.prog=l.map(x=>({ch:E.parseRoman(x,k),beats:o.beats||(A.S.meter==='3/4'?3:4),inv:'auto',oct:0,lock:false})); A.syncCur(); return E.scalePcs(k); };
const set=o=>{ A.S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,o); }, evs=()=>A.buildEvents().gtr.filter(e=>!G.isKey(e[5])), str=e=>e[5]&7, art=e=>G.untag(e[5]).art;
A.S.M.playChords=false; Object.assign(A.S.R,{bass:'with',piano:null,push:0,swing:0,human:0}); A.S.gtr={plug:'general'};
for(const id of NEW) ok(RH.GUITAR_STYLES.some(s=>s.id===id)&&RH.riffOf(id),'there '+id);

// 1. every phrase: beats of the right length, notes that fit its letters; 4/4 and 3/4 fill the bar
for(const id of NEW) for(const meter of ['4/4','3/4']) for(let s=1;s<=60;s++) for(const amt of [0,0.3,0.5,0.9]) { const key=song(['I','IV','V','I'],{meter,scale:'major'}); set({style:id,seed:s,amt}); const ev=evs(), B=meter==='3/4'?3:4, bad=ev.filter(e=>!key.includes(m12(e[2]))&&!(id==='shuffle')); ok(!bad.length,'in the key '+[id,meter,s,amt],bad.slice(0,3)); for(let b=0;b<4;b++) ok(ev.some(e=>Math.abs(e[0]-b*B)<0.03),'every bar begins '+[id,meter,s,amt,b]);
  const n=ev.length; ok(n>=8,'enough to hear '+[id,meter,s,amt],n); }

// 2. boom-chick: root, chord, fifth, chord. The low notes one at a time, on the low strings; chords above them
for(const root of [0,2,4,7,9]) for(const tuning of TUN) { song(['I','IV','V','I'],{root,scale:'major'}); A.S.gtr={plug:'general',tuning}; for(let s=1;s<12;s++) { set({style:'country',seed:s,amt:0.1}); const ev=evs(); A.S.prog.forEach((sl,i)=>{ const at=t=>ev.filter(e=>Math.abs(e[0]-i*4-t)<0.03), a=at(0), b=at(2); ok(a.length===1&&m12(a[0][2])===sl.ch.root&&str(a[0])>=4,'the root '+[root,tuning,s,i],a); if(b.length===1) ok(m12(b[0][2])===m12(sl.ch.root+7)&&str(b[0])>=4,'then the fifth '+[root,tuning,s,i],b);
    ok(ev.filter(e=>Math.abs(e[0]-i*4-1)<0.05).length>=2,'then a chord '+[root,s,i]); }); } }
A.S.gtr={plug:'general'}; { let low=0,all=0; song(['I'],{root:0,scale:'major'}); for(let s=1;s<20;s++){ set({style:'country',seed:s,amt:0.1}); const ev=evs(), a=ev.find(e=>e[0]<0.03), b=ev.find(e=>Math.abs(e[0]-2)<0.03&&str(e)>=4); if(b){ all++; if(b[2]<a[2]) low++; } } ok(all>5&&low===all,'C goes down to the low G',[low,all]); }
// over another bass note that note stays
{ song(['I'],{root:0,scale:'major'}); A.S.prog[0].ch=Object.assign({},A.S.prog[0].ch,{bass:4}); A.S.prog[0].beats=8; A.syncCur(); set({style:'country',seed:2}); const l=evs().filter(e=>str(e)>=5); ok(l.length&&l.every(e=>m12(e[2])===4),'C/E keeps its E',l.map(e=>e[2])); }

// 3. the shuffle turns Swing up and gives it back; one you set stays
{ song(['I','IV'],{root:4,scale:'major'}); set({style:'rock8'}); A.S.R.swing=0; chg('gsel','style','shuffle'); ok(A.S.R.swing===0.8,'swing on',A.S.R.swing); const off=evs().map(e=>+(e[0]%1).toFixed(2)); ok(off.some(x=>x>0.6&&x<0.68)&&!off.some(x=>Math.abs(x-0.5)<0.02),'long, short',off.slice(0,8)); chg('gsel','style','slowblues'); ok(A.S.R.swing===0.8,'between shuffles it stays'); chg('gsel','style','rock8'); ok(A.S.R.swing===0,'and gone'); A.S.R.swing=0.3; chg('gsel','style','shuffle'); ok(A.S.R.swing===0.3,'your own stays'); chg('gsel','style','punk'); ok(A.S.R.swing===0.3,'afterwards too'); A.S.R.swing=0;
  A.S.meter='6/8'; set({style:'rock8'}); chg('gsel','style','shuffle'); ok(A.S.R.swing===0,'6/8 needs none'); }

// 4. my riff and locks: what the style plays, note for note
for(const id of NEW) for(let s=1;s<=30;s++) { const meter=s%3?'4/4':'3/4'; song(pick([['I','vi','IV','V'],['I','IV','V','I']]),{meter,scale:'major'}); set({style:id,seed:s,fill:'off',amt:pick([0.1,0.5,0.9])}); const was=evs().map(e=>[+e[0].toFixed(3),e[2]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]); const amt=g().amt;
  for(let b=0;b<4;b++) act('glock',{v:String(b)}); const lk=evs().map(e=>[+e[0].toFixed(3),e[2]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]); ok(J(lk)===J(was),'locked bars sound the same '+[id,meter,s,amt],[was.filter((e,i)=>J(e)!==J(lk[i])).slice(0,3),lk.filter((e,i)=>J(e)!==J(was[i])).slice(0,3)]);
  g().locks=null; act('rfsrc',{v:'riff'}); ok(g().src==='riff','my riff is on '+id); const mine=evs().map(e=>[+e[0].toFixed(3),e[2]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]); ok(J(mine)===J(was),'my riff sounds the same '+[id,meter,s,amt],[was.filter((e,i)=>J(e)!==J(mine[i])).slice(0,3),mine.filter((e,i)=>J(e)!==J(was[i])).slice(0,3)]); }

// 5. everything together: meters, plugins, shapes, Push, swing, Humanize
const B4={'4/4':4,'3/4':3,'6/8':3,'12/8':6,'5/4':5,'7/8':3.5};
for(const id of NEW) for(const meter of Object.keys(B4)) for(const plug of ['general','odin3','odinari']) for(const shape of RH.GUITAR_SHAPE.map(x=>x[0])) { A.S.gtr={plug,tuning:pick(TUN),str:pick(['auto','chords','single','off']),pow:pick(['auto','key','strings'])}; song(['I','vi','ii°','V'],{meter,beats:pick([B4[meter],2,1]),scale:pick(['major','minor'])}); set({style:id,shape,amt:rnd(),seed:Math.floor(rnd()*9999),fill:pick(['auto','lots','off'])}); Object.assign(A.S.R,{push:pick([0,0.5]),swing:pick([0,0.8]),human:pick([0,0.4])}); const t=[id,meter,plug,shape]; let ev; try{ ev=evs(); }catch(e){ ok(0,'throws '+t,String(e.stack)); continue; }
  ok(ev.length&&ev.every(e=>e.slice(0,4).every(Number.isFinite)&&e[1]>0&&e[2]>20&&e[2]<110),'whole notes '+t); const last={}; let two=null; ev.filter(e=>G.isTag(e[5])&&str(e)).sort((a,b)=>a[0]-b[0]).forEach(e=>{ const q=last[str(e)]; if(q&&!/slide|hammer|pull/.test(art(e))&&q[0]+q[1]>e[0]+0.001) two=[q,e]; last[str(e)]=e; }); ok(!two,'a string sounds once '+t,two); }
Object.assign(A.S.R,{push:0,swing:0,human:0}); A.S.gtr={plug:'general'};

// 6. the menu, Idea, the bass
A.S.view='guitar'; song(['I'],{}); set({style:'country'}); { const h=A.renderRhythm(); ok(/label="Pop and indie"/.test(h)&&/label="Blues and country"/.test(h)&&NEW.every(id=>(h.match(new RegExp('value="'+id+'"','g'))||[]).length===1),'each once in the menu'); }
let hit=0; for(let k=0;k<150;k++){ set({style:'strum'}); act('idea'); if(g()&&NEW.includes(g().style)) hit++; try{ A.buildEvents(); }catch(e){ ok(0,'idea throws',String(e.stack)); } } ok(hit>8,'Idea finds them',hit);
{ // what the test must notice, and three more cases
  const m12=x=>((x%12)+12)%12, low=(t0,t1)=>{ const by={}; evs().filter(e=>e[0]>=t0-0.01&&e[0]<t1-0.01).forEach(e=>{ const k=Math.round(e[0]*12); if(by[k]==null||e[2]<by[k]) by[k]=e[2]; }); return Object.keys(by).map(Number).sort((a,b)=>a-b).map(k=>[k/12,by[k]]); };
  Object.assign(A.S.R,{bass:'with',piano:null,push:0,swing:0,human:0}); A.S.gtr={plug:'general'};
  // Indie octaves move away from the root inside a chord, and every chord begins at home
  { song(['I','IV','V','I'],{root:7,scale:'major'}); set({style:'indieoct',seed:3,amt:0.5}); const roots=[7,0,2,7]; let away=0; for(let b=0;b<4;b++){ const l=low(b*4,b*4+4); ok(m12(l[0][1])===roots[b],'indie octaves: a chord begins on its root',[b,l[0]]); away+=l.filter(x=>m12(x[1])!==roots[b]).length; } ok(away>=4,'indie octaves step away from the root',away); }
  // Country sixths: neighbour pairs that are not the chord's, coming home again; the low note alternates root and fifth
  { song(['I','IV'],{root:7,scale:'major'}); set({style:'country6',seed:3,amt:0.5}); const l=evs().filter(e=>e[0]<4), hi=l.filter(e=>str(e)<=4), tones=[7,11,2]; ok(hi.some(e=>!tones.includes(m12(e[2]))),'country sixths: a neighbour pair',hi.map(e=>e[2])); ok(tones.includes(m12(hi[hi.length-1][2])),'and home again',hi.map(e=>e[2])); const lo=l.filter(e=>str(e)>=5).map(e=>m12(e[2])); ok(lo.includes(7)&&lo.includes(2),'root and fifth below',lo); }
  // the shuffle style by itself: the fifth on beats 1 and 3, the sixth on 2 and 4
  { song(['I','IV'],{root:9,scale:'major'}); set({style:'shuffle',seed:3,amt:0.5}); const iv=t=>{ const x=evs().filter(e=>Math.abs(e[0]-t)<0.03).map(e=>e[2]).sort((a,b)=>a-b); return x.length===2?x[1]-x[0]:null; }; ok(iv(0)===7&&iv(2)===7&&iv(1)===9&&iv(3)===9,'shuffle: 5 5 6 6 on the beats',[0,1,2,3].map(iv)); }
  // a swung style has no 16ths between its 8ths, however busy
  for(const id of ['shuffle','slowblues']) for(const seed of [1,2,3,4,5,6]) { song(['I','IV','V','I'],{root:7,scale:'major'}); set({style:id,seed,amt:0.95,tech:'off'}); const odd=evs().filter(e=>{ const f=m12(Math.round(e[0]*24))%12; return f===6+0||false; }); const off=evs().filter(e=>{ const q=Math.round(e[0]*4)/4; return Math.abs(e[0]-q)<0.02&&Math.round(q*4)%2===1; }); ok(!off.length,'no 16th strokes in '+id,off.slice(0,3).map(e=>e[0])); }
  // the bass player under Country boom-chick: root and fifth, two to the bar (it grooved in 16ths); under Country sixths it does not follow the neighbour pairs
  { song(['I','IV','V','I'],{root:7,scale:'major'}); A.S.R.bass='gen'; A.S.M.playBass=true; act('bkind',{v:'player'}); const bs=()=>A.buildEvents().back.filter(e=>e[4]===2).sort((a,b)=>a[0]-b[0]);
    set({style:'country',seed:3,amt:0.5}); A.syncCur(); const c=bs().filter(e=>e[0]<8); ok(c.length===4&&c.every(e=>Math.abs(e[0]%2)<0.02),'country: the bass plays on 1 and 3',c.map(e=>[e[0],e[2]])); ok(m12(c[0][2])===7&&m12(c[1][2])===2&&m12(c[2][2])===0&&m12(c[3][2])===7,'root and fifth',c.map(e=>e[2]));
    set({style:'country6',seed:3,amt:0.5}); A.S.R.bassGen.play='lock'; A.syncCur(); const d=bs().filter(e=>e[0]<4); ok(d.length>3&&d.every(e=>[7,2].includes(m12(e[2]))),'country sixths: the bass keeps to root and fifth',d.map(e=>e[2])); delete A.S.R.bassGen.play; A.S.R.bass='with'; }
  // one part leaving its shuffle does not take away the swing the other still needs
  { song(['I','IV'],{root:4,scale:'major'}); A.S.R.piano={on:true,style:'boogie',lh:'auto',rh:'auto',amt:0.5,seed:3}; A.S.R.swing=0.8; set({style:'shuffle'}); A.syncCur(); chg('gsel','style','rock8'); ok(A.S.R.swing===0.8,'the Blues piano keeps its swing when the guitar leaves the shuffle',A.S.R.swing); A.S.R.piano=null; A.S.R.swing=0; A.syncCur(); }
}
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
