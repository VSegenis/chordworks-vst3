// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
/* Two-note shapes of the guitar: thirds, sixths, the blues shuffle.   node twonote.js */
const load=require('./page.js'), J=JSON.stringify; let pass=0, fail=0; const ok=(c,m,x)=>{ if(c) pass++; else { fail++; if(fail<25) console.log('FAIL '+m,x===undefined?'':J(x).slice(0,500)); } };
let seed=11, heard=0, pairs=0; const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }, pick=l=>l[Math.floor(rnd()*l.length)], m12=x=>((x%12)+12)%12;
const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); const {RH,E}=A, G=RH.G;
const TWO=['third','sixth'], NEW=[...TWO,'boogie'], STY=RH.GUITAR_STYLES.map(s=>s.id), TUN=G.TUNINGS.map(x=>x[0]);
const song=(l,o)=>{ o=o||{}; A.S.meter=o.meter||'4/4'; A.S.root=o.root!=null?o.root:pick([4,9,2,0,7]); A.S.scale=o.scale||pick(['minor','major']); const k={root:A.S.root,scale:E.SCALE_BY_ID[A.S.scale]}; A.S.prog=l.map(x=>({ch:typeof x==='string'?E.parseRoman(x,k):x,beats:o.beats||(A.S.meter==='3/4'?3:4),inv:'auto',oct:0,lock:false})); A.syncCur(); return E.scalePcs(k); };
const set=o=>{ A.S.R.guitar=Object.assign({},RH.GUITAR_DEFAULTS,{seed:3},o); }, evs=()=>A.buildEvents().gtr, plan=()=>G.plan(A.SP?A.SP():A.S.prog,null,Object.assign({},A.S.R,{_gtr:G.plug(A.S.gtr),_keys:null}),RH.guitarNorm(A.S.R.guitar));
A.S.M.playChords=false; Object.assign(A.S.R,{bass:'with',piano:null,push:0,swing:0,human:0});

// 1. the grips: every chord type, root, tuning and place on the neck
for(const shape of NEW) for(const T of E.TYPES) for(let r=0;r<12;r++) for(const tuning of TUN) { const pos=pick(['auto','low','mid','high']), ch={root:r,t:T.id}, open=G.OPEN(tuning), p=G.plan([{ch,beats:4}],null,{_gtr:{tuning}},RH.guitarNorm({on:true,style:'strum',shape,pos}))[0], n=p.notes, id=[shape,T.id,r,tuning,pos];
  ok(n.length===2||shape!=='boogie'&&n.length>=1,'two notes '+id,n); ok(n.every(x=>x.p===open[6-x.s]+x.f&&x.f>=0&&x.f<=15&&x.s>=1),'on the neck '+id,n); const f=n.map(x=>x.f).filter(x=>x); ok(f.length<2||Math.max(...f)-Math.min(...f)<=3,'a hand can hold it '+id,n);
  if(shape==='boogie') { ok(m12(n[0].p)===r&&n[0].s>=(pos==='high'?4:5),'the root on a low string '+id,n); continue; }
  if(!p.two) continue; const pcs=E.chordPcs(ch), d=n[1].p-n[0].p; ok(n.every(x=>pcs.includes(m12(x.p))),'notes of the chord '+id,n); ok(n[0].s-n[1].s===(shape==='third'?1:2),'the strings '+id,n); ok(p.low&&p.low.s>=5&&m12(p.low.p)===r,'the root below '+id,p.low);
  const iv=E.chordIv(ch).map(m12), want=shape==='third'?[3,4]:[8,9]; if((iv.includes(3)||iv.includes(4))&&iv.includes(0)) ok(want.includes(d),'a real '+shape+' '+id,[d,n]); }

