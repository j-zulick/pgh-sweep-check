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
Per case compare state, evidence, route, export (true when both calendar and text exist), and for `next` the date (null when the code is unsupported). A case matches only if every field matches. rd-21..rd-24 were marked held-out, but they are in the same commit and the same make_cases.mjs as rd-01..rd-20, so they are not separately frozen.
Negative controls: five arms that each remove one product check by editing the engine text (direction, route agreement, identity, feature count, week of month). Each arm must miss at least one case (replay exit 1). An arm whose edit does not apply exits 2.

## r2 additions (review r1 of 54df0dd, CHANGES)
- rd-03 correction: its note says "5th Monday is not week 4", but 2027-05-31 is 42 days after the 2027-04-19 sign check, so the 30-day sign age (R5) holds it whatever R4 says. Its key value stays right; its case file is kept byte-identical. rd-25..rd-28 are the R4 week cases: a right-weekday, wrong-week posted sign within 30 days must hold with no export. rd-30 is the matching sign-age case with a route day that agrees.
- rd-25..rd-46 were written after the r1 review from its list of surviving mutants. They are not held-out.
- Week of month is ceil(day / 7): 2027-05-03 week 1, 2027-05-11 week 2, 2027-05-17 week 3, 2027-04-22 and 2027-05-24 week 4, 2027-04-29 week 5.
