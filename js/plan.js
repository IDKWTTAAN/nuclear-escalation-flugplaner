'use strict';
/* Teamplanung ohne Oberflaeche, damit sie sich einzeln testen laesst.
   Eine Flugabwehr schafft in einer Welle nur eine begrenzte Zahl Waffen (cap). Was darueber hinausgeht, kommt durch. Deshalb erst saettigen, dann mit
   Bomben oder Raketen hinein. Die Zahlen sind Schaetzungen aus denselben Werten wie die Abfangquote der Einzelplanung */
const TEAM=(()=>{
  const FAR=o=>!['gun','nuke','rocket','bomb','drag','cluster'].includes(o.k)&&o.d>=6000,VM={arm:700,agm:330,glide:260,gps:240,cruise:240,asm:280,lgb:240,tv:260,rocket:450,bomb:200,drag:180,cluster:180,gun:900};
  const cap=g=>g<=.05?0:1.5+g*3.2;
  /* Wirkung je Waffe, die ankommt: Treffsicherheit mal Sprengkraft, 1 = etwa ein Radar oder Werfer */
  const EFF=o=>{const m=o.m||20,big=Math.min(1.6,.35+m/260);return{arm:1,glide:big,gps:big,cruise:1.8,agm:.75,lgb:big,tv:big,asm:1.6,rocket:o.f==='gun'?.02:Math.min(.4,.05+m/60),nuke:6,bomb:.45*big,drag:.6*big,cluster:.8*big}[o.k]||.4};
  const NEED=5;
  /* w: [{m,o|null}] Wert der Kombination: erwartete Treffer, davon abgezogen das Risiko aller */
  function value(w,g){const bait=w.some(q=>q.r==='bait'),C=cap(g)*(bait?.8:1),far=w.filter(q=>q.o&&FAR(q.o)),N=far.reduce((a,q)=>a+q.o.n,0),full=C?Math.min(1,N/C):1;let A=0,arm=0,risk=0,near=0;
    for(const q of w){if(!q.o){risk+=q.r==='bait'?1.2:1.5;continue}const f=FAR(q.o),p=f?1-Math.min(1-q.o.p,N?C/N:1):1-(1-q.o.p)*(1-.85*full),a=q.o.n*p*EFF(q.o);if(q.o.k==='arm')arm+=a;else A+=a;if(!f)near++;
      risk+=q.o.risk*(f?1:1-.45*(far.length?full:0))*(bait?.85:1)}
    /* Anti-Radar-Raketen treffen nur das Radar, die Werfer stehen danach noch */
    const hit=1-Math.exp(-(A+Math.min(1.3,arm))/NEED);return{s:hit-Math.min(risk,30)*.04+(far.length&&near?.05*full:0),hit,full,N,C}}
  /* eng: Antwort des Rechners, ov: {id:Rolle} vom Commander festgelegt, sam: Ziel wird von SAMs gedeckt */
  function assign(eng,ov={},n=eng.m.length){const M=eng.m,opt=M.map(m=>{const want=ov[m.id],L=m.o.slice().sort((a,b)=>b.fit*Math.exp(-b.risk*.5)-a.fit*Math.exp(-a.risk*.5));
      let K=L.map(o=>({m,o,r:null}));if(want==='sat')K=K.filter(q=>FAR(q.o)&&q.o.k!=='arm');if(want==='sead')K=K.filter(q=>q.o.k==='arm');if(want==='strike')K=K.filter(q=>q.o.k!=='arm'&&!FAR(q.o)).concat(K.filter(q=>FAR(q.o)&&q.o.k!=='arm'));
      if(want==='bait'||want==='cover')K=[{m,o:null,r:want}];else if(!want){K=K.slice(0,5);if(eng.bait&&n>1&&!Object.values(ov).includes('bait'))K.push({m,o:null,r:'bait'});K.push({m,o:null,r:'cover'})}
      return K.length?K:[{m,o:null,r:'cover'}]});
    let best=null;const go=(i,w)=>{if(i===opt.length){const armed=w.filter(q=>q.o).length;if(!armed&&!Object.keys(ov).length)return;if(w.filter(q=>q.r==='bait').length>1&&!Object.keys(ov).length)return;const v=value(w,eng.g);if(!best||v.s>best.v.s)best={v,w:w.slice()};return}for(const k of opt[i]){w.push(k);go(i+1,w);w.pop()}};
    go(0,[]);if(!best)best={v:value([],eng.g),w:M.map(m=>({m,o:null,r:'cover'}))};
    const near=best.w.some(q=>q.o&&!FAR(q.o));
    for(const q of best.w)if(q.o)q.r=ov[q.m.id]&&!['bait','cover'].includes(ov[q.m.id])?ov[q.m.id]:q.o.k==='arm'?'sead':FAR(q.o)?(near||best.w.filter(a=>a.o).length>1?'sat':'strike'):'strike';
    /* Einschlag relativ zur Sollzeit: ARM zuerst, dann die grosse Welle, danach die Angreifer nacheinander */
    let k=0;for(const q of best.w)q.e=q.r==='bait'?-45:q.r==='cover'?-30:q.r==='sead'?-12:q.r==='sat'?0:8+8*k++;
    return{w:best.w,s:best.v.s,p:Math.round(best.v.hit*100),full:best.v.full,N:best.v.N,C:best.v.C}}
  const fly=o=>o?Math.round(o.d/(VM[o.k]||260)):0;
  /* Gruppen zu dritt, bei Rest lieber eine Vierergruppe als einer allein */
  function groups(n){const L=[];let r=n;while(r>0){const k=r===4||r===2?r:r===5?3:Math.min(3,r);L.push(k);r-=k}return L}
  return{assign,value,cap,fly,FAR,groups}})();
if(typeof module!=='undefined')module.exports=TEAM;
