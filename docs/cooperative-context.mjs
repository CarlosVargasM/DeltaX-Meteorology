// Shared runtime adapter: never stores or duplicates master records.
export const MASTER_URL="https://raw.githubusercontent.com/CarlosVargasM/DeltaX-MRV/main/engine/DeltaX-Master-Cooperatives.json";
export const GEOMETRY_URL=MASTER_URL.replace("DeltaX-Master-Cooperatives.json","DeltaX-Master-Geometries.json");
export async function loadMaster(fetcher=fetch){
  const response=await fetcher(MASTER_URL,{cache:"no-store"});
  if(!response.ok)throw new Error("HTTP "+response.status);
  const rows=await response.json();
  const expected=new Set(Array.from({length:25},(_,i)=>"SV-"+String(i+1).padStart(2,"0")));
  const sites=new Set(["PA-BIOMUSEO-01","PA-ANCON-01","PA-PNM-01"]);
  const seen=new Set();
  if(!Array.isArray(rows)||!rows.every(r=>r&&typeof r.name==="string"&&!seen.has(r.id)&&(expected.has(r.id)&&r.country==="SV"||sites.has(r.id)&&r.country==="PA")&&seen.add(r.id))||[...expected].some(id=>!seen.has(id)))throw new Error("Invalid master");
  const gr=await fetcher(GEOMETRY_URL,{cache:"no-store"});
  if(!gr.ok)throw new Error("Geometry HTTP "+gr.status);
  const geometry=await gr.json();
  const records=geometry.cooperatives;
  if(!records||Object.keys(records).length!==expected.size)throw new Error("Geometry ID mismatch");
  return rows.map(row=>{
    if(row.country==="PA"){
      const site=geometry.additional_sites?.[row.id];
      if(!site||site.territory_id!==row.id||site.country!=="PA"||site.area_ha!==row.reported_area_ha||!["Polygon","MultiPolygon"].includes(site.geometry?.type))throw new Error("Site geometry mismatch: "+row.id);
      return {...row,reference:site.reference??null,geometry:site.geometry};
    }
    const rec=records[row.id];
    if(!rec||rec.cooperative_id!==row.id||rec.target_ha!==row.reported_area_ha||!rec.reference)throw new Error("Geometry reference mismatch: "+row.id);
    return {...row,reference:rec.reference};
  });
}
export function context(row){
  if(!row)return null;
  const p=row.reference;
  const valid=Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
  return Object.freeze({id:row.id,name:row.name,country:row.country,location:row.location,area:row.reported_area_ha,
    lat:valid?p.lat:null,lon:valid?p.lon:null,label:row.id+" / "+row.name,source:MASTER_URL});
}
export function applyFields(c,fields,doc=document){
  if(!c)return [];
  const applied=[];
  for(const [selector,key] of Object.entries(fields)){
    const el=doc.querySelector(selector);
    if(!el)throw new Error("Missing application control: "+selector);
    const value=c[key];
    if(value==null)continue;
    if(el.tagName==="SELECT"){
      const option=Array.from(el.options).find(o=>[String(value),value==="SV"?"SLV":value,value==="SV"?"El Salvador":value].includes(o.value));
      if(!option)continue;
      el.value=option.value;
    }else el.value=String(value);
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
  const label=make("label","Cooperativa / Cooperative ");
  const select=make("select");select.id="dx-master-select";select.disabled=true;
  select.setAttribute("aria-label","Cooperativa / Cooperative");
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
  function show(){
    selected=context(rows.find(r=>r.id===select.value));apply.disabled=!selected;
    info.textContent=selected?[selected.label,selected.location,selected.area==null?null:selected.area+" hectáreas / hectares",selected.lat==null?null:selected.lat+", "+selected.lon].filter(v=>v!=null).join(" · "):"";
  }
  function use(){
    if(!selected)return [];
    try{
      const applied=applyFields(selected,fields,doc);
      active=selected;
      globalThis.dispatchEvent(new CustomEvent("deltax:cooperative",{detail:active}));
      status.textContent="Referencia activa: "+active.id;
      return applied;
    }catch(e){active=null;status.textContent=e.message;throw e;}
  }
  async function reload(){
    const prior=select.value||new URLSearchParams(location.search).get("cooperative")||"";
    select.disabled=true;apply.disabled=true;status.textContent="Cargando maestro…";active=null;
    try{
      rows=await loadMaster(fetcher);
      select.replaceChildren(new Option("Seleccionar / Select",""),...rows.map(r=>new Option(r.name,r.id)));
      select.value=prior;select.disabled=false;show();status.textContent=rows.length+" territorios";
    }catch(e){rows=[];selected=null;select.replaceChildren(new Option("Sin conexión / Unavailable",""));info.textContent="";status.textContent="Maestro no disponible: "+e.message;}
  }
  select.addEventListener("change",()=>{active=null;show();});
  apply.addEventListener("click",()=>{try{use()}catch{}});
  refresh.addEventListener("click",reload);
  return reload();
}
if(typeof document!=="undefined")mount();
