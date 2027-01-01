// Build only. All six rows must still identify the same directed pair of
// source controls. Neither the control IDs nor their raw locations are copied
// into the browser to establish an alternative.
const atlantis = ['bp-55aa98c7fb', 55.117241, 25.130375];
const harbour = ['bp-1982dfd974', 55.128935, 25.093374];
const world = ['bp-8c7fcc1977', 55.18, 25.23];
const venice = ['bp-d38428849b', 55.160115, 25.225728];
const canal = ['bp-f3f4b807f2', 55.233398, 25.197992];
const hotel = ['bp-e0cdbd4e7b', 55.232811, 25.210199];
const controls = new Map([
  ['rn-842804312dbf', [atlantis, world]],
  ['rn-c6db0ce8b6a6', [harbour, atlantis]],
  ['rn-f4c2f161324c', [harbour, world]],
  ['rn-6f36bd0bce18', [venice, hotel]],
  ['rn-b18d1de8318e', [venice, canal]],
  ['rn-d2220802b7d1', [canal, hotel]],
]);

export function approvedAlternativeSource(p, geometry) {
  const pair = controls.get(p?.id);
  const line = geometry?.coordinates;
  if (!pair || geometry?.type !== 'LineString' || !Array.isArray(line) || line.length < 2) return false;
  return pair.every(([key, lng, lat], i) => {
    const side = i ? 'to' : 'from';
    const point = line.at(i ? -1 : 0);
    return p[side] === key && p[side + '_node'] === key &&
      Array.isArray(point) && point.length === 2 && point[0] === lng && point[1] === lat;
  });
}
