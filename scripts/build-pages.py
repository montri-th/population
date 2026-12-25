#!/usr/bin/env python3
"""Keep the English route and the versioned module map in sync with the Thai entry."""
import argparse
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
TRANSLATIONS = {
    '<html lang="th">': '<html lang="en">',
    'ดูประชากรตามทะเบียนบ้านรายเดือนของประเทศไทย จังหวัด อำเภอ และตำบล พร้อมพีระมิดอายุ-เพศและประมาณการถึง ธ.ค. 2573':
        'Explore monthly registered population, age-sex pyramids and a projection to December 2030 for Thailand, provinces, districts and subdistricts.',
    'content="https://montri-th.github.io/population/"': 'content="https://montri-th.github.io/population/en/"',
    'กำลังโหลดข้อมูล</h2>': 'Loading data</h2>',
    'กำลังอ่านข้อมูลประชากรในทะเบียน</p>': 'Reading registered population</p>',
    'ข้ามไปยังข้อมูล': 'Skip to data',
    'href="en/" id="language" hreflang="en" lang="en" aria-label="English">EN':
        'href="./" id="language" hreflang="th" lang="th" aria-label="ภาษาไทย">TH',
    'aria-label="สลับธีม"': 'aria-label="Toggle theme"',
    'ประชากรในทะเบียน</p>': 'Registered population</p>',
    'นับตามที่อยู่ในทะเบียนบ้าน ไม่ใช่คนที่อาศัยอยู่จริง':
        'Counts follow house registration addresses, which may differ from where people live.',
    'ตัวกรองประชากร': 'Population filters',
    'ตัวชี้วัด</span>': 'Measure</span>',
    'ดูบนแผนที่': 'Map view',
    'จำนวนเดือนล่าสุด': 'Latest count',
    'ผลต่างระหว่างเดือน': 'Monthly change',
    'จังหวัด</span>': 'Province</span>',
    'เขต / อำเภอ</span>': 'District</span>',
    'เดือนต้น': 'Start month',
    'เดือนปลาย': 'End month',
    'แผนที่รายจังหวัด': 'Province map',
    'ดูทั้งประเทศ': 'View Thailand',
    'เปิดขอบเขตแผนที่ไม่ได้ ดูค่าได้จากตารางแผนที่': 'Map outlines could not load. The map table still has the values.',
    'ลองโหลดแผนที่อีกครั้ง': 'Retry map',
    'เลือกพื้นที่จากแผนที่ ตัวเลือกด้านบน หรือตารางแผนที่': 'Select an area on the map, in the filters or in the map table.',
    'ดูตารางแผนที่': 'View map table',
    'ประเทศไทย</h2>': 'Thailand</h2>',
    'แนวโน้มรายเดือน': 'Monthly trend',
    'กลับไปอำเภอ': 'Back to district',
    'ไปยังตารางตำบล': 'Go to subdistrict table',
    'พีระมิดอายุ-เพศ</h3>': 'Age-sex pyramid</h3>',
    'ลองโหลดข้อมูลพื้นที่อีกครั้ง': 'Retry area data',
    'รอบที่แสดง': 'Snapshot',
    'รอบเปรียบเทียบ': 'Comparison snapshot',
    'ดูเป็นตาราง': 'View as table',
    'ตำบลในอำเภอนี้': 'Subdistricts in this district',
    'ระดับตำบลมีกราฟรายเดือนเฉพาะคนในทะเบียนทั้งหมด': 'Subdistricts have a monthly chart of all registered people only.',
    'ตามแนวโน้มเดิม แต่ช้าลงทุกปี': 'Recent trend, slowing each year',
    'ที่ไหนคนเพิ่มและลดมากที่สุด': 'Where people increase and decrease most',
    'ผลต่างที่คาดจาก ธ.ค. 2568': 'Projected change from Dec 2025',
    'ลองโหลดประมาณการอีกครั้ง': 'Retry the projection',
    'การย้ายเข้า–ออกสุทธิ': 'Net migration',
    'กลับไปใช้ค่าที่แนะนำ': 'Back to the recommended setting',
    'ดูประมาณการเป็นตาราง': 'View the projection as a table',
    'เลือกช่วงอายุในกราฟ': 'Choose the age group in the chart',
    'จำนวนที่คาดในอนาคต': 'Projected count',
    'ลองเปลี่ยนสมมติฐาน': 'Try another assumption',
    'เท่าช่วงที่ผ่านมา': 'As in recent years',
    'มองไปถึงปี 2573': 'Looking ahead to 2030',
    'คงที่เท่าตอนนี้': 'Stays as now',
    'ปีที่ประมาณการ': 'Projected year',
    'วิธีประมาณการ': 'How it is projected',
    'ค่าที่แนะนำ': 'Recommended',
    'อัตราเกิด': 'Birth rate',
    'ประมาณการ': 'Projection',
    'ไม่มีเลย': 'None',
    '1.5 เท่า': '1.5 times',
    'วิธีนับ</a>': 'Method</a>',
    'เกี่ยวกับเดโม': 'About the demo',
    'เว็บ Population': 'Population website',
    'ลองโหลดใหม่': 'Reload',
    'รายละเอียดเพื่อแจ้งปัญหา': 'Troubleshooting details',
    'เปิด JavaScript เพื่อใช้แผนที่และกราฟประชากร': 'Enable JavaScript to use the population map and charts.',
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    th_path, en_path = ROOT / 'index.html', ROOT / 'en/index.html'
    original = th_path.read_text()
    release = re.search(r'js/app\.js\?v=([0-9]{8}-r\d+)', original)[1]
    imports = {f'./{p.relative_to(ROOT).as_posix()}': f'./{p.relative_to(ROOT).as_posix()}?v={release}'
               for p in sorted((ROOT / 'js').rglob('*.js'))}
    mapping = json.dumps({'imports': imports}, indent=2)
    thai = re.sub(r'(<script type="importmap">).*?(</script>)', fr'\1\n{mapping}\n  \2', original, flags=re.S)
    english = thai.replace('<head>', '<head>\n  <base href="../">')
    first_script = '  <script src="js/shell/launch.js'
    english = english.replace(first_script, f'  <script src="js/locale.js?v={release}"></script>\n' + first_script)
    for source, target in TRANSLATIONS.items():
        english = english.replace(source, target)
    english = english.replace('id="language" hreflang="en"', 'id="language" hreflang="th"')
    if args.check:
        if original != thai or en_path.read_text() != english:
            raise SystemExit('The module imports or English page need to be regenerated')
    else:
        th_path.write_text(thai)
        en_path.write_text(english)


if __name__ == '__main__':
    main()
