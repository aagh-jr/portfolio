// PORTFOLIO PREVIEW: Binu cover, "3 · Search results". Not app code.
// The real niacinamide search on heybinu.com, rebuilt as stageshow UI so every
// card has its real product photo (the live page shows grey placeholder glyphs
// for some products). Order, names, brands, types and counts are the live
// results captured 2026-11-29; photos were cropped from the 2026-11-17 capture.
// Hover: the results scroll to the next row. Design 759 x 356, compact 358 x 340.
//
// Real strings: the query, the result count, the type filter, and the names on
// the products in view. Everything else is the product's own chrome.

// Direct kit imports (not kit/index.ts) so lucide-react isn't pulled in.
import { Stage } from '../../stageshow/kit/stage'
import { Window } from '../../stageshow/kit/window'
import { useLook } from '../../stageshow/kit/looks'
import type { Act } from '../../stageshow/kit/act'
import './binu-catalog-pages.css'

const IMG = '/previews/binu/thumbs/catalog'
const W = 759
const H = 356

export const PRODUCTS = [
  { brand: 'Herbivore', name: 'NOVA Turmeric + Niacinamide Bi-Phase Glow Facial Oil', type: 'Oil', img: 'herbivore-nova' },
  { brand: 'First Aid Beauty', name: 'Brighten + Glow Bronzing Drops with Niacinamide', type: 'Serum', img: 'fab-bronzing' },
  { brand: 'First Aid Beauty', name: 'Ultra Repair Firming Day Cream with Peptides, Niacinamide + Collagen', type: 'Moisturizer', img: 'fab-day-cream' },
  { brand: 'First Aid Beauty', name: 'Daily Resurfacing Lotion with 2% Niacinamide', type: 'Moisturizer', img: 'fab-lotion' },
  { brand: 'First Aid Beauty', name: 'Ultra Repair Firming Night Cream with Colloidal Oatmeal + Niacinamide', type: 'Moisturizer', img: 'fab-night-cream' },
  { brand: 'APLB', name: 'Tranexamic Acid Niacinamide Sheet Mask', type: 'Mask', img: 'aplb-txa-mask' },
  { brand: 'APLB', name: 'Glutathione Niacinamide Sheet Mask', type: 'Mask', img: 'aplb-gluta-mask' },
  { brand: 'Anua', name: 'Niacinamide 10 TXA 4 Serum', type: 'Serum', img: 'anua-niac' },
  { brand: 'TruSkin', name: 'Niacinamide (B3) Facial Serum', type: 'Serum', img: 'truskin-b3' },
]

const TYPES: [string, string][] = [
  ['All types', ''],
  ['Moisturizers', '519'],
  ['Serums', '455'],
  ['Cleansers', '438'],
  ['Sunscreens', '336'],
  ['Masks', '325'],
  ['Toners', '212'],
  ['Face Creams', '127'],
  ['Eye Creams', '120'],
]

type S = { down: boolean }
async function script(a: Act<S>) {
  await a.wait(300)
  await a.set({ down: true })
  await a.wait(4000)
}

export function Card({ p }: { p: (typeof PRODUCTS)[number] }) {
  return (
    <div className="bc-card">
      <img className="bc-img" src={`${IMG}/${p.img}.jpg`} alt="" />
      <div className="bc-body">
        <span className="bc-brand">{p.brand}</span>
        <span className="bc-name">{p.name}</span>
        <span className="bc-type">{p.type}</span>
      </div>
    </div>
  )
}

export function Nav({ active }: { active: 'Products' | 'Ingredients' }) {
  return (
    <div className="bc-nav">
      <span className="bc-mark">binu</span>
      {(['Discover', 'Products', 'Ingredients', 'Brands'] as const).map((n) => (
        <span key={n} className="bc-link" data-on={n === active || undefined}>
          {n}
        </span>
      ))}
      <span className="bc-search">
        <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <span className="bc-search-label">Search products</span>
      </span>
    </div>
  )
}

