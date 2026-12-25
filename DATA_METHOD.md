# Population · Data method / วิธีนับ

## Registered people / คนในทะเบียน

The source of monthly counts at country, province and district level is the Administrative Area population pack from commit
`35344d8a54aa5ba05f5b21c891f5fe3312a0fbd9`. It contains civil registration snapshots. Counts follow house registration addresses, which may differ from where people live.
แพ็กนับคนตามที่อยู่ในทะเบียนบ้าน ไม่ใช่จำนวนคนที่อาศัยอยู่จริง

Time coverage in this release is January 2013–November 2026 (มกราคม 2556–พฤศจิกายน 2569), monthly, for Thailand, 77 provinces and 928 districts. The latest month and extraction times are taken from the pack. All series are stocks in people per area, with no rate or area denominator.

| ตัวชี้วัด / Measure | ID ในแพ็ก / Pack ID |
|---|---|
| คนในทะเบียนทั้งหมด / All registered people | `population` |
| อายุ 0–14 ปี / Ages 0–14 | `population-age-0-14` |
| อายุ 15–59 ปี / Ages 15–59 | `population-age-15-59` |
| อายุ 60 ปีขึ้นไป / Ages 60 and over | `population-age-60-plus` |
| ผู้หญิงอายุ 15–59 ปี / Women aged 15–59 | `population-female-15-59` |

The age groups cover people with an age in the register. Women aged 15–59 are a subset of ages 15–59. The all-ages source total can include records without an age.

## Monthly snapshot and trends / ค่ารายเดือนและแนวโน้ม

`data/latest.json` contains one month for every area and measure, with the source commit and SHA-256 of all 78 packs. `scripts/build-latest.py` reads committed bytes. It checks sums where all contributing values are measured and checks the country value in each province pack against the country pack.

The browser reads the same packs over the relative Administrative Area URL and verifies the bytes against the snapshot receipt. The trend uses the shared 0.7.4 renderer. A province compares with Thailand and a district with its province. Comparison graphs default to a common base month within each consistent definition, set to index 100. The table and the optional count axis show raw people counts. The country graph uses people. Definition breaks and gaps are retained. Ages and boundaries follow the pack's definitions. The source of the total series changes in October 2015. Bangkok has a further break from October 2017.

## Subdistricts and age pyramids / ตำบลและพีระมิดอายุ

`data/subdistricts/<province>.json` holds every subdistrict (ตำบล and แขวง) of one province: registered people every month from January 2013 to November 2026, and an age-sex pyramid for each December from 2013 to 2025 and for November 2026. The same file holds the pyramids of the province and its districts, added up from their subdistricts. `data/subdistricts/TH.json` is the index: months, the 14 pyramid snapshots, the 21 five-year bands (0–4 to 95–99 and 100+), the country pyramid, and the bytes and SHA-256 of each province file.
ไฟล์รายจังหวัดเก็บทุกตำบลและแขวง: คนในทะเบียนรายเดือน ม.ค. 2556 – พ.ย. 2569 และพีระมิดอายุ-เพศของเดือนธันวาคม 2556–2568 กับเดือน พ.ย. 2569

- Source: CityMETER production population answers with subdistrict detail, one per province, read 17 December 2026 between 01:17 and 01:28 (ICT). The answers, their receipts and the id-to-code table stay outside Git. Subdistricts are keyed by their public six-digit code.
- People: the subdistrict total, the same total the Administrative Area packs use for provinces and districts. A month the source does not have is no data (`null`), never zero: 7,109 subdistrict-months have no row and 10 have a total of 0.
- Pyramids: people with an age in the register, men then women, by five-year band. The source's ages cover single years 0 to 100 and over 100; the last band adds 100 and over 100. The area total equals the people in the pyramid plus non-Thai nationals, the central house register, people moving register and records without an age; `out` keeps that difference for each snapshot.
- A district, province or country pyramid adds up the subdistricts that have the month; `n` of `of` says how many. A country pyramid is given when every province has a pyramid for that round. The national coverage can still be partial if individual subdistricts are missing.
- Checks in the build: every subdistrict is mapped and named once; the subdistricts add up to the Administrative Area packs at the pinned commit for every measured district and province month and all five measures (833,800 cells equal, none differ); `--check` rebuilds the files byte for byte. `tests/subdistricts.test.js` checks hashes, states, every pyramid sum, and the latest month against `data/latest.json`.
- Names: Thai and English names from the production base info read 12 December 2026. Where it has no English name, the build takes it from the Administrative Area research sheet's แขวง names (150, Bangkok) or OpenGISData-Thailand `subdistricts.geojson` @ `fafcea1` (117, CC BY 4.0, DOPA-credited), each only where the Thai name is the same. 23 subdistricts have no English name in any of them and keep their Thai name.
- Not in this release: subdistrict outlines (the map stops at districts), monthly age groups for subdistricts (the pyramids give them each December and for the newest month), and any rate or density.

