# CityMETER Population · 0.6.0

Where registered people increase or decrease, at which ages and in which generations: every December from 2013 to 2025 as measured, counted by today's areas, and a tested projection to December 2030, for Thailand, 77 provinces, 928 districts and 7,436 subdistricts, with “แม่นแค่ไหน / How accurate” for readers who want to know how far to trust it: the same method run on 21 past years since 2000 and read against what happened. One page in Thai; `?lang=en` reads it in English (`/en/` of earlier releases sends there).

- [Product statement](PRODUCT_STATEMENT.md): the question, who it is for and what the page must do
- [Data method](DATA_METHOD.md): sources, what production lacks or counted elsewhere and how it is put right, the projection, its tests and its limits
- [Rules for changes](AGENTS.md) and [the review record](handoff/VERIFICATION.md)

## Preview and check

Serve the demo's **parent directory** over HTTP and open `/population/`. The page reads sibling demos by relative address: `administrativearea/` (monthly packs, published projection, province outlines) and `pharmacy/` (district and subdistrict outlines).

```sh
npm test
python3 scripts/build-pages.py                                                       # after adding a module, or with --tag for a release
python3 scripts/build-latest.py --source /path/to/administrativearea --check
python3 scripts/build-areas.py --source /path/to/hospital --check
python3 scripts/build-subdistricts.py --source /path/to/administrativearea --check   # needs the inputs in .cache/subdistricts
python3 -I scripts/build-history.py --register /path/to/register-files --administrativearea /path/to/administrativearea --check   # needs numpy and the register's files outside Git
python3 -I scripts/build-record.py --register /path/to/register-files --raw /path/to/answers --crosswalk /path/to/S.json --names /path/to/base-answers --administrativearea /path/to/administrativearea --check   # the same; before build-projection.py
python3 -I scripts/build-projection.py --raw /path/to/answers --crosswalk /path/to/S.json --administrativearea /path/to/administrativearea --check   # needs numpy and the inputs outside Git
python3 -I scripts/check-register.py --register /path/to/register-files --raw /path/to/answers --crosswalk /path/to/S.json --administrativearea /path/to/administrativearea   # the measured Decembers against the register's files
node scripts/check-population.mjs /path/to/administrativearea /path/to/CityMETER /path/to/hospital /path/to/pharmacy
node /path/to/CityMETER/scripts/check-new-demo.mjs . --family /path/to/administrativearea
```

## Where things are

| File | What it does |
| --- | --- |
| `js/app.js` | state, loading, the map, the controls |
| `js/address.js`, `js/context.js` | the address, and what the page shows for one state (pure) |
| `js/years.js`, `js/readings.js` | every December of any area, and one December read against another |
| `js/panel.js`, `js/tray.js`, `js/cohort-view.js`, `js/history-view.js`, `js/projection-view.js` | the panel, the tray, the generation and method pictures, “How accurate”, the projection's words and chart |
| `js/projection-model.js` | the projection in the browser, equal to the published figures |
| `js/shell/` | the family's shared code, byte for byte |
