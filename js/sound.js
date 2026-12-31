'use strict';
/* Hinweistoene: RWR-Toene aus sounds/rwr (ALR-67, MIT-Lizenz), sonst weiche Doppeltoene. Liegt in sounds/manifest.json eine eigene Datei fuer den Schluessel, spielt die Seite diese */
const snd={ac:null,vol:.6,on:1,files:{},buf:{},end:0,prio:0};
// [Frequenz, Start, Dauer]
const TONES={enter_yellow:[[659,0,.16],[659,.24,.16]],enter_red:[[784,0,.15],[622,.18,.15],[784,.42,.15],[622,.6,.2]],enter_deepred:[[831,0,.14],[587,.16,.14],[831,.36,.14],[587,.52,.14],[831,.72,.14],[587,.88,.24]],
  ahead_yellow:[[587,0,.22]],ahead_red:[[587,0,.16],[740,.2,.24]],ahead_deepred:[[587,0,.16],[740,.2,.16],[740,.42,.24]],too_high:[[880,0,.13],[698,.15,.13],[523,.3,.26]],clear:[[523,0,.14],[784,.17,.3]],
  bandit:[[988,0,.09],[988,.14,.09]],new_sam:[[698,0,.1],[880,.12,.1],[698,.3,.1],[880,.42,.18]],new_fighter:[[988,0,.09],[1175,.12,.09],[988,.28,.09],[1175,.4,.16]],target_down:[[659,0,.12],[880,.14,.12],[1047,.28,.28]],site_back:[[880,0,.16],[659,.2,.3]],
  fuel:[[659,0,.16],[523,.22,.16],[659,.44,.16],[523,.66,.26]],connected:[[523,0,.12],[659,.14,.12],[784,.28,.26]],choose_enemy:[[659,0,.14],[784,.18,.14],[659,.36,.2]],nuke:[[440,0,.28],[660,.3,.28],[440,.6,.28],[660,.9,.4]],team_new:[[523,0,.12],[698,.15,.22]],team_ready:[[587,0,.12],[587,.2,.12]],team_go:[[784,0,.12],[784,.17,.12],[1047,.34,.36]],turn_left:[],turn_right:[]};
function sndInit(){try{snd.ac||=new AudioContext();snd.ac.resume()}catch(e){}
  if(!snd.asked){snd.asked=1;fetch('sounds/manifest.json'+VER).then(r=>r.ok?r.json():{}).then(async m=>{for(const k in m)if(k in TONES&&typeof m[k]==='string')try{const r=await fetch('sounds/'+encodeURI(m[k])+VER);if(r.ok)snd.buf[k]=await snd.ac.decodeAudioData(await r.arrayBuffer())}catch(e){console.warn('Ton fehlt:',k)}}).catch(()=>{})}}
/* gibt die Laenge in Sekunden zurueck */
function tone(key,at=0){const a=snd.ac;if(!a||!snd.on||!snd.vol)return 0;const t0=a.currentTime+.02+at,out=a.createGain();out.gain.value=snd.vol;out.connect(a.destination);snd.outs?.push(out);
  if(snd.buf[key]){const s=a.createBufferSource();s.buffer=snd.buf[key];s.connect(out);s.start(t0);return s.buffer.duration}
  let e=0;const lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;lp.connect(out);
  for(const [f,s,d] of TONES[key]||[]){const g=a.createGain();g.gain.setValueAtTime(0,t0+s);g.gain.linearRampToValueAtTime(.3,t0+s+.018);g.gain.setTargetAtTime(0,t0+s+d*.6,.05);g.connect(lp);
    for(const [mul,v] of[[1,1],[2,.12]]){const o=a.createOscillator(),h=a.createGain();o.frequency.value=f*mul;h.gain.value=v;o.connect(h).connect(g);o.start(t0+s);o.stop(t0+s+d+.35)}e=Math.max(e,s+d+.12)}return e}
function play(keys,prio=1){const a=snd.ac;if(!a)return;const now=a.currentTime;if(now<snd.end){if(prio<=snd.prio)return;snd.outs?.forEach(o=>o.gain.setTargetAtTime(0,now,.02))}snd.outs=[];let at=0;for(const k of keys)at+=tone(k,at);snd.end=now+at;snd.prio=prio}
