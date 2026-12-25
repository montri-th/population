# Population review

The work is a release candidate for the family menu (citymeter-shell 0.7.5): the repository and its pages become public when the owner approves the release. The target URL in the product brief is its route on the CityMETER Pages site.

- Thai desktop, country: `/population/`
- English, 393 px, dark, district: `/population/en/?at=BKK/D/1001&m=population-age-60-plus`
- Latest values and receipt: `data/latest.json`
- Check the pinned source, shell bytes, monthly trend contract and portal file count using the commands in [README](../README.md).

The current portal counts the root entry in its budget. Wiring the English subdirectory in the portal is part of the later coordinated publication. This candidate includes the English entry and keeps the root `?lang=en` fallback for family links.

## Candidate checks

- Template pinned in Starter 1.1.0: 128 tests passed before adaptation.
- Population candidate: 70 tests passed. The hub's new-demo checker passed all ten checks, including the 24 shell and shared files at 0.7.4 and 35 of 250 published files by its counting method.
- The source check verified 78 pack digests, 390 trend documents, 5,030 latest area-measure cells and 390 sums. The snapshot and area names rebuilt byte for byte. Geography matches the pack keys for all 77 provinces and 928 districts.
- Chromium preview covered both languages at 1440 and 393 px in both themes. Tested the root English fallback, area navigation, keyboard chart tips, the chart and map tables, both map modes and the definition-break state.

## Phase 2 candidate (0.2.0 · cache tag 20261217-r2 · 2026-12-17)

- Routes: Bangkok district `/population/?at=BKK/D/1047` (แขวง table), subdistrict `/population/en/?at=UTT/S/530101`, a name kept in Thai `/population/en/?at=BKK/S/104702`, Bangkok's December 2013 pyramid (167 of 180 แขวง).
- Data: 78 files in `data/subdistricts` rebuilt byte for byte; the subdistricts add up to the pinned packs for 833,800 measured district and province cells.
- Tests: `npm test` 79 passed · the source check passed · the hub's new-demo checker passed all ten checks with 115 of 250 published files.
- Chromium preview (Claude): Thai 1440 px light and dark, English 393 px light and dark; no side scroll or overflow, smallest text 12 px, no control under 44 px, no Thai on the English route except names that have no English form (marked `lang="th"`). Screen readers not tested.

## Projection candidate (0.3.0 · cache tag 20261225-r2 · 2026-12-25)

- Routes: country `/population/` · province `?at=KKN` · district `?at=KKN/D/4001` · subdistrict with an unusual group of young men `?at=KKN/S/400114` · subdistrict without a projection `?at=KKN/S/400101` · subdistrict under 1,000 people `?at=AYA/S/140404` · district whose register jumped `?at=CBI/D/2004` · Bangkok `?at=BKK/D/1001` · projected map `?mode=projected-change&year=2030` · changed assumption `/population/en/?at=KKN&mig=0&births=flat`.
- Data: the 79 files of `data/projection` and the golden cases rebuilt byte for byte from the 77 production answers. The answers equal the ones behind `data/subdistricts`. Subdistricts add up to the published districts before rounding.
- Tests: `npm test` 110 passed. The source check passed, with 20,120 published province and district figures reproduced by the browser's method. The hub's new-demo checker passed all eleven checks with 200 of 250 published files.
- Second calculation: plain Python written apart from the build, from the raw answers, for six subdistricts, their districts and the country. 240 figures, no difference.
- Chromium preview (Claude): Thai 1440 px dark and light and English 393 px for Thailand, Khon Kaen, Mueang Khon Kaen and Sila, each looked at; ten more layouts from 320 to 1920 px in both languages and themes with every fold open. No page error, side scroll, clipped text, text under 12 px, control under 44 px or Thai left on the English route except names with no English form. Six places in both languages were measured at thirteen widths from 320 to 1280 px: nothing overlaps, runs out of its box or breaks a figure or an English word over two lines (at 320–360 px the country's age table scrolls inside its fold). The new controls were used with the keyboard alone.
- Failure states: a missing index, a published file that does not load and a province file altered by one figure each give the notice and a retry, and the measured figures stay. Five areas chosen in a row leave the page of the last one. A province's own file is read when its pyramid comes near the view; Thailand and a province open with two small projection files.
- Not tested: screen readers, real phones, Safari and Firefox, and the page at its public address. `scripts/build-subdistricts.py --check` was not run in this round because its inputs were not at hand; the files it builds did not change.
