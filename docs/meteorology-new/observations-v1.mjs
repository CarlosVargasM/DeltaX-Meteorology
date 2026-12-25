import {cellsOf,validFrame,seriesBounds,stats} from '../precipitation.mjs';
import {distanceKm,bearingDeg,relativeBearing} from '../meteorology.mjs';
export const BASE='https://raw.githubusercontent.com/CarlosVargasM/DeltaX-EarthEngine/shared-satellite-archive/data/meteorology/';
export const EVENT='events/2026-09-27/';
export async function read(path,{fresh=false}={}){const r=await fetch(path.startsWith('https://')?path:BASE+path,{cache:fresh?'no-store':'default'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
export function entries(m,mode,event=EVENT){
 const out=mode==='historical'?(m.hours??[]).flatMap(h=>(h.frames??[]).map(f=>({...f,path:event+h.path,glmpath:event+h.path.replace('rain/','lightning/')}))):mode==='forecast'?(m.frames??[]): (m.frames??[]).map(f=>({...f,glmpath:'live-glm/lightning/'+f.time.replace(/[-:]/g,'').slice(0,8)+f.time.slice(11,13)+'.json'}));
 return out.filter(f=>Number.isFinite(Date.parse(f.time))&&typeof f.path==='string').sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
}
export const OCTOBER_DATES=Object.freeze(['2026-10-01','2026-10-02','2026-10-03','2026-10-04','2026-10-05']);
export const HISTORICAL_PERIODS=Object.freeze({'2026-09-27':['2026-09-27'],'october':OCTOBER_DATES,...Object.fromEntries(OCTOBER_DATES.map(d=>[d,[d]]))});
export async function historicalPeriod(id,loader=read){
 const days=HISTORICAL_PERIODS[id]??(/^\d{4}-\d{2}-\d{2}$/.test(id)&&Number.isFinite(Date.parse(id))&&new Date(id).toISOString().slice(0,10)===id?[id]:null);if(!days)throw Error('Unknown historical period');
 const result=await Promise.all(days.map(async day=>{
   const event='events/'+day+'/';
   try{const m=await loader(event+'index.json',{fresh:id!=='2026-09-27'});if(m.local_date!==day||m.country!=='PA')throw Error('Wrong day/country in archive');
     const a=Date.parse(day+'T05:00:00Z'),b=a+86400000;
     const frames=entries(m,'historical',event).filter(f=>Date.parse(f.time)>=a&&Date.parse(f.time)<b);
     const cadence=Number(m.cadence_seconds??m.interval_seconds??m.frame_interval_seconds);const declared=m.expected_intervals;const expected=Number.isInteger(declared)&&declared>=0?declared:Number.isFinite(cadence)&&cadence>0?Math.ceil(86400/cadence):null;
     return {day,frames,error:null,checked:m.hours_checked??m.hours?.length??null,expected};
   }catch(e){return {day,frames:[],error:e.message,checked:null}}
 }));
 const rows=[...new Map(result.flatMap(r=>r.frames).map(f=>[f.time,f])).values()].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 return {rows,days:result.map(r=>({day:r.day,frames:r.frames.length,error:r.error,checked:r.checked})),expected:result.every(r=>Number.isFinite(r.expected))?result.reduce((sum,r)=>sum+r.expected,0):null,available:rows.length};
}
export function getFrame(payload,entry){const f=Array.isArray(payload?.frames)?payload.frames.find(f=>f.time===entry.time):payload?.time===entry.time?payload:null;return validFrame(f)?f:null}
function keyStart(key){const m=key?.match(/_s(\d{4})(\d{3})(\d{2})(\d{2})(\d{2})/);if(!m)return NaN;return Date.UTC(+m[1],0,+m[2],+m[3],+m[4],+m[5])}
export function glmInterval(payload,frame){
 if(!payload||!frame||!Array.isArray(payload.files))return null;
 const a=Date.parse(frame.time),b=Date.parse(frame.time_end??frame.time)+1000;if(!Number.isFinite(a)||!(b>a))return null;
 const files=payload.files.filter(f=>{const t=keyStart(f.key);return Number.isFinite(t)&&t>=a&&t<b});
 const flashes=payload.files.flatMap(f=>f.flashes??[]).filter(f=>Date.parse(f.time)>=a&&Date.parse(f.time)<b&&Number.isFinite(f.lat)&&Number.isFinite(f.lon));
 const expected=Math.ceil((b-a)/20000);
 return {flashes,decoded:files.length,expected,complete:files.length>=expected,source:payload.source};
}
export function centroid(f){let lat=0,lon=0,weight=0;for(const c of cellsOf(f)){if(!(c.rate>0))continue;const p=(c.south+c.north)/2,w=c.rate*Math.cos(p*Math.PI/180);lat+=p*w;lon+=(c.west+c.east)/2*w;weight+=w}return weight?{lat:lat/weight,lon:lon/weight}:null}
export function movement(previous,current){
 if(!previous||!current)return null;const a=centroid(previous),b=centroid(current),dt=(Date.parse(current.time)-Date.parse(previous.time))/3600000;if(!a||!b||!(dt>0))return null;
 return {a,b,kmh:distanceKm(a,b)/dt,bearing:bearingDeg(a,b),hours:dt};
}
export function cellAt(f,lat,lon){if(!f)return null;const g=f.grid;if(g){const c=Math.floor((lon-(g.west-g.dlon/2))/g.dlon),r=Math.floor((g.north+g.dlat/2-lat)/g.dlat);if(c<0||r<0||c>=g.cols||r>=g.rows)return null;const i=r*g.cols+c,v=g.packed[i];return {lat:g.north-r*g.dlat,lon:g.west+c*g.dlon,rate:v===null?null:v*g.scale+g.offset,dqf:g.dqf[i]}}for(const c of cellsOf(f))if(lat>=c.south&&lat<c.north&&lon>=c.west&&lon<c.east)return {lat:(c.north+c.south)/2,lon:(c.east+c.west)/2,rate:c.rate,dqf:c.dqf};return null}
export function inside(f,p){const b=f&&seriesBounds([f]);return !!b&&p.lat>=b.south&&p.lat<=b.north&&p.lon>=b.west&&p.lon<=b.east}
const cache=new WeakMap();
export function directions(f,observer,flashes=[]){
 if(!f||!observer||!inside(f,observer))return null;
 let saved=cache.get(f);
 if(!saved||saved.lat!==observer.lat||saved.lon!==observer.lon){
  const rain=[];for(const c of cellsOf(f)){if(!(c.rate>0))continue;
    const target={lat:(c.north+c.south)/2,lon:(c.west+c.east)/2},p={lat:Math.max(c.south,Math.min(observer.lat,c.north)),lon:Math.max(c.west,Math.min(observer.lon,c.east))};
    rain.push({azimuth:bearingDeg(observer,target),km:distanceKm(observer,p),rate:c.rate});
  }saved={lat:observer.lat,lon:observer.lon,rain,nearest:rain.reduce((a,b)=>!a||b.km<a.km?b:a,null),local:cellAt(f,observer.lat,observer.lon)};cache.set(f,saved)
 }
 return {...saved,flashes:flashes.map(p=>({azimuth:bearingDeg(observer,p),km:distanceKm(observer,p)}))};
}
export function compassDisplay(canvas,result,heading,maximum){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;ctx.fillStyle='#0e1722e8';ctx.fillRect(0,0,w,h);if(!result||!Number.isFinite(heading))return;
 const idx=a=>Math.max(0,Math.min(w-1,Math.floor((relativeBearing(a,heading)+180)/360*w))),mid=h*.66,rate=new Float32Array(w);
 for(const r of result.rain){const i=idx(r.azimuth);rate[i]=Math.max(rate[i],r.rate)}
 for(let i=0;i<w;i++){if(rate[i]===0)continue;const t=maximum>0?Math.log1p(rate[i])/Math.log1p(maximum):0;ctx.strokeStyle='hsl('+(210-210*t)+' 95% 60%)';ctx.beginPath();ctx.moveTo(i,mid);ctx.lineTo(i,mid-t*h*.48);ctx.stroke()}
 ctx.fillStyle='#ffe48a';for(const p of result.flashes)ctx.fillRect(idx(p.azimuth),mid+2,2,8);
 ctx.fillStyle='#dbe6ef';ctx.font='13px system-ui';ctx.textAlign='center';for(const a of [-180,-90,0,90,180])ctx.fillText(a===0?'▲':a+'°',Math.max(25,Math.min(w-25,(a+180)/360*w)),h-4);ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,mid);ctx.stroke();
}

export function drawSky(canvas,result,heading,maximum){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');const gradient=ctx.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'#101c31');gradient.addColorStop(.62,'#25394a');gradient.addColorStop(.63,'#132329');gradient.addColorStop(1,'#0c171c');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);if(!result||!Number.isFinite(heading))return;
 // Explicitly schematic vertical rain marks, not radar altitude or optical perspective.
 const profile=new Float32Array(w), electric=new Uint8Array(w);
 const x=b=>(b+90)/180*w;
 for(const r of result.rain){const a=relativeBearing(r.azimuth,heading);if(Math.abs(a)>90)continue;const i=Math.max(0,Math.min(w-1,Math.floor(x(a))));profile[i]=Math.max(profile[i],r.rate)}
 for(const p of result.flashes){const a=relativeBearing(p.azimuth,heading);if(Math.abs(a)<=90)electric[Math.max(0,Math.min(w-1,Math.floor(x(a))))]=1}
 const horizon=h*.63;
 for(let i=0;i<w;i++){if(profile[i]===0)continue;const t=maximum>0?Math.log1p(profile[i])/Math.log1p(maximum):0;ctx.strokeStyle='hsla('+(215-215*t)+' 90% 60% / .66)';ctx.beginPath();ctx.moveTo(i,horizon);ctx.lineTo(i,horizon-t*h*.52);ctx.stroke()}
 ctx.strokeStyle='#ffe68b';ctx.lineWidth=2;for(let i=0;i<w;i++)if(electric[i]){ctx.beginPath();ctx.moveTo(i-4,horizon-8);ctx.lineTo(i+4,horizon+8);ctx.moveTo(i+4,horizon-8);ctx.lineTo(i-4,horizon+8);ctx.stroke()}
 ctx.strokeStyle='#b0c4d6';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,horizon);ctx.lineTo(w,horizon);ctx.stroke();ctx.font='14px system-ui';ctx.fillStyle='#d5e7f2';ctx.textAlign='center';for(const a of [-90,-45,0,45,90])ctx.fillText(((Math.round(heading+a)+360)%360)+'°',Math.max(22,Math.min(w-22,x(a))),horizon+20)
}
