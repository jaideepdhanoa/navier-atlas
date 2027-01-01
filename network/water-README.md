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
2. Decode the water layer at zoom 14 for Dubai, zoom 12 for Abu Dhabi and zoom 11 elsewhere. Use the same projected coordinate system as the map, scaled to approximate local metres at the hub. Clip away tile overlap, combine the polygons and retain islands. Exclude intermittent water, ponds and swimming pools.
3. Use a nominal 10 m inward buffer outside the separately reviewed Dubai strip and retain major water bodies of at least 0.5 km², or the largest body if all are smaller. The buffer is a display preference. Its size and tile generalization can exclude narrow valid passages.
4. Where the source pin is wrong and there is a matching named ferry terminal, record a separate correction keyed to that original pin. Recheck the exact name, class, feature ID and position against the zoom 14 POI tile. The five matched terminal corrections cover Al Seef, Treasure Island, Edgewater, Port Imperial and Paulus Hook. They leave the sealed data unchanged.
5. Choose the nearest water approach within 250 m of the terminal position. Keep the offsets in `snap_m`, measured after any named correction. Use that approach consistently at every transfer. Leave the segment schematic if the approach exceeds the limit or the selected waters do not connect.
6. For obstructed legs, use constrained Delaunay triangulation and Dijkstra search across shared edges. A funnel finds the shortest path within the chosen sequence of triangles. Every shortcut must stay in the inset polygon with 5 cm of numerical tolerance. Verify the entire simplified line again after rounding to seven decimal places. The final check requires strict containment in the original mapped water.
7. A held record has a reason and an empty path. Render the released line exactly, with no coordinate smoothing, automatic gap filling or lines from the original pins. The hash fields cover raw hub bytes, source water tiles in deterministic order and compact JSON pairs of integer coordinates scaled by 10⁷.

`distance_nm` measures the final geographic line. Published service timing remains an independent model assumption. This check supports an illustrative network map. It cannot establish depth, vessel clearance, speed limits, landing access, permissions or operational feasibility.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL, supplied by [OpenFreeMap](https://openfreemap.org/) using the [OpenMapTiles](https://openmaptiles.org/) schema.


## Second shoreline check

Dubai uses 95 zoom-14 tiles, minus the [OSM shoreline, coastal structures and Palm bridges](dubai-barriers.json). The bridge layer is tested separately because it describes crossings above the water. The routing code targets a 32 m setback, then tests the complete rounded line against a 28 m minimum. These are illustration criteria. Structural widths and conservative route guides are documented in [dubai_barriers.py](dubai_barriers.py) and [dubai.py](dubai.py). The West Crescent crossing is marked for separate clearance review. See the [before and after review](../docs/ATLAS-SHORELINE-REVIEW.md).

Four additional legs at Lulu Island and Al Qawasim use provisional modelled pier locations. They must carry a visible warning wherever displayed. The two reviewed alternatives and their source displacements are versioned in [uae-approaches.json](uae-approaches.json). The 250 m routine approach limit still applies to water access from the proposed pier. A separate labelled location change must never be treated as a short automatic snap.

The other service corrections are in [refined.json](refined.json). Rebuild with the original source version. The raw OSM split-polygon product treats inland water as land. The checks subtract only the explicit reviewed inland polygons within each corridor, then require the original pinned water coverage. New shoreline conflicts stop the replay.

For the public candidates, `preliminary.mjs` emits versioned proposals. The final gate in `screen.mjs` checks the proposal hash, applies the independent mask and accepts replacements only with matching evidence. Dubai decisions take priority even if the first mask passed. A rejected result never falls back to a straight line. The separate 70 terminal trims and 79 detours use both GSHHS and OSM. Detours stay within a 300 m corridor with endpoints no more than 100 m from the source. They have no inherited economic record. These checks do not imply detailed pier or bridge coverage outside the reviewed areas.

### Terminal and bridge review

After the original coast and UAE adjustments, apply [named terminal evidence](service_recovery.py) and [harbor structures](service_structures.py) in order. Both replays require the original inputs and reject a changed terminal, water source or path. The first restores 13 records, all with provisional approaches. The second changes 21 paths around mapped piers, groynes and breakwaters. Its Boston input includes three outputs from the earlier coast review. The 10 m path search inset does not apply to the entire approach at an existing shared terminal. The closest observed clearance was 0.49 m beside a Seattle pier. This is a model limitation.

[Dubai recovery](dubai_recovery.py) supplements the original Palm rules with [OSM bridge and terminal features](dubai_recovery.osm.json). For the two floating spans the geometry file retains the full model for comparison. Published services supply only separate checked pieces. Every route consumer must preserve that break. A planner can count possible links in the model, but must report continuous map coverage separately.

### Replay

Use the [split WGS84 land polygons](https://osmdata.openstreetmap.de/data/land-polygons.html) dated 30 December 2026, 13:00 UTC. The archive SHA-256 is `f5fb2fd5b76f5aae35a413847a3a6ed953b9d98b94e6b9efc78946b3f784f43b`. Keep the matching .shp, .shx and .dbf together. `coastal.json` specifies the file digests. A different download is a new review. Do not replace the hashes without replaying and reviewing the changed paths. Keep downloads outside the repository.

```sh
export NAV_COAST_SHP=/path/to/land-polygons-split-4326/land_polygons.shp
python -B network/dubai_barriers.py
python -B network/water.py --check --offline
python -B network/refine.py --check --offline
python -B network/uae_approaches.py --check --offline
python -B network/service_recovery.py --check --offline
python -B network/service_structures.py --check --offline
python -B network/coastal.py "$NAV_COAST_SHP" --check
python -B network/shore_trim.py "$NAV_COAST_SHP" --check
python -B network/coast_detours.py "$NAV_COAST_SHP" --check
python -B network/dubai_links.py --check --offline
python -B network/dubai_recovery.py --check --offline --land "$NAV_COAST_SHP"
NAV_WATER_TEST_TILES=1 python -B -m unittest discover -s network -p 'test_*.py'
```

The committed snapshots allow a normal offline build. An optional `dubai_barriers.py --refresh` obtains current Overpass data. Refreshing requires rechecking bridge openings and regenerating all affected evidence. The independently reviewed inland snapshots and their exact source element IDs, clips and original terminal records remain separate from the sealed inventory.

© OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright). The OSM-derived mapping datasets in this directory retain that license.