function Scene({ s }: { s: S }) {
  const { layout } = useLook()
  const compact = layout === 'compact'
  const shown = compact ? PRODUCTS.slice(0, 6) : PRODUCTS
  return (
    <Window chrome="card" url="heybinu.com/products?q=niacinamide" className="bc-win">
      <Nav active="Products" />
      <div className="bc-viewport">
        <div className="bc-page" data-down={s.down || undefined}>
          <div className="bc-head">
            <span className="bc-title">Results for “niacinamide”</span>
            <span className="bc-sub">64 products match “niacinamide”</span>
          </div>
          <div className="bc-cols">
            {!compact && (
              <div className="bc-filter">
                <span className="bc-filter-title">Filter</span>
                <span className="bc-chip">“niacinamide” ×</span>
                <span className="bc-label">Type</span>
                {TYPES.map(([t, n]) => (
                  <span key={t} className="bc-type-row" data-on={!n || undefined}>
                    <span>{t}</span>
                    <span className="bc-count">{n}</span>
                  </span>
                ))}
              </div>
            )}
            <div className="bc-grid">
              {shown.map((p) => (
                <Card key={p.img} p={p} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </Window>
  )
}

export function ShotCatalog() {
  return (
    <Stage<S>
      width={W}
      height={H}
      compact={{ below: 560, width: 358, height: 340 }}
      initial={{ down: false }}
      script={script}
      play="hover"
      className="bc"
    >
      {(s) => <Scene s={s} />}
    </Stage>
  )
}

// ── 4 · Three pages: ingredient, product, search side by side ──────────────
// The product page leads in front; the ingredient page and the search sit
// behind it, each cut by the stage so only their near column shows. Every
// value is live on heybinu.com: Niacinamide's role and clashes, The
// Ordinary serum's two claims and their evidence strength, the search's
// first serum. Hover: the side pages part a little and the product lifts.

type RowS = { spread: boolean }
async function rowScript(a: Act<RowS>) {
  await a.wait(200)
  await a.set({ spread: true })
  await a.wait(3600)
}

const CLAIMS = [
  { name: 'Evens tone', level: 4, label: 'Strong evidence' },
  { name: 'Minimizes pores', level: 3, label: 'Moderate evidence' },
]

function Meter({ level }: { level: number }) {
  return (
    <span className="bp-meter" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <i key={i} data-on={i < level || undefined} style={{ height: 6 + i * 3 }} />
      ))}
    </span>
  )
}

function ProductWin() {
  const { layout } = useLook()
  const url = layout === 'compact' ? 'heybinu.com/product/the-ordinary…' : 'heybinu.com/product/the-ordinary-niacinamide'
  return (
    <Window chrome="card" url={url} className="bp-win bp-win--product">
      <Nav active="Products" />
      <div className="bp-product">
        <div className="bp-top">
          <img className="bp-photo" src={`${IMG}/ordinary-niac.jpg`} alt="" />
          <div className="bp-ident">
            <span className="bp-name">Niacinamide 10% + Zinc 1%</span>
            <span className="bp-brand">The Ordinary</span>
            <span className="bp-pills">
              <span className="bp-pill">Evens tone</span>
              <span className="bp-pill">Minimizes pores</span>
            </span>
          </div>
        </div>
        <span className="bp-section">Evidence by claim</span>
        <div className="bp-table">
          {CLAIMS.map((c) => (
            <div key={c.name} className="bp-claim">
              <span className="bp-claim-name">{c.name}</span>
              <span className="bp-strength">
                <Meter level={c.level} />
                <span className="bp-strength-label">{c.label}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Window>
  )
}

function IngredientWin() {
  return (
    <Window chrome="card" className="bp-win bp-win--left">
      <div className="bp-ing">
        <div className="bp-ing-list" aria-hidden="true">
          {[120, 96, 132, 88, 110, 124, 92, 118, 104].map((w, i) => (
            <i key={i} style={{ width: w }} />
          ))}
        </div>
        <div className="bp-ing-detail">
          <span className="bp-ing-title">Niacinamide</span>
          <span className="bp-ing-aka">Also known as Nicotinamide</span>
          <span className="bp-ing-h">Overview</span>
          <span className="bp-box">
            <span className="bp-box-label">Role</span>
            <span className="bp-box-value">Active</span>
          </span>
          <span className="bp-box">
            <span className="bp-box-label">Clashes</span>
            <span className="bp-box-value">None known</span>
          </span>
        </div>
      </div>
    </Window>
  )
}

function SearchWin() {
  return (
    <Window chrome="card" className="bp-win bp-win--right">
      <div className="bp-search">
        <span className="bp-search-title">Results for “niacinamide”</span>
        <div className="bp-search-grid">
          <Card p={PRODUCTS[7]} />
          <Card p={PRODUCTS[8]} />
        </div>
      </div>
    </Window>
  )
}

export function ShotPages() {
  return (
    <Stage<RowS>
      width={W}
      height={H}
      compact={{ below: 560, width: 358, height: 340 }}
      initial={{ spread: false }}
      script={rowScript}
      play="hover"
      className="bp bc"
    >
      {(s) => (
        <div className="bp-row" data-spread={s.spread || undefined}>
          <IngredientWin />
          <SearchWin />
          <ProductWin />
        </div>
      )}
    </Stage>
  )
}
