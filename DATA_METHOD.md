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

The browser reads the same packs over the relative Administrative Area URL and verifies the bytes against the snapshot receipt. The trend uses the shared renderer (`js/shell/trend.js`). A province compares with Thailand and a district with its province. Comparison graphs default to a common base month within each consistent definition, set to index 100. The table and the optional count axis show raw people counts. The country graph uses people. Definition breaks and gaps are retained. Ages and boundaries follow the pack's definitions. The source of the total series changes in October 2015. Bangkok has a further break from October 2017, because the packs do not have Bang Na and Bang Bon before it (see *What production lacks*). The monthly chart is folded in the panel; the rest of the page reads one December against another.

## Subdistricts and age pyramids / ตำบลและพีระมิดอายุ

`data/subdistricts/<province>.json` holds every subdistrict (ตำบล and แขวง) of one province: registered people every month from January 2013 to November 2026, and an age-sex pyramid for each December from 2013 to 2025 and for November 2026. The same file holds the pyramids of the province and its districts, added up from their subdistricts. `data/subdistricts/TH.json` is the index: months, the 14 pyramid snapshots, the 21 five-year bands (0–4 to 95–99 and 100+), the country pyramid, and the bytes and SHA-256 of each province file.
ไฟล์รายจังหวัดเก็บทุกตำบลและแขวง: คนในทะเบียนรายเดือน ม.ค. 2556 – พ.ย. 2569 และพีระมิดอายุ-เพศของเดือนธันวาคม 2556–2568 กับเดือน พ.ย. 2569

- Source: CityMETER production population answers with subdistrict detail, one per province, read 17 December 2026 between 01:17 and 01:28 (ICT). The answers, their receipts and the id-to-code table stay outside Git. Subdistricts are keyed by their public six-digit code.
- People: the subdistrict total, the same total the Administrative Area packs use for provinces and districts. A month the source does not have is no data (`null`), never zero: 7,109 subdistrict-months have no row and 10 have a total of 0.
- Pyramids: people with an age in the register, men then women, by five-year band. The source's ages cover single years 0 to 100 and over 100; the last band adds 100 and over 100. The area total equals the people in the pyramid plus non-Thai nationals, the central house register, people moving register and records without an age; `out` keeps that difference for each snapshot.
- A district, province or country pyramid adds up the subdistricts that have the month; `n` of `of` says how many. A country pyramid is given when every province has a pyramid for that round. The national coverage can still be partial if individual subdistricts are missing.
- Checks in the build: every subdistrict is mapped and named once; the subdistricts add up to the Administrative Area packs at the pinned commit for every measured district and province month and all five measures (833,800 cells equal, none differ); `--check` rebuilds the files byte for byte. `tests/subdistricts.test.js` checks hashes, states, every pyramid sum, and the latest month against `data/latest.json`.
- Names: Thai and English names from the production base info read 12 December 2026. Where it has no English name, the build takes it from the Administrative Area research sheet's แขวง names (150, Bangkok) or OpenGISData-Thailand `subdistricts.geojson` @ `fafcea1` (117, CC BY 4.0, DOPA-credited), each only where the Thai name is the same. 23 subdistricts have no English name in any of them and keep their Thai name.
- Not in this release: monthly age groups for subdistricts (they have one figure each December and in the newest month) and any rate or density.

Read each age band from the centre (zero) outwards, with men on the left and women on the right.
Both sides and both snapshots use the same linear scale in people. The filled bars show the selected
snapshot and the dashed outlines the comparison. By default they follow the year on view: December 2025 against the projected year ahead, or an earlier year against December 2025.
The table gives both sets of counts. Read the coverage and excluded people separately for each
snapshot. If a snapshot is missing, its table cells say “No data”. Where a province's district coverage
changed between the two snapshots (Bangkok before October 2017), the page marks the comparison; a district
or subdistrict pyramid keeps one definition.