Read each age band from the centre (zero) outwards, with men on the left and women on the right.
Both sides and both snapshots use the same linear scale in people. The filled bars show the selected
snapshot (latest by default) and the dashed outlines show the comparison (the projected December 2030 by default, or December 2016 where age groups are not projected).
The table gives both sets of counts. Read the coverage and excluded people separately for each
snapshot. If a snapshot is missing, its table cells say “No data”. Where a province's district coverage
changed between the two snapshots (Bangkok before October 2017), the page marks the comparison; a district
or subdistrict pyramid keeps one definition.

อ่านพีระมิดจากศูนย์ตรงกลางออกไป ชายอยู่ด้านซ้าย หญิงอยู่ด้านขวา ใช้สเกลจำนวนคนเดียวกันทั้งสองเพศและทั้งสองรอบ
แท่งทึบแสดงรอบที่เลือก (เริ่มที่รอบล่าสุด) เส้นประแสดงรอบเปรียบเทียบ (เริ่มที่ประมาณการ ธ.ค. 2573 หรือ ธ.ค. 2559 ในพื้นที่ที่ไม่มีประมาณการรายช่วงอายุ)
เปิดตารางเพื่ออ่านจำนวนจริงทั้งสองรอบ และดูจำนวนตำบลที่รวมกับคนที่อยู่นอกพีระมิดของแต่ละรอบใต้กราฟ
ถ้ารอบใดขาดข้อมูล ตารางจะแสดง «ไม่มีข้อมูล» และถ้าจังหวัดนับเขตไม่ครบเท่ากันในสองรอบ (กรุงเทพฯ ก่อน ต.ค. 2560) หน้าจะระบุไว้ ส่วนพีระมิดของอำเภอและตำบลใช้นิยามเดียวตลอด

The district table follows the chosen measure. Beside the newest month it shows that month and the projected change from
December 2025 to December 2030 for each subdistrict; beside a projected map it shows December 2025, the projected December
and the change, all of people with an age, so each row adds up. With «ผลต่างระหว่างเดือน» / “Monthly change” chosen it shows all registered people and the end month minus the start month. A change requires both totals and a common counting definition. Select a name to open
the subdistrict's monthly trend, which compares it with its district using the original pack.
The trend leaves gaps for missing months, preserves measured zero and marks definition breaks. Age groups at subdistrict
level are available through the snapshots. The browser verifies the provincial file's bytes and SHA-256
against the index, then caches it in memory for reuse.

ตารางอำเภอแสดงตามตัวชี้วัดที่เลือก ปกติเป็นค่าเดือนล่าสุดกับผลต่างที่คาดจาก ธ.ค. 2568 ถึง ธ.ค. 2573 ของแต่ละตำบล ถ้าแผนที่เป็นประมาณการจะแสดงค่า ธ.ค. 2568 ประมาณการ และผลต่าง ถ้าเลือก «ผลต่างระหว่างเดือน» จะแสดงยอดทั้งหมดและเดือนปลายลบเดือนต้น
คำนวณผลต่างเมื่อมีค่าทั้งสองเดือนและใช้นิยามเดียวกัน กดชื่อตำบลเพื่อดูเส้นรายเดือนเทียบกับอำเภอจากแพ็กเดิม
กราฟเว้นช่วงที่ข้อมูลขาด และใช้พีระมิดเพื่อดูช่วงอายุของตำบล

