/**
 * The end of a case study shrinks its cover back into its home page card,
 * then changes page with the card already in place (see CaseEnd.astro).
 *
 * The box it shrinks into is the one the home page noted for this window
 * size (rememberCoverRest in workScroll.ts). If there's none (the visitor
 * came straight to the case study, or resized), it's worked out from the
 * carousel's CSS. Re-initialised on every View Transitions navigation.
 */
import { navigate } from "astro:transitions/client";
import {
  CAROUSEL,
  COVER_REST_KEY,
  HEADER_OFFSET,
  scrollToProject,
  syncWorkCarousel,
  type CoverRest,
} from "./workScroll";

const RETURN_KEY = "homeScrollTo"; // read by the home page (index.astro)
const RUN = 1.2; // screens of scroll for the shrink
const SETTLE = 0.85; // the shrink is done by here; the rest holds still
const DETAILS = 32; // the line of details under a card (4px + one 28px line)

let cleanup: (() => void) | null = null;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Where the card's cover sits on the home page, at rest, on this screen. */
function target(href: string, aspect: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  try {
    const rest = JSON.parse(sessionStorage.getItem(COVER_REST_KEY) ?? "null") as CoverRest | null;
    const box = rest && rest.vw === vw && rest.vh === vh ? rest.covers[href] : null;
    if (box) return box;
  } catch {
    /* fall through to the math */
  }
  if (window.matchMedia(CAROUSEL).matches) {
    // .work-pin's --card, centred, the slide (cover + details) centred in the
    // pinned screen and lifted 4vh (index.astro)
    const width = Math.min(760, 0.58 * vw, ((vh - 220) * 759) / 480);
    const height = width * aspect;
    return {
      left: (vw - width) / 2,
      top: (vh - (height + DETAILS)) / 2 - 0.04 * vh,
      width,
      height,
    };
  }
  // Phones: the plain list, the card HEADER_OFFSET below the top, 24px sides
  const width = vw - 48;
  return { left: 24, top: HEADER_OFFSET, width, height: width * aspect };
}

function init() {
  cleanup?.();
  cleanup = null;
  const section = document.querySelector<HTMLElement>("[data-case-end]");
  const card = section?.querySelector<HTMLElement>(".case-end-card");
  const href = section?.dataset.href;
  if (!section || !card || !href || reduced()) return;

  let box = { left: 0, top: 0, width: 0, height: 0 };
  let s0 = 1;
  let ty0 = 0;
  let leaving = false;
  // Only change page once the visitor has scrolled into the end themselves:
  // coming Back to a case study restores the scroll to its bottom, and that
  // shouldn't bounce them straight home again.
  let armed = false;

  const cover = card.querySelector<HTMLElement>(".cover");
  const place = (b: typeof box) => {
    section.style.setProperty("--end-left", `${b.left}px`);
    section.style.setProperty("--end-top", `${b.top}px`);
    section.style.setProperty("--end-w", `${b.width}px`);
  };
  const layout = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    section.style.setProperty("--run", `${RUN * 100}vh`);
    // Width first (it doesn't depend on the shape), then the card's own
    // shape from the cover as drawn at that width (a live cover sets its own
    // height), then where it sits, which can.
    place(target(href, 480 / 759));
    const aspect = cover && cover.offsetWidth ? cover.offsetHeight / cover.offsetWidth : 480 / 759;
    box = target(href, aspect);
    place(box);
    // Large to start: as wide as the screen allows (40px sides) and no
    // taller than it (80px top and bottom, clear of the header), centred
    const h = box.width * aspect;
    s0 = Math.max(1, Math.min((vw - 80) / box.width, (vh - 160) / h));
    ty0 = vh / 2 - (box.top + h / 2);
    section.style.setProperty("--s0", String(s0));
    section.style.setProperty("--ty0", `${ty0}px`);
  };

  const update = () => {
    if (!section.isConnected || leaving) return;
    const r = section.getBoundingClientRect();
    const run = r.height - window.innerHeight; // the scroll the shrink takes
    const p = run > 0 ? clamp(-r.top / run) : 0;
    const e = easeInOut(clamp(p / SETTLE));
    section.style.setProperty("--e", e.toFixed(4));
    // The page under the cover turns into the home page's paper as it starts
    section.style.setProperty("--ground", clamp(p / 0.35).toFixed(3));

    const atBottom =
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    if (p < 0.9) armed = true;
    if (armed && p >= 1 && atBottom) leave();
  };

  // At the bottom: the cover sits exactly where its card does on the home
  // page. Change page, and put the home page on that card before the new
  // page is shown (astro:after-swap runs inside the view transition). Just
  // for this change, the cover and the card share a view-transition name,
  // so the browser keeps the one picture in place while the rest of the
  // home page fades in around it.
  const leave = () => {
    leaving = true;
    const name = section.dataset.name;
    sessionStorage.setItem(RETURN_KEY, href);
    if (cover && name) cover.style.viewTransitionName = name;
    const land = () => {
      if (location.pathname !== "/") return;
      scrollToProject(href, "instant");
      syncWorkCarousel();
      const homeCover = document.querySelector<HTMLElement>(
        `.work-list a.project[href="${href}"] .cover`,
      );
      if (!homeCover || !name) return;
      homeCover.style.viewTransitionName = name;
      // Off again before the next page change starts, so opening the card
      // later doesn't fly it down to the end of its case study
      document.addEventListener(
        "astro:before-preparation",
        () => homeCover.style.removeProperty("view-transition-name"),
        { once: true },
      );
    };
    document.addEventListener("astro:after-swap", land, { once: true });
    navigate("/");
  };

  section.classList.add("is-live");
  layout();
  update();
  const onResize = () => {
    layout();
    update();
  };
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", onResize);
  // A live cover (Binu's) settles its height once it's drawn
  const ro = new ResizeObserver(onResize);
  if (cover) ro.observe(cover);

  cleanup = () => {
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", onResize);
    ro.disconnect();
  };
}

export function setupCaseEnd() {
  document.addEventListener("astro:page-load", init);
  document.addEventListener("astro:before-swap", () => {
    cleanup?.();
    cleanup = null;
  });
}
