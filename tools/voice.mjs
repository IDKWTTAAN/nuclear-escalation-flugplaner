/* Schreibt den Text fuer ElevenLabs. Jeder Block ergibt eine Audiodatei, die Reihenfolge der Zeilen ist fest.
   node tools/voice.mjs text > elevenlabs.txt      Text zum Einfuegen
   node tools/voice.mjs json                       Reihenfolge fuer tools/cut_voice.py */
import {createRequire} from 'module';const {VO}=createRequire(import.meta.url)('../js/voice.js');
const K=Object.keys(VO),head=k=>k.startsWith('s_h'),clean=k=>VO[k].replace(/,$/,'.');
const G=[['voice1','Voice: situations',K.filter(k=>/^v_(?![dtl]\d)/.test(k))],['voice2','Voice: distances, seconds, altitudes',K.filter(k=>/^v_[dtl]\d/.test(k))],['shared1','Both modes: clock and headings 010 to 180',K.filter(k=>/^s_c/.test(k)||head(k)&&+k.slice(3)<=180)],['shared2','Both modes: headings 190 to 360',K.filter(k=>head(k)&&+k.slice(3)>180)],['codes1','Military codes',K.filter(k=>/^c_(?!n\d)/.test(k))],['codes2','Military codes: numbers',K.filter(k=>/^c_n\d/.test(k))],['nav1','Headings and altitudes',K.filter(k=>/^[nk]_/.test(k))],['team1','Team',K.filter(k=>/^[tu]_/.test(k))],['nuke1','Enemy nuke and commander',K.filter(k=>/^[wx]_/.test(k))]];
if(process.argv[2]==='json')console.log(JSON.stringify(Object.fromEntries(G.map(([f,,L])=>[f,L]))));
else for(const [f,t,L] of G)console.log(`===== ${f}.mp3   (${t}, ${L.length} lines)\n\n${L.map(clean).join(' <break time="1.2s" />\n')}\n\n`);
