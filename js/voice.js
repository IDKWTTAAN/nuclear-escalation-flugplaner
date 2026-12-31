'use strict';
/* Ansagen. Jede besteht aus Bausteinen, die nacheinander laufen: "Red zone." + "SAM site," + "two o'clock," + "twelve kilometers."
   v: ganze Saetze, c: Kurzform nach NATO-Brevity, s: in beiden. Die Aufnahmen stehen in sounds/voice.json als {id:[Datei,Start,Ende]}.
   Solange eine fehlt, spricht der Browser. tools/voice.mjs macht daraus den Text fuer ElevenLabs */
const DIG=['zero','one','two','three','four','five','six','seven','eight','nine'],NUM={1:'one',2:'two',3:'three',4:'four',5:'five',6:'six',7:'seven',8:'eight',9:'nine',10:'ten',11:'eleven',12:'twelve',15:'fifteen',20:'twenty',25:'twenty five',30:'thirty',40:'forty',50:'fifty',60:'sixty',75:'seventy five',80:'eighty',100:'one hundred',150:'one hundred fifty',200:'two hundred',300:'three hundred',500:'five hundred'};
const DST=[1,2,3,4,5,6,7,8,9,10,12,15,20,25,30,40,50,60,80,100],SECS=[5,10,15,20,25,30],LOWS=[10,15,20,30,40,50,75,100,150,200,300,500],ALTS=[1000,1500,2000,2500,3000,3500,4000,4500,5000,6000,7000,8000,9000,10000,11000,12000];
const VO=(()=>{const o={
  v_yellow:'Yellow zone. Stay low.',v_red:'Red zone.',v_deepred:'Deep red zone.',v_a_yellow:'Yellow zone ahead,',v_a_red:'Red zone ahead,',v_a_deepred:'Deep red zone ahead,',v_clear:'Green zone. You are clear.',
  v_sam:'SAM site,',v_af:'Airfield defense,',v_sr:'Short range air defense,',v_ship:'Warship,',v_site:'Defended position,',v_right:'Turn right, heading',v_left:'Turn left, heading',v_push:'Push through. Do not fly straight.',
  v_bandit:'Enemy fighter,',v_newf:'New enemy fighter,',v_news:'New air defense,',v_down:'Target destroyed. Map updated.',v_lost:'Friendly airfield destroyed.',v_back:'A site is back up.',v_won:'Site captured.',v_gone:'The enemy captured a site.',v_esc:'New escalation level.',v_fuel:'Fuel is low. Head home,',v_point:'Your point,',v_conn:'Connected.',v_choose:'Choose the enemy SAM type on screen.',
  c_yellow:'Dirt.',c_red:'Mud.',c_deepred:'Mud, defend.',c_a_yellow:'Dirt ahead,',c_a_red:'Mud ahead,',c_a_deepred:'Heavy mud ahead,',c_clear:'Naked.',c_right:'Right,',c_left:'Left,',c_push:'Jink.',c_deck:'Deck,',
  c_bandit:'Bandit,',c_newf:'Pop up, bandit,',c_news:'Pop up, mud,',c_down:'Shack.',c_lost:'Field down.',c_back:'Site active.',c_won:'Site secured.',c_gone:'Site lost.',c_esc:'Escalation.',c_fuel:'Bingo.',c_point:'Steerpoint,',c_conn:'Loud and clear.',c_choose:'Say SAM type.'};
  /* Fuehrung: n_ in beiden Arten, k_ nur kurz */
  Object.assign(o,{n_hdg:'Heading,',n_alt:'Altitude,',n_climb:'Climb to,',n_desc:'Descend to,',n_out:'Head home.',k_hold:'Steady,',k_alt:'Level,',k_climb:'Climb,',k_desc:'Descend,'});
  for(const g of[15,20,30,40,50,75,100])o['n_g'+g]=NUM[g]+' meters above ground.';for(const a of ALTS)o['n_a'+a]=[NUM[a/1000|0]+' thousand',a%1000?'five hundred':''].filter(Boolean).join(' ')+' meters.';
  /* Team: t_ ganze Saetze, u_ kurz */
  const T={new_sat:['New task. Saturate the air defense.','Tasking, saturate.'],new_strike:['New task. You are the striker.','Tasking, strike.'],new_sead:['New task. Take out the radar.','Tasking, radar.'],new_bait:['New task. You are the bait.','Tasking, decoy.'],new_cover:['New task. Cover your team.','Tasking, cover.'],
    min:['One minute to go.','One minute.'],half:['Thirty seconds.','Thirty.'],ready:['Ten seconds. Get ready to release.','Ten seconds, stand by.'],ready_b:['Ten seconds. Get ready to draw fire.','Ten seconds, decoy stand by.'],
    go_sat:['Release everything now!','Pickle, pickle, pickle!'],go_strike:['Release now!','Pickle!'],go_sead:['Fire at the radar now!','Magnum!'],go_bait:['Show yourself now. Draw their fire!','Decoy, commit!'],
    off:['Turn away and stay low.','Off, stay low.'],bdone:['Baiting complete. Get out of there.','Decoy, abort.'],late:['You are late. Speed up.','Buster.'],early:['You are early. Hold outside the red zone.','Early, anchor.'],
    m_sat:['Saturation weapons are in the air. Get ready to go in.','Weapons away, push.'],m_sead:['Anti radar missiles are in the air.','Magnum away.'],m_bait:['The bait is drawing fire.','Decoy active.'],join:['A teammate has joined.','Wingman joined.'],lead:['You are the commander now.','You have the lead.']};
  for(const k in T){o['t_'+k]=T[k][0];o['u_'+k]=T[k][1]}
  /* Atombombe und Commander: w_ ganze Saetze, x_ kurz */
  const N={alarm:['Enemy nuclear bomber detected.','Nuke hostile.'],int:['You are the interceptor. Full afterburner.','Commit. Gate.'],cut:['Get in front of it and block its path.','Cutoff. Gate.'],cov:['Keep enemy fighters away from the interceptor.','Escort.'],go:['You cannot reach it in time. Continue your mission.','Skip it. Resume.'],out:['Leave the airfield now.','Scramble. Clear the field.'],jet:['Drop your ground weapons now.','Jettison, jettison.'],fire:['In range. Fire.','In range. Shoot.'],dead:['Nuclear bomber down.','Splash nuke.'],orders:['New orders on your screen. Check them before you spawn.','New tasking on screen.']};
  for(const k in N){o['w_'+k]=N[k][0];o['x_'+k]=N[k][1]}
  for(let i=1;i<=12;i++)o['s_c'+i]=NUM[i]+" o'clock,";for(const d of DST){o['v_d'+d]=NUM[d]+(d>1?' kilometers.':' kilometer.');o['c_n'+d]=NUM[d]+'.'}
  for(const s of SECS)o['v_t'+s]='in '+NUM[s]+' seconds.';for(const l of LOWS){o['v_l'+l]='Descend below '+NUM[l]+' meters.';if(!o['c_n'+l])o['c_n'+l]=NUM[l]+'.'}
  for(let h=10;h<=360;h+=10)o['s_h'+h]=String(h).padStart(3,'0').split('').map(q=>DIG[+q]).join(' ')+'.';return o})();
