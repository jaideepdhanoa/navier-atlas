// Public views use a small geographic index. All large files are fetched on demand.
// Only explicit display fields leave the source directories.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {approvedAlternativeSource} from './alternative-source.mjs';
import {checkedHub} from './attach.mjs';
import {inventory,checked,excludedIds} from './screen.mjs';
import {locationReview} from './location-review.mjs';
import {makeRegistry} from './registry.mjs';
import {makeNetwork} from './planner.mjs';
import {injectShareMeta} from '../scripts/share-meta.mjs';

const base=fileURLToPath(new URL('../',import.meta.url));
const read=p=>JSON.parse(fs.readFileSync(path.join(base,p),'utf8'));
const hubs={
  dubai:'dubai-uae','abu-dhabi':'abu-dhabi-uae','ras-al-khaimah':'ras-al-khaimah-uae',
  'bay-area':'san-francisco-bay-area-usa','new-york':'new-york-harbor-usa',
  miami:'miami-florida-usa', seattle:'seattle-puget-sound-usa',boston:'boston-new-england-usa',
  'san-diego':'san-diego-usa','washington-dc':'washington-dc-usa',bahrain:'manama-bahrain',
  istanbul:'istanbul-turkey', jeddah:'jeddah-ksa','red-sea-global':'red-sea-global-ksa',
  'saudi-eastern-province':'dammam-khobar-ksa'
};
const pick=(o,names)=>Object.fromEntries(names.split(' ').filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
const cleanName=s=>String(s||'').replace(/_/g,' ').replace(/\s+/g,' ').trim().slice(0,145);
const safeId=k=>{if(!/^[\p{L}\p{N}_.-]+$/u.test(k)||k.startsWith('.'))throw Error('Invalid place id '+k);return k};
// These five endpoint IDs exist only in the route layer. They have no
// searchable POI parent to override the legacy Sharjah stamp. Bind only
// the reviewed endpoints, inside the versioned Dubai shoreline audit.
const dubaiEndpoints=new Map([
  ['bp-d38428849b','The Floating Venice'],['bp-e0cdbd4e7b','Bulgari Hotel Yacht Club'],
  ['bp-e1a497d134','Dubai Islands Marina'],['bp-080ec86c78','Centara Mirage Beach Resort Dubai'],
  ['bp-c29f45813e','Dubai Marine Beach Resort & Spa']
]);
function hubService(hub){
  const h=checkedHub(hub);
  const evidence=read('network/water.json');
  const service={id:h.id,trip_planner:pick(h.trip_planner||{},'transfer_min max_transfers enabled'),
    network:pick(h.network||{},'show_seasonal_default'),
    stops:h.stops.map(s=>pick(s,'key label lng lat role phase phase_max hub_rank seasonal cluster approach_m corrected pier_offset_m terminal_review exec_only')),
    lines:h.lines.map(l=>({...pick(l,'id name type color stops phase phase_max seasonal cluster exec_only'),
      segments:l.segments.map(s=>({...pick(s,'id from to water_min mapped_nm distance_review terminal_review bridge_review water_path water_parts gap_pin schematic phase phase_max seasonal exec_only'),
        review:s.schematic?(evidence[s.id]?.reason==='No connected channel'?'No continuous water path found':'Terminal location needs review'):undefined}))}))};
  for(const l of service.lines){
    if(!/^#[0-9a-f]{6}$/i.test(l.color))l.color='#80d7c0';
    for(const s of l.segments)if(!s.schematic&&s.water_path.length<2&&s.water_parts?.length!==2)throw Error('Unchecked '+s.id);
  }
  return service;
}
function addHub(reg,service,name){
  const id=hubs[service.id];
  if(!id)throw Error('Missing city for '+service.id);
  let city=reg.cities.find(c=>c.id===id);
  if(!city){
    if(!['san-diego','washington-dc'].includes(service.id))throw Error('Unknown hub '+id);
    const region='North America';
    const clusterId=service.id==='san-diego'?'southern-california-usa':'potomac-usa';
    let cl=reg.clusters.find(c=>c.id===clusterId);
    if(!cl){
      cl={id:clusterId,name:service.id==='san-diego'?'Southern California':'Potomac River',region,cityIds:[]};
      reg.clusters.push(cl);
      reg.regions.find(r=>r.name===region).clusterIds.push(clusterId);
    }
    const {lng,lat}=service.stops[0];
    city={id,name,region,clusterId,lng,lat};
    reg.cities.push(city);cl.cityIds.push(id);reg.cityByNode[id]=id;
  }
  city.hub=service.id;
  const network=makeNetwork(service,{seasonal:false});
  city.lines=network.lines.length;city.stations=network.stops.length;
  return id;
}

export function buildExplorer(out=path.join(base,'_dist')){
  const write=(p,val)=>{
    const file=path.join(out,p); fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,typeof val==='string'?val:JSON.stringify(val));
  };
  const briefs=Object.fromEntries(fs.readdirSync(path.join(base,'data-clean/city_briefs')).filter(f=>f.endsWith('.json')).sort().map(f=>{
    const b=read('data-clean/city_briefs/'+f);
    return [b.city_id||f.slice(0,-5),b];
  }));
  const features=read('data-clean/FEATURES_BY_TYPE.json');
  const clusters=read('data-clean/CLUSTERS.json');
  const reg=makeRegistry(features,clusters,briefs,inventory);
  const inspect=locationReview(reg,clusters,excludedIds);
  const services={};
  for(const slug of Object.keys(hubs)){
    const h=read('employer-hub/hubs/'+slug+'/hub.json'),service=hubService(h);
    services[addHub(reg,service,h.market.label)]=service;
  }
  const byId=new Map(reg.cities.map(c=>[c.id,c]));
  const data=Object.fromEntries(reg.cities.map(c=>[c.id,{hub:services[c.id],routes:[],stops:[],summary:briefs[c.id]?.summary?.slice?.(0,1300)}]));
  const forbidden=new Set(features.poi.filter(f=>!reg.cityByNode[f.properties.id]).map(f=>f.properties.id));
  for(const s of reg.stops)if(data[s.cityId])data[s.cityId].stops.push(s);
  const money=new Map(read('data-clean/economics_by_route_id.json').records.map(r=>[r.route_id,r]));
  let hidden=0,unassigned=0,charted=0;
  const intercity=[];
  // Bind by exact port first, then canonical parent. The two ends can have
  // different city stamps or belong to a sub-area of the same municipality.
  for(const f of inventory){
    const p=f.properties,r=checked.get(p.id);
    if(p.exec_only||p.internal||p.enabled===false||excludedIds.has(p.from)||excludedIds.has(p.to)||p._quarantine||p.relevance==='hide'||p.partner_overlay||p.render_hidden||forbidden.has(p.from)||forbidden.has(p.to)){
      hidden++;continue;
    }
    const review=inspect(p);
    if (review) {
      if (r.path) throw Error('Review membership before mapping '+p.id);
      const [start,end]=review.stops, a=start.cityId, b=end.cityId;
      if (!data[a] || !data[b]) throw Error('Missing market for '+p.id);
      const route={id:p.id,from:cleanName(start.name),to:cleanName(end.name),a,b,
        scope:a===b?'local':'regional',weight:0,status:'Location review',
        location_review:review.reason,endpoints:review.ids};
      for(const id of new Set([a,b]))data[id].routes.push(route);
      continue;
    }
    const [a,b]=['from','to'].map(k=>{
      const node=reg.cityByNode[p[k]];
      if(node)return node;
      if(r.dubai && p[k+'_city_id']==='sharjah-uae' && dubaiEndpoints.has(p[k]) &&
         dubaiEndpoints.get(p[k])===p[k+'_label'])return 'dubai-uae';
      return reg.cityByNode[p[k+'_city_id']]||null;
    });
    const cities=[...new Set([a,b].filter(id=>byId.has(id)))];
    if(!cities.length){unassigned++;continue}
    const from=cleanName(p.from_label||byId.get(a)?.name),to=cleanName(p.to_label||byId.get(b)?.name);
    const econ=money.get(p.id);
    const route={id:p.id,from:from||'Origin',to:to||'Destination',a,b,scope:p.trip_scope==='cross_border'?'international':a===b?'local':'regional',
      alternativeSource:approvedAlternativeSource(p,f.geometry)||undefined,
      distance:r.path&&a&&b?(r.mapped??(Number.isFinite(p.distance_nm)?p.distance_nm:null)):undefined,remodelled:!!r.mapped||undefined,weight:p.traffic_weight||0,
      review:r.review,bridge_review:r.bridge_review,terminal_review:r.terminal_review,
      // IDs are public stop references only. Never send held line coordinates.
      endpoints:!r.path?[p.from,p.to].filter(id=>reg.cityByNode[id]&&!excludedIds.has(id)):undefined,
      coastal_review:r.dubai||undefined,
      path:r.path&&a&&b?r.path:undefined,approach:r.trimmed||undefined,
      status:p.aspirational?'Concept':!a||!b?'Endpoint review':r.mapped?'Modelled water path':r.path?'Coastline screened':'Path review'};
    if(!r.mapped&&econ&&route.path&&Number.isFinite(econ.navier_fare_usd))route.fare=econ.navier_fare_usd;
    if(route.path)charted++;
    for(const id of cities)data[id].routes.push(route);
    if(route.path&&a!==b&&byId.get(a)?.clusterId===byId.get(b)?.clusterId&&route.scope==='regional'){
      intercity.push(route);
    }
  }
  if(unassigned) throw Error('Unassigned public records: '+unassigned);
  const stations=[];
  for(const c of reg.cities){
    const d=data[c.id];
    c.routes=d.routes.length;c.pois=d.stops.length;
    c.screened=d.routes.filter(r=>r.path).length;
    d.routes.sort((a,b)=>Number(!!b.path)-Number(!!a.path)||b.weight-a.weight||a.from.localeCompare(b.from));
    write('network/data/'+safeId(c.id)+'.json',d);
    for(const stop of d.hub?.stops||[])if(!stop.exec_only)stations.push({id:stop.key,name:stop.label,cityId:c.id,lng:stop.lng,lat:stop.lat,station:true,seasonal:stop.seasonal||undefined});
  }
  reg.cities.sort((a,b)=>a.name.localeCompare(b.name));
  write('network/places.json',{...pick(reg,'cities clusters aliases regions'),stops:stations});
  write('network/docks.json',reg.stops);
  write('network/links.json',intercity);
  for(const file of ['explorer.css','app.mjs','chart.mjs','registry.mjs','planner.mjs','alternatives.mjs','explore.mjs']){
    fs.copyFileSync(path.join(base,'network',file),path.join(out,'network',file));
  }
  const vendor=path.join(base,'scripts/preflight/node_modules/maplibre-gl');
  if(!fs.existsSync(vendor))throw Error('Install the pinned map dependency with npm ci --prefix scripts/preflight');
  for(const asset of ['maplibre-gl.js','maplibre-gl.css'])
    fs.copyFileSync(path.join(vendor,'dist',asset),path.join(out,'network',asset));
  fs.copyFileSync(path.join(vendor,'LICENSE.txt'),path.join(out,'network','maplibre-license.txt'));
  const legacy=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const word=legacy.match(/<svg class="brand-wordmark".*?<\/svg>/)?.[0];
  if(!word)throw Error('Missing wordmark');
  const html=fs.readFileSync(path.join(base,'network/explorer.html'),'utf8').replace('<!--wordmark-->',word);
  const page=(route,title)=>{
    const canonicalPath=route?'/'+route:'/';
    const body=injectShareMeta(html,{title:title+' · Navier Atlas',description:'Explore proposed water mobility networks, routes and transfer options.',canonicalPath,ogBadge:'Atlas',ogType:'network'});
    write(route?route+'/index.html':'index.html',body);
  };
  page('','Water networks');
  for(const k of ['city','region','cluster']){
    for(const p of reg[k==='city'?'cities':k+'s'])page(k+'/'+safeId(p.id),p.name);
  }
  for(const [id,target] of Object.entries(reg.aliases))page('city/'+safeId(id),byId.get(target)?.name||'Atlas');
  // Historical editorial pages can have no active geography. Always open a
  // working explorer with an explicit explanation in that case.
  for(const k of ['city','region','cluster']){
    for(const entry of fs.readdirSync(path.join(out,k))){
      const file=path.join(out,k,entry,'index.html');
      if(fs.existsSync(file)&&!fs.readFileSync(file,'utf8').includes('/network/app.mjs'))page(k+'/'+safeId(entry),'Water networks');
    }
  }
  const stats={cities:reg.cities.length,hubs:Object.keys(services).length,regions:reg.regions.length,
    docks:reg.stops.length,inventory:inventory.length,hidden,unassigned,charted,review:inventory.length-hidden-unassigned-charted};
  console.log('Explorer',stats);return stats;
}
if(process.argv[1]===fileURLToPath(import.meta.url))buildExplorer(process.argv[2]);
