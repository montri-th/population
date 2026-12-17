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

