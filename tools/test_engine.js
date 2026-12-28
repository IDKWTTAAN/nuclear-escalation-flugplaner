// node tools/test_engine.js  (braucht python3+Pillow zum Dekodieren der Raster)
const {Engine}=require('../js/engine.js'),fs=require('fs'),cp=require('child_process');
const E=new Engine();E.data=JSON.parse(fs.readFileSync(__dirname+'/../data/maps.json'));
const P0={v0:1150,chaff:1,flare:1,rwr:1,maw:0,lo:0,a2a:1};
for(const id in E.data.maps){E.data.maps[id].id=id;
  const b=cp.execFileSync('python3',['-c',`import sys;from PIL import Image;sys.stdout.buffer.write(Image.open('${__dirname}/../data/h_${id}.webp').convert('RGBA').tobytes())`],{maxBuffer:1e8});
  E.setMap(id,E.data.maps[id],b);
  for(const era of [0,3,8])for(const variant of ['a']){
    const st={map:id,variant,team:1,era,phase:1,P:P0,kills:[],dead:[],spawn:null};
    const c=(f,k,n,w={})=>({f,k,n,w}),roles={sead:[...(era?[c('arm','arm',4,{r:100000,l:40000})]:[]),c('rak','rocket',57),c('bom','drag',12)],depot:[c('bom','drag',12)],field:[c('bom','bomb',12)],cas:[c('rak','rocket',57),c('agm','agm',4,{r:24000})]};
    let t=Date.now();const R=E.rank(st,roles);const t1=Date.now()-t;
    const show=q=>E.data.maps[id].v[variant][q.oi].k+q.oi+' r'+q.risk.toFixed(2)+' p'+q.pts;
    console.log('\n##',id,'era',era,t1+'ms','ziele',R.length,'| top',R.slice(0,5).map(show).join(', '),'| riskant',[...R].sort((a,b)=>b.risk-a.risk).slice(0,4).map(show).join(', '));
    {t=Date.now();const z=E.zones(st);console.log('  zonen',Date.now()-t+'ms',z.cnt.map(v=>(v*100).toFixed(0)).join('/'),z.open.slice(0,4).map(q=>E.obs(st)[q.oi].k+q.oi+' '+q.km2).join(', '))}
    for(const x of [R[0],R.find(q=>['fuel','ammo'].includes(E.data.maps[id].v[variant][q.oi].k))].filter(Boolean)){t=Date.now();
      const pl=E.plan(st,x.oi,roles),p=pl.routes;console.log('   waffen',pl.alts.map(a=>a.f+' '+a.risk).join(', '));console.log('  ',show(x),Date.now()-t+'ms');
      for(const r of p)console.log('    ',r.mode,'km',(r.dist/1000).toFixed(0),'in',(r.dIn/1000).toFixed(0),'risk',r.risk,'sam',r.sam,'air',r.air,'rel',r.rel.d,'L'+r.rel.l,'legs',r.legs.filter(q=>!q.ph).length+'+'+r.legs.filter(q=>q.ph).length,r.legs.map(q=>q.l).join(''))}
  }}
