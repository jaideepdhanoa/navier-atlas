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

test('partner descriptions, nested highlights and claims respect operator restrictions', () => {
  const source = { _map_scope:{_held:{monaco:'unsupported',island:'hold'}},
    network_footprint:[{id:'island',covered:true},{registry_key:'open',covered:true}],
    end_state:{_scrubbed_stale_end_state:['island'],end_state_cities:['open','island']},
    markets:[{id:'coast',hero:{subtitle:'Nice to Monaco'},
      phases:[{n:2,label:'Monaco',featured_routes:[{to_label:'Monaco'}, {to_label:'Nice'}]}],
      journeys_unlocked:[{to:'Monaco',today:'1 hour'}, {to:'Nice'}]}] };
  const orig=structuredClone(source);
  const pub=partnerBoundary(source,new Map()).clientPartner();
  assert.deepEqual(pub.network_footprint,[{registry_key:'open',covered:true}]);
  assert.deepEqual(pub.end_state,{end_state_cities:['open']});
  assert.deepEqual(pub.markets[0].journeys_unlocked,[{to:'Nice'}]);
  assert.deepEqual(pub.markets[0].phases[0].featured_routes,[{to_label:'Nice'}]);
  assert.doesNotMatch(JSON.stringify(pub),/monaco|island/i);
  assert.deepEqual(source,orig);
});

test('component hold separates registered places from presentable city detail', () => {
  const source={_map_scope:{_held:{'el-gouna-component':'no proof'}},
    network_footprint:['cairo-egypt','redsea-egypt'].map(id=>({id,covered:true})),
    markets:[{id:'egypt',_operation_caveats:['private']} ]};
  const byId=new Map([['egypt',{member_city_ids:['cairo-egypt','redsea-egypt','new-egypt']}]]);
  const registry=partnerBoundary(source,byId,{display:false});
  const page=partnerBoundary(source,byId);
  assert(!registry.allows('new-egypt'));
  assert(registry.allows('redsea-egypt'));
  assert(!page.allows('redsea-egypt'));
  assert(page.allows('cairo-egypt'));
  assert(!page.allowsRoute({from:'a',to:'b'}, ()=>'cairo-egypt', ()=>'redsea-egypt'));
  assert.deepEqual(page.clientPartner().network_footprint,[{id:'cairo-egypt',covered:true}]);
  assert(!page.clientPartner().markets[0]._operation_caveats);
});
