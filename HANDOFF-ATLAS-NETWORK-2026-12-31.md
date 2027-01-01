# Atlas network explorer · 31 December 2026

[Plan, preview and replay commands](docs/ATLAS-NETWORK-PLAN.md) · [PR 436](https://github.com/jaideepdhanoa/navier-atlas/pull/436)

The public explorer builds separately from scoped partner pages. The shared planner and checked segment renderer are also used for the employer, Fleet Investors and Public Partners maps. Protected routes, API, middleware and the source data remain in place. Geographic views suppress unverified paths. The two Dubai alternatives remain optional studies.

## Coastal revision

[Review the Palm](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=palm) · [Inspect all 47 original Dubai candidates](docs/ATLAS-SHORELINE-REVIEW.md). The current preview supersedes the initial one. The shared-terminal filter groups exact boarding points, including four checked links at Mina Rashid. The first water layer missed piers and the trunk shortcut. Through traffic now goes seaward. Only Atlantis routes use the western bridge opening. Its clearance remains unverified. Modelled times are unchanged.

[Revision e0eae41](https://github.com/jaideepdhanoa/navier-atlas/commit/e0eae4154edd073dc10ba7497491969f62740094) includes [harbor corrections](docs/ATLAS-HARBOR-REVIEW.md), the [Floating Bridge gap](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?focus=bridge) and three provisional Dubai candidates. Across 193 service segments, 164 have continuous geometry, two stop on both sides of a bridge and 27 remain withheld. There are 507 mapped candidates, including 16 of 53 in the Dubai coastal set. Review [the remaining 37](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/dubai-uae?view=research&review=coast), confirm all provisional terminals and review assumptions on 52 legs with a distance change above 25% before using the model commercially. No sealed data changed.

## Checkpoint 3 · current handoff

The [current revision](https://github.com/jaideepdhanoa/navier-atlas/commit/2ef8b101abf1642b042fe7f79add0083cc8804c5) assigns the last ungrouped record to [Curaçao](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/curacao-curacao?view=research&review=locations&route=rn-aefa1c104456) for review. The 32 location cases remain withheld. [Balestrand and Flåm](https://navier-atlas-l67m5pris-jaideepdhanoas-projects.vercel.app/city/balestrand-norway?view=research&review=locations&route=rn-3662cf99068b) illustrate the two-city endpoint links. The explorer has 507 drawable candidates and 5,367 research records. The 616 excluded records stay out of the public inventory.

The 31 December independent shoreline replay found no unresolved intersections in either coordinate system across the 673 mapped records, with record-specific inland water evidence and the two bridge gaps retained. See the [plan and snapshot hashes](docs/ATLAS-NETWORK-PLAN.md#checkpoint-3--endpoint-and-boundary-checks). The build has 413 scoped pages and 1,329 shares. The new preflight check verifies the exclusions on all 49 relevant pages. Use the field-specific sync in dry mode and retain the original partner restrictions. All 16 partner reference views and five schema checks passed in the final keyless preflight. A prior timeout on the Singapore phase 1 view cleared on the targeted and full reruns.

## Release dependencies

The full production preflight failed on the starting data. This change does not alter the sealed inputs or bypass any check. The source owner should use the existing data workflow for the following corrections.

- Reconcile ROUTES, CLUSTERS and the DiDi input against the approved bundle and rerun the partition and content checks before resealing.
- Resolve the four Blade featured-route linkage gaps plus the two distinct flagged New York routes repeated across six proposal checks. Reconcile the remaining 13 hub scope differences. Correcting the flat-market comparison resolved two false alarms for the five-city UAE group without expanding partner entitlements.
- Review the five cluster assignments against the current live coverage register. Restore canonical Ghana and Angola source features. The two locked Yango pages use provisional city labels on existing points and no routes. Review the 19 advisory story findings separately from the new display checks.
- Verify the 16 reference views on the final release revision, including the configured legacy basemap. The no-key option now uses OpenFreeMap vector tiles. The two location-only Yango pages need separate checks because the regular reference suite expects routes.

The next run should start at checkpoint 3. Never deploy the repository root or promote the explorer-only preview over the full site.
