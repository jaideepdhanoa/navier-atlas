# Hub water paths

The browser reads the approved display paths from `water.json` through `attach.mjs`. A routine application build requires neither a geographic service nor new downloads. The Python process only runs when refreshing geometry or reproducing an audit.

## Rebuild

Run from the repository root with Python 3.12 and the locked package versions.

```sh
python -m pip install -r network/requirements.txt
python network/water.py --hubs dubai --out /tmp/dubai-water.json
python network/water.py
python network/water.py --check --offline
NAV_WATER_TEST_TILES=1 python -m unittest network.test_water
```

The first run retrieves the water polygons and named ferry terminal features from [OpenFreeMap](https://openfreemap.org/) release `20261227_080001_pt`. The local cache defaults to `/tmp/nav-water-tiles`. Set `NAV_WATER_CACHE` to a durable location to reproduce a release if the upstream snapshot expires. `--offline` requires every needed tile in that cache. Missing downloads abort the refresh before replacing the prior file.

`--hubs` accepts one or more hub IDs and retains other hubs already in the selected output file. `--check` rebuilds selected records and compares all fields. The inventory and synthetic tests also run offline without cached tiles when `NAV_WATER_TEST_TILES` is unset.

## How a line earns a place on the geographic map

1. Read the exact ordered segment and stop IDs in each employer hub. The key is `hub ID/line ID/zero-based segment index`. Existing route polylines play no part in solving the path.
2. Decode the water layer at zoom 12 for Dubai and Abu Dhabi and zoom 11 elsewhere. Use the same projected coordinate system as the map, scaled to approximate local metres at the hub. Clip away tile overlap, combine the polygons and retain islands. Exclude intermittent water, ponds and swimming pools.
3. Use a nominal 10 m inward buffer and retain major water bodies of at least 0.5 km², or the largest body if all are smaller. The buffer is a display preference. Its size and tile generalization can exclude narrow valid passages.
4. Where the source pin is wrong and there is a matching named ferry terminal, record a separate correction keyed to that original pin. Recheck the exact name, class, feature ID and position against the zoom 14 POI tile. The five current corrections cover Al Seef, Treasure Island, Edgewater, Port Imperial and Paulus Hook. They leave the sealed data unchanged.
5. Choose the nearest water approach within 250 m of the terminal position. Keep the offsets in `snap_m`, measured after any named correction. Use that approach consistently at every transfer. Leave the segment schematic if the approach exceeds the limit or the selected waters do not connect.
6. For obstructed legs, use constrained Delaunay triangulation and Dijkstra search across shared edges. A funnel finds the shortest path within the chosen sequence of triangles. Every shortcut must stay in the inset polygon with 5 cm of numerical tolerance. Verify the entire simplified line again after rounding to seven decimal places. The final check requires strict containment in the original mapped water.
7. A held record has a reason and an empty path. Render the released line exactly, with no coordinate smoothing, automatic gap filling or lines from the original pins. The hash fields cover raw hub bytes, source water tiles in deterministic order and compact JSON pairs of integer coordinates scaled by 10⁷.

`distance_nm` measures the final geographic line. Published service timing remains an independent model assumption. This check supports an illustrative network map. It cannot establish depth, vessel clearance, speed limits, landing access, permissions or operational feasibility.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL, supplied by [OpenFreeMap](https://openfreemap.org/) using the [OpenMapTiles](https://openmaptiles.org/) schema.
