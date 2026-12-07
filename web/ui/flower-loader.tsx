// The mark for something loading or at work (Sean 2026-11-27: "הייתי עושה משהו עם הפרח בכל
// האנימציות טעינה של האתר"): Navira's flower, its eight leaves in the AI's colours lighting up one after another round
// it as the flower turns slowly, each swelling a little from its base as its turn comes. Words, when given, are for a
// screen reader only: only the flower is seen (Sean 2026-12-07).
// Styles: navira.css ("the flower that loads"). With less motion asked for, it stands still, every leaf lit.
import React from "react";

const LEAF = "M0 0C-6.5-4-7.5-15 0-24C7.5-15 6.5-4 0 0Z";
// The leaves' colours round the flower, the AI's (--sky-*) and the site's green.
const COLOURS = ["var(--sky-1)", "var(--sky-2)", "var(--sky-3)", "var(--sky-4)", "var(--sky-5)", "var(--sky-6)", "var(--primary)", "var(--sky-3)"];

export function FlowerLoader({ size = 44, label, className = "" }: { size?: number; label?: string; className?: string }) {
  return (
    <span className={`fl ${className}`} role={label ? "status" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <svg className="fl-mark" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <g className="fl-turn">
          {COLOURS.map((colour, i) => {
            const a = (i * Math.PI) / 4;
            return (
              <g key={i} transform={`translate(${(50 + 6 * Math.sin(a)).toFixed(2)} ${(50 - 6 * Math.cos(a)).toFixed(2)}) rotate(${i * 45}) scale(${i % 2 ? 1.05 : 1.45})`}>
                <path className="fl-leaf" d={LEAF} fill={colour} style={{ "--k": i } as React.CSSProperties} />
              </g>
            );
          })}
        </g>
      </svg>
      {label && <span className="fl-label">{label}</span>}
    </span>
  );
}
