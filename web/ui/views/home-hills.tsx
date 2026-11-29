// The end of the home page (Sean 2026-11-27, "גבעות פורחות", variation "שלושה זרים" of the boards in
// user/mockups/navira-redesign, with the clouds up by the sun): "the way so far" and the footer as one scene. Soft
// green hills rise under a pale sun with two clouds drifting by it; a cream path climbs them from stage to stage, the
// stage reached last green with a ring going out from it; three small bunches of Navira flowers sway on the front
// hill, which is the footer's green, so the hills run on into it (the footer itself is app.tsx's, its gap over it
// closed on this page in navira.css). The path draws itself the first time the scene comes into sight, footsteps
// walk it, and it lights up green from start to end under the pointer; each stage grows under the pointer. The scene
// is drawn on a stage 1440 wide, centred, its hills running on past both sides on a wider screen, and made smaller
// to fit a narrower one; on a phone the stages are the plain row instead (s-road, navira.css).
import React, { useEffect, useRef, useState } from "react";

type Stage = { label: string; hint: string; reached: boolean; href: string };
const W = 1440;
const H = 860;
// Where each stage stands on the path, from the first (low at the right) to the last (by the sun).
const AT: [number, number][] = [[1250, 640], [1040, 590], [840, 540], [640, 472], [440, 405], [250, 330]];
const PATH = "M1420 712C1370 672 1310 642 1250 640C1170 638 1120 600 1040 590C960 580 910 560 840 540C760 518 720 482 640 472C560 462 510 424 440 405C370 386 310 340 250 330";
const LEAF = "M0 0C-6.5-4-7.5-15 0-24C7.5-15 6.5-4 0 0Z";

// A Navira flower: eight leaves round a centre, the large ones in its colour and the small ones in its lighter one,
// each swaying from its base at its own pace (hj-leaf).
function Flower({ x, y, scale, color, light, centre }: { x: number; y: number; scale: number; color: string; light: string; centre: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <g key={i} transform={`translate(${(6 * Math.sin(a)).toFixed(2)} ${(-6 * Math.cos(a)).toFixed(2)}) rotate(${i * 45}) scale(${i % 2 ? 0.8 : 1.25})`}>
            <path className={`hj-leaf hj-l${i + 1}`} fill={i % 2 ? light : color} d={LEAF} />
          </g>
        );
      })}
      <circle r="3.6" fill={centre} />
    </g>
  );
}

// A round flower of rings.
function Puff({ x, y, scale, color, light }: { x: number; y: number; scale: number; color: string; light: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle r="10" fill={color} /><circle r="6.4" fill={light} /><circle r="2.6" fill="#fefcf6" />
    </g>
  );
}

// A tuft of three leaves in the grass.
function Tuft({ x, y, scale, color }: { x: number; y: number; scale: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={color}>
      <path d={LEAF} transform="rotate(-32) scale(.55)" /><path d={LEAF} transform="rotate(30) scale(.5)" /><path d={LEAF} transform="scale(.75)" />
    </g>
  );
}

// A flower on its stem, bending in the wind as a whole (hj-sway), with a leaf on the stem where it has one.
type Bloom = { x: number; y: number; h: number; stem: string; width: number; delay: number; leaf?: [number, number, string]; flower: React.ReactNode };
function Stem({ b }: { b: Bloom }) {
  return (
    <g transform={`translate(${b.x} ${b.y})`}>
      <g className="hj-sway" style={{ animationDelay: `${b.delay}s` }}>
        <path className="hj-stem" d={`M0 0Q3.5 ${-b.h / 2} 0 ${-b.h}`} stroke={b.stem} strokeWidth={b.width} />
        {b.leaf && <g transform={`translate(0 ${b.leaf[0]}) rotate(${b.leaf[1]})`}><path className={`hj-leaf hj-${b.leaf[2]}`} fill={b.stem} d={LEAF} /></g>}
        <g transform={`translate(0 ${-b.h})`}>{b.flower}</g>
      </g>
    </g>
  );
}

