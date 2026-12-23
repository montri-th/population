# CityMETER Population

- Living demo. The question is how registered population changes by month and age for Thailand, provinces, districts and subdistricts.
- Use the Administrative Area population packs for every province and district figure. Subdistrict figures and age-sex pyramids come from `data/subdistricts`, built by `scripts/build-subdistricts.py` from production answers kept outside Git; they must add up to the packs, and missing months stay no data. Import the shared trend module and fetch packs from the sibling path. Rebuild the latest map snapshot from the pinned commit and verify the pack hashes. Preserve all value states and definition breaks.
- Use public administrative area codes in URLs and joins. Outlines are for navigation. Keep the area table usable when outlines fail to load.
- Keep Thai and English complete, honor keyboard focus and reduced motion, and preserve the exact LDS 0.9.7 count and delta palettes across themes. Document the scale domain, counts, dates and boundary in the method.
- Keep shell 0.7.4 and its shared files byte-identical to the family manifest. Update shared files only through a coordinated family release.
- All views are noindex and nofollow. Use one version and cache tag across the product and both routes. Keep identifiers, credentials, private project references and raw exports out of the tree and PR.
- Change production, Pages, the family catalogue and other repositories only after approval.
- Phase 2 (2026-12-17, time-series plan TS-72, at the owner's request): subdistrict files and age-sex pyramids are in `data/subdistricts` (see `DATA_METHOD.md` § Subdistricts and age pyramids); the page shows subdistrict monthly trends and age-sex pyramids at all four levels. Keep the files byte-identical to the build and the repository within its file budget (113 of 250 files with these 78).
- Since release 0.2.1 (citymeter-shell 0.7.5, 2026-12-18, time-series plan TS-72) the dataset picker lists Population (Living): registered people by month, age and sex down to subdistricts.
- Since release 0.2.2 (citymeter-shell 0.7.6, 2026-12-23) the dataset picker lists Land Expropriation (Land): the survey zones of the expropriation decrees, each drafted line checked against the Royal Gazette's own printed map.
