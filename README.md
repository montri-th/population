# CityMETER Population · 0.3.0

Monthly registered population by age for Thailand, provinces, districts and subdistricts, with age-sex pyramids for every area and a projection to December 2030 tested on past years. The Thai entry is `/`, and the English entry is `/en/`. Paths are relative to the demo deployment directory.

## Preview and check

Serve the demo's **parent directory** over HTTP and open `/population/` or `/population/en/`. Use sibling checkouts or static snapshots at `administrativearea/` and `hospital/` for the packs, the published projection and the outlines. Their pins are in [the data method](DATA_METHOD.md). Keep them outside this repository.

```sh
npm test
python3 scripts/build-latest.py --source /path/to/administrativearea --check
python3 scripts/build-areas.py --source /path/to/hospital --check
python3 scripts/build-subdistricts.py --source /path/to/administrativearea --check   # needs the inputs in .cache/subdistricts
python3 -I scripts/build-projection.py --raw /path/to/answers --crosswalk /path/to/S.json --administrativearea /path/to/administrativearea --check   # needs numpy and the inputs outside Git
node scripts/check-population.mjs /path/to/administrativearea /path/to/CityMETER /path/to/hospital
node /path/to/CityMETER/scripts/check-new-demo.mjs . --family /path/to/administrativearea
```

`check-population.mjs` verifies source hashes, latest cells, sums, geography, all five trend documents per pack through the hub trend checker, and every published province and district projection against the method the browser runs. See [handoff](handoff/VERIFICATION.md) for the preview routes and release boundary.
