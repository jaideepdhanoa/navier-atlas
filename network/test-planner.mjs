import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { makeNetwork, planTrip, coverage } from './planner.mjs';

const root = new URL('../employer-hub/hubs/', import.meta.url);
const readHub = id => JSON.parse(readFileSync(new URL(id + '/hub.json', root), 'utf8'));
const dubai = readHub('dubai');

test('Dubai uses the same eleven original segments for three service designs', () => {
  const initial = JSON.stringify(dubai);
  const current = makeNetwork(dubai);
  const transfer = makeNetwork(dubai, { design: 'transfer' });
  const through = makeNetwork(dubai, { design: 'through' });
  assert.deepEqual(coverage(current), { connected: 29, total: 45, direct: 15, one: 10, two: 4 });
  assert.deepEqual(coverage(transfer), { connected: 41, total: 45, direct: 15, one: 17, two: 9 });
  assert.deepEqual(coverage(through), { connected: 45, total: 45, direct: 19, one: 19, two: 7 });
  const segments = net => new Map(net.lines.flatMap(l => l.segments.map(s => [s.id, s])));
  assert.equal(segments(current).size, 11);
  assert.deepEqual(segments(current), segments(transfer));
  assert.deepEqual(segments(current), segments(through));
  assert.equal(through.lines.length, 5);
  assert.equal(JSON.stringify(dubai), initial);
  const example = net => planTrip(net, 'bluewaters', 'festival-city');
  assert.equal(example(current), null);
  assert.equal(example(transfer).minutes, 67);
  const trip = example(through);
  assert.equal(trip.minutes, 59);
  assert.equal(trip.transferMinutes, 8);
  assert.deepEqual(trip.legs.map(l => [l.lineId, l.from, l.to, l.minutes, l.segmentIds]), [
    ['MAR-1', 'bluewaters', 'al-seef', 39, ['dubai/MAR-1/0', 'dubai/MAR-1/1', 'dubai/XFR-1/0']],
    ['CRK-1', 'al-seef', 'festival-city', 12, ['dubai/CRK-1/0', 'dubai/CRK-1/1']],
  ]);
  // Reaching Marina–Creek sooner with both transfers spent is a dead end.
  assert.equal(planTrip(through, 'harbour', 'festival-city').minutes, 84);
  assert.equal(planTrip(through, 'festival-city', 'harbour').minutes, 84);
});

test('A missing or failed water path can only be schematic', () => {
  const input = readHub('dubai');
  const [first, second] = input.lines[0].segments;
  first.id = 'existing-id';
  first.water_path = [];
  second.routing.land_qa.qa_pass = false;
  const model = makeNetwork(input);
  const trip = planTrip(model, 'bluewaters', 'business-bay');
  assert.deepEqual(trip.legs[0].segmentIds, ['existing-id', 'dubai/MAR-1/1']);
  assert.equal(trip.schematic, true);
  assert.deepEqual(model.lines[0].segments[0].water_path, []);
  assert.equal(model.lines[0].segments[1].schematic, true);
  assert.equal(planTrip(model, 'unknown', 'bluewaters'), null);
  assert.equal(planTrip(model, 'bluewaters', 'bluewaters'), null);
});

test('Only active, public service segments are available. No invented connections', () => {
  const bay = readHub('bay-area');
  const first = makeNetwork(bay, { phase: 1 });
  const later = makeNetwork(bay, { phase: 2 });
  const outbound = n => planTrip(n, 'ferry-building', 'mission-bay').legs[0].segmentIds;
  assert.deepEqual(outbound(first), ['bay-area/BA-1/0']);
  assert.deepEqual(outbound(later), ['bay-area/BA-1/1', 'bay-area/BA-1/2']);
  const ny = readHub('new-york');
  assert.equal(planTrip(makeNetwork(ny), 'pier11', 'montauk'), null);
  assert.ok(planTrip(makeNetwork(ny, { seasonal: true }), 'pier11', 'montauk'));
  assert.equal(planTrip(makeNetwork(readHub('seattle')), 'meydenbauer', 'bell-harbor'), null);
  const input = readHub('dubai');
  input.lines[0].exec_only = true;
  input.stops.find(s => s.key === 'old-souq').exec_only = true;
  input.lines[2].segments[0].exec_only = true;
  const network = makeNetwork(input);
  assert.ok(!network.lines.some(l => l.id === 'MAR-1'));
  assert.ok(!network.stops.some(s => s.key === 'old-souq'));
  assert.ok(!network.lines.some(l => l.id === 'CRK-1'));
  assert.ok(!network.lines.some(l => l.segments.some(s => s.id === 'dubai/PLM-1/0')));
  assert.equal(planTrip(network, 'al-seef', 'festival-city'), null);
});

