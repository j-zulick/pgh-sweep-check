# Pittsburgh Sweep Check v0.1.0

A driver can check one curb for one date using the exact sweeping sign and export a one-time reminder. Open [the demo](pgh-sweep-check.html) in a browser. The HTML includes the fixture and runs offline with no install.

## Try a decision

1. Choose **Try a sample block**. The fictional north curb shows September 14, 2026, 09:00–11:00 Eastern. Select **South** to see September 15, 11:00–13:00 Eastern.
2. Download the sample `.ics` and plain-text files. The calendar contains one event with a 30-minute alarm and UTC timestamps. Sample files are labeled.
3. Choose **Temporary restriction posted** and submit. The result holds and both export buttons disappear. Clear the sample and enter the actual block, curb, date, hours, and sign-check date. Check City holiday observance and temporary signs before creating a reminder. A real reminder requires an upcoming, resolved window.

For a real block, confirm the correct curb and sign arrows first. City policy sets April 1 through November 30 and cancels signed sweeping on an observed holiday. The pilot asks the driver to confirm holiday observance for the chosen date. It uses a 30-day cutoff between a sign check and the date under review. That cutoff is a pilot rule. A no-sweeping result describes the sweeping window only.

The separate Hamilton Avenue panel uses a City centerline snapshot to show estimated sweep dates. Rosedale Street to Mulford Street points east-southeast. The north curb is left, route `2SW10A-4M`. The south curb is right, route `2SW10B-4T`. Route dates have no posted hours and cannot generate a reminder by themselves. No curb sign was checked on this block.

To check a sign on this block, choose **Hamilton Ave, Rosedale St to Mulford St** as the evidence source. The page reads the saved City snapshot embedded in the HTML (observed December 4, 2026) before it uses a route. It checks the layer and service, the seven required fields and their types, exactly one complete segment, `carteid` 17398 and its streets, both route codes and the line direction that puts north on the left. Any failed check shows **City evidence unavailable**, infers no rule and offers no export. A posted sign date that disagrees with the curb's City route holds as a conflict. A matching sign still goes through the sign-date, season, holiday, temporary-sign and Eastern-time checks. Both download buttons rerun the check when clicked, so a hold or an edited field after an earlier result produces no file.

## Verify

Run `node --test check-sweep.mjs` from this directory. See [source checks and limits](SOURCES.md) for the reproducible query, geometry and policy. A second neighborhood and correction or cancellation handling depend on useful pilot evidence.
