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

A change ahead counts as a gain or a loss only when December 2025 lies outside the range. Otherwise the page says it cannot tell yet: in December 2030 that is 8 of the 77 provinces, 149 of the 928 districts and 1,859 of the 7,097 subdistricts shown.
หน้ามีปีเดียวและช่วงอายุเดียวที่เลือกอยู่ ทุกส่วนอ่านค่าเดียวกัน การเปลี่ยนในอนาคตนับว่าเพิ่มหรือลดเมื่อค่า ธ.ค. 2568 อยู่นอกช่วงคลาดเคลื่อนเท่านั้น ไม่เช่นนั้นหน้าจะบอกว่ายังไม่ชัด

People are those with an age in the register, the same count at both ends and in the projection. Every measured December by single age comes from the production answers behind `data/subdistricts`, put on today's count, and, for the few rows production does not have, from the register's own files (see *What production lacks or counted elsewhere*): `data/projection/years.json` holds the country and the provinces, and field `h` of `data/projection/<PROVINCE>.json` every subdistrict; a district adds up its subdistricts, and its field `x` holds the people counted for the district but for none of its subdistricts.

*What changes the number* splits the change of a group by single age, over the span on view: people who reach its first age (or are born), people who pass its last age, and the net change of those who stay in it. The three add up to the whole change. The last one holds deaths, moves in and out and corrections of the register together; they are not separated.

### What production lacks or counted elsewhere, and the register's own files / ส่วนที่ขาดหรือเคยนับไว้ที่อื่น และไฟล์ของทะเบียนเอง

The figures of CityMETER production start from open files of the Department of Provincial Administration (กรมการปกครอง · สถิติจำนวนประชากรแยกรายอายุ, `stat.bora.dopa.go.th`): one text file per province and December, with men and women by single age for every registry office and its subdistricts. This build read them on 25 December 2026. Production lacks a few rows, and in July 2023 (one part: June 2020) it changed the subdistrict it counts some parts of municipalities in and left the earlier months as they were, so a place seemed to gain or lose people in one month and the projection carried that on. Since 0.6.0 every December of the page is whole and on today's count: all 1,001 province-Decembers from 2013 to 2025 equal their file, and so do 96,474 subdistrict-Decembers, every single age and both sexes (`scripts/check-register.py`, `scripts/build-record.py`; the 194 left are the subdistricts of three provinces whose file of December 2019 holds one line).

| Part | Production | People, first → last | On the page |
| --- | --- | ---: | --- |
| เขตบางนา, Bangkok (1047) | lacks 2013–2016, and 600 people of 2017 | 92,781 → 89,508 | filled |
| เขตบางบอน, Bangkok (1050) | lacks 2013–2016, 353 people of 2017 and one of 2019 | 104,061 → 104,142 | filled |
| ตำบลท่าแฝก, Uttaradit (530407; the files list it under อำเภอท่าปลา) | lacks 2013–2014 | 4,422 → 4,433 | filled |
| the part of ตำบลสามกระทาย (770206), Prachuap Khiri Khan, in เทศบาลตำบลไร่ใหม่ | lacks 2013–2022 | 1,394 → 1,455 | filled |
| the part of ตำบลบางละมุง (200401) in เทศบาลนครแหลมฉบัง | in ตำบลศรีราชา (200701) 2013–2022 | 10,291 → 15,887 | in ตำบลบางละมุง |
| the part of ตำบลมาบข่า (210802) in เทศบาลเมืองมาบตาพุด | in ตำบลเชิงเนิน (210102) 2013–2022 | 2,386 → 2,737 | in ตำบลมาบข่า |
| the part of ตำบลแม่ขรี (930401) in เทศบาลตำบลแม่ขรี | in ตำบลท่ามะเดื่อ (930901) 2013–2019 | 5,616 → 5,561 | in ตำบลแม่ขรี |
| the part of ตำบลโคกสัก (930903) in เทศบาลตำบลแม่ขรี | in ตำบลคลองใหญ่ (930403) 2020–2022 | 615 → 600 | in ตำบลโคกสัก |
| about 1,300 people of ตำบลท่ามะขาม (710104), Kanchanaburi | in ตำบลท่าล้อ (710604) since 2023 | 1,326 → 1,286 | compared alike |