// The front hill is the footer's green, which is the primary, so the two stay one in the dark theme too, where it is
// a little brighter. The other hills keep their colours in the fill attribute, which navira.css matches to swap in
// the night's colours in the dark.
const FRONT_GREEN = "var(--primary)";
const PINK = { color: "#e8599e", light: "#f4a9cb" };
const CREAM = { color: "#fefcf6", light: "#f3e3c8" };
const BLOOMS: Bloom[] = [
  // the middle bunch, on the hill behind the front one
  { x: 902, y: 762, h: 66, stem: "#2f7f59", width: 2.2, delay: -2, leaf: [-24, 50, "l4"], flower: <Flower x={0} y={0} scale={0.76} {...PINK} centre="#fefcf6" /> },
  { x: 952, y: 766, h: 42, stem: "#2f7f59", width: 2, delay: -4.4, flower: <Flower x={0} y={0} scale={0.5} color="#fab23a" light="#fdd98f" centre="#fefcf6" /> },
];
const FRONT: Bloom[] = [
  // the bunch at the left
  { x: 62, y: 798, h: 48, stem: "#1d6b49", width: 2.4, delay: -4, flower: <Puff x={0} y={0} scale={1.7} color="#f5571c" light="#fba783" /> },
  { x: 112, y: 792, h: 88, stem: "#1d6b49", width: 2.8, delay: -3, leaf: [-36, -50, "l5"], flower: <Flower x={0} y={0} scale={0.95} {...CREAM} centre="#fab23a" /> },
  { x: 172, y: 790, h: 62, stem: "#1d6b49", width: 2.4, delay: -0.6, flower: <Flower x={0} y={0} scale={0.72} {...PINK} centre="#fefcf6" /> },
  // the bunch at the right, where the path begins
  { x: 1254, y: 794, h: 40, stem: "#1d6b49", width: 2.4, delay: -2.6, flower: <Puff x={0} y={0} scale={1.3} color="#fab23a" light="#fdd98f" /> },
  { x: 1306, y: 790, h: 84, stem: "#1d6b49", width: 2.8, delay: -1.4, leaf: [-32, 50, "l3"], flower: <Flower x={0} y={0} scale={0.9} {...CREAM} centre="#fab23a" /> },
  { x: 1362, y: 788, h: 60, stem: "#1d6b49", width: 2.4, delay: -3.6, flower: <Flower x={0} y={0} scale={0.7} {...PINK} centre="#fefcf6" /> },
];

// The clouds: where each is, how big, and whether it drifts the slower way.
const CLOUDS: [number, number, number, boolean][] = [
  [130, 128, 0.85, false], [560, 150, 0.95, true], [870, 100, 1.15, false], [1290, 182, 0.8, true],
  [-420, 150, 1, true], [-900, 110, 0.85, false], [1800, 120, 1.1, false], [2260, 190, 0.8, true],
];

// The night sky (the dark theme only; Sean 2026-11-29, "ירח מלא" of the night board): a full moon where the sun
// stands, its craters, and stars, each twinkling at its own pace. The stars are scattered by a fixed seed, so they
// stand in the same places on every visit, clear of the moon, the clouds and the stages' words, and on past both sides
// for a wide window. A few of the brighter ones are four-pointed sparkles.
type Star = { x: number; y: number; r: number; t: number; d: number; spark: boolean };
const STARS: Star[] = (() => {
  let seed = 7;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const clear = (x: number, y: number) => {
    if (x > -20 && x < 640 && y > 250) return false;
    if (Math.hypot(x - 250, y - 300) < 180) return false;
    for (const [sx, sy] of AT) if (x > sx - 175 && x < sx + 8 && y > sy - 190 && y < sy - 50) return false;
    for (const [cx, cy, s] of CLOUDS) if (x > cx - 50 * s - 8 && x < cx + 54 * s + 8 && y > cy - 30 * s - 8 && y < cy + 22 * s + 8) return false;
    return true;
  };
  const out: Star[] = [];
  for (let tries = 0; out.length < 110 && tries < 6000; tries++) {
    const x = -1000 + rnd() * 3440, y = 16 + rnd() * 314;
    if (!clear(x, y) || out.some((s) => Math.hypot(s.x - x, s.y - y) < 46)) continue;
    const size = rnd();
    out.push({ x: Math.round(x), y: Math.round(y), r: size > 0.9 ? 1.9 : size > 0.65 ? 1.4 : 1, t: 2.4 + rnd() * 2.8, d: -rnd() * 5, spark: size > 0.93 });
  }
  return out;
})();
const SPARK = "M0 -5L1.1 -1.1L5 0L1.1 1.1L0 5L-1.1 1.1L-5 0L-1.1 -1.1Z";
// The moon's craters, on the side away from the last stage's words, above the hill that hides its foot.
const CRATERS: [number, number, number][] = [[306, 250, 16], [331, 284, 9], [276, 216, 7], [168, 272, 9]];

