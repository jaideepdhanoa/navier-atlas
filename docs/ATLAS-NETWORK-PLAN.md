# Atlas network rebuild

Baseline fccec0a · branch codex/atlas-network-v2-20261231 · started 31 December 2026

The global map should lead with a legible service network. Keep candidate routes separate. Preserve partner isolation, the sealed inputs, audience pages and shared city links. This is a planning product. Geometry checks alone cannot establish navigability.

**Current checkpoint** · [Palm Jumeirah](https://navier-atlas-8x880j4w3-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=palm) · [All Dubai](https://navier-atlas-8x880j4w3-jaideepdhanoas-projects.vercel.app/city/dubai-uae) · [Before and after measurements](ATLAS-SHORELINE-REVIEW.md)

The [harbor and bridge revision](https://github.com/jaideepdhanoa/navier-atlas/commit/e0eae4154edd073dc10ba7497491969f62740094) supersedes the first two previews. The production site has not changed. Resume at checkpoint 3 after source review. [Floating Bridge](https://navier-atlas-8x880j4w3-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=bridge) · [37 Dubai coastal holds](https://navier-atlas-8x880j4w3-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&review=coast) · [Harbor review](ATLAS-HARBOR-REVIEW.md)

## Resume checklist

Work on the branch above. Read this file, the latest handoff and the branch diff before resuming. Check the current main commit and preserve unrelated changes. Rebuild from the input files, never from a previous deployment. A completed step needs the stated evidence. Keep the previous production deployment available until all release checks pass.

| Order | State | Work | Evidence required |
| --- | --- | --- | --- |
| 1 | Verified | Audit the global inventory and remove broad water exceptions from release decisions. Reject unverified geometry at display time. | Reconcile every route and every service segment. A missing mask, an inland control or a failed check cannot produce a water line. |
| 2 | Verified | Normalize service lines and permitted interchanges across hubs. Keep phases, line identity and journeys consistent. | Exhaustive Dubai pair tests and tests for the other hubs. Keep modelled alternatives separate from the default. |
| 3 | Verified | Build fast place search, shared links, market navigation and a vector map. | UAE and Dubai appear first. City, region, line, stop and journey states restore after a reload. |
| 4 | Verified | Check Dubai, expand to Abu Dhabi and Ras Al Khaimah, then the Bay Area and remaining markets. | Document path coverage and unresolved cases. Check every phase, transfer rules and disconnected pairs. |
| 5 | Build verified | Integrate into the existing build. Preserve separate copies for restricted audiences. | Run the build, public-data checks, planner and geometry tests, plus desktop and mobile end-to-end tests. |
| 6 | Preview verified, release blocked | Verify the preview, merge reviewed changes and release through the existing project. | Record branch, commit and deployment URLs. Confirm the public map, share paths, access boundaries and rollback target on the served release. |

## Scope of changes

Use existing published network inputs as the source for both audience pages and Atlas. Changes to physical geometry must be conservative and auditable. Keep unsupported routes in inventory with a reason. A proposed through service is a scenario. It does not authorize new transfers, publish operating schedules or change economic inputs.

## Checkpoint 0

Checked out the baseline and identified 6,490 route records and 15 hub definitions. The source inventory contains 193 line segments before optional overlays. The proposed Dubai alternatives use the same eleven segments as the current six lines.

## Checkpoint 1 · build and geometry

PR [#436](https://github.com/jaideepdhanoa/navier-atlas/pull/436) contains the map implementation at 893b556 and the output checks and layout refinements at 07ad1b9. No sealed input changed. Generated files, tile caches and reference captures stay out of the branch.

- The first pass drew 969 candidate routes. The independent coastal review changed 169 paths and removed 462 from the map. It kept 338 paths unchanged. In the current 6,490-record inventory, 507 have drawable paths, 5,366 are research-only, 616 are excluded and one lacks an assignable market. The 507 comprise 207 original paths, 126 trimmed paths and 174 modelled alternatives. The legacy aggregate receives 428 paths. Remapped paths never inherit former fares.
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

[Dubai](https://navier-atlas-8x880j4w3-jaideepdhanoas-projects.vercel.app/city/dubai-uae) · [UAE](https://navier-atlas-8x880j4w3-jaideepdhanoas-projects.vercel.app/cluster/uae) · [Bay Area](https://navier-atlas-8x880j4w3-jaideepdhanoas-projects.vercel.app/city/san-francisco-bay-area-usa) · [Through-service study](https://navier-atlas-8x880j4w3-jaideepdhanoas-projects.vercel.app/city/dubai-uae?from=bluewaters&to=festival-city&design=through)

This preview contains only the explorer, geography pages and public assets. **Never promote it to production.** Production needs the complete site, protected pages, middleware and API. The preview is a separate static deployment in the existing Vercel project.

The full local build produced 413 scoped pages and 1,333 share pages. Ghana and Angola now resolve three market-specific waterfront anchors and ten POIs on Yango pages. They remain locations-only until geometry and source membership are confirmed. No markets were skipped. Output verification checked 414 route data bundles, 50 audience copies and 724 repeated service segment records. All 15 service networks are represented. The separate public explorer exclusion scan passed. The initial place index is about 112 kB uncompressed. Market geometry and the full dock index load on demand.

Desktop and phone tests covered the UAE, the Palm, Floating Bridge, the 37 holds, provisional pier warnings and Bay Area phases. The final 17 Node tests cover 3,655 pair and phase comparisons and 6,222 emitted layer and journey checks. The 48 Python tests passed with offline tile and raw coast checks. The public preview serves the tested planner, app, chart and six revised city bundles. Check the protected pages again on the complete release. The earlier 16-frame pass applied to the preceding revision only.

The solver retains the original service assumptions for comparisons. Excluding gaps, the current plan connects 26 pairs. The transfer and through studies each connect 28. Their full theoretical totals are 29, 41 and 45. Never present the old 67 or 59 minute examples as current estimates. The planner and calculator withhold timing where a leg is unmapped, split, provisional or more than 25% different in length.

## Resume from checkpoint 3 · release

1. Reconcile with current main before merging anything. The existing source release checks failed against the unchanged starting data. Hand the differences to the data owner for correction, revalidation and a fresh seal. See the [release handoff](../HANDOFF-ATLAS-NETWORK-2026-12-31.md). Do not regenerate a seal over unreviewed files.
2. After an approved data change, replay the affected checks below. Compare every count with this checkpoint. Investigate every lost market, dropped service, changed stop or new hold before publishing. If the pinned tile version is unavailable, preserve the existing holds and review a new version explicitly.
3. Run the complete public build and all release checks with the intended browser and both basemap configurations. A keyless partner build uses OpenFreeMap vector tiles. Verify the protected reference pages in addition to the new public explorer. Keep the prior production deployment available for rollback.
4. Only after a clean full-site preflight, deploy the complete `_dist` through the project release process. Verify the same Dubai journeys, UAE, all city redirects, representative audience pages, anonymous access boundaries and authenticated partner isolation. Restore the previous production deployment if any check fails. Merge the release branch only after successful production checks.

### Rebuild and verify

Use Node 22 or newer and Python 3.12. The ordinary build reads checked evidence from git. It does not fetch water tiles.

```sh
npm ci --prefix scripts/preflight
npm ci --prefix tests/e2e
node scripts/build.mjs --profile=public
node scripts/build-site.mjs --profile=public
node --test network/test-*.mjs
node network/verify.mjs _dist
node network/verify-loi.mjs _dist
(cd tests/e2e && npx playwright install chromium && REAL_MAP=1 npx playwright test --config network.config.mjs)
node scripts/preflight/preflight.mjs . --release
```

For an isolated preview, run `node network/build.mjs /tmp/atlas-public` in a clean target followed by `node network/verify.mjs /tmp/atlas-public --explorer-only`. For new evidence or a replay, use the following commands. Remove `--check` only when deliberately regenerating the relevant output in order. On an empty cache, omit `--offline` for the first water and local checks. Keep the pinned tile cache out of git.

```sh
python -m pip install -r network/requirements.txt
python -B network/audit.py --check
python -B network/recover.py --check
python -B network/water.py --check --offline
python -B network/local.py --check --offline
```

Continue with the [independent coastal replays](../network/water-README.md#replay) and complete test discovery. The shorter commands above cover only the first pass.
