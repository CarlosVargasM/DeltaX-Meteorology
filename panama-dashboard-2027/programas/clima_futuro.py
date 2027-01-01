"""Temperatura y lluvia anual 2001-2020 y futuras de cada territorio, ráster FAO GAEZ v5 (celda de unos 9 km, cinco modelos climáticos y su conjunto).
Uso: python3 modelos/clima_futuro.py <carpeta de parcelas> <salida.json>"""
import json,sys,urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import rasterio,numpy as np
from shapely.geometry import shape
B='https://storage.googleapis.com/storage/v1/b/fao-gismgr-gaez-v5-data/o'; U='https://storage.googleapis.com/fao-gismgr-gaez-v5-data/'; P={}
for f in sorted(Path(sys.argv[1]).glob('*.geojson')):
    g=[shape(q['geometry']) for q in json.loads(f.read_text())['features']]; P[f.stem]=([(q.centroid.x,q.centroid.y) for q in g],np.array([q.area for q in g]))
K=[]
for v in('TMP','PRC'):
    d=json.load(urllib.request.urlopen(f'{B}?prefix=DATA/GAEZ-V5/MAPSET/RES01-{v}/&maxResults=1000&fields=items(name)',timeout=40))
    for i in d['items']:
        q=i['name'].split('/')[-1].split('.')
        if q[-1]=='tif' and(q[2]=='HP0120' or(q[2] in('FP2140','FP4160') and q[4] in('SSP126','SSP370'))): K.append((v,q[2],q[3],q[4],i['name']))
def lee(z):
    v,p,m,s,n=z
    with rasterio.Env(GDAL_HTTP_MAX_RETRY='4',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'),rasterio.open(U+n) as d:
        nd=d.nodata; o={}
        for i,(xy,w) in P.items():
            x=np.array([float(q[0]) for q in d.sample(xy)]); f=np.isfinite(x)&(x!=nd)&(x>-9); o[i]=round(float((x[f]*w[f]).sum()/w[f].sum()),2) if f.any() else None
        return v,p,m,s,o,(d.scales[0],nd)
o={'modelos':sorted({k[2] for k in K}),'t':{i:{} for i in P}}
with ThreadPoolExecutor(12) as X:
    for v,p,m,s,r,e in X.map(lee,K):
        for i,x in r.items(): o['t'][i].setdefault(v,{}).setdefault(f'{p}.{s}',{})[m]=x
Path(sys.argv[2]).write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))); print(o['modelos'],len(K),e); [print(i,json.dumps(o['t'][i])) for i in('SV-05','PA-PNM-01')]; print('sin valor',[i for i,t in o['t'].items() if any(x is None for v in t.values() for s in v.values() for x in s.values())])
