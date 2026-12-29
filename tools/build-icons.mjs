// Turn the pictures of art/icons/<family>/ into the module's icons, then write the list the module reads
// (module/scripts/data/icon-files.mjs). A picture is named after what it shows: art/icons/weapons/auto-45.png.
// A picture painted on flat black is cut out (the black around the object becomes transparent); one that already has
// transparency, or a real background, is kept as it is. Then: square around the object (long guns: around its middle,
// see LONGGUN_CROPS and MELEE_CROPS; after changing a framing, run with --all), 256 px, WebP.
// The states' icons (conditions), the roll marks (results) and the answers to an attack (reactions) are flat: only the shape is kept (light = full, black = empty), filled with one colour.
// Needs ffmpeg and ffprobe on the PATH. Usage: node tools/build-icons.mjs [--all]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { CLOTHES_ICONS, GEAR_ICONS, HANDGUN_ICONS, HUD_ICONS, LIGHT_ICONS, LONGGUN_CROPS, LONGGUN_ICONS, MELEE_CROPS, MELEE_ICONS, OTHER_ICONS, REACTION_ICONS, SPELL_ICONS, VEHICLE_ICONS } from "../module/scripts/data/icons.mjs";
import { CONDITION_PICTURES } from "../module/scripts/system/conditions.mjs";
import { RESULT_PICTURES } from "../module/scripts/system/chat-cards.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FAMILIES = { weapons: { ...HANDGUN_ICONS, ...LONGGUN_ICONS, ...MELEE_ICONS, ...OTHER_ICONS }, lights: LIGHT_ICONS, clothes: CLOTHES_ICONS, gear: GEAR_ICONS, vehicles: VEHICLE_ICONS, spells: SPELL_ICONS, hud: HUD_ICONS, conditions: CONDITION_PICTURES, results: RESULT_PICTURES, reactions: REACTION_ICONS };
const CROPS = { ...LONGGUN_CROPS, ...MELEE_CROPS };
const SIZE = 256;
const FLAT = { conditions: [217, 212, 193], results: [217, 212, 193], reactions: [217, 212, 193] };
const all = process.argv.includes("--all");
const BIG = { maxBuffer: 1 << 29 };

/**
 * Make the flat black around an object transparent, in place.
 * @param {Buffer} d  RGBA pixels.
 * @returns {{box: number[], cut: boolean}}  The object's bounding box [x, y, width, height].
 */
function cutOut(d, w, h) {
  const n = w * h, dark = i => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  const boxOf = test => {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for ( let y = 0; y < h; y++ ) for ( let x = 0; x < w; x++ ) if ( test(y * w + x) ) {
      if ( x < x0 ) x0 = x; if ( x > x1 ) x1 = x; if ( y < y0 ) y0 = y; if ( y > y1 ) y1 = y;
    }
    return (x1 < 0) ? [0, 0, w, h] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  };
  let clear = 0;
  for ( let i = 0; i < n; i++ ) if ( d[i * 4 + 3] < 250 ) clear++;
  if ( clear > n * 0.005 ) return { box: boxOf(i => d[i * 4 + 3] > 40), cut: false };

  // How dark the edges are: a flat black background reads 0 to 2.
  const ring = [];
  for ( let y = 0; y < h; y += 2 ) for ( let x = 0; x < w; x += 2 ) if ( x < 12 || y < 12 || x >= w - 12 || y >= h - 12 ) ring.push(dark(y * w + x));
  ring.sort((a, b) => a - b);
  const floor = ring[Math.floor(ring.length * 0.9)];
  if ( floor > 6 ) return { box: [0, 0, w, h], cut: false };
  const T = floor + 3;

  // Connected parts of one kind (black, or not black), with their sizes.
  const label = new Int32Array(n), queue = new Int32Array(n);
  const parts = isIn => {
    const sizes = [0], edge = [false];
    label.fill(0);
    for ( let s = 0; s < n; s++ ) {
      if ( label[s] || !isIn(s) ) continue;
      const id = sizes.length; let head = 0, tail = 0, touches = false;
      queue[tail++] = s; label[s] = id;
      while ( head < tail ) {
        const p = queue[head++], x = p % w, y = (p - x) / w;
        if ( x === 0 || y === 0 || x === w - 1 || y === h - 1 ) touches = true;
        if ( x > 0 && !label[p - 1] && isIn(p - 1) ) { label[p - 1] = id; queue[tail++] = p - 1; }
        if ( x < w - 1 && !label[p + 1] && isIn(p + 1) ) { label[p + 1] = id; queue[tail++] = p + 1; }
        if ( y > 0 && !label[p - w] && isIn(p - w) ) { label[p - w] = id; queue[tail++] = p - w; }
        if ( y < h - 1 && !label[p + w] && isIn(p + w) ) { label[p + w] = id; queue[tail++] = p + w; }
      }
      sizes.push(tail); edge.push(touches);
    }
    return { sizes, edge };
  };
  // Background: the black that reaches an edge, and the large enclosed black areas (inside a trigger guard).
  const back = new Uint8Array(n);
  let found = parts(i => dark(i) <= T);
  for ( let i = 0; i < n; i++ ) { const id = label[i]; if ( id && (found.edge[id] || found.sizes[id] >= n * 0.0015) ) back[i] = 1; }
  // Keep the object only: anything much smaller than its largest part is a speck or a frame line.
  found = parts(i => !back[i]);
  const largest = Math.max(...found.sizes);
  for ( let i = 0; i < n; i++ ) if ( !back[i] && found.sizes[label[i]] < largest * 0.02 ) back[i] = 1;

  // Along the outline, the darkest pixels are background bleeding in: they fade out instead of leaving a ragged rim.
  const near = new Uint8Array(n);
  let front = back;
  for ( let pass = 0; pass < 3; pass++ ) {
    const grown = Uint8Array.from(front);
    for ( let y = 0; y < h; y++ ) for ( let x = 0; x < w; x++ ) {
      const p = y * w + x;
      if ( front[p] ) continue;
      if ( (x > 0 && front[p - 1]) || (x < w - 1 && front[p + 1]) || (y > 0 && front[p - w]) || (y < h - 1 && front[p + w]) ) { grown[p] = 1; near[p] = 1; }
    }
    front = grown;
  }
  const alpha = new Float32Array(n);
  for ( let i = 0; i < n; i++ ) alpha[i] = back[i] ? 0 : (near[i] ? Math.min(1, Math.max(0, (dark(i) - T) / 30)) : 1);
  for ( let y = 0; y < h; y++ ) for ( let x = 0; x < w; x++ ) {
    const p = y * w + x;
    let a = alpha[p];
    if ( near[p] || back[p] ) {
      let sum = 0, count = 0;
      for ( let dy = -1; dy <= 1; dy++ ) for ( let dx = -1; dx <= 1; dx++ ) {
        const xx = x + dx, yy = y + dy;
        if ( xx < 0 || yy < 0 || xx >= w || yy >= h ) continue;
        sum += alpha[yy * w + xx]; count++;
      }
      a = back[p] ? 0 : Math.min(a, sum / count + 0.15);
    }
    d[p * 4 + 3] = Math.round(a * 255);
  }
  return { box: boxOf(i => d[i * 4 + 3] > 60), cut: true };
}

