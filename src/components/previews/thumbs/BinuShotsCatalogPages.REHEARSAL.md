# BinuShotsCatalogPages: rehearsal

Exports `ShotCatalog` and `ShotPages` (759 x 356, compact 358 x 340, play on hover).
They replace the "3 · Search results" and "4 · Three pages" variants in
`BinuShots.tsx`, which were 2026-11-17 screenshots (`search-page.jpg`,
`ingredients-page.jpg`). `ShotProduct` (variant 2) is untouched (Builder B).

## Gold copied
- ShotCatalog: `fade-crop` / pinned bottom bleed. One window inset 64px from both
  sides on Binu's accent ground (#eaf1fe), running off the bottom.
- ShotPages: `window-row`. Product page in front, ingredient and search pages
  behind, each cut by the stage so only their near column shows.

## What changed
- Built as stageshow UI (kit `Window chrome="card"`), not screenshots.
- Content is the live site's (captured 2026-11-29): the query, "64 products
  match", the type counts, the first 9 results in their live order with real
  brands, names and types; Niacinamide's role (Active) and clashes (None
  known); The Ordinary serum's two claims (Evens tone: strong, Minimizes
  pores: moderate). No grades or claims were invented.
- Every card has a real product photo. The live page shows grey placeholder
  glyphs for Anua, FAB creams, APLB and TruSkin; these photos were cropped
  from the 2026-11-17 2x capture and live in
  `public/previews/binu/thumbs/catalog/`.
- Fewer real words than the screenshots: the nav is cut to Discover /
  Products / Ingredients + search, the side pages show one column each.
- Hover: catalog scrolls one row (2.4s ease); pages part 28px and the front
  page lifts 8px.

## Gate
`film.mjs --still` at 1280 and 390: ShotPages "no issues". ShotCatalog: only
`layout: div.bc-body leaves -N px below its last child`, which is the card's
bottom padding bleeding off the stage on purpose (text stays whole).
Hover end state filmed once (c-catalog-down.png) before the scroll was
lengthened to 208px; not re-filmed.

## Not checked
- Motion contact sheet / `--gate` not run (stills only).
- Not rendered inside Astro; font `@font-face` urls assume
  `previews/web/fonts/` next to `previews/thumbs/`.
- `thumbs-binu.astro` still imports the old `ShotCatalog` / `ShotPages` from
  `BinuShots.tsx`; swap the import when adopting.
