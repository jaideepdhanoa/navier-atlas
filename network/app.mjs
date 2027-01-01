import {alternativeFor} from './alternatives.mjs';
import {inventoryView,screenedGroups} from './explore.mjs';
import {searchPlaces,candidatePorts} from './registry.mjs';
import {makeNetwork,planTrip,coverage} from './planner.mjs';
import {chart} from './chart.mjs';

const $=id=>document.getElementById(id);
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xy=p=>[p.lng,p.lat];
const sortName=(a,b)=>a.name.localeCompare(b.name);
const mint='#7ce3c6', muted='#81a3b8', gold='#f2cf83';
const items=new Map();
async function get(file){
  if(!items.has(file))items.set(file,fetch('/network/'+file+'.json').then(r=>{
    if(!r.ok)throw Error('Could not load this market');return r.json();
  }).catch(err=>{items.delete(file);throw err}));
  return items.get(file);
}
function url(path,opts={}){
  const u=new URL(path,location.origin);
  for(const [k,v] of Object.entries(opts))v===null||v===undefined||v===''?u.searchParams.delete(k):u.searchParams.set(k,v);
  return u.pathname+u.search;
}
const here=opts=>url(location.href,opts);
const btn=(to,body,cl='',extra='')=>'<button class="'+cl+'" data-go="'+html(to)+'" '+extra+'>'+body+'</button>';
const tab=(to,label,on)=>btn(to,label,'tab','aria-pressed="'+!!on+'"');
const crumb=(to,label)=>btn(to,html(label),'crumb');
const row=(to,title,note='',dot='')=>btn(to,(dot?'<i class="mark" style="--line:'+dot+'"></i>':'')+'<span>'+html(title)+(note?'<small>'+html(note)+'</small>':'')+'</span><b aria-hidden="true">›</b>','row');
const text=s=>'<p class="note">'+html(s)+'</p>';
const sect=(title,n='')=>'<div class="label">'+html(title)+'<span>'+html(n)+'</span></div>';
const cityURL=c=>'/city/'+encodeURIComponent(c.id);
const clusterURL=c=>'/cluster/'+encodeURIComponent(c.id);
const regionURL=r=>'/region/'+encodeURIComponent(r.id);
const heading=(before,label,sub)=>'<nav>'+[crumb('/','World'),...before].join('<span>›</span>')+'</nav><h1>'+html(label)+'</h1>'+text(sub);
const compact=name=>name.replace(/ \(Dubai Creek\)| Marine Transport Station| Cruise Terminal| Ferry Station| Jetty| Terminal$/g,'').replace('Dubai Canal 1','Canal 1');
const panelOffsets=new Map();
let reg,cities,markets,regions,docks,rev=0,active=-1,hits=[],searchRev=0;
function cityPin(c,all=false){
  return {xy:xy(c),title:!all||c.hub?c.name:'',major:!!c.hub,color:c.hub?mint:muted,
    size:c.hub?5:all?2.7:4,target:cityURL(c)};
}
const cityRow=c=>row(cityURL(c),c.name,c.hub?c.lines+' lines · '+c.stations+' stops':
  c.screened?c.screened+' screened links · '+c.pois+' locations':c.pois?c.pois+' locations':'Market overview',c.hub?mint:'');
