// Shared runtime adapter: never stores or duplicates master records.
// Canonical copy: DeltaX-MRV/shared/cooperative-context.mjs. The consumers keep an identical file
// (python shared/sync_adapter.py --check). Change it there first, then synchronise.
export const MASTER_URL="https://raw.githubusercontent.com/CarlosVargasM/DeltaX-MRV/main/engine/DeltaX-Master-Cooperatives.json";
export const GEOMETRY_URL=MASTER_URL.replace("DeltaX-Master-Cooperatives.json","DeltaX-Master-Geometries.json");
function geometryReference(geometry){
  const polygons=geometry?.type==="Polygon"?[geometry.coordinates]:geometry?.type==="MultiPolygon"?geometry.coordinates:[];
  // A scanline midpoint inside the widest available polygon interval, excluding holes.
  let best=null;
  for(const rings of polygons){
    const ys=[...new Set(rings.flat().map(p=>p[1]))].sort((a,b)=>a-b);
    for(let i=1;i<ys.length;i++){
      const lat=(ys[i-1]+ys[i])/2, xs=[];
      for(const ring of rings)for(let j=1;j<ring.length;j++){
        const [x1,y1]=ring[j-1], [x2,y2]=ring[j];
        if((y1>lat)!==(y2>lat))xs.push(x1+(lat-y1)*(x2-x1)/(y2-y1));
      }
      xs.sort((a,b)=>a-b);
      for(let j=1;j<xs.length;j+=2){
        const width=xs[j]-xs[j-1];
        if(width>0&&(!best||width>best.width))best={lat,lon:(xs[j]+xs[j-1])/2,width};
      }
    }
  }
  return best?{lat:best.lat,lon:best.lon,source:"derived_from_master_geometry"}:null;
}

