# ProductPage / ProductShot rehearsal (Builder B, 2026-11-29)

## What changed
- ProductPage.tsx + product-page.css: the identity section is now the live bento page
  (ProductIdentityView, Figma 784:5558): h1 then brand, 6-column glass-card grid
  (Origin, Product type, Irritancy, Benefits / Personal safety, Routine conflict(s) /
  Description / How it delivers), glass gallery tile, signed-in nav (Discover, Products,
  Ingredients, Brands, search, account circle). Phone variant uses the app's 3-column grid.
- Niacinamide ingredient card: live /ingredients content (description; 2002 BJD randomized
  trial, N = 18, "Positive result") with the RCT dice mark, replacing fixture copy.
- Hero poster is now the top of the page (bento filled). Phone poster skips the gallery so
  it opens on the name and bento. Script and timings unchanged.
- New exports: ProductPageBody (no stage), ProductPageStill (1440 x 900).
- New image: img/ordinary-niac-lg.jpg (640px, cropped from the 2026-11-17 2x screenshot;
  the 360px original was soft at 2x). img/boj-glow.jpg and img/anua-niac.jpg are reused.
- thumbs/ProductShot.tsx + product-shot.css: the "Product page" home-card cover rebuilt as
  stageshow UI (no screenshot). 759 x 356, compact 358 x 168. Layout: corner bleed on Binu's
  accent ground with a fade crop at the foot. Hover: page scrolls under the nav to the
  evidence table.
- public/previews/binu/product-after.jpg: re-rendered 2880 x 1800 still of the new page.

## Sample / honesty notes (keep in the case study captions if asked)
- SAMPLE signed-in viewer: reported pregnant or nursing; routine = Beauty of Joseon Glow
  Serum (AM) + Anua Niacinamide 10 TXA 4 Serum (PM). The safety line and the two duplicate
  thumbnails are what Binu's own code returns for those inputs (PregnancyMarker "clear" for a
  formula with no retinoids; REDUNDANCY_GROUPS "brightening" for niacinamide in all three).
- Irritancy stays "Unrated": no ratings exist for this formula and the app never shows Low
  for a missing rating.
- Origin "Canada" is a SAMPLE value (true for The Ordinary/DECIEM) where the live catalogue
  says "Not listed". Revert to Not listed if you want strict parity.
- INCI list shows 11 ingredients; the live page lists 13 because of a parsing duplicate
  ("Niacinamide 10%", "Zinc Pca" repeated). Not reproduced.

## Gold copied
- Hero: its own previous layout (wide hero in a Window, Phone compact).
- Cover: corner bleed + fade-crop (examples/fade-crop) on a colored stage.

## Checked
- Stills at 1280 and 390 (out/shots/product-hero-*.png, product-cover-*.png), hero loop
  contact sheet (product-hero-sheet.png), cover hover sheet (product-cover-hover.png),
  tile poster, before/after still. tsc clean.

## Not checked / known
- film --gate not run to "rehearsal passed": remaining lines are app-fidelity "loose stack"
  (the app's own 8px label gap), crop-driven layout notes, and pre-existing Swap handoff lines
  in the ingredient card.
- Compact cover labels render about 6.6px on a phone (values about 10px).
- Phone hero: poster (gallery skipped) differs from the loop's first frame (gallery shown).
- Not built inside the real Astro site; Astro SVG/asset import differences not tested
  (only jpgs are imported, through src()).
- Flag emoji renders as letters on Windows.
