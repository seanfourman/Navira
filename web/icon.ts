// Navira's flower (the logo's eight leaves, NAVIRA_LEAVES in ui/app.tsx) as pictures, at each size a tab, Windows or
// a Mac asks for: the leaves' curves filled in ink, their edges softened by how much of each pixel they cover. And the
// files they go in, written as they are with no library: an icon of bitmaps (.ico) and a PNG. The tab's is
// public/icon.ico, which bun icon.ts writes again after a change to the flower; bun icon.ts mac <dir> writes a Mac's
// two there as it installs (installer/install-mac.sh): the flower on paper for its app, and in black alone for its
// menu bar.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

export type Colour = [number, number, number, number];
export const colour = (hex: string): Colour => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];

export class Picture {
  readonly px: Colour[];
  constructor(readonly w: number, readonly h: number, fill: Colour = [0, 0, 0, 0]) {
    this.px = Array.from({ length: w * h }, () => fill);
  }
  at(x: number, y: number) { return this.px[y * this.w + x]; }
  rect(x: number, y: number, w: number, h: number, c: Colour) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.px[j * this.w + i] = c;
  }
  // c laid over the pixel at (x, y) as much as cover says, from 0 (none) to 1 (all of it).
  blend(x: number, y: number, c: Colour, cover: number) {
    if (cover <= 0 || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const under = this.at(x, y), a = (c[3] / 255) * Math.min(1, cover), ua = under[3] / 255, out = a + ua * (1 - a);
    const mix = (k: number) => (out ? Math.round((c[k] * a + under[k] * ua * (1 - a)) / out) : 0);
    this.px[y * this.w + x] = [mix(0), mix(1), mix(2), Math.round(out * 255)];
  }
}

// The site's ink and paper (public/serious.css --ink and --bg).
export const INK = colour("#1b1917");
export const PAPER = colour("#fbf7f0");
// The tab's flower is the site's bright green (--s-bright), which shows on a dark tab bar as well as a light one.
export const TAB_GREEN = colour("#00a071");

// The flower as the logo draws it in its 100-unit square: each leaf's base, which way it points and how long it is,
// and the leaf itself, the logo's path M0 0 C-6.5 -4 -7.5 -15 0 -24 C7.5 -15 6.5 -4 0 0 Z as its two curves.
const LEAVES: [number, number, number, number][] = [
  [50.0, 44.0, 0, 1.25], [54.2, 45.8, 45, 0.8], [56.0, 50.0, 90, 1.25], [54.2, 54.2, 135, 0.8],
  [50.0, 56.0, 180, 1.25], [45.8, 54.2, 225, 0.8], [44.0, 50.0, 270, 1.25], [45.8, 45.8, 315, 0.8],
];
const LEAF: [number, number][][] = [[[0, 0], [-6.5, -4], [-7.5, -15], [0, -24]], [[0, -24], [7.5, -15], [6.5, -4], [0, 0]]];
const CURVE_STEPS = 32;
// Each leaf's outline as points in the logo's square, its curves cut into short straight steps.
const OUTLINES = LEAVES.map(([x, y, angle, scale]) => {
  const a = (angle * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  return LEAF.flatMap(([p0, p1, p2, p3]) => Array.from({ length: CURVE_STEPS }, (_, i): [number, number] => {
    const t = i / CURVE_STEPS, u = 1 - t;
    const px = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const py = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    return [x + scale * (px * cos - py * sin), y + scale * (px * sin + py * cos)];
  }));
});
// The part of the logo's square a picture shows: the whole flower, its longest leaves' tips a little in from the edge.
const FROM = 12;
const SPAN = 76;
// Samples a pixel across each way, for its edges' softening.
const SAMPLES = 6;

// The flower in ink drawn over a square of side pixels at (x, y) in p, row by row of samples: where each row crosses
// a leaf's outline, the samples between its crossings are in that leaf.
export function drawFlower(p: Picture, x: number, y: number, side: number, ink: Colour = INK) {
  const n = side * SAMPLES, unit = n / SPAN;
  const cover = new Float32Array(side * side);
  const row = new Uint8Array(n);
  for (let j = 0; j < n; j++) {
    const at = FROM + (j + 0.5) / unit;
    row.fill(0);
    for (const outline of OUTLINES) {
      const cross: number[] = [];
      outline.forEach(([x0, y0], i) => {
        const [x1, y1] = outline[(i + 1) % outline.length];
        if ((y0 <= at) !== (y1 <= at)) cross.push(x0 + ((at - y0) / (y1 - y0)) * (x1 - x0));
      });
      cross.sort((a, b) => a - b);
      for (let m = 0; m + 1 < cross.length; m += 2) {
        const from = Math.max(0, Math.ceil((cross[m] - FROM) * unit - 0.5)), to = Math.min(n - 1, Math.floor((cross[m + 1] - FROM) * unit - 0.5));
        for (let i = from; i <= to; i++) row[i] = 1;
      }
    }
    const line = Math.floor(j / SAMPLES) * side;
    for (let i = 0; i < n; i++) if (row[i]) cover[line + Math.floor(i / SAMPLES)] += 1 / (SAMPLES * SAMPLES);
  }
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) p.blend(x + i, y + j, ink, cover[j * side + i]);
}

