# Atlas network rebuild

Baseline fccec0a · branch codex/atlas-network-v2-20261231 · started 31 December 2026

The global map should lead with a legible service network. Keep candidate routes separate. Preserve partner isolation, the sealed inputs, audience pages and shared city links. This is a planning product. Geometry checks alone cannot establish navigability.

**Current checkpoint** · [Palm Jumeirah](https://navier-atlas-lihjc5rtl-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=palm) · [All Dubai](https://navier-atlas-lihjc5rtl-jaideepdhanoas-projects.vercel.app/city/dubai-uae) · [Before and after measurements](ATLAS-SHORELINE-REVIEW.md)

The coastal revision at [16c7ff5](https://github.com/jaideepdhanoa/navier-atlas/commit/16c7ff58ac042e914b4048c569145c199b766bae) supersedes the initial preview. Continue at checkpoint 3. The production site has not changed.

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

- The first pass drew 969 candidate routes. The independent coastal review changed 166 paths and removed 465 from the map. It kept 338 paths unchanged. In the current 6,490-record inventory, 504 have drawable paths, 5,369 are research-only, 616 are excluded and one lacks an assignable market. The 504 comprise 207 original paths, 126 trimmed paths and 171 modelled alternatives. The legacy aggregate receives 425 paths. Remapped paths never inherit former fares.
- Of 406 indexed cities, 15 have proposed service networks, 143 more have screened candidate links, 239 more have locations only and nine have neither. Search and a city page do not imply route coverage. Prioritize the candidates in Dubai, Manama, Singapore, the Riau Islands and Desaru Coast. These markets have 40, 29, 24, 22 and 21 newly held records respectively when counted by origin.
- The old water-layer test missed piers and other coastal structures. Dubai now uses 95 zoom-14 water tiles and 1,602 OSM coastal ways, plus a separate Palm bridge mask. All 11 services and 13 retained candidates avoid those mapped obstacles. Three legs serving Atlantis and one corresponding candidate still need confirmation at the west bridge. Twenty-two boarding points and five route-only endpoint IDs have exact display corrections. Expansion groups exact shared approaches into one marker and a terminal filter. The legacy Bolt UAE landing camera now frames all five UAE cities and the wider Gulf footprint remains available at phase 3.
- Across all markets, the screening process uses complete lines and a second high-detail coast. The final output has 153 service legs and 504 candidate paths. The 62 overlaps with filled inland water were checked separately against explicit water boundaries. Ten non-Dubai service paths and four London candidates needed a new alignment. See the [evidence, limitations and replay guide](../network/water-README.md).
- Repeated stops on different lines permit transfers only under the applicable service rules. The default six Dubai lines connect 29 of 45 unordered pairs. The two-interchange study reaches 41. The through-service study reaches 45. None of the studies change source times, operating commitments or commercial terms.

| Proposed network | Drawn segments | Held segments |
| --- | ---: | ---: |
| Dubai | 11 | 0 |
| Abu Dhabi | 10 | 0 |
| Ras Al Khaimah | 5 | 1 |
| San Francisco Bay Area | 24 | 0 |
| New York Harbor | 37 | 3 |
| Boston | 15 | 4 |
| Miami | 11 | 2 |
| Seattle | 7 | 5 |
| San Diego | 5 | 1 |
| Washington DC | 5 | 7 |
| Bahrain | 6 | 9 |
| Istanbul | 8 | 1 |
| Jeddah | 5 | 1 |
| Red Sea Global | 1 | 4 |
| Saudi Eastern Province | 3 | 2 |
| **Total** | **153** | **40** |

The 40 holds comprise 36 terminal approaches beyond 250 m and four disconnected channels. Al Marjan to Royal Yacht Club remains on hold. Four other UAE legs now use two provisional piers. Confirm Lulu Island and Al Qawasim station identity and access with the operator. Their source location differences are 1.71 km and 1.26 km, separate from the water approach offset. Never bridge a gap with a direct chord. Optional gateway overlays are separate from the 193 base segments and remain schematic.

## Checkpoint 2 · review preview

[Dubai](https://navier-atlas-lihjc5rtl-jaideepdhanoas-projects.vercel.app/city/dubai-uae) · [UAE](https://navier-atlas-lihjc5rtl-jaideepdhanoas-projects.vercel.app/cluster/uae) · [Bay Area](https://navier-atlas-lihjc5rtl-jaideepdhanoas-projects.vercel.app/city/san-francisco-bay-area-usa) · [Through-service study](https://navier-atlas-lihjc5rtl-jaideepdhanoas-projects.vercel.app/city/dubai-uae?from=bluewaters&to=festival-city&design=through)

This preview contains only the explorer, geography pages and public assets. **Never promote it to production.** Production needs the complete site, protected pages, middleware and API. The preview is a separate static deployment in the existing Vercel project.

The full local build produced 411 scoped pages and 1,330 share pages. The existing two unresolved Yango market pages remain skipped. Output verification checked 412 route data bundles, 50 audience copies and 724 repeated service segment records. All 15 service networks are represented. The separate public explorer exclusion scan passed. The initial place index is about 112 kB uncompressed. Market geometry and the full dock index load on demand.

The desktop and phone journeys passed at 1440 × 900 and 390 × 844, including shared URLs, the Palm, provisional pins, a held candidate, the service studies and Bay Area phases. The journeys used Chromium with real map responses from the asset cache. All 14 Node tests and 32 Python tests passed, including 3,655 pair and phase comparisons. All 16 legacy partner browser checks passed with the local Chromium executable and actual map responses. The separate release gates still fail. The optional Python replays use original tiles and the full coast. Full service and candidate overlays passed the independent land check. The new public preview packages 1,020 files from the integrated output, including nine historical fallback pages. Verified the live preview scripts, model, styles, places and UAE JSON against local build bytes. The preview contains no partner or API routes.

The planner retains the original service model minutes. Bluewaters to Festival City is disconnected in the current design, 67 minutes with two changes in the transfer study and 59 minutes with one change in the through study. Check the new distances with the network owner before using those times in a proposal.

## Resume from checkpoint 3 · release

1. Reconcile with current main before merging anything. The existing source release checks failed against the unchanged starting data. Hand the differences to the data owner for correction, revalidation and a fresh seal. See the [release handoff](../HANDOFF-ATLAS-NETWORK-2026-12-31.md). Do not regenerate a seal over unreviewed files.
2. After an approved data change, replay the affected checks below. Compare every count with this checkpoint. Investigate every lost market, dropped service, changed stop or new hold before publishing. If the pinned tile version is unavailable, preserve the existing holds and review a new version explicitly.
3. Run the complete public build and all release checks with the intended browser and legacy basemap configuration. Verify the protected reference pages in addition to the new public explorer. Keep the prior production deployment available for rollback.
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
