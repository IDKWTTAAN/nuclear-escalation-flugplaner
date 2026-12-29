import sys,os,re,json,glob,math,numpy as np
from PIL import Image
from ac import parse,walk
F=os.environ.get('FG_AIRCRAFT','./aircraft').rstrip('/')+'/'
S={ # Schluessel: (Dateien, zusaetzlich weglassen, eigene Textur)
'f16':(['f16n/Models/f16.ac'],'Transparency/(Afet|Lights|Logos)|RNLAF|Chute'),'f15':(['f15b/Models/f-15C.ac'],''),'f15e':(['f15e/Models/f-15E.ac'],''),'f14':(['f14/Models/f-14b.ac'],''),'f18':(['f18/Models/F-18.ac'],''),
'f4':(['f4x/Models/F-4S.ac'],''),'f20':(['f20/Models/f-20.ac'],''),'t38':(['t38/Models/tallon.ac'],'Button1|SwitchCover'),'f104':(['f104/Models/nf104a.ac'],'rocket'),'f106':(['f106/Models/f106.ac'],''),'f117':(['f117/Models/F-117.ac'],''),'f35':(['f35/Models/F-35B.ac'],''),
'f86':(['f86/Models/f86f.ac'],''),'f8':(['f8/Models/f8eV6.ac','f8/Models/train-arriere-f8e.ac','f8/Models/canopy-f8e-v2.ac'],''),'a4':(['a4/Models/a4f.ac'],''),'a4k':(['a4k/Models/A-4K.ac'],''),'a6':(['a6/Models/A-6E.ac'],''),'a10':(['a10/Models/A10-004-015l3.ac'],''),
'harrier':(['harrier/Models/Harrier-GR3.ac'],''),'av8b':(['av8b/Models/gr9vs2.ac'],''),'b52':(['b52/Models/B-52F-002-027e.ac'],''),'mig21':(['mig21/Models/MiG-21bis.ac'],''),'mig29':(['mig29/Models/MiG-29.ac'],''),'su25':(['su25/Models/Su-25.ac'],''),'su27':(['su27/Models/Su-27.ac'],''),'su37':(['su37/Models/SU-37-005-125h.ac'],''),
'yak130':(['yak130/Models/Yak-130.ac'],''),'mirage3':(['mirage3/Models/mirageIII.ac'],''),'mirage2000':(['mirage2000/Models/m2000-5.ac'],''),'etendard':(['etendard/Models/super-etendard.ac'],''),'mystere':(['mystere/Models/mystereIV.ac'],''),'rafale':(['rafale/Models/RafaleB17.ac'],''),
'ef2000':(['ef2000b/Models/EF-Typhoon.ac'],''),'tornado':(['tornado/Models/TornadoGR4.ac'],''),'tornadof3':(['tornado/Models/Tornado-F3.ac'],''),'jaguar':(['jaguar/Models/jaguar.ac'],''),'alphajet':(['alphajet/Models/alphajet.ac'],''),'hawk':(['hawk/Models/Hawk.ac'],''),'g91':(['g91/Models/g91.ac'],''),
'viggen':(['viggen/Models/ja37.ac'],''),'ajviggen':(['viggen/Models/aj37.ac'],''),'draken':(['draken/Model/draken.ac'],''),'gripen':(['gripen/Models/gripen.ac'],''),'hunter':(['hunter/Models/hunter-ga11.ac'],''),'lightning':(['lightning/Models/lightning-f1a.ac'],''),'buccaneer':(['buccaneer/Models/buccaneers2.ac','buccaneer/Models/gear.ac'],''),
'vixen':(['vixen/Models/sea-vixen-FAW2-ver2.ac'],''),'mig23':(['mig23/Models/model.ac'],''),'mirageF1':(['mirageF1/Models/Mirage_F1.ac'],''),'mig15':(['mig15/Models/MiG-15bis.ac'],''),'venom':(['venom/Models/Vampire.ac'],'')}
LIV={'f20':{'paintscheme.png':'f20/Models/LiveriesF20A/compass-ghost.png'},'etendard':{'texture.png':'etendard/Models/Liveries/Marine.png'},'g91':{'texture.png':'g91/Models/Liveries/1024x1024/32-Stormo.png'},
'mystere':{'texture.png':'mystere/Models/Liveries/2048x2048/FAF_EC1-8_Saintonge.png'},'alphajet':{'texture.png':'alphajet/Models/Liveries/1024x1024/armee.png'},'su27':{'Su-27_Flanker_P01.png':'su27/Models/Liveries/USSRGv689IAP.png'},'su37':{'SU-37-top.png':'su37/Models/Liveries/bluerussian.png'},
'mirage3':{'texture.png':'mirage3/Models/Liveries/army.png'},'yak130':{'Default.png':'yak130/Models/Liveries/Gray.png'},'jaguar':{'texture.png':'jaguar/Models/Liveries/RAFcamo.png'},'f15':{'mainfuse.jpg':'f15b/Models/Liveries/48FW/mainfuse48.png','vertstabs.jpg':'f15b/Models/Liveries/48FW/vertstabs48.png','wingsails.jpg':'f15b/Models/Liveries/wingsails.png'},
'f14':{f'{a}{b}.nasa.png':f'f14/Models/Liveries/{a}{b}.jollyrogers.png' for a in('topbottom','side') for b in(1,2)},'f35':{'Default.png':'f35/Models/Liveries/BF03.png'},'f18':{f'{a}.jpg':f'f18/Models/Liveries/{q}/{a}.jpg' for a in('fuselage','wing-stab','rudder') for q in('default','USMCVMFA531') if os.path.exists(F+f'f18/Models/Liveries/{q}/{a}.jpg')},'hawk':{'hawkfuse.png':'hawk/Models/liveries/S151/fuse.jpg','hawkwings.png':'hawk/Models/liveries/S151/wings.jpg'}}
AUTO={'f4','t38','f15e','venom'}
DROP=r'pilot|-fx/|vortex|shockwave|convexhull|light.?beam|landing.?light|nav.?light|bombable|collision|refuel.*(basket|hose)|drogue|flame|reheat|after.?burn|heat|shadow|beam|smoke|tracer|muzzle|vapo|contrail|condens|strobe|explo|chute|light.?cone|halo|glare|plume|exhaust.?gas|(^|/)fire|trail'
def sgi(p): # RLE-SGI mit 2 Kanaelen (Pillow kann das nicht)
    import struct;b=open(p,'rb').read();rle,bpc,dim,w,h,z=b[2],b[3],*struct.unpack('>4H',b[4:12]);o=np.zeros((z,h,w),'u1')
    if rle:
        st=struct.unpack(f'>{h*z}I',b[512:512+4*h*z])
        for c_ in range(z):
            for y in range(h):
                i=st[y+c_*h];x=0
                while True:
                    k=b[i];i+=1;n=k&127
                    if not n:break
                    if k&128:o[c_,y,x:x+n]=np.frombuffer(b[i:i+n],'u1')[:w-x];i+=n
                    else:o[c_,y,x:x+n]=b[i];i+=1
                    x+=n
    else:o=np.frombuffer(b[512:512+w*h*z],'u1').reshape(z,h,w)
    o=o[:,::-1];g=Image.fromarray(o[0]).convert('RGB')
    if z==2:g.putalpha(Image.fromarray(o[1]))
    return g
