"""Supplement vector water with raw Dubai shoreline and hard structures.

Each snapshot stores exact OSM way vertices as delta-coded E7 integers, way
IDs and feature classes. No external requests during routing or verification.
The Palm bridge layer is a separate QA overlay. A bridge in plan view does
not establish clearance or prove the presence of land.

Inspect: python network/dubai_barriers.py
Rebuild from saved Overpass JSON: python network/dubai_barriers.py --import-raw coast.json bridges.json
Request fresh data for a reviewed refresh: python network/dubai_barriers.py --refresh
"""
import argparse
import hashlib
import json
from pathlib import Path

import shapely as sh

SNAPSHOT = Path(__file__).with_name("dubai-barriers.json")
ENDPOINT = "https://overpass-api.de/api/interpreter"
SOURCES = {
    "coast": '[out:json][timeout:25];(way["natural"="coastline"](24.96,54.99,25.355,55.385);'
             'way["man_made"~"^(breakwater|pier|groyne|quay)$"](24.96,54.99,25.355,55.385););out tags geom;',
    "bridges": '[out:json][timeout:25];(way["bridge"](25.075,55.085,25.14,55.18);'
               'way["man_made"="bridge"](25.075,55.085,25.14,55.18););out tags geom;',
}
# Keep the audit inside the queried boundary. Never close the coast through
# open water by connecting unmatched way endpoints.
BOUNDS = (54.99001, 24.96001, 55.38499, 25.35499)
SEA = (55.108, 25.175)
# Graphic widths are conservative planning assumptions for OSM centerlines.
# The caller independently insets water again. Filled structures retain
# their measured outlines. Values are half-widths in projected metres.
RADII = {"pier": 2.0, "quay": 2.0, "groyne": 3.0, "breakwater": 4.0, "bridge": 2.0}


def digest(rows):
    return hashlib.sha256(json.dumps(rows, separators=(",", ":")).encode()).hexdigest()


def encode(raw, name):
    ways = []
    for w in sorted(raw["elements"], key=lambda item: item["id"]):
        tags = w["tags"]
        coast = tags.get("natural") == "coastline"
        kind = "bridge" if name == "bridges" else tags.get("man_made", "")
        if name == "bridges":
            if tags.get("bridge") == "no":
                continue
            # Restrict to the Palm and harbour bridges. Dubai Water Canal
            # and inland bridges have distinct review requirements.
            if not any(55.100 <= p["lon"] <= 55.160 and 25.088 <= p["lat"] <= 25.141
                       for p in w["geometry"]):
                continue
        if not coast and kind not in RADII:
            raise ValueError("Unexpected feature class")
        xy = [(round(p["lon"] * 1e7), round(p["lat"] * 1e7)) for p in w["geometry"]]
        area = len(xy) > 3 and xy[0] == xy[-1] and tags.get("area") != "no"
        delta = []
        a = b = 0
        for x, y in xy:
            delta.extend((x-a, y-b))
            a, b = x, y
        ways.append([w["id"], int(coast), kind, int(area), delta])
    return {"query": SOURCES[name], "timestamp_osm_base": raw["osm3s"]["timestamp_osm_base"],
            "generator": raw["generator"], "count": len(ways), "sha256": digest(ways), "ways": ways}


def decoded(name, projection, source=SNAPSHOT):
    data = json.loads(source.read_text())[name]
    if (data["query"] != SOURCES[name] or data["count"] != len(data["ways"])
            or digest(data["ways"]) != data["sha256"]):
        raise ValueError("Inconsistent Dubai barrier evidence")
    for way_id, coast, kind, area, delta in data["ways"]:
        x = y = 0
        coords = []
        for dx, dy in zip(delta[::2], delta[1::2], strict=True):
            x += dx
            y += dy
            coords.append(projection.xy(x / 1e7, y / 1e7))
        if area and coords[0] != coords[-1]:
            raise ValueError(f"Open ring in structure {way_id}")
        yield way_id, coast, kind, area, coords