const nearOf=(A,v)=>A.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a);
/* x: {clock, km, sec, who, turn, hd, low, push}. Gibt die Bausteine zurueck */
function phrase(mode,key,x={}){const c=mode==='codes',p=c?'c_':'v_',K={enter_yellow:'yellow',enter_red:'red',enter_deepred:'deepred',ahead_yellow:'a_yellow',ahead_red:'a_red',ahead_deepred:'a_deepred',new_fighter:'newf',new_sam:'news',target_down:'down',site_back:'back',connected:'conn',choose_enemy:'choose'},o=[],k=x.v||K[key]||key;
  if(key!=='advice'&&key!=='too_high'&&VO[p+k])o.push(p+k);
  if(x.sec!=null)o.push(c?'c_n'+nearOf(SECS,x.sec):'v_t'+nearOf(SECS,x.sec));
  if(x.who&&!c)o.push('v_'+x.who);if(x.clock)o.push('s_c'+x.clock);if(x.km!=null)o.push((c?'c_n':'v_d')+nearOf(DST,Math.max(1,x.km)));
  if(x.low){const l=[...LOWS].reverse().find(q=>q<=x.low)||10;if(c)o.push('c_deck','c_n'+l);else o.push('v_l'+l)}
  else if(x.turn){o.push(p+(x.turn>0?'right':'left'),'s_h'+((Math.round(x.hd/10)*10%360)||360))}else if(x.push)o.push(p+'push');
  return o.filter(q=>VO[q])}