## Projection to December 2030 / ประมาณการถึง ธ.ค. 2573

The page shows a projection of the people with an age in the register, December by December from 2026 to 2030, for all ages and for ages 0–14, 15–59 and 60 and over. It is a model result (`state: modelled`), never a measured or official figure and never a count of residents. Every view labels it «ประมาณการ» / “Projection” and draws it dashed. It ends in December 2030 because the back-test reaches five years.
หน้าเว็บแสดงประมาณการคนที่มีอายุในทะเบียนทุกเดือนธันวาคมถึงปี 2573 ทั้งทุกอายุและสามช่วงวัย เป็นผลจากแบบจำลอง ไม่ใช่ค่าที่วัดได้ ไม่ใช่ตัวเลขทางการ และไม่ใช่จำนวนคนที่อาศัยอยู่จริง ทุกจุดมีคำว่า «ประมาณการ» และใช้เส้นประ หยุดที่ปี 2573 เพราะทดสอบย้อนหลังได้ถึงห้าปี

| Level | Figures | Source |
| --- | --- | --- |
| Country, 77 provinces, 928 districts | the published projection, unchanged | Administrative Area `data/trend/population-projection` @ `0199b71`, read from the sibling path and checked by SHA-256 |
| 7,436 subdistricts | `data/projection/<PROVINCE>.json` | this repository, `scripts/build-projection.py` |

**What is counted.** People with an age in the register, the people of the pyramids. The register's total on top of the page is larger: it also holds non-Thai nationals, the central house register and people moving register.

**Method (M9h).** For each single age and sex, the people who arrive at that age are divided by the people one year younger a year before, added up over the base years. The base December moves up one year at a time by these ratios. Births are the women aged 15–49 times the area's births per woman, whose recent yearly trend shrinks to nine tenths of the year before (φ = 0.9). The country, provinces and districts use three base years (December 2022–2025), and each level is scaled to the one above by single age and sex. This build reproduces every published figure of those levels from the same answers and stops if one differs.

**Subdistricts differ in two ways, both chosen by the back-test.** They use five base years (December 2020–2025), and they take the birth trend and the share of boys of their district with their own level of births, because a few dozen births a year show no trend of their own. Each district's subdistricts are then scaled to its published figures by single age and sex, so before rounding they add up to it exactly.

**Changing an assumption.** `js/projection-model.js` runs the same method in the browser from the parameters in `data/projection`. At the recommended setting it gives the published figures to the person. Net migration can be none, as in recent years, or 1.5 times: it scales how far the area's ratios differ from the country's, and a ratio never goes below 0. For Thailand only the birth rate can change, because the country's ratios are the yardstick. The birth rate can follow its slowing trend or stay as now. The reconciliation of the published figures is kept cell by cell, so areas under a changed assumption need not add up. A changed assumption has not been tested: the page says so, shows the recommended line as its reference and draws no band. The setting is in the address (`mig=0`, `mig=150`, `births=flat`). The map and the ranking keep the recommended setting.

### Back-test / ผลทดสอบย้อนหลัง

Starts every December from 2020 to 2024, one to five years ahead, nationwide, each scaled to the district projection of the same start and never to actual figures. Miss = (projected − actual) ÷ actual; the table gives the median of its size. Limits: all ages 3 %, ages 0–14 8 %, and a band that holds 75–85 % of actual values on average (set A of the TS-50 back-test report). That set names no limit for 15–59 and 60 and over; this build holds them to 3 %. The build stops when a shown class misses a limit. Thirteen Bangkok subdistricts counted only from autumn 2017 are left out of the December 2020 and 2021 starts, whose base years they miss.