// The flower in ink in a square of size, on fill (see-through if none).
export function flowerIcon(size: number, fill?: Colour, ink: Colour = INK) {
  const p = new Picture(size, size, fill);
  drawFlower(p, 0, 0, size, ink);
  return p;
}

// A program's icon: the flower on a square of paper with round corners, a little in from the edges, as a desktop
// shows a program's.
export function appIcon(size: number) {
  const p = new Picture(size, size);
  const inset = size * 0.06, r = size * 0.2, lo = inset, hi = size - inset;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      // How far the pixel's middle is outside the rounded square, in pixels (less than nothing inside it).
      const cx = Math.max(lo + r - (i + 0.5), 0, i + 0.5 - (hi - r)), cy = Math.max(lo + r - (j + 0.5), 0, j + 0.5 - (hi - r));
      const out = Math.hypot(cx, cy) - r;
      p.blend(i, j, PAPER, Math.max(0, Math.min(1, 0.5 - out)));
    }
  }
  const side = Math.round(size * 0.74);
  drawFlower(p, Math.floor((size - side) / 2), Math.floor((size - side) / 2), side);
  return p;
}

// An icon of 32-bit bitmaps, one for each size, their see-through in the alpha (the old mask left empty).
export function ico(pictures: Picture[]) {
  const images = pictures.map((p) => {
    const mask = Math.ceil(p.w / 32) * 4 * p.h;
    const out = Buffer.alloc(40 + p.w * p.h * 4 + mask);
    out.writeUInt32LE(40, 0);
    out.writeInt32LE(p.w, 4);
    out.writeInt32LE(p.h * 2, 8);
    out.writeUInt16LE(1, 12);
    out.writeUInt16LE(32, 14);
    out.writeUInt32LE(p.w * p.h * 4 + mask, 20);
    for (let y = 0; y < p.h; y++) {
      for (let x = 0; x < p.w; x++) {
        const [r, g, b, a] = p.at(x, p.h - 1 - y);
        const o = 40 + (y * p.w + x) * 4;
        out[o] = b; out[o + 1] = g; out[o + 2] = r; out[o + 3] = a;
      }
    }
    return out;
  });
  const head = Buffer.alloc(6 + 16 * pictures.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pictures.length, 4);
  let offset = head.length;
  pictures.forEach((p, i) => {
    const e = 6 + 16 * i;
    head[e] = p.w >= 256 ? 0 : p.w;
    head[e + 1] = p.h >= 256 ? 0 : p.h;
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(images[i].length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += images[i].length;
  });
  return Buffer.concat([head, ...images]);
}

// A PNG of 8-bit colour with alpha: each row led by the "none" filter, the lot deflated, every chunk with its CRC.
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (data: Buffer) => {
  let c = 0xffffffff;
  for (const byte of data) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
export function png(p: Picture) {
  const raw = Buffer.alloc((p.w * 4 + 1) * p.h);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) raw.set(p.at(x, y), y * (p.w * 4 + 1) + 1 + x * 4);
  }
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(p.w, 0);
  head.writeUInt32BE(p.h, 4);
  head[8] = 8;
  head[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

// The tab's icon, at the size a browser draws it on a screen at 100% up to 300%: it takes the one for its scale. The
// same green flower as public/navira.svg, which a browser that reads SVG icons shows instead.
export const tabIcon = () => ico([16, 20, 24, 32, 40, 48].map((size) => flowerIcon(size, undefined, TAB_GREEN)));

// The flower in black on nothing, 18 pixels square at scale 1: for a Mac's menu bar, which takes it as a template and
// colours it to suit itself.
export const markPicture = (scale: number) => {
  const p = new Picture(18 * scale, 18 * scale);
  drawFlower(p, 0, 0, 18 * scale, [0, 0, 0, 255]);
  return p;
};

if (import.meta.main) {
  const [what, dir] = process.argv.slice(2);
  if (what === "mac") {
    writeFileSync(path.join(dir, "pip.png"), png(appIcon(512)));
    writeFileSync(path.join(dir, "menu.png"), png(markPicture(2)));
  } else writeFileSync(path.join(import.meta.dir, "public", "icon.ico"), tabIcon());
}
