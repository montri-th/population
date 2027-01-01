# Population review

**Release 0.6.11 (2027-01-01, cache tag `20270101-r5`):** citymeter-shell 0.16.0. The menu lists Condo for Sale, Condo for Rent and House for Sale, a link to a condominium or an estate of theirs opens it, and the list of what opens, grows or closes near a place names the place itself “here”. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.6.10 (2027-01-01, cache tag `20270101-r4`):** citymeter-shell 0.15.0. A map that cannot start says why in plain words, a part of the page whose files a site does not hold leaves itself out, the market section says where a register does not reach, and a new block in it lists what opens, grows or closes near the place, each row with its year and the page it was read from. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.6.9 (2027-01-01, cache tag `20270101-r1`):** citymeter-shell 0.14.0. The line under the answer that says use is counted also names the page of terms of use of the data. Otherwise shared code only: this page looks and works as before. This demo's own tests pass.

**Release 0.6.8 (2026-12-31, cache tag `20261231-r7`):** citymeter-shell 0.13.0. Shared code only: this page looks and works as before. This demo's own tests pass.

**Release 0.6.7 (2026-12-31, cache tag `20261231-r5`):** citymeter-shell 0.12.0: how much the page is used is counted in totals, without knowing who; a line under the answer says what is counted and turns it off. No data file changes. This demo's own tests pass.

**Release 0.6.6 (2026-12-31, cache tag `20261231-r1`):** citymeter-shell 0.11.0: a name typed opens what it means, every view has a short link to send, a place can be kept and set beside another, and the market section says its findings as cards with the people who live round a point. No data file changes. This demo's own tests pass.

Release 0.6.0 was published on 25 December 2026 after Administrative Area 0.16.0; 0.6.1 and 0.6.2 change no data file. The target URL in the product brief is the page's route on the CityMETER Pages site. Check the pinned source, shell bytes, monthly trend contract, outlines and portal file count with the commands in [README](../README.md).

## No link to GitHub (0.6.2 · cache tag 20261225-r32 · 2026-12-25)

The page and the documents it opens have no link to GitHub (`tests/no-github-link.test.js`). No data file changes.

## Release 0.6.0 on the public pages (2026-12-25)

- GitHub Pages at `42ea030`: all 249 published files have the bytes of the repository.
- citymeter.pages.dev: `release.json` population 0.6.0 · `42ea030` · `20261225-r30`; deploy run 51774470061, 300 of 300 checks of the live pages passed.
- The owner's Chrome with the real base map: Si Racha +5.8 % to December 2030 (352,000; 345,000–358,000) on citymeter.pages.dev; Chon Buri in English on github.io (Bang Lamung +7.3 %, Si Racha +5.8 %, Thailand −2.1 %). At 393 × 740 (an iframe on the live page) the map loads and nothing scrolls sideways. Nothing untranslated, no page error.
- Not tested: screen readers, real phones, Safari and Firefox.

## Today's count and wider ranges candidate (0.6.0 · cache tag 20261225-r30 · 2026-12-25)

- Routes: districts of Chon Buri `?at=CBI` · Bang Lamung `?at=CBI/D/2004` · Si Racha, the last five years `?at=CBI/D/2007&t=2020` · ตำบลบางละมุง `?at=CBI/S/200401&t=2018` · ตำบลสามกระทาย, filled `?at=PKN/S/770206&t=2020` · Bang Kaeo, two changes `?at=PLG/D/9309&t=2019` · Tha Muang, compared alike `?at=KRI/D/7106&t=2020` · ตำบลท่ามะขาม, its generations `?at=KRI/S/710104&t=2020&open=generations` · how accurate, from a district `?at=CBI/D/2004&open=history` · English `&lang=en` on any of them.
- Measured figures: all 1,001 province-Decembers (2013–2025) equal the register's files by single age and sex (`scripts/check-register.py`), and 96,474 subdistrict-Decembers equal its lines placed on today's subdistricts (`scripts/build-record.py`). Before this release ten province-Decembers and the places named in `DATA_METHOD.md` differed.
- Projection: the country, province and district figures are those of Administrative Area at the pinned commit; `scripts/build-projection.py` works all of them out again from the answers and stops on a difference, and the browser's method gives the same 20,120 figures.
- Ranges: 482,393 records of fifteen starts since December 2010. Leaving one start out, the range held 79.7–80.6 % by age group; the lowest cell held 79.2 %. The five recent starts miss by the same amounts on production's Decembers and on the register's lines.
- Builds: the subdistrict files (78), both register files, the record and the 82 projection files rebuilt byte for byte; the latest snapshot and the area names too.
- Tests: `npm test` 171 passed. The source check passed. The hub's new-demo checker passed all eleven checks with 249 of 250 published files.
- Layout (Claude, Chromium): 29 states in both languages at 360, 393, 820, 1024, 1280, 1366 × 640, 1440, 1600 × 803 and 1920 px, dark at 360 and 1280, every fold open, 522 views. No side scroll, clipped or overlapping text, text under 12 px, control under 44 px, name tag under the legend, untranslated text or page error. The family's shells 0.8.1 and 0.8.2 (two more entries in the dataset picker) came in after this audit; the tests were run again, and the layout at 360 and 1440 px in both languages.
- Preview in the owner's Chrome with the real base map, dark theme, 1563 px wide: Chon Buri, Si Racha in the past, Tha Muang in English; the figures and notes are those of the files, nothing untranslated, no page error.
- Not tested before the release: screen readers, real phones, Safari and Firefox.

## Repair and long back-test candidate (0.5.0 · cache tag 20261225-r6 · 2026-12-25)

