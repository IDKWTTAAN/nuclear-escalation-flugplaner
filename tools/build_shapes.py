#!/usr/bin/env python3
"""Baut data/shapes.json: Laenge und Spannweite in Metern je spielbarem Flugzeug, fuer die 3D-Garage.
Aufruf: build_shapes.py <klon War-Thunder-Datamine> <site>"""
import json,glob,os,re,sys
DM,OUT=sys.argv[1:3]; G=DM+'/aces.vromfs.bin_u/gamedata/flightmodels/'
nm=lambda g:os.path.basename(g)[:-5].lower()
fmi={nm(g):g for g in glob.glob(G+'*.blkx')}; fmf={nm(g):g for g in glob.glob(G+'fm/*.blkx')}
def find(o,k):
    if isinstance(o,dict):
        if isinstance(o.get(k),(int,float)): return o[k]
        o=list(o.values())
    if isinstance(o,list):
        for q in o:
            r=find(q,k)
            if r is not None: return r
P=json.load(open(OUT+'/data/planes.json'))['planes']; R={}
for u,p in P.items():
    if p['br']<23: continue
    f=json.load(open(fmi[u.lower()])); m=re.sub(r'\.blk$','',os.path.basename(str(f.get('fmFile',u)))).lower()
    x=json.load(open(fmf[m])); L=find(x,'Length'); S=find(x,'Wingspan') or find((x.get('Aerodynamics') or {}).get('WingPlane') or (x.get('Aerodynamics') or {}).get('WingPlaneSweep0') or x,'Span')
    R[u]=[round(L,1),round(S,1)]
json.dump(R,open(OUT+'/data/shapes.json','w'),separators=(',',':')); print(len(R),min(R.values()),max(R.values()))