// 2. my riff: every letter, moved up and down the key; the pairs stay thirds and sixths of the key
const {OPEN}=G; const L='PMHCRTYXSUDZIBEFVWGJL';
for(const shape of NEW) for(const plug of ['general','odin3','odinari']) for(let k=0;k<60;k++){ const key=song(pick([['I','IV','V'],['i','VI','v'],['I','vi']]),{}), tuning=pick(TUN); A.S.gtr={plug,tuning}; const bar=Array.from({length:4},()=>pick(L.split(''))+pick(['---','-'+pick(L.split(''))+'-','-'+pick(L.split(''))+pick(['.','-'])])).join(' '), nt=Array.from({length:4},()=>pick(['0000','0000','2020','1010','a0a0','3050','g070'])).join(' ');
  set({style:'riff',shape,riff:{from:'rock8',bars:[bar],nt:[nt],wide:pick([0,1])},src:'riff'}); const ev=evs(), id=[shape,plug,bar,nt,tuning]; ok(ev.length>0,'it plays '+id); ok(ev.every(e=>e.slice(0,4).every(Number.isFinite)&&e[1]>0&&e[2]>=0&&e[2]<=127),'whole notes '+id); }
A.S.gtr={plug:'general'};
for(const shape of TWO) for(let m=-7;m<=12;m++) for(const scale of ['major','minor']) { const c=RH.riffStep?'gfedcba0123456789ABC'[m+7]:'0', key=song([scale==='major'?'I':'i'],{scale}); set({style:'rock8',shape,own:1,src:'riff',riff:{from:'rock8',bars:['P--- H--- P--- M---'],nt:[(c+'000 ').repeat(4).trim()],wide:1}}); const n=RH.guitarNorm(A.S.R.guitar); ok(n.src==='riff','my riff is on'); const by={}; evs().forEach(e=>{ const t=Math.round(e[0]); (by[t]=by[t]||[]).push(e[2]); });
  for(const [t,l] of Object.entries(by)) { l.sort((a,b)=>a-b); if(l.length!==2) continue; pairs++; ok(l.every(p=>key.includes(m12(p))),'in the key '+[shape,m,scale,t],l); ok((shape==='third'?[3,4,5,6]:[8,9,10,6,7]).includes(l[1]-l[0]),'still a '+shape+' '+[m,scale,t],l); } }

// 3. the shuffle: root and fifth on one beat, root and sixth (or flat seventh) on the next, never the plugin's own power chord; low mutes and single notes on the root
for(const plug of ['general','odin3','odinari']) for(const pow of ['auto','key','strings']) for(const scale of ['major','minor']) { song([scale==='major'?'I':'i'],{scale}); A.S.gtr={plug,pow}; set({style:'rock8',shape:'boogie',move:'off',fill:'off',tech:'off'}); const ev=evs(), raw=ev.filter(e=>!G.isKey(e[5])), by={}; raw.forEach(e=>{ const t=Math.floor(e[0]+0.03); (by[t]=by[t]||new Set()).add(e[2]); }); const d=t=>{ const l=[...(by[t]||[])].sort((a,b)=>a-b); return l.length===2?l[1]-l[0]:l.length; };
  ok(raw.every(e=>!G.isTag(e[5])||G.untag(e[5]).cp!==3),'written in full '+[plug,pow]); const K=G.PLUGS.find(x=>x.id===plug).pow; if(K) ok(!ev.some(e=>G.isKey(e[5])&&K.keys.includes(e[2])),'no power chord key '+[plug,pow]); const seen=[0,1,2,3].map(d); ok(seen[0]===7&&[9,10].includes(seen[1]),'5 then 6 '+[plug,pow,scale],seen); }

// 4. every style, meter and plugin with every new shape: sound notes, one note a string, the clip the same as what plays, no error in strict mode; the bass still plays the root
const B4={'4/4':4,'3/4':3,'6/8':3,'12/8':6,'5/4':5,'7/8':3.5};
for(const shape of NEW) for(const st of STY) for(const meter of Object.keys(B4)) { A.S.gtr={plug:pick(['general','odin3','odinari']),tuning:pick(TUN)}; song(['I','vi','IV','V'],{meter,beats:B4[meter],scale:'major'}); set({style:st,shape,amt:rnd(),seed:Math.floor(rnd()*9999)}); Object.assign(A.S.R,{push:pick([0,0.5]),swing:pick([0,0.7])}); let ev; try{ ev=evs(); }catch(e){ ok(0,'throws '+[shape,st,meter],String(e.stack)); continue; } const id=[shape,st,meter,A.S.gtr.plug];
  ok(ev.length&&ev.every(e=>e.slice(0,4).every(Number.isFinite)&&e[1]>0),'whole notes '+id); const last={}; ev.filter(e=>G.isTag(e[5])&&(e[5]&7)).sort((a,b)=>a[0]-b[0]).forEach(e=>{ const s=e[5]&7,q=last[s]; if(q&&!/slide|hammer|pull/.test(G.untag(e[5]).art)&&q[0]+q[1]>e[0]+0.001) ok(0,'a string sounds twice '+id,[q,e]); last[s]=e; }); ok(1);
  const x=J(RH.guitarNorm(JSON.parse(J(A.S.R.guitar)))); ok(JSON.parse(x).shape===shape,'saved'); }