- Routes: “แม่นแค่ไหน / How accurate” of the country `?open=history` · a province `?at=KKN&open=history` · from a subdistrict, which shows its province `?at=KKN/S/400114&open=history&m=population-age-60-plus` · Nong Khai, tested with Bueng Kan in its early starts `?at=NKI&open=history` · filled district `?at=BKK/D/1047&t=2015` · filled subdistrict `?at=UTT/S/530407&t=2013` · แขวง counted on its own from 2017 `?at=BKK/S/104702&t=2015` · the one gap left `?at=PKN/S/770206&t=2020` · English `&lang=en` on any of them.
- Register files: 2,447 files (December 1994–2025) read from the statistics site of the Department of Provincial Administration on 25 December 2026; each equals the size and SHA-256 taken when it was read. The build uses 2,219 of them, December 1997 on.
- Measured figures: of 1,001 province-Decembers (2013–2025), 991 equal the register's file by single age and sex, and 10 lack only the part of Sam Krathai the page names (`scripts/check-register.py`). Before the fill 983 were equal.
- Projection: every projected figure, parameter, band and tested miss is the same as in 0.4.0. The rebuilt files differ from it only in the measured rows of two districts and one subdistrict, the measured totals of Bangkok, Uttaradit and the country before December 2018 (and one person in December 2019), and the notes on them. The 82 projection files and both register files rebuild byte for byte.
- Second calculation of the long test: plain Python written apart from the build, with its own reader of the files. 35,600 projected figures (76 or 77 areas and the country, 25 starts, up to five years, four age groups) agree to the rounding of one person, and 8,992 counted figures are the same. The table's 560 pooled figures agree too, but for single cases that lie on the edge of the range.
- Tests: `npm test` 147 passed. The source check passed: 20,120 published figures reproduced by the browser's method, 8,364 districts and subdistricts drawn. The hub's new-demo checker passed all eleven checks with 246 of 250 published files.
- Layout (Claude, Chromium): 21 states in both languages at 360, 393, 820, 1024, 1280, 1440 and 1920 px, dark at 360 and 1280, every fold open, 294 views after the page was reworded, then 168 views of the changed states again after the last corrections, and 98 views (820 to 1920 px, among them 1366 × 640 and 1600 × 803) with a new check of the map's toolbar, legend, zoom and credit against each other. That check found the legend reaching under the toolbar on windows lower than about 890 px while the generations or the method were open, a fault since 0.4.0; the legend now gives up its slider and its key there, and the tray leaves the map 254 px. No side scroll, clipped or overlapping text, text under 12 px, control under 44 px, name tag under the legend, untranslated text or page error. The tested lines have 3:1 or more against every ground they lie on in both themes.
- Words: at the owner's request every sentence of the page was read again state by state (25 states) and rewritten in short everyday Thai and English, with the answer first. No figure changed with the words. “How accurate” opens with one answer (how many tries stayed within which size) and shows the straight line beside the method as bars.
- Use: the fourth view opens from its tab, from the panel and from the address; with the keyboard alone the starts can be stepped through to the first one, and the focus stays on the steps.
- Not tested: screen readers, real phones, Safari and Firefox, and the page at its public address.

## Family frame and generations candidate (0.4.0 · cache tag 20261225-r3 · 2026-12-25)

- Routes: country `/population/` · province `?at=KKN` · every subdistrict of a province `?at=KKN&by=S&t=2025` · district in the past `?at=KKN/D/4001&t=2015` · subdistrict `?at=KKN/S/400114` · subdistrict without a projection `?at=KKN/S/400101` · Bangkok before December 2017 `?at=BKK&t=2015` · redrawn แขวง `?at=BKK/S/103401&t=2015` · generations `?at=KKN&open=generations` · method `?at=KKN/D/4001&open=method` · table `?at=KKN&view=table` · changed assumption `?at=KKN&mig=0&births=flat` · English `?lang=en` on any of them.
- Data: the 80 files of `data/projection`, `data/places.json` and the golden cases, and the 78 files of `data/subdistricts`, rebuilt byte for byte from the production answers.
- Tests: `npm test` 140 passed. The source check passed: 20,120 published province and district figures reproduced by the browser's method, and 8,364 districts and subdistricts drawn, each with figures. The hub's new-demo checker passed all eleven checks with 242 of 250 published files.
- Second calculation: plain Python written apart from the build and the page, over the raw answers (7,436 subdistricts, 96,614 Decembers). Generations of eleven areas at four Decembers and the changes since 2013, 2014, 2015, 2016, 2017 and 2020: 718 comparisons, no difference. Which places the source lacks was decided again from the figures alone, by asking whether a late subdistrict's people came out of the rest of its district: the same five redrawn แขวง, and the same three gaps (Bang Na, Bang Bon, Tha Faek).
- Layout (Claude, Chromium): thirteen states in both languages at 360, 393, 820, 1024, 1280, 1440 and 1920 px, dark at 360 and 1280, every fold open, 182 views. No side scroll, clipped or overlapping text, text under 12 px, control under 44 px, name tag under the legend, untranslated text or page error.
- Use: the page was worked with the keyboard alone (year slider, search, opening an area, Escape up a level); the focus goes to the panel of the area opened. The play button runs once from December 2013 to December 2030 in 12 seconds and stops. Addresses of releases 0.1 to 0.3 open the same area and measure, and `/en/` sends to `?lang=en`.
- Left out on purpose: the comparison of two free months on the map. The page compares Decembers; the monthly chart stays.
- Not tested: screen readers, real phones, Safari and Firefox, and the page at its public address.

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