def tex(base,t):
    if not t: return None
    t=t.replace('\\','/')
    for p in(os.path.join(base,t),os.path.join(base,os.path.basename(t))):
        if os.path.exists(p): return p
        d=os.path.dirname(p)
        if os.path.isdir(d):
            for q in os.listdir(d):
                if q.lower()==os.path.basename(p).lower() or os.path.splitext(q.lower())[0]==os.path.splitext(os.path.basename(p).lower())[0] and q.lower().endswith(('.png','.jpg','.rgb','.jpeg','.sgi','.tga')): return os.path.join(d,q)
    g=glob.glob(base+'/**/'+glob.escape(os.path.basename(t)),recursive=True);return g[0] if g else None
def conv(k):
    files,drop=S[k];G={};miss=set();names=[]
    for f in files:
        base=os.path.dirname(F+f);m,o=parse(F+f)
        def fn(o,v,p):
            if not o['s'] or re.search(DROP,p,re.I) or drop and re.search(drop,p,re.I): return
            t=tex(base,o['tex']) if o['tex'] else None
            ov=LIV.get(k,{}).get(os.path.basename(t)) if t else None
            if ov: t=F+ov
            if t and 'CSSR_aerobatic' in t and os.path.exists(t.replace('CSSR_aerobatic','USSR_211')): t=t.replace('CSSR_aerobatic','USSR_211')
            if t and 'CSSR_aerobatic' in t:
                q=t.replace('CSSR_aerobatic','USSR_211').replace('.png','_211.png');t=q if os.path.exists(q) else F+'mig15/Models/Liveries/USSR_211/grey.png'
            if k=='venom': t=None
            if o['tex'] and not t: miss.add(o['tex'])
            v=np.array(v,float);v=np.stack([v[:,2],v[:,1],-v[:,0]],1);names.append(p)
            fac=[];cr=math.cos(math.radians(min(o['crease'],61)))
            for fl,mi,q in o['s']:
                if fl&15 or len(q)<3: continue
                for i in range(1,len(q)-1): fac.append((q[0],q[i],q[i+1],mi,fl>>4&1,fl>>5&1))
            if not fac: return
            I=np.array([[a[0],b[0],c[0]] for a,b,c,*_ in fac]);A,B_,C=v[I[:,0]],v[I[:,1]],v[I[:,2]];n=np.cross(B_-A,C-A);l=np.linalg.norm(n,axis=1);ok=l>1e-9
            key={};
            for idx in range(len(fac)):
                if ok[idx]:
                    for j in range(3): key.setdefault(tuple(np.round(v[I[idx,j]],4)),[]).append(idx)
            un=n/np.maximum(l,1e-12)[:,None]
            for idx,(a,b,c,mi,sm,two) in enumerate(fac):
                if not ok[idx]: continue
                rgb=m[mi] if mi<len(m) else (.6,.6,.6,0);gl=rgb[3]>.25 or bool(re.search(r'glass|glas$|verre|vitre|windscreen|windshield',p,re.I))
                g=G.setdefault((t if not gl else None,None if t and not gl else tuple(round(x,2) for x in rgb[:3]),gl),dict(p=[],n=[],u=[]))
                N=[]
                for j,q in enumerate((a,b,c)):
                    if sm:
                        L=[z for z in key[tuple(np.round(v[I[idx,j]],4))] if un[z]@un[idx]>cr];w=n[L].sum(0);w=w/max(np.linalg.norm(w),1e-12)
                    else: w=un[idx]
                    N.append(w)
                rp,of=o['rep'],o['off'];au=k in AUTO and not t and not gl and (k=='venom' or min(rgb[:3])>.45);U=[(q[1]*rp[0]+of[0],1-(q[2]*rp[1]+of[1])) for q in(a,b,c)];P=[v[q[0]] for q in(a,b,c)]
                if au: g=G.setdefault((None,'auto',False),dict(p=[],n=[],u=[]));nn=np.abs(un[idx]);U=[((p[0] if nn[1]>.45 else p[1]+3)/16+.5,.5-p[2]/16) for p in P]
                g['p']+=P;g['n']+=N;g['u']+=U
                if two: g['p']+=P[::-1];g['n']+=[-x for x in N[::-1]];g['u']+=U[::-1]
        walk(o,fn)
    d=f'raw/{k}';os.makedirs(d,exist_ok=True);out=[];tot=0
    for i,((t,c,gl),g) in enumerate(sorted(((q,w) for q,w in G.items() if w['p']),key=lambda x:-len(x[1]['p']))):
        P=np.array(g['p'],'f4');tot+=len(P)//3;np.array(P).tofile(f'{d}/{i}.p');np.array(g['n'],'f4').tofile(f'{d}/{i}.n');np.array(g['u'],'f4').tofile(f'{d}/{i}.u');e=dict(n=len(P),c=c,gl=gl)
        if t:
            try:
                
                try: im=Image.open(t);im.load()
                except Exception: im=sgi(t)
                al=im.mode in('RGBA','LA') and np.array(im.convert('RGBA'))[...,3].min()<200;im=im.convert('RGBA' if al else 'RGB');big=len(P)>1500 or i==0;im.thumbnail((1536,1536) if len(P)>4000 else (1024,1024) if big else (256,256),Image.LANCZOS);fn_=f'{d}/{i}.png';im.save(fn_);e['t']=fn_;e['src']=os.path.relpath(t,F);e['a']=bool(al)
            except Exception as x: print('  Textur',t,x)
        out.append(e)
    A=np.concatenate([np.array(g['p']) for g in G.values() if g['p']]);json.dump(out,open(d+'/m.json','w'));lo,hi=A.min(0),A.max(0)
    print(k,'Dreiecke',tot,'Gruppen',len(out),'BxHxL',np.round(hi-lo,1).tolist(),'fehlt',sorted(miss)[:3]);open(d+'/names.txt','w').write('\n'.join(names))
for k in(sys.argv[1:] or S):
    try: conv(k)
    except Exception as x: print(k,'FEHLER',repr(x)[:200])
