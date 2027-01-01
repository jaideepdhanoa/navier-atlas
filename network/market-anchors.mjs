// Missing city features on two locked market pages. Only the named waterfront
// POI supplies a display position. This cannot add a city to a partner scope,
// a cluster, the aggregate or the other markets. Retire as source rows arrive.
const anchors = {
  ghana: [['accra-tema-ghana','bp-272153d744',-0.155,5.55]],
  angola: [['luanda-angola','bp-9d09da1576',13.23,-8.815],
           ['lobito-benguela-angola','bp-4bd9888d66',13.535,-12.35]]
};
export function withMarketAnchors(data,slug,market,cityIds) {
  if(slug!=='yango'||market.id!==market.slug||!Object.hasOwn(anchors,market.id))return data;
  const rows=anchors[market.id],partner=data.PARTNERS[slug];
  const features=data.FEATURES_BY_TYPE, scope=partner._map_scope;
  const existing=new Set([...(features.city||[]),...(features.priority_city||[])].map(f=>f.properties.id));
  const missing=rows.filter(([id])=>!existing.has(id));
  if(!missing.length)return data;
  const exact=ids=>Array.isArray(ids)&&new Set(ids).size===rows.length&&rows.every(([id])=>ids.includes(id));
  if(!partner.markets.includes(market)||!exact(market.anchor_cities)||!exact(cityIds))return data;
  const extra=[];
  for(const [id,pin,x,y] of missing){
    const brief=data.CITY_BRIEFS[id];
    if(!scope?.registry_keys?.includes(id)||!scope.cluster_city_ids?.includes(id)||
       !market.phases?.some(p=>p.cities?.includes(id))||brief?.city_id!==id||!brief.display)return data;
    const points=features.poi.filter(f=>f.properties.id===pin);
    if(points.length!==1)return data;
    const {properties:p,geometry:g}=points[0];
    if(p.parent_city_id!==id||p.render_hidden||p.exec_only||p.internal||p._quarantine||p.enabled===false||
       p.relevance==='hide'||g?.type!=='Point'||g.coordinates[0]!==x||g.coordinates[1]!==y)return data;
    extra.push({type:'Feature',geometry:g,properties:{id,type:'city',name:brief.display,
      shortName:brief.display,fullName:brief.display,region:brief.region,representative_poi:pin}});
  }
  return {...data,FEATURES_BY_TYPE:{...features,city:[...(features.city||[]),...extra]}};
}