const COUNTRY={SV:["SLV","El Salvador"],PE:["PER","Perú"],DO:["DOM","República Dominicana"],PA:["PAN","Panamá"]};
export async function loadMaster(fetcher=fetch){
  const response=await fetcher(MASTER_URL,{cache:"no-store"});
  if(!response.ok)throw new Error("HTTP "+response.status);
  const rows=await response.json();
  if(!Array.isArray(rows))throw new Error("Invalid master");
  let geometry={};
  try{const gr=await fetcher(GEOMETRY_URL,{cache:"no-store"});if(gr.ok)geometry=(await gr.json())??{};}catch(error){console.warn("Geometry unavailable",error)}
  const counts=new Map();
  for(const row of rows)if(typeof row?.id==="string")counts.set(row.id,(counts.get(row.id)||0)+1);
  return rows.filter(row=>typeof row?.id==="string"&&row.id.trim()&&typeof row.name==="string"&&row.name.trim()&&counts.get(row.id)===1).map(row=>{
    const rec=geometry.cooperatives?.[row.id];
    const site=geometry.additional_sites?.[row.id];
    if(rec&&!site&&rec.cooperative_id===row.id&&rec.reference)return {...row,reference:rec.reference,geometry_status:rec.target_ha===row.reported_area_ha?"available":"area_changed"};
    if(site&&!rec&&site.territory_id===row.id&&site.country===row.country&&site.area_ha===row.reported_area_ha&&["Polygon","MultiPolygon"].includes(site.geometry?.type))return {...row,reference:site.reference??geometryReference(site.geometry),geometry:site.geometry,geometry_status:"available"};
    return {...row,reference:null,geometry:null,geometry_status:"unavailable"};
  });
}
export function context(row){
  if(!row)return null;
  const p=row.reference;
  const valid=Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
  return Object.freeze({id:row.id,name:row.name,country:row.country,location:row.location,area:row.reported_area_ha,
    lat:valid?p.lat:null,lon:valid?p.lon:null,label:row.id+" / "+row.name,reference_source:valid?p.source??"master_reference":null,source:MASTER_URL,geometry_status:row.geometry_status});
}
export function applyFields(c,fields,doc=document){
  if(!c)return [];
  const applied=[];
  for(const [selector,key] of Object.entries(fields)){
    const el=doc.querySelector(selector);
    if(!el)throw new Error("Missing application control: "+selector);
    const value=c[key];
    // A missing value clears the control, so the previous territory never stays behind.
    if(el.tagName==="SELECT"){
      const option=Array.from(el.options).find(o=>value!=null&&[String(value),...(COUNTRY[value]??[])].includes(o.value));
      if(!option)el.selectedIndex=-1;else el.value=option.value;
    }else el.value=value==null?"":String(value);
    el.dispatchEvent(new Event("input",{bubbles:true}));
    el.dispatchEvent(new Event("change",{bubbles:true}));
    applied.push(selector);
  }
  return applied;
}
export function mount(doc=document,fetcher=fetch){
  const anchor=doc.querySelector("[data-dx-cooperative]");
  if(!anchor)return;
  const fields=JSON.parse(anchor.dataset.dxCooperative||"{}");
  const make=(tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e;};
  const label=make("label","Cooperativa o sitio / Cooperative or site ");
  const select=make("select");select.id="dx-master-select";select.disabled=true;
  select.setAttribute("aria-label","Cooperativa o sitio / Cooperative or site");
  const status=make("span");status.id="dx-master-status";status.setAttribute("role","status");
  const apply=make("button","Usar referencia / Use reference");apply.type="button";apply.id="dx-master-apply";apply.disabled=true;
  const refresh=make("button","Actualizar / Refresh");refresh.type="button";refresh.id="dx-master-refresh";
  const info=make("div");info.id="dx-master-info";info.style.cssText="font-size:12px;line-height:1.5;overflow-wrap:anywhere";
  const hint=make("div",anchor.dataset.dxNote||"La coordenada es de referencia; no representa el perímetro ni una medición. / Reference coordinate, not a boundary or observation.");
  hint.style.fontSize="11px";
  label.append(select);anchor.style.cssText="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px;margin:8px 0;border:1px solid currentColor;box-sizing:border-box;max-width:100%";
  info.style.flexBasis="100%";hint.style.flexBasis="100%";
  anchor.append(label,apply,refresh,status,info,hint);
  let rows=[],selected=null,active=null;
  globalThis.DeltaXCooperative={current:()=>active,select:async(id)=>{select.value=id;show();return use();}};
  // Consumers receive null when the active territory stops being valid.
  function clear(){if(active){active=null;globalThis.dispatchEvent(new CustomEvent("deltax:cooperative",{detail:null}));}}
  function show(){
    selected=context(rows.find(r=>r.id===select.value));apply.disabled=!selected;
    info.textContent=selected?[selected.label,selected.location,selected.area==null?null:selected.area+" hectáreas / hectares",selected.lat==null?"Referencia no disponible":selected.lat+", "+selected.lon].filter(v=>v!=null).join(" · "):"";
  }
  function use(){
    if(!selected)return [];
    try{
      const applied=applyFields(selected,fields,doc);
      active=selected;
      globalThis.dispatchEvent(new CustomEvent("deltax:cooperative",{detail:active}));
      status.textContent=active.lat==null?"Territorio activo sin coordenada de referencia: "+active.id:"Referencia activa: "+active.id;
      if(active.geometry_status==="area_changed")status.textContent+=" · la superficie del maestro cambió después de su geometría";
      return applied;
    }catch(e){active=null;status.textContent=e.message;throw e;}
  }
  async function reload(){
    const query=new URLSearchParams(location.search),prior=select.value||query.get("cooperative")||query.get("territory")||"";
    select.disabled=true;apply.disabled=true;status.textContent="Cargando maestro…";clear();
    try{
      rows=await loadMaster(fetcher);
      select.replaceChildren(new Option("Seleccionar / Select",""),...rows.map(r=>new Option(r.name,r.id)));
      select.value=prior;select.disabled=false;show();
      const sites=rows.filter(r=>r.entity_type==="monitoring_site").length;
      status.textContent=(rows.length-sites)+" cooperativas"+(sites?" · "+sites+" sitios de monitoreo":"")+(rows.some(r=>r.geometry_status!=="unavailable")?"":" · geometrías no disponibles");
    }catch(e){rows=[];selected=null;select.replaceChildren(new Option("Sin conexión / Unavailable",""));info.textContent="";status.textContent="Maestro no disponible: "+e.message;}
  }
  select.addEventListener("change",()=>{clear();show();});
  apply.addEventListener("click",()=>{try{use()}catch{}});
  refresh.addEventListener("click",reload);
  return reload();
}
if(typeof document!=="undefined")mount();
