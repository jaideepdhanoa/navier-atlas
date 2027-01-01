import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadClusters, scopeDriftReport,resolveInheritedCityIds} from '../scripts/partner-scope.mjs';
const {byId}=loadClusters();
for(const slug of ['careem','noon']) {
 const p=JSON.parse(readFileSync('data-clean/partners/'+slug+'.json'));
 assert.equal(resolveInheritedCityIds(p,byId).size,0);
 let check=()=>scopeDriftReport(p,byId);
 assert.equal(check().live_city_count,5);
 assert.equal(check().stale_in_stored.length,0);
 assert.equal(check().missing_from_stored.length,0);
 const dropped=p._map_scope.cluster_city_ids.pop();
 p._map_scope.cluster_city_ids.push('out-of-scope');
 assert.deepEqual(check().missing_from_stored,[dropped]);
 assert.deepEqual(check().stale_in_stored,['out-of-scope']);
 p._map_scope.market_group='not-a-group';
 assert.equal(check().stale_in_stored.length,5);
 assert.equal(check().coverage_pct,0);
}
console.log('Flat expected group checks, deletion, unexpected city and absent group controls passed.');
