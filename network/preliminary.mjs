// Preliminary proposals only. The browser and site builder must use screen.mjs.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {validPath} from './attach.mjs';
import {excludedNodeIds} from './registry.mjs';
const read = name => fs.readFileSync(new URL(name,import.meta.url));
const routes = read('../data-clean/ROUTES.json');
const coast = JSON.parse(read('coast.json'));
const source = createHash('sha256').update(routes).digest('hex');
const recovery = JSON.parse(read('recovered.json'));
if (coast.sha256 !== source || recovery.sha256 !== source) throw Error('Route inventory changed. Run audit.py and recover.py before building.');
const local=JSON.parse(read('local.json'));
const nodes=read('../data-clean/FEATURES_BY_TYPE.json');
if(local.sha256!==source || local.features_sha256!==createHash('sha256').update(nodes).digest('hex'))
  throw Error('Boarding points or inventory changed. Rebuild the local water checks.');
export const excludedIds = new Set(excludedNodeIds(JSON.parse(nodes)));
const doc = JSON.parse(routes);
export const inventory = doc.features || doc;
export const checked = new Map();
if (inventory.length !== coast.flags.length) throw Error('Incomplete coastline screen');
for (const [i,f] of inventory.entries()){
  const p=f.properties, id=p.id, flag=coast.flags[i], cut=recovery.trimmed[id];
  if(checked.has(id)||!id||!['P','L','X','H'].includes(flag))throw Error('Bad screen record '+i);
  let path=null;
  const model=local.links[id];
  if(cut && (flag!=='L' || !Array.isArray(cut)||cut.length!==4||
      !Number.isInteger(cut[0])||!Number.isInteger(cut[1])||cut[0]<1||cut[1]>=f.geometry.coordinates.length-1||cut[0]>cut[1]+1))
    throw Error('Invalid terminal trim '+id);
  if(model && (cut || flag!=='L'||!validPath(model,100)||model.city!==p.from_city_id||model.city!==p.to_city_id||
      !Number.isFinite(model.distance_nm)||model.distance_nm<=0))throw Error('Invalid local water path '+id);
  const excluded=p.exec_only||p.internal||p.enabled===false||excludedIds.has(p.from)||excludedIds.has(p.to)||p._quarantine||p.render_hidden||p.relevance==='hide'||p.aspirational||p.partner_overlay||
    p._qa_land_flag||p._link_status==='roadmap'||!p.from||!p.to;
  if(!excluded && model)path=model.path;
  else if (!excluded && (flag==='P'||(flag==='L'&&cut))){
    const points=f.geometry.coordinates;
    path=cut?[cut[2],...points.slice(cut[0],cut[1]+1),cut[3]]:points;
    if (path.length<2||path.some(x=>!Array.isArray(x)||x.length!==2||!x.every(Number.isFinite)))throw Error('Invalid checked path '+i);
  }
  checked.set(id,{path,trimmed:!!cut,flag,mapped:model?.distance_nm});
}
for(const id of [...Object.keys(local.links),...Object.keys(recovery.trimmed)])if(!checked.has(id))throw Error('Stale evidence '+id);

// A deterministic input for the second, independent coast test. No scope
// or legacy variant can reintroduce a route that fails the final test.
export function proposals(){
  return inventory.filter(f=>checked.get(f.properties.id)?.path).map(f=>{
    const p=f.properties,r=checked.get(p.id);
    return {id:p.id,path:r.path,local:!!r.mapped,from:p.from_city_id,to:p.to_city_id};
  });
}
