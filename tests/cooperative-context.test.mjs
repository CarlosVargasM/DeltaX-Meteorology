import test from 'node:test';
import assert from 'node:assert/strict';
import {loadMaster,context,applyFields,MASTER_URL} from '../docs/cooperative-context.mjs';
const a={id:'A',name:'A',country:'SV',reported_area_ha:10};
const b={id:'B',name:'B',country:'PE',reported_area_ha:20};
const geometry={cooperatives:{A:{cooperative_id:'A',target_ha:10,reference:{lat:1,lon:2}}}};
const fetcher=(rows,g=geometry)=>async url=>({ok:true,json:async()=>url===MASTER_URL?rows:g});
test('master additions modifications and removals',async()=>{
 assert.deepEqual((await loadMaster(fetcher([a]))).map(x=>x.id),['A']);
 assert.deepEqual((await loadMaster(fetcher([a,b]))).map(x=>x.id),['A','B']);
 const changed=(await loadMaster(fetcher([{...a,reported_area_ha:11},b])))[0];
 assert.equal(changed.geometry_status,'area_changed');assert.equal(context(changed).lat,1);
 assert.deepEqual((await loadMaster(fetcher([b]))).map(x=>x.id),['B']);
 assert.deepEqual((await loadMaster(fetcher([a,a,b,null]))).map(x=>x.id),['B']);
});
test('geometry failure preserves master and clears old coordinate',async()=>{
 const rows=await loadMaster(async url=>url===MASTER_URL?{ok:true,json:async()=>[a]}:{ok:false,status:503});
 const c=context(rows[0]);assert.equal(c.lat,null);
 const el={tagName:'INPUT',value:'99',dispatchEvent(){}};
 applyFields(c,{'#lat':'lat'},{querySelector:()=>el});assert.equal(el.value,'');
});
