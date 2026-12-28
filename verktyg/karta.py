#!/usr/bin/env python3
"""Gör site/karta.js av Natural Earth (fri data): kustlinje och sjöar för Sverige, och en grov världskarta.
Kör: python3 verktyg/karta.py <countries-10m.json> <ne_10m_lakes.json>"""
import json, sys, pathlib
ROT=pathlib.Path(__file__).resolve().parent.parent
X0,Y0,X1,Y1=8.6,54.6,24.6,69.4
t=json.load(open(sys.argv[1])); sx,sy=t["transform"]["scale"]; tx,ty=t["transform"]["translate"]
arcs=[]
for a in t["arcs"]:
    x=y=0; r=[]
    for dx,dy in a: x+=dx; y+=dy; r.append((x*sx+tx,y*sy+ty))
    arcs.append(r)
def ring(ids):
    out=[]
    for i in ids:
        a=arcs[i] if i>=0 else arcs[~i][::-1]
        out+=a[1:] if out else a
    return out
def klipp(r):   # Sutherland-Hodgman mot kartrutan
    for ax,g,s in ((0,X0,1),(0,X1,-1),(1,Y0,1),(1,Y1,-1)):
        ut=[]
        for i in range(len(r)):
            p,q=r[i-1],r[i]; ip,iq=(p[ax]-g)*s>=0,(q[ax]-g)*s>=0
            if ip!=iq:
                k=(g-p[ax])/(q[ax]-p[ax]); ut.append((p[0]+k*(q[0]-p[0]),p[1]+k*(q[1]-p[1])))
            if iq: ut.append(q)
        r=ut
        if not r: break
    return r
yta=lambda r:abs(sum(r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1] for i in range(len(r))))/2
def rena(r,min_yta):
    r=klipp(r)
    if len(r)<4 or yta(r)<min_yta: return None
    ut=[]
    for x,y in r:
        q=[round(x,3),round(y,3)]
        if not ut or abs(q[0]-ut[-1][0])+abs(q[1]-ut[-1][1])>.008: ut.append(q)
    return ut
def land(namn,m):
    g=next(g for g in t["objects"]["countries"]["geometries"] if g["properties"]["name"]==namn)
    polys=g["arcs"] if g["type"]=="MultiPolygon" else [g["arcs"]]
    return [r for p in polys if (r:=rena(ring(p[0]),m))]
sv=land("Sweden",.0008); gr=[r for n in("Norway","Denmark","Finland","Åland") for r in land(n,.004)]
sj=[]
for f in json.load(open(sys.argv[2]))["features"]:
    g=f["geometry"]; 
    for p in (g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]]):
        if (r:=rena([tuple(c[:2]) for c in p[0]],.006)): sj.append(r)
# Världskartan, grovt förenklad (Douglas-Peucker), för orter utanför Sverige
def tunna(r,tol):
    if len(r)<3: return r
    behall={0,len(r)-1}; ko=[(0,len(r)-1)]
    while ko:
        i,j=ko.pop(); (x1,y1),(x2,y2)=r[i],r[j]; dx,dy=x2-x1,y2-y1; n=(dx*dx+dy*dy)**.5; b,bd=0,tol
        for k in range(i+1,j):
            d=abs(dy*(r[k][0]-x1)-dx*(r[k][1]-y1))/n if n else ((r[k][0]-x1)**2+(r[k][1]-y1)**2)**.5
            if d>bd: b,bd=k,d
        if b: behall.add(b); ko+=[(i,b),(b,j)]
    return [r[k] for k in sorted(behall)]
vd=[]
for g in t["objects"]["countries"]["geometries"]:
    for p in (g["arcs"] if g["type"]=="MultiPolygon" else [g["arcs"]] if g["type"]=="Polygon" else []):
        r=ring(p[0])
        if max(x for x,_ in r)-min(x for x,_ in r)>300: r=[(x+360 if x<0 else x,y) for x,y in r]   # Ryssland korsar datumlinjen
        if yta(r)<1.2 or max(y for _,y in r)<-60: continue
        r=[[round(x,1),round(y,1)] for x,y in tunna(r,.35)]
        if len(r)>3: vd.append(r)
print("världen",len(vd),"ytor",sum(map(len,vd)),"punkter")
s="window.KARTA="+json.dumps(dict(ruta=[X0,Y0,X1,Y1],sverige=sv,grannar=gr,sjoar=sj,varlden=vd),separators=(",",":"))+";\n"
(ROT/"site/karta.js").write_text(s); print("sverige",len(sv),"grannar",len(gr),"sjöar",len(sj),len(s)//1024,"kB")
