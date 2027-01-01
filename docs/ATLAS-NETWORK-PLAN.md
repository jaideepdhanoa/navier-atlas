# Atlas network rebuild

Baseline fccec0a · branch codex/atlas-network-v2-20261231 · started 31 December 2026

The global map should lead with a legible service network. Keep candidate routes separate. Preserve partner isolation, the sealed inputs, audience pages and shared city links. This is a planning product. Geometry checks alone cannot establish navigability.

## January 1 routing follow-up

Start from the integrated [Atlas](https://navier-atlas.vercel.app) and current main. The initial rebuild shipped in PR 436. Use the production deployment history to confirm which version is serving.

* In [Dubai](https://navier-atlas.vercel.app/city/dubai-uae), compare [Business Bay to Mina Rashid](https://navier-atlas.vercel.app/city/dubai-uae?from=business-bay&to=mina-rashid) with the gap option. Atlas and the audience hubs prefer continuous mapped service legs, even when they involve more changes. Of 45 pairs, 29 are modelled in the current design and 26 have continuous paths. A continuous map path does not confirm clearance or timing.
* Inspect [Palm Jumeirah](https://navier-atlas.vercel.app/city/dubai-uae?focus=palm) and [Floating Bridge](https://navier-atlas.vercel.app/city/dubai-uae?focus=bridge). Recheck the [37 coastal holds](https://navier-atlas.vercel.app/city/dubai-uae?view=research&review=coast) by reason and endpoint. Keep the direct links withheld. Atlantis to the World Islands has a proposed connection at Dubai Harbour. The two study legs at Canal 1 carry no transfer or service claim.
* Run node --test network/test-*.mjs, all public release checks below and the live-map desktop and mobile tests. Recheck the [coast](ATLAS-SHORELINE-REVIEW.md) and [harbours](ATLAS-HARBOR-REVIEW.md) with the same pinned input. Reopen a held path only with evidence for the specific landing, crossing or distance discrepancy.

## January 1 initial release

This entry supersedes earlier ownership and release holds. The Atlas maintainer owns source reconciliation, signing off the data manifest, build, testing and deployment. Use PR 436 and the production deployment history to check rollout status.

* Reconciled city references and partner scopes without changing the original 6,490 route geometries or economic inputs. Unresolved and disputed cards stay unpriced. The source manifest covers the six global inputs and 96 runtime proposals.
* Verified 507 displayed candidates and 166 service legs on land polygons in both geographic and projected coordinates. The 13 story and 1,104 mesh source warnings remain distinct from paths admitted for display. Keep the 37 Dubai holds, the Palm clearance notice and the split at Floating Bridge.
* Check full output with RELEASE=1, public build and site generation, release preflight, network.config.mjs in tests/e2e and served access parity. Use the generated middleware, API and configuration alongside all the static output. Never promote the explorer-only preview. Check public deep links, partner protections, and the production alias after rollout.

## Resume checklist

Branch from the latest verified main. Read this file, the latest handoff and the branch diff before resuming. Check the current main commit and preserve unrelated changes. Rebuild from the input files, never from a previous deployment. A completed step needs the stated evidence. Keep the previous production deployment available until all release checks pass.

| Order | State | Work | Evidence required |
| --- | --- | --- | --- |
| 1 | Verified | Audit the global inventory and remove broad water exceptions from release decisions. Reject unverified geometry at display time. | Reconcile every route and every service segment. A missing mask, an inland control or a failed check cannot produce a water line. |
| 2 | Verified | Normalize service lines and permitted interchanges across hubs. Keep phases, line identity and journeys consistent. | Exhaustive Dubai pair tests and tests for the other hubs. Keep modelled alternatives separate from the default. |
| 3 | Verified | Build fast place search, shared links, market navigation and a vector map. | UAE and Dubai appear first. City, region, line, stop and journey states restore after a reload. |
| 4 | Verified | Check Dubai, expand to Abu Dhabi and Ras Al Khaimah, then the Bay Area and remaining markets. | Document path coverage and unresolved cases. Check every phase, transfer rules and disconnected pairs. |
| 5 | Build verified | Integrate into the existing build. Preserve separate copies for restricted audiences. | Run the build, public-data checks, planner and geometry tests, plus desktop and mobile end-to-end tests. |
| 6 | Full release checks | Verify the preview, merge reviewed changes and release through the existing project. | Record branch, commit and deployment URLs. Confirm the public map, share paths, access boundaries and rollback target on the served release. |

## Scope of changes

Use existing published network inputs as the source for both audience pages and Atlas. Changes to physical geometry must be conservative and auditable. Keep unsupported routes in inventory with a reason. A proposed through service is a scenario. It does not authorize new transfers, publish operating schedules or change economic inputs.

## Checkpoint 0

Checked out the baseline and identified 6,490 route records and 15 hub definitions. The source inventory contains 193 line segments before optional overlays. The proposed Dubai alternatives use the same eleven segments as the current six lines.

## Checkpoint 1 · build and geometry

PR [#436](https://github.com/jaideepdhanoa/navier-atlas/pull/436) contains the map implementation at 893b556 and the output checks and layout refinements at 07ad1b9. No sealed input changed. Generated files, tile caches and reference captures stay out of the branch.

- The first pass drew 969 candidate routes. The independent coastal review changed 169 paths and removed 462 from the map. It kept 338 paths unchanged. In the current 6,490-record inventory, 507 have drawable paths, 5,367 are research-only and 616 are excluded. No record remains unassigned. The 507 comprise 207 original paths, 126 trimmed paths and 174 modelled alternatives. The legacy aggregate receives 428 paths. Remapped paths never inherit former fares.
- Of 406 indexed cities, 15 have proposed service networks, 143 more have screened candidate links, 239 more have locations only and nine have neither. Search and a city page do not imply route coverage. Prioritize the candidates in Dubai, Manama, Singapore, the Riau Islands and Desaru Coast. These markets have 37, 29, 24, 22 and 21 newly held records respectively when counted by origin.
- The old water-layer test missed piers and other coastal structures. Dubai now uses 95 zoom-14 water tiles and 1,602 OSM coastal ways, plus a separate Palm bridge mask. All 11 services and 16 retained candidates avoid those mapped coastal obstacles. An independent 1,104-way bridge overlay identified two legs that must stop on either side of Floating Bridge. Three legs serving Atlantis and one corresponding candidate still need confirmation at the west bridge. Twenty-two boarding points and five route-only endpoint IDs have exact display corrections. Expansion groups exact shared approaches into one marker and a terminal filter. The legacy Bolt UAE landing camera now frames all five UAE cities and the wider Gulf footprint remains available at phase 3.
- Globally, 164 service legs have continuous lines and two have separate sections. The remaining 27 have no path. The second review restored 13 service legs, revised another 21 around harbor structures and rechecked all candidate and service paths against the full OSM coastline. Inland exceptions require explicit water polygons. See the [replay guide](../network/water-README.md).
- Repeated stops on different lines permit transfers only under the applicable service rules. The default six Dubai lines connect 29 of 45 unordered pairs. The two-interchange study reaches 41. The through-service study reaches 45. None of the studies change source times, operating commitments or commercial terms.

| Proposed network | Drawn segments | Held segments |
| --- | ---: | ---: |
| Dubai | 9 continuous + 2 split | 0 |
| Abu Dhabi | 10 | 0 |
| Ras Al Khaimah | 5 | 1 |
| San Francisco Bay Area | 24 | 0 |
| New York Harbor | 37 | 3 |
| Boston | 18 | 1 |
| Miami | 11 | 2 |
| Seattle | 11 | 1 |
| San Diego | 6 | 0 |
| Washington DC | 5 | 7 |
| Bahrain | 10 | 5 |
| Istanbul | 9 | 0 |
| Jeddah | 5 | 1 |
| Red Sea Global | 1 | 4 |
| Saudi Eastern Province | 3 | 2 |
| **Total** | **166** | **27** |

The 27 holds comprise 23 terminal approaches beyond 250 m and four disconnected channels. Al Marjan to Royal Yacht Club remains on hold. Four other UAE legs now use two provisional piers. Confirm Lulu Island and Al Qawasim station identity and access with the operator. Their source location differences are 1.71 km and 1.26 km, separate from the water approach offset. Never bridge a gap with a direct chord. Optional gateway overlays are separate from the 193 base segments and remain schematic.

## Checkpoint 2 · review preview

[Dubai](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae) · [UAE](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/cluster/uae) · [Bay Area](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/san-francisco-bay-area-usa) · [Through-service study](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?from=bluewaters&to=festival-city&design=through)

This preview contains only the explorer, geography pages and public assets. **Never promote it to production.** Production needs the complete site, protected pages, middleware and API. The preview is a separate static deployment in the existing Vercel project.

At this checkpoint the build produced 413 scoped pages and 1,329 share pages. See checkpoint 4 for the current totals. Ghana and Angola now resolve three market-specific waterfront anchors and ten POIs on Yango pages. They remain locations-only until geometry and source membership are confirmed. No markets were skipped. Output verification checked 414 route data bundles, 50 audience copies and 724 repeated service segment records. All 15 service networks are represented. The separate public explorer exclusion scan passed. The initial place index is about 112 kB uncompressed. Market geometry and the full dock index load on demand.

Desktop and phone browser tests passed on the final explorer. They cover market navigation, the Palm, Floating Bridge, coastal holds, transfer rules, the cross-city endpoint links and Bay Area phases. The served preview also passed separate phone and desktop checks on the Palm and Balestrand. Of 44 sampled responses, 43 matched the build byte for byte. The root included the Vercel preview toolbar. All 25 Node tests and 42 Python tests passed. Eight Python checks requiring earlier raw evidence were skipped. The separate full coastline replay below used a fresh download. All 81 employer draft checks passed. All 16 partner reference views and five schema checks passed in the final keyless preflight. A prior timeout on the Singapore phase 1 view cleared on the targeted and full reruns. Production remains blocked by the source checks below.

The solver retains the original service assumptions for comparisons. Excluding gaps, the current plan connects 26 pairs. The transfer and through studies each connect 28. Their full theoretical totals are 29, 41 and 45. Never present the old 67 or 59 minute examples as current estimates. The planner and calculator withhold timing where a leg is unmapped, split, provisional or more than 25% different in length.

## Checkpoint 3 · endpoint and boundary checks

[Revision 2ef8b10](https://github.com/jaideepdhanoa/navier-atlas/commit/2ef8b101abf1642b042fe7f79add0083cc8804c5) · [Curaçao](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/curacao-curacao?view=research&review=locations&route=rn-aefa1c104456) · [Balestrand to Flåm](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/balestrand-norway?view=research&review=locations&route=rn-3662cf99068b)

All 6,490 records are accounted for. The new location filter surfaces 32 held links, including the missing Curaçao record. Two intercity cases now fetch the second dock from its own city. Either endpoint opens the corresponding location. No inferred path, timetable or fare is drawn. Research identifies older city IDs, missing location fields and missing regional membership separately. Correct the source records and review the water paths independently.

The audience build removes excluded locations and their dependent routes from nine pages where overlapping groups brought them back into scope. It also omits four related shares. The independent check covers all 49 pages for the three affected partners. The scope sync now preserves unrelated fields and rejects conflicted batches. Use dry review first. No grants or sealed inputs changed.

An independent [OpenStreetMap](https://osmdata.openstreetmap.de/data/land-polygons.html) replay used the 31 December 2026 09:00 UTC split land polygons in WGS84. It tested the full lengths of 507 candidates and 166 service legs in source coordinates and after Web Mercator projection. Both passes found **zero unresolved land intersections**. In each pass, 42 candidates and 20 services contacted the broad land polygons entirely within the specific record's reviewed inland water. The two Floating Bridge legs were checked as disjoint parts. The missing spans remain blank. This screen does not cover clearance, depth, vessel width, recent works or dock access.

- Shape SHA-256 `e2fa9a870f2925054b9a8fc620ee9b84a51233376c366f9f779d7885c81bda28`
- Index SHA-256 `ae6dfe9ee71fb86bf4f66be1bc610dc841500bd9997cb19dcc20bcae71607345`

## Checkpoint 4 · source review and rendered paths

1 January 2027 · [Network and partner changes](https://github.com/jaideepdhanoa/navier-atlas/commit/3a8168e80dfd78f121b1c3bdf92b5de5c52ed309) · [Held pairs](../network/held-endpoints.json) · [Warning replay](../network/trace_warnings.py)

The explorer preview still represents the public output. The new checks and restricted build were tested separately. The 32 location reviews now stay attached to their two recorded docks after city reassignment. A changed pair or a newly drawn line stops the build. Each route requires separate water evidence before removal from the hold list.

The current full build has 413 scoped pages, 1,324 shares, 414 data bundles, 50 audience copies, 724 repeated segments and 81 employer drafts. Exclusions are checked across all 49 applicable pages. They cover map data, market lists, nested cards, shares and metadata. Explicit partner limits take priority over cluster membership. No access or source data changed.

### Rendered warnings

[Replay and guard revision](https://github.com/jaideepdhanoa/navier-atlas/commit/8300b0f55c68ad71239d85c124a9c7ad1de37acf)

The source audit flags both land contacts and unusually long detours. The replay compares source and output coordinates in both directions across city files, the regional index and all audience bundles. Counts represent unique route IDs.

| Source class | Flagged | Excluded | Listed without a line | Revised lines | Unchanged lines |
| --- | ---: | ---: | ---: | ---: | ---: |
| Story | 19 | 2 | 13 | 4 | 0 |
| Other | 1,098 | 99 | 976 | 11 | 12 |
| Total | 1,117 | 101 | 989 | 15 | 12 |

All 27 visible paths cleared the raw 31 December land polygons in both coordinate systems, without inland exceptions. Eight of the twelve unchanged paths had coarse land warnings. The other four had detour warnings only. Source review remains open. The full replay reproduced the checkpoint 3 results for all 673 mapped records. Neither check measures navigable depth or bridge clearance.

### Verify the approved revision

All 16 reference browser views and five schema checks passed. The keyless build passed 29 Node tests and 46 Python tests, including two replayed separately against the December coastline. Eight Python checks require earlier raw evidence and remain skipped. Desktop and phone Chromium passed. The full release check still stops on the original data. The release command rejects missing required seal entries and incompatible flags. A missing global or UAE mask and an incomplete source scan each fail release validation.

In an isolated trial, proposed city and cluster records resolved all 32 missing references and five assignments. The trial retained all holds, 6,490 route geometries and 10,586 dock locations. All 96 partner checks passed on a second pass after withdrawing disputed claims. Six proposed country groups still need review. Nothing in the trial grants access or constitutes a release. Never reuse shoreline receipts after changing their inputs.

## Resume at checkpoint 4 · source reconciliation and release

1. Reconcile with current main before merging anything. The existing source release checks failed against the unchanged starting data. Hand the differences to the data owner for correction, revalidation and a fresh seal. See the [release handoff](../HANDOFF-ATLAS-NETWORK-2026-12-31.md). Do not regenerate a seal over unreviewed files.
2. After an approved data change, replay the affected checks below. Compare every count with this checkpoint. Investigate every lost market, dropped service, changed stop or new hold before publishing. If the pinned tile version is unavailable, preserve the existing holds and review a new version explicitly.
3. Run the complete public build and all release checks with the intended browser and both basemap configurations. A keyless partner build uses OpenFreeMap vector tiles. Verify the protected reference pages in addition to the new public explorer. Keep the prior production deployment available for rollback.
4. Only after a clean full-site preflight, deploy the complete `_dist` through the project release process. Verify the same Dubai journeys, UAE, all city redirects, representative audience pages, anonymous access boundaries and authenticated partner isolation. Restore the previous production deployment if any check fails. Merge the release branch only after successful production checks.

### Rebuild and verify

Use Node 22 or newer and Python 3.12. Install the Python packages shown below before running release checks. The ordinary build reads checked evidence from git. It does not fetch water tiles.

```sh
npm ci --prefix scripts/preflight
npm ci --prefix tests/e2e
node scripts/build.mjs --profile=public
node scripts/build-site.mjs --profile=public
node --test network/test-*.mjs
node network/verify.mjs _dist
node network/verify-loi.mjs _dist
node scripts/verify-partner-boundaries.mjs _dist
node scripts/sync-partner-map-scope.mjs --dry
(cd tests/e2e && npx playwright install chromium && REAL_MAP=1 npx playwright test --config network.config.mjs)
node scripts/preflight/preflight.mjs . --release
```

For an isolated preview, run `node network/build.mjs /tmp/atlas-public` in a clean target followed by `node network/verify.mjs /tmp/atlas-public --explorer-only`. For new evidence or a replay, use the following commands. Remove `--check` only when deliberately regenerating the relevant output in order. On an empty cache, omit `--offline` for the first water and local checks. Keep the pinned tile cache out of git.

```sh
python -m pip install -r network/requirements.txt global-land-mask==1.0.0
python -B network/audit.py --check
python -B network/recover.py --check
python -B network/water.py --check --offline
python -B network/local.py --check --offline
python -B network/recheck_coast.py /path/to/land_polygons.shp --dist _dist
python -B network/trace_warnings.py _dist /path/to/land_polygons.shp
```

Continue with the [independent coastal replays](../network/water-README.md#replay) and complete test discovery. The shorter commands above cover only the first pass.
