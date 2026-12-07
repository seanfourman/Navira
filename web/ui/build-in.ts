// How a page comes in (Sean 2026-11-27: "להראות את הכל חוץ מהטקסטים עצמם ושתהיה אנימציית
// כניסה להכל כאילו יצירה של הקווים של הריבועים והכל"): first its frame builds itself, the words still unseen, then
// the words come. Each block of the page is drawn in from the side the page reads from, one after another, so its
// rules and frames seem to draw themselves across; a list's rows each draw in after the one before; the flat colour
// cells fill from their foot and their line drawings draw; and once the frame stands, every word fades in where it
// will stay. Run on the page as it is first laid out (app.tsx), and with the header too when the site opens.
//
// Done with the Web Animations API rather than classes, so the page's own CSS animations are never replaced and
// started again, and nothing stays changed afterwards: each animation holds its start only while it waits (fill
// "backwards") and leaves the element as it was when it ends.

const EASE = "cubic-bezier(0.6, 0, 0.2, 1)";
// Where the words begin, after the frame has had its time.
const WORDS_AT = 650;
// Parts that come in their own way, or must not be touched: the hills at the home page's end (they draw themselves
// when they come into sight), the flower that loads, and anything already moving on its own.
const SKIP = ".hj, .fl, .s-foot, [data-no-build]";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The page's blocks: a page's root's children (a page drawn in one container, such as the home page's s-home), or the
// main body's children themselves.
function blocks(body: HTMLElement) {
  const out: HTMLElement[] = [];
  for (const child of Array.from(body.children) as HTMLElement[]) {
    if (child.matches(SKIP)) continue;
    const inner = Array.from(child.children) as HTMLElement[];
    if (inner.length >= 2 && child.offsetHeight > 0) out.push(...inner.filter((el) => !el.matches(SKIP)));
    else out.push(child);
  }
  return out.filter((el) => el.offsetWidth > 0 && el.offsetHeight > 0);
}

// The rows of a list: three or more children of one element with the same class, each about as wide as it.
function rows(scope: HTMLElement) {
  const out: HTMLElement[][] = [];
  for (const parent of [scope, ...Array.from(scope.querySelectorAll<HTMLElement>("*"))]) {
    if (parent.closest(SKIP)) continue;
    const kids = Array.from(parent.children) as HTMLElement[];
    if (kids.length < 3) continue;
    const cls = kids[0].className;
    if (typeof cls !== "string" || !cls || !kids.every((k) => k.className === cls)) continue;
    if (kids[0].offsetWidth < parent.clientWidth * 0.6) continue;
    out.push(kids);
  }
  return out;
}

// Every element with words of its own (a text node with something in it), but not inside drawings or skipped parts.
function wordy(scope: HTMLElement) {
  const out: HTMLElement[] = [];
  for (const el of [scope, ...Array.from(scope.querySelectorAll<HTMLElement>("*"))]) {
    if (el instanceof SVGElement || el.closest(SKIP) || el.closest("svg")) continue;
    if (Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())) out.push(el);
  }
  return out;
}

// A page that waits for its own data shows the page's flower alone meanwhile (PageSkeleton: the profile, the settings,
// the new jobs, the portfolio, a document in the editor): it builds in whole once its data is in.
const PAGE_WAIT = ".spf-wait, .sset-loading, .snp-wait, .pfs-wait, .sde-wait";
// A part of a page that waits for its own data with the flower in its place, the page around it already shown (the
// documents' parts: the rules, the files and a file opened, a CV or letter in the editor): what takes the flower's
// place builds in where it stands (watchParts). The job page does the same for itself (job-view.tsx).
const PART_WAIT = ".sd-wait";
// A wait shorter than this was never seen, so what comes after it counts as ready at once.
const SEEN_WAIT = 250;

// A page shown with its data already in: no building, only a short fade, so it doesn't jump in. Its opacity only, as
// a move would hold what is fixed in the page (the conversations' drawer) to it while it lasts.
function quickIn(body: HTMLElement) {
  if (still() || typeof body.animate !== "function") return;
  body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
  // The page's own entrances (the big heading rising, its line drawing under it) wait for a frame to build first; with
  // none to wait for they start that much sooner and run twice as fast (Sean 2026-11-27: the heading came up long
  // after the page). Not the ones that go on (the flower's leaves), whose delays set them apart from each other, nor
  // those of a part that comes in its own way (the conversations' list unrolling from the header's rule).
  for (const run of body.getAnimations({ subtree: true })) {
    const target = (run.effect as KeyframeEffect | null)?.target;
    if (!("animationName" in run) || !run.effect || run.effect.getComputedTiming().iterations === Infinity || target?.closest(".hj, .fl, [data-no-build]")) continue;
    run.currentTime = Math.min(Number(run.effect.getTiming().delay) || 0, WORDS_AT);
    run.playbackRate = 2;
  }
}