// Independent reference: travel any distance on ONE line, then allow one
// more ride from an interchange at a time. No stop+line search state.
function reference(network) {
  const size = network.stops.length;
  const index = new Map(network.stops.map((s, i) => [s.key, i]));
  const matrix = () => Array.from({ length: size }, () => Array(size).fill(Infinity));
  let best = matrix();
  for (const line of network.lines) {
    const row = matrix();
    for (const seg of line.segments) {
      const a = index.get(seg.from), b = index.get(seg.to);
      row[a][b] = row[b][a] = Math.min(row[a][b], seg.water_min);
    }
    for (let k = 0; k < size; k++) {
      for (let a = 0; a < size; a++) {
        if (!Number.isFinite(row[a][k])) continue;
        for (let b = 0; b < size; b++) {
          row[a][b] = Math.min(row[a][b], row[a][k] + row[k][b]);
          best[a][b] = Math.min(best[a][b], row[a][b]);
        }
      }
    }
  }
  const direct = best;
  for (let count = 1; count <= network.maxTransfers; count++) {
    const next = best.map(row => row.slice());
    for (let k = 0; k < size; k++) {
      if (!network.stops[k].hub) continue;
      for (let a = 0; a < size; a++) {
        for (let b = 0; b < size; b++) {
          next[a][b] = Math.min(next[a][b], best[a][k] + network.transferMinutes + direct[k][b]);
        }
      }
    }
    best = next;
  }
  return best;
}

test('Every terminal pair at every configured phase matches an independent solver', t => {
  const hubs = readdirSync(root, { withFileTypes: true }).filter(dir => dir.isDirectory());
  assert.ok(hubs.length >= 15);
  let pairs = 0;
  for (const { name } of hubs) {
    const hub = readHub(name);
    const designs = name === 'dubai' ? ['current', 'transfer', 'through'] : ['current'];
    for (const design of designs) {
      for (let phase = 1; phase <= hub.network.phase_labels.length; phase++) {
        const network = makeNetwork(hub, { phase, design, seasonal: true });
        const expected = reference(network);
        let connected = 0;
        for (const [i, from] of network.stops.entries()) {
          for (let j = i + 1; j < network.stops.length; j++) {
            const to = network.stops[j];
            const trip = planTrip(network, from.key, to.key);
            const detail = [name, design, phase, from.key, to.key].join(' ');
            assert.equal(trip?.minutes ?? Infinity, expected[i][j], detail);
            pairs++;
            if (!trip) continue;
            connected++;
            assert.equal(trip.legs.length, trip.transfers + 1);
            assert.equal(trip.minutes, trip.legs.reduce((n, l) => n + l.minutes, trip.transferMinutes));
            assert.equal(trip.legs[0].from, from.key);
            assert.equal(trip.legs.at(-1).to, to.key);
          }
        }
        assert.equal(coverage(network).connected, connected);
      }
    }
  }
  t.diagnostic(`${hubs.length} hub files, ${pairs} pair and phase checks`);
});

test('Bridge gaps stay out of continuous service coverage across all designs',async()=>{
  const {checkedHub}=await import('./attach.mjs');
  for(const [design,total,continuous] of [['current',29,26],['transfer',41,28],['through',45,28]]){
    const net=makeNetwork(checkedHub(dubai),{design});
    assert.equal(coverage(net).connected,total);
    assert.equal(coverage(net,{continuousOnly:true}).connected,continuous);
    const split=net.lines.flatMap(l=>l.segments).filter(s=>s.water_parts);
    assert.equal(split.length,2);
    for(const s of split){
      assert.deepEqual(s.water_path,[]);
      assert.equal(s.water_parts.length,2);
      assert.match(s.bridge_review,/Floating Bridge/);
    }
  }
});
