#!/usr/bin/env python3
"""Baut data/maps.json, die Hoehenraster und die Kartenbilder.
Aufruf: build_maps.py <klon nuclear-thunder-interactive-map> <klon War-Thunder-Datamine> <site>"""
import json,re,sys,os,glob,csv
import numpy as np
from PIL import Image
REF,DM,OUT=sys.argv[1:4]
MAPS={'archipelago':('', 'map_4k.png','terrain_height_16bit.webp','terrain_meta.json','air_archipelago','Archipel'),
 'city':('_city','air_south_eastern_city_map.png','generated/southeastern_city_heightmap/southeastern_city_height_16bit.webp','generated/southeastern_city_heightmap/southeastern_city_height_meta.json','air_south_eastern_city','South Eastern City'),
 'kamchatka':('_kamchatka','air_kamchatka_map.png','generated/kamchatka_heightmap/kamchatka_height_16bit.webp','generated/kamchatka_heightmap/kamchatka_height_meta.json','air_kamchatka','Kamtschatka'),
 'islands':('_northern_islands','air_northern_islands_map.png','generated/northern_islands_heightmap/northern_islands_height_16bit.webp','generated/northern_islands_heightmap/northern_islands_height_meta.json','northern_islands','Northern Islands')}
ERAS=['rank-0-26','rank-27-27','rank-28-30','rank-31-33','rank-34-34','rank-35-36','rank-37-38','rank-39-39','rank-40-50']
W=DM+'/aces.vromfs.bin_u/gamedata/weapons/'
idx={}
for g in glob.glob(W+'**/*.blkx',recursive=True): idx.setdefault(os.path.basename(g)[:-5].lower(),g)
def find(o,k):
    if isinstance(o,dict):
        if k in o: return o[k]
        o=list(o.values())
    if isinstance(o,list):
        for q in o:
            r=find(q,k)
            if r is not None: return r
names={}
for row in csv.reader(open(DM+'/lang.vromfs.bin_u/lang/units.csv',encoding='utf-8'),delimiter=';'):
    if row: names[row[0].lower()]=row[4] or row[1]
specs=json.load(open(REF+'/unit_specs.json'))
UN={os.path.basename(g)[:-5].lower():g for d in('tankmodels','ships') for g in glob.glob(DM+f'/aces.vromfs.bin_u/gamedata/units/{d}/*.blkx')}
SHIP=('typeShip','typeDestroyer','typeTorpedoGunBoat','typeGunBoat','typeCruiser','typeFrigate')
def dicts(o):
    if isinstance(o,dict):
        yield o
        for v in o.values(): yield from dicts(v)
    elif isinstance(o,list):
        for v in o: yield from dicts(v)
def gunners(u):
    # Regeln der KI-Schuetzen je Waffe: beschiesst sie Munition (targetMsl), wie weit, und wie nah muss deren Ziel an der Einheit liegen
    g=UN.get(u.lower()); out={}
    for o in dicts(json.load(open(g))) if g else []:
        if o.get('targetMsl') and o.get('blk'):
            mx=o.get('attackMaxRadius') or o.get('AttackMaxRadius'); mx=mx[0] if isinstance(mx,list) else mx
            out[os.path.basename(o['blk'])[:-4].lower()]=(o.get('AttackShellMaxRadius'),o.get('shellGroundRangeMax') or 0,mx)
    return out
def arm(name,ut,aimax,aimin,eff):
    """Alle Geschosse eines Werfers; das mit der groessten Reichweite zaehlt (Mk 13 traegt RIM-24 und RIM-66)"""
    g=idx.get(name.lower()); x=json.load(open(g)) if g else {}; res=[]
    if name=='160mm_spyder_launcher_user_cannon': return dict(k='arh',r=30000,min=round(find(x,'minDistance') or 0),mp=60.0,g=find(x,'loadFactorMax') or 0) # Derby ER
    for b in [q for q in dicts(x) if isinstance(q.get('guidance'),dict) or 'guidanceType' in q and 'rangeMax' in q] or [x]:
        gt=find(b,'guidanceType'); rs=find(b,'radarSeeker')
        if gt=='sns': continue
        rng=min(aimax or 1e9,(find(b,'rangeMax') if gt else None) or eff or 1e9)
        if isinstance(rng,list): rng=eff or 1e9
        if rs is not None: k='sarh' if rs.get('semiActive',False) or (rs.get('active') is False and 'semiActive' not in rs) else 'arh'
        elif gt=='optical': k='arh' if rng>20000 else 'ir'
        elif gt=='saclos': k='saclos'
        elif gt is None:
            if ut!='typeSPAA' and ut not in SHIP or rng>6000: continue
            k='gun'
        else: continue
        if rng>=1e8: continue
        mp=find(b,'multipathEffect'); res.append(dict(k=k,r=round(rng),min=round(find(b,'minDistance') or 0),mp=mp[2] if mp else 0,g=find(b,'loadFactorMax') or 0))
    return max(res,key=lambda q:q['r']) if res else None
