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
Negative controls: five arms that each remove one product check by editing the engine text (direction, route agreement, identity, feature count, week of month), and three r3 arms that each weaken one check the way the r2 review's surviving mutants did (week as floor(day / 7) + 1, direction allowing a westward line, identity as a prefix match), and one r4 arm that moves the sign-age cutoff from 30 to 31 days. Each arm must miss at least one case (replay exit 1). An arm whose edit does not apply exits 2.

## r2 additions (review r1 of 54df0dd, CHANGES)
- rd-03 correction: its note says "5th Monday is not week 4", but 2027-05-31 is 42 days after the 2027-04-19 sign check, so the 30-day sign age (R5) holds it whatever R4 says. Its key value stays right; its case file is kept byte-identical. rd-25..rd-28 are the R4 week cases: a right-weekday, wrong-week posted sign within 30 days must hold with no export. rd-30 is the matching sign-age case with a route day that agrees.
- rd-25..rd-46 were written after the r1 review from its list of surviving mutants. They are not held-out.
- Week of month is ceil(day / 7): 2027-05-03 week 1, 2027-05-11 week 2, 2027-05-17 week 3, 2027-04-22 and 2027-05-24 week 4, 2027-04-29 week 5.

## r3 additions (review r2 of 5d4758f, CHANGES)
- rd-47..rd-63 were written after the r2 review from its surviving mutants. They are not held-out.
- Week boundaries: ceil(day / 7) and floor(day / 7) + 1 differ only on days 7, 14, 21 and 28. Reachable weekdays inside the 30-day window from the 2027-04-19 check: 2027-04-21 Wed (week 3), 2027-04-28 Wed (week 4), 2027-05-07 Fri (week 1), 2027-05-14 Fri (week 2). Each gets a wrong-week hold and a right-week export (rd-47..rd-53; 2027-04-28 has no wrong-week partner that the floor rule would accept, since it would need a week-5 code). Days 8 and 15 in the window are Saturdays (no weekday code); days 22 and 29 are rd-29 and rd-28.
- Direction (R1): a line drawn mostly westward (the base path reversed, rd-54) is unavailable.
- Identity (R1): the values must equal the expected ones after trimming; a value that only adds text before or after (rd-55..rd-58) is unavailable.
- R6: a start date that is itself a route day returns that date (rd-59).
- R5 sign path (README: "A real reminder requires an upcoming, resolved window"; temporary restriction posted holds): a window that starts exactly at now (08:00 ET = 12:00Z on 2027-04-20) is not upcoming, so no export (rd-60); one hour later exports (rd-61); temporary signs unchecked give no export (rd-62); temporary restriction posted holds (rd-63). rd-60 and rd-62 score only evidence, route and export, because the docs do not name the state for those two.

## r4 additions (review r3 of 7879eed, CHANGES)
- rd-64..rd-66 were written after the r3 review. They are not held-out.
- Sign age (R5; README: "a 30-day cutoff between a sign check and the date under review"): age = date minus sign-check date in whole days. 30 days or fewer is current; 31 or more holds with the route reported and no export. This harness reads the README cutoff as inclusive of day 30, the same reading as "within 30 days" in the r2 section above. If the owner rules day 30 stale, only rd-65 changes.
- Each case uses a posted sign on a day that agrees with its route, so only sign age decides: rd-64 2027-05-20 (Thu, week 3, route 2SW10A-3R, 31 days) holds; rd-65 2027-05-19 (Wed, week 3, route 2SW10A-3W, 30 days) exports; rd-66 2027-05-21 (Fri, week 3, route 2SW10A-3F, checked 2027-04-17, 34 days) holds.
- Not added: a case for "sign checked after today". R1-R6 do not state that rule (the product enforces it, but the README does not document it), so it stays a note in the r4 results.
