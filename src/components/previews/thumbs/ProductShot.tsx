// PORTFOLIO PREVIEW: Binu case-study cover, "Product page" variant. Not app code.
// Replaces the product-page.jpg screenshot (2026-11-17) with the page itself:
// ProductPageBody from ../web/ProductPage, the bento page as heybinu.com draws
// it today, filled in for a SAMPLE signed-in viewer (see that file's header).
//
// 759 × 480, the home card's cover. A plain browser on Binu's accent ground,
// inset 32px top-left and running off the right and the bottom; the page
// inside at 0.5, so the photo, the name and the whole personal bento
// (safety and routine conflicts) read at rest, fading out above the stage's
// foot (fade crop) instead of cutting the next card. Poster = rest. On hover one
// thing happens: the page scrolls under the sticky nav to the
// evidence-by-claim table.
// compact 358 × 168: the page's own layout (cover under 520 wide), at 0.6,
// opening on the name (one line), the brand and the bento's first row; the address shortened so
// no real words are cut. Still on touch: no hover.

import { Stage } from '../../stageshow/kit/stage'
import { Window } from '../../stageshow/kit/window'
import type { Act } from '../../stageshow/kit/act'
import { ProductPageBody } from '../web/ProductPage'
import '../web/binu.css'
import '../web/product-page.css'
import './product-shot.css'

type S = { down: boolean }

async function script(a: Act<S>) {
  await a.wait(300)
  await a.set({ down: true })
  await a.wait(4200)
}

const URL = 'heybinu.com/product/the-ordinary-niacinamide-10-zinc-1'

export function ShotProduct() {
  return (
    <Stage<S>
      width={759}
      height={480}
      compact={{ below: 520, width: 358, height: 300 }}
      initial={{ down: false }}
      poster={{ down: false }}
      script={script}
      play="hover"
      className="binu bwp-product bs-prod"
    >
      {(s, _rect, layout) => (
        <>
        <Window url={layout === 'compact' ? 'heybinu.com' : URL} urlShape="pill" className="bs-prod-win">
          <div className="bs-prod-view">
            <div className="bs-prod-page" data-down={s.down || undefined}>
              {layout === 'compact' ? <ProductPageBody variant="phone" still /> : <ProductPageBody />}
            </div>
          </div>
        </Window>
        {/* Binu's rose ground rises at the foot as the page starts to scroll */}
        <div className="bs-prod-fade" data-down={s.down || undefined} aria-hidden />
        </>
      )}
    </Stage>
  )
}
