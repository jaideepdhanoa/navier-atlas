// Validate the files people actually receive, including each scoped variant.
// No browser, network access or trusted JavaScript evaluation required.
import {readFileSync as read, readdirSync, existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {heldPairs} from './location-review.mjs';
import {checked,inventory,excludedIds} from './screen.mjs';
import {validPath,bridgeNotice,bridgeReviews} from './attach.mjs';

const root=resolve(process.argv[2]||'_dist');
const txt=file=>read(join(root,file),'utf8');
const json=file=>JSON.parse(txt(file));
const places=json('network/places.json');
const rules=name=>read(new URL('../docs/'+name,import.meta.url),'utf8').split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('#'));
const guard=['index.html',...readdirSync(join(root,'network'),{recursive:true}).filter(s=>/\.(json|mjs|css)$/.test(s)&&!s.startsWith('maplibre-gl')).map(s=>'network/'+s)];
let payload=guard.map(txt).join('\n');
for(const phrase of rules('EXCLUSION-ALLOWLIST.txt'))payload=payload.replace(new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),' ');
for(const rule of rules('EXCLUSION-TOKENS.txt'))assert(!new RegExp(rule,'i').test(payload),'Public data failed the exclusion check at rule '+rules('EXCLUSION-TOKENS.txt').indexOf(rule));
const water=JSON.parse(read(new URL('./water.json',import.meta.url)));
const sources=new Map(inventory.map(f=>[f.properties.id,f.properties]));
const locationChecks=new Set();
const dockIds=new Map(json('network/docks.json').map(p=>[p.id,p]));
const seen=new Set(),mapped=new Set(),audiences=new Set(),allRoutes=new Set();
let hubCount=0,hydrated=0,bundles=0,copies=0,paths=0;
function checkCandidate(route) {
  const p=sources.get(route.id),record=checked.get(route.id);
  assert(p && record && !excludedIds.has(p.from) && !excludedIds.has(p.to),route.id);
  assert(!p.exec_only&&!p.internal&&!p._quarantine&&!p.partner_overlay&&!p.render_hidden&&p.enabled!==false&&p.relevance!=='hide',route.id);
  const expected=route.a&&route.b&&record.path||undefined;
  assert.deepEqual(route.path,expected,route.id);
  if(!route.path)assert(!('distance' in route)&&!('fare' in route),'Held route with commercial figures '+route.id);
  if(record.mapped)assert(!('fare' in route)&&route.distance===record.mapped,route.id);
  assert.equal(route.bridge_review,record.bridge_review,route.id);
  assert.equal(route.terminal_review,record.terminal_review,route.id);
  if(route.location_review){
    assert(['alias','membership','missing','water'].includes(route.location_review),route.id);
    assert(!route.path && !route.fare && !route.distance && !record.path,route.id);
    assert.deepEqual(route.endpoints,heldPairs[route.id],route.id);
    assert.deepEqual(route.endpoints,[p.from||p.from_node||p.from_node_id,p.to||p.to_node||p.to_node_id]);
    for(const [i,id] of route.endpoints.entries()){
      assert(!excludedIds.has(id) && dockIds.has(id),route.id);
      assert.equal(dockIds.get(id).cityId,i===0?route.a:route.b,route.id);
    }
    locationChecks.add(route.id);
  }else if(route.endpoints)assert(!route.path&&route.endpoints.every(k=>[p.from,p.to].includes(k)&&!excludedIds.has(k)),route.id);
  if(record.dubai&&route.path)assert(route.a==='dubai-uae'&&route.b===route.a,route.id);
  allRoutes.add(route.id);
  if(route.path)mapped.add(route.id);
}
function checkHub(hub,canonical=false){
  const file=new URL('../employer-hub/hubs/'+hub.id+'/hub.json',import.meta.url);
  const digest=createHash('sha256').update(read(file)).digest('hex');
  for(const l of hub.lines){
    assert(!l.water_path?.length,l.id);
    if(l.segments.some(s=>s.schematic||s.water_parts||s.distance_review||s.terminal_review))
      assert.equal(l.calculator_preset,undefined,l.id);
    for(const [index,s] of l.segments.entries()){
      const k=hub.id+'/'+l.id+'/'+index,record=water[k];
      if(canonical){
        assert(record&&!seen.has(k)&&record.hub_sha256===digest,k);
        assert(['pass','hold'].includes(record.status),k);
        seen.add(k);
      }
      const pass=record?.status==='pass'&&record.hub_sha256===digest&&validPath(record);
      assert.equal(!!s.schematic,!pass,k);
      const gap=pass&&bridgeReviews[k]?.floating?bridgeReviews[k]:null;
      assert.deepEqual(s.water_path,pass&&!gap?record.path:[],k);
      assert.deepEqual(s.water_parts,gap?.parts,k);
      assert.deepEqual(s.gap_pin,gap?.pin,k);
      if(pass)assert.equal(s.terminal_review,record.terminal_review,k);
      if(pass&&hub.id==='dubai'){
        assert.equal(s.bridge_review,record.bridge_review||bridgeNotice(k),k);
        assert(record.shore_clearance_m>=28 && record.zoom===14,k);
      }
      if(canonical&&pass)paths++;
      if(!canonical)copies++;
    }
  }
}
function html(file){
  const doc=txt(file);
  assert(doc.includes('/network/app.mjs')&&!doc.includes('atlas-data.js'),file);
}
html('index.html');
for(const [kind,items] of [['cluster',places.clusters],['region',places.regions],['city',places.cities]]){
  for(const item of items)html(kind+'/'+item.id+'/index.html');
}
for(const city of places.cities){
  const file='network/data/'+city.id+'.json';
  const content=txt(file);
  assert(!/"(?:internal|_quarantine|partner_id|source_url|_handoff_bp_id|contact_email|archetype_scores|posture)":|"exec_only":true|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(content),file);
  const d=JSON.parse(content);
  assert.equal(d.routes.length,city.routes,city.id);
  assert.equal(d.routes.filter(r=>r.path).length,city.screened,city.id);
  if(city.id==='dubai-uae'){
    const audited=d.routes.filter(r=>r.coastal_review);
    assert.equal(audited.length,53);
    assert.equal(audited.filter(r=>r.path).length,16);
    assert.equal(audited.filter(r=>!r.path&&r.review==='No nearby checked water approach').length,29);
    assert.equal(audited.filter(r=>!r.path&&r.review==='Unresolved Palm bridge passage').length,4);
    assert.equal(audited.filter(r=>!r.path&&r.review==='Unresolved regional bridge passage').length,1);
    assert.equal(audited.filter(r=>!r.path&&r.review==='Revised distance needs review').length,3);
    for(const route of audited)assert(route.scope==='local'&&(route.path||route.review),route.id);
  }
  for(const route of d.routes)checkCandidate(route);
  if(d.hub){hubCount++;checkHub(d.hub,true)}
}
json('network/links.json').forEach(checkCandidate);
assert.deepEqual(locationChecks,new Set(Object.keys(heldPairs)),'Reconcile changes to the location register');
assert.equal(allRoutes.size,inventory.length-616,'Reconcile changes to visibility and assignments');
assert.equal(seen.size,Object.keys(water).length);
assert.equal(hubCount,15);
assert.equal([...seen].filter(id=>id.startsWith('dubai/')&&water[id].status==='pass').length,11);
assert.equal([...seen].filter(id=>id.startsWith('bay-area/')&&water[id].status==='pass').length,24);
for(const file of ['app.mjs','alternatives.mjs','explore.mjs','chart.mjs','registry.mjs','planner.mjs','explorer.css','maplibre-gl.js','maplibre-gl.css','maplibre-license.txt']){
  assert(txt('network/'+file).length>0,file);
}
if(!process.argv.includes('--explorer-only')){
  assert(existsSync(join(root,'middleware.js')),'missing access middleware');
  for(const [market,ids] of [['ghana',['accra-tema-ghana']],['angola',['luanda-angola','lobito-benguela-angola']]]){
    const dir='yango/'+market, page=txt(dir+'/index.html'), payload=txt(dir+'/atlas-data.js');
    assert(page.includes('window.__PARTNER_BUILD__="yango"')&&page.includes('window.__PARTNER_MARKET__="'+market+'"'),dir);
    const extract=k=>JSON.parse(payload.split('window.'+k+'=')[1].split(';\n')[0]);
    const features=extract('FEATURES_BY_TYPE'), briefs=extract('CITY_BRIEFS');
    assert.deepEqual(Object.keys(extract('PARTNERS')),['yango']);
    assert.deepEqual(features.city.map(f=>f.properties.id),ids);
    assert.equal(features.poi.length,market==='angola'?6:4);
    assert(features.poi.every(f=>ids.includes(f.properties.parent_city_id)&&!Object.keys(f.properties).some(k=>k.startsWith('_yango_'))));
    assert.deepEqual(extract('ROUTES'),[]);
    assert.deepEqual(extract('ROUTE_ECONOMICS'),{});
    for(const id of ids){
      assert(briefs[id]&&Object.keys(briefs[id].partner_overlays||{}).every(k=>k==='yango'));
      assert(txt(dir+'/city/'+id+'/index.html').includes('/'+dir+'/atlas-data.js'));
    }
  }
  for(const file of readdirSync(root,{recursive:true})){
    if(/(^|\/)hub-data\.js$/.test(file)){
      const m=txt(file).match(/window\.EMPLOYER_HUB_DATA\s*=\s*(\{.*\});/);
      assert(m,file);
      checkHub(JSON.parse(m[1]));
      audiences.add(file.split('/')[0]);
      hydrated++;
    }
    if(/(^|\/)atlas-data\.js$/.test(file)){
      const data=txt(file).match(/^window\.ROUTES=(\[.*\]);/m);
      assert(data,file);
      for(const route of JSON.parse(data[1])){
        const id=route.properties.id,rec=checked.get(id);
        assert(rec?.path&&(!rec.mapped||(rec.dubai||rec.detour)&&route.properties.modelled_water&&rec.mapped===route.properties.distance_nm)&&!route.properties.geometry_smooth,file+' '+id);
        assert.deepEqual(route.geometry.coordinates,rec.path,file+' '+id);
        assert.equal(route.properties.bridge_review,rec.bridge_review,id);
        assert.equal(route.properties.terminal_review,rec.terminal_review,id);
        if(rec.dubai)assert(!route.properties.label?.startsWith('Sharjah:'),id);
      }
      bundles++;
    }
  }
  for(const section of ['employers','public-partners','fleet-investors'])assert(audiences.has(section),section);
  assert(bundles>1);
}
console.log('Verified output', {cities:places.cities.length,hubCount,paths,held:seen.size-paths,charted:mapped.size,
  review:allRoutes.size-mapped.size,hydrated,copies,bundles});
