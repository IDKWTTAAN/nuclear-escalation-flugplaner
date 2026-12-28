"""Einheitennamen, wie sie im Kampfprotokoll des Spiels stehen, in allen Spielsprachen -> data/names.json
Aufruf: python3 tools/build_names.py <datamine> <site>"""
import csv,json,sys
DM,OUT=sys.argv[1:3];L=f'{DM}/lang.vromfs.bin_u/lang/'
D=json.load(open(f'{OUT}/data/maps.json'));U={c[0] for q in D['comps'] for c in q};N={}
def rows(f):
    with open(L+f,encoding='utf-8',newline='') as h: yield from csv.reader(h,delimiter=';',quotechar='"')
cl=lambda s:s.replace('\u200b','').replace('\t',' ').strip()
def add(k,row):
    for v in row[1:22]:
        v=cl(v)
        if len(v)>2: N.setdefault(v,[]); k in N[v] or N[v].append(k)
for r in rows('units.csv'):
    if r and r[0].endswith('_1') and r[0][:-2] in U: add(r[0][:-2],r)
V=[];AV=[]
import glob
for f in glob.glob(L+'*.csv'):
    for r in rows(f.split('/')[-1]):
        if not r: continue
        if r[0]=='NET_UNIT_KILLED_GM': V=sorted({cl(v) for v in r[1:22] if cl(v)})
        if r[0]=='NET_UNIT_KILLED_FM': AV=sorted({cl(v) for v in r[1:22] if cl(v)})
        for a,b in(('fuel_storage','#fuel'),('ammo_storage','#ammo'),('tank_storage','#base')):
            if r[0]=='structures/'+a: add(b,r)
miss=U-{u for q in N.values() for u in q}
# Symbol auf der Spielkarte je Einheit: missile_light_cruiser -> MissileLightCruiser
I={}
for u in U:
    g=glob.glob(f'{DM}/aces.vromfs.bin_u/gamedata/units/*/{u}.blkx')
    r=g and json.load(open(g[0])).get('onRadarAs')
    if isinstance(r,str): I[u]=''.join(w.upper() if w in('sam','ifv','mlrs','tbm') else w.capitalize() for w in r.split('_'))
json.dump({'verbs':V,'air':AV,'icons':I,'names':N},open(f'{OUT}/data/names.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(N),'Namen, ohne Namen:',miss,V[:4])
