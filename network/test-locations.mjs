import assert from 'node:assert/strict';
import test from 'node:test';
import {locationReview,heldPairs} from './location-review.mjs';

const cluster={clusters:[{member_city_ids:['port']}]};
const row={from_node_id:'a',to_node_id:'b'};
const docks=[{id:'a',cityId:'port'},{id:'b',cityId:'port'}];
const reg={stops:docks,cityByNode:{a:'port',b:'port',old:'port'}};
const inspect=locationReview(reg,cluster,new Set());

test('node-only records show both public docks and never transfer source geometry',()=>{
  const found=inspect({...row, geometry_smooth:[[1,2],[3,4]],fare:125});
  assert.deepEqual(found,{ids:['a','b'],stops:docks,reason:'missing'});
  assert.equal(inspect({...row,from_city_id:'old',to_city_id:'old'}).reason,'alias');
  assert.equal(inspect({...row,from_city_id:'port'}),undefined);
  assert.equal(locationReview(reg,{clusters:[]},new Set())({...row,from_city_id:'old',to_city_id:'old'}).reason,'membership');
});
test('incomplete, contradictory and hidden evidence never restores a record',()=>{
  for(const bad of [{to_node_id:null},{from_node_id:'z'},{from:'b'},{to_city_id:'conflict'},{to_node_id:'a'}]){
    assert.equal(inspect({...row,...bad}),undefined);
  }
  assert.equal(locationReview(reg,cluster,new Set(['b']))(row),undefined);
  assert.equal(locationReview({...reg,stops:[...docks,docks[0]]},cluster,new Set())(row),undefined);
});

test('geography repairs retain the exact held dock pair and reject silent replacements',()=>{
  const [id, [from,to]]=Object.entries(heldPairs)[0];
  const data={stops:[from,to,'other'].map(id=>({id,cityId:'port'})),
    cityByNode:{[from]:'port',[to]:'port',other:'port',port:'port'}};
  const check=locationReview(data,cluster,new Set());
  const route={id,from,to,from_city_id:'port',to_city_id:'port',fare:100,geometry:[[1,2],[3,4]]};
  assert.deepEqual(check(route),{ids:[from,to],stops:data.stops.slice(0,2),reason:'water'});
  assert.throws(()=>check({...route,to:'other'}),/Reconcile/);
  assert.throws(()=>locationReview(data,cluster,new Set([from]))(route),/Reconcile/);
  assert.equal(check({...route,id:'another'}),undefined);
});
