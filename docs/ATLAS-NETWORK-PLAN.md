# Atlas network rebuild

Baseline fccec0a · branch codex/atlas-network-v2-20261231 · started 31 December 2026

The global map should lead with a legible service network. Keep candidate routes separate. Preserve partner isolation, the sealed inputs, audience pages and shared city links. This is a planning product. Geometry checks alone cannot establish navigability.

## Resume checklist

Work on the branch above. Read this file, the latest handoff and the branch diff before resuming. Check the current main commit and preserve unrelated changes. Rebuild from the input files, never from a previous deployment. A completed step needs the stated evidence. Keep the previous production deployment available until all release checks pass.

| Order | State | Work | Evidence required |
| --- | --- | --- | --- |
| 1 | Active | Audit the global inventory and remove broad water exceptions from release decisions. Reject unverified geometry at display time. | Reconcile every route and every service segment. A missing mask, an inland control or a failed check cannot produce a water line. |
| 2 | Active | Normalize service lines and permitted interchanges across hubs. Keep phases, line identity and journeys consistent. | Exhaustive Dubai pair tests and tests for the other hubs. Keep modelled alternatives separate from the default. |
| 3 | Active | Build fast place search, shared links, market navigation and a vector map. | UAE and Dubai appear first. City, region, line, stop and journey states restore after a reload. |
| 4 | Pending | Check Dubai, expand to Abu Dhabi and Ras Al Khaimah, then the Bay Area and remaining markets. | Document path coverage and unresolved cases. Check every phase, transfer rules and disconnected pairs. |
| 5 | Pending | Integrate into the existing build. Preserve separate copies for restricted audiences. | Run the build, public-data checks, planner and geometry tests, plus desktop and mobile end-to-end tests. |
| 6 | Pending | Verify the preview, merge reviewed changes and release through the existing project. | Record branch, commit and deployment URLs. Confirm the public map, share paths, access boundaries and rollback target on the served release. |

## Scope of changes

Use existing published network inputs as the source for both audience pages and Atlas. Changes to physical geometry must be conservative and auditable. Keep unsupported routes in inventory with a reason. A proposed through service is a scenario. It does not authorize new transfers, publish operating schedules or change economic inputs.

## Checkpoint 0

Checked out the baseline and identified 6,490 route records and 15 hub definitions. The source inventory contains 193 line segments before optional overlays. The proposed Dubai alternatives use the same eleven segments as the current six lines.