/** Keep the shape of a light drawing on black, filled with one colour, in place. Same result as `cutOut`. */
function flatten(d, w, h, colour) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for ( let i = 0; i < w * h; i++ ) {
    const light = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) * d[i * 4 + 3] / 255;
    const alpha = Math.min(1, Math.max(0, (light - 50) / 120));
    d.set(colour, i * 4);
    d[i * 4 + 3] = Math.round(alpha * 255);
    if ( alpha < 0.5 ) continue;
    const x = i % w, y = (i - x) / w;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { box: (x1 < 0) ? [0, 0, w, h] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1], cut: true };
}

function convert(source, target, crop, colour) {
  const [w, h] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", source])
    .toString().trim().split(",").map(Number);
  const pixels = execFileSync("ffmpeg", ["-loglevel", "error", "-i", source, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], BIG);
  const { box: [x, y, bw, bh], cut } = colour ? flatten(pixels, w, h, colour) : cutOut(pixels, w, h);
  // A cut-out object gets a square of its own, with a hair of margin; a full picture is cropped to its centre.
  const side = cut || (bw < w) || (bh < h) ? Math.round(Math.max(bw, bh) * 1.03) : Math.min(w, h);
  let filter = (side >= Math.max(bw, bh))
    ? `crop=${bw}:${bh}:${x}:${y},pad=${side}:${side}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`
    : `crop=${side}:${side}`;
  if ( crop ) {
    const part = Math.min(w, h, Math.round(Math.max(bw, bh) * crop.zoom));
    const start = (from, length, at, limit) => Math.min(limit - part, Math.max(0, Math.round(from + (length * at) - (part / 2))));
    filter = `crop=${part}:${part}:${start(x, bw, crop.at[0], w)}:${start(y, bh, crop.at[1], h)}`;
  }
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-i", "-",
    "-vf", `${filter},scale=${SIZE}:${SIZE}:flags=lanczos`, "-frames:v", "1", "-c:v", "libwebp", "-quality", "92", "-pix_fmt", "yuva420p", target],
    { ...BIG, input: pixels });
  return cut;
}

const files = {};
let converted = 0;
for ( const [family, known] of Object.entries(FAMILIES) ) {
  const from = join(root, "art", "icons", family), to = join(root, "module", "assets", "icons", family);
  mkdirSync(to, { recursive: true });
  for ( const name of existsSync(from) ? readdirSync(from) : [] ) {
    if ( !/\.(png|jpe?g|webp)$/i.test(name) ) continue;
    const key = basename(name, extname(name)).toLowerCase();
    if ( !(key in known) ) { console.warn(`? ${family}/${name}: unknown name, left aside`); continue; }
    const source = join(from, name), target = join(to, `${key}.webp`);
    if ( !all && existsSync(target) && (statSync(target).mtimeMs >= statSync(source).mtimeMs) ) continue;
    const cut = convert(source, target, CROPS[key], FLAT[family]);
    console.log(`+ ${family}/${key}.webp${cut ? " (black background cut out)" : ""}`);
    converted++;
  }
  files[family] = readdirSync(to).filter(n => n.endsWith(".webp")).map(n => basename(n, ".webp")).sort();
  const missing = Object.keys(known).filter(key => !files[family].includes(key));
  console.log(`${family}: ${files[family].length} picture(s)${missing.length ? `, still without one: ${missing.join(", ")}` : ""}`);
}

writeFileSync(join(root, "module", "scripts", "data", "icon-files.mjs"),
  `// Written by tools/build-icons.mjs: the pictures present under module/assets/icons, by family. Do not edit by hand.\nexport const ICON_FILES = ${JSON.stringify(files)};\n`);
console.log(`${converted} converted, list written.`);
