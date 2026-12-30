#!/usr/bin/env python3
"""Baut data/planes.json (Tech-Tree, Flugzeugdaten, Bewaffnung) und die Flugzeugbilder.
Aufruf: build_planes.py <klon War-Thunder-Datamine> <site>"""
import json,re,sys,os,glob,csv,collections
from PIL import Image
DM,OUT=sys.argv[1:3]
G=DM+'/aces.vromfs.bin_u/gamedata/'
L=lambda x:x if isinstance(x,list) else ([] if x is None else [x])
idx={}
for g in glob.glob(G+'weapons/**/*.blkx',recursive=True): idx.setdefault(g[len(G):-5].lower(),g)
fmi={os.path.basename(g)[:-5].lower():g for g in glob.glob(G+'flightmodels/*.blkx')}
fmf={os.path.basename(g)[:-5].lower():g for g in glob.glob(G+'flightmodels/fm/*.blkx')}
wpi={os.path.basename(g)[:-5].lower():g for g in glob.glob(G+'flightmodels/weaponpresets/*.blkx')}
def lang(f):
    d={}
    for r in csv.reader(open(f'{DM}/lang.vromfs.bin_u/lang/{f}.csv',encoding='utf-8'),delimiter=';'):
        if len(r)>4: d[r[0].lower()]=re.sub('[\u2400-\u25ff\ue000-\uf8ff\u200b]','',(r[4] or r[1])) if f=='units' else (r[4] or r[1]).replace('\\t',' ').strip()
    return d
UN,WN,MN=lang('units'),lang('units_weaponry'),lang('units_modifications')
MN={**WN,**MN}
def find(o,k):
    if isinstance(o,dict):
        if k in o: return o[k]
        o=list(o.values())
    if isinstance(o,list):
        for q in o:
            r=find(q,k)
            if r is not None: return r
