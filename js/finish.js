/* Lack: gemeinsamer Zusatz fuer alle Flugzeugmaterialien. Ein kleines Muster (512 x 512) liefert Blechstoesse, Nieten,
   Schlieren und Glanzunterschiede. Gemalt wird in Metern am Flugzeug, unabhaengig von den Texturkoordinaten der Modelle.
   Keine zusaetzlichen Zeichenaufrufe, keine Downloads. */
import * as T from './vendor/three.min.js';
export const AISLE=19,TURN=.62;
let tex=null;
function pattern(){if(tex)return tex;const N=512,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d',{willReadFrequently:true});let s=7;const R=()=>(s=s*16807%2147483647)/2147483647;
  /* weiches Rauschen, das sich nahtlos wiederholt */
  const noise=(cells,amp,out)=>{const q=Array.from({length:cells*cells},R),sm=t=>t*t*(3-2*t);for(let y=0;y<N;y++){const fy=y/N*cells,iy=fy|0,ty=sm(fy-iy);for(let x=0;x<N;x++){const fx=x/N*cells,ix=fx|0,tx=sm(fx-ix),a=q[iy*cells+ix],b=q[iy*cells+(ix+1)%cells],d=q[(iy+1)%cells*cells+ix],e=q[(iy+1)%cells*cells+(ix+1)%cells];out[y*N+x]+=amp*((a+(b-a)*tx)*(1-ty)+(d+(e-d)*tx)*ty)}}};
  const big=new Float32Array(N*N),fine=new Float32Array(N*N);noise(5,.5,big);noise(11,.3,big);noise(27,.2,big);noise(40,.5,fine);noise(110,.5,fine);
  /* Bleche: ungleiche Felder, gedaechtnis in Rot (Linien) und Blau (Feldhelligkeit) */
  g.fillStyle='#000';g.fillRect(0,0,N,N);const xs=[0,118,214,330,436],split=xs.map(()=>[0,60+R()*70|0,190+R()*60|0,330+R()*60|0,440+R()*30|0]);
  xs.forEach((x,i)=>{const w=(xs[i+1]??N)-x;split[i].forEach((y,j)=>{const h=(split[i][j+1]??N)-y;g.fillStyle=`rgb(0,0,${70+R()*120|0})`;g.fillRect(x,y,w,h)})});
  g.globalCompositeOperation='lighter';xs.forEach((x,i)=>{const w=(xs[i+1]??N)-x;g.fillStyle='rgb(255,0,0)';g.fillRect(x,0,2,N);split[i].forEach((y,j)=>{const h=(split[i][j+1]??N)-y;g.fillStyle='rgb(230,0,0)';g.fillRect(x,y,w,2);g.fillStyle='rgb(95,0,0)';for(let k=8;k<h-6;k+=9)g.fillRect(x+7,y+k,2,2);for(let k=8;k<w-6;k+=9)g.fillRect(x+k,y+7,2,2);if(R()<.34&&w>70&&h>60){const a=18+R()*(w-60),b=18+R()*(h-50),q=20+R()*22,e=14+R()*16;g.fillStyle='rgb(170,0,0)';for(const r of[[a,b,q,1.5],[a,b+e,q,1.5],[a,b,1.5,e],[a+q,b,1.5,e]])g.fillRect(...r)}})});
  const d=g.getImageData(0,0,N,N);for(let i=0;i<N*N;i++){d.data[i*4+1]=Math.min(255,big[i]*255);d.data[i*4+2]=Math.min(255,d.data[i*4+2]*.6+fine[i]*100);d.data[i*4+3]=255}
  g.putImageData(d,0,0);tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;return tex}
/* line: Staerke der Blechstoesse, wear: Gebrauchsspuren, gloss: Grundrauheit */
export function finish(m,{line=.5,wear=1,rough=.38,metal=.12}={}){m.roughness=rough;m.metalness=metal;const u={fT:{value:pattern()},fP:{value:new T.Vector2(line,wear)}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFp;varying vec3 vFn;').replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 w=modelMatrix*vec4(transformed,1.);float d=sign(w.x),c=${Math.cos(TURN).toFixed(5)},n=${Math.sin(TURN).toFixed(5)}*d;vec2 q=vec2(w.x-${AISLE.toFixed(1)}*d,w.z);vFp=vec3(c*q.x+n*q.y,w.y,-n*q.x+c*q.y);vec3 a=normalize(mat3(modelMatrix)*objectNormal);vFn=vec3(c*a.x+n*a.z,a.y,-n*a.x+c*a.z);}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vFp;varying vec3 vFn;uniform sampler2D fT;uniform vec2 fP;float fR;').replace('#include <map_fragment>',`#include <map_fragment>
      {vec3 n=abs(vFn);bool up=n.y>.62*length(vFn);
      /* eine Richtung waehlen statt mischen; Schaerfe aus der Bildpunktgroesse, sonst gibt es Naehte */
      vec2 q=vec2(vFp.z,up?abs(vFp.x)+.13:vFp.y+.31)*.21;vec3 e=fwidth(vFp);float lod=log2(107.5*max(e.z,up?e.x:e.y)+.001)-.7;
      vec4 p=textureLod(fT,q,lod);float g=textureLod(fT,q*vec2(.214,1.4),lod).g;
      float ln=n.z>.9?0.:p.r*fP.x;float dirt=smoothstep(.45,.78,g)*fP.y;
      vec3 c=diffuseColor.rgb;float lum=dot(c,vec3(.3,.59,.11));c=mix(vec3(lum),c,1.03);
      c*=(1.-ln*.72)*(1.+(p.b-.45)*.34*fP.y)*(1.-dirt*.3);c=mix(c,c*vec3(1.05,1.,.92),dirt);
      c=mix(c,c*1.07+.008,smoothstep(.3,1.,vFn.y)*fP.y);c*=mix(.5,1.,smoothstep(-.95,.2,vFn.y+vFp.y*.1));
      diffuseColor.rgb=c;fR=(p.b-.45)*.42+dirt*.24+ln*.25-smoothstep(.3,.9,abs(vFn.y))*.03;}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+fR,.16,1.);')};
  m.customProgramCacheKey=()=>'lack';return m}