อ่านพีระมิดจากศูนย์ตรงกลางออกไป ชายอยู่ด้านซ้าย หญิงอยู่ด้านขวา ใช้สเกลจำนวนคนเดียวกันทั้งสองเพศและทั้งสองรอบ
แท่งทึบแสดงรอบที่เลือก เส้นประแสดงรอบเปรียบเทียบ ค่าเริ่มต้นตามปีที่เลือกบนหน้า
เปิดตารางเพื่ออ่านจำนวนจริงทั้งสองรอบ และดูจำนวนตำบลที่รวมกับคนที่อยู่นอกพีระมิดของแต่ละรอบใต้กราฟ
ถ้ารอบใดขาดข้อมูล ตารางจะแสดง «ไม่มีข้อมูล» และถ้าจังหวัดนับเขตไม่ครบเท่ากันในสองรอบ (กรุงเทพฯ ก่อน ต.ค. 2560) หน้าจะระบุไว้ ส่วนพีระมิดของอำเภอและตำบลใช้นิยามเดียวตลอด

A subdistrict's monthly chart compares its registered total with its district from the original pack. The trend leaves gaps for
missing months, preserves measured zero and marks definition breaks. The browser verifies the provincial file's bytes and SHA-256
against the index, then caches it in memory for reuse.

กราฟรายเดือนของตำบลเทียบยอดทั้งหมดกับอำเภอจากแพ็กเดิม เว้นช่วงที่ข้อมูลขาด

## One December against another / เทียบเดือนธันวาคม

The page has one year and one age group on view, and every part of it reads the same thing (`js/readings.js`, `js/context.js`):

| Year on view | Reading | State |
| --- | --- | --- |
| December 2026–2030 | change from December 2025 to that year, with its 80 % range | modelled |
| December 2025 | how many people there are | measured |
| December 2013–2024 | change from that year to December 2025 | measured at both ends |

A change ahead counts as a gain or a loss only when December 2025 lies outside the range. Otherwise the page says it cannot tell yet: in December 2030 that is 8 of the 77 provinces, 120 of the 928 districts and 1,563 of the 7,083 subdistricts shown.
หน้ามีปีเดียวและช่วงอายุเดียวที่เลือกอยู่ ทุกส่วนอ่านค่าเดียวกัน การเปลี่ยนในอนาคตนับว่าเพิ่มหรือลดเมื่อค่า ธ.ค. 2568 อยู่นอกช่วงคลาดเคลื่อนเท่านั้น ไม่เช่นนั้นหน้าจะบอกว่ายังไม่ชัด

People are those with an age in the register, the same count at both ends and in the projection. Every measured December by single age comes from the production answers behind `data/subdistricts` and, for the few rows production does not have, from the register's own files (see *What production lacks*): `data/projection/years.json` holds the country and the provinces, and field `h` of `data/projection/<PROVINCE>.json` every subdistrict; a district adds up its subdistricts, and its field `x` holds the people counted for the district but for none of its subdistricts.

*What changes the number* splits the change of a group by single age, over the span on view: people who reach its first age (or are born), people who pass its last age, and the net change of those who stay in it. The three add up to the whole change. The last one holds deaths, moves in and out and corrections of the register together; they are not separated.

### What production lacks, and the register's own files / ส่วนที่ขาด และไฟล์ของทะเบียนเอง

The figures of CityMETER production start from open files of the Department of Provincial Administration (กรมการปกครอง · สถิติจำนวนประชากรแยกรายอายุ, `stat.bora.dopa.go.th`): one text file per province and December, with men and women by single age for every registry office and its subdistricts. This build read them on 25 December 2026. Of the 1,001 province-Decembers from 2013 to 2025, 983 are the same in production by single age and sex. The other 18 differ only by the parts below, each traced to its rows in the files.

| Part | Decembers production lacks | People, first → last of them | On the page |
| --- | --- | ---: | --- |
| เขตบางนา, Bangkok (1047) | 2013–2016, and 600 people of 2017 | 92,781 → 89,508 | filled from the file |
| เขตบางบอน, Bangkok (1050) | 2013–2016, 353 people of 2017 and one of 2019 | 104,061 → 104,142 | filled from the file |
| ตำบลท่าแฝก, Uttaradit (530407; the files list it under อำเภอท่าปลา) | 2013–2014 | 4,422 → 4,433 | filled from the file |
| the part of ตำบลสามกระทาย (770206), Prachuap Khiri Khan, inside เทศบาลตำบลไร่ใหม่ | 2013–2022 | 1,394–1,472 a year | not filled: compared like for like |

