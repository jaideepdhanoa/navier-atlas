// Final gate for every renderer. Source geometries first pass the coarse
// inventory screen. Test those exact results again against the full coast.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {validPath} from './attach.mjs';
import {inventory,checked as preliminary,proposals} from './preliminary.mjs';
export {inventory,excludedIds} from './preliminary.mjs';
const read = name => fs.readFileSync(new URL(name,import.meta.url));
const sha = data => createHash('sha256').update(data).digest('hex');
const coast=JSON.parse(read('coastal.json')),trims=JSON.parse(read('shore-trims.json'));
const dubai=JSON.parse(read('dubai-links.json')), services=JSON.parse(read('water.json'));
const input=proposals(), digest=sha(JSON.stringify(input)), ids=new Set(input.map(r=>r.id));
const rejected=new Set(coast.rejected);
const detours=JSON.parse(read('coast-detours.json'));
if(detours.input_sha256!==digest||detours.osm_sha256!==coast.osm_sha256||detours.index_sha256!==coast.index_sha256||
    Object.keys(detours.links).some(id=>!rejected.has(id)||dubai.links[id]||trims.trimmed[id]||preliminary.get(id)?.mapped))
  throw Error('Stale coastal detour evidence');
const inland=JSON.parse(read('inland.json'));
const idsInland=Object.values(inland.groups).flatMap(g=>g.ids).sort();
if(inland.local_sha256!==sha(read('local.json'))||JSON.stringify(idsInland)!==JSON.stringify(coast.inland)||
    Object.keys(inland.links).some(id=>!idsInland.includes(id)))
  throw Error('Inland coverage has changed. Repeat the independent water polygon checks.');
if (coast.count!==ids.size || coast.input_sha256!==digest || dubai.input_sha256!==digest ||
    trims.sha256!==sha(read('../data-clean/ROUTES.json')) || trims.features_sha256!==sha(read('../data-clean/FEATURES_BY_TYPE.json')) ||
    trims.recovered_sha256!==sha(read('recovered.json')) || trims.osm_sha256!==coast.osm_sha256 ||
    trims.index_sha256!==coast.index_sha256 || dubai.barriers_sha256!==sha(read('dubai-barriers.json')) ||
    Object.keys(dubai.links).length!==55 || [...coast.inland,...rejected,...Object.keys(dubai.links)].some(id=>!ids.has(id)) ||
    Object.keys(trims.trimmed).some(id=>!rejected.has(id)||dubai.links[id]))
  throw Error('Shoreline inputs changed. Repeat the coastal, approach and Dubai checks.');
export const checked = new Map();
for (const f of inventory){
  const id=f.properties.id, rec={...preliminary.get(id)}, model=dubai.links[id];
  const cut=trims.trimmed[id];
  if(model){
    // A previous water path or trimmed line cannot substitute for failed evidence.
    Object.assign(rec,{dubai:true,trimmed:false,mapped:undefined,path:null,review:model.hold});
    if(!model.hold){
      const service=model.service&&services[model.service];
      if(!validPath({...model,source:dubai.source,tiles_sha256:dubai.tiles_sha256})||
        !(model.shore_clearance_m>=28)||!(model.distance_nm>0)||
        model.service&&(!service||service.tiles_sha256!==dubai.tiles_sha256||
          ![service.path,[...service.path].reverse()].some(p=>JSON.stringify(p)===JSON.stringify(model.path))))
        throw Error('Invalid Dubai route '+id);
      Object.assign(rec,{path:model.path,mapped:model.distance_nm,bridge_review:model.bridge_review||undefined});
    }
  }else if(detours.links[id]){
    const row=detours.links[id];
    if(!validPath({...row,source:detours.source,tiles_sha256:detours.osm_sha256},100)||
        !(row.distance_nm>0)||!(row.shore_clearance_m>=18))throw Error('Invalid coastal detour '+id);
    Object.assign(rec,{path:row.path,trimmed:false,mapped:row.distance_nm,detour:true});
  }else if(inland.links[id]){
    const link=inland.links[id];
    if(!rec.mapped||!validPath(link,100)||!(link.distance_nm>0)||
       [0,-1].some(i=>JSON.stringify(link.path.at(i))!==JSON.stringify(rec.path.at(i))))throw Error('Invalid inland revision '+id);
    Object.assign(rec,{path:link.path,mapped:link.distance_nm});
  }else if(cut){
    const pts=f.geometry.coordinates,[first,last,start,end]=cut;
    if(rec.mapped||!Number.isInteger(first)||!Number.isInteger(last)||first<1||last>=pts.length-1||first>last+1||
       ![start,end].every(p=>p?.length===2&&p.every(Number.isFinite)))throw Error('Invalid shoreline cut '+id);
    Object.assign(rec,{trimmed:true,path:[start,...pts.slice(first,last+1),end]});
  }else if(rejected.has(id)){
    Object.assign(rec,{path:null,trimmed:false,mapped:undefined,review:'Shoreline or inland water needs review'});
  }
  checked.set(id,rec);
}
export function scopeRoutes(list){
  return list.flatMap(f=>{
    const rec=checked.get(f.properties.id);
    if(!rec?.path||(rec.mapped&&!rec.dubai&&!rec.detour)||f.properties.render_hidden)return [];
    const {geometry_smooth,...p}=f.properties;
    if(rec.mapped)Object.assign(p,{distance_nm:rec.mapped,modelled_water:true});
    if(rec.dubai)Object.assign(p,{bridge_review:rec.bridge_review,
      from_city:'Dubai',to_city:'Dubai',label:p.label?.replace(/^Sharjah:/,'Dubai:')});
    return [{...f,properties:{...p,render_no_bundle:true,render_smooth:false},geometry:{type:'LineString',coordinates:rec.path}}];
  });
}
