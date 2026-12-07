// What a page shows while its state is on its way: the real header (app.tsx) over an empty page, which builds itself
// in once the state comes (build-in.ts: its frame drawing itself, then its words; Sean 2026-11-27). Should it take
// longer than a moment, Navira's flower shows large in the middle of the page (Sean 2026-11-29, the page loader board,
// "קו ואז צבע"): each leaf drawn as a fine line, one after another, then filled in the site's colours and let go, again
// and again. While it shows, the header's own flower is away (data-page-loading on the page); when the page comes, the
// flower in the middle fills with ink and flies up into the header, where it is the logo, which nods once ("הלוגו שם
// זה הלוגו שבא מהאמצע"). A quick load never shows it, nor takes the logo away. Every page that waits for its data
// shows this and nothing else, under the header (Sean 2026-12-07: "בכל מסך טעינה אמור להיות רק ה NAVBAR והאנימציה של
// הטעינה וזהו"): no title, no lines, no words; the word is for a screen reader only. className marks the page's own
// wait for build-in.ts.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

const LEAF = "M0 0 C-6.5 -4 -7.5 -15 0 -24 C7.5 -15 6.5 -4 0 0 Z";
// The last leaf is the ink, light in the dark theme.
const COLOURS = ["#007354", "#1f8ac4", "#fab23a", "#f5571c", "#e8599e", "#00a071", "#006d96", "var(--ink)"];
// The logo's eight leaves: the four main ways long, the four between short (app.tsx NAVIRA_LEAVES).
const place = (i: number) => {
  const a = i * 45, r = (a * Math.PI) / 180, s = i % 2 ? 0.8 : 1.25;
  return `translate(${(50 + 6 * Math.sin(r)).toFixed(2)} ${(50 - 6 * Math.cos(r)).toFixed(2)}) rotate(${a}) scale(${s})`;
};
// How long a wait is before it shows: shorter ones are never seen.
const SHOW_AFTER_MS = 700;
const FLY_MS = 700;

// The flower in the middle flies to the header's: a copy of it, laid where it stood, turned to ink and carried to the
// logo's place and size, and gone as the logo comes back in its place.
function flyToLogo(from: DOMRect | null) {
  const root = document.documentElement;
  const logo = document.querySelector<SVGSVGElement>(".s-top .s-logo-mark");
  const done = () => {
    delete root.dataset.pageLoading;
    logo?.classList.remove("nod");
    if (logo) { void logo.getBoundingClientRect(); logo.classList.add("nod"); }
  };
  const to = logo?.getBoundingClientRect();
  if (!from || !to || !to.width || matchMedia("(prefers-reduced-motion: reduce)").matches) { done(); return; }
  const ghost = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  ghost.setAttribute("viewBox", "0 0 100 100");
  ghost.setAttribute("aria-hidden", "true");
  ghost.classList.add("sk-ghost");
  for (let i = 0; i < 8; i++) {
    const leaf = document.createElementNS("http://www.w3.org/2000/svg", "path");
    leaf.setAttribute("d", LEAF);
    leaf.setAttribute("transform", place(i));
    ghost.append(leaf);
  }
  Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(ghost);
  const scale = to.width / from.width;
  ghost.animate(
    [{ transform: "translate(0, 0) scale(1)" }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${scale})` }],
    { duration: FLY_MS, delay: 180, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "both" },
  ).finished.then(() => { ghost.remove(); done(); }, () => { ghost.remove(); done(); });
}

export function PageSkeleton({ label, className = "" }: { label: string; className?: string }) {
  const [shown, setShown] = useState(false);
  const flower = useRef<SVGSVGElement>(null);
  // Where the flower stands, kept as it shows, for its flight when the page comes.
  const at = useRef<DOMRect | null>(null);
  // This one showed: another's flight still under way leaves data-page-loading set, so that can't tell.
  const on = useRef(false);
  useEffect(() => {
    const timer = setTimeout(() => { on.current = true; document.documentElement.dataset.pageLoading = ""; setShown(true); }, SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  useLayoutEffect(() => {
    if (!shown) return;
    const keep = () => { if (flower.current) at.current = flower.current.getBoundingClientRect(); };
    keep();
    addEventListener("resize", keep);
    return () => removeEventListener("resize", keep);
  }, [shown]);
  // Gone (the page came): if it showed, its flower flies to the header.
  useLayoutEffect(() => () => {
    if (!on.current) return;
    if (flower.current?.isConnected) at.current = flower.current.getBoundingClientRect();
    flyToLogo(at.current);
  }, []);
  return (
    <div className={`sk-wait${shown ? " on" : ""} ${className}`} role="status" aria-label={label}>
      <svg ref={flower} className="sk-fl" viewBox="0 0 100 100" aria-hidden="true">
        {COLOURS.map((colour, i) => (
          <path key={i} d={LEAF} pathLength={1} transform={place(i)} style={{ "--k": i, "--col": colour } as React.CSSProperties} />
        ))}
      </svg>
    </div>
  );
}
