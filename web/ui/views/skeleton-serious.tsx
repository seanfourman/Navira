// What a page of the serious design shows while its state is on its way: the real header (app.tsx) over an empty
// page, which builds itself in once the state comes (build-in.ts: its frame drawing itself, then its words; Sean
// 2026-11-27). Should it take longer than a moment, the flower that loads shows in the middle (sk-wait in
// serious.css comes in only after that moment, so a quick load never shows it).
import React from "react";
import { FlowerLoader } from "../flower-loader";

export function PageSkeleton({ label }: { view: string; label: string }) {
  return (
    <div className="sk-wait" role="status" aria-label={label}>
      <FlowerLoader size={44} />
    </div>
  );
}
