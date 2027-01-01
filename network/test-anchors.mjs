import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {withMarketAnchors} from './market-anchors.mjs';

const read=file=>JSON.parse(readFileSync(new URL('../data-clean/'+file+'.json',import.meta.url)));
const partner=read('partners/yango'),features=read('FEATURES_BY_TYPE');
for(const key of ['ghana','angola']){
  test(key+' uses only explicit, current, in-scope waterfront locations',()=>{
    const market=partner.markets.find(m=>m.id===key),ids=market.anchor_cities;
    const cities=Object.fromEntries(ids.map(id=>[id,read('city_briefs/'+id)]));
    const pois=features.poi.filter(f=>ids.includes(f.properties.parent_city_id));
    const data={PARTNERS:{yango:partner},FEATURES_BY_TYPE:{city:[],poi:pois},CITY_BRIEFS:cities};
    const built=withMarketAnchors(data,'yango',market,ids);
    assert.equal(data.FEATURES_BY_TYPE.city.length,0);
    assert.deepEqual(built.FEATURES_BY_TYPE.city.map(c=>c.properties.id),ids);
    assert.equal(pois.length,key==='angola'?6:4);
    assert.equal(withMarketAnchors(data,'other',market,ids),data);
    assert.equal(withMarketAnchors(data,'yango',market,[...ids,'extra']),data);
    assert.equal(withMarketAnchors(built,'yango',market,ids),built);
    for(const f of built.FEATURES_BY_TYPE.city){
      const poi=pois.find(p=>p.properties.id===f.properties.representative_poi);
      assert.equal(f.geometry,poi.geometry);
      assert.equal(f.properties.id,poi.properties.parent_city_id);
      for(const change of [
        ({PARTNERS:{yango}})=>yango._map_scope.registry_keys.splice(yango._map_scope.registry_keys.indexOf(f.properties.id),1),
        (_,p)=>p.properties.render_hidden=true,
        (_,p)=>p.properties.parent_city_id='other',
        (_,p)=>p.geometry.coordinates[0]+=.0001,
      ]){
        const copy=structuredClone(data);
        change(copy,copy.FEATURES_BY_TYPE.poi[pois.indexOf(poi)]);
        const current=copy.PARTNERS.yango.markets.find(m=>m.id===key);
        assert.equal(withMarketAnchors(copy,'yango',current,ids),copy);
      }
    }
  });
}
