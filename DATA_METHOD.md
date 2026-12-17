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
- Not in this release: subdistrict outlines (the map stops at districts), monthly age groups for subdistricts (the pyramids give them each December), and any rate or density.

Read each age band from the centre (zero) outwards, with men on the left and women on the right.
Both sides and both snapshots use the same linear scale in people. The filled bars show the selected
snapshot (latest by default) and the dashed outlines show the comparison (December 2016 by default).
The table gives both sets of counts. Read the coverage and excluded people separately for each
snapshot. If a snapshot is missing, its table cells say “No data”. Where a province's district coverage
changed between the two snapshots (Bangkok before October 2017), the page marks the comparison; a district
or subdistrict pyramid keeps one definition.

อ่านพีระมิดจากศูนย์ตรงกลางออกไป ชายอยู่ด้านซ้าย หญิงอยู่ด้านขวา ใช้สเกลจำนวนคนเดียวกันทั้งสองเพศและทั้งสองรอบ
แท่งทึบแสดงรอบที่เลือก (เริ่มที่รอบล่าสุด) เส้นประแสดงรอบเปรียบเทียบ (เริ่มที่ ธ.ค. 2559)
เปิดตารางเพื่ออ่านจำนวนจริงทั้งสองรอบ และดูจำนวนตำบลที่รวมกับคนที่อยู่นอกพีระมิดของแต่ละรอบใต้กราฟ
ถ้ารอบใดขาดข้อมูล ตารางจะแสดง «ไม่มีข้อมูล» และถ้าจังหวัดนับเขตไม่ครบเท่ากันในสองรอบ (กรุงเทพฯ ก่อน ต.ค. 2560) หน้าจะระบุไว้ ส่วนพีระมิดของอำเภอและตำบลใช้นิยามเดียวตลอด

The district table shows the latest month and the end month minus the start month for each
subdistrict. A change requires both totals and a common counting definition. Select a name to open
the subdistrict's monthly trend, which compares it with its district using the original pack.
The trend leaves gaps for missing months, preserves measured zero and marks definition breaks. Age groups at subdistrict
level are available through the snapshots. The browser verifies the provincial file's bytes and SHA-256
against the index, then caches it in memory for reuse.

ตารางอำเภอแสดงยอดเดือนล่าสุดและผลต่างเดือนปลายลบเดือนต้นของแต่ละตำบล
คำนวณผลต่างเมื่อมีค่าทั้งสองเดือนและใช้นิยามเดียวกัน กดชื่อตำบลเพื่อดูเส้นรายเดือนเทียบกับอำเภอจากแพ็กเดิม
กราฟเว้นช่วงที่ข้อมูลขาด และใช้พีระมิดเพื่อดูช่วงอายุของตำบล

## Map / แผนที่

The country map shows provinces and a selected province shows its districts. The map table lists those same areas, values and states. A map displays the newest month or the signed difference in people, computed as the selected end month minus the selected start month. A difference requires two observed values within the same source definition. Missing, suppressed, pending and out-of-scope states have distinct patterns and text. A definition break also has a distinct pattern and label.

The absolute-count scale uses the 41 LDS 0.9.7 `count` samples on a linear domain from zero to the largest observed count in the view. The change scale uses the 41 `delta` samples on a symmetric linear domain covering the greatest absolute change in the view, with exact zero at sample 20. Discrete map fills select the nearest approved LUT sample; the first signed bin on either side reserves the midpoint for exact zero. The bounds are derived from the data being mapped, including all observed outliers. Colours keep exactly the same HEX values in both themes. Outlines, text values, patterns and the table supplement colour.

The province outlines come from Administrative Area at the pack commit. District outlines follow the public Hospital boundary frames at commit `54d5cb29aaf3dad19ada052fddcc6b4d2714dcdc`. The source frame snapshots are dated 23 October 2026. The browser loads outlines from their sibling demos. Codes are joined exactly against the register catalogue. The map uses a local equirectangular display projection with longitude scaled at the view's centre latitude. Outlines are generalised for display and navigation. The bilingual names use the same Hospital boundary index, whose English names credit OpenGISData-Thailand (CC BY 4.0). For Wiang Kao, the English spelling is from the [Royal Society's district directory](https://www.orst.go.th/FILEROOM/CABROYINWEB/DRAWER004/GENERAL/DATA0000/00000804.PDF#page=25).
