"""Mediciones de la grúa del Parque Natural Metropolitano y copas con especie en una hectárea. Smithsonian Tropical Research Institute y ForestGEO, CC BY 4.0.
Uso: pnm_medido.py <carpeta con ws.zip, ra.zip, at.zip, rh.zip, wd.zip y copas25.gpkg> -> fuentes/estacion_pnm.json y fuentes/copas_pnm.json
Las lecturas «bad», «doubtful» y «missing» no se usan, ni los huecos que la fuente rellenó por estimación; «nc» (sin revisar todavía) se usa y se cuenta. Un día vale con 90 % o más de su tiempo medido.
Cada lectura resume el intervalo que termina en su hora, así que la de las 00:00 pertenece al día anterior."""
import collections,csv,datetime as dt,io,json,math,sqlite3,sys,zipfile
from pathlib import Path
import shapely
from pyproj import Transformer
R=Path(__file__).resolve().parents[1]; E=Path(sys.argv[1]); MAL={'bad','doubtful','missing'}
def lee(z,n,c):
    L=csv.DictReader(io.TextIOWrapper(zipfile.ZipFile(E/z).open(n),'utf-8','replace')); prev=None
    for q in L:
        t=dt.datetime.strptime(q['datetime'],'%d/%m/%Y %H:%M:%S'); m=min(60,(t-prev).total_seconds()/60) if prev else 15; prev=t
        if m<=0: continue
        v=float(q[c]); k=q['chk_note'].strip().lower(); yield (t-dt.timedelta(seconds=1)).date(),t,m,None if k in MAL or v<=-900 or float(q['raw'])<=-900 else v,k
def dias(z,n,c,f):
    D=collections.defaultdict(list); K=collections.Counter()
    for d,t,m,v,k in lee(z,n,c): D[d].append((m,v)); K[k]+=1
    o={}
    for d,a in D.items():
        b=[(m,v) for m,v in a if v is not None]; w=sum(m for m,_ in b)
        if w>=.9*1440: o[d]=f(b,w)
    return o,dict(K)
med=lambda b,w:sum(m*v for m,v in b)/w
ws,kw=dias('ws.zip','pnm_crane60_ws_elect.csv','ws',med); wx,_=dias('ws.zip','pnm_crane60_wsmx_elect.csv','wsmx',lambda b,w:max(v for _,v in b))
ra,kr=dias('ra.zip','pnm_cranetop_ra_elect.csv','ra',lambda b,w:sum(v for _,v in b)); at,ka=dias('at.zip','pnm_cranetop_at_elect.csv','at',med)
tx,_=dias('at.zip','pnm_cranetop_atmx_elect.csv','atmx',lambda b,w:max(v for _,v in b)); tn,_=dias('at.zip','pnm_cranetop_atmn_elect.csv','atmn',lambda b,w:min(v for _,v in b)); rh,kh=dias('rh.zip','pnm_cranetop_rh_elect.csv','rh',med)
def serie(o,d0,d): 
    a,b=dt.date.fromisoformat(d0),max(o); return[round(o[x],d) if (x:=a+dt.timedelta(i)) in o else None for i in range((b-a).days+1)]
# Rosa de vientos: horas por rumbo, con la velocidad del mismo momento
V={t:v for _,t,_,v,_ in lee('ws.zip','pnm_crane60_ws_elect.csv','ws') if v is not None}; rosa=[[0,0.] for _ in range(8)]; calma=0
for _,t,_,v,_ in lee('wd.zip','pnm_crane60_wdvm_elect.csv','wdvm'):
    if v is None or t not in V: continue
    if V[t]/3.6<.5: calma+=1; continue
    q=rosa[round(v/45)%8]; q[0]+=1; q[1]+=V[t]/3.6