const vox={set:null,buf:{},end:0,prio:0,src:[],load:null};
function voxLoad(){try{speechSynthesis.getVoices()}catch(e){}return vox.load||=fetch('sounds/voice.json'+VER).then(r=>r.ok?r.json():{}).then(async m=>{const F=[...new Set(Object.values(m).map(q=>q[0]))],B={};await Promise.all(F.map(async f=>{const r=await fetch('sounds/'+encodeURIComponent(f)+VER);if(r.ok)B[f]=await snd.ac.decodeAudioData(await r.arrayBuffer())}));for(const k in m)if(B[m[k][0]])vox.buf[k]=[B[m[k][0]],m[k][1],m[k][2]]}).catch(e=>console.warn('Ansagen:',e))}
function standIn(ids){const have=i=>vox.buf[i],o=[],alt={t_half:'v_t30',t_ready:'v_t10',t_ready_b:'v_t10',u_half:'c_n30',u_ready:'c_n10',u_ready_b:'c_n10',u_min:'c_n60'};
  for(const i of ids){if(have(i)){o.push(i);continue}const g=i.match(/^n_g(\d+)$/);if(g&&have('v_l'+g[1]))o.push('v_l'+g[1]);else if(alt[i]&&have(alt[i]))o.push(alt[i])}return o}
function speak(ids,prio=1,key0='ahead_red'){const a=snd.ac;if(!a||!ids.length)return false;const now=a.currentTime;if(now<vox.end&&prio<=vox.prio)return false;
  for(const s of vox.src)try{s.stop()}catch(e){}vox.src=[];try{speechSynthesis.cancel()}catch(e){}vox.prio=prio;
  /* nie mitten im Satz oder zwischen zwei Ansagen die Stimme wechseln: fehlt eine Aufnahme, sagt dieselbe Stimme es mit vorhandenen Bausteinen, sonst kommt ein Ton */
  if(Object.keys(vox.buf).length){ids=standIn(ids);if(!ids.length){if(key0&&TONES[key0]){play([key0],prio);return true}return false}}
  if(ids.every(i=>vox.buf[i])){const g=a.createGain();g.gain.value=Math.min(1.5,snd.vol*1.5);g.connect(a.destination);let t=now+.03;for(const i of ids){const [b,s,e]=vox.buf[i],n=a.createBufferSource();n.buffer=b;n.connect(g);n.start(t,s,e-s);vox.src.push(n);t+=e-s+.05}vox.end=t;return true}
  if(!window.speechSynthesis)return false;const T=ids.map(i=>VO[i]).join(' '),u=new SpeechSynthesisUtterance(T),V=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)&&v.localService);/* nur Stimmen, die auf dem Geraet laufen, sonst ginge der Text an den Browseranbieter */if(!V.length){if(key0)play([key0],prio);return !!key0}const male=V.find(v=>/guy|david|mark|daniel|alex|fred|ryan|christopher|eric|roger|steffan|\bmale\b/i.test(v.name)&&!/female/i.test(v.name));if(!male){if(key0)play([key0],prio);return !!key0}u.voice=male;u.lang='en-US';u.rate=live.mode==='codes'?1.25:1.12;u.volume=Math.min(1,snd.vol*1.4);vox.end=now+.6+T.length*.062;u.onend=()=>{vox.end=Math.min(vox.end,a.currentTime)};speechSynthesis.speak(u);return true}
/* einzige Tuer fuer alle Meldungen */
function alertOut(key,x={},prio=1){const m=live.mode;if(m==='off')return;snd.vol=live.vol;if(m==='tones')return play([key,x.turn?(x.turn>0?'turn_right':'turn_left'):null].filter(q=>q&&TONES[q]),prio);
  /* kurzer Ton vorweg, damit man hinhoert */
  if(prio>=3&&TONES[key]&&snd.ac&&snd.ac.currentTime>=vox.end){play(['ahead_yellow'],1)}
  const ids=phrase(m,key,x);if(!ids.length&&TONES[key])return play([key],prio);
  speak(ids,prio,TONES[key]?key:'ahead_red')}
if(typeof module!=='undefined')module.exports={VO,phrase,ALTS};