W={}      # Waffen-ID -> Eigenschaften
def weapon(blk,depth=0):
    """liefert (id,anzahl) fuer eine Waffendatei; Behaelter werden aufgeloest"""
    p=blk.lower().replace('\\','/').lstrip('/')
    p=re.sub(r'^gamedata/','',p); p=re.sub(r'\.blk$','',p)
    g=idx.get(p)
    if not g: return None
    x=json.load(open(g)); b=os.path.basename(p)
    if x.get('container') or 'blk' in x and 'rocket' not in x and 'bomb' not in x:
        sub=[y for y in L(x.get('blk'))]
        if not sub or depth>3: return None
        r=weapon(sub[0],depth+1); n=L(x.get('bullets') or x.get('amount'))
        cnt=x.get('bullets') or len(sub) or 1
        cnt=cnt[0] if isinstance(cnt,list) else cnt
        return (r[0],r[1]*max(cnt,1)) if r else None
    if b in W: return (b,1)
    o=x.get('bomb') or x.get('rocket') or x.get('torpedo'); 
    if not o: return None
    gu=o.get('guidanceType'); gd=o.get('guidance') or {}; rs=gd.get('radarSeeker'); ic=str(o.get('iconType',''))+' '+b
    isb='bomb' in x
    num=lambda v:max([q for q in L(v) if isinstance(q,(int,float))] or [0])
    tnt=num(o.get('explosiveMass')); mass=num(o.get('mass'))
    rng=num(o.get('rangeMax')) or num(o.get('maxDistance'))
    if isb:
        if 'nuclear' in ic or tnt>20000 or 'kt' in b or re.search(r'b_?61|b57|rn_24|rn24|rn28|an_52|we177',b): k='nuke'
        elif 'napalm' in ic or re.search('incend|napalm|blu_1|blu_27|mk_77|zb_|zab',b): k='fire'
        elif re.search('cluster|cbu|rbk|bl_755|belouga|bk_90|mk_20|rockeye',ic): k='cluster'
        elif gu: k='glide' if (o.get('wingAreaMult') or 0)>=3 or re.search(r'sdb|gbu_39|gbu_53|gbu_62|gbu_64|spice|jdam_er|agm_154|umpk|upab_.*k|ls_6|ls6|hosbo|hope|fk_?3|fz_|glide',ic) else {'sns':'gps','laser':'lgb','optical':'tv','saclos':'tv','radar':'gps'}.get(gu,'gps')
        else: k='drag' if re.search(r'snakeye|_air\b|_air$|hi_drag|high_drag|retard|sprk|shnp|_ps|mk_?117r|sap_ret|parachute|r_spice|_drag|250_ld|bap|durandal|mk13_hd|_hd|mk_83_air|m117_re|250_t|ofab_250sh|fab_\d+sh|zab_ps',b) or o.get('parachute') or o.get('brakeChuteTime') else 'bomb'
        if o.get('brakeCxK',0) and k=='bomb' and (o.get('brakeCxK') or 0)>.3: k='drag'
    else:
        if o.get('bulletType')=='aam' or (rs and rs.get('aircraftAsTarget',True) and rs.get('targetSignatureType')!='radarIntercept' and not rs.get('groundVehiclesAsTarget') and not re.search('agm|kh_|harpoon|brimstone|c80|exocet|rbs|asm|kormoran',b)) or 'air_to_air' in ic:
            k='aam_ir'
            if rs: k='aam_sarh' if (rs.get('semiActive') or rs.get('active') is False) else 'aam_arh'
            elif gu in('saclos','beamRiding') : k='aam_man'
        elif rs and rs.get('targetSignatureType')=='radarIntercept': k='arm'
        elif rs: k='asm' if not re.search('brimstone|spear|agm_114l|jagm|agm_179',b) else 'agm'
        elif gu and gu!='unguided': k='agm'
        else: k='rocket'
        if k=='agm' and (tnt>60 and rng>=60000): k='cruise'
        t=gd.get('table0') or {}
        if k in('arm','agm','aam_ir','aam_sarh','aam_arh') and t.get('rangeMax'): 
            q=[z for z in t['rangeMax'] if isinstance(z,(int,float))]
            if q: o['_low']=max(q)
        if mass<12 and k=='rocket' and tnt<.05: return None
    n=WN.get(f'weapons/{b}/short') or WN.get(f'weapons/{b}') or b
    if '☢' in n: k='nuke'
    if re.search(r'ld_?10|agm_122',b): k='arm'
    if k=='glide' and gu=='laser' and not re.search('jdam|62|64',b): k='lgb'
    bd=[z for z in L((rs or {}).get('band')) if isinstance(z,int)] if k=='arm' else None
    W[b]=dict(n=n,k=k,g=gu or '',m=round(mass),e=round(tnt,1),r=round(rng),**({'l':round(o['_low'])} if '_low' in o else {}),**({'bd':bd} if bd else {}))
    return (b,1)
# --- Bewertung je Einsatzart -------------------------------------------------
STYLE=''  # Waffenfamilie, auf die sich die Hauptwaffe beschraenkt
MANUAL=re.compile(r'agm_12|as_?20|as_?30|kh_?23|nord|kh_?66|yasser|bullpup',re.I)
def family(b):
    w=W[b]; k=w['k']; g=w['g'] not in('','unguided')
    if k=='arm': return 'arm'
    if k=='asm': return 'asm'
    if k in('glide','gps','cruise'): return 'ff'
    if k=='rocket': return 'las' if g or MANUAL.search(b) else 'rak'
    if k in('bomb','drag','cluster'): return 'ff' if g else 'bom'
    if k=='agm': return 'agm' if w['g']=='optical' or 'radar' in w['g'] else 'las'
    if k in('lgb','tv'): return 'las'
    return ''
def val(b,n,role,era):
    if role!='air' and STYLE and family(b)!=STYLE: return 0
    return val0(b,n,role,era)
