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
// A photo corner in two layers, so that the sheet slips inside: the whole piece goes behind the paper, its folded flap (with the
// shadow it casts) in front. The flap is what lies above the fold's diagonal, less the notch.
const CORNER = "crop=870:870:396:346,format=rgba";
const FLAP = `${CORNER},geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lt(X+Y,884)*not(gt(X,309)*gt(Y,317)),alpha(X,Y),0)',split[a][b];`
  + "[b]colorchannelmixer=rr=0:gg=0:bb=0:aa=.6,pad=930:930:0:0:black@0,gblur=sigma=16:planes=8[s];[a]pad=930:930:0:0:black@0[f];[s][f]overlay=0:0:format=auto,crop=870:870:0:0";
for ( const [side, flip] of [["tl", ""], ["tr", ",hflip"], ["bl", ",vflip"], ["br", ",hflip,vflip"]] ) {
  write("corner-clip.png", `corner-${side}`, `${CORNER},scale=112:-2${flip}`, 88);
  write("corner-clip.png", `flap-${side}`, `${FLAP},scale=112:-2${flip}`, 88);
}
write("corner-clip.png", "bulldog", "crop=880:820:1462:346,scale=150:-2", 88);
write("tape.webp", "tape", "scale=120:-2", 85);
write("clip.webp", "clip", "scale=40:-2", 88);
// The rule under the page titles: white ink on black, the black becomes transparent.
write("rule-d.png", "rule", "crop=5632:316:0:194,scale=900:-2,format=rgba,geq=r=246:g=240:b=223:a='r(X,Y)'", 90);
// The same in ink, for the chat cards.
write("rule-d.png", "rule-ink", "crop=5632:316:0:194,scale=600:-2,format=rgba,geq=r=163:g=38:b=31:a='r(X,Y)'", 90);
