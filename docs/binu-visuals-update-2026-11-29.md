# Binu visuals update, 2026-11-29

The Binu covers and case study visuals were checked against the current skinsavior source and the live site. The ones built from old screenshots were rebuilt as stageshow UI. Nothing here has been built or run on this machine yet (see "Run it" below).

## What changed

**Home page card**
- The Binu card now shows a live stageshow cover (`ShotProduct`, the bento product page) instead of `public/uploads/binu-cover.jpg`. On hover it scrolls to the evidence table.
- This is switched on by `coverComponent: binu-product` in `src/content/projects/skin-savior.md`. Delete that line to go back to the jpg, which is still in place.

**/thumbs-binu**
- All 3 variants are stageshow UI now, not screenshots: Product page (`ProductShot.tsx`), Search results and 3 pages (`BinuShotsCatalogPages.tsx`).
- Search results use real product photos on every card (the live site shows gray placeholders for some).
- The 3-pages variant is now a row of windows on a full blue ground. The Brands nav link was added.

**Case study (/projects/binu)**
- Hero `web/ProductPage`: matches the live bento page (origin, type, irritancy, benefits, personal safety, routine conflicts, description, how it delivers), signed-in nav, the real 2002 niacinamide trial (N = 18) in the evidence card.
- `web/HomeSearchPage`: new nav (Discover, Products, Ingredients, Brands), the Recent Queries list and the new tonight's routine row.
- `web/RoutinePage`: nav only.
- Design workflow before/after: new `public/previews/binu/product-after.jpg` (2880 × 1800). The 2 slots were reversed, so the prototype is now "before" and Binu is "after".
- Checked and already current, no change: ChatQuiz, AddByUrl, SearchStates, ClaimRowsStill, PlainExplanation, UnderlyingResearch.

## Files touched

- `src/pages/index.astro` (import, conditional cover, `.cover--stage` styles)
- `src/content.config.ts` (optional `coverComponent` field)
- `src/content/projects/skin-savior.md` (`coverComponent: binu-product`)
- `src/pages/thumbs-binu.astro` (imports and notes)
- `src/pages/projects/binu.astro` (BeforeAfter slots)
- `src/components/previews/thumbs/BinuShots.tsx` (now re-exports the new variants)
- New: `src/components/previews/thumbs/ProductShot.tsx`, `product-shot.css`, `BinuShotsCatalogPages.tsx`, `binu-catalog-pages.css`, `BinuShotsCatalogPages.REHEARSAL.md`
- `src/components/previews/web/ProductPage.tsx`, `product-page.css`, `ProductPage.REHEARSAL.md`
- `src/components/previews/web/HomeSearchPage.tsx`, `home-search-page.css`, `HomeSearchPage.REHEARSAL.md`
- `src/components/previews/web/RoutinePage.tsx`, `RoutinePage.REHEARSAL.md`
- New image: `src/components/previews/web/img/ordinary-niac-lg.jpg`
- New images: `public/previews/binu/thumbs/catalog/*.jpg` (13 product photos)
- Replaced: `public/previews/binu/product-after.jpg`
- `package.json`: added `lucide-react` (^0.468.0). The stageshow kit's `Icon` part imports it and it wasn't installed.

No longer used but left in place: `public/uploads/binu-cover.jpg`, `public/previews/binu/thumbs/*.jpg`, `src/components/previews/thumbs/binu-shots.css`.

## Sample data (worth knowing)

- The product page shows a **sample signed-in viewer** who reported pregnant or nursing and has 2 niacinamide serums in their routine. The safety and routine-conflict results are what Binu's own code returns for that profile.
- Irritancy stays "Unrated" because Binu has no rating for this product.
- Origin shows "Canada" (true for The Ordinary), but the live catalog lists it as "Not listed".
- The 3 Recent Queries on the home/search page are sample queries.

## Known rough spots

- Some small labels on the product cover render about 9px at full card size.
- The Herbivore photo on the search cover still sits on a light gray square.
- Covers were checked as still frames at 1280 and 390; the hover motion wasn't played through.
- The bubbles ("Picked for you") cover and the ForYouPage update are **paused**. Work in progress is not included here.

## Run it

```
cd ~/Developer/portfolio
npm install
npm run dev
```

Then check `/`, `/thumbs-binu` and `/projects/binu` at desktop and phone width, and commit.