- **Filled.** `data/register/fill.json` keeps the rows of the first three with the name, size and SHA-256 of their files; the part of ตำบลสามกระทาย comes with the published projection. Before 2017 the two Bangkok districts have one แขวง row each, for the whole district, so their แขวง of today show nothing before they were counted on their own. The panel names the Decembers that hold filled people (where they are a thousandth of the area or more). From December 2015 to December 2025 Bangkok lost 4.2 %; without the fill it would seem to lose 0.7 %.
- **Put where they are counted today.** The rows come with the published projection (Administrative Area `data/trend/population-projection-fill.json` at the pinned commit), so both pages stand on the same Decembers. The part leaves the one subdistrict and joins the other, and with them their districts; December 2019 of Laem Chabang, which its file does not hold, is halfway between its cohorts a year before and after. Between December 2020 and 2025 อำเภอบางละมุง grew 7.2 % and อำเภอศรีราชา 7.8 %; as production had it, 12.6 % and 2.8 %. The panel says in a line which part is in or out of an area's earlier Decembers (`years.json` `recounts`).
- **Compared alike.** The files count the 1,300 people of ตำบลท่ามะขาม there throughout, as no line of their own, so no December can be changed. The two subdistricts and their districts are compared on the same people at both ends, their lines break at December 2023 with a note, and their ratios take these people where the files hold them (`years.json` `holes` with `step`).
- **The monthly chart keeps production's months**, so it still jumps in the month of the change; a line under it says why. The age-sex pyramids of December are on today's count.
- **Thirteen แขวง counted from late 2017** have no figures before (`created` in `years.json`). **Five แขวง redrawn then** (Bang Chak, Sam Sen Nai, Din Daeng, Suan Luang, Saphan Sung) held the areas that split off from them; their figures before December 2017 are on another outline and are not shown (`redrawn`). Their districts go on without a break.
- A register that still moved a tenth or more in one year inside the span is named with its year on the panel; it can be a transfer or a correction, and a span that crosses it is not a trend. 31 subdistricts did since 2013, and no district.

ตัวเลขในระบบ CityMETER มาจากไฟล์เปิดของกรมการปกครอง แต่ขาดไปสี่ส่วน และเมื่อ ก.ค. 2566 ระบบย้ายบางส่วนของเทศบาลไปนับในตำบลอื่นโดยไม่ได้แก้ปีก่อนหน้า พื้นที่จึงดูเหมือนมีคนเพิ่มหรือลดในเดือนเดียว ตั้งแต่รุ่น 0.6.0 หน้านี้เติมส่วนที่ขาดและจัดปีก่อน ๆ ให้ตรงกับที่นับวันนี้ ยอดทุกจังหวัดทุกปี (1,001 ชุด) เท่ากับไฟล์ของกรมการปกครองครบทุกอายุและทั้งสองเพศ

## Projection to December 2030 / ประมาณการถึง ธ.ค. 2573

The page shows a projection of the people with an age in the register, December by December from 2026 to 2030, for all ages and for ages 0–14, 15–59 and 60 and over. It is a model result (`state: modelled`), never a measured or official figure and never a count of residents. Every view labels it «ประมาณการ» / “Projection” and draws it dashed. It ends in December 2030 because the back-test reaches five years.
หน้าเว็บแสดงประมาณการคนที่มีอายุในทะเบียนทุกเดือนธันวาคมถึงปี 2573 ทั้งทุกอายุและสามช่วงวัย เป็นผลจากแบบจำลอง ไม่ใช่ค่าที่วัดได้ ไม่ใช่ตัวเลขทางการ และไม่ใช่จำนวนคนที่อาศัยอยู่จริง ทุกจุดมีคำว่า «ประมาณการ» และใช้เส้นประ หยุดที่ปี 2573 เพราะทดสอบย้อนหลังได้ถึงห้าปี

