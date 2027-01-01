"""Nueve variables diarias de NASA POWER desde 2020-01-01 por celda climática (abierto, sin cuenta). Estimaciones de modelo y satélite, no estaciones. Uso: clima_diario.py -> fuentes/clima_diario.json"""
import json,requests
from datetime import date,timedelta
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
R=Path(__file__).resolve().parents[1]; G=json.loads((R/'fuentes/x.json').read_text())['gd']; K=['T2M','T2M_MAX','T2M_MIN','RH2M','WS2M','ALLSKY_SFC_SW_DWN','PRECTOTCORR','EVPTRNS','GWETROOT']; A=date(2020,1,1)
def baja(c):
    la,lo=c.split(','); r=None
    for _ in range(4):
        r=requests.get('https://power.larc.nasa.gov/api/temporal/daily/point',params={'parameters':','.join(K),'community':'AG','latitude':la,'longitude':lo,'start':'20200101','end':'20261231','format':'JSON','time-standard':'LST'},timeout=110)
        if r.ok: break
    r.raise_for_status(); j=r.json(); P=j['properties']['parameter']; n=(date(2026,12,31)-A).days+1; f=[(A+timedelta(i)).strftime('%Y%m%d') for i in range(n)]
    return c,{k:[None if (v:=P[k].get(d)) is None or v<-90 else v for d in f] for k in K},{k:v['units'] for k,v in j['parameters'].items()},j['header'].get('sources')
with ThreadPoolExecutor(3) as e: Z=list(e.map(baja,sorted({g['c'] for g in G.values()})))
u=Z[0][2]; assert all(z[2]==u for z in Z)
def rec(v):
    while v and v[-1] is None: v=v[:-1]
    return v
o={'d0':A.isoformat(),'variables':K,'unidades':u,'fuentes':Z[0][3],'c':{z[0]:{k:rec(v) for k,v in z[1].items()} for z in Z},'t':{i:g['c'] for i,g in G.items()}}
(R/'fuentes/clima_diario.json').write_text(json.dumps(o,separators=(',',':'))); print(len(Z),u,Z[0][3]); print({z[0]:{k:((A+timedelta(len(v)-1)).isoformat(),sum(q is None for q in v)) for k,v in o['c'][z[0]].items()} for z in Z[:2]})
