// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
// 🎲 Again in the style of the template (a check box under ✦ Generate…). node follow.js
const load=require('./page.js'),J=JSON.stringify; let pass=0,fail=0; const ok=(c,m,x)=>{ if(c) pass++; else if(++fail<25) console.log('FAIL',m,x===undefined?'':J(x).slice(0,400)); };
const A=load({max:true,both:true}); A.inlets.nostate(); A.S.hintDone=true; A.ensureSections(); const {E}=A,S=A.S,T=E.TEMPLATES,ids=l=>l.map(E.chordKey),prog=()=>ids(S.prog.map(s=>s.ch));
const toksOf=st=>st.alts?[...new Set(st.alts.join(' ').split(' '))]:st.next.map(x=>x.split('>')[0]);
{ const all=[].concat(...E.TEMPLATE_STYLES.map(s=>s.of)); ok(all.length===T.length&&new Set(all).size===T.length&&T.every(t=>all.includes(t[0])),'every template has a style, once');
  for(const st of E.TEMPLATE_STYLES) { const t=toksOf(st); for(const x of t) ok(!!E.parseRoman(x,{root:4,scale:E.SCALE_BY_ID.minor}),'a chord',x); if(st.next) st.next.forEach(x=>x.split('>')[1].split(' ').forEach(y=>ok(t.includes(y.split('*')[0]),'no dead end',[st.of[0],y]))); if(st.end) ok(t.includes(st.end),'its rest',st.of); if(st.next) st.of.forEach(n=>E.templateToks(T.find(q=>q[0]===n)).forEach((x,i,a)=>ok(t.includes(x)||i&&x===a[0],'the template is of its own style',[n,x]))); } }
for(const t of T) for(const [root,scale] of [[4,'minor'],[10,'major']]) { const k={root,scale:E.SCALE_BY_ID[scale]},st=E.templateStyle(t[0]),own=new Set(toksOf(st).map(x=>E.chordKey(E.parseRoman(x,k)))),home=E.parseRoman(st.end||toksOf(st)[0],k).root,seen=new Set();
  const edge={}; if(st.next) st.next.forEach(x=>{ const [a,b]=x.split('>'); edge[E.chordKey(E.parseRoman(a,k))]=b.split(' ').map(y=>E.chordKey(E.parseRoman(y.split('*')[0],k))); });
  for(let seed=1;seed<=30;seed++) for(const ending of ['loop','resolve','free']) for(const n of [t[1].split(' ').length,2,8]) { const id=[t[0],root,seed,ending,n],l=E.templateLike(t[0],k,{length:n,ending,startTonic:seed%2>0,seed:seed*131,avoid:[]}),c=ids(l); ok(l.length===n&&l.every(x=>x&&Number.isInteger(x.root)),'as many chords as asked',id); ok(c.every(x=>own.has(x)),'only chords of the style',id.concat(c)); seen.add(J(c));
    if(st.next) { if(n>2||ending!=='resolve') ok(c.every((x,i)=>!i||edge[c[i-1]].includes(c[i])||ending==='resolve'&&i===n-1&&x===c[i-1]),'only its steps',id.concat(c)); if(n>2) ok(new Set(c).size>=Math.min(3,n),'not one chord over and over',id.concat(c)); if(ending==='resolve') ok(l[n-1].root===home,'comes to rest',id.concat(c)); if(ending==='loop'&&n>2) ok(edge[c[n-1]].includes(c[0]),'leads back',id.concat(c)); } }
  ok(seen.size>=(st.alts?5:20),'many of them',[t[0],seen.size]); }
{ // different kinds do not answer the same: the typical chord of each
  const k={root:4,scale:E.SCALE_BY_ID.minor},has=(n,tok)=>{ const w=E.chordKey(E.parseRoman(tok,k)); for(let s=1;s<=25;s++) ok(ids(E.templateLike(n,k,{length:4,ending:'loop',seed:s*7})).includes(w),n+' has its '+tok,s); };
  has('Gothic organ','vii°7'); has('Neapolitan drama','♭II/IV'); has('Phrygian vamp','♭II'); has('Backdoor ii–V','♭VII7'); has('Creep (chromatic mediant)','III'); }
// ---- the page
const tpl=n=>A.ACT.tpl({dataset:{v:String(T.findIndex(t=>t[0]===n))}}),box=v=>A.ACT.gfollow({checked:v}),again=()=>A.ACT.quickgen({dataset:{}}),styleHas=n=>{ const own=new Set(toksOf(E.templateStyle(n)).map(x=>E.chordKey(E.parseRoman(x,{root:S.root,scale:E.SCALE_BY_ID[S.scale]})))); return prog().every(x=>own.has(x)); };
S.view='chords'; S.root=4; S.scale='minor';
ok(!S.gen.follow,'off from the start'); tpl('Thrash'); for(let i=0;i<20;i++) { again(); ok(S.prog.length===S.gen.length&&!S.prog.some(s=>s.ch.t==='5'),'off: as it always was',prog()); }
box(true); again(); ok(!S.prog.some(s=>s.ch.t==='5'),'on, but the chords there are generated ones: those go on');
tpl('Thrash'); let was=J(prog()); for(let i=0;i<40;i++) { again(); ok(styleHas('Thrash')&&S.prog.length===4,'on: power chords of its kind',prog()); ok(J(prog())!==was,'something else each time',prog()); was=J(prog()); }
A.ACT.undo({dataset:{}}); ok(J(prog())!==was,'one undo step'); 
tpl('Thrash'); S.prog[1].lock=true; S.prog[1].beats=2; const lk=E.chordKey(S.prog[1].ch); for(let i=0;i<30;i++) { again(); ok(prog()[1]===lk&&S.prog[1].lock&&S.prog[1].beats===2&&styleHas('Thrash'),'a locked chord stays',prog()); }
S.prog.forEach(s=>s.lock=true); again(); ok(S.prog.length===4&&styleHas('Thrash'),'all locked: nothing breaks'); S.prog.forEach(s=>s.lock=false);
tpl('12-bar blues'); again(); ok(S.prog.length===12&&styleHas('12-bar blues'),'keeps the length of the template',S.prog.length); A.ACT.glen({dataset:{v:'8'}}); again(); ok(S.prog.length===8,'…until you choose one',S.prog.length);
tpl('Gothic organ'); A.ACT.gen({dataset:{}}); again(); ok(S.gen.like===undefined,'✦ Generate starts afresh'); tpl('Gothic organ'); box(false); again(); ok(S.gen.like===undefined,'off: Again is free, and so is the next one');
for(const bad of [5,'x',null,{name:'nope'},{name:'Thrash',n:'z'},{name:'Thrash',n:-4},{name:'Thrash',n:1e9},{name:'__proto__'},[]]) { S.gen.follow=true; S.gen.like=bad; again(); ok(S.prog.length>0&&S.prog.length<=16,'whatever was saved',[bad,S.prog.length]); }
S.gen.follow=true; tpl('Lament bass'); S.gen.bassMotion='smooth'; again(); ok(styleHas('Lament bass'),'its own slash chords stay',prog()); S.gen.bassMotion='roots';
A.ACT.idea({dataset:{}}); ok(S.gen.like===undefined,'✦ Idea too makes chords of its own');
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