| Subdistricts, five years ahead | Tests | All ages | 90th pct. | Ages 0–14 | 15–59 | 60 and over | Shown |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| under 2,500 | 342 | 1.76 % | 4.83 % | 5.62 % | 1.88 % | 2.38 % | yes |
| 2,500–4,999 | 1,727 | 1.13 % | 3.00 % | 3.66 % | 1.23 % | 1.66 % | yes |
| 5,000–9,999 | 3,438 | 0.97 % | 2.43 % | 3.15 % | 0.98 % | 1.23 % | yes |
| 10,000–19,999 | 1,169 | 0.85 % | 2.67 % | 2.79 % | 0.88 % | 1.04 % | yes |
| 20,000 and over | 255 | 1.35 % | 4.27 % | 3.19 % | 1.62 % | 1.16 % | yes |
| special population | 74 | 1.78 % | 5.29 % | 2.96 % | 2.82 % | 1.14 % | yes |
| register not steady | 418 | 4.19 % | 13.78 % | 6.78 % | 4.73 % | 2.21 % | no |

| Variant, five years ahead | All ages: under 2,500 · 5,000–9,999 · 20,000 and over | Ages 0–14: under 2,500 · 5,000–9,999 · 20,000 and over |
| --- | --- | --- |
| published: five base years, the district's birth trend | 1.76 % · 0.97 % · 1.35 % | 5.62 % · 3.15 % · 3.19 % |
| the method as written, five base years | 1.86 % · 1.02 % · 1.30 % | 8.47 % · 3.99 % · 3.25 % |
| three base years, the district's birth trend | 1.90 % · 1.02 % · 1.38 % | 5.89 % · 3.37 % · 2.98 % |
| the method as written, three base years | 2.14 % · 1.15 % · 1.38 % | 10.02 % · 4.90 % · 3.24 % |
| a straight line | 2.32 % · 1.99 % · 2.24 % | 10.13 % · 7.46 % · 7.94 % |
| today's figure held | 3.23 % · 2.09 % · 4.02 % | 19.97 % · 18.30 % · 19.66 % |

สรุป: ตำบลที่แสดงประมาณการคลาดกลาง 0.9–1.8% ที่ยอดรวม และ 2.8–5.6% ที่เด็ก 0–14 ปี เมื่อทดสอบล่วงหน้าห้าปี ดีกว่าการลากเส้นตรงและการถือค่าเดิมทุกขนาด ตำบล 353 แห่งที่ทะเบียนของตำบลหรืออำเภอเปลี่ยนเกิน 3% ในปีเดียวคลาดเกินเกณฑ์ จึงไม่แสดง กลุ่มนี้มีคน 4.69 ล้านคน หรือ 7.3% ของทั้งหมด

- **Not shown: 353 of 7,436 subdistricts.** Their register moved 3 % or more in one of the five base years, or their district's did in one of three. A jump like this can be a change of registration rather than people moving home (our inference): one subdistrict went from 11,801 to 28,645 in a year while another lost 15,286. This class misses by 4.2 %, over the limit. In December 2025 these places held 4.69 million people, 7.3 % of everyone counted here; Bangkok has 36 of them, Chon Buri 32, Chiang Mai 21 and Rayong 17. The page says why and shows the measured figures. They still count in the scaling to the district.
- **Total only: 17 subdistricts under 1,000 people.** Five years ahead rests on 16 tests with a median miss of 3.2 %, just over the limit that their size class meets as a whole (1.76 %). The page gives their all-ages total with a warning and no age groups.
- **Special populations: 130 subdistricts** whose register holds at least 1.3 times as many men as women aged 19–23 and 100 more (80 of them also fall every April and October). 93 are shown, with a warning and a band of their own. The sign comes from the figures alone and names no institution.
- **11 published districts moved 3 % or more in one of their three base years.** The same method missed such districts by 5.7 % (23 tests) against 0.6 % for the others. Their published figures and bands are shown unchanged, with a warning beside the finding and in the ranking.
- **Bands.** The 80th percentile of the miss by group, class and years ahead (q), never narrower further out; the actual value then lies between projection ÷ (1 + q) and projection ÷ (1 − q). Leaving one start out, the band held 79.8 %–79.9 % of the values it was not built from. The weakest single start held 59.6 % (60 and over, 20,000 people or more, one year ahead from December 2020). Five years ahead has one start, so half of the provinces were tested against the other half: 76.6 % at the lowest.
- **The newest month.** Read at November 2026, which had no part in choosing the method, the projection was 0.26 % off at the median for all ages and 0.86 % for ages 0–14 (7,083 subdistricts).
- **Age structure.** Five years ahead 2.65 of 100 people stand in the wrong five-year band by sex in places under 2,500 people and 1.18 in places of 10,000–19,999; keeping today's structure would put 7.79 and 5.94 there. Read the shape of the projected pyramid, not single bars.

