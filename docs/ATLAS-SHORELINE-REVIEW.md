# Dubai shoreline review

31 December 2026 · baseline [fb29317](https://github.com/jaideepdhanoa/navier-atlas/commit/fb29317b04399ee839ecbb7c92fca4e3c1a737be) · [resumable plan](ATLAS-NETWORK-PLAN.md)

[Open the Palm](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=palm) · [World Islands](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=world) · [Creek](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=creek) · [All Dubai](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae) · [Expansion](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=expand)

![The previous expansion route crosses the Palm. The previous through route passes under the trunk. The revised routes use open water and the western bridge opening.](ATLAS-PALM-REVIEW.svg)

The previous preview used two different route sources. Its simplified water layer missed small structures and narrow land features. Testing against that same layer had overstated confidence. The red sections at left show the old expansion geometry on land. The amber line in the middle shows a service leg that went through a channel at the trunk. The revised view on the right shows the through leg in mint and the Atlantis approach in blue.

| Layer | What the second test found | What the new preview draws |
| --- | --- | --- |
| Six service lines, 11 legs | Nine legs touched mapped structures. Three routed through the Palm trunk bridge complex. Every leg came within 8 m of land. | All 11 legs re-solved. No mapped land or pier crossings and no Palm trunk passage. Two lines stop short of Floating Bridge. |
| 47 previously drawn Dubai candidates | 41 crossed land, 40 touched structures and all 47 had at least one conflict. These counts overlap. | 16 revised paths. The other 31 remain in Research with a reason. |
| Eight more candidates overlapping the audit area | Six Dubai links were assigned to other emirates. Two are in Sharjah. | All eight held. The Dubai tab now accounts for 53 previously drawn local candidates, 16 drawn and 37 held. |
| Four scoped UAE partner pages | 30 distinct links collectively crossed land more than 200 m away from an endpoint. | The pages share the 16 checked paths. Atlantis and the Jumeirah Bay Island approach need bridge review. |

Distances on land across the old 47 add to **78.55 km**. The sum counts common stretches on multiple links. Dubai Harbour Marina to Palm Jumeirah Marina West accounted for 4.24 km and is held. Dubai Harbour Cruise Terminal to Atlantis accounted for 3.12 km. The latter now uses the same water approach as the service network.

[Filter the four Mina Rashid links](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=expand&port=55.2859486%2C25.2772438). The Expansion view combines exact shared approaches into one marker. Nearby berths keep separate pins.

## Bridge and terminal follow-up

[Inspect Floating Bridge](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=bridge) · [Inspect the 37 remaining holds](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&review=coast)

The wider check uses 1,104 mapped bridge ways. The Old Souq to Festival City and Business Bay to Al Seef legs both encounter Floating Bridge. The renderer removes a 299.85 m section from each, with about 122 m or more between each drawn end and the modelled floating structures. The endpoints do not establish a usable passage. Each renderer receives separate polylines. The service model still includes the original connection.

Three candidate paths now use provisional approaches. The Ghubaiba records match a ferry terminal and pier. The third uses the end of an unnamed pier by the resort, pending confirmation. The complete revised paths avoid the coastal and bridge masks. Each endpoint is within 100 m of both its original and previously trimmed location.

| Link | Mapped nmi | Horizontal shore or structure offset | Shift from original endpoints |
| --- | ---: | ---: | ---: |
| Al Fahidi to Al Ghubaiba | 0.54 | 31.4 m | 48.0 m and 69.9 m |
| Al Ghubaiba to Baniyas | 1.14 | 29.6 m | 70.4 m and 29.0 m |
| Côte d’Azur to Anantara World Islands | 3.34 | 28.5 m | 86.7 m and 27.6 m |

Of 37 local holds, 29 lack a nearby verified approach, four need review at the Palm bridges, one meets Infinity Bridge and three require distance review. The coastal filter shows 21 distinct public endpoints. Nine records have no public endpoint pins. Missing pins stay missing.

## Remaining constraints

- **West Crescent bridge.** Only the three Atlantis service legs and their one matching candidate pass under the western road span at 25.101834° N, 55.114° E ([OSM way 87202045](https://www.openstreetmap.org/way/87202045)). The map shows the opening. Air draft, tide, depth, landing access, speed limits and permissions remain unverified. Other crossings of bridges along the Creek or Canal also require operational review.
- **Through journeys.** Three service legs travel around the seaward edge of the crescent. The Mina Rashid service stays east of the World breakwater. Island-bound services enter from the south. Multiple services that share the same vertices share one display path until selected.
- **Timings and fares.** The solver uses the original model minutes internally. Timing is withheld on split or missing paths, provisional terminals and legs that change by over 25% from the model. For example, the Atlantis to Mina Rashid path increases from 15.19 to 20.29 nautical miles. Recompute the operating model before quoting times, fares or vessel needs. No remapped candidate inherits a fare.
- **Other UAE markets.** Four additional modelled legs share provisional piers at Lulu Island and Al Qawasim Corniche. The suggested piers are 1.71 km and 1.26 km from the respective source pins. These changes are labelled and preserve the source data. Confirm berth identity before using either commercially. Al Marjan remains held.

## All service legs

Distances are nautical miles along the full modelled path before the two display gaps. The last numeric column is the smaller horizontal distance to mapped land or a mapped structure in a separate UTM check. It is not the vertical clearance under a bridge. Each old contact count is a count of distinct mapped structures, including centerlines.

| Service leg | Previous nmi | Revised nmi | Old contacts | Revised nearest feature, m | Change |
| --- | ---: | ---: | ---: | ---: | --- |
| Bluewaters → Dubai Canal | 10.52 | 12.63 | 5 | 30.4 | Offshore bypass |
| Dubai Canal → Business Bay | 1.79 | 1.82 | 1 | 30.4 | Dubai Water Canal bridges unverified |
| Al Seef → Dubai Old Souq | 0.96 | 0.96 | 4 | 29.9 | Bank and pier offsets |
| Dubai Old Souq → Festival City | 4.06 | 4.06 | 3 | 31.5 | Floating Bridge gap |
| Dubai Harbour → Atlantis | 2.65 | 2.73 | 0 | 32.1 | West bridge |
| Atlantis → Bluewaters | 3.43 | 3.50 | 1 | 31.6 | West bridge |
| Bluewaters → The World Islands | 10.67 | 13.54 | 4 | 29.6 | Offshore bypass |
| The World Islands → Dubai Harbour | 9.65 | 13.25 | 2 | 29.6 | Offshore bypass |
| Atlantis → Mina Rashid | 15.19 | 20.29 | 0 | 30.3 | West bridge |
| Business Bay → Al Seef | 8.66 | 8.75 | 11 | 30.6 | Floating Bridge gap |
| Mina Rashid → Al Seef | 4.66 | 4.74 | 3 | 29.9 | Infinity Bridge and entrance spans unverified |

## All 47 original Dubai expansion links

Each route opens its current record. The old land column measures total intersected length, excluding bridge decks. A zero can still have pier contacts. Shortened names retain the original endpoints. The audit uses full lines including approaches.

| Previous link | Old land, m | Old structure contacts | Outcome |
| --- | ---: | ---: | --- |
| [Dubai Harbour Marina → Palm Jumeirah Marina West](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-42aa1791bb60) | 4,240.9 | 2 | No nearby checked water approach |
| [Dubai Harbour Cruise Terminal → Mina Rashid Cruise Terminal](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-a50e709072a9) | 4,126.2 | 1 | Revised · 19.06 nmi |
| [Mina Rashid Cruise Terminal → Bluewaters Ferry Station](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-7617fc7640c4) | 3,455.6 | 3 | Revised · 19.35 nmi |
| [The World Islands → Bluewaters Marina](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-fb4ca86ddc17) | 3,383.5 | 1 | No nearby checked water approach |
| [Bulgari Yacht Club & Marina → Bluewaters Marina](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-a68bae54cfb2) | 3,245.9 | 4 | No nearby checked water approach |
| [Dubai Harbour Cruise Terminal → Atlantis The Palm Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-c6db0ce8b6a6) | 3,124.0 | 2 | Revised · 2.73 nmi · bridge review |
| [Côte d'Azur Resort Marina (Heart of Europe) → Bluewaters Marina](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-95437958ddd3) | 3,067.7 | 0 | No nearby checked water approach |
| [Atlantis The Palm Jetty → The World Islands](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-842804312dbf) | 2,755.9 | 0 | Unresolved Palm bridge passage |
| [Bluewaters Marina → Rixos The Palm Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-527711d9b702) | 2,716.1 | 3 | No nearby checked water approach |
| [D-Marin Marsa Al Arab Marina → Dubai Offshore Sailing Club](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-5d5b4efda701) | 2,518.8 | 4 | No nearby checked water approach |
| [Dubai Harbour → The World Islands](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-986d5da02866) | 2,497.8 | 2 | No nearby checked water approach |
| [Dubai island Marina Slipway → Palm Jumeirah Marina](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-150a06465840) | 2,485.8 | 2 | Unresolved Palm bridge passage |
| [Dubai Harbour Cruise Terminal → The World Islands](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-f4c2f161324c) | 2,485.2 | 1 | Revised · 13.25 nmi |
| [Madinat Jumeirah / Burj Al Arab waterfront → Dubai Harbour](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-25df00c503ff) | 2,411.3 | 3 | No nearby checked water approach |
| [Bluewaters Ferry Station → Dubai Canal 1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-02b2927692e0) | 2,332.0 | 3 | Revised · 12.63 nmi |
| [Bluewaters Marina → Jebel Ali Golf Resort & Spa Marina](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-cfa6df86813c) | 2,269.0 | 2 | No nearby checked water approach |
| [Côte d'Azur Resort Marina → Bulgari Yacht Club & Marina](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-122e1872dd04) | 2,251.8 | 1 | Revised distance needs review |
| [Souq Al Marfa Ferry Terminal → Dubai island Marina Slipway](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-d28b72974069) | 2,131.2 | 5 | No nearby checked water approach |
| [Jumeirah Zabeel Saray Jetty → Anantara The Palm Dubai Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-06e17bdfc53d) | 1,970.0 | 0 | No nearby checked water approach |
| [Atlantis The Palm Jetty → Bluewaters Marina](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-d3a88461a5ed) | 1,922.2 | 1 | No nearby checked water approach |
| [Dubai Offshore Sailing Club → Dubai Canal 1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-a71c697bf988) | 1,734.8 | 4 | No nearby checked water approach |
| [Dubai Offshore Sailing Club → Dubai Canal 1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-e4fadc30b34c) | 1,734.8 | 4 | No nearby checked water approach |
| [Waldorf Astoria Dubai Palm Jumeirah Jetty → Atlantis The Palm Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-49024d4e708a) | 1,600.2 | 0 | Unresolved Palm bridge passage |
| [Dubai Marina → Palm Jumeirah (Nakheel Mall / The Pointe)](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-e437a388ec3c) | 1,579.8 | 1 | Unresolved Palm bridge passage |
| [Bulgari Yacht Club & Marina → La Mer / J1 Beach Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-faac84ea1206) | 1,471.3 | 5 | Revised · 2.91 nmi · Jumeirah Bay Island bridge review |
| [The Floating Venice → Dubai Canal 1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-b18d1de8318e) | 1,455.8 | 1 | Revised · 7.59 nmi |
| [Dubai Offshore Sailing Club → Dubai Canal 1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-a8f060b943c7) | 1,444.3 | 5 | No nearby checked water approach |
| [Côte d'Azur Resort Marina → Anantara World Islands Resort Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-af9d261fd724) | 1,376.1 | 1 | Provisional pier · 3.34 nmi |
| [Burj Al Arab Private Jetty → Dubai Offshore Sailing Club](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-a72b098a81ea) | 1,313.4 | 7 | No nearby checked water approach |
| [Cruise Terminal 2 → Mina Rashid Cruise Terminal](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-2aeb8fefd179) | 1,246.0 | 0 | Revised · 0.45 nmi |
| [Mina Rashid Cruise Terminal → The World Islands](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-42c930859766) | 1,143.9 | 1 | Revised · 7.46 nmi |
| [La Mer / J1 Beach Jetty → Nikki Beach Resort Pearl Jumeirah Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-9349160e716f) | 1,042.8 | 4 | Revised · 1.45 nmi |
| [Bulgari Yacht Club & Marina → Dubai Canal 1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-431fbec4e3db) | 1,025.0 | 2 | Revised · 1.12 nmi |
| [Dubai Canal 1 → Bulgari Hotel Yacht Club](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-d2220802b7d1) | 1,015.7 | 2 | Revised · 1.09 nmi |
| [Palm Jumeirah Marina West → Atlantis The Palm Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-b49c885ed913) | 834.2 | 0 | No nearby checked water approach |
| [Anantara World Islands Resort Jetty → Dubai Offshore Sailing Club](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-9d463c3eb8d8) | 768.4 | 4 | No nearby checked water approach |
| [Atlantis The Palm Jetty → One&Only The Palm Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-9eb8c1a0d47f) | 612.8 | 1 | No nearby checked water approach |
| [JBR The Walk Water Taxi Station → One&Only The Palm Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-d10689b7eb68) | 520.8 | 2 | No nearby checked water approach |
| [JBR The Walk Water Taxi Station → Jumeirah Zabeel Saray Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-cc58074ae300) | 491.2 | 1 | No nearby checked water approach |
| [W Dubai The Palm Jetty → Jumeirah Zabeel Saray Jetty](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-c4e06fd812db) | 463.3 | 0 | No nearby checked water approach |
| [Dubai island Marina Slipway → Mina Rashid Cruise Terminal](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-b505925b95a3) | 280.4 | 1 | Revised distance needs review |
| [Al Fahidi → Al Ghubaiba (Ferry + Water Bus + Abra)](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-05934d277a25) | 0.0 | 3 | Provisional pier · 0.54 nmi |
| [Al Ghubaiba (Ferry + Water Bus + Abra) → Baniyas 1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-136f9b2ba292) | 0.0 | 3 | Provisional pier · 1.14 nmi |
| [Dubai Old Souq → Al Fahidi](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-b24d86f72f94) | 0.0 | 2 | Revised · 0.34 nmi |
| [Marasi Business Bay Marina → Dubai Canal 1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-5f9fdc2fe6ca) | 0.0 | 2 | No nearby checked water approach |
| [Dubai Old Souq → Côte d'Azur Resort Marina (Heart of Europe)](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-342ac0379f02) | 0.0 | 1 | Infinity Bridge passage unverified |
| [Dubai Old Souq → Sharjah Aquarium](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-3620b59cfdea) | 0.0 | 21 | No nearby checked water approach |

## Six links reassigned to Dubai

These records were filed under neighboring emirates. Each has its own source ID, including two separate records for the same terminal pair. The 78.55 km baseline above covers the original 47 links only.

| Record | Link | Why it is held |
| --- | --- | --- |
| [rn-7a908002fbcc](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-7a908002fbcc) | Cruise Terminal 3 - Port Rashid → Cruise Terminal 2 | No nearby checked water approach |
| [rn-acb44be6514c](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-acb44be6514c) | Dubai Islands Marina → Cruise Terminal 3 - Port Rashid | No nearby checked water approach |
| [rn-e2a8c0056092](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-e2a8c0056092) | Dubai Islands Marina → Cruise Terminal 3 - Port Rashid | No nearby checked water approach |
| [rn-fecba89ce1bb](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-fecba89ce1bb) | Bulgari Hotel Yacht Club → Dubai Marine Beach Resort & Spa | No nearby checked water approach |
| [rn-b9bd436ff8e7](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-b9bd436ff8e7) | Centara Mirage Beach Resort Dubai → Dubai Islands Marina | No nearby checked water approach |
| [rn-6f36bd0bce18](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&route=rn-6f36bd0bce18) | The Floating Venice → Bulgari Hotel Yacht Club | Revised distance needs review |

Of all 37 held Dubai links, 15 have both endpoint records in the local public point inventory, 13 have one and nine have neither. The review view highlights only those independently recorded points. A label in a route record alone cannot establish a boarding position.

## Review method

1. Intersect each previous line with the coast polygon and raw pier, groyne, quay and breakwater features. Keep bridges separate. Use WGS84 / UTM zone 40N for the before and after distances.
2. Intersect 95 zoom-14 OpenFreeMap water tiles with the raw coastal mask. Keep the full island holes and apply additional setbacks around mapped structures. Route within this area and check every straight section again after rounding, including the approaches. The display target is a 32 m inset and the final Dubai check requires at least 28 m on the composite mask. These are graphics criteria.
3. Test for inappropriate trunk and World shortcuts and reject ambiguous approaches. A prior candidate is retained only if a checked replacement exists. Replay the regional bridge and pier checks on each revision. Ambiguous or remote terminals, an excessive change in length and unresolved bridge passages are separate hold reasons.
4. Compare published vertices with the checked points in every compiled bundle. The public map uses no line smoothing or geometry simplification. At overview scale, a line or station icon can be wider than the water channel it represents. Zoom in to inspect an approach.

See [replay instructions](../network/water-README.md), [Dubai barrier evidence](../network/dubai-barriers.json), [candidate outcomes](../network/dubai-links.json) and [service paths](../network/water.json). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0, supplied through Overpass, OSM land polygons and [OpenFreeMap](https://openfreemap.org/). Map layers share underlying OSM observations. The second test uses a separate representation and geometry pipeline. This review does not establish navigability.