// The hills: each a smooth line through its points (a Catmull-Rom curve), the middle ones those of the scene as drawn,
// the ones past both sides rolling on in waves of the same size for a wide window (Sean 2026-11-27: the sides were
// straight, not wavy like the middle), each filled down below the scene's foot.
type Pt = [number, number];
function smooth(points: Pt[], bottom = 1200) {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return `${d}L${points[points.length - 1][0]} ${bottom}L${points[0][0]} ${bottom}Z`;
}
const HILLS = {
  far: smooth([[-1600, 440], [-1340, 400], [-1080, 450], [-820, 405], [-560, 445], [-320, 398], [-80, 420], [250, 292], [548, 412], [790, 380], [1030, 436], [1280, 402], [1530, 452], [1760, 410], [2000, 450], [2240, 405], [2480, 448], [2720, 410], [3040, 440]]),
  second: smooth([[-1600, 535], [-1350, 505], [-1090, 545], [-830, 500], [-560, 540], [-300, 505], [-40, 520], [430, 428], [690, 508], [905, 468], [1160, 538], [1370, 512], [1480, 530], [1720, 505], [1960, 545], [2200, 500], [2440, 540], [2700, 505], [3040, 530]]),
  third: smooth([[-1600, 610], [-1340, 585], [-1080, 620], [-820, 580], [-560, 615], [-300, 585], [-40, 600], [230, 556], [560, 598], [770, 556], [1050, 620], [1250, 588], [1480, 640], [1720, 615], [1960, 585], [2200, 622], [2440, 588], [2700, 618], [3040, 600]]),
  fourth: smooth([[-1600, 705], [-1300, 690], [-1000, 712], [-700, 688], [-380, 708], [-40, 700], [470, 680], [960, 702], [1330, 664], [1480, 684], [1760, 690], [2060, 710], [2360, 688], [2660, 708], [3040, 695]]),
  front: smooth([[-1600, 792], [-1250, 780], [-900, 798], [-550, 782], [-260, 796], [-40, 800], [650, 772], [1300, 782], [1480, 782], [1760, 790], [2100, 776], [2440, 794], [2780, 780], [3040, 790]]),
};
// What grows on the hills past the sides: tufts at the tops of their waves, and one small bunch at each side.
const SIDE_TUFTS: Record<"fourth" | "front", Pt[]> = {
  fourth: [[-1300, 690], [-700, 688], [2060, 710], [2660, 708]],
  front: [[-1250, 780], [-550, 782], [-260, 796], [1760, 790], [2440, 794]],
};
const SIDE_BLOOMS: Bloom[] = [
  { x: -430, y: 790, h: 70, stem: "#1d6b49", width: 2.6, delay: -2.2, leaf: [-30, -50, "l6"], flower: <Flower x={0} y={0} scale={0.82} {...CREAM} centre="#fab23a" /> },
  { x: -380, y: 791, h: 46, stem: "#1d6b49", width: 2.2, delay: -3.4, flower: <Flower x={0} y={0} scale={0.6} {...PINK} centre="#fefcf6" /> },
  { x: 1830, y: 789, h: 42, stem: "#1d6b49", width: 2.2, delay: -1.2, flower: <Puff x={0} y={0} scale={1.2} color="#f5571c" light="#fba783" /> },
  { x: 1880, y: 788, h: 74, stem: "#1d6b49", width: 2.6, delay: -2.8, leaf: [-28, 50, "l2"], flower: <Flower x={0} y={0} scale={0.8} {...CREAM} centre="#fab23a" /> },
];

// A cloud of a few round puffs on a flat foot, drifting slowly. The puffs at both ends sit on the foot's line, so it
// runs straight into them (Sean 2026-11-29: the left one hung under it and the right one stopped short of it).
function Cloud({ x, y, scale, slow }: { x: number; y: number; scale: number; slow?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className={`hj-cloud ${slow ? "slow" : ""}`}>
        <circle cx="-30" cy="4" r="16" /><circle cx="-6" cy="-6" r="22" /><circle cx="20" cy="4" r="15" /><circle cx="42" cy="10" r="10" />
        <rect x="-30" y="6" width="72" height="14" />
      </g>
    </g>
  );
}