aa={}
for u,v in specs.items():
    ws=[];gn=gunners(u);ic=[]
    for w in v['weapons']:
        q=arm(w['name'],v['unit_type'],w.get('ai_maximum'),w.get('ai_minimum'),w.get('effective_maximum'))
        if not q: continue
        ws.append(q); r=gn.get(w['name'].lower())
        if r: ic.append([q['k'],round(min(q['r'],r[0] or 1e9,r[2] or 1e9)),round(r[1])])
    best={}
    for w in ws:
        if w['k'] not in best or best[w['k']]['r']<w['r']: best[w['k']]=w
    bi={}
    for q in ic:
        if q[0] not in bi or bi[q[0]][1]<q[1]: bi[q[0]]=q
    # Radarbaender der Feuerleitung (tb) und der Suche (sb), wichtig fuer Anti-Radar-Raketen
    tb,sb=set(),set(); tg=next((q for q in glob.glob(DM+'/aces.vromfs.bin_u/gamedata/units/tankmodels/*.blkx') if os.path.basename(q)[:-5].lower()==u.lower()),None)
    for s in re.findall(r'"blk": "gamedata/(sensors/[^"]+)\.blk"',open(tg).read(),re.I) if tg else []:
        sg=DM+'/aces.vromfs.bin_u/gamedata/'+s.lower()+'.blkx'
        if not os.path.exists(sg): continue
        for k,q in (json.load(open(sg)).get('transivers') or {}).items():
            bd=find(q,'band'); bd=bd if isinstance(bd,list) else [bd]
            (sb if k=='search' else tb).update(z for z in bd if isinstance(z,int) and z>0)
    # i: Abfangen anfliegender Munition [Art, Reichweite, Schutzradius um die Einheit]
    aa[u.lower()]=dict(n=(names.get(u.lower()+'_1') or names.get(u.lower()+'_0') or u).replace('\u200b',''),t=v['unit_type'],w=list(best.values()),tb=sorted(tb),sb=sorted(sb),i=list(bi.values()))
# rb: Reichweite des Feuerleitradars auf 1 m2 in km, range / rcs^0.25 aus gamedata/sensors (KI-Fassung). Alle anderen: 100 km bei 4 m2 = 70.7
for k,v in {'it_samp_t_launcher':45.6,'jp_type_03_chusam_launcher':38,'cn_hq_11':34.2,'il_spyder_aio':22.2,'ussr_ai_sam_launcher_9a310':42.4,'ussr_ai_sam_launcher_9a310m1':42.4,'ussr_buk_m3_launcher':58.9,'us_aircraftcarrier_gerald_ford_ai':56.2}.items():
    if k in aa: aa[k]['rb']=v
if '--nur-aa' in sys.argv: # nur die Luftabwehr neu bauen, Karten bleiben
    f=OUT+'/data/maps.json';J=json.load(open(f))
    for k in J['aa']:
        if json.dumps(J['aa'][k]['w'])!=json.dumps(aa[k]['w']): print(k,J['aa'][k]['w'],'->',aa[k]['w'])
        J['aa'][k]=aa[k]
    json.dump(J,open(f,'w'),separators=(',',':'),ensure_ascii=False); sys.exit()
