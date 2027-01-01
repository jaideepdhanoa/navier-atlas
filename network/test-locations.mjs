import assert from 'node:assert/strict';
import test from 'node:test';
import {locationReview} from './location-review.mjs';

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
