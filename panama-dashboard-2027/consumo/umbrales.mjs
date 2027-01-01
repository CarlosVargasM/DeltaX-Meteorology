// Umbrales de clima propuestos por territorio, para el parámetro threshold de fetchEnsemble() en docs/ensemble.mjs.
// _1: se supera una vez al año. _2: una vez cada dos años. Son propuestas: no activan ningún aviso.
//   import {umbral} from './umbrales.mjs'; const u = await umbral('SV-05','precipitation_sum');   // milímetros en un día
const CATALOGO=globalThis.process?.env?.DELTAX_CATALOGO??'https://raw.githubusercontent.com/CarlosVargasM/DeltaX-MRV/main/panama-dashboard-2027/consumo/catalogo.json';
const COLUMNA={precipitation_sum:'lluvia_dia',temperature_2m_max:'calor'};
const baja=async u=>{const r=await fetch(u);if(!r.ok)throw Error('HTTP '+r.status+' '+u);return r};
export async function umbrales(){
 const a=(await (await baja(CATALOGO)).json()).archivos.find(x=>x.tabla==='umbrales_clima');if(!a)throw Error('umbrales_clima no está en el catálogo');
 const b=await (await baja(a.url)).arrayBuffer(),h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(h!==a.sha256)throw Error('SHA-256 distinto: '+a.url);
 const [c,...f]=new TextDecoder().decode(b).trim().split('\n').map(l=>l.split(','));   // tabla numérica, sin comillas
 return Object.fromEntries(f.map(r=>[r[0],Object.fromEntries(c.slice(1).map((k,i)=>[k,r[i+1]===''?null:Number(r[i+1])]))]));
}
export async function umbral(territorio,variable,cada=1){
 const t=(await umbrales())[territorio];if(!t)throw Error('Territorio sin umbral: '+territorio);if(!COLUMNA[variable]||![1,2].includes(cada))throw Error('Sin umbral para esa variable');
 return t[COLUMNA[variable]+'_'+cada];
}