- **Filled.** `data/register/fill.json` keeps the rows with the name, size and SHA-256 of their files. They enter the measured Decembers of the district, the province and the country, and nothing else: no projection, band, tested miss or base year uses them, and every projected figure is the same as before. Before 2017 the two Bangkok districts have one แขวง row each, for the whole district, so their แขวง of today show nothing before they were counted on their own. The panel names the Decembers that hold filled people (where they are a thousandth of the area or more). From December 2015 to December 2025 Bangkok lost 4.2 %; without the fill it would seem to lose 0.7 %.
- **Not filled.** In the files, the municipality of ไร่ใหม่ holds ตำบลไร่ใหม่ and a second row without a name. Production adds that row to ตำบลสามกระทาย from December 2023 and has it nowhere before, so the subdistrict seems to grow 15 % and อำเภอกุยบุรี 3.25 % in that year. These Decembers are base years of the published projection, which is Administrative Area's and is not changed here. Until it is rebuilt with the row, the page breaks the line there, compares earlier years without the part and names it. The six subdistricts of the district stay without a projection because of this step.
- **Thirteen แขวง counted from late 2017** have no figures before (`created` in `years.json`). **Five แขวง redrawn then** (Bang Chak, Sam Sen Nai, Din Daeng, Suan Luang, Saphan Sung) held the areas that split off from them; their figures before December 2017 are on another outline and are not shown (`redrawn`). Their districts go on without a break.
- The monthly chart and the age-sex pyramids keep production's figures. They still lack these parts and mark the break.
- `scripts/check-register.py` compares every province-December with the files again and stops on any difference but the named gap. `register_history` in `scripts/build-projection.py` still finds late and redrawn subdistricts from the figures alone, so a new gap would show.
- A register that moved a tenth or more in one year inside the span is named with its year on the panel; it can be a transfer or a correction, and a span that crosses it is not a trend.

ตัวเลขในระบบ CityMETER มาจากไฟล์เปิดของกรมการปกครอง เมื่อเทียบ 1,001 ชุด (77 จังหวัด × 13 ปี) แยกอายุและเพศ ตรงกัน 983 ชุด ที่ต่างกันคือสี่ส่วนในตาราง หน้าเติมเขตบางนา เขตบางบอน และตำบลท่าแฝกจากไฟล์ต้นทางแล้ว ส่วนของตำบลสามกระทายยังไม่เติม เพราะเป็นปีฐานของประมาณการที่เผยแพร่ไปแล้ว หน้าจึงเทียบเฉพาะส่วนที่มีข้อมูลทั้งสองปีและบอกไว้

## Projection to December 2030 / ประมาณการถึง ธ.ค. 2573

The page shows a projection of the people with an age in the register, December by December from 2026 to 2030, for all ages and for ages 0–14, 15–59 and 60 and over. It is a model result (`state: modelled`), never a measured or official figure and never a count of residents. Every view labels it «ประมาณการ» / “Projection” and draws it dashed. It ends in December 2030 because the back-test reaches five years.
หน้าเว็บแสดงประมาณการคนที่มีอายุในทะเบียนทุกเดือนธันวาคมถึงปี 2573 ทั้งทุกอายุและสามช่วงวัย เป็นผลจากแบบจำลอง ไม่ใช่ค่าที่วัดได้ ไม่ใช่ตัวเลขทางการ และไม่ใช่จำนวนคนที่อาศัยอยู่จริง ทุกจุดมีคำว่า «ประมาณการ» และใช้เส้นประ หยุดที่ปี 2573 เพราะทดสอบย้อนหลังได้ถึงห้าปี

| Level | Figures | Source |
| --- | --- | --- |
| Country, 77 provinces, 928 districts | the published projection, unchanged | Administrative Area `data/trend/population-projection` @ `0199b71`, read from the sibling path and checked by SHA-256 |
| 7,436 subdistricts | `data/projection/<PROVINCE>.json` | this repository, `scripts/build-projection.py` |

**What is counted.** People with an age in the register, the people of the pyramids. The whole register, which the page gives beside December 2025, is larger: it also holds non-Thai nationals, the central house register and people moving register.

**Method (M9h).** For each single age and sex, the people who arrive at that age are divided by the people one year younger a year before, added up over the base years. The base December moves up one year at a time by these ratios. Births are the women aged 15–49 times the area's births per woman, whose recent yearly trend shrinks to nine tenths of the year before (φ = 0.9). The country, provinces and districts use three base years (December 2022–2025), and each level is scaled to the one above by single age and sex. This build reproduces every published figure of those levels from the same answers and stops if one differs.