def val0(b,n,role,era):
    w=W[b]; k=w['k']; e=w['e']; r=w['r']
    if k in('nuke','fire'): return 0
    if role=='sead':
        if k=='arm' and era and era not in (w.get('bd') or [era]): return 0
        s={'arm':100+min(r,150000)/3000,'glide':46 if w['m']<220 else 40,'cruise':60,'agm':(34 if r>=15000 else 22 if r>=7000 else 11),'gps':22,'tv':20,'lgb':18,'cluster':13,'drag':10,'bomb':8,'rocket':.35 if w['m']<60 else 3,'asm':0}.get(k,0)
        return s*(n if w['m']>=60 else n*.25)**.8
    if role=='depot':
        # Gebaeude: Sprengmasse zaehlt, Lenkung und Abstand geben Aufschlag
        m={'glide':2.0,'gps':1.6,'tv':1.6,'lgb':1.5,'cruise':2.2,'agm':1.7 if r>=7000 else 1.2,'drag':1.25,'bomb':1.0,'cluster':.35,'rocket':.45,'arm':0,'asm':0}.get(k,0)
        return (min(e,480)**.85)*n*m
    if role=='field':
        m={'gps':1.15,'glide':1.15,'lgb':1.05,'tv':1.05,'drag':1.1,'bomb':1.0,'cruise':1.1,'agm':.6,'rocket':.4,'cluster':.4}.get(k,0)
        return e*n*m
    if role=='cas':
        s={'agm':(30 if r>=7000 else 16),'glide':17 if w['m']<220 else 13,'cluster':11,'lgb':12,'gps':8,'tv':12,'drag':5,'bomb':4.5,'rocket':1.0 if w['m']<60 else 4,'cruise':12}.get(k,0)
        return s*(n if w['m']>=60 else n*.3)**.9
    if role=='sea':
        s={'asm':60+min(r,150000)/5000,'agm':16,'tv':12,'lgb':12,'bomb':5,'drag':5,'rocket':.5 if w['m']<60 else 5}.get(k,0)
        return s*(min(e,480)/100)**.5*(n if w['m']>=60 else n*.3)**.8
    if role=='air':
        return n*{'aam_arh':10+min(r,100000)/15000,'aam_sarh':5.5,'aam_ir':4+min(r,20000)/8000+irq(w['n']),'aam_man':1}.get(k,0)
    return 0
IRQ={'AIM-9X':9,'IRIS-T':9,'R-74':6,'AAM-5':9,'PL-10':9,'Python 5':9,'R-73':4,'AIM-9M':3,'Magic 2':3,'AAM-3':3,'RB 74M':3,'PL-5E':3,'Python 4':6,'MICA-IR':7,'PL-8B':3,'AIM-9L/I':2.5,'PL-5C':1.5,'Python 3':1.5,'R-60M':.5}
def irq(n): return next((v for k,v in IRQ.items() if k.lower() in n.lower()),0)
def merge(c,role,era):
    d=collections.OrderedDict()
    for b,n in sorted(c.items(),key=lambda x:-val(x[0],x[1],role,era)):
        k=W[b]['n']
        if k in d: d[k][1]+=n
        else: d[k]=[b,n]
    return list(d.values())
def aams(slots,pick,put,total,cap):
    # Pylone paarweise von aussen nach innen: aussen IR, innen Radar
    if not slots: return
    isA=lambda k:k.startswith('aam'); mid=(min(slots)+max(slots))/2
    c={s:[p for p in ps if p['w'] and all(isA(W[b]['k']) for b,n in p['w'])] for s,ps in slots.items() if s not in pick}
    g=collections.defaultdict(list)
    for s,ps in c.items():
        if ps: g[abs(s-mid)].append(s)
    dists=sorted(g,reverse=True); isir=lambda p:W[p['w'][0][0]]['k']=='aam_ir'
    irg=next((d for d in dists if any(isir(p) for s in g[d] for p in c[s])),None)
    order=([irg] if irg is not None and len(dists)>1 else [])+[d for d in sorted(dists) if d!=irg or len(dists)==1]
    q=lambda p:-sum(val(b,n,'air',0) for b,n in p['w'])
    for d in order:
        for s in sorted(g[d]):
            if sum(total(isA).values())>=cap: return
            ps=sorted(c[s],key=lambda p:((not isir(p)) if d==irg and len(dists)>1 else isir(p),q(p)))
            for p in ps:
                if put(s,p): break