| Level | Figures | Source |
| --- | --- | --- |
| Country, 77 provinces, 928 districts | the published projection, unchanged | Administrative Area `data/trend/population-projection` at the commit `data/projection/TH.json` names, read from the sibling path and checked by SHA-256 |
| 7,436 subdistricts | `data/projection/<PROVINCE>.json` | this repository, `scripts/build-projection.py` |

**What is counted.** People with an age in the register, the people of the pyramids. The whole register, which the page gives beside December 2025, is larger: it also holds non-Thai nationals, the central house register and people moving register.

**Method (M9h).** For each single age and sex, the people who arrive at that age are divided by the people one year younger a year before, added up over the base years. The base December moves up one year at a time by these ratios. Births are the women aged 15–49 times the area's births per woman, whose recent yearly trend shrinks to nine tenths of the year before (φ = 0.9). The country, provinces and districts use three base years (December 2022–2025), and each level is scaled to the one above by single age and sex. This build reproduces every published figure of those levels from the same answers and stops if one differs.

**Subdistricts differ in two ways, both chosen by the back-test.** They use five base years (December 2020–2025), and they take the birth trend and the share of boys of their district with their own level of births, because a few dozen births a year show no trend of their own. Each district's subdistricts are then scaled to its published figures by single age and sex, so before rounding they add up to it exactly.

**Changing an assumption.** `js/projection-model.js` runs the same method in the browser from the parameters in `data/projection`. At the recommended setting it gives the published figures to the person. Net migration can be none, as in recent years, or 1.5 times: it scales how far the area's ratios differ from the country's, and a ratio never goes below 0. For Thailand only the birth rate can change, because the country's ratios are the yardstick. The birth rate can follow its slowing trend or stay as now. The reconciliation of the published figures is kept cell by cell, so areas under a changed assumption need not add up. A changed assumption has not been tested: the page says so, shows the recommended line as its reference and draws no band. The setting is in the address (`mig=0`, `mig=150`, `births=flat`). The map, the rankings, the generations and the method keep the recommended setting.

### Tried on the past / ผลทดสอบย้อนหลัง

The method is run as if from an earlier December, with nothing but the Decembers up to it, each start scaled to the district projection of the same start and never to actual figures. Miss = (projected − actual) ÷ actual; the tables give the median of its size. There are two records.

- **The recent starts**, every December from 2020 to 2024, on production's Decembers (`scripts/build-projection.py`). They decide what is shown. Limits, five years ahead: all ages 3 %, ages 0–14 8 % (set A of the TS-50 back-test report); that set names no limit for 15–59 and 60 and over, and this build holds them to 3 %. The build stops when a shown class misses a limit. Thirteen Bangkok subdistricts counted only from autumn 2017 are left out of the December 2020 and 2021 starts, whose base years they miss.
- **Every start since December 2010**, fifteen of them, eleven with a full five years, on the register's own lines from December 2005 placed on today's subdistricts (`scripts/build-record.py`, 482,393 records). They make the range wide enough and are what the page quotes. The five recent starts miss by exactly the same amounts by both roads.

| Subdistricts, five years ahead: median miss, start 2020 · all since 2010 | All ages | 90th pct. | Ages 0–14 | 15–59 | 60 and over | Shown |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| under 2,500 | 1.76 · 1.84 % | 4.83 · 4.91 % | 5.62 · 5.44 % | 1.88 · 2.05 % | 2.38 · 2.76 % | yes |
| 2,500–4,999 | 1.14 · 1.28 % | 3.00 · 3.40 % | 3.66 · 3.81 % | 1.23 · 1.35 % | 1.65 · 2.06 % | yes |
| 5,000–9,999 | 0.96 · 1.05 % | 2.42 · 2.84 % | 3.18 · 3.16 % | 0.97 · 1.07 % | 1.23 · 1.71 % | yes |
| 10,000–19,999 | 0.84 · 1.02 % | 2.63 · 3.06 % | 2.80 · 2.80 % | 0.87 · 1.05 % | 1.04 · 1.56 % | yes |
| 20,000 and over | 1.35 · 1.53 % | 4.27 · 4.80 % | 3.14 · 3.36 % | 1.61 · 1.66 % | 1.16 · 1.39 % | yes |
| special population | 1.86 · 2.27 % | 5.29 · 6.51 % | 2.96 · 3.41 % | 2.83 · 2.75 % | 1.12 · 1.59 % | yes |
| register not steady | 4.14 · 3.93 % | 12.28 · 11.99 % | 6.45 · 5.70 % | 4.66 · 4.29 % | 2.15 · 2.84 % | no |