hora=collections.defaultdict(list); [hora[(t-dt.timedelta(seconds=1)).hour].append(v/3.6) for t,v in V.items()]
# Lluvia por mes desde 1995: solo meses con todos sus días
M=collections.defaultdict(list); [M[(d.year,d.month)].append(v) for d,v in ra.items()]; lim=lambda y,m:((dt.date(y+m//12,m%12+1,1)-dt.timedelta(1)).day)
lm={}
for (y,m),v in sorted(M.items()): lm.setdefault(str(y),[None]*12)[m-1]=round(sum(v),1) if len(v)==lim(y,m) else None
# Copas
c=sqlite3.connect(E/'copas25.gpkg'); T=Transformer.from_crs(32617,4326,always_xy=True); C=[]; x0,y0=660090,994465
def geo(b): f=b[3]; n={0:0,1:32,2:48,3:48,4:64}[f>>1&7]; return shapely.from_wkb(b[8+n:])
for g,l,li,il,lz,cr,tag,hoja,muerto,fecha,area in c.execute('select geom,latin,liana_species,illumination,liana,crown,tag,leafing,dead_stand,census_date,area from PNM_crownmap_2025 order by fid'):
    s=geo(g); p=shapely.simplify(s,.15); P=list(p.geoms) if p.geom_type=='MultiPolygon' else [p]
    C.append([l,round(area,1),[[[round((x-x0)*10),round((y-y0)*10)] for x,y in q.exterior.coords[:-1]] for q in P],li,lz,muerto,fecha[:10],tag])
lo,la=T.transform(660172,994554)
o={'fuente':'Smithsonian Tropical Research Institute, programa de monitoreo físico, estación de la grúa','licencia':'CC BY 4.0','consulta':'2027-01-01','identificador':{'viento':'urn:uuid:a59daac3-b48f-4f8d-9c78-4f7309ecd270','lluvia':'urn:uuid:240375fe-cda8-482f-862e-4f978b9d7013','temperatura':'urn:uuid:a8984e09-8b6f-4387-a3a7-2e8ae2ee785c','humedad':'urn:uuid:e8bfee32-3808-45f6-96d1-a23702606db3'},
'estacion':[8.99441,-79.543],'d0':'2020-01-01','viento_ms':serie({d:v/3.6 for d,v in ws.items()},'2020-01-01',2),'rafaga_ms':serie({d:v/3.6 for d,v in wx.items()},'2020-01-01',1),'lluvia_mm':serie(ra,'2020-01-01',1),'temp_c':serie(at,'2020-01-01',1),'tmax_c':serie(tx,'2020-01-01',1),'tmin_c':serie(tn,'2020-01-01',1),'humedad':serie(rh,'2020-01-01',0),
'lluvia_mes':lm,'rosa':[[n,round(s/n,2)] for n,s in rosa],'calma':calma,'hora':[round(sum(hora[h])/len(hora[h]),2) for h in range(24)],'calidad':{'viento':kw,'lluvia':kr,'temperatura':ka,'humedad':kh},'inicio':{'viento':str(min(ws)),'lluvia':str(min(ra)),'temperatura':str(min(at))}}
k={'fuente':'Smithsonian ForestGEO','autor':'Vicente Vasquez y Helene Muller-Landau','licencia':'CC BY 4.0','consulta':'2027-01-01','doi':'10.60635/C34K82','foto':{'archivo':'pnm_hectarea_2023.webp','doi':'10.60635/C3F593','fecha':'2023-05','metros_por_pixel':.2,'original':'0,06 m; _PAN_2023_660000_994000.tif y _PAN_2023_660000_994500.tif'},'origen':[x0,y0],'tamano':[165,175],'crs':'EPSG:32617','centro':[round(la,5),round(lo,5)],'campos':['especie, como la escribe la fuente','m2','contorno en decímetros desde el origen','lianas','carga de lianas, 0 a 4','muerto en pie','fecha','placa'],'c':C}
for f,q in(('estacion_pnm',o),('copas_pnm',k)): (R/f'fuentes/{f}.json').write_text(json.dumps(q,ensure_ascii=False,separators=(',',':')))
n=lambda a:[sum(v is not None for v in a),min(v for v in a if v is not None),max(v for v in a if v is not None)]
print({k:n(o[k]) for k in('viento_ms','rafaga_ms','lluvia_mm','temp_c','tmax_c','tmin_c','humedad')},o['calidad'],o['rosa'],calma,o['hora'],{y:[v,round(sum(z for z in v if z is not None))] for y,v in lm.items() if y>'2018'},len(C),collections.Counter(q[0] for q in C).most_common(40),o['inicio'])