def loadout(slots,lim,role,era=0):
    """Waehlt je Pylon ein Preset; beachtet Abhaengigkeiten, Sperren und Gewichte."""
    pick={}; 
    def conflicts(s,p):
        for bs,bp in p['ban']:
            q=pick.get(bs)
            if q and (bp is None or q['n']==bp): return True
        for t,q in pick.items():
            for bs,bp in q['ban']:
                if bs==s and (bp is None or bp==p['n']): return True
        return False
    def mass(extra=0): return sum(p['mass'] for p in pick.values())+extra
    def put(s,p,depth=0):
        if s in pick: return pick[s]['n']==p['n']
        if conflicts(s,p) or lim and mass(p['mass'])>lim: return False
        saved=dict(pick); pick[s]=p
        for alts in p['dep']:
            ok=any(ds in pick and pick[ds]['n']==dn for ds,dn in alts)
            if not ok and depth<4:
                for ds,dn in alts:
                    q=next((z for z in slots.get(ds,[]) if z['n']==dn),None)
                    if q and put(ds,q,depth+1): ok=True;break
            if not ok: pick.clear(); pick.update(saved); return False
        return True
    def total(kinds):
        c=collections.Counter()
        for p in pick.values():
            for b,n in p['w']: 
                if kinds(W[b]['k']): c[b]+=n
        return c
    isA=lambda k:k.startswith('aam')
    if role!='air':
        # eine Hauptwaffe bestimmen: beste Summe ueber alle Pylone, dann auffuellen
        fam=collections.defaultdict(float)
        for s,ps in slots.items():
            best={}
            for p in ps:
                for b,n in p['w']: best[b]=max(best.get(b,0),val(b,n,role,era))
            for b,v in best.items(): fam[b]+=v
        for main in sorted(fam,key=lambda b:-fam[b]):
            if fam[main]<=0: break
            got=0
            for s in sorted(slots,key=lambda s:-max([val(b,n,role,era) for p in slots[s] for b,n in p['w'] if b==main] or [0])):
                if s in pick: continue
                if role=='sead' and W[main]['k']=='arm' and got>=4: break
                for p in sorted(slots[s],key=lambda p:-sum(val(b,n,role,era) for b,n in p['w'] if b==main)):
                    if not any(b==main for b,n in p['w']): break
                    if put(s,p): got+=1;break
            if got: break
        if not pick: return None
        # Selbstschutz: Luft-Luft-Raketen auf freie Pylone (hoechstens 6)
        aams(slots,pick,put,total,4)
        global STYLE
        old=STYLE
        if role=='sead' and STYLE!='rak': STYLE='rak'  # nach dem Radar bleiben die Werfer, dafuer Raketen
        if True:
            # Zweitwaffe: restliche Pylone mit Strike-Waffen fuellen
            for s in slots:
                if s in pick: continue
                for p in sorted(slots[s],key=lambda p:-sum(val(b,n,role,era) for b,n in p['w'])):
                    if sum(val(b,n,role,era) for b,n in p['w'])<=0: break
                    if put(s,p): break
    else:
        aams(slots,pick,put,total,16)
        if not total(isA): return None
    if role!='air': STYLE=old
    # Zielbehaelter mitnehmen, wenn noch Platz ist
    kinds={W[b]['k'] for p in pick.values() for b,n in p['w']}
    if role!='air' and not any(p['pod'] for p in pick.values()) and kinds&{'agm','lgb','tv','gps','glide'}:
        for s,ps in slots.items():
            if s in pick: continue
            for p in ps:
                if p['pod']=='T' and put(s,p): break
            else: continue
            break
    c=total(lambda k:True)
    return dict(w=merge(c,role,era),s=[[s,p['w'][0][0] if p['w'] else '',p['w'][0][1] if p['w'] else 0,p['pod']] for s,p in sorted(pick.items())],mods=sorted({m for p in pick.values() for m in p['mod']}),m=round(mass()))