Object.assign(A.S.R,{push:0,swing:0}); A.S.gtr={plug:'general'};
for(const shape of TWO) for(const st of ['rock8','strum','punk','chug8']) for(let k=0;k<8;k++) { song(['I','vi','IV','V'],{scale:'major',root:k}); const S0=A.S.R; Object.assign(S0,{bass:'gen',bassGen:Object.assign({},RH.BASS_DEFAULTS,{kind:'player',play:'lock'})}); set({style:st,shape,move:'off',tech:'off',fill:'off',seed:k}); const b=A.buildEvents(), all=[].concat(...Object.values(b).filter(Array.isArray)).filter(e=>Array.isArray(e)&&e[4]===2); A.S.prog.forEach((s,i)=>{ const f=all.filter(e=>e[0]>=i*4-0.05&&e[0]<i*4+0.3).sort((x,y)=>x[0]-y[0])[0]; if(f) heard++; if(f) ok(m12(f[2])===m12(s.ch.root),'the bass has the root '+[shape,st,k,i],[f[2],s.ch.root]); }); S0.bass='with'; S0.bassGen=null; }
A.S.view='guitar'; song(['I'],{}); set({style:'strum',shape:'sixth'}); { const h=A.renderRhythm();   /* (the page, where the Shape menu is: the harness now also hands out the riff card alone, which has no menus) */ ok(/Sixths/.test(h)&&/Blues shuffle/.test(h),'in the menu'); }
ok(heard===256,'the bass was heard',heard); ok(pairs>200,'moved pairs were heard',pairs);
{ // more cases
  const open=G.OPEN('std'), notes=()=>evs().filter(e=>G.isTag(e[5])).map(e=>Object.assign({t:e[0],p:e[2]},G.untag(e[5]))).sort((a,b)=>a.t-b.t||a.p-b.p);
  // a muted chord under thirds or sixths is the muted root on a low string (it was the pair, muted, on the high strings: the riff lost its low engine)
  for(const shape of TWO) { song(['I','vi','IV','V'],{root:0,scale:'major'}); A.S.gtr={plug:'general',tuning:'std'}; set({on:true,src:'riff',shape,strum:0,riff:{from:'rock8',bars:['P-M- M-M- P-M- M-M-']}}); const l=notes().filter(e=>e.t<4), mu=l.filter(e=>e.art==='pm'), op=l.filter(e=>e.art==='open');
    ok(mu.length===6&&mu.every(e=>e.str>=5&&m12(e.p)===0),'muted chords: the muted root, low',[shape,mu.map(e=>[e.str,e.p])]); ok(op.length===4&&op.every(e=>e.str<=4),'the open strokes: the pair',[shape,op.map(e=>[e.str,e.p])]); }
  // voice leading: two open strings count as a place on the neck, so a line at the fifth fret does not drop to them (C, Am, F, then G on the open G and B strings, a seventh down)
  for(const shape of TWO) { song(['I','vi','IV','V'],{root:0,scale:'major'}); set({on:true,style:'strum',shape,strum:0}); const tops=[0,4,8,12].map(t=>Math.max(...notes().filter(e=>e.t>=t&&e.t<t+0.1).map(e=>e.p))), jump=Math.max(...tops.slice(1).map((p,k)=>Math.abs(p-tops[k]))); ok(jump<=5,'the top note moves by a fourth at most from chord to chord',[shape,tops]); }
}
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
