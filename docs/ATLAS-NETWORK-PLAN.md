# Atlas network rebuild

Baseline fccec0a · branch codex/atlas-network-v2-20261231 · started 31 December 2026

The global map should lead with a legible service network. Keep candidate routes separate. Preserve partner isolation, the sealed inputs, audience pages and shared city links. This is a planning product. Geometry checks alone cannot establish navigability.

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

- All 6,490 source records are accounted for. In the public explorer 969 have drawable paths, 4,904 are available only for research, 616 are excluded and one lacks an assignable market. The 969 include 697 original paths, 186 terminal trims and 86 newly modelled local paths. The old renderer receives the 883 original or trimmed paths only. New local paths never inherit economics.
- The global screen intersects complete lines with full-resolution GSHHS land. An intersection can indicate a shoreline mismatch, a misplaced terminal or an inland waterway. It is insufficient evidence for drawing a path. Terminal trims require original endpoint land contact and a second full-line test. Local paths use water polygons and named terminal matches with separate evidence. Neither check verifies access, depth, speed limits, bridge clearance or operating rights.
- Repeated stops on different lines permit transfers only under the applicable service rules. The default six Dubai lines connect 29 of 45 unordered pairs. The two-interchange study reaches 41. The through-service study reaches 45. None of the studies change source times, operating commitments or commercial terms.

| Proposed network | Drawn segments | Held segments |
| --- | ---: | ---: |
| Dubai | 11 | 0 |
| Abu Dhabi | 8 | 2 |
| Ras Al Khaimah | 3 | 3 |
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
| **Total** | **149** | **44** |

The 44 holds comprise 40 terminal approaches beyond 250 m and four disconnected channels. Resolve the five other UAE holds first. Start with named pier evidence. Never bridge a gap with a direct chord. Optional gateway overlays are separate from the 193 base segments and remain schematic.

## Checkpoint 2 · review preview

[Dubai](https://navier-atlas-5b98e5nss-jaideepdhanoas-projects.vercel.app/city/dubai-uae) · [UAE](https://navier-atlas-5b98e5nss-jaideepdhanoas-projects.vercel.app/cluster/uae) · [Bay Area](https://navier-atlas-5b98e5nss-jaideepdhanoas-projects.vercel.app/city/san-francisco-bay-area-usa) · [Through-service study](https://navier-atlas-5b98e5nss-jaideepdhanoas-projects.vercel.app/city/dubai-uae?from=bluewaters&to=festival-city&design=through)

This preview contains only the explorer, geography pages and public assets. **Never promote it to production.** Production needs the complete site, protected pages, middleware and API. The preview is a separate static deployment in the existing Vercel project.

The full local build produced 411 scoped pages and 1,330 share pages. The existing two unresolved Yango market pages remain skipped. Output verification checked 412 route data bundles, 50 audience copies and 724 repeated service segment records. All 15 service networks are represented. The separate public explorer exclusion scan passed. The initial place index is about 112 kB uncompressed. Market geometry and the full dock index load on demand.

Tests passed for 17 Python checks, 10 Node tests including 3,655 pair and phase comparisons, and two Chromium journeys at 1440 × 900 and 390 × 844. Browser tests used the real vector tile responses via a local asset cache. On the hosted preview, Bluewaters to Festival City returned no permitted journey, then 67 minutes with two changes and 59 minutes with one change in the two studies. Timings are modelled.

## Resume from checkpoint 3 · release

1. Reconcile with current main before merging anything. The existing source release checks failed against the unchanged starting data. Hand the differences to the data owner for correction, revalidation and a fresh seal. See HANDOFF-ATLAS-NETWORK-2026-12-31.md. Do not regenerate a seal over unreviewed files.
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
NAV_WATER_TEST_TILES=1 python -B -m unittest discover -s network -p 'test_*.py'
```
