// The portals page's shared parts: how many employers show at a time, the group the companies the daily search found
// are in, and the shapes its checks and settings come in. The page itself is views/portals-serious.tsx.
import { PortalsSerious } from "./portals-serious";

// How many employers show at first, and how many more each time their end comes near the bottom of the screen
// (ui/more.tsx), and the group the companies the daily search found are in.
export const EMPLOYERS_STEP = 30;
export const DISCOVERED = "discovered";

export type Check = { checked: string; found: number; kept: number; error?: string };
export type Update = (fn: (d: any) => void) => void;

export const Portals = PortalsSerious;