clean=lambda u:re.sub('[\u2400-\u25ff\ue000-\uf8ff\u200b]','',names.get(u+'_1') or names.get(u+'_0') or u).strip()
kinds=[('airfield_main','main'),('airfield','airfield'),('fuel_storage','fuel'),('ammo_storage','ammo'),('short_sam','sam_s'),('long_sam','sam_l'),('longrange_radar_place',None),('longrange_radar','ewr'),('sam_cover','cover'),('spaa_cover','spaa'),('strongpoint','strong'),('coastal','coast'),('aircraftcarrier','ship'),('destroyer','ship'),('frigate','ship'),('mlrs','mlrs'),('tactical_missile','tbm'),('base','base')]
def spread(us):
    # mittlerer Abstand der Einheiten vom naechsten Radar bzw. Schwerpunkt, in m
    p=[(u['local_pos'][0],u['local_pos'][2],'radar' in u['name'].lower() or 'fcs' in u['name'].lower()) for u in us if u.get('local_pos') and re.search('ai_sam|launcher|fcs|radar',u['name'].lower())]
    if len(p)<3: return 0
    c=[q for q in p if q[2]] or [(sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p),1)]
    d=sorted(min(((q[0]-r[0])**2+(q[1]-r[1])**2)**.5 for r in c) for q in p if not q[2]) or [0]
    return round(d[len(d)//2])
comps=[];ci={}
out={}
used=set()
for mid,(suf,img,hm,meta,mis,label) in MAPS.items():
    M=json.load(open(REF+'/'+meta)); half=M['world_bounds_m'][1]
    enc=M['height_encoding']
    a=np.asarray(Image.open(REF+'/'+hm).convert('RGB')).astype(np.float32)
    h=(a[...,0]*256+a[...,1])*enc['step_m']+enc['min_m']
    # 2048 Zellen (64 m bzw. 128 m), Mittelwert: Flussbetten sollen erhalten bleiben
    n=2048; f=h.shape[0]//n
    hm_=h.reshape(n,f,n,f).mean(axis=(1,3)); hh=np.maximum(hm_,0)
    q=np.clip(np.round(hh),0,65535).astype(np.uint16)
    rgb=np.zeros((n,n,3),np.uint8); rgb[...,0]=q>>8; rgb[...,1]=q&255; rgb[...,2]=(hm_<=M['water_level_m']+.3)*255
    Image.fromarray(rgb).save(f'{OUT}/data/h_{mid}.webp',lossless=True,method=4)
    Image.open(REF+'/'+img).convert('RGB').resize((2048,2048),Image.LANCZOS).save(f'{OUT}/img/maps/{mid}.webp',quality=80,method=6)
    mj=json.load(open(f'{DM}/mis.vromfs.bin_u/gamedata/missions/cta/planes/nuclear_escalation/{mis}_nuclear_escalation_tdm.blkx'))
    tm=mj['areas']['battlearea']['tm']; ba=[tm[3][0]-tm[0][0]/2,tm[3][2]-tm[2][2]/2,tm[3][0]+tm[0][0]/2,tm[3][2]+tm[2][2]/2]
    vs={}
    for v,s in(('a',suf),('b',suf+'_mirror')):
        obs=[]
        for o in json.load(open(f'{REF}/map_data{s}.json')):
            nm=o['name'][3:]
            k=next((b for a_,b in kinds if nm.startswith(a_)),0)
            if k is None: continue
            if k==0: print('unbekannt',o['name']); continue
            era=[]
            for e in ERAS:
                c={}
                for u in o['units_by_era'].get(e,[]):
                    un=u['name'].lower()
                    if u.get('unplaced') : pass
                    if un in aa and (aa[un]['w'] or k in('sam_s','sam_l','ewr','mlrs','tbm','coast')):
                        c[un]=max(c.get(un,0),u.get('count',1)); used.add(un)
                key=json.dumps(sorted(c.items()))
                if key not in ci: ci[key]=len(comps); comps.append(sorted(c.items()))
                era.append(ci[key])
            sp=[spread(o['units_by_era'].get(e,[])) for e in ERAS] if k in('sam_s','sam_l') else None
            vh=[]
            if k=='strong':
                for e in ERAS:
                    c={}
                    for u in o['units_by_era'].get(e,[]):
                        un=u['name'].lower()
                        if not(un in aa and aa[un]['w']): c[clean(un)]=max(c.get(clean(un),0),u.get('count',1))
                    vh.append([[a_,b_] for a_,b_ in c.items()])
            r=dict(k=k,t=o['team'],i=int(re.findall(r'\d+',nm)[0]) if re.findall(r'\d+',nm) else 0,x=round(o['world_pos'][0]),z=round(o['world_pos'][2]),e=era)
            if sp and any(sp): r['sp']=sp
            if any(vh): r['vh']=vh
            if o.get('runways'): r['rw']=[[round(q['start'][0]),round(q['start'][2]),round(q['end'][0]),round(q['end'][2])] for q in o['runways'][:2]]
            if k=='ship': r['c']=nm.split('_')[0]
            if o.get('route'): r['p']=[[round(p['world_pos'][0]),round(p['world_pos'][2])] for p in o['route']['points']]
            obs.append(r)
        vs[v]=obs
    out[mid]=dict(n=label,half=half,area=[round(q) for q in ba],v=vs,wl=M['water_level_m'])
    print(mid,[len(x) for x in vs.values()],hh.max())
ver=open(DM+'/version').read().strip()
json.dump(dict(version=ver,eras=[[int(q) for q in e.split('-')[1:]] for e in ERAS],aa={k:v for k,v in aa.items() if k in used},comps=comps,maps=out),open(OUT+'/data/maps.json','w'),separators=(',',':'),ensure_ascii=False)
for k in sorted(used): print(k,aa[k])
