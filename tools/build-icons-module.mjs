// Build the stand-alone "period icons" module from DAS · Cthulhu: the same pictures and the same choice of a picture,
// without the rest of the interface. Nothing is written by hand in the result: run this again after the icons changed.
// Written next to this repository, in ../coc7-period-icons (module files at its root), with its zip when asked.
// Usage: node tools/build-icons-module.mjs [--zip]
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ID = "coc7-period-icons";
const PREFIX = "CPI";
const PARENT = "das-cthulhu";
/** The module's own public repository: its releases carry the manifest and the zip. */
const REPO = `https://github.com/Darshyne/${ID}`;
/** The pictures of objects; the HUD's, the states' and the chat's stay with DAS · Cthulhu. */
const FAMILIES = ["weapons", "lights", "clothes", "gear", "vehicles", "spells"];

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "module");
const out = join(root, "..", ID);
const read = path => readFileSync(join(src, path), "utf8");
const parent = JSON.parse(read("module.json"));
const NOTE = `// Generated from DAS · Cthulhu ${parent.version} by its tools/build-icons-module.mjs: do not edit by hand.\n`;

function write(path, text) {
  const file = join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text.replace(/\r\n/g, "\n"));
}

/** Replace one known piece of code, and stop when the source no longer has it. */
function swap(text, from, to, what) {
  if ( text.split(from).length !== 2 ) throw new Error(`${what}: expected exactly one "${from}"`);
  return text.replace(from, () => to);
}

/** A file's beginning, up to the end of one function: what the icons need of it, without the rest of the interface. */
function upTo(path, marker, dropped) {
  const text = read(path).replace(/\r\n/g, "\n");
  const start = text.indexOf(marker);
  const end = text.indexOf("\n}\n", start);
  if ( (start < 0) || (end < 0) ) throw new Error(`${path}: "${marker}" not found`);
  let head = text.slice(0, end + 3);
  for ( const name of dropped ) head = swap(head, new RegExp(`^import .* from "${name.replace(/[.]/g, "\\.")}";\\n`, "m"), "", `${path} import of ${name}`);
  if ( /^import (?!.*"\.\.\/constants\.mjs")/m.test(head) ) throw new Error(`${path}: an import other than constants.mjs is left`);
  return head;
}

// Only what this script writes is cleared: a .git folder or notes added there later stay.
for ( const folder of ["scripts", "assets", "lang"] ) rmSync(join(out, folder), { recursive: true, force: true });

// 1. Pictures.
const { ICON_FILES } = await import(pathToFileURL(join(src, "scripts/data/icon-files.mjs")).href);
const files = Object.fromEntries(FAMILIES.map(family => [family, ICON_FILES[family]]));
for ( const family of FAMILIES ) {
  if ( !files[family]?.length ) throw new Error(`no picture in ${family}`);
  cpSync(join(src, "assets/icons", family), join(out, "assets/icons", family), { recursive: true });
}

// 2. Code: the choice of a picture as it is, its three small helpers, and a start-up of its own.
let icons = read("scripts/data/icons.mjs");
// A picture chosen by hand for DAS · Cthulhu is followed too: a world may go from one module to the other.
icons = swap(icons, "item.flags?.[MODULE_ID]?.icon;", `item.flags?.[MODULE_ID]?.icon ?? item.flags?.["${PARENT}"]?.icon;`, "icons.mjs own picture");
icons = swap(icons, "`flags.${MODULE_ID}`, \"flags.CoC7.cocidFlag\"", "`flags.${MODULE_ID}`, \"flags." + PARENT + "\", \"flags.CoC7.cocidFlag\"", "icons.mjs index fields");
write("scripts/data/icons.mjs", NOTE + icons);
write("scripts/data/icon-files.mjs", `${NOTE}export const ICON_FILES = ${JSON.stringify(files)};\n`);
write("scripts/fx/weapon-kind.mjs", NOTE + read("scripts/fx/weapon-kind.mjs"));
write("scripts/data/fists.mjs", NOTE + upTo("scripts/data/fists.mjs", "export function isFists(", ["./combat.mjs", "./weapon-skill.mjs"]));
write("scripts/data/lights.mjs", NOTE + upTo("scripts/data/lights.mjs", "export function lightOf(", ["./actor.mjs"]));
write("scripts/constants.mjs", `${NOTE}export const MODULE_ID = "${ID}";
export const SYSTEM_ID = "CoC7";

export const t = (key, data) => (data ? game.i18n.format(\`${PREFIX}.\${key}\`, data) : game.i18n.localize(\`${PREFIX}.\${key}\`));
export const setting = key => game.settings.get(MODULE_ID, key);
`);
write("scripts/main.mjs", `${NOTE}// Period pictures in place of the stock icons of Call of Cthulhu 7e items. Display only: nothing is written in the world.
import { MODULE_ID, SYSTEM_ID } from "./constants.mjs";
import { refreshIcons, registerIcons } from "./data/icons.mjs";

Hooks.once("init", () => {
  if ( game.system.id !== SYSTEM_ID ) return;
  // DAS · Cthulhu carries the same pictures and the same code: it does the work when both are active.
  if ( game.modules.get("${PARENT}")?.active ) {
    console.info(\`\${MODULE_ID} | DAS · Cthulhu is active and already shows the period icons: nothing to do.\`);
    return;
  }
  game.settings.register(MODULE_ID, "periodIcons", {
    name: "${PREFIX}.Settings.PeriodIcons.Name", hint: "${PREFIX}.Settings.PeriodIcons.Hint",
    scope: "world", config: true, type: Boolean, default: true, onChange: () => refreshIcons()
  });
  registerIcons();
});
`);