| Variant, five years ahead, start 2020 | All ages: under 2,500 · 5,000–9,999 · 20,000 and over | Ages 0–14: under 2,500 · 5,000–9,999 · 20,000 and over |
| --- | --- | --- |
| published: five base years, the district's birth trend | 1.76 % · 0.96 % · 1.35 % | 5.62 % · 3.18 % · 3.14 % |
| the method as written, five base years | 1.86 % · 1.02 % · 1.30 % | 8.47 % · 4.00 % · 3.19 % |
| three base years, the district's birth trend | 1.90 % · 1.00 % · 1.36 % | 5.85 % · 3.38 % · 2.98 % |
| the method as written, three base years | 2.14 % · 1.14 % · 1.34 % | 10.02 % · 4.91 % · 3.16 % |
| a straight line | 2.32 % · 1.99 % · 2.24 % | 10.13 % · 7.48 % · 7.94 % |
| today's figure held | 3.23 % · 2.09 % · 4.01 % | 19.97 % · 18.31 % · 19.64 % |

สรุป: ลองทายล่วงหน้าห้าปีตั้งแต่ปี 2553 รวม 11 ครั้ง ตำบลที่แสดงประมาณการปกติพลาดราว 1.0–2.3% ที่ยอดรวม และ 2.8–5.4% ที่เด็ก 0–14 ปี ดีกว่าการลากเส้นตรงและการถือค่าเดิมทุกขนาด ตำบล 339 แห่งที่ทะเบียนของตำบลหรืออำเภอเปลี่ยนเกิน 3% ในปีเดียวพลาดเกินเกณฑ์ จึงไม่แสดง กลุ่มนี้มีคน 4.33 ล้านคน หรือ 6.7% ของทั้งหมด

- **The range.** For each group, class and number of years ahead, the 80th percentile of the miss is taken over the recent starts and over every start since December 2010; the larger one holds (q), never narrower further out. The actual value then lies between projection ÷ (1 + q) and projection ÷ (1 − q). Leaving one start out and making the range from the others by the same rule, it held 79.7–80.6 % of the figures by age group; the lowest cell is 79.2 %. Until 0.5 the recent starts alone made it, and over all starts since 2010 those ranges were too narrow, above all for 60 and over.
- **December 2013 is why the older groups were missed before.** In that one year the people of 80 and over in the register grew 13.9 %, against 1.7–7.6 % in every other year since 2006; the shares who reach the next age show it was not fewer deaths alone, so we read it as a correction of the register (our inference). A start before it came out too low and a start with it in its base years too high: the range held 54–70 % of the figures of 60 and over from the starts of 2010 to 2015 and 91–94 % from 2016 on. The range counts these misses, because a register can be corrected again.
- **Not shown: 339 of 7,436 subdistricts.** Their register moved 3 % or more in one of the five base years, or their district's did in one of three. This class misses by 4 %, over the limit. In December 2025 these places held 4.33 million people, 6.7 % of everyone counted here; Bangkok has 36 of them, Chon Buri 29, Chiang Mai 21 and Rayong 16. The page says why and shows the measured figures. They still count in the scaling to the district. 14 places left this class in 0.6.0, when parts counted elsewhere before were put in their place.
- **Total only: 17 subdistricts under 1,000 people.** Five years ahead rests on 16 tests with a median miss of 3.2 %, just over the limit that their size class meets as a whole (1.76 %). The page gives their all-ages total with a warning and no age groups.
- **Special populations: 130 subdistricts** whose register holds at least 1.3 times as many men as women aged 19–23 and 100 more (80 of them also fall every April and October). 93 are shown, with a warning and a range of their own. The sign comes from the figures alone and names no institution.
- **Not shown since 0.6.4: 9 districts whose register moved 3 % or more in one of their three base years** (Phra Nakhon, Dusit and Samphanthawong in Bangkok; `districtMoves` in `data/projection/TH.json` lists all nine with the change). The same method missed such districts by 5.1 % (21 tests) against 0.6 % for the others. At the owner's request of 26 December 2026 the page holds their projection back at every age and generation, says why, and leaves them out of the ranking and the map's years ahead. Their measured years, their province and the country stay as they were; their subdistricts were not shown before either. The published files of Administrative Area do not change: a page that reads them applies the same rule to the three last yearly changes of `tot.history`.
- **The newest month.** Read at November 2026, which had no part in choosing the method, the projection was 0.26 % off at the median for all ages and 0.86 % for ages 0–14 (7,097 subdistricts).
- **Age structure.** Five years ahead 2.65 of 100 people stand in the wrong five-year band by sex in places under 2,500 people and 1.18 in places of 10,000–19,999; keeping today's structure would put 7.79 and 5.94 there. Read the shape of the projected pyramid, not single bars.