### Where it loses / จุดอ่อน

- Children are projected too high on average in every shown class (mean miss +1.5 % at 5,000–9,999 people): births have fallen faster than the slowing trend.
- For places of 20,000 people or more, three base years do a little better on ages 0–14 (2.98 % against 3.19 %), and the method as written on all ages (1.30 % against 1.35 %). One setting is kept for all sizes.
- All starts lie across COVID-19, and five years ahead rests on one start, December 2020.
- A new estate, a closed institution or a change of registration after December 2025 is not in the figures. The band is a record of past misses, not a promise.
- A projection is no evidence of spending, customers, sales or footfall.

### Generations / คนแต่ละรุ่น

The card compares four generations (born 1946–1964, 1965–1980, 1981–1996, 1997–2012; age in December, so a birth year can be one off) with the province, or a province with Thailand. *Times the share* is the generation's share of the area's people divided by its share in the larger area. *Five years* is the people of the generation in December 2025 divided by those in December 2020, over the same figure of the larger area: 1 means it changed as much as there, more than 1 that this place now holds a larger part of that generation. Deaths and moves are not separated, so it does not say who moved or why. Groups under 300 people are left out.

### Files and rebuild

`data/projection/TH.json` holds the settings, bands, tested misses, the country's parameters, the province figures and the SHA-256 of every other file; `<PROVINCE>.json` holds each area's parameters (base ages, sums behind the ratios, births) and the subdistrict figures, and is read only when a view needs it; `backtest.json` holds the evidence. The answers are the ones behind `data/subdistricts`, byte for byte, and stay outside Git.

```sh
python3 -I scripts/build-projection.py --raw <answers> --crosswalk <S.json> --administrativearea <clone> --check   # needs numpy
```

## Map / แผนที่

The country map shows provinces and a selected province shows its districts. The map table lists those same areas, values and states. A map displays the newest month, the signed difference in people between two chosen months, the projected people of a December from 2026 to 2030, or their difference from December 2025. Projected maps carry the word «ประมาณการ» / “Projection” and dashed outlines. A difference requires two observed values within the same source definition. Missing, suppressed, pending and out-of-scope states have distinct patterns and text. A definition break also has a distinct pattern and label.

The absolute-count scale uses the 41 LDS 0.9.7 `count` samples on a linear domain from zero to the largest observed count in the view. The change scale uses the 41 `delta` samples on a symmetric linear domain covering the greatest absolute change in the view, with exact zero at sample 20. Discrete map fills select the nearest approved LUT sample; the first signed bin on either side reserves the midpoint for exact zero. The bounds are derived from the data being mapped, including all observed outliers. Colours keep exactly the same HEX values in both themes. Outlines, text values, patterns and the table supplement colour.

The province outlines come from Administrative Area at the pack commit. District outlines follow the public Hospital boundary frames at commit `54d5cb29aaf3dad19ada052fddcc6b4d2714dcdc`. The source frame snapshots are dated 23 October 2026. The browser loads outlines from their sibling demos. Codes are joined exactly against the register catalogue. The map uses a local equirectangular display projection with longitude scaled at the view's centre latitude. Outlines are generalised for display and navigation. The bilingual names use the same Hospital boundary index, whose English names credit OpenGISData-Thailand (CC BY 4.0). For Wiang Kao, the English spelling is from the [Royal Society's district directory](https://www.orst.go.th/FILEROOM/CABROYINWEB/DRAWER004/GENERAL/DATA0000/00000804.PDF#page=25).
