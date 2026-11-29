// The installer's pictures, from Navira's flower (web/icon.ts): its icon, the flower on paper at each size Windows
// asks for; and the wizard's two bitmaps, the flower in ink on the site's paper over a green band like the site's
// footer, and the flower small in the corner of its pages. drawArt(dir) writes pip.ico, wizard.bmp and
// wizard-small.bmp there. No library: a bitmap is simple enough to write as it is. (A Mac draws its own, from
// web/icon.ts, as it installs.)
import { writeFileSync } from "node:fs";
import path from "node:path";
import { appIcon, colour, drawFlower, flowerIcon, ico, PAPER, Picture } from "../web/icon";

// A 24-bit bitmap, its rows from the bottom up, each to a whole number of four bytes.
function bmp(p: Picture) {
  const row = Math.ceil((p.w * 3) / 4) * 4;
  const out = Buffer.alloc(54 + row * p.h);
  out.write("BM", 0);
  out.writeUInt32LE(out.length, 2);
  out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14);
  out.writeInt32LE(p.w, 18);
  out.writeInt32LE(p.h, 22);
  out.writeUInt16LE(1, 26);
  out.writeUInt16LE(24, 28);
  out.writeUInt32LE(row * p.h, 34);
  out.writeInt32LE(2835, 38);
  out.writeInt32LE(2835, 42);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const [r, g, b] = p.at(x, p.h - 1 - y);
      const o = 54 + y * row + x * 3;
      out[o] = b; out[o + 1] = g; out[o + 2] = r;
    }
  }
  return out;
}

export function drawArt(dir: string) {
  // Windows' small and big icons at 100% to 200% of their size, and the biggest, for a desktop's large icons.
  writeFileSync(path.join(dir, "pip.ico"), ico([16, 20, 24, 32, 40, 48, 64, 256].map((s) => appIcon(s))));

  // The wizard's tall picture: the site's paper, the flower in ink above the middle, and at the foot a band of the
  // site's green (public/serious.css --primary), as its pages end in their footer.
  const wizard = new Picture(164, 314, PAPER);
  drawFlower(wizard, 22, 70, 120);
  wizard.rect(0, 262, 164, 52, colour("#007354"));
  writeFileSync(path.join(dir, "wizard.bmp"), bmp(wizard));

  // The small one, in the corner of the pages between: the flower on the white they are.
  writeFileSync(path.join(dir, "wizard-small.bmp"), bmp(flowerIcon(55, colour("#ffffff"))));
}
