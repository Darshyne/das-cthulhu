// Turn the raw pictures of art/sheet/arkham/ into the textures of the investigator sheet (module/assets/sheet/, WebP).
// Needs ffmpeg on the PATH. Usage: node tools/build-sheet.mjs [folder of the raw pictures]
// art/ is not in the repository: from a worktree, pass the main checkout's art/sheet/arkham.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.argv[2] ?? join(root, "art/sheet/arkham"), OUT = join(root, "module/assets/sheet");
mkdirSync(OUT, { recursive: true });
const write = (src, name, filter, quality = 85) => execFileSync("ffmpeg",
  ["-v", "error", "-y", "-i", join(SRC, src), "-vf", filter, "-frames:v", "1", "-c:v", "libwebp", "-quality", String(quality), join(OUT, `${name}.webp`)]);

write("fog-a.png", "night", "eq=gamma=1.35:saturation=1.35:contrast=1.08,scale=1600:1280", 80); // 5:4, sheet.css counts on it
write("sheet.png", "paper", "crop=2140:1680:66:76,scale=1100:-2");
write("band.png", "band", "crop=2816:76:0:88,scale=668:18");
const CORNER = "crop=870:870:396:346,scale=100:-2";
write("corner-clip.png", "corner-tl", CORNER, 88);
write("corner-clip.png", "corner-tr", `${CORNER},hflip`, 88);
write("corner-clip.png", "corner-bl", `${CORNER},vflip`, 88);
write("corner-clip.png", "corner-br", `${CORNER},hflip,vflip`, 88);
write("corner-clip.png", "bulldog", "crop=880:820:1462:346,scale=150:-2", 88);
write("tape.webp", "tape", "scale=120:-2", 85);
write("clip.webp", "clip", "scale=40:-2", 88);
// The rule under the page titles: white ink on black, the black becomes transparent.
write("rule-d.png", "rule", "crop=5632:316:0:194,scale=900:-2,format=rgba,geq=r=246:g=240:b=223:a='r(X,Y)'", 90);