// How a page comes in (Sean 2026-11-27: "רק אם צריך לטעון משהו... אם משהו מוכן לתצוגה אז אין צורך לעשות אנימציות
// מעבר... או לעשות אותן ממש מהירות"): built in only after a wait that was seen (the site opening, waited set; or the
// page's own flower shown long enough, once its data is in), and otherwise only a short fade. The header builds in
// with the site opening even while the page still waits. Gives back what stops the watch, for when the page goes first.
export function pageIn(body: HTMLElement | null, header: HTMLElement | null, waited: boolean): () => void {
  if (!body) return () => {};
  const parts = watchParts(body);
  if (!body.querySelector(PAGE_WAIT)) {
    if (waited) buildIn(body, header);
    else quickIn(body);
    return parts;
  }
  if (header) buildIn(null, header);
  const since = performance.now();
  // Told of the change before it is painted, so the page is never seen standing before it builds.
  const watch = new MutationObserver(() => {
    if (body.querySelector(PAGE_WAIT)) return;
    watch.disconnect();
    if (waited || performance.now() - since >= SEEN_WAIT) buildIn(body);
    else quickIn(body);
  });
  watch.observe(body, { childList: true, subtree: true });
  return () => { watch.disconnect(); parts(); };
}

// While a page is shown: when a part's flower goes after it was seen, what came in its place (in the same commit, in
// the same parent) builds in as a page does, the rest of the page staying as it is (Sean 2026-11-30: the pages that
// wait for their own data didn't build in like the rest of the site). Gives back what stops the watch.
function watchParts(body: HTMLElement) {
  const since = new WeakMap<Element, number>();
  const waitsIn = (el: HTMLElement) => (el.matches(PART_WAIT) ? [el] : Array.from(el.querySelectorAll<HTMLElement>(PART_WAIT)));
  waitsIn(body).forEach((el) => since.set(el, performance.now()));
  const watch = new MutationObserver((records) => {
    const at = performance.now();
    const came = new Map<Node, HTMLElement[]>();
    const went = new Set<Node>();
    for (const r of records) {
      for (const n of Array.from(r.addedNodes)) {
        if (!(n instanceof HTMLElement)) continue;
        waitsIn(n).forEach((el) => since.set(el, at));
        came.set(r.target, [...(came.get(r.target) ?? []), n]);
      }
      for (const n of Array.from(r.removedNodes)) {
        if (n instanceof HTMLElement && waitsIn(n).some((el) => at - (since.get(el) ?? at) >= SEEN_WAIT)) went.add(r.target);
      }
    }
    for (const parent of went) buildBlocks((came.get(parent) ?? []).filter((el) => el.isConnected && !waitsIn(el).length));
  });
  watch.observe(body, { childList: true, subtree: true });
  return () => watch.disconnect();
}

// A page, or a part of one, that came after a wait of its own that was seen (the job page once its posting is read):
// built in as a page is, but its own children are its blocks, so the rules drawn on them (the lines over and under a
// row of facts, the line over each part) draw in with them rather than standing there first (Sean 2026-11-30). What
// stood through the wait and stays (skip) is left as it is.
export function buildPart(root: HTMLElement | null, skip = "") {
  if (!root) return;
  buildBlocks((Array.from(root.children) as HTMLElement[]).filter((el) => !el.matches(SKIP) && !(skip && el.matches(skip))));
}

// Blocks that came in, each drawn in, their words after; their own entrance (a rise, as the documents' parts have)
// gives way to it.
function buildBlocks(els: HTMLElement[]) {
  const shown = els.filter((el) => el.offsetWidth > 0 && el.offsetHeight > 0);
  if (!shown.length || still() || typeof shown[0].animate !== "function") return;
  for (const el of shown) {
    for (const run of el.getAnimations()) {
      if ("animationName" in run && run.effect && run.effect.getComputedTiming().iterations !== Infinity) run.finish();
    }
  }
  build(shown[0], shown, null, shown);
}

export function buildIn(body: HTMLElement | null, header?: HTMLElement | null) {
  const root = body ?? header;
  if (!root || still() || typeof root.animate !== "function") return;
  build(root, [...(header ? [header] : []), ...(body ? blocks(body) : [])], header ?? null, body ? [body] : []);
}

