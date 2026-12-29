#!/usr/bin/env python3
"""Liest AC3D-Modelle (FlightGear) und schreibt je Flugzeug ein Zwischenformat: JSON mit Objekten je Textur."""
import re,sys,os,json,math,array
def parse(p):
    L=open(p,encoding='latin-1').read().split('\n');i=0;mats=[]
    def obj():
        nonlocal i
        o=dict(name='',tex='',rep=(1,1),off=(0,0),loc=(0,0,0),rot=None,v=[],s=[],k=[],crease=45.0,type=L[i].split()[1]);i+=1
        while i<len(L):
            t=L[i].split()
            if not t: i+=1;continue
            c=t[0]
            if c=='name':o['name']=L[i].split(None,1)[1].strip('" \r');i+=1
            elif c=='data':n=int(t[1]);i+=2
            elif c=='texture':o['tex']=L[i].split(None,1)[1].strip('" \r').split('" ')[0];i+=1
            elif c=='texrep':o['rep']=(float(t[1]),float(t[2]));i+=1
            elif c=='texoff':o['off']=(float(t[1]),float(t[2]));i+=1
            elif c=='rot':o['rot']=[float(x) for x in t[1:10]];i+=1
            elif c=='loc':o['loc']=tuple(float(x) for x in t[1:4]);i+=1
            elif c=='crease':o['crease']=float(t[1]);i+=1
            elif c=='numvert':
                n=int(t[1]);i+=1
                for _ in range(n):o['v'].append(tuple(float(x) for x in L[i].split()[:3]));i+=1
            elif c=='numsurf':
                n=int(t[1]);i+=1
                for _ in range(n):
                    fl=int(L[i].split()[1],16);i+=1;m=0
                    
                    while i<len(L) and not L[i].startswith('refs'):
                        if L[i].startswith('mat'):m=int(L[i].split()[1])
                        i+=1
                    r=int(L[i].split()[1]);i+=1;q=[]
                    for _ in range(r):a=L[i].split();q.append((int(a[0]),float(a[1]),float(a[2])));i+=1
                    o['s'].append((fl,m,q))
            elif c=='kids':
                n=int(t[1]);i+=1
                for _ in range(n):
                    while i<len(L) and not L[i].startswith('OBJECT'):i+=1
                    if i>=len(L):break
                    o['k'].append(obj())
                return o
            else:i+=1
        return o
    while not L[i].startswith('OBJECT'):
        if L[i].startswith('MATERIAL'):
            g=re.search(r'rgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)',L[i]);tr=re.search(r'trans\s+([\d.e-]+)',L[i]);mats.append((float(g[1]),float(g[2]),float(g[3]),float(tr[1]) if tr else 0))
        i+=1
    return mats,obj()
def walk(o,fn,M=None,path=''):
    M=M or ([1,0,0,0,1,0,0,0,1],(0,0,0));R,T=M;r=o['rot'] or [1,0,0,0,1,0,0,0,1];l=o['loc']
    ap=lambda R,v:(v[0]*R[0]+v[1]*R[3]+v[2]*R[6],v[0]*R[1]+v[1]*R[4]+v[2]*R[7],v[0]*R[2]+v[1]*R[5]+v[2]*R[8])
    q=ap(R,l);T2=(T[0]+q[0],T[1]+q[1],T[2]+q[2]);R2=[sum(r[a*3+k]*R[k*3+b] for k in range(3)) for a in range(3) for b in range(3)]
    p=path+'/'+o['name'];fn(o,[tuple(a+b for a,b in zip(ap(R2,v),T2)) for v in o['v']],p)
    for k in o['k']:walk(k,fn,(R2,T2),p)
if __name__=='__main__':
    f=sys.argv[1];m,o=parse(f);rows=[]
    def fn(o,v,p):
        if o['s']:
            b=[(min(q[a] for q in v),max(q[a] for q in v)) for a in range(3)];rows.append((p,o['tex'],len(o['s']),b))
    walk(o,fn)
    print(len(rows),'Objekte',sum(r[2] for r in rows),'Flaechen');
    for r in rows:print(r[0][:60].ljust(60),r[1][-26:].ljust(26),str(r[2]).rjust(6),' '.join(f'{a:.1f}..{b:.1f}' for a,b in r[3]))
