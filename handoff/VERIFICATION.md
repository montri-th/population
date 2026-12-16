# Population review

The work is a private review candidate. The target URL in the product brief is the route reserved for a later release.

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
