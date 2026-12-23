// Where the Work pill (and /#work) lands: the first case study's cover this
// far below the bottom of the nav pills. Nudge it here; both callers use it.
export const WORK_GAP = 40;

export function scrollToFirstProject(behavior: ScrollBehavior) {
  const first = document.querySelector<HTMLElement>(".work-list .project");
  if (!first) return;
  const nav = document.querySelector<HTMLElement>(".site-nav");
  const navBottom = nav ? nav.getBoundingClientRect().bottom : 56;
  const top = first.getBoundingClientRect().top + window.scrollY - navBottom - WORK_GAP;
  window.scrollTo({ top, behavior });
}

// Coming back to a card, it lands this far below the top of the screen.
export const HEADER_OFFSET = 88;

/** Jump the home page to the card (or Lab box) that links to `target`. */
export function scrollToProject(target: string, behavior: ScrollBehavior = "auto") {
  const card = document.querySelector<HTMLElement>(
    `.work-list a.project[href="${target}"], .lab-grid a[href="${target}"]`,
  );
  if (!card) return;
  const top = card.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
  // Jump (not smooth) so it feels like you never left that spot.
  window.scrollTo({ top, behavior });
}

// ── Where a card's cover rests ──
// The home page notes, for this window size, where each Work card's cover
// will sit once the page is scrolled to that card (scrollToProject). The end
// of a case study shrinks its cover into exactly that box before it changes
// page (caseEnd.ts), so the card is already where it lands.
export const COVER_REST_KEY = "workCoverRest";

export type CoverRest = {
  vw: number;
  vh: number;
  covers: Record<string, { left: number; top: number; width: number; height: number }>;
};

export function rememberCoverRest() {
  const covers: CoverRest["covers"] = {};
  document.querySelectorAll<HTMLAnchorElement>(".work-list a.project[href]").forEach((a) => {
    const cover = a.querySelector<HTMLElement>(".cover");
    if (!cover) return;
    const r = cover.getBoundingClientRect();
    covers[a.getAttribute("href")!] = {
      left: r.left,
      top: HEADER_OFFSET + r.top - a.getBoundingClientRect().top,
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
