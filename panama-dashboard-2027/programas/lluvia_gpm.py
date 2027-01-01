"""Lluvia diaria GPM IMERG por territorio, de NASA POWER (abierta, sin cuenta). Uso: lluvia_gpm.py -> fuentes/lluvia_gpm.json"""
import json,requests
from datetime import date,timedelta
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
R=Path(__file__).resolve().parents[1]; G=json.loads((R/'fuentes/datos.json').read_text())['geometry']; A,B='20200101','20261231'
cel=lambda c:(round((c[1]-.05)/.1)*.1+.05,round((c[0]-.05)/.1)*.1+.05); T={i:tuple(round(v,2) for v in cel(g['center'])) for i,g in G.items()}
def baja(c):
    for _ in range(3):
        r=requests.get('https://power.larc.nasa.gov/api/temporal/daily/point',params={'parameters':'IMERG_PRECTOT','community':'AG','latitude':c[0],'longitude':c[1],'start':A,'end':B,'format':'JSON','time-standard':'UTC'},timeout=60)
        if r.ok: break
    r.raise_for_status(); j=r.json(); assert j['header']['sources']==['IMERG'] and j['parameters']['IMERG_PRECTOT']['units']=='mm/day'; d={k:v for k,v in j['properties']['parameter']['IMERG_PRECTOT'].items() if v>-90}; u=max(d); a=date(2020,1,1); n=(date(int(u[:4]),int(u[4:6]),int(u[6:]))-a).days+1
    return c,[None if (v:=d.get((a+timedelta(k)).strftime('%Y%m%d'))) is None else round(v,1) for k in range(n)]
with ThreadPoolExecutor(5) as e: C=dict(e.map(baja,sorted(set(T.values()))))
o={'d0':'2020-01-01','unidad':'mm al día, día UTC','fuente':'GPM IMERG por NASA POWER','celda':'0,1 grados','c':{f'{a},{b}':v for (a,b),v in C.items()},'t':{i:f'{a},{b}' for i,(a,b) in T.items()}}
(R/'fuentes/lluvia_gpm.json').write_text(json.dumps(o,separators=(',',':'))); print(len(C),{k:(len(v),sum(q is None for q in v),round(sum(q or 0 for q in v[:365]))) for k,v in o['c'].items()})