def parse_slots(f,unit):
    slots={};lim=0;cm=collections.Counter()
    def cmcount(w):
        if w.get('trigger')!='countermeasures': return
        b=os.path.basename(w['blk']).lower()
        t='chaff' if 'chaff_only' in b or 'only_chaff' in b else 'flare' if 'only_flare' in b else 'mix'
        if '_pod' in b: t='pod_'+t
        cm[t+('_large' if 'large' in b else '')]+=(w.get('bullets') or 0)
    for w in L((f.get('commonWeapons') or {}).get('Weapon')): cmcount(w)
    if 'WeaponSlots' in f:
        ws=f['WeaponSlots']; lim=ws.get('maxloadMass') or 0; blk={}
        for s in L(ws.get('WeaponSlot')):
            i=s.get('index',0); ps=[]
            tier=s.get('tier',i)
            for p in L(s.get('WeaponPreset')):
                items=L(p.get('Weapon'))
                if i==0:
                    for w in items: cmcount(w)
                    continue
                c=collections.Counter(); ms=0; pod=''
                for w in items:
                    t=w.get('trigger','')
                    if w.get('dummy') or not w.get('blk'): continue
                    if t=='targetingPod': pod='T' if p.get('hasTargetingPod') else (pod or 'P'); continue
                    if t=='fuel tanks': pod='F';continue
                    if t in('countermeasures',): pod='C';continue
                    if t in('cannon','machine gun','additional gun','gunner0','boosters'): pod=pod or 'G';continue
                    r=weapon(w['blk'])
                    if r: n=r[1]*(w.get('bullets') or 1); c[r[0]]+=n; ms+=W[r[0]]['m']*n
                if not c and not pod: continue
                if any(W[b]['k']=='nuke' for b in c): continue
                dep=[]
                for d in L(p.get('DependentWeaponPreset')): dep.append((d.get('slot'),d.get('preset')))
                g=collections.defaultdict(list)
                for ds,dn in dep: g[ds].append((ds,dn))
                ps.append(dict(n=p.get('name'),w=list(c.items()),mass=ms,pod=pod,dep=list(g.values()),ban=[(d.get('slot'),d.get('preset')) for d in L(p.get('BannedWeaponPreset'))],mod=L(p.get('reqModification'))))
            if ps: slots[tier]=ps; blk[i]=tier
        for ps in slots.values():
            for p in ps:
                p['dep']=[[(blk.get(a,a),b) for a,b in x] for x in p['dep']]; p['ban']=[(blk.get(a,a),b) for a,b in p['ban']]
    else:
        ps=[]
        for q in L((f.get('weapon_presets') or {}).get('preset')):
            g=wpi.get(os.path.basename(q['blk'])[:-4].lower())
            if not g: continue
            c=collections.Counter()
            for w in L(json.load(open(g)).get('Weapon')):
                if w.get('trigger')=='countermeasures': cmcount(w)
                if w.get('dummy') or w.get('trigger') in('countermeasures','fuel tanks','cannon','machine gun','targetingPod') or not w.get('blk'): continue
                r=weapon(w['blk'])
                if r: c[r[0]]+=r[1]*(w.get('bullets') or 1)
            if c and not any(W[b]['k']=='nuke' for b in c): ps.append(dict(n=q['name'],w=list(c.items()),mass=0,pod='',dep=[],ban=[],mod=L(q.get('reqModification'))))
        if ps: slots[1]=ps
    return slots,lim,cm