### Where it loses / จุดอ่อน

- Children are projected too high on average in every shown class (mean miss +1.5 % at 5,000–9,999 people, start 2020): births have fallen faster than the slowing trend.
- For places of 20,000 people or more, three base years do a little better on ages 0–14 (2.98 % against 3.14 %), and the method as written on all ages (1.30 % against 1.35 %). One setting is kept for all sizes.
- The recent starts all lie across COVID-19. The starts since 2010 are more varied, but eleven overlapping spans of five years are not eleven independent trials.
- A new estate, a closed institution or a change of registration after December 2025 is not in the figures. The range is a record of past misses, not a promise.
- A projection is no evidence of spending, customers, sales or footfall.

### The long test: 21 starts since 2000 / ลองทายอดีต 21 ครั้งตั้งแต่ปี 2543

The register's files give single ages from December 1997, so the published method (M9h, three base years) can be run as if from any December since 2000 and read against what the register counted later. `scripts/build-history.py` does this for the country and the provinces: 25 starts to December 2024, 21 of them with a full five years, each scaled to the country's projection of the same start and never to actual figures. The view “แม่นแค่ไหน / How accurate” of the tray shows it for the province on view: one answer (how many tries stayed within which size, the smallest of 1, 2, 3, 5, 10 and 20 % that two tries in three stayed within), every start's projected path beside the register, the miss of each start, and all provinces beside a straight line. The page calls a start a try, the median miss what usually goes wrong, and the 80 % band the likely range.

| Five years ahead, provinces | Cases | This method, median (8 in 10 within) | Straight line | Figure held | Inside the page's 80 % range |
| --- | ---: | ---: | ---: | ---: | ---: |
| all ages, starts 2000–2020 | 1,603 | 0.74 % (2.04 %) | 1.15 % | 1.84 % | 57 % |
| all ages, starts 2000–2009 | 760 | 1.56 % (3.05 %) | 1.20 % | 2.25 % | 31 % |
| all ages, starts 2010–2020 | 843 | 0.42 % (0.92 %) | 1.13 % | 1.64 % | 80 % |
| ages 0–14, starts 2010–2020 | 843 | 1.43 % (2.81 %) | 3.63 % | 9.33 % | 84 % |
| ages 15–59, starts 2010–2020 | 843 | 0.47 % (1.10 %) | 1.88 % | 2.74 % | 80 % |
| 60 and over, starts 2010–2020 | 843 | 0.91 % (2.38 %) | 3.18 % | 18.33 % | 82 % |
| ages 0–14, starts 2000–2009 | 760 | 3.47 % (6.94 %) | 2.15 % | 7.45 % | 46 % |
| 60 and over, starts 2000–2009 | 760 | 2.51 % (5.58 %) | 4.61 % | 15.60 % | 51 % |

