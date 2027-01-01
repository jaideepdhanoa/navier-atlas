# Harbor review and remaining gaps

31 December 2026 · [Resumable plan](ATLAS-NETWORK-PLAN.md) · [Dubai and Palm review](ATLAS-SHORELINE-REVIEW.md)

The review covered 193 service legs across 15 hubs. Of these, **164** have continuous map geometry, **2** have a visible break at [Floating Bridge](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=bridge) and **27** have no display path. The same screened geometry feeds the employer, Fleet Investor and Public Partner pages. Coordinates are for a planning study. They do not establish a navigable channel, vessel clearance or a boarding right.

## What changed

- Thirteen previously missing legs now use six ferry terminal references and three marina footprints. These nine locations are about 405 to 1,059 metres from the original source points. Every affected line and stop carries a boarding warning. Water search starts at a separate, explicitly recorded position. The source records are unchanged.
- Twenty-one earlier routes intersected mapped harbor structures. Boston accounted for 14, San Diego four, Seattle two and Manama one. Across the 21 routes the former polylines intersected about 1.08 km of modelled structure footprints. This includes width allowances and counts each service separately. The revised lines have zero intersections in these masks. Four shared approaches moved 13 to 30 metres. The closest retained link ends about 0.49 m from the modelled footprint at Bell Harbor. It needs an actual berth and vessel clearance study.
- A second, complete-line check against the global land polygons covers all displayed legs. For inland ports the test uses separately verified water boundaries where the coastline fills a river. The detailed pier overlays cover specific harbor study areas. The global coast test alone cannot certify every pier in every market.
- In the full network 52 mapped legs differ by over 25% from service model distances. The comparison uses hundredths of a nautical mile. This threshold was chosen to flag material changes in a planning illustration. The planner keeps original weights for selecting a possible itinerary but withholds times, savings and connected calculator presets for those legs, provisional terminals, missing segments and bridge gaps. The geographic display never interpolates an unverified connection.

## Newly drawn legs

The last column is the offset between the original stop and the named map reference, before the shorter movement to a water approach. Distances are in nautical miles.

| Open line | Leg | Planned | Mapped | Reference shift in metres |
| --- | --- | ---: | ---: | ---: |
| [Manama · BH-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-1) | The Avenues waterfront → Four Seasons Bahrain Bay Jetty | 0.16 | 0.12 | 561.5 |
| [Manama · BH-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-1) | Four Seasons Bahrain Bay Jetty → Manama East Coast Corniche | 1.20 | 2.43 | 545.7, 561.5 |
| [Manama · BH-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-1) | Manama East Coast Corniche → Sa'ada Marina, Muharraq | 1.32 | 1.09 | 545.7 |
| [Manama · BH-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-3) | Bahrain Financial Harbour → Manama East Coast Corniche | 1.55 | 3.26 | 545.7 |
| [Boston & New England · BOS-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-2) | Scituate → Weymouth (Tern Harbor) | 10.33 | 16.98 | 927.2 |
| [Boston & New England · BOS-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-2) | Weymouth (Tern Harbor) → Hingham (Hewitts Cove) | 2.80 | 2.30 | 927.2 |
| [Boston & New England · BOS-4](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-4) | Winthrop → East Boston (Lewis Mall) | 2.95 | 4.28 | 1058.7 |
| [Istanbul · IST-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/istanbul-turkey?line=IST-1) | Bakırköy pier → Yenikapı ferry terminal | 5.29 | 4.44 | 622.6 |
| [San Diego Bay · SD-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/san-diego-usa?line=SD-1) | Chula Vista (Bayfront) → Convention Center (Fifth Avenue Landing) | 5.73 | 6.13 | 759.5 |
| [Seattle & Puget Sound · SND-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/seattle-puget-sound-usa?line=SND-1) | West Seattle (Seacrest) → Downtown Seattle (Bell Harbor / Pier 66) | 2.21 | 1.92 | 781.2 |
| [Seattle & Puget Sound · SND-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/seattle-puget-sound-usa?line=SND-2) | Des Moines (Marina) → Downtown Seattle (Bell Harbor / Pier 66) | 13.41 | 16.91 | 404.8 |
| [Seattle & Puget Sound · SND-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/seattle-puget-sound-usa?line=SND-2) | Kingston (Port of Kingston) → Edmonds (Port of Edmonds) | 4.93 | 4.58 | 855.6 |
| [Seattle & Puget Sound · SND-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/seattle-puget-sound-usa?line=SND-2) | Edmonds (Port of Edmonds) → Downtown Seattle (Bell Harbor / Pier 66) | 13.03 | 14.23 | 855.6 |

## Routes revised around piers and other structures

The last two columns report horizontal distances in metres. The first measures the former line length inside modelled obstacles. The second reports the closest point of the new line to land or a structure, including endpoints. Measurements are sensitive to source precision.