wp=json.load(open(DM+'/char.vromfs.bin_u/config/wpcost.blkx')); shop=json.load(open(DM+'/char.vromfs.bin_u/config/shop.blkx'))
sens={}
def sensor(b):
    b=re.sub(r'^gamedata/','',b.lower())[:-4]
    if b not in sens:
        g=G+b+'.blkx'; m=[q for q in glob.glob(G+'sensors/**/*.blkx',recursive=True) if q.lower()==g.lower()] if not os.path.exists(g) else [g]
        sens[b]=json.load(open(m[0])) if m else {}
    return sens[b]
UT=json.load(open(DM+'/char.vromfs.bin_u/config/unittags.blkx'))
TR={'exp_fighter':'Jäger','exp_assault':'Jagdbomber','exp_bomber':'Bomber'}
planes={}
def plane(u,sh):
    if re.search(r'^nt_|_event$|^uav_|^ucav_|killstreak|tutorial|_nt$',u): return False
    w=wp.get(u) or {}
    er=w.get('economicRankHistorical'); 
    if er is None: return False
    if w.get('unitMoveType')!='air': return False
    n=UN.get(u.lower()+'_shop') or UN.get(u.lower()+'_1') or UN.get(u.lower()+'_0') or u
    pr='sq' if sh.get('isClanVehicle') or w.get('researchType')=='clanVehicle' else 'pr' if (w.get('costGold') or sh.get('gift') or sh.get('event') or w.get('gift')) else ''
    cv=(((UT.get(u) or {}).get('tags') or {}).get('carrier_take_off'))
    d=dict(n=n,f=UN.get(u.lower()+'_0') or n,br=er,rk=w.get('rank',0),c=TR.get(w.get('unitClass'),''))
    if pr: d['p']=pr
    if cv: d['cv']=1 # darf auf Flugzeugtraegern starten
    if pr=='pr' and (sh.get('showOnlyWhenBought') or sh.get('marketplaceItemdefId') or sh.get('event') or sh.get('hideFeature') or sh.get('reqFeature')): d['h']=1
    if er>=23 and u.lower() in fmi:
        f=json.load(open(fmi[u.lower()]))
        fmn=os.path.basename(str(f.get('fmFile',u)))
        fmn=re.sub(r'\.blk$','',fmn).lower()
        x=json.load(open(fmf[fmn])) if fmn in fmf else {}
        alt=(x.get('Passport') or {}).get('Alt') or {}
        sp=[q for q in L(alt.get('maxSpeedWep') or alt.get('maxSpeedNom')) if isinstance(q,list)]
        d['v0']=round(sp[0][1]) if sp else round(w.get('speed',250)*3.6 if w.get('speed',0)<700 else 1000)
        d['v1']=round(max(q[1] for q in sp)) if sp else d['v0']
        sh_=(UT.get(u) or {}).get('Shop') or {}
        if sh_.get('maxSpeed'): d['v1']=round(sh_['maxSpeed']*3.6 if sh_['maxSpeed']<1000 else sh_['maxSpeed'])
        d['v0']=min(round(d['v1']*.62) if d['v1']>1500 else round(d['v1']*.8) if d['v1']>1250 else round(d['v1']*.92),1350) if sh_.get('maxSpeed') else d['v0']
        d['fl']=w.get('maxFlightTimeMinutes') or 0
        slots,lim,cm=parse_slots(f,u)
        d['cm']=dict(cm)
        bands=set();maw=esm=rwr=False
        for s in L((f.get('sensors') or {}).get('sensor')):
            z=sensor(s.get('blk','')) if s.get('blk') else {}
            if z.get('type')=='rwr' and not s.get('external'):
                if 'esm' in s['blk'].lower(): esm=True
                rwr=True; bands|={int(k[4:]) for k in z if re.fullmatch(r'band\d+',k) and z[k]}
            if z.get('type')=='mlws': maw=True
        if (x.get('AvailableControls') or {}).get('hasManeuverabilityMode') is True: d['mm']=1
        if rwr: d['rw']=sorted(bands)
        if maw or any('_maw' in str(q) for q in [json.dumps(f.get('commonWeapons') or {})]): d['maw']=1
        rcs=find(f,'radarCrossSectionAspectMultFront')
        if rcs is not None and rcs<.2: d['lo']=1; d['st']=[rcs,find(f,'radarCrossSectionAspectMultSide'),find(f,'radarCrossSectionAspectMultRear')]
        lo={}
        global STYLE
        STYLE=''
        r=loadout(slots,lim,'air')
        if r and r['w']: lo['air']=r
        for fam in('arm','ff','rak','bom','agm','las','asm'):
            for role in(('sead8','sead6','sead5') if fam=='arm' else ('sea',) if fam=='asm' else ('sead','cas','depot','field') if fam=='ff' else ('sead','cas','depot','field','sea')):
                STYLE=fam; band=int(role[4:] or 0) if role.startswith('sead') else 0
                r=loadout(slots,lim,role[:4] if band else role,band)
                if r and r['w']:
                    r['w'].sort(key=lambda x:family(x[0])!=fam)
                    if family(r['w'][0][0])==fam: lo[fam+'_'+role]=r
        STYLE=''
        cc=(1 if f.get('haveCCIPForBombs') else 0)|(2 if f.get('haveCCIPForRocket') else 0)|(4 if f.get('haveCCRPForBombs') else 0)
        d['cc']=cc
        for r in lo.values(): r['mods']=[MN.get('modification/'+m) or MN.get(m) or m for m in r['mods']]
        seen={}
        for k_ in list(lo):
            q=json.dumps(lo[k_],sort_keys=True)
            if q in seen: lo[k_]=seen[q]
            else: seen[q]=k_
        d['lo_']=lo
    planes[u]=d
    im=DM+f'/atlases.vromfs.bin_u/units/{u}.png'; g=next((q for q in(im,im.lower()) if os.path.exists(q)),None)
    if g: Image.open(g).convert('RGBA').save(f'{OUT}/img/planes/{u.lower()}.webp',quality=82,method=3)
    h=next((q for q in(DM+f'/tex.vromfs.bin_u/aircrafts/{u}.png',DM+f'/tex.vromfs.bin_u/aircrafts/{u.lower()}.png') if os.path.exists(q)),None)
    if h and er>=23: d['hi']=1; Image.open(h).convert('RGBA').save(f'{OUT}/img/hero/{u.lower()}.webp',quality=78,method=3)
    return True
