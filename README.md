# CityMETER Population · 0.2.0

Monthly registered population by age for Thailand, provinces, districts and subdistricts, with age-sex pyramids for every area. The Thai entry is `/`, and the English entry is `/en/`. Paths are relative to the demo deployment directory.

## Preview and check

Serve the demo's **parent directory** over HTTP and open `/population/` or `/population/en/`. Use sibling checkouts or static snapshots at `administrativearea/` and `hospital/` for the packs and outlines. Their pins are in [the data method](DATA_METHOD.md). Keep them outside this repository.

```sh
npm test
python3 scripts/build-latest.py --source /path/to/administrativearea --check
python3 scripts/build-areas.py --source /path/to/hospital --check
python3 scripts/build-subdistricts.py --source /path/to/administrativearea --check   # needs the inputs in .cache/subdistricts
node scripts/check-population.mjs /path/to/administrativearea /path/to/CityMETER /path/to/hospital
node /path/to/CityMETER/scripts/check-new-demo.mjs . --family /path/to/administrativearea
```

`check-population.mjs` verifies source hashes, latest cells, sums, geography and all five trend documents per pack through the hub trend checker. See [handoff](handoff/VERIFICATION.md) for the preview routes and release boundary.
