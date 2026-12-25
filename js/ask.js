/**
 * CityMETER · Population — the next question at each level, answered outside the page (the family's action bar).
 *
 * The page says how the number of registered people changes; it does not say why. “ถาม Google AI” opens Google Search with a
 * question written for the area on view and Google answers at the top of its results; Google Maps finds the area. Never a
 * link straight into AI Mode (Google stops one that comes from another site). Pure: labels and https URLs from public
 * area names only.
 */
import {EN, esc} from './areas.js';

const enc = encodeURIComponent, clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
export const googleAskURL = q => `https://www.google.com/search?q=${enc(q)}`;
export const mapsSearchURL = q => `https://www.google.com/maps/search/?api=1&query=${enc(q)}`;
const WHO = {tot: ['ประชากร', 'the population'], g0_14: ['จำนวนเด็กอายุ 0–14 ปี', 'the number of children aged 0–14'], g15_59: ['ประชากรวัยทำงาน', 'the working-age population'], g60: ['ผู้สูงอายุ', 'the number of people aged 60 and over']};

/** ctx: {kind, place, province, group} → [{id, label, href}]. */
export function contextActions({kind, place = '', province = '', group = 'tot'} = {}, english = EN) {
  const [th, en] = WHO[group] ?? WHO.tot, out = [];
  const where = clean(kind === 'country' ? '' : kind === 'province' ? (english ? province : `จังหวัด${province}`) : english ? `${place}, ${province}` : `${place} ${province}`);
  if (kind !== 'country' && !where) return out;
  out.push({id: 'ai', label: english ? 'Ask Google AI' : 'ถาม Google AI', href: googleAskURL(english ? `Why is ${en} of ${where ? `${where}, ` : ''}Thailand rising or falling, and what projects or policies could change it in the next five years?`
    : `ทำไม${th}ใน${where || 'ประเทศไทย'}ถึงเพิ่มขึ้นหรือลดลง และมีโครงการหรือนโยบายอะไรที่จะทำให้เปลี่ยนใน 5 ปีข้างหน้า`)});
  if (kind !== 'country') out.push({id: 'maps', label: 'Google Maps', href: mapsSearchURL(where)});
  return out;
}
/** The action bar (a pictogram and a short label each). */
export function actionBar(ctx) {
  const list = contextActions(ctx);
  return list.length ? `<div class="ask-bar" role="group" aria-label="${EN ? 'Carry on in Google' : 'ค้นต่อใน Google'}">${list.map(a => `<a class="ask-link ask-${a.id}" href="${esc(a.href)}" target="_blank" rel="noopener noreferrer"><i class="pictogram pic-${a.id === 'ai' ? 'ai' : 'maps'}" aria-hidden="true"></i><span>${esc(a.label)}</span></a>`).join('')}</div>` : '';
}