- **Since 2010 the method has been far better than a straight line at every age group. Before 2010 it was not:** the straight line missed less for all ages and for children. The page shows both halves.
- **The page's range is made for the starts since 2010** (Administrative Area 0.16.0) and held 80 % of their cases for all ages and 82 % for 60 and over; the earlier range held 76 % and 48 %. Of the starts before 2010 it holds 31 % and 51 %: the register, and the method on it, behaved differently then. The page gives both figures.
- **Marked starts.** In four files the children under one drop below half of the year before (Pathum Thani 1998: 16; Suphan Buri 1,570, Nakhon Phanom 1,537 and Roi Et 1,152 in 2003). They are missing records, not births (our inference). A start whose base years hold one of them is marked: 2000, 2001, 2003, 2004, 2005 and 2006. They stay in the figures above. Without them, 1,147 cases have a median miss of 0.59 % and 8 in 10 are within 1.58 %. December 2001 is the worst start: the base years hold Pathum Thani's 16, its birth trend shoots up, and scaling to the country then squeezes the children of every other province (median miss of all ages −5.3 %). The published base years (December 2022–2025) hold no such cell.
- **Areas.** Bueng Kan was split from Nong Khai in 2011. Until the start of December 2013 the two are tested as one area; from then on each has its own.
- **What it is not.** It tests the published setting on provinces and the country. Districts and subdistricts have their own record since 2010, above and in Administrative Area. It is a record, not a promise for the next five years.

ไฟล์ของกรมการปกครองแยกอายุย้อนไปถึง ธ.ค. 2540 จึงลองคาดล่วงหน้า 5 ปีได้ 21 รอบ (เริ่ม ธ.ค. 2543–2563) ในระดับจังหวัดและประเทศ ตั้งแต่ปี 2553 ปกติพลาดราว 0.42% ดีกว่าลากเส้นตรง (1.13%) แต่รอบก่อนปี 2553 ปกติพลาดราว 1.56% แพ้เส้นตรง (1.20%) ช่วงที่น่าจะเป็นที่หน้าแสดงครอบตัวเลขจริงได้ 80% ของกรณีในรอบหลังปี 2553 ตามที่ตั้งใจ แต่ครอบได้ 31% ในรอบก่อนหน้านั้น หน้าบอกไว้ทั้งสองค่า

### Generations / คนแต่ละรุ่น

A generation is a set of birth years (scheme `lds-report-r2`): Silent and older to 1945, Baby Boomer 1946–1964, Gen X 1965–1980, Gen Y 1981–1996, Gen Z 1997–2012, Gen Alpha 2013–2024, Gen Beta from 2025. The birth year is the December's year minus the age, so it can be one year off, and sources draw these lines differently. The page follows the same people from December 2013 to December 2030: a generation born before 2025 only loses people to deaths and moves out and gains them by moves in, so its line is the plainest view of who arrives and who leaves.

The projection by generation is the published projection read along the birth year; nothing is modelled again. It has a test of its own. The ages a generation has in December 2025 are carried to every start (Gen Z is tested on the people who were 13–28 at each start), five Decembers ahead. A generation is shown at a level or in a class only where the median miss of the start of December 2020 is within 3 %, or within 8 % for the two ends of life, Silent and Beta. The owner of the demo set these two limits on 25 December 2026 on that test; they equal the limits of the total (3 %) and of ages 0–14 (8 %).