**Subdistricts differ in two ways, both chosen by the back-test.** They use five base years (December 2020–2025), and they take the birth trend and the share of boys of their district with their own level of births, because a few dozen births a year show no trend of their own. Each district's subdistricts are then scaled to its published figures by single age and sex, so before rounding they add up to it exactly.

**Changing an assumption.** `js/projection-model.js` runs the same method in the browser from the parameters in `data/projection`. At the recommended setting it gives the published figures to the person. Net migration can be none, as in recent years, or 1.5 times: it scales how far the area's ratios differ from the country's, and a ratio never goes below 0. For Thailand only the birth rate can change, because the country's ratios are the yardstick. The birth rate can follow its slowing trend or stay as now. The reconciliation of the published figures is kept cell by cell, so areas under a changed assumption need not add up. A changed assumption has not been tested: the page says so, shows the recommended line as its reference and draws no band. The setting is in the address (`mig=0`, `mig=150`, `births=flat`). The map, the rankings, the generations and the method keep the recommended setting.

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
- All starts lie across COVID-19, and five years ahead rests on one start, December 2020. For the country and the provinces the long test below adds 20 more starts; districts and subdistricts have no figures before December 2013 to do the same.
- A new estate, a closed institution or a change of registration after December 2025 is not in the figures. The band is a record of past misses, not a promise.
- A projection is no evidence of spending, customers, sales or footfall.

### The long test: 21 starts since 2000 / ลองทายอดีต 21 ครั้งตั้งแต่ปี 2543

The register's files give single ages from December 1997, so the published method (M9h, three base years) can be run as if from any December since 2000 and read against what the register counted later. `scripts/build-history.py` does this for the country and the provinces: 25 starts to December 2024, 21 of them with a full five years, each scaled to the country's projection of the same start and never to actual figures. The view “แม่นแค่ไหน / How accurate” of the tray shows it for the province on view: one answer (how many tries stayed within which size, the smallest of 1, 2, 3, 5, 10 and 20 % that two tries in three stayed within), every start's projected path beside the register, the miss of each start, and all provinces beside a straight line. The page calls a start a try, the median miss what usually goes wrong, and the 80 % band the likely range.

| Five years ahead, provinces | Cases | This method, median (8 in 10 within) | Straight line | Figure held | Inside the page's 80 % range |
| --- | ---: | ---: | ---: | ---: | ---: |
| all ages, starts 2000–2020 | 1,603 | 0.74 % (2.04 %) | 1.15 % | 1.84 % | 54 % |
| all ages, starts 2000–2009 | 760 | 1.56 % (3.05 %) | 1.20 % | 2.25 % | 29 % |
| all ages, starts 2010–2020 | 843 | 0.42 % (0.92 %) | 1.13 % | 1.64 % | 76 % |
| ages 0–14, starts 2010–2020 | 843 | 1.43 % (2.81 %) | 3.63 % | 9.33 % | 84 % |
| ages 15–59, starts 2010–2020 | 843 | 0.47 % (1.10 %) | 1.88 % | 2.74 % | 67 % |
| 60 and over, starts 2010–2020 | 843 | 0.91 % (2.38 %) | 3.18 % | 18.33 % | 48 % |
| ages 0–14, starts 2000–2009 | 760 | 3.47 % (6.94 %) | 2.15 % | 7.45 % | 46 % |
| 60 and over, starts 2000–2009 | 760 | 2.51 % (5.58 %) | 4.61 % | 15.60 % | 20 % |

- **Since 2010 the method has been far better than a straight line at every age group. Before 2010 it was not:** the straight line missed less for all ages and for children. The page shows both halves.
- **The page's 80 % range is narrower than this record.** It comes from one start (December 2020) and held 76 % of the cases of 2010–2020 for all ages and 48 % for 60 and over; of the starts before 2010 it held 29 % and 20 %. The range is part of the published projection and is not changed here. The page says that the actual figure has fallen outside it more often than two times in ten.
- **Marked starts.** In four files the children under one drop below half of the year before (Pathum Thani 1998: 16; Suphan Buri 1,570, Nakhon Phanom 1,537 and Roi Et 1,152 in 2003). They are missing records, not births (our inference). A start whose base years hold one of them is marked: 2000, 2001, 2003, 2004, 2005 and 2006. They stay in the figures above. Without them, 1,147 cases have a median miss of 0.59 % and 8 in 10 are within 1.58 %. December 2001 is the worst start: the base years hold Pathum Thani's 16, its birth trend shoots up, and scaling to the country then squeezes the children of every other province (median miss of all ages −5.3 %). The published base years (December 2022–2025) hold no such cell.
- **Areas.** Bueng Kan was split from Nong Khai in 2011. Until the start of December 2013 the two are tested as one area; from then on each has its own.
- **What it is not.** It tests the published setting on provinces and the country. It says nothing about districts and subdistricts, whose test is the one above, and it is a record, not a promise for the next five years.

