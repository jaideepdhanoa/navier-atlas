import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkedHub } from './attach.mjs';
import { makeNetwork, planTrip, coverage } from './planner.mjs';

const hub = id => checkedHub(JSON.parse(readFileSync(
  new URL('../employer-hub/hubs/' + id + '/hub.json', import.meta.url), 'utf8'
)));
const dubai = hub('dubai');
const current = makeNetwork(dubai);
const continuous = { continuousOnly: true };

test('Business Bay to Mina Rashid can avoid the Floating Bridge gap with two transfers', () => {
  const from = 'business-bay', to = 'mina-rashid';
  const proposal = planTrip(current, from, to);
  assert.deepEqual(proposal.legs.map(l => l.segmentIds), [['dubai/XFR-1/0', 'dubai/XFR-1/1']]);
  const trip = planTrip(current, from, to, continuous);
  assert.equal(trip.transfers, 2);
  assert.deepEqual(trip.legs.map(l => [l.lineId, l.from, l.to]), [
    ['MAR-1', from, 'bluewaters'],
    ['PLM-1', 'bluewaters', 'atlantis'],
    ['SIG-1', 'atlantis', to],
  ]);
  assert.ok(trip.minutes > proposal.minutes);
  assert.equal(planTrip(current, to, from, continuous).minutes, trip.minutes);
  assert.deepEqual(planTrip(current, from, to), proposal);
  assert.deepEqual(planTrip(current, from, to, { continuousOnly: false }), proposal);
});

test('The three current Dubai pairs that require a gap have no continuous route', () => {
  for (const [a, b] of [
    ['al-seef', 'business-bay'],
    ['al-seef', 'festival-city'],
    ['festival-city', 'old-souq'],
  ]) {
    assert.ok(planTrip(current, a, b));
    assert.equal(planTrip(current, a, b, continuous), null);
    assert.equal(planTrip(current, b, a, continuous), null);
  }
});

test('Continuous journeys and coverage agree for every pair in all Dubai designs', () => {
  for (const [design, modelled, connected] of [
    ['current', 29, 26], ['transfer', 41, 28], ['through', 45, 28],
  ]) {
    const net = makeNetwork(dubai, { design });
    assert.equal(coverage(net).connected, modelled);
    assert.equal(coverage(net, continuous).connected, connected);
    const permitted = new Set(net.lines.flatMap(l => l.segments
      .filter(s => !s.schematic && !s.water_parts && s.water_path.length >= 2).map(s => s.id)));
    let count = 0;
    for (const [i, a] of net.stops.entries()) {
      for (const b of net.stops.slice(i + 1)) {
        const trip = planTrip(net, a.key, b.key, continuous);
        if (!trip) continue;
        count++;
        assert.ok(trip.transfers <= net.maxTransfers);
        for (const leg of trip.legs) {
          assert.ok(leg.segmentIds.every(id => permitted.has(id)));
        }
      }
    }
    assert.equal(count, connected);
  }
});

test('Continuous mode excludes schematic-only legs without hiding the proposal', () => {
  const network = makeNetwork(hub('ras-al-khaimah'));
  const leg = network.lines.flatMap(l => l.segments).find(s => s.schematic);
  assert.ok(leg);
  assert.ok(planTrip(network, leg.from, leg.to).schematic);
  assert.equal(planTrip(network, leg.from, leg.to, continuous), null);
});
