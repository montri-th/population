# Population · Data method / วิธีนับ

## Registered people / คนในทะเบียน

The source of all counts is the Administrative Area population pack from commit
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

## Map / แผนที่

The country map shows provinces and a selected province shows its districts. The map table lists those same areas, values and states. A map displays the newest month or the signed difference in people, computed as the selected end month minus the selected start month. A difference requires two observed values within the same source definition. Missing, suppressed, pending and out-of-scope states have distinct patterns and text. A definition break also has a distinct pattern and label.

The absolute-count scale uses the 41 LDS 0.9.7 `count` samples on a linear domain from zero to the largest observed count in the view. The change scale uses the 41 `delta` samples on a symmetric linear domain covering the greatest absolute change in the view, with exact zero at sample 20. Discrete map fills select the nearest approved LUT sample; the first signed bin on either side reserves the midpoint for exact zero. The bounds are derived from the data being mapped, including all observed outliers. Colours keep exactly the same HEX values in both themes. Outlines, text values, patterns and the table supplement colour.

The province outlines come from Administrative Area at the pack commit. District outlines follow the public Hospital boundary frames at commit `54d5cb29aaf3dad19ada052fddcc6b4d2714dcdc`. The source frame snapshots are dated 23 October 2026. The browser loads outlines from their sibling demos. Codes are joined exactly against the register catalogue. The map uses a local equirectangular display projection with longitude scaled at the view's centre latitude. Outlines are generalised for display and navigation. The bilingual names use the same Hospital boundary index, whose English names credit OpenGISData-Thailand (CC BY 4.0). For Wiang Kao, the English spelling is from the [Royal Society's district directory](https://www.orst.go.th/FILEROOM/CABROYINWEB/DRAWER004/GENERAL/DATA0000/00000804.PDF#page=25).
