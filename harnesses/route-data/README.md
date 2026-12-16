# Route-data QA harness (HB-59)

Replays frozen edits of the saved City snapshot through the page's own `readCitySnapshot`, `checkCityCurb` and `nextRouteDate`, offline.

    node harnesses/route-data/replay.mjs --no-receipt
    node harnesses/route-data/replay.mjs --arm no-direction --no-receipt   # must exit 1 (also no-route-agreement, no-identity, no-expected-count, no-week-of-month, week-off-by-one, direction-either-way, identity-prefix, sign-age-31)
    node --test harnesses/route-data/test/route-data.test.mjs

Rules: CRITERIA.md. Receipt: receipt.json (checked with `--check-receipt`, which also fails on uncommitted changes to the engine, harness, rules, cases or CI gate).
