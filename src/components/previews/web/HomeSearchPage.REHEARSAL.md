# HomeSearchPage: rehearsal (2026-11-29 update)

## Why it changed
Compared against skinsavior `apps/web` as of 2026-11-25 (the preview was built
~2026-11-07):
- `SiteNavView`: links are now Discover, Products, Ingredients, Brands
  (Search and For you are gone; /for-you redirects to /discover).
- `HomeView`: `RecentQueries` now sits under the search pill.
- `HomeRoutineSummary` now renders `RoutineGlance`: one half of the routine
  (AM 05:00-15:00, PM otherwise) as a row of 120px tiles with the sun/moon
  switch, title + aside, a right-edge fade and the + button. The old Morning /
  Night columns are gone.

## What changed
- Nav links, the new `Recent` and `Glance` parts (PM half: "Tonight's PM
  Routine", "Sleep well ...zzz", the night's 4 products), CSS for both.
- `hs-main` top padding 280 -> 160 (header 80 + main pt-20 in the source) and
  the page script's scroll 190 -> 110 so the poster keeps the greeting clear of
  the nav. Search pill, chips, dropdown and the story are unchanged.
- Recent queries ("retinal", "sunscreen for oily skin", "centella") are sample
  history; search_history is per viewer.

## Gate
Stills at 1280 (rest + poster) and 390 (phone). Remaining notes are the
pre-existing ones: phone meta text renders small, the glance row clips its
tiles on the phone (the source scrolls it sideways), `HomeSearchTile` gutters.

## Not checked
Full loop / contact sheet, the AM/PM switch animation (static PM knob), Astro
render.