// The building itself: the blocks drawn in one after another, then a list's rows, the colour cells and their drawings,
// and the words, all within the scopes (the page's body, or the blocks that came).
function build(root: HTMLElement, parts: HTMLElement[], header: HTMLElement | null, scopes: HTMLElement[]) {
  const rtl = getComputedStyle(root).direction === "rtl";
  // Hidden but for the side the page reads from, then opened to the other. The opening reaches a little over and under
  // the block, so the rules drawn just outside it (the cells' rules over and under them) draw in with it rather than
  // showing only at the end (Sean 2026-11-27).
  const closed = rtl ? "inset(-24px 0 -24px 100%)" : "inset(-24px 100% -24px 0)";
  const open = "inset(-24px 0 -24px 0)";
  const wipe = (el: Element, delay: number, duration = 700) =>
    el.animate([{ clipPath: closed }, { clipPath: open }], { duration, delay, easing: EASE, fill: "backwards" });

  parts.forEach((el, i) => wipe(el, i * 80));

  // A list's rows after their block, each a moment after the one before.
  for (const list of scopes.flatMap(rows)) list.slice(0, 14).forEach((row, i) => wipe(row, 220 + i * 55, 600));

  // Shut on the side the page reads from, for what opens sideways below.
  const shut = rtl ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";

  // The green stroke under the page's word in the menu sweeps in only once its word has come, as it sweeps on going
  // from page to page (navira.css, .s-hl): drawn in a colour of its own, it stood there before the words (Sean
  // 2026-11-29: "המרקר צריך לעשות את האנימציה שלו רק אחרי שהטקסט כבר מופיע").
  header?.querySelectorAll<SVGElement>('.s-nav > a[aria-current="page"] .s-hl').forEach((hl) => {
    hl.animate([{ clipPath: shut }, { clipPath: "inset(0 0 0 0)" }], { duration: 500, delay: WORDS_AT + 450, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "backwards" });
  });

  // The flat colour cells fill in from the side the page reads from, as the rules draw (Sean 2026-11-27: sideways, not
  // up), one after another, and their drawings draw.
  scopes.flatMap((scope) => [...(scope.matches(".s-cell") ? [scope] : []), ...Array.from(scope.querySelectorAll<HTMLElement>(".s-cell"))]).forEach((cell, i) => {
    if (cell.closest(SKIP)) return;
    cell.animate([{ clipPath: shut }, { clipPath: "inset(0 0 0 0)" }], { duration: 650, delay: 300 + i * 90, easing: EASE, fill: "backwards" });
    cell.querySelectorAll<SVGPathElement>(".s-draw path").forEach((path) => {
      path.animate([{ strokeDasharray: "1 2", strokeDashoffset: "1" }, { strokeDasharray: "1 2", strokeDashoffset: "0" }],
        { duration: 900, delay: 700 + i * 90, easing: "cubic-bezier(0.3, 0.6, 0.35, 1)", fill: "backwards" });
    });
  });

  // Then the words, from the top of the page down, a little after one another: a block of words (a heading, a line)
  // rising a little into its place as it comes, words inside a line fading in with it (Sean 2026-11-27: the big
  // heading only popped in, its own rise having run while it was still unseen). A block that already stands moved
  // (a translate of its own) only fades, so it never jumps back at the end.
  // The colour fades in from clear to whatever the word's colour is at each moment, never to the one it had as it
  // started (the second keyframe names no colour), so a word that changes colour on its way in (a row under the
  // pointer turning white) changes at once rather than once its entrance ends (Sean 2026-11-29).
  [...(header ? wordy(header) : []), ...scopes.flatMap(wordy)].forEach((el, i) => {
    const style = getComputedStyle(el);
    // A translate seen now that comes from the element's own entrance (a CSS animation, which ends where it stands)
    // doesn't count as standing moved. A box with a frame or a ground of its own (a button, a tag) stays where it
    // stands and only its words fade in, so the box never moves (Sean 2026-11-29: the new conversation's box came in
    // low and rose, beside the account's that stood still).
    const boxed = (parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== "none") || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(style.backgroundColor);
    const rise = !boxed && style.display !== "inline" && (style.translate === "none" || el.getAnimations().length > 0);
    const timing = { delay: WORDS_AT + Math.min(i, 24) * 12, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "backwards" as const };
    if (rise) el.animate([{ color: "transparent", translate: "0 14px" }, { translate: "0 0" }], { ...timing, duration: 700 });
    else el.animate([{ color: "transparent" }, {}], { ...timing, duration: 500 });
  });
}
