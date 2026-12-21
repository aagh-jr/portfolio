// Where the Work pill (and /#work) lands: the first case study's cover this
// far below the bottom of the nav pills. Nudge it here; both callers use it.
export const WORK_GAP = 40;

export function scrollToFirstProject(behavior: ScrollBehavior) {
  const first = document.querySelector<HTMLElement>(".work-list .project");
  if (!first) return;
  // Carousel (pinned): land where the pin starts, first card in place
  const sticky = document.querySelector<HTMLElement>(".work-sticky");
  if (sticky && getComputedStyle(sticky).position === "sticky") {
    const pin = sticky.parentElement!;
    window.scrollTo({ top: pin.getBoundingClientRect().top + window.scrollY, behavior });
    return;
  }
  const nav = document.querySelector<HTMLElement>(".site-nav");
  const navBottom = nav ? nav.getBoundingClientRect().bottom : 56;
  const top = first.getBoundingClientRect().top + window.scrollY - navBottom - WORK_GAP;
  window.scrollTo({ top, behavior });
}

// ── The Work carousel's geometry ──
// Shared by the home page (which drives the carousel) and the end of each
// case study (which lands back on its card, see caseEnd.ts).
//
// While .work-pin scrolls past, the cards slide left (--shift = slides
// moved). The runway per move is one step (card + gap) of scroll, where
// the cards move pixel for pixel with the page, plus a dwell, split half
// before and half after, where the card holds still. Off (plain list) on
// phones and with reduced motion, matching the CSS.
export const CAROUSEL = "(min-width: 641px) and (prefers-reduced-motion: no-preference)";

export function workCarousel() {
  const pin = document.querySelector<HTMLElement>(".work-pin");
  const list = pin?.querySelector<HTMLElement>(".work-list");
  const n = list?.children.length ?? 0;
  if (!pin || !list || n < 2 || !window.matchMedia(CAROUSEL).matches) return null;
  const kids = list.children as HTMLCollectionOf<HTMLElement>;
  const step = kids[1].offsetLeft - kids[0].offsetLeft; // card + gap, px
  const run = pin.offsetHeight - window.innerHeight;
  const per = run / (n - 1); // runway per move
  const half = Math.max(0, per - step) / 2; // half the dwell
  // runway y (0..run) -> slides moved
  const shiftAt = (y: number) => {
    const i = Math.min(Math.floor(y / per), n - 2);
    return i + Math.min(1, Math.max(0, (y - i * per - half) / step));
  };
  // slides moved -> runway y; at a whole slide, the end of the dwell the
  // direction of travel reaches first
  const yAt = (shift: number, forward: boolean) => {
    let i = Math.min(Math.floor(shift), n - 2);
    let u = shift - i;
    if (u === 0 && forward && i > 0) { i -= 1; u = 1; }
    return i * per + half + u * step;
  };
  return { pin, list, n, run, step, shiftAt, yAt };
}

/** Slide the carousel to match the current scroll (--shift on the row,
 *  --seen on each slide). Cleared when the carousel is off. */
export function syncWorkCarousel() {
  const c = workCarousel();
  const list = document.querySelector<HTMLElement>(".work-list");
  if (!c) {
    list?.style.removeProperty("--shift");
    list?.querySelectorAll<HTMLElement>(".slide").forEach((el) => el.style.removeProperty("--seen"));
    return;
  }
  const y = Math.min(c.run, Math.max(0, -c.pin.getBoundingClientRect().top));
  const shift = c.shiftAt(y);
  c.list.style.setProperty("--shift", String(shift));
  // 1 for the card in the middle, falling to 0 a slide away
  Array.from(c.list.children as HTMLCollectionOf<HTMLElement>).forEach((el, k) =>
    el.style.setProperty("--seen", String(Math.max(0, 1 - Math.abs(shift - k)))),
  );
}

// Off the carousel, a card lands this far below the top of the screen.
export const HEADER_OFFSET = 88;

/** Jump the home page to the card (or Lab box) that links to `target`. */
export function scrollToProject(target: string, behavior: ScrollBehavior = "auto") {
  const card = document.querySelector<HTMLElement>(
    `.work-list a.project[href="${target}"], .lab-grid a[href="${target}"]`,
  );
  if (!card) return;
  const c = workCarousel();
  const idx = c ? [...c.list.children].findIndex((s) => s.contains(card)) : -1;
  if (c && idx >= 0) {
    // In the carousel: the point in the pin's runway where this card rests
    const pinTop = c.pin.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: pinTop + (idx / (c.n - 1)) * c.run, behavior });
    return;
  }
  const top = card.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
  // Jump (not smooth) so it feels like you never left that spot.
  window.scrollTo({ top, behavior });
}

// ── Where a card's cover rests ──
// The home page notes, for this window size, where each Work card's cover
// sits on screen when the card is at rest in the middle of the carousel.
// The end of a case study shrinks its cover into exactly that box before it
// changes page (caseEnd.ts), so the card is already where it lands.
export const COVER_REST_KEY = "workCoverRest";

export type CoverRest = {
  vw: number;
  vh: number;
  covers: Record<string, { left: number; top: number; width: number; height: number }>;
};

export function rememberCoverRest() {
  const c = workCarousel();
  const sticky = document.querySelector<HTMLElement>(".work-sticky");
  if (!c || !sticky) return;
  const stickyTop = sticky.getBoundingClientRect().top;
  const covers: CoverRest["covers"] = {};
  c.list.querySelectorAll<HTMLAnchorElement>("a.project[href]").forEach((a) => {
    const cover = a.querySelector<HTMLElement>(".cover");
    if (!cover) return;
    const r = cover.getBoundingClientRect();
    // Height and width don't change as the row slides; the top is taken
    // inside the pinned screen, so it holds wherever the page is scrolled.
    // At rest every card is centred, so left comes from its width.
    covers[a.getAttribute("href")!] = {
      left: (window.innerWidth - r.width) / 2,
      top: r.top - stickyTop,
      width: r.width,
      height: r.height,
    };
  });
  const rest: CoverRest = { vw: window.innerWidth, vh: window.innerHeight, covers };
  try {
    sessionStorage.setItem(COVER_REST_KEY, JSON.stringify(rest));
  } catch {
    /* storage full or off: the case study falls back to its own math */
  }
}
