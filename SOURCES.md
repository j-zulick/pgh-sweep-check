# Sweep Check source checks

Observed December 4, 2026 ET using the Mac Work shell and connected Chrome. Chrome rendered the exact corrected goal query and one usable JSON feature. The Work shell returned curl exit 6, DNS resolution failure. The offline visitor flow uses manual entry and an original fictional block. Scheduled refresh and an independently dated curb sign are still open.

```sh
curl --fail --silent --show-error --connect-timeout 5 --max-time 15 --get \
  'https://services1.arcgis.com/YZCmUqbcsUpOKfj7/arcgis/rest/services/PavementPublic/FeatureServer/0/query' \
  --data-urlencode "where=sweep_left <> '' AND sweep_right <> ''" \
  --data-urlencode 'outFields=carteid,streetname,fromstreet,tostreet,sweep_left,sweep_right' \
  --data-urlencode 'orderByFields=OBJECTID_1' \
  --data-urlencode 'returnGeometry=false' \
  --data-urlencode 'resultRecordCount=1' \
  --data-urlencode 'f=json'
```

The result was `carteid=17398`, `HAMILTON AVE`, `ROSEDALE ST` to `MULFORD ST`, `sweep_left=2SW10A-4M`, `sweep_right=2SW10B-4T`. `carteid` and `OBJECTID_1` are distinct. A bounded probe for `OBJECTID_1=17398 AND sweep_left IS NOT NULL AND sweep_right IS NOT NULL` returned West Woodland Road with two empty strings. The parser trims strings and holds blank, null and unsupported codes.

The [Hamilton geometry query](https://services1.arcgis.com/YZCmUqbcsUpOKfj7/arcgis/rest/services/PavementPublic/FeatureServer/0/query?where=streetname%3D%27HAMILTON+AVE%27+AND+fromstreet%3D%27ROSEDALE+ST%27+AND+tostreet%3D%27MULFORD+ST%27+AND+sweep_left+IS+NOT+NULL+AND+sweep_left+%3C%3E+%27%27+AND+sweep_right+IS+NOT+NULL+AND+sweep_right+%3C%3E+%27%27&outFields=OBJECTID_1%2Cobjectid%2Cobjectid_2%2Cstreetcl_i%2Cunique_id%2Cuniqueidse%2Cstreetname%2Cfromstreet%2Ctostreet%2Clleft%2Chleft%2Clrgt%2Chrgt%2Csweep_left%2Csweep_right&outSR=4326&returnGeometry=true&resultRecordCount=2&f=pjson) returned one path from Rosedale at `[-79.886016321389, 40.4520069138265]` to Mulford at `[-79.8856045174931, 40.4519138733592]`. Longitude increases and latitude decreases. Left faces north of the line, with odd addresses 7833–7835. Right faces south, with even addresses 7834–7836. The adjoining Hamilton features meet the respective endpoints within roughly one meter.

The [City/WPRDC centerline mirror](https://data.wprdc.org/dataset/pittsburgh-street-centerlines) lists CCZero and defines left and right relative to the drawn line. This private candidate records the single public sample and source attribution. A future public real-block claim needs an actual sign observation and its reuse scope checked. The City’s [sweeping policy](https://www.pittsburghpa.gov/Resident-Services/Road-Maintenance/Street-Maintenance/Street-Sweeping) and [March 31, 2026 bulletin](https://content.govdelivery.com/accounts/PAPITT/bulletins/410d2fd) establish the season. The [City collection calendar](https://www.pittsburghpa.gov/Resident-Services/Trash-Recycling/Collection-Schedule-and-Newsletter) lists some upcoming observed dates, including Thanksgiving on November 26, 2026. No year-wide holiday table ships in the candidate.

## Saved snapshot in the page

A second bounded read on December 4, 2026 at 22:22 UTC from the Mac shell used `where=carteid='17398'` with `OBJECTID_1`, the six fields above, `outSR=4326`, `returnGeometry=true` and `resultRecordCount=2`. It returned one feature, `OBJECTID_1=39`, with every field as `esriFieldTypeString` except `OBJECTID_1` (`esriFieldTypeOID`). The three-point path starts and ends at the coordinates above. Layer 0 metadata named it `Pavement Feature Layer`, last edited November 18, 2026. The page embeds that response as the `city-snapshot` JSON block, reduced to field names and types, with a `source` record for the service, layer, date, query and expected feature count of 1. The tests and the page use only that saved copy. Neither calls the City service, and a later change to the live layer does not change the accepted result. To refresh, rerun the query, replace the JSON block and source date, and run `node --test check-sweep.mjs`.