// 3. Texts: the setting's name and hint, as DAS · Cthulhu words them.
for ( const lang of ["en", "fr"] ) {
  const all = JSON.parse(read(`lang/${lang}.json`));
  const own = {};
  for ( const key of ["Settings.PeriodIcons.Name", "Settings.PeriodIcons.Hint"] ) {
    if ( !all[`DASC.${key}`] ) throw new Error(`lang/${lang}.json: DASC.${key} is missing`);
    own[`${PREFIX}.${key}`] = all[`DASC.${key}`];
  }
  write(`lang/${lang}.json`, `${JSON.stringify(own, null, 2)}\n`);
}

// 4. Manifest, licence, notes.
const count = FAMILIES.reduce((sum, family) => sum + files[family].length, 0);
write("module.json", `${JSON.stringify({
  id: ID,
  title: "CoC7 Period Icons",
  description: `${count} painted pictures of the 1920s to 1940s in place of the stock icons of Call of Cthulhu 7e items: weapons, light sources, clothes, books, gear, vehicles and spells. Display only: nothing is written in the world. The icons of DAS · Cthulhu, on their own.`,
  version: parent.version,
  authors: parent.authors,
  url: REPO,
  manifest: `${REPO}/releases/latest/download/module.json`,
  download: `${REPO}/releases/download/v${parent.version}/${ID}-v${parent.version}.zip`,
  readme: `${REPO}#readme`,
  bugs: `${REPO}/issues`,
  license: "LICENSE",
  compatibility: parent.compatibility,
  relationships: parent.relationships,
  esmodules: ["scripts/main.mjs"],
  languages: [{ lang: "en", name: "English", path: "lang/en.json" }, { lang: "fr", name: "Français", path: "lang/fr.json" }]
}, null, 2)}\n`);
cpSync(join(root, "LICENSE"), join(out, "LICENSE"));
write("README.md", `# CoC7 Period Icons

${count} painted pictures of the 1920s to 1940s for the items of **Call of Cthulhu 7e** on Foundry VTT (V14, CoC7 ${parent.relationships.systems[0].compatibility.minimum} or later):
${FAMILIES.map(family => `${files[family].length} ${family}`).join(", ")}.

These are the icons of [DAS · Cthulhu](${parent.url}), on their own, for a table that wants the pictures without the
rest of the interface. When DAS · Cthulhu is active, this module does nothing: DAS · Cthulhu already shows them.

## Install

In Foundry, **Add-on Modules → Install Module**, paste this manifest URL:

\`\`\`
${REPO}/releases/latest/download/module.json
\`\`\`

## What it does

- A weapon, a light source, a piece of clothing, a book, a piece of gear, a vehicle or a spell that still wears a stock icon
  (empty, \`icons/…\`, \`systems/…\` or an \`.svg\`) shows a picture of its own: on sheets, in chat cards and in
  compendium lists.
- An item is recognised by its CoC ID, then by its name in English or French; a weapon by its skill too. A spell shows
  the pentagram of its type: one colour and one sign for each.
- Nothing is written in the world: the item keeps its own picture in its data, and a picture you chose is never replaced.
- One world setting, **Period icons**, turns it all off.

## For authors

- \`flags.${ID}.icon\` on an item: \`"none"\` keeps its stock icon, a picture's name (\`"auto-45"\`) or a file path
  forces one. The same flag written for DAS · Cthulhu (\`flags.${PARENT}.icon\`) is followed too.

## How it is made

Every file here is written by \`tools/build-icons-module.mjs\` of DAS · Cthulhu (version ${parent.version}): do not edit
them by hand, run the script again.
`);

console.log(`${ID} ${parent.version}: ${count} pictures (${FAMILIES.map(family => `${family} ${files[family].length}`).join(", ")}) → ${out}`);

// 5. The zip, module files at its root with forward slashes (as tools/build-zip.ps1 does).
if ( process.argv.includes("--zip") ) {
  const zip = join(out, "..", `${ID}-v${parent.version}.zip`);
  const script = `$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$dir = (Resolve-Path -LiteralPath $env:CPI_DIR).Path; $target = $env:CPI_ZIP
if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target }
$zip = [System.IO.Compression.ZipFile]::Open($target, "Create")
try {
  Get-ChildItem -LiteralPath $dir -Recurse -File | Where-Object { ($_.FullName -notmatch '\\\\\\.git\\\\') -and ($_.Name -notmatch '^\\.git') } | Sort-Object FullName | ForEach-Object {
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $_.FullName.Substring($dir.Length + 1).Replace("\\", "/"), "Optimal")
  }
} finally { $zip.Dispose() }
"$target $((Get-Item -LiteralPath $target).Length)"`;
  console.log(execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", script], { env: { ...process.env, CPI_DIR: out, CPI_ZIP: zip }, encoding: "utf8" }).trim());
}
