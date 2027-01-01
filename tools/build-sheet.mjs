// Turn the painted pictures of art/sheet/ into the textures of the investigator sheet (module/assets/sheet/, WebP).
// Needs ffmpeg and ffprobe on the PATH. Usage: node tools/build-sheet.mjs [folder of the raw pictures]
// art/ is not in the repository: from a worktree, pass the main checkout's art/sheet.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.argv[2] ?? join(root, "art/sheet"), OUT = join(root, "module/assets/sheet");
mkdirSync(OUT, { recursive: true });
const BIG = { maxBuffer: 1 << 29 };

/** Alpha of a picture, one byte per pixel. */
function alphaOf(file) {
  const [w, h] = execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", file]).toString().trim().split(",").map(Number);
  return { w, h, a: execFileSync("ffmpeg", ["-v", "error", "-i", file, "-vf", "alphaextract", "-f", "rawvideo", "-pix_fmt", "gray", "-"], BIG) };
}

/** Bounding box of what is painted between two rows. */
function boxOf({ w, a }, top, bottom) {
  let x0 = w, x1 = -1, y0 = -1, y1 = -1;
  for ( let y = top; y < bottom; y++ ) for ( let x = 0; x < w; x++ ) if ( a[y * w + x] > 60 ) {
    if ( x < x0 ) x0 = x; if ( x > x1 ) x1 = x; if ( y0 < 0 ) y0 = y; y1 = y;
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const write = (src, name, filter, quality = 82) => execFileSync("ffmpeg",
  ["-v", "error", "-y", "-i", join(SRC, src), "-vf", filter, "-frames:v", "1", "-c:v", "libwebp", "-quality", String(quality), join(OUT, `${name}.webp`)]);
const crop = b => `crop=${b.w}:${b.h}:${b.x}:${b.y}`;
// Brass a little older than it was painted: less gold, darker.
const AGED = "eq=saturation=.72:brightness=-.045";

// The ornament above the sheet: the eye and its tentacles, faded out at both ends.
const d = alphaOf(join(SRC, "divider.png"));
write("divider.png", "ornament", `crop=${Math.round(d.w * .51)}:${d.h}:${Math.round(d.w * .245)}:0,scale=-2:150,format=rgba,${AGED},format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*min(1,min(X,W-X)/110)',format=yuva420p`, 88);

write("wallpaper.png", "wallpaper", "eq=gamma=1.75:contrast=1.1:saturation=1.1,scale=1400:-2", 80);
write("leather.png", "leather", "scale=900:900", 78);
write("cell.png", "cell", "crop=iw*.84:ih*.84,eq=saturation=.7:brightness=-.04,scale=200:200", 84);
const paper = alphaOf(join(SRC, "paper.png"));
write("paper.png", "paper", `${crop(boxOf(paper, 0, paper.h))},scale=520:-2,format=yuva420p`, 82);
