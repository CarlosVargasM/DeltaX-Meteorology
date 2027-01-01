"""Lee los datos del tablero DeltaX guardados en las ocho ramas de GitHub y los entrega en el formato que pide cada motor. Solo usa la biblioteca estándar.
Cada archivo se descarga del commit que fija catalogo.json y se compara con su SHA-256; si no coincide, se detiene.

  python leer.py lista
  python leer.py indice SV-07 NDVI            filas mes, valor: DeltaX-AI models/forecasting/run.py
  python leer.py serie SV-07 PRECTOTCORR      arreglo de números: DeltaX-Meteorology timesfm_forecast.py
  python leer.py rio SV-05 2026-06-01 2026-08-29   filas date, flow_m3_s, rain_mm: DeltaX-NaturalResources streamflow_qc.py y trihydra_adapter.py
  python leer.py conectividad fija            deltax.connectivity.v1, el formato de DeltaX-SocialImpact
  python leer.py pesca SV                     CSV: DeltaX-FinancialIntelligence docs/terminal/csv.mjs
  python leer.py archivo <repositorio> <ruta> el archivo original, comprobado"""
import csv,gzip,hashlib,io,json,sys
from datetime import date,timedelta
from pathlib import Path
from urllib.request import urlopen
CAT=json.loads((Path(__file__).parent/'catalogo.json').read_text(encoding='utf-8')); _M={}
def archivo(repo,ruta):
    a=next((x for x in CAT['archivos'] if x['repositorio']==repo and x['ruta']==ruta),None)
    if a is None: raise KeyError(f'{repo}/{ruta} no está en el catálogo')
    if a['url'] not in _M:
        with urlopen(a['url'],timeout=120) as r: b=r.read()
        if hashlib.sha256(b).hexdigest()!=a['sha256']: raise ValueError('SHA-256 distinto: '+a['url'])
        _M[a['url']]=b
    return _M[a['url']]
def datos(repo,ruta):
    b=archivo(repo,ruta); return json.loads(gzip.decompress(b) if ruta.endswith('.gz') else b)
def _dias(d0,v): d=date.fromisoformat(d0); return {(d+timedelta(i)).isoformat():x for i,x in enumerate(v)}
def historial(territorio): return datos('DeltaX-MRV',f'consumo/history/{territorio}.json')
def indice(territorio,variable='NDVI',sin_revisar=False):
    """Un mes sin observación válida no aparece. Con sin_revisar=True se omiten los meses cuyo EVI tiene celdas no válidas."""
    t=csv.DictReader(io.StringIO(archivo('DeltaX-MRV','consumo/indices_mensuales.csv').decode()))
    return [{'month':r['mes'],'value':float(r['valor'])} for r in t if r['territorio']==territorio and r['variable']==variable and not (sin_revisar and r['por_revisar'])]
def clima(territorio,variable):
    d=datos('DeltaX-Meteorology','datos/clima_diario.json'); return _dias(d['d0'],d['c'][d['t'][territorio]][variable])
def lluvia(territorio):
    d=datos('DeltaX-Meteorology','datos/lluvia_gpm.json'); return _dias(d['d0'],d['c'][d['t'][territorio]])
def serie(territorio,variable): return [v for v in clima(territorio,variable).values() if v is not None]
def rio(territorio,desde,hasta):
    """Caudal simulado de GEOGLOWS y lluvia de GPM. Un día sin dato queda en null."""
    d=datos('DeltaX-NaturalResources','datos/caudal.json'); t=datos('DeltaX-NaturalResources','datos/rio_tramos.json')[territorio]['tramos']
    if not t: raise ValueError(territorio+' no tiene río modelado')
    q=_dias(d['d0'],d['r'][str(t[0][0])]['q']); l=lluvia(territorio); o=[]; x=date.fromisoformat(desde)
    while x<=date.fromisoformat(hasta): k=x.isoformat(); o.append({'date':k,'flow_m3_s':q.get(k),'rain_mm':l.get(k)}); x+=timedelta(1)
    return o
def pesca(pais):
    return [r for r in csv.DictReader(io.StringIO(archivo('DeltaX-FinancialIntelligence','consumo/precio_pesca.csv').decode())) if r['pais']==pais]
def viento():
    """Simulación, no observación. candidate_id es la clave de la parcela en el maestro de DeltaX-MRV."""
    return list(csv.DictReader(io.StringIO(archivo('DeltaX-EarthEngine','datos/viento_san_carlos_dos.csv').decode())))
def conectividad(red='movil'): return datos('DeltaX-SocialImpact',f'consumo/conectividad_{red}.json')   # movil o fija
def especies(territorio): return [r for r in csv.DictReader(io.StringIO(archivo('DeltaX-NatureIntelligence','consumo/especies.csv').decode())) if r['territorio']==territorio]
def proyeccion(territorio):
    p=datos('DeltaX-AI','datos/vigor_parques.json' if territorio.startswith('PA') else 'datos/vigor_84.json'); return p['f'].get(territorio)
if __name__=='__main__':
    if len(sys.argv)<2: sys.exit(__doc__)
    c,*a=sys.argv[1:]
    if c=='lista': print('\n'.join(f"{x['repositorio']}  {x['ruta']}  {x['bytes']}" for x in CAT['archivos']))
    elif c=='archivo': sys.stdout.buffer.write(archivo(*a))
    elif c=='pesca': q=pesca(*a); w=csv.DictWriter(sys.stdout,q[0].keys(),lineterminator='\n'); w.writeheader(); w.writerows(q)
    elif c in('indice','serie','rio','clima','lluvia','viento','especies','proyeccion','historial','conectividad'): print(json.dumps(globals()[c](*a),ensure_ascii=False))
    else: sys.exit(__doc__)
