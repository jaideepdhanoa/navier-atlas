import test from 'node:test';
import assert from 'node:assert/strict';
import {partnerBoundary} from '../scripts/partner-boundaries.mjs';
import {verifyPage} from '../scripts/verify-partner-boundaries.mjs';

const partner = { _map_scope: {
  _held: {archipelago:'pending evidence'}, _uk_decompose:{excludes:['other']},
  registry_keys: ['archipelago','allowed'], cluster_city_ids:['island','allowed'],
  cross_border_city_ids: ['other','allowed'],
} };
const clusters = new Map([['archipelago', {member_city_ids:['island']}]]);
const guard = partnerBoundary(partner,clusters);
const allowed = p => guard.allowsRoute(p, id => id === 'via' ? 'island' : 'allowed',
  id => id === 'pier' ? 'other' : null);

test('holds override cluster membership, the opposite endpoint and inconsistent stamps', () => {
  for (const side of ['from','to']) {
    const route = {from:'here',to:'there',cluster_id:'open'};
    assert(allowed(route));
    for (const field of ['', '_node', '_node_id', '_city_id']) {
      assert(!allowed({...route,[side+field]:'island__landing'}));
    }
    assert(!allowed({...route,[side]:'via',[side+'_city_id']:'allowed'}));
    assert(!allowed({...route,[side]:'pier'}));
    assert(!allowed({...route,cluster_id:'archipelago'}));
  }
  assert(guard.allows('island-neighbor'));
  assert(!partnerBoundary({},clusters).active);
});

test('client copies discard hold notes without mutating the source', () => {
  const original=structuredClone(partner);
  assert.deepEqual(guard.clientPartner()._map_scope,{
    registry_keys:['allowed'], cluster_city_ids:['allowed'], cross_border_city_ids:['allowed']
  });
  assert.deepEqual(partner, original);
});

test('the built page check detects a route, point, economics or metadata reintroduced later', () => {
  const valid = {FEATURES_BY_TYPE:{city:[{properties:{id:'open'}}]},
    PARTNERS:{test:{}},CLUSTERS:{clusters:[]},CITY_BRIEFS:{},ROUTES:[],ROUTE_ECONOMICS:{}};
  function check(change) {
    const js=Object.entries({...valid,...change}).map(([k,v])=>'window.'+k+'='+JSON.stringify(v)+';').join('\n');
    verifyPage(js,new Set(['island']),new Map([['pier','island']]),'fixture');
  }
  check({});
  for (const change of [
    {FEATURES_BY_TYPE:{poi:[{properties:{id:'pier'}}]}},
    {ROUTES:[{properties:{from:'open',to:'pier'}}]},
    {CLUSTERS:{clusters:[{member_city_ids:['island']}]}},
    {PARTNERS:{test:partner}},
    {CITY_BRIEFS:{island:{}}},
    {ROUTE_ECONOMICS:{missing:{}}}
  ]) assert.throws(()=>check(change),/excluded|scope notes|orphan/);
});