ไฟล์ของกรมการปกครองแยกอายุย้อนไปถึง ธ.ค. 2540 จึงลองคาดล่วงหน้า 5 ปีได้ 21 รอบ (เริ่ม ธ.ค. 2543–2563) ในระดับจังหวัดและประเทศ ตั้งแต่ปี 2553 คลาดกลาง 0.42% ดีกว่าลากเส้นตรง (1.13%) แต่รอบก่อนปี 2553 คลาดกลาง 1.56% แพ้เส้นตรง (1.20%) ช่วงคลาดเคลื่อน 80% ที่หน้าแสดงครอบค่าจริงได้ 76% ของกรณีในรอบหลังปี 2553 และได้เพียง 48% สำหรับคนอายุ 60 ปีขึ้นไป หน้าจึงบอกตรง ๆ ว่าช่วงนี้แคบกว่าที่เคยเกิดจริง

### Generations / คนแต่ละรุ่น

A generation is a set of birth years (scheme `lds-report-r2`): Silent and older to 1945, Baby Boomer 1946–1964, Gen X 1965–1980, Gen Y 1981–1996, Gen Z 1997–2012, Gen Alpha 2013–2024, Gen Beta from 2025. The birth year is the December's year minus the age, so it can be one year off, and sources draw these lines differently. The page follows the same people from December 2013 to December 2030: a generation born before 2025 only loses people to deaths and moves out and gains them by moves in, so its line is the plainest view of who arrives and who leaves.

The projection by generation is the published projection read along the birth year; nothing is modelled again. It has a test of its own. The ages a generation has in December 2025 are carried to every start of the back-test (Gen Z is tested on the people who were 13–28 at each start), five Decembers ahead. A generation is shown at a level or in a class only where the median miss is within 3 %, or within 8 % for the two ends of life, Silent and Beta. The owner of the demo set these two limits on 25 December 2026; they equal the limits of the total (3 %) and of ages 0–14 (8 %).

| Five years ahead, median miss | Tests | Silent | Boomer | X | Y | Z | Alpha | Beta |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| provinces | 77 | 1.9 % | 0.6 % | 0.3 % | 0.4 % | 0.7 % | 0.3 % | 6.9 % |
| districts | 928 | 3.3 % | 0.8 % | 0.6 % | 0.8 % | 1.1 % | 0.9 % | 7.2 % |
| subdistricts under 2,500 | 342 | 11.6 % ✕ | 2.7 % | 1.9 % | 2.7 % | 3.1 % ✕ | 4.1 % ✕ | 13.3 % ✕ |
| 2,500–4,999 | 1,727 | 9.4 % ✕ | 2.0 % | 1.4 % | 1.7 % | 2.2 % | 2.4 % | 9.5 % ✕ |
| 5,000–9,999 | 3,438 | 7.2 % | 1.6 % | 1.0 % | 1.3 % | 1.7 % | 1.8 % | 7.9 % |
| 10,000–19,999 | 1,169 | 6.0 % | 1.3 % | 0.9 % | 1.2 % | 1.4 % | 1.5 % | 7.6 % |
| 20,000 and over | 255 | 4.0 % | 1.2 % | 1.0 % | 1.7 % | 2.5 % | 2.1 % | 8.0 % ✕ |
| special population | 74 | 4.5 % | 1.2 % | 1.2 % | 1.8 % | 5.4 % ✕ | 2.0 % | 7.6 % |
| register not steady | 418 | 7.4 % ✕ | 2.4 % ✕ | 2.7 % ✕ | 4.2 % ✕ | 5.8 % ✕ | 4.6 % ✕ | 12.6 % ✕ |

✕ = not shown. The 80 % bands held 79.2–79.9 % of the values they were not built from. Gen Beta rests on births that have not happened yet and was projected too high in the test (+6.7 % on average for provinces).

