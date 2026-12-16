// The family shell reads its language from the address. Keep /en/ itself bilingual-route aware.
const page = new URL(location.href);
if (page.searchParams.get('lang') !== 'en') {
  page.searchParams.set('lang', 'en');
  history.replaceState(null, '', page);
}
