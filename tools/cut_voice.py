"""Findet in den ElevenLabs-Aufnahmen die einzelnen Ansagen und schreibt sounds/voice.json.
Aufruf: python3 tools/cut_voice.py sounds/voice1.mp3 sounds/shared1.mp3 ...   (Dateinamen wie in tools/voice.mjs). Braucht ffmpeg."""
import json,re,subprocess,sys,pathlib
R=pathlib.Path(__file__).resolve().parent.parent;G=json.loads(subprocess.check_output(['node',str(R/'tools/voice.mjs'),'json']));out=R/'sounds/voice.json'
M=json.loads(out.read_text()) if out.exists() else {}
for f in sys.argv[1:]:
    p=pathlib.Path(f);ids=G[p.stem];best=None
    for db in(-45,-40,-35,-30):
        for d in(.8,.65,.5,.95):
            e=subprocess.run(['ffmpeg','-i',str(p),'-af',f'silencedetect=noise={db}dB:d={d}','-f','null','-'],capture_output=True,text=True).stderr
            n=[int(a)*3600+int(b)*60+float(c) for a,b,c in re.findall(r'Duration: (\d+):(\d+):([\d.]+)',e)][0]
            S=[float(x) for x in re.findall(r'silence_start: (-?[\d.]+)',e)];E=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',e)]
            T=[];t=0
            for a,b in zip(S,E+[n]*(len(S)-len(E))):
                if a-t>.12:T.append((t,a))
                t=b
            if n-t>.12:T.append((t,n))
            if best is None or abs(len(T)-len(ids))<abs(len(best)-len(ids)):best=T
    # eine Pause mitten im Satz ist kuerzer als die zwischen zwei Ansagen: ueberzaehlige Stuecke an der kuerzesten Pause verbinden
    while 0<len(best)-len(ids)<=4:
        gap=[b[0]-a[1] for a,b in zip(best,best[1:])];i=gap.index(min(gap));rest=sorted(gap)[1]
        print(f'{p.name}: Stueck {i+1} und {i+2} verbunden ({gap[i]:.2f} s Pause, sonst ab {rest:.2f} s)');best[i:i+2]=[(best[i][0],best[i+1][1])]
    if len(best)!=len(ids):print(f'{p.name}: {len(best)} Ansagen gefunden, {len(ids)} erwartet. Block neu erzeugen oder Pausen verlaengern.');continue
    for k,(a,b) in zip(ids,best):M[k]=[p.name,round(max(0,a-.03),3),round(b+.06,3)]
    print(p.name,'ok',len(ids))
out.write_text(json.dumps(M,separators=(',',':')));print(len(M),'von',sum(map(len,G.values())))
