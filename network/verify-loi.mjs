// Offline regression check for the actual compiled employer draft and payload.
// Only the pure handlers run. The context has no browser, network or recipients.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {runInNewContext} from 'node:vm';

const employers=resolve(process.argv[2]||'_dist','employers');
let checks=0;
for(const entry of readdirSync(employers,{withFileTypes:true})){
  if(!entry.isDirectory())continue;
  const read=name=>readFileSync(join(employers,entry.name,name),'utf8');
  const src=read('hub.js');
  const h=JSON.parse(read('hub-data.js').split('window.EMPLOYER_HUB_DATA = ')[1].trim().slice(0,-1));
  function section(first,last){
    const a=src.indexOf(first), b=src.indexOf(last,a);
    assert(a>=0&&b>a,'Review the compiled handler boundaries for '+entry.name);
    return src.slice(a,b);
  }
  const handlers=section('  function captureTripSnapshot','  function removeTripMapLayers')+
    section('  function buildLoiPayload',"  document.getElementById('loi-form')?.addEventListener");
  const nodes=Object.fromEntries(h.stops.map(s=>[s.key,s]));
  const ctx={market:{},contact:'',window:{location:{},__HUB_CALC__:{net_incremental:8123,per_rider:381,S:71}},
    HUB_ID:h.id,DATA:{},flavor:'A',flavorLabel:k=>k,money:String,nodesByKey:nodes,lines:h.lines,
    lastTripSnapshot:null,activeTrip:{path:{timingPending:true}}};
  runInNewContext(handlers,ctx);
  for(const line of h.lines)for(const seg of line.segments){
    if(!(seg.distance_review||seg.water_parts||seg.terminal_review||seg.schematic))continue;
    const trip={timingPending:true,from:seg.from,to:seg.to,fromLabel:nodes[seg.from].label,
      toLabel:nodes[seg.to].label,totalNavier:14,transfers:0};
    ctx.captureTripSnapshot(trip,57);
    const fields=new Map([['line',line.id],['stop',seg.to]]);
    const payload=ctx.buildLoiPayload(fields);
    assert.equal(payload.tripTo,seg.to);
    assert.equal(payload.tripFrom,seg.from);
    assert.match(payload.tripSummary,/Timing under review/);
    for(const f of ['tripNavierMin','tripDriveMin','netIncremental','perRider','seats'])
      assert.equal(payload[f],'',seg.id+' '+f);
    ctx.openMailtoFallback(payload);
    const draft=decodeURIComponent(ctx.window.location.href);
    assert(!draft.includes('8123')&&!draft.includes('~14 min')&&draft.includes('pending route review'));
    assert(!line.calculator_preset);
    checks++;
  }
  ctx.activeTrip=null;
  ctx.captureTripSnapshot(null);
  const normal=ctx.buildLoiPayload(new Map());
  assert.equal(normal.netIncremental,'8123');
}
assert(checks>0,'No pending employer journeys were tested');
console.log('Offline pending-trip payload and draft checks',checks);
