// Continuous original rain rates; supports native packed NOAA grids and explicit cells.
import {distanceKm,bearingDeg} from './meteorology.mjs';
export const PRECIPITATION_URL='https://raw.githubusercontent.com/CarlosVargasM/DeltaX-EarthEngine/shared-satellite-archive/data/meteorology/precipitation.json';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const validation=new WeakMap(),statCache=new WeakMap();
function validGrid(g){
 if(!g||![g.north,g.west,g.dlat,g.dlon,g.scale,g.offset].every(finite)||g.dlat<=0||g.dlon<=0||g.scale<=0||!Number.isInteger(g.rows)||!Number.isInteger(g.cols)||g.rows<=0||g.cols<=0)return false;
 const n=g.rows*g.cols;if(!Array.isArray(g.packed)||g.packed.length!==n||!Array.isArray(g.dqf)||g.dqf.length!==n)return false;
 if(g.north+g.dlat/2>90||g.north-(g.rows-.5)*g.dlat< -90||g.west-g.dlon/2< -180||g.west+(g.cols-.5)*g.dlon>180)return false;
 return g.packed.every((v,i)=>v===null||Number.isInteger(v)&&v*g.scale+g.offset>=0&&g.dqf[i]!==3)&&g.dqf.every(Number.isInteger);
}
export function validFrame(f){
 if(!f||typeof f!=='object')return false;if(validation.has(f))return validation.get(f);
 const ok=['PA','SV','PE','DO'].includes(f.country)&&typeof f.source==='string'&&f.source.length>0&&Number.isFinite(Date.parse(f.time))&&['observed_estimate','forecast'].includes(f.kind)&&f.unit==='mm/h'&&(f.grid?validGrid(f.grid):Array.isArray(f.cells)&&f.cells.length>0&&f.cells.every(c=>[c.west,c.east,c.south,c.north].every(finite)&&c.west>=-180&&c.east<=180&&c.south>=-90&&c.north<=90&&c.west<c.east&&c.south<c.north&&(c.rate===null||finite(c.rate)&&c.rate>=0)));
 validation.set(f,ok);return ok;
}
export function* cellsOf(f){
 if(!f?.grid){yield*(f?.cells??[]);return}
 const g=f.grid;
 for(let i=0;i<g.packed.length;i++){const r=Math.floor(i/g.cols),c=i%g.cols,lat=g.north-r*g.dlat,lon=g.west+c*g.dlon,v=g.packed[i];yield{west:lon-g.dlon/2,east:lon+g.dlon/2,south:lat-g.dlat/2,north:lat+g.dlat/2,rate:v===null?null:v*g.scale+g.offset,dqf:g.dqf[i]}}
}
export function framesFor(data,country,kind='observed_estimate'){return(Array.isArray(data?.frames)?data.frames:[]).filter(validFrame).filter(f=>f.country===country&&f.kind===kind).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time))}
export function stats(f){if(statCache.has(f))return statCache.get(f);let max=null,valid=0,missing=0;for(const c of cellsOf(f)){if(finite(c.rate)){valid++;max=max===null?c.rate:Math.max(max,c.rate)}else missing++}const out={valid,missing,max};statCache.set(f,out);return out;}
export function nearestRain(observer,f){
 if(!observer||!validFrame(f))return null;let best=null;
 for(const c of cellsOf(f)){if(!(c.rate>0))continue;const p={lat:Math.max(c.south,Math.min(observer.lat,c.north)),lon:Math.max(c.west,Math.min(observer.lon,c.east))};const km=distanceKm(observer,p);if(!best||km<best.km)best={km,rate:c.rate,bearing:km===0?null:bearingDeg(observer,p),cell:c};}
 return best;
}
export function rainColor(rate,scale){if(!finite(rate)||rate<0)return null;if(rate===0)return 'rgba(0,0,0,0)';const t=scale>0?Math.max(0,Math.min(1,Math.log1p(rate)/Math.log1p(scale))):0;return 'hsl('+ (215*(1-t)) +' 94% '+ (62-8*t) +'%)'}
export function seriesBounds(frames){let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;for(const f of frames){if(f.grid){const g=f.grid;west=Math.min(west,g.west-g.dlon/2);east=Math.max(east,g.west+(g.cols-.5)*g.dlon);south=Math.min(south,g.north-(g.rows-.5)*g.dlat);north=Math.max(north,g.north+g.dlat/2)}else for(const c of f.cells){west=Math.min(west,c.west);east=Math.max(east,c.east);south=Math.min(south,c.south);north=Math.max(north,c.north)}}return Number.isFinite(west)?{west,east,south,north}:null}
export function drawRain(canvas,f,bounds,scale,observer,flashes=[]){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');ctx.fillStyle='#0b1118';ctx.fillRect(0,0,w,h);if(!f||!bounds)return;
 const aspect=(bounds.east-bounds.west)*Math.cos((bounds.north+bounds.south)*Math.PI/360)/(bounds.north-bounds.south),dw=Math.min(w,h*aspect),dh=dw/aspect,ox=(w-dw)/2,oy=(h-dh)/2;
 const x=v=>ox+(v-bounds.west)/(bounds.east-bounds.west)*dw,y=v=>oy+(bounds.north-v)/(bounds.north-bounds.south)*dh;
 for(const c of cellsOf(f)){if(c.rate===0)continue;ctx.fillStyle=rainColor(c.rate,scale)??'#3b444f';ctx.fillRect(x(c.west),y(c.north),x(c.east)-x(c.west),y(c.south)-y(c.north))}
 ctx.strokeStyle='#8995a0';ctx.strokeRect(ox,oy,dw,dh);ctx.strokeStyle='#ffe891';ctx.lineWidth=1.2;for(const a of flashes){if(a.lon<bounds.west||a.lon>bounds.east||a.lat<bounds.south||a.lat>bounds.north)continue;const px=x(a.lon),py=y(a.lat);ctx.beginPath();ctx.moveTo(px-3,py);ctx.lineTo(px+3,py);ctx.moveTo(px,py-3);ctx.lineTo(px,py+3);ctx.stroke()}
 if(observer&&observer.lon>=bounds.west&&observer.lon<=bounds.east&&observer.lat>=bounds.south&&observer.lat<=bounds.north){ctx.beginPath();ctx.arc(x(observer.lon),y(observer.lat),5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#000';ctx.stroke()}
}
