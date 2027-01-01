// Basemap and product overlays have separate sources. Service paths are
// immutable after screening. Zero simplification on the GeoJSON source.
const el = id=>document.getElementById(id);
const fc=features=>({type:'FeatureCollection',features});
const feature=(type,coordinates,properties)=>({type:'Feature',geometry:{type,coordinates},properties});
const ocean='#0b3b53',land='#202a32',ink='#0c1720',mint='#77dfc4';
const base=(id,sourceLayer,type,paint,extra={})=>({id,source:'planet','source-layer':sourceLayer,type,paint,...extra});
const opacity=['case',['get','muted'],0.18,1];
const interp=(a,b,c,d)=>['interpolate',['linear'],['zoom'],a,b,c,d];
const sources={planet:{type:'vector',url:'https://tiles.openfreemap.org/planet'}};
for(const id of ['pins','paths'])sources[id]={type:'geojson',data:fc([]),tolerance:0,maxzoom:19};
const font=['Noto Sans Regular'];
const style={version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',sources,layers:[
  {id:'ground',type:'background',paint:{'background-color':land}},
  base('park','park','fill',{'fill-color':'#1b322f','fill-opacity':0.58},{minzoom:6}),
  base('roads','transportation','line',{'line-color':'#374651','line-width':interp(6,.25,15,1.8),'line-opacity':.55},{minzoom:7}),
  base('landmarks','building','fill',{'fill-color':'#2d3a42','fill-opacity':.62},{minzoom:13}),
  base('water','water','fill',{'fill-color':ocean}),
  base('shore','water','line',{'line-color':'#3b6171','line-width':interp(1,.3,10,1.1),'line-opacity':.8}),
  base('borders','boundary','line',{'line-color':'#607583','line-opacity':.44,'line-width':.8},{filter:['==','admin_level',2]}),
  {id:'halo',source:'paths',type:'line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':ink,'line-opacity':opacity,'line-width':['+',2.5,['get','width']]}},
  {id:'routes',source:'paths',type:'line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-width':['get','width'],'line-opacity':opacity}},
  {id:'transfer',type:'circle',source:'pins',filter:['==','major',true],paint:{'circle-color':ink,'circle-radius':['+',4,['get','size']],'circle-stroke-color':['get','color'],'circle-stroke-width':1.6,'circle-stroke-opacity':opacity,'circle-opacity':opacity}},
  {id:'point',type:'circle',source:'pins',paint:{'circle-color':['get','color'],'circle-radius':['get','size'],'circle-stroke-color':ink,'circle-stroke-width':1.4,'circle-opacity':opacity,'circle-stroke-opacity':opacity}},
  base('town','place','symbol',{'text-color':'#8da2ae','text-halo-color':land,'text-halo-width':1.2,'text-opacity':.7},{minzoom:4,filter:['in','class','country','city','town','suburb'], layout:{'text-field':['coalesce',['get','name:en'],['get','name']],'text-font':font,'text-size':11,'text-transform':'uppercase','text-letter-spacing':.12}}),
  {id:'names',type:'symbol',source:'pins',filter:['all',['!=','title',''],['==','muted',false]],layout:{
    'text-font':['Noto Sans Bold'],'text-size':interp(7,11,11,13),'text-field':['get','title'],'text-max-width':12,'text-line-height':1.13,
    'text-variable-anchor':['top','bottom','left','right','top-right','top-left','bottom-right','bottom-left'],
    'text-radial-offset':1.3,'text-padding':4,'text-justify':'auto','symbol-sort-key':['get','priority']
  },paint:{'text-color':'#f4faf9','text-halo-color':'#0e1b24','text-halo-width':2}}
]};
const merc=([x,y])=>[x,-180/Math.PI*Math.asinh(Math.tan(y*Math.PI/180))];
function bounds(coords){
  const xy=coords.length?coords:[[-167,-52],[178,68]];
  const vals=xy.map(p=>p[0]);
  let west=Math.min(...vals),east=Math.max(...vals);
  const xs=vals.map(x=>x<0?x+360:x);
  if(east-west>180&&Math.max(...xs)-Math.min(...xs)<east-west-10){
    west=Math.min(...xs);east=Math.max(...xs);
  }
  const ys=xy.map(p=>p[1]);
  return [[west,Math.min(...ys)],[east,Math.max(...ys)]];
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function chart(pick){
  let map,ready=false,last,waiting=true;
  // Place station labels in screen space so both the marker and name remain
  // visible inside narrow viewports and outside the key and zoom controls.
  const labelPane=document.createElement('div');
  labelPane.id='mapLabels';
  el('map').after(labelPane);
  function placeLabels(){
    labelPane.replaceChildren();
    if(!ready||!last?.service)return;
    const frame=labelPane.getBoundingClientRect(),w=frame.width,h=frame.height;
    const blocked=[];
    for(const selector of ['#mapTools','#mapTitle','#key','.sources']){
      const b=document.querySelector(selector).getBoundingClientRect();
      if(b.width)blocked.push([b.left-frame.left,b.top-frame.top,b.right-frame.left,b.bottom-frame.top]);
    }
    const labels=[];
    for(const pin of last.pins){
      const {x,y}=map.project(pin.xy),r=pin.major?12:8;
      if(x<0||y<0||x>w||y>h)continue;
      blocked.push([x-r,y-r,x+r,y+r]);
      if(pin.muted||!pin.title)continue;
      const button=document.createElement('button');
      button.textContent=pin.title;
      button.onclick=()=>pick(pin.target);
      labelPane.append(button);
      labels.push({x,y,r,pin,button});
    }
    const ranked=labels.sort((a,b)=>b.pin.size-a.pin.size);
    for(const item of ranked){item.width=item.button.offsetWidth;item.height=item.button.offsetHeight}
    for(const {x,y,r,button,width,height} of ranked){
      let placed=false;
      for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1]]){
        const left=Math.round(x-width/2+dx*(width/2+r+4)),top=Math.round(y-height/2+dy*(height/2+r+4));
        const end=left+width,bottom=top+height;
        if(left<6||top<6||end>w-6||bottom>h-6)continue;
        if(blocked.some(([a,b,c,d])=>left<c+2&&end>a-2&&top<d+2&&bottom>b-2))continue;
        blocked.push([left,top,end,bottom]);
        button.style.transform='translate('+left+'px,'+top+'px)';
        placed=true;
        break;
      }
      if(!placed)button.remove();
    }
  }
  function fit(){
    if(!last)return;
    if(!map){backup();return}
    const {focus,world,zoom}=last;
    const target=world?[[-172,-54],[177,70]]:bounds(focus);
    const w=el('stage').clientWidth,h=el('stage').clientHeight;
    if(!w||!h)return;
    const pad=Math.max(12,Math.min(76,Math.round((world?.07:.155)*Math.min(w,h))));
    const bottom=Math.min(h*.3,pad+(world?12:46));
    map.stop();map.resize();
    if(map.getRenderWorldCopies()===!!world)map.setRenderWorldCopies(!world);
    map.fitBounds(target,{padding:{top:pad,bottom,left:pad,right:pad+(w<600&&!world?12:0)},duration:0,maxZoom:zoom||12.8});
    placeLabels();
  }
  // Accessible fallback when WebGL is unavailable. Show only actual paths.
  function backup(){
    if(!last)return;
    const {pins,paths,focus,world}=last;
    const canvas=el('backup');canvas.hidden=false;
    const [a,b]=(world?[[-179,-54],[179,75]]:bounds(focus)).map(merc);
    const scale=Math.min(864/Math.max(b[0]-a[0],.003),492/Math.max(a[1]-b[1],.003));
    const proj=coord=>{
      let [x,y]=merc(coord);if(x<a[0]-180)x+=360;
      return [480+(x-(a[0]+b[0])/2)*scale,282+(y-(a[1]+b[1])/2)*scale];
    };
    const used=[];
    const content=paths.map(p=>'<polyline points="'+p.path.map(proj).join(' ')+'" stroke="'+p.color+'" fill="none" stroke-width="'+p.width+'" opacity="'+(p.muted?.2:1)+'"/>').join('')
      +pins.map(p=>{
        const [x,y]=proj(p.xy), word=p.title&&x>20&&x<935&&y>20&&y<535&&!p.muted&&!used.some(([u,v])=>Math.abs(x-u)<154&&Math.abs(y-v)<30);
        if(word)used.push([x,y]);
        return '<g transform="translate('+x+' '+y+')" opacity="'+(p.muted?.25:1)+'"><circle r="'+p.size+'" fill="'+p.color+'"/>'+(word?'<text y="-13" text-anchor="middle" fill="white" font-size="15">'+esc(p.title)+'</text>':'')+'</g>';
      }).join('');
    canvas.innerHTML='<svg viewBox="0 0 960 570">'+content+'</svg><p>Location diagram · Basemap unavailable</p>';
    el('mapTools').hidden=true;
  }
  function paint(){
    if(!last)return;
    if(!map){backup();return}
    el('map').dataset.idle='false';
    if(ready){
      map.getSource('pins').setData(fc(last.pins.map((p,i)=>feature('Point',p.xy,{title:last.service?'':p.title||'',size:p.size||5,major:!!p.major,color:p.color||mint,muted:!!p.muted,priority:p.major?0:1,i}))));
      map.getSource('paths').setData(fc(last.paths.map((p,i)=>feature('LineString',p.path,{color:p.color,width:p.width,muted:!!p.muted,i}))));
    }
    fit();
  }
  try{
    const gl=window.maplibregl;
    if(!gl||gl.supported?.()===false)throw Error('Map component unavailable');
    map=new gl.Map({container:'map',style,center:[8,19],minZoom:-2,zoom:1,attributionControl:false,dragRotate:false,
      renderWorldCopies:true,fadeDuration:100,antialias:true});
    map.touchZoomRotate.disableRotation();
    const hit=e=>map.queryRenderedFeatures([[e.point.x-6,e.point.y-6],[e.point.x+6,e.point.y+6]],{layers:['names','point','routes']})[0];
    map.on('movestart',()=>labelPane.replaceChildren());
    map.on('moveend',placeLabels);
    map.on('idle',()=>{if(ready&&!waiting)el('map').dataset.idle='true'});
    map.once('style.load',()=>{
      ready=true; paint();
      map.on('click',e=>{
        const f=hit(e);
        if(f){const p=(f.source==='pins'?last.pins:last.paths)[f.properties.i];if(p?.target)pick(p.target)}
      });
      map.on('mousemove',e=>{map.getCanvas().style.cursor=hit(e)?'pointer':''});
    });
    map.on('sourcedata',e=>{if(e.sourceId==='planet'&&e.tile){waiting=false;el('map').dataset.tiles='loaded';el('notice').hidden=true}});
    setTimeout(()=>{if(waiting&&map){el('notice').hidden=false;el('notice').textContent='Still loading the basemap…'}},8000);
  }catch{map=null}
  el('fit').onclick=fit;
  el('plus').onclick=()=>map?.zoomIn();
  el('minus').onclick=()=>map?.zoomOut();
  let t;new ResizeObserver(()=>{clearTimeout(t);t=setTimeout(fit,70)}).observe(el('stage'));
  return {show(data){last=data;paint()},fit};
}