| Five years ahead, median miss: start 2020 · all since 2010 | Silent | Boomer | X | Y | Z | Alpha | Beta |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| provinces | 1.9 · 6.2 % | 0.6 · 1.5 % | 0.3 · 0.7 % | 0.4 · 0.4 % | 0.7 · 0.8 % | 0.3 · 0.5 % | 6.9 · 4.1 % |
| districts | 3.3 · 7.0 % | 0.8 · 1.7 % | 0.5 · 0.9 % | 0.7 · 0.8 % | 1.1 · 1.1 % | 0.9 · 1.0 % | 7.2 · 6.1 % |
| subdistricts under 2,500 | 11.6 · 14.8 % ✕ | 2.7 · 3.5 % | 1.9 · 2.5 % | 2.7 · 2.6 % | 3.1 · 3.2 % ✕ | 4.1 · 3.9 % ✕ | 13.3 · 11.3 % ✕ |
| 2,500–4,999 | 9.4 · 12.5 % ✕ | 2.0 · 2.8 % | 1.4 · 1.8 % | 1.7 · 1.7 % | 2.2 · 2.2 % | 2.4 · 2.5 % | 9.5 · 8.7 % ✕ |
| 5,000–9,999 | 7.2 · 10.7 % | 1.6 · 2.4 % | 1.0 · 1.4 % | 1.3 · 1.3 % | 1.7 · 1.7 % | 1.8 · 1.9 % | 7.9 · 7.4 % |
| 10,000–19,999 | 6.0 · 9.3 % | 1.3 · 2.1 % | 0.9 · 1.3 % | 1.2 · 1.2 % | 1.4 · 1.6 % | 1.5 · 1.6 % | 7.6 · 6.6 % |
| 20,000 and over | 4.1 · 7.4 % | 1.2 · 1.9 % | 1.0 · 1.5 % | 1.7 · 1.8 % | 2.5 · 2.4 % | 2.1 · 2.2 % | 8.0 · 6.6 % ✕ |
| special population | 4.5 · 9.6 % | 1.2 · 2.2 % | 1.2 · 1.6 % | 1.9 · 1.9 % | 5.5 · 5.3 % ✕ | 2.0 · 2.6 % | 7.6 · 6.3 % |
| register not steady | 7.2 · 14.1 % ✕ | 2.2 · 3.7 % ✕ | 2.7 · 3.0 % ✕ | 4.0 · 4.0 % ✕ | 5.7 · 5.6 % ✕ | 4.6 · 4.1 % ✕ | 12.6 · 9.9 % ✕ |

✕ = not shown. Over all starts since 2010 Silent misses its limit in subdistricts of 5,000 to 19,999 people and in special populations, and Boomer in the smallest class: for the country, five years ahead, the starts of 2010–2012 came out 7–17 % too low and those of 2013–2015 13–16 % too high (December 2013, see above), and those from 2016 on missed by 0.5–3.6 %. The limits stay on the test they were set on; the wider record is in the range and in the miss the page quotes. A generation's range follows the same rule as the groups'. It held 78–83 % of the figures it was not built from in every class, and Beta 83–88 %: that range is set by the recent starts, when births fell faster than before. Gen Beta rests on births that have not happened yet and was projected too high from December 2020 (+6.7 % on average for provinces).

*Times the share* on the panel is a generation's share of the area's people divided by its share in the province (or in Thailand for a province), December 2025; generations under 300 people are left out.

### The method on the page / วิธีคาดการณ์บนหน้า

The tray works the open area through with its own figures: (1) one birth year, whose people of one age become the next at the ratio of the base years; it opens on the birth year aged 15–45 whose first step changes most, and the reader can take another; (2) the newborn, from the women aged 15–49 and the birth rate; (3) five years repeated, as the newborn and the net change of everybody else; and the miss of the back-test at this level. Projected people are printed to three significant figures.

### Files and rebuild

`data/projection/TH.json` holds the settings, bands, tested misses, the generations with their test, the country's parameters, the province figures and the SHA-256 of every province file; `<PROVINCE>.json` holds each area's parameters (base ages, sums behind the ratios, births), the subdistrict figures and their measured Decembers by single age, and is read only when a view needs it; `years.json` holds the country and the provinces every December; `data/places.json` every district and subdistrict in December 2020, 2025 and 2030, for the search and the nationwide lists; `backtest.json` holds the evidence of the recent starts and `record.json` that of every start since December 2010. The answers are the ones behind `data/subdistricts`, byte for byte, and stay outside Git.

`data/register/fill.json` holds the rows taken from the register's files and `data/register/history.json` the long test: for each province and the country the counted people every December from 1997 and the projected path of every start, the figures of the table above, the marked starts and one SHA-256 over the receipts of all files read. The page reads it only when the back-test view opens.

The register's files are at `https://stat.bora.dopa.go.th/new_stat/file/<YYMM>/<YYMM>cc<PP>.txt`: `YYMM` is the Buddhist year and month (`6812` = December 2568 = 2025) and `PP` the province's two-digit code. They are UTF-8 with `|` between fields: a name, then men and women for ages 0 to 100 and over 100 in turn, then men, women and both for four groups that production leaves out of its ages (born in a lunar year without a date, in the central house register, not Thai, moving) and for everybody. December 1994–1996 has totals without ages. Three files of December 2019 (codes 11, 12 and 20) stop after the province's own line. The server gives no permission to read it from another site's page, so a copy is made by hand; keep it outside Git (`.cache/dopa/<YYMM>/<file>`). After a new December, or a new release of the published projection (`AA_COMMIT` in `scripts/build-projection.py`), run the scripts in this order.

