// Group only exact water approaches, keeping the original ordered records.
// Names, close coordinates and paths in the opposite direction are never
// evidence that a new route can be travelled.
const screened = r=>Array.isArray(r.path)&&r.path.length>=2;
export function screenedGroups(routes){
  const grouped=new Map();
  for(const route of routes){
    if(!screened(route))continue;
    const key=[route.path[0].join(','),route.path.at(-1).join(',')].sort().join('/');
    if(!grouped.has(key))grouped.set(key,[]);
    grouped.get(key).push(route);
  }
  return [...grouped.values()];
}

export function inventoryView(routes,stops,review,dockId){
  const held=routes.filter(r=>!screened(r)),coast=held.filter(r=>r.coastal_review);
  const filters=[['','All links',routes],['held','Missing paths',held],
    ['locations','Location review',held.filter(r=>r.location_review)],['coast','Coastal review',coast]];
  for(const reason of [...new Set(coast.map(r=>r.review).filter(Boolean))].sort()){
    filters.push([reason,reason,coast.filter(r=>r.review===reason)]);
  }
  const active=filters.filter(([k,,rows])=>!k||rows.length);
  const [key,label,records]=active.find(([k])=>k===review)||active[0];
  const counts=new Map();
  const ends=r=>[...new Set(r.endpoints||[])];
  for(const r of records)for(const id of ends(r))counts.set(id,(counts.get(id)||0)+1);
  const listed=stops.filter(s=>!key||counts.has(s.id));
  const dock=listed.find(s=>s.id===dockId);
  const rows=dock?records.filter(r=>ends(r).includes(dock.id)):records;
  return {key,label,filters:active,records,rows,counts,listed,dock,
    absent:records.filter(r=>!screened(r)&&!ends(r).length).length};
}