*Times the share* on the panel is a generation's share of the area's people divided by its share in the province (or in Thailand for a province), December 2025; generations under 300 people are left out.

### The method on the page / วิธีคาดการณ์บนหน้า

The tray works the open area through with its own figures: (1) one birth year, whose people of one age become the next at the ratio of the base years; it opens on the birth year aged 15–45 whose first step changes most, and the reader can take another; (2) the newborn, from the women aged 15–49 and the birth rate; (3) five years repeated, as the newborn and the net change of everybody else; and the miss of the back-test at this level. Projected people are printed to three significant figures.

### Files and rebuild

`data/projection/TH.json` holds the settings, bands, tested misses, the generations with their test, the country's parameters, the province figures and the SHA-256 of every province file; `<PROVINCE>.json` holds each area's parameters (base ages, sums behind the ratios, births), the subdistrict figures and their measured Decembers by single age, and is read only when a view needs it; `years.json` holds the country and the provinces every December; `data/places.json` every district and subdistrict in December 2020, 2025 and 2030, for the search and the nationwide lists; `backtest.json` holds the evidence. The answers are the ones behind `data/subdistricts`, byte for byte, and stay outside Git.

`data/register/fill.json` holds the rows taken from the register's files and `data/register/history.json` the long test: for each province and the country the counted people every December from 1997 and the projected path of every start, the figures of the table above, the marked starts and one SHA-256 over the receipts of all files read. The page reads it only when the back-test view opens.

The register's files are at `https://stat.bora.dopa.go.th/new_stat/file/<YYMM>/<YYMM>cc<PP>.txt`: `YYMM` is the Buddhist year and month (`6812` = December 2568 = 2025) and `PP` the province's two-digit code. They are UTF-8 with `|` between fields: a name, then men and women for ages 0 to 100 and over 100 in turn, then men, women and both for four groups that production leaves out of its ages (born in a lunar year without a date, in the central house register, not Thai, moving) and for everybody. December 1994–1996 has totals without ages. Three files of December 2019 (codes 11, 12 and 20) stop after the province's own line. The server gives no permission to read it from another site's page, so a copy is made by hand; keep it outside Git (`.cache/dopa/<YYMM>/<file>`). Run the first two scripts in this order after a new December.

```sh
python3 -I scripts/build-history.py --register <folder> --administrativearea <clone> --check                        # needs numpy
python3 -I scripts/build-projection.py --raw <answers> --crosswalk <S.json> --administrativearea <clone> --check   # needs numpy
python3 -I scripts/check-register.py --register <folder> --raw <answers> --crosswalk <S.json>                      # needs numpy
```

## Map / แผนที่

The map draws the 77 provinces, the districts or the subdistricts of a province, or the subdistricts of a district. The table under it lists the same areas in the same order with every figure the map stands for. A change is coloured in percent, December 2025 by the number of people. The first view of an area names its state in words; projected maps carry «ประมาณการ» / “Projection”.

- `delta` (change in percent): the 41 LDS 0.9.7 samples, linear and even around an exact zero (sample 20). From 20 areas up the ends are the 95th percentile of the size of the change; the areas beyond share the end sample and the legend says so (≤, ≥).
- `count` (people, December 2025): the 41 samples by rank among the areas on view, lowest on sample 0, highest on sample 40.
- Colours keep the same HEX in both themes. An area without a projection has the soft surface and a dashed edge, one without data a hatch, never a data colour. A name tag with a light ground marks a change that is not clear, a dark one a change that is.
- 3D raises an area by its people in the year on view, in proportion, on one scale for every year of the areas shown.

Province outlines come from Administrative Area and district and subdistrict outlines from the frames the family shares in Pharmacy (`../pharmacy/data/frames/<PROVINCE>.json`), read from the sibling demos. All 7,436 subdistrict and 928 district codes match the register's. Outlines are generalised, for navigation and reading, not legal boundaries. The bilingual names of provinces and districts use the Hospital boundary index (`data/areas.json`), whose English names credit OpenGISData-Thailand (CC BY 4.0). For Wiang Kao, the English spelling is from the [Royal Society's district directory](https://www.orst.go.th/FILEROOM/CABROYINWEB/DRAWER004/GENERAL/DATA0000/00000804.PDF#page=25).