nations=[]
for c,cv in shop.items():
    cols=[]
    for r in L(cv['aviation'].get('range')):
        col=[]
        for k,v in r.items():
            sub=[q for q in v if isinstance(v[q],dict)]
            if 'rank' in v:
                if v['rank']>=5 and plane(k,v): col.append(dict(u=[k],rk=wp[k]['rank'],x=1 if v.get('reqAir')=='' else 0))
            else:
                ids=[q for q in sub if v[q].get('rank',0)>=5 and plane(q,v[q])]
                if ids: 
                    col.append(dict(u=ids,rk=wp[ids[0]]['rank'],x=1 if v.get('reqAir')=='' else 0,**({'g':UN.get(('shop/group/'+k).lower()) or k} if len(ids)>1 else {})))
                    if len(ids)>1:
                        im=DM+f'/atlases.vromfs.bin_u/units/{k}.png'
                        if os.path.exists(im): col[-1]['i']=k.lower(); Image.open(im).convert('RGBA').save(f'{OUT}/img/planes/{k.lower()}.webp',quality=82,method=3)
        if col: cols.append(col)
    nations.append(dict(id=c[8:],cols=cols)); print(c,len(cols),sum(len(x) for x in cols))
json.dump(dict(nations=nations,planes=planes,weapons=W),open(OUT+'/data/planes.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump(dict(W=W),open('/tmp/w.json','w'))
print(len(planes),sum(1 for p in planes.values() if 'lo_' in p),len(W),collections.Counter(w['k'] for w in W.values()))