| Open line | Leg | Mapped nmi | Previous overlap | New separation |
| --- | --- | ---: | ---: | ---: |
| [Manama · BH-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-1) | Water Garden City Station → Reef Island Marina | 1.39 | 4.83 | 7.73 |
| [Boston & New England · BOS-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-1&phase=1) | Salem → Long Wharf | 21.33 | 31.68 | 1.17 |
| [Boston & New England · BOS-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-1) | Salem → Lynn | 9.14 | 15.95 | 7.21 |
| [Boston & New England · BOS-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-1) | Lynn → Long Wharf | 13.56 | 15.73 | 1.17 |
| [Boston & New England · BOS-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-1) | Long Wharf → Seaport (Fan Pier) | 0.56 | 26.96 | 1.17 |
| [Boston & New England · BOS-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-2) | Hull (Pemberton Point) → Rowes Wharf | 7.11 | 22.59 | 3.58 |
| [Boston & New England · BOS-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-2) | Rowes Wharf → Seaport (Fan Pier) | 0.41 | 82.33 | 3.58 |
| [Boston & New England · BOS-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-2) | Seaport (Fan Pier) → Commonwealth Pier / World Trade Center | 0.26 | 5.14 | 7.13 |
| [Boston & New England · BOS-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-3) | Quincy (Marina Bay / Squantum) → Central Wharf (Aquarium) | 5.28 | 8.19 | 7.07 |
| [Boston & New England · BOS-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-3&phase=1) | Quincy (Marina Bay / Squantum) → Long Wharf | 5.28 | 7.24 | 1.17 |
| [Boston & New England · BOS-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-3) | Central Wharf (Aquarium) → Long Wharf | 0.01 | 2.08 | 1.17 |
| [Boston & New England · BOS-4](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-4) | East Boston (Lewis Mall) → Long Wharf | 0.70 | 4.01 | 1.17 |
| [Boston & New England · BOS-4](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-4) | Charlestown Navy Yard → Long Wharf | 0.97 | 69.98 | 1.17 |
| [Boston & New England · BOS-5](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-5) | Everett (Encore) → North Station (Lovejoy Wharf) | 2.69 | 226.32 | 5.20 |
| [Boston & New England · BOS-5](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-5) | North Station (Lovejoy Wharf) → Long Wharf | 1.21 | 206.74 | 1.17 |
| [San Diego Bay · SD-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/san-diego-usa?line=SD-1) | Convention Center (Fifth Avenue Landing) → Downtown (Broadway Pier) | 1.09 | 112.76 | 3.62 |
| [San Diego Bay · SD-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/san-diego-usa?line=SD-2) | Shelter Island → Point Loma (America's Cup Harbor) | 0.66 | 9.86 | 9.00 |
| [San Diego Bay · SD-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/san-diego-usa?line=SD-2) | Harbor Island → Downtown (Broadway Pier) | 1.69 | 124.18 | 9.35 |
| [San Diego Bay · SD-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/san-diego-usa?line=SD-3) | Coronado (Glorietta Bay) → Convention Center (Fifth Avenue Landing) | 2.17 | 12.51 | 3.62 |
| [Seattle & Puget Sound · SND-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/seattle-puget-sound-usa?line=SND-1) | Downtown Seattle (Bell Harbor / Pier 66) → Interbay / Expedia (Elliott Bay Marina) | 2.55 | 70.29 | 0.49 |
| [Seattle & Puget Sound · SND-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/seattle-puget-sound-usa?line=SND-2) | Bainbridge Island (Eagle Harbor) → Interbay / Expedia (Elliott Bay Marina) | 4.82 | 16.17 | 9.24 |

## Unmapped services

Twenty-three lack a terminal close enough to a connected water approach and four lack a checked channel. For Al Marjan the source pin itself is roughly 318 metres inland. Neither a future public marina about 2.9 km away nor a private lagoon about 1.6 km away identifies an authorized boarding location. Keep that path off the map until the terminal is established.

| Open line | Leg | Remaining check |
| --- | --- | --- |
| [Manama · BH-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-2) | Amwaj Marina → Galali Marina | Nearest connected water approach is 773 m away (limit 250 m). |
| [Manama · BH-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-2) | Galali Marina → Marassi Beach Jetty | Nearest connected water approach is 773 m away (limit 250 m). |
| [Manama · BH-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-3) | Manama East Coast Corniche → Bahrain Yacht Club, Sitra | Nearest connected water approach is 411 m away (limit 250 m). |
| [Manama · BH-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-3) | Bahrain Yacht Club, Sitra → Al Dar Island Jetty | Nearest connected water approach is 411 m away (limit 250 m). |
| [Manama · BH-4](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/manama-bahrain?line=BH-4) | Durrat Al Bahrain Pavilion → Hawar Resort Jetty | Nearest connected water approach is 1124 m away (limit 250 m). |
| [Boston & New England · BOS-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/boston-new-england-usa?line=BOS-1) | Beverly → Salem | Nearest connected water approach is 354 m away (limit 250 m). |
| [Jeddah · JED-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/jeddah-ksa?line=JED-2) | Red Sea Marina, North Obhur → Al Ahlam Marina, Obhur Creek | Nearest connected water approach is 281 m away (limit 250 m). |
| [Miami · FTL-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/miami-florida-usa?line=FTL-1) | Pompano Beach (Alsdorf Park) → Fort Lauderdale Beach (Bahia Mar) | Nearest connected water approach is 356 m away (limit 250 m). |
| [Miami · MIA-4](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/miami-florida-usa?line=MIA-4) | Sunset Harbour (Maurice Gibb Park) → Edgewater / Omni (Venetian Marina) | Nearest connected water approach is 296 m away (limit 250 m). |
| [New York Harbor · NY-C](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/new-york-harbor-usa?line=NY-C) | Norwalk Seaport Dock → Stamford | Nearest connected water approach is 383 m away (limit 250 m). |
| [New York Harbor · NY-C](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/new-york-harbor-usa?line=NY-C) | Stamford → Greenwich | Nearest connected water approach is 383 m away (limit 250 m). |
| [New York Harbor · NY-H](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/new-york-harbor-usa?line=NY-H) | Yonkers Recreation Pier → Edgewater | Nearest connected water approach is 386 m away (limit 250 m). Named terminal position from the map POI layer. |
| [Ras Al Khaimah · SPN-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/ras-al-khaimah-uae?line=SPN-1) | Al Marjan Island → Royal Yacht Club of Ras Al Khaimah | Nearest connected water approach is 328 m away (limit 250 m). |
| [The Red Sea · RSG-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/red-sea-global-ksa?line=RSG-1) | Turtle Bay Jetty → Shura Island Marina | Nearest connected water approach is 578 m away (limit 250 m). |
| [The Red Sea · RSG-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/red-sea-global-ksa?line=RSG-1) | Shura Island Marina → St. Regis Red Sea jetty, Ummahat | Nearest connected water approach is 465 m away (limit 250 m). |
| [The Red Sea · RSG-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/red-sea-global-ksa?line=RSG-2) | Shura Island Marina → Shebara jetty, Sheybarah Island | Nearest connected water approach is 569 m away (limit 250 m). |
| [The Red Sea · RSG-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/red-sea-global-ksa?line=RSG-3) | Triple Bay Marina / AMAALA Yacht Club → Nammos island venue (Triple Bay) | Nearest connected water approach is 1610 m away (limit 250 m). |
| [Dammam–Khobar · EP-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dammam-khobar-ksa?line=EP-1) | Cruise Saudi Terminal, KAAP → Al Khobar Corniche Marina | Nearest connected water approach is 480 m away (limit 250 m). |
| [Dammam–Khobar · EP-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dammam-khobar-ksa?line=EP-2) | Al Khobar Corniche Marina → Half Moon Bay Yacht Association | Nearest connected water approach is 480 m away (limit 250 m). |
| [Seattle & Puget Sound · LKW-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/seattle-puget-sound-usa?line=LKW-2) | Bellevue (Meydenbauer Bay) → Renton (Coulon / Southport) | Nearest connected water approach is 317 m away (limit 250 m). |
| [Washington DC · DC-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/washington-dc-usa?line=DC-1&phase=1) | Old Town Alexandria → The Wharf | No connected channel |
| [Washington DC · DC-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/washington-dc-usa?line=DC-1) | Old Town Alexandria → Daingerfield Island (National Landing shuttle) | Nearest connected water approach is 432 m away (limit 250 m). |
| [Washington DC · DC-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/washington-dc-usa?line=DC-1) | Daingerfield Island (National Landing shuttle) → The Wharf | Nearest connected water approach is 432 m away (limit 250 m). |
| [Washington DC · DC-1](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/washington-dc-usa?line=DC-1) | The Wharf → Georgetown | No connected channel |
| [Washington DC · DC-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/washington-dc-usa?line=DC-2&phase=1) | Old Town Alexandria → Navy Yard (Diamond Teague) | No connected channel |
| [Washington DC · DC-2](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/washington-dc-usa?line=DC-2) | Old Town Alexandria → James Creek (Audi Field) | No connected channel |
| [Washington DC · DC-3](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/washington-dc-usa?line=DC-3) | The Wharf → Pentagon (Columbia Island) | Nearest connected water approach is 259 m away (limit 250 m). |

## Evidence

[Rebuild instructions](../network/water-README.md) · [Service approaches](../network/service_recovery.json) · [Harbor masks and original paths](../network/service_structures.json) · [Bridge evidence](../network/dubai_recovery.json)

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Additional vector map data supplied by OpenFreeMap and OpenMapTiles. Recheck the entire affected area before accepting a new survey or source change.