export function HillsJourney({ title, label, stages, counts, current }: {
  title: string; label: string; stages: Stage[]; counts: (number | null)[]; current: number;
}) {
  const box = useRef<HTMLElement>(null);
  const [go, setGo] = useState(false);
  const [fit, setFit] = useState(1);
  // The path draws itself the first time the scene comes into sight.
  useEffect(() => {
    const el = box.current;
    if (!el || go) return;
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setGo(true); seen.disconnect(); } }, { threshold: 0.2 });
    seen.observe(el);
    return () => seen.disconnect();
  }, [go]);
  // Smaller to fit a window narrower than the scene's middle.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const size = new ResizeObserver(() => setFit(Math.min(1, el.clientWidth / 1300)));
    size.observe(el);
    return () => size.disconnect();
  }, []);
  const check = <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.6 6.3 L5 8.6 L9.4 3.6" /></svg>;
  return (
    <section ref={box} className={`hj ${go ? "go" : ""}`} style={{ "--fit": fit } as React.CSSProperties} aria-label={label}>
      <div className="hj-stage">
        <svg className="hj-scene" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {/* the sun by day, breathing */}
          <g className="hj-day">
            <circle cx="250" cy="300" r="150" fill="#fbe8c4" />
            <circle className="hj-sun" cx="250" cy="300" r="104" fill="#fbdda2" />
          </g>
          {/* by night, the stars and a full moon in the sun's place: a faint glow that breathes, a pale ring as the sun
              has (so the last stage's words stand on light), its disc and craters */}
          <g className="hj-night">
            {STARS.map((s, i) => {
              const pace = { "--t": `${s.t.toFixed(2)}s`, "--d": `${s.d.toFixed(2)}s` } as React.CSSProperties;
              return s.spark
                ? <path key={i} className="hj-star" d={SPARK} transform={`translate(${s.x} ${s.y}) scale(1.1)`} style={pace} />
                : <circle key={i} className="hj-star" cx={s.x} cy={s.y} r={s.r} style={pace} />;
            })}
            <circle className="hj-moon-halo" cx="250" cy="300" r="196" />
            <circle className="hj-moon-ring" cx="250" cy="300" r="150" />
            <circle className="hj-moon-disc" cx="250" cy="300" r="104" />
            {CRATERS.map(([x, y, r], i) => <circle key={i} className="hj-crater" cx={x} cy={y} r={r} />)}
          </g>
          {/* a few clouds across the sky, clear of the stages' words, more past the stage's sides for a wide window
              (Sean 2026-11-27: across the whole width, not by the sun, and not too many) */}
          <g className="hj-clouds">
            {CLOUDS.map(([x, y, scale, slow], i) => <Cloud key={i} x={x} y={y} scale={scale} slow={slow} />)}
          </g>
          {/* the hills, the far one drifting, each running on past both sides of the stage for a wide window */}
          <g className="hj-far"><path fill="#e3ecdf" d={HILLS.far} /></g>
          <path fill="#cde0cd" d={HILLS.second} />
          <path fill="#a8ceb1" d={HILLS.third} />
          {/* the path: cream, footsteps walking it, green from start to end under the pointer */}
          <path className="hj-road" pathLength={1} d={PATH} />
          <path className="hj-steps" d={PATH} />
          <path className="hj-lit" pathLength={1} d={PATH} />
          {/* the scene's name, small, along the start of the path, read the way it is walked */}
          <path id="hj-words-path" d="M1256 619C1316 622 1376 650 1426 690" fill="none" />
          <text className="hj-words" direction="rtl"><textPath href="#hj-words-path" startOffset="44%" textAnchor="middle">{title}</textPath></text>
          <path fill="#68ad8b" d={HILLS.fourth} />
          {SIDE_TUFTS.fourth.map(([x, y], i) => <Tuft key={i} x={x} y={y} scale={1.1} color="#68ad8b" />)}
          <Tuft x={868} y={712} scale={1.1} color="#68ad8b" />
          <Tuft x={996} y={708} scale={1.1} color="#68ad8b" />
          {BLOOMS.map((b, i) => <Stem key={i} b={b} />)}
          {/* the front hill, the footer's green */}
          <path fill={FRONT_GREEN} d={HILLS.front} />
          {SIDE_TUFTS.front.map(([x, y], i) => <Tuft key={i} x={x} y={y} scale={1.4} color={FRONT_GREEN} />)}
          <Tuft x={36} y={798} scale={1.5} color={FRONT_GREEN} />
          <Tuft x={214} y={790} scale={1.4} color={FRONT_GREEN} />
          <Tuft x={1222} y={796} scale={1.4} color={FRONT_GREEN} />
          <Tuft x={1412} y={786} scale={1.5} color={FRONT_GREEN} />
          {[...FRONT, ...SIDE_BLOOMS].map((b, i) => <Stem key={i} b={b} />)}
        </svg>
        <ol className="hj-stages" aria-label={label}>
          {stages.map((stage, i) => {
            const [x, y] = AT[i] ?? AT[AT.length - 1];
            const state = i === current ? "now" : stage.reached ? "done" : "todo";
            return (
              <li key={i} className={`hj-st ${state}`} style={{ left: x, top: y, "--i": i } as React.CSSProperties}>
                <a href={stage.href} aria-current={i === current ? "step" : undefined}>
                  <i className="hj-mk">{state !== "todo" && check}</i>
                  <span className="hj-pole" />
                  <span className="hj-txt">
                    <b>{counts[i] === null ? (stage.reached ? "✓" : "·") : counts[i]}</b>
                    <span className="hj-nm">{stage.label}</span>
                    <span className="hj-ht">{stage.hint}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