function dot(color,label){return '<span><i style="--line:'+color+'"></i>'+html(label)+'</span>'}
function routePath(r,selected=false){
  return {path:r.path,width:selected?4:2,color:selected?gold:mint,target:here({route:r.id})};
}
function home(q){
  const byRegion=q.get('view')==='regions';
  const show=reg.cities.filter(c=>c.hub);
  const order=['dubai','bay-area','new-york','abu-dhabi','istanbul','ras-al-khaimah'];
  show.sort((a,b)=>(order.includes(a.hub)?order.indexOf(a.hub):99)-(order.includes(b.hub)?order.indexOf(b.hub):99)||sortName(a,b));
  const panels='<div class="eyebrow">Network explorer</div><h1>Global atlas</h1>'+text(reg.regions.length+' regions · '+cities.size+' markets and areas')+
   '<div class="tabs">'+tab('/','Networks',!byRegion)+tab('/?view=regions','Regions',byRegion)+'</div>';
  return {title:'Global atlas',body:panels+(byRegion?
    sect('Browse regions',reg.regions.length)+reg.regions.map(r=>row(regionURL(r),r.name,r.clusterIds.length+' groups')).join(''):
    sect('Proposed networks',show.length)+show.map(cityRow).join('')),
    pins:reg.cities.map(c=>cityPin(c,true)),world:true,key:dot(mint,'Service network')+dot(muted,'Other markets')};
}
async function area(kind,place){
  const regional=kind==='region', groups=regional?place.clusterIds.map(k=>markets.get(k)).filter(Boolean):[place];
  const list=groups.flatMap(g=>g.cityIds.map(id=>cities.get(id))).filter(Boolean);
  const sub=list.length+' market'+(list.length===1?'':'s')+' · '+list.filter(c=>c.hub).length+' proposed networks';
  const region=reg.regions.find(r=>r.name===place.region);
  const byHub=(a,b)=>Number(!!b.hub)-Number(!!a.hub)||sortName(a,b);
  let body=heading(regional||!region?[]:[crumb(regionURL(region),region.name)],place.name,sub);
  if(regional){
    body+=sect('Countries and coastal areas',groups.length)+groups.map(g=>row(clusterURL(g),g.name,g.cityIds.length+' markets')).join('');
  }else if(place.id==='uae'){
    body+=sect('Gulf coast')+list.filter(c=>!['fujairah-uae'].includes(c.id)).sort(byHub).map(cityRow).join('')+
      sect('Gulf of Oman')+list.filter(c=>c.id==='fujairah-uae').map(cityRow).join('');
  }else body+=sect('Markets',list.length)+list.sort(byHub).map(cityRow).join('');
  const paths=[];
  if(!regional){
    const pairs=new Set();
    for(const r of (await get('links')).sort((a,b)=>b.weight-a.weight)){
      if(!place.cityIds.includes(r.a)||!place.cityIds.includes(r.b))continue;
      const pair=[r.a,r.b].sort().join('/');
      if(pairs.has(pair)||paths.length>=8||r.distance<6)continue;
      pairs.add(pair);
      const target=url(cityURL(cities.get(r.a)),{view:'expand',route:r.id,scope:'regional'});
      paths.push({...routePath(r),target});
    }
    if(paths.length)body+=text('Selected intercity candidates are shown for review. Choose a city for its local services.');
  }
  return {title:place.name,body,pins:list.map(c=>cityPin(c)),paths,key:dot(mint,'Service network')+dot(muted,'Market')+(paths.length?dot(mint,'Candidate link'):'')};
}
function lineCard(line,isActive,net){
  const names=line.stops.map(k=>compact(net.stops.find(s=>s.key===k)?.name||k));
  const gaps=line.segments.filter(s=>s.schematic).length;
  return btn(here({line:isActive?null:line.id,stop:null,from:null,to:null}),
    '<i style="--line:'+line.color+'"></i><span>'+html(line.name)+'<small>'+html(names.join(' · '))+'</small>'+
    (line.segments.some(s=>s.water_parts)?'<small class="warn">Floating Bridge gap</small>':'')+
    (gaps?'<small class="warn">'+gaps+' unmapped segment'+(gaps>1?'s':'')+'</small>':'')+'</span><b>'+(isActive?'×':'›')+'</b>',
    'row line','aria-pressed="'+isActive+'"');
}
const select=(name,label,values,selected)=>'<label>'+html(label)+'<select data-change="'+name+'">'+values.map(([id,title])=>'<option value="'+html(id)+'" '+(id===selected?'selected':'')+'>'+html(title)+'</option>').join('')+'</select></label>';
const bridgeNote=segments=>[...new Set(segments.map(s=>s.bridge_review).filter(Boolean))]
  .map(note=>'<p class="risk">'+html(note)+'</p>').join('');