def extent(projection):
    return sh.box(*projection.xy(*BOUNDS[:2]), *projection.xy(*BOUNDS[2:]))


def structure(coords, kind, area):
    if area:
        poly = sh.Polygon(coords)
        if not poly.is_valid:
            poly = sh.make_valid(poly)
        return poly
    return sh.LineString(coords).buffer(RADII[kind], quad_segs=2)


def land_and_structures(projection, source=SNAPSHOT):
    """Reconstruct land from coastlines, then add independent obstacle ways."""
    coast, obstacles = [], []
    for _, on_coast, kind, area, coords in decoded("coast", projection, source):
        if on_coast:
            coast.append(sh.LineString(coords))
        if kind:
            obstacles.append(structure(coords, kind, area))
    box = extent(projection)
    merged = sh.line_merge(sh.MultiLineString(coast), directed=True)
    for line in sh.get_parts(merged):
        if not line.is_closed and any(box.contains(sh.Point(p)) for p in (line.coords[0], line.coords[-1])):
            raise ValueError("Unclosed Dubai shoreline inside study area")
    # Polygonize with the extent boundary. Require unique connected Gulf
    # water, preserving all island holes, moles and the canal shoreline.
    noded = sh.union_all([merged, box.exterior])
    parts = sh.get_parts(sh.polygonize(sh.get_parts(noded)))
    sea = [p for p in parts if p.contains(sh.Point(projection.xy(*SEA)))]
    if len(sea) != 1 or len(sea[0].interiors) < 200:
        raise ValueError("Incomplete coastline or missing Dubai islands")
    land = box.difference(sea[0])
    if not land.contains(sh.Point(projection.xy(55.117241, 25.130375))):
        raise ValueError("Atlantis land control failed")
    if not sea[0].contains(sh.Point(projection.xy(55.3102076, 25.2600179))):
        raise ValueError("Creek water control failed")
    return land, sh.union_all(obstacles).intersection(box)


def barriers(projection, source=SNAPSHOT):
    """Projected polygons. Subtract from mapped water before applying a setback."""
    return sh.union_all(land_and_structures(projection, source))


def palm_bridges(projection, source=SNAPSHOT):
    """Palm bridge screening overlay, separate from the land mask."""
    box = sh.box(*projection.xy(55.100, 25.088), *projection.xy(55.160, 25.141))
    return sh.union_all([structure(coords, kind, area)
                         for _, _, kind, area, coords in decoded("bridges", projection, source)]).intersection(box)


def main():
    import water
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--import-raw", nargs=2, type=Path)
    mode.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    source = SNAPSHOT
    if args.import_raw or args.refresh:
        payload = {"attribution": "© OpenStreetMap contributors, ODbL 1.0",
                   "license": "https://www.openstreetmap.org/copyright", "endpoint": ENDPOINT,
                   "encoding": "[way_id,coastline,structure,area,[lon,lat,dx,dy,...]] in 1e-7 degrees"}
        for i, (name, query) in enumerate(SOURCES.items()):
            if args.import_raw:
                raw = json.loads(args.import_raw[i].read_text())
            else:
                import requests
                response = requests.get(ENDPOINT, params={"data": query}, timeout=55,
                                        headers={"User-Agent": "NavierAtlas/1 (public coastline review)"})
                response.raise_for_status()
                raw = response.json()
            if raw.get("remark"):
                raise ValueError("Overpass returned a partial result")
            payload[name] = encode(raw, name)
        source = SNAPSHOT.with_suffix(".json.tmp")
        source.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":"))+"\n")
    proj = water.Projection(water.read_hub("dubai"))
    for label, geom in (("land and structures", barriers(proj, source)), ("Palm bridges", palm_bridges(proj, source))):
        if geom.is_empty or not geom.is_valid:
            raise ValueError("Invalid Dubai barrier geometry")
        print(label, len(sh.get_parts(geom)), "parts")
    if source != SNAPSHOT:
        source.replace(SNAPSHOT)


if __name__ == "__main__":
    main()
