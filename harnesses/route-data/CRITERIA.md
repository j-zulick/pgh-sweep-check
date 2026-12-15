# HB-59 civic route-data QA: frozen criteria (key-only commit)

Work ID: HB-59-route-data-20261215-v1. Product: pgh-sweep-check, base 6265081 (public main). Offline, $0, no network, no browser.

Question: from the saved City route snapshot plus one driver sign entry, does the product reach the decision the documented rules require? Rules come from README.md and SOURCES.md at the base commit, not from the code.

Each case is a list of edits to the page's embedded `city-snapshot` JSON plus a sign entry (`check`), or a route code and start date (`next`). Fixed clock for every `check` case: today 2027-04-20, now 2027-04-20T12:00Z.

## Rules
- R1 Evidence: the snapshot is `verified` only if it is the City pavement layer (service, layer 0, OBJECTID_1, polyline, wkid 4326), has a valid observed date, all seven fields with their declared types, exactly one feature (expectedFeatures an integer equal to the count, no transfer limit), identity carteid 17398 / HAMILTON AVE / ROSEDALE ST / MULFORD ST after trimming, two supported route codes after trimming (`<n>SW<n>[letter]-<week 1-4><M|T|W|R|F>`, upper case, one code per field), and one path of two or more numeric points drawn mostly eastward (north = left, south = right). Anything else → `unavailable`. Extra fields do not matter.
- R2 Unavailable evidence → state `hold`, no route, no export.
- R3 Curb binding: North reads `sweep_left`, South reads `sweep_right`, from the data (not hard-coded). Any other side → `hold` with verified evidence, no route.
- R4 Route agreement: a `posted` sign whose date is not the route's week-of-month and weekday → `hold` (conflict), route reported, no export. A sign marked `other` is not compared.
- R5 After R1–R4 the sign path applies (holiday observed → `inactive`; season; sign age; temporary signs). `posted` with an upcoming Eastern window → export (calendar and text).
- R6 Route dates: the next in-season (Apr 1–Nov 30) date on or after the start that is the Nth given weekday of its month; unsupported code → null.

## Scoring
Per case compare state, evidence, route, export (true when both calendar and text exist), and for `next` the date. A case matches only if every field matches. Held-out cases rd-21..rd-24 were written last and not used while building.
Negative controls: four arms that each remove one product check by editing the engine text (direction, route agreement, identity, feature count). Each arm must miss at least one case (replay exit 1). An arm whose edit does not apply exits 2.