const closeUps=new Map([
  ['palm',['Palm Jumeirah',[[55.097,25.074],[55.162,25.151]]]],
  ['world',['World Islands',[[55.134,25.167],[55.223,25.254]]]],
  ['creek',['Creek',[[55.279,25.220],[55.353,25.283]]]]
]);
closeUps.set('bridge',['Floating Bridge',[[55.3208,25.2445],[55.329,25.2518]]]);
const sharedColor='#9be8d7';
// Mark only exact shared edges. Offsetting parallel services here can move
// the drawing through the very islands the routing checks were intended to avoid.
function sharedPaths(paths){
  const edges=new Map(),shared=[];
  for(const p of paths)for(let i=1;i<p.path.length;i++){
    const a=p.path[i-1],b=p.path[i],id=[a.join(','),b.join(',')].sort().join('/');
    const prior=edges.get(id);
    if(prior&&prior.target!==p.target&&!prior.shared){
      shared.push({...prior,path:[a,b],color:sharedColor,width:3.1});
      prior.shared=true;
    }else if(!prior)edges.set(id,{...p});
  }
  return shared;
}
function service(c,d,q,body){
  const isDubai=c.hub==='dubai';
  const design=isDubai&&['through','transfer'].includes(q.get('design'))?q.get('design'):'current';
  const phased=d.hub.lines.some(l=>l.phase>1||l.segments.some(s=>s.phase>1||s.phase_max))||d.hub.stops.some(s=>s.phase>1);
  const phase=phased&&['1','2','3'].includes(q.get('phase'))?Number(q.get('phase')):3;
  const seasons=d.hub.stops.some(s=>s.seasonal)||d.hub.lines.some(l=>l.seasonal||l.type==='seasonal');
  const seasonalLink=['stop','from','to'].some(k=>d.hub.stops.some(s=>s.key===q.get(k)&&s.seasonal));
  const net=makeNetwork(d.hub,{design,phase,seasonal:seasons&&(q.get('season')==='on'||(!q.has('season')&&seasonalLink))});
  const cover=coverage(net),stops=new Map(net.stops.map(s=>[s.key,s]));
  const line=net.lines.find(l=>l.id===q.get('line'));
  const reviews=new Map(d.hub.lines.flatMap(l=>l.segments.filter(s=>s.review).map(s=>[s.id,s.review])));
  const stop=stops.get(q.get('stop'));
  const from=stops.get(q.get('from')),to=stops.get(q.get('to'));
  const area=isDubai&&!line&&!stop&&!from&&!to?closeUps.get(q.get('focus')):null;
  const proposal=from&&to?planTrip(net,from.key,to.key):null;
  const continuous=proposal&&planTrip(net,from.key,to.key,{continuousOnly:true});
  const compare=continuous&&JSON.stringify(continuous.legs)!==JSON.stringify(proposal.legs);
  const trip=compare&&q.get('journey')==='proposal'?proposal:continuous||proposal;
  const segments=net.lines.flatMap(l=>l.segments),missing=segments.filter(s=>s.schematic).length;
  const used=new Set(trip?.legs.flatMap(l=>l.segmentIds)||[]);
  const focus=[],paths=[],pins=[],highlight=new Set(),seen=new Map();
  if(phased)body+='<div class="tabs small">'+[1,2,3].map(n=>tab(here({phase:n,line:null,stop:null,from:null,to:null}),['At launch','Phase 2','Full network'][n-1],phase===n)).join('')+'</div>';
  if(seasons)body+=btn(here({season:net.seasonal?null:'on',from:null,to:null,line:null,stop:null}),(net.seasonal?'✓ ':'+ ')+'Seasonal lines','chip');
  if(isDubai){
    body+='<div class="tabs small closeups" role="group" aria-label="Map area">'+[[null,['All Dubai']],...closeUps].map(([k,[name]])=>
      tab(here({focus:k,from:null,to:null,stop:null,line:null}),name,k?area===closeUps.get(k):!area)).join('')+'</div>';
    if(area===closeUps.get('palm'))body+='<p class="risk">Only Atlantis services enter the Palm. Clearance at the west bridge is unverified.</p>';
    if((area===closeUps.get('creek')||area===closeUps.get('bridge'))&&segments.some(s=>s.water_parts))body+='<p class="risk">Two services have a gap at Floating Bridge. Passage remains unverified.</p>';
    if(area===closeUps.get('world'))body+=text('Island services enter from the south. Through services stay outside the breakwater.');
    body+=select('design','Service design',[['current','Current plan · 6 lines'],['transfer','Study · two new interchanges'],['through','Study · through Business Bay']],design);
    if(design!=='current')body+=text(design==='through'?'Study only. A single service runs through Business Bay, with a change at Al Seef.':'Study only. Changes are allowed at Business Bay and Al Seef.');
  }
  body+='<div class="summary"><span><strong>'+net.lines.length+'</strong> lines</span><span><strong>'+net.stops.length+'</strong> stops</span><span><strong>'+cover.connected+'/'+cover.total+'</strong> pairs</span></div>';
  if(missing||segments.some(s=>s.water_parts)){
    const mappedCount=coverage(net,{continuousOnly:true}).connected;
    body+=text('Of '+cover.connected+' modelled pairs, '+mappedCount+' have a continuous map path.'+
      (segments.some(s=>s.water_parts)?' The other '+(cover.connected-mappedCount)+' depend on Floating Bridge.':''));
  }
  if(!line&&!stop&&!trip&&net.stops.some(s=>s.terminal_review)){
    const names=net.stops.filter(s=>s.terminal_review).map(s=>compact(s.name)).join(', ');
    body+='<p class="risk">'+html(names)+' · Indicative boarding locations. Pier access is unconfirmed.</p>';
  }
  if(stop){
    const use=net.lines.filter(l=>l.stops.includes(stop.key));
    body+='<div class="detail">'+btn(here({stop:null}),'×','dismiss','aria-label="Close stop"')+
     '<strong>'+html(stop.name)+'</strong>'+text((stop.hub?'Transfer station':'Station')+' · '+use.map(l=>l.name).join(' · '))+
     (!stop.terminal_review&&stop.approach_m?text('Water approach about '+Math.round(stop.approach_m)+' m from the recorded point.'):'')+
     (stop.terminal_review?text('Indicative pier '+(stop.pier_offset_m/1000).toFixed(2)+' km from the source point. The boarding location is unconfirmed.'):stop.corrected?text('Location matched to the named ferry terminal in OpenStreetMap.'):'')+
     btn(here({from:stop.key,stop:null,line:null,to:null}),'Plan from here →','action')+'</div>';
  }
  if(line){
    const sharedWith=net.lines.filter(other=>other!==line&&other.segments.some(seg=>line.segments.some(s=>
      !s.schematic&&!seg.schematic&&s.water_path.length>1&&
      (JSON.stringify(s.water_path)===JSON.stringify(seg.water_path)||JSON.stringify(s.water_path)===JSON.stringify([...seg.water_path].reverse())))));
    const total=line.segments.reduce((n,s)=>n+(s.mapped_nm||0),0);
    body+='<div class="detail">'+btn(here({line:null}),'×','dismiss','aria-label="Clear line"')+
       '<strong>'+html(line.name)+'</strong>'+text(line.stops.length+' stops'+(total&&line.segments.every(s=>s.mapped_nm&&!s.water_parts)?' · '+total.toFixed(1)+' nmi of mapped segments':''))+
       (line.segments.some(s=>s.terminal_review)?'<p class="risk">Indicative pier · boarding location unconfirmed</p>':'')+
       (line.segments.some(s=>s.distance_review&&!s.water_parts)?text('A mapped leg differs from the planned distance by more than 25%. Timing is under review.'):'')+
       bridgeNote(line.segments)+
       (sharedWith.length?text('Also using this channel')+sharedWith.map(l=>btn(here({line:l.id}),html(l.name),'chip')).join(' '):'')+
       line.segments.filter(s=>s.schematic).map(s=>text(compact(stops.get(s.from).name)+' → '+compact(stops.get(s.to).name)+' · '+(reviews.get(s.id)||'Path review pending'))).join('')+
       line.stops.map(k=>btn(here({stop:k}),html(stops.get(k).name),'station')).join('')+'</div>';
  }
  const opts=[['','Select station'],...net.stops.map(s=>[s.key,compact(s.name)]).sort((a,b)=>a[1].localeCompare(b[1]))];
  body+=sect('Plan a journey')+'<div class="itinerary">'+select('from','From',opts,from?.key)+btn(here({from:to?.key,to:from?.key,line:null,stop:null}),'<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 6h15l-4-4M18 14H3l4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>','swap','aria-label="Swap stations"')+select('to','To',opts,to?.key)+'</div>';
  if(from||to){
    body+='<div class="detail">'+btn(here({from:null,to:null}),'×','dismiss','aria-label="Clear journey"');
    if(trip){
      const usedSegments=segments.filter(s=>used.has(s.id));
      const pending=usedSegments.some(s=>s.terminal_review||s.water_parts||s.distance_review||s.schematic||s.bridge_review);
      if(compare)body+='<div class="tabs small compare" aria-label="Journey options">'+
        tab(here({journey:null}),'Continuous path',trip===continuous)+
        tab(here({journey:'proposal'}),'With gap',trip===proposal)+'</div>';
      if(!continuous)body+='<p class="risk">No continuous mapped path. Only the proposed legs are shown.</p>';
      if(compare&&trip===continuous)body+='<p class="path-note">'+(isDubai?'Avoids the Floating Bridge gap.':'Avoids gaps in the map.')+'</p>';
      body+='<strong>'+(pending?'Timing under review · ':'~'+trip.minutes+' min · ')+(trip.transfers===0?'Direct':trip.transfers===1?'1 change':trip.transfers+' changes')+'</strong>';
      for(const leg of trip.legs){
        const l=net.lines.find(l=>l.id===leg.lineId);
        body+='<div class="leg">'+dot(l.color,l.name)+'<small>'+html(compact(stops.get(leg.from).name))+' → '+html(compact(stops.get(leg.to).name))+(pending?'':' · '+leg.minutes+' min')+'</small></div>';
      }
      if(!pending)body+=text('Service model'+(trip.transferMinutes?' including '+trip.transferMinutes+' min for transfers':'')+'. Times use the original service plan and may change with the revised paths.');
      if(usedSegments.some(s=>s.terminal_review))body+='<p class="risk">Indicative pier · boarding location unconfirmed</p>';
      if(usedSegments.some(s=>s.distance_review&&!s.water_parts))body+=text('A mapped leg differs from the planned distance by more than 25%.');
      body+=bridgeNote(usedSegments);
      if(isDubai&&usedSegments.some(s=>s.water_parts))body+=btn(here({focus:'bridge',from:null,to:null,journey:null}),'Inspect Floating Bridge →','action');
      if(trip.schematic)body+=text('Part of this journey needs a path check. Only checked segments are drawn.');
    }else if(from&&to)body+=text(from===to?'Select two different stations.':'No permitted journey at this phase within '+net.maxTransfers+' changes.');
    else body+=text('Select the other station to see your journey.');
    body+='</div>';
  }
  body+=sect('Lines',net.lines.length)+net.lines.map(l=>lineCard(l,l===line,net)).join('');
  if(!area&&!trip&&!line&&segments.some(s=>s.water_parts))body+=btn(here({focus:'bridge',stop:null,from:null,to:null}),'Inspect Floating Bridge gap →','action');
  if(missing)body+=text(missing+' of '+segments.length+' segments need water checks. Pair counts include modelled links.');
  body+=text('Planning scenarios only. Line colors identify services. Double rings mark possible transfers.');
  for(const l of net.lines){
    for(const s of l.segments){
      const on=trip?used.has(s.id):line?l===line:stop?l.stops.includes(stop.key):true;
      if(on){highlight.add(s.from);highlight.add(s.to)}
      if(s.schematic)continue;
      if(on&&s.gap_pin&&!pins.some(p=>p.gap))pins.push({xy:s.gap_pin,title:'Floating Bridge',gap:true,size:area===closeUps.get('bridge')?3:6,color:gold,major:false,target:here({focus:'bridge',line:null,stop:null,from:null,to:null})});
      for(const [i,path] of (s.water_parts||[s.water_path]).entries()){
        if(on)focus.push(...path);
        const k=[s.from,s.to].sort().join('/')+'/'+i+'/'+l.id;
        const edge={path,color:l.color,width:on?(line||trip?3.5:2.65):1.75,muted:!on,target:here({line:l.id,stop:null,from:null,to:null})};
        if(seen.has(k)){if(on&&paths[seen.get(k)].muted)paths[seen.get(k)]=edge;continue}
        seen.set(k,paths.length);paths.push(edge);
      }
    }
  }
  for(const s of net.stops){
    const important=s===from||s===to||s===stop;
    pins.push({xy:xy(s),title:compact(s.name),color:important||s.terminal_review?gold:'#f4f7f6',major:s.hub||important,size:important?7:s.hub?5:4.5,
      muted:!highlight.has(s.key)&&!important,target:here({stop:s.key,from:null,to:null})});
    if(highlight.has(s.key)||important)focus.push(xy(s));
  }
  const bridge=area===closeUps.get('palm');
  const gap=pins.some(p=>p.gap)&&(!area||area===closeUps.get('creek')||area===closeUps.get('bridge'));
  if(bridge)pins.unshift({xy:[55.114,25.101834],title:'West bridge',size:6,color:gold,target:here({line:'PLM-1'})});
  const shared=!line&&!trip&&!stop?sharedPaths(paths):[];
  // Draw selected services last where several lines follow the same channel.
  paths.sort((a,b)=>Number(b.muted)-Number(a.muted));
  return {body,service:true,paths:paths.concat(shared),pins,focus:stop?[xy(stop)]:area?area[1]:focus,zoom:stop?14:area===closeUps.get('bridge')?15.5:13,key:dot('#f4f7f6','Station')+'<span><em></em>Transfer</span>'+(line?dot(line.color,line.name):'')+
    (shared.length?dot(sharedColor,'Shared path'):'')+(bridge?dot(gold,'Clearance unverified'):gap?dot(gold,'Passage unverified'):'')};
}
async function candidates(c,d,q,body,mode){
  const research=mode==='research',expand=mode==='expand',scope=q.get('scope')||'local';
  const view=inventoryView(d.routes,d.stops,q.get('review'),q.get('dock'));
  const {counts,listed}=view,dock=research?view.dock:null;
  const filtered=research&&!!view.key;
  const groups=screenedGroups(d.routes.filter(r=>r.scope===(expand?scope:'local')));
  const ports=candidatePorts(groups.flat());
  const shared=expand?[...ports.values()].filter(p=>p.routes.size>1).sort((a,b)=>b.routes.size-a.routes.size||a.title.localeCompare(b.title)):[];
  const port=shared.find(p=>p.id===q.get('port'));
  const matches=port?groups.filter(g=>port.routes.has(g[0].id)):groups;
  const rows=research?view.rows:matches.flat();
  const selected=rows.find(r=>r.id===q.get('route'));
  const alt=selected&&research?alternativeFor(d,selected):null;
  const study=alt?.kind==='study'&&q.get('alternate')==='study';
  const clear={route:null,alternate:null};
  const locationNotes={
    water:'Both docks are recorded in their cities.',
    missing:'These dock references have been restored.',
    alias:'The route uses an older city name. Its docks are shown at their recorded locations.',
    membership:'These docks were added to the regional group.'
  };
  if(expand)body+='<div class="tabs small">'+[['local','Local'],['regional','Regional'],['international','International']].map(([k,l])=>tab(here({scope:k,...clear,port:null}),l,k===scope)).join('')+'</div>';
  if(!research&&!expand)body+=text('This market has no published service plan. Explore screened route candidates and recorded boarding locations.');
  if(expand&&c.hub==='dubai'&&scope==='local'){
    const audited=d.routes.filter(r=>r.coastal_review);
    const cleared=audited.filter(r=>r.path).length;
    body+=text(cleared+' of '+audited.length+' previously mapped local links passed the coastal review. The remaining '+(audited.length-cleared)+' are listed under Research.');
    if(rows.some(r=>r.bridge_review))body+='<p class="risk">Bridge clearance is unverified on some links. Select a link for details.</p>';
    body+=btn(url(cityURL(c),{view:'research',review:'coast'}),'Review held coastal links →','action');
  }
  if(research){
    body+=select('review','Review status',view.filters.map(([key,name,links])=>[key,name+' · '+links.length]),view.key);
    if(filtered&&!selected){
      body+='<div class="inventory-counts">'+[[view.records.length,'held links'],[listed.length,'local docks'],[view.absent,'no public pins']].map(([n,title])=>'<div><strong>'+n+'</strong>'+title+'</div>').join('')+'</div>';
      if(view.key==='coast'&&!dock){
        const short={'No nearby checked water approach':'Water approach','Unresolved Palm bridge passage':'Palm bridges','Unresolved regional bridge passage':'Other bridges','Revised distance needs review':'Distance'};
        body+='<div class="reasons">'+view.filters.slice(view.filters.findIndex(([k])=>k==='coast')+1).map(([k,title,links])=>btn(here({review:k,...clear,dock:null}),html(short[k]||title)+' <b>'+links.length+'</b>','reason')).join('')+'</div>';
      }
      if(!dock)body+=text('Select a gold dock to filter the list. A recorded position does not confirm access.');
    }else if(!selected&&!dock)body+=text('Choose a link or filter the review list. Only screened paths can appear on the map.');
  }
  if(shared.length)body+=select('port','Shared terminals',[['','All terminals'],...shared.map(p=>[p.id,compact(p.title)+' · '+p.routes.size+' links'])],port?.id);
  if(dock&&!selected)body+='<div class="detail">'+btn(here({dock:null,...clear}),'×','dismiss','aria-label="Close location"')+'<strong>'+html(dock.name)+'</strong>'+text('Recorded location · '+dock.lat.toFixed(4)+', '+dock.lng.toFixed(4))+
    text(rows.length+' links under review at this dock.')+'</div>';
  // Resolve only exact public endpoints. Never substitute a nearby port,
  // another city marker or an artificial straight line for a missing end.
  const held=research&&selected&&!selected.path;
  const inspected=held?d.stops.filter(s=>selected.endpoints?.includes(s.id)):[];
  if(held&&selected.endpoints?.length>inspected.length){
    const otherId=selected.a===c.id?selected.b:selected.a;
    if(otherId!==c.id&&cities.has(otherId)){
      const other=await get('data/'+encodeURIComponent(otherId));
      for(const stop of other.stops)if(stop.cityId===otherId&&selected.endpoints.includes(stop.id)&&!inspected.some(s=>s.id===stop.id))inspected.push(stop);
    }
  }
  const dockURL=s=>s.cityId===c.id?here({view:'research',dock:s.id,...clear}):url(cityURL(cities.get(s.cityId)),{view:'research',dock:s.id});
  if(selected){
    body+='<div class="detail route-detail">'+btn(here(clear),'×','dismiss','aria-label="Clear route"')+
      '<strong>'+html(selected.from)+' → '+html(selected.to)+'</strong>'+
      text(selected.status+(selected.path&&selected.distance?(selected.remodelled?' · mapped distance ':' · source estimate ')+selected.distance+' nmi':'')+(selected.path&&selected.fare?' · model fare $'+selected.fare:''))+
      (selected.terminal_review?'<p class="risk">Indicative pier · boarding location unconfirmed</p>':'')+
      (selected.bridge_review?'<p class="risk">'+html(selected.bridge_review)+'</p>':'')+
      (selected.approach?text('The displayed line ends at the screened water approaches.'):!selected.path?text(locationNotes[selected.location_review]?locationNotes[selected.location_review]+' No water path has been verified.':selected.review||'Geometry withheld pending review.'):'');
    if(held){
      body+='<p class="risk">'+['No public endpoint pins.','One of two endpoint pins is public.','Both endpoints are recorded.'][inspected.length]+' Direct path withheld.</p>';
      if(alt?.kind==='service')body+='<div class="option-card"><b>Change at Dubai Harbour</b>'+text('Two proposed services connect these stops. West Crescent bridge clearance and timing remain unverified.')+btn(url(cityURL(c),{from:alt.from,to:alt.to}),'View the one-change journey →','action')+'</div>';
      if(alt?.kind==='study'){
        body+='<div class="option-card"><b>Two separate legs via Canal 1</b>'+text('These screened candidates meet at the same water approach. No transfer or service is confirmed.')+
          (study?alt.legs.map((r,i)=>'<div class="leg">'+dot(i?gold:mint,compact(r.from)+' → '+compact(r.to))+'</div>').join(''):'')+
          btn(here({alternate:study?null:'study'}),study?'Hide study paths':'Compare screened legs →','action')+'</div>';
      }
    }
    body+='</div>';
  }
  const rowFor=r=>row(here({route:r.id,alternate:null}),r.from+' → '+r.to,(r.review||r.status)+(r.path&&r.distance&&!r.review?' · '+r.distance+' nmi':''),r.path?mint:gold);
  const panels=research?rows:expand?matches:matches.slice(0,6);
  body+=sect(research?'Research inventory':expand?'Candidate links':'Selected candidates',panels.length);
  if(!panels.length)body+=text(dock?'No matching held links at this dock. Close the location to see all records.':research?'No matching records.':'No screened candidates in this group. See Research for recorded locations.');
  if(research)body+=rows.map(rowFor).join('');
  else body+=panels.map(g=>g.length===1?rowFor(g[0]):'<details class="pair" '+(g.includes(selected)?'open':'')+'><summary>'+html(g[0].from+' / '+g[0].to)+' · '+g.length+' records</summary>'+g.map(rowFor).join('')+'</details>').join('');
  const display=study?alt.legs:selected?[selected]:research?[]:panels.flat();
  const paths=display.filter(r=>r.path).map((r,i)=>study?{...routePath(r,true),color:i?gold:mint,target:url(cityURL(c),{view:'expand',route:r.id})}:routePath(r,!!selected));
  const pins=[];
  for(const marker of candidatePorts(display).values()){
    const hub=expand&&ports.get(marker.id)?.routes.size>1;
    const active=marker.id===port?.id;
    pins.push({xy:marker.xy,title:compact(marker.title),color:active?gold:mint,size:hub?5:4,major:hub,
      target:study?here({alternate:null}):hub?here({port:active?null:marker.id,...clear}):here({route:[...marker.routes][0]})});
  }
  const markers=held?inspected:research&&!selected?listed:!research&&!rows.length?d.stops:[];
  if((research||!rows.length)&&!study){
    if(markers.length)body+=sect(held?'Recorded endpoints':'Locations',markers.length)+markers.map(s=>row(dockURL(s),s.name,filtered&&counts.has(s.id)?counts.get(s.id)+' links':'')).join('');
    for(const s of markers){
      const n=counts.get(s.id)||0;
      pins.push({xy:xy(s),title:held||s===dock?compact(s.name):filtered&&!dock?compact(s.name)+' · '+n:'',
        color:held||filtered||s===dock?gold:muted,major:!!held||s===dock||filtered&&n>2,
        size:held||s===dock?6:filtered?Math.min(7,3.5+n*.55):3.5,muted:!!dock&&s!==dock,target:dockURL(s)});
    }
  }
  body+=text('Planning only. Confirm channel depth, access and clearance separately.');
  if(!pins.length&&!research)pins.push(cityPin(c));
  const focus=pins.map(p=>p.xy).concat(paths.flatMap(p=>p.path));
  const key=study?dot(mint,'First candidate')+dot(gold,'Second candidate'):held&&!pins.length?'No public endpoints · Path withheld':held||filtered?dot(gold,held?'Recorded location':'Recorded dock · held links'):research&&!selected?dot(muted,'Recorded location'):dot(mint,'Candidate link')+(shared.length?'<span><em></em>Shared terminal</span>':dot(muted,'Location'));
  return {body,service:!!(study||held||filtered||dock),paths,pins,focus:dock&&!selected?[xy(dock)]:focus.length?focus:[xy(c)],zoom:dock&&!selected?14:11,key};
}
async function cityView(c,q){
  const d=await get('data/'+encodeURIComponent(c.id)), group=markets.get(c.clusterId);
  const mode=q.get('view')||'network';
  let body=heading(group?[crumb(clusterURL(group),group.name)]:[],c.name,c.hub?'Proposed service network':c.region+' · Market study');
  body+='<div class="tabs">'+[['network','Network'],['expand','Expansion'],['research','Research']].map(([v,name])=>tab(url(cityURL(c),{view:v==='network'?null:v}),name,mode===v)).join('')+'</div>';
  const result=d.hub&&mode==='network'?service(c,d,q,body):await candidates(c,d,q,body,mode);
  if(d.summary&&typeof d.summary==='string')result.body+='<details><summary>Market brief</summary>'+text(d.summary)+'</details>';
  return {...result,title:mode==='network'&&c.hub==='dubai'&&!['line','stop','from','to'].some(k=>q.get(k))?closeUps.get(q.get('focus'))?.[0]||c.name:c.name};
}
const map=chart(navigate);
function navigate(to,replace=false){
  if(!to)return;
  const previous=location.pathname+location.search;
  panelOffsets.set(previous,$('side').scrollTop);
  if(panelOffsets.size>60)panelOffsets.delete(panelOffsets.keys().next().value);
  if(replace)history.replaceState({},'',to);
  else if(to!==location.pathname+location.search)history.pushState({},'',to);
  $('search').value='';closeSearch();$('search').blur();
  const retainPanel=new URL(to,location.origin).pathname===location.pathname&&document.body.classList.contains('expanded');
  document.body.classList.toggle('expanded',retainPanel);
  $('handle').setAttribute('aria-expanded',retainPanel);
  render();
}
async function render(){
  const id=++rev;
  try{
    if(!reg){
      reg=await get('places');cities=new Map(reg.cities.map(c=>[c.id,c]));markets=new Map(reg.clusters.map(c=>[c.id,c]));regions=new Map(reg.regions.map(c=>[c.id,c]));
    }
    const [,kind,k]=location.pathname.split('/'),key=decodeURIComponent(k||''),q=new URLSearchParams(location.search);
    const alias=new Map([['azerbaijan','azerbaijan-caspian'],['kazakhstan','kazakhstan-caspian']]);
    const city=cities.get(reg.aliases[key]||key)||cities.get(key.split('__')[0]),other=kind==='region'?regions.get(key):markets.get(key)||markets.get(alias.get(key));
    let view;
    if(kind==='city'&&city)view=await cityView(city,q);
    else if(['region','cluster'].includes(kind)&&other)view=await area(kind,other);
    else{view=home(q);if(kind)view.body=text('This place has no current map. Search by city or browse a region.')+view.body}
    if(id!==rev)return;
    $('side').innerHTML=view.body;$('side').scrollTop=0;$('key').innerHTML=view.key;
    $('mapTitle').textContent='Navier Atlas  /  '+view.title;document.title=view.title+' · Navier Atlas';
    const {pins,paths=[],focus=pins.map(p=>p.xy)}=view;
    map.show({...view,pins,paths,focus});
    const panel=$('side'),detail=panel.querySelector('.detail');
    const offset=panelOffsets.get(location.pathname+location.search);
    if(!detail&&offset!==undefined)panel.scrollTop=offset;
    else if(detail&&(panel.clientHeight<460||detail.getBoundingClientRect().bottom>panel.getBoundingClientRect().bottom)){
      const start=detail.getBoundingClientRect().top-panel.getBoundingClientRect().top;
      panel.scrollTop=Math.max(0,start-(q.get('from')||q.get('to')?(panel.clientHeight<460?98:133):12));
    }
  }catch(e){
    if(id!==rev)return;
    console.error(e);$('side').innerHTML='<div class="message">This view could not load. '+btn('/','Return to world','action')+'<button class="action" id="retry">Retry</button></div>';
    $('retry').onclick=render;
  }
}
function closeSearch(){searchRev++;$('matches').hidden=true;$('search').setAttribute('aria-expanded','false');$('search').removeAttribute('aria-activedescendant');active=-1}
const destination=p=>p.type==='city'?cityURL(p):p.type==='cluster'?clusterURL(p):p.type==='region'?regionURL(p):url('/city/'+p.cityId,p.station?{stop:p.id,season:p.seasonal?'on':null}:{view:'research',dock:p.id});
function results(list){
  hits=list;active=-1;
  $('matches').innerHTML=list.length?list.map((p,i)=>btn(destination(p),'<span>'+html(p.name)+'</span><small>'+html(p.type==='stop'?(cities.get(p.cityId)?.name||'Location')+(p.seasonal?' · Seasonal':''):p.type==='cluster'?'Area':p.type)+'</small>','option','id="match'+i+'" role="option"')).join(''):'<p class="note">No matching place</p>';
  $('matches').hidden=false;$('search').setAttribute('aria-expanded','true');
}
async function search(){
  const q=$('search').value.trim(),id=++searchRev;
  if(!q||!reg){closeSearch();return}
  results(searchPlaces(docks||reg,q));
  if(!docks&&q.length>=3){
    try{
      const extra=await get('docks');docks={...reg,stops:[...reg.stops,...extra]};
      if(id===searchRev&&active===-1)results(searchPlaces(docks,q));
    }catch{ /* The core index still resolves all regions, cities and service stops. */ }
  }
}
$('search').oninput=search;
$('search').onfocus=search;
$('search').onkeydown=e=>{
  if($('matches').hidden||!hits.length)return;
  if(e.key==='Enter'){e.preventDefault();navigate(destination(hits[Math.max(active,0)]));return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;
  for(const [i,item] of [...$('matches').children].entries())item.setAttribute('aria-selected',i===active);
  $('search').setAttribute('aria-activedescendant','match'+active);$('match'+active).scrollIntoView({block:'nearest'});
};
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-go]');
  if(target)navigate(target.dataset.go);else if(!e.target.closest('#lookup'))closeSearch();
});
$('side').onchange=e=>{
  const k=e.target.dataset.change;
  if(k)navigate(here({[k]:e.target.value,stop:null,line:null,route:null,dock:null,alternate:null,journey:null,focus:null}));
};
window.onpopstate=render;
$('handle').onclick=()=>$('handle').setAttribute('aria-expanded',document.body.classList.toggle('expanded'));
function present(){
  const on=document.body.classList.toggle('presentation');
  $('present').setAttribute('aria-pressed',on);$('mapTitle').hidden=!on;
  $('present').querySelector('span').textContent=on?'Exit':'Present';
}
$('present').onclick=present;
$('share').onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);$('toast').textContent='Link copied';$('toast').hidden=false;setTimeout(()=>$('toast').hidden=true,1800)}
  catch{window.prompt('Copy this view',location.href)}
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeSearch();if(document.body.classList.contains('presentation'))present()}
  if(e.key==='/'&&e.target.tagName!=='INPUT'){e.preventDefault();$('search').focus()}
});
render();