```sh
python3 -I scripts/build-subdistricts.py --source <administrativearea clone> --check
python3 -I scripts/build-history.py --register <folder> --administrativearea <clone> --check                                            # needs numpy
python3 -I scripts/build-record.py --register <folder> --raw <answers> --crosswalk <S.json> --names <base answers> --administrativearea <clone> --check   # needs numpy
python3 -I scripts/build-projection.py --raw <answers> --crosswalk <S.json> --administrativearea <clone> --check                       # needs numpy
python3 -I scripts/check-register.py --register <folder> --raw <answers> --crosswalk <S.json> --administrativearea <clone>             # needs numpy
```

## Map / แผนที่

The map draws the 77 provinces, the districts or the subdistricts of a province, or the subdistricts of a district. The table under it lists the same areas in the same order with every figure the map stands for. A change is coloured in percent, December 2025 by the number of people. The first view of an area names its state in words; projected maps carry «ประมาณการ» / “Projection”.

- `delta` (change in percent): the 41 LDS 0.9.7 samples, linear and even around an exact zero (sample 20). From 20 areas up the ends are the 95th percentile of the size of the change; the areas beyond share the end sample and the legend says so (≤, ≥).
- `count` (people, December 2025): the 41 samples by rank among the areas on view, lowest on sample 0, highest on sample 40.
- Colours keep the same HEX in both themes. An area without a projection has the soft surface and a dashed edge, one without data a hatch, never a data colour. A name tag with a light ground marks a change that is not clear, a dark one a change that is.
- 3D raises an area by its people in the year on view, in proportion, on one scale for every year of the areas shown.

Province outlines come from Administrative Area and district and subdistrict outlines from the frames the family shares in Pharmacy (`../pharmacy/data/frames/<PROVINCE>.json`), read from the sibling demos. All 7,436 subdistrict and 928 district codes match the register's. Outlines are generalised, for navigation and reading, not legal boundaries. The bilingual names of provinces and districts use the Hospital boundary index (`data/areas.json`), whose English names credit OpenGISData-Thailand (CC BY 4.0). For Wiang Kao, the English spelling is from the [Royal Society's district directory](https://www.orst.go.th/FILEROOM/CABROYINWEB/DRAWER004/GENERAL/DATA0000/00000804.PDF#page=25).

## Names, links and people round a point (release 0.6.6)

- **A name typed.** The list under the search box is made in the browser from the data of this page (`js/find.js`) and from the names of provinces, districts and subdistricts of CityMETER · Administrative Area (`data/market/names.json`). A name written another way, on the other keyboard layout or with a word one or two keys off is still found; a guess stands apart under its own heading. A press opens the view the name means, and nothing in the data changes.
- **People round a point.** About how many people live within a distance of a point comes from CityMETER · Resident: the registered people of November 2026, shared over the buildings that should be homes, in squares of about 180 m. It is an estimate, rounded to two figures. It says nothing about who passes by, who buys, or tenants and workers registered elsewhere.
- **Kept places.** A place kept with «เก็บ» stays in the reader's own browser; which place it is, is never sent.

## Counting the use of the page (release 0.6.7)

When the page is left, one line of numbers goes to citymeter.pages.dev itself: which page, its language, a small or a wide screen, opened from another page of the site, by a link or by itself, first time, again or often, the seconds it was on screen, and how many times something was opened, found by typing, shared, kept, compared or followed (`js/shell/tally.js` holds the whole list). There is no name of a place in it, no words typed, no address, no code for a reader or a device, and no cookie; nothing ties one line to another. The lines are kept for up to three months, and totals after that. A line under the answer says so and turns it off for that browser; a browser that asks not to be tracked is not counted, and neither is a copy of the page on another site.
