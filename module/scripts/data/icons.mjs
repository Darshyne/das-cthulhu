// Period pictures in place of the system's stock icons. The item keeps its own picture in its data: only what is shown
// changes, and only while the item still wears a stock icon. First family: handguns.
// The first half has no Foundry global (tools/build-icons.mjs and the node checks read it).
import { MODULE_ID } from "../constants.mjs";
import { ICON_FILES } from "./icon-files.mjs";

export const ICON_FOLDER = `modules/${MODULE_ID}/assets/icons`;

/** Every handgun picture the module knows how to use: file name (without extension) and what it shows. */
export const HANDGUN_ICONS = {
  "derringer": ".25 Derringer, one or two barrels",
  "auto-22": ".22 short automatic, a small pocket pistol",
  "auto-25": ".25 (6.35 mm) vest pocket automatic",
  "cz-duo": "CZ Duo, the Czech 6.35 mm vest pocket pistol: nickel-plated, pearl grips",
  "auto-32": ".32 or 7.65 mm automatic",
  "auto-38": ".38 automatic",
  "auto-45": ".45 automatic",
  "auto-9mm": "9 mm automatic of today",
  "luger-p08": "Luger P08",
  "mauser-c96": "Mauser C96",
  "revolver-32": ".32 or 7.65 mm revolver",
  "revolver-38": ".38 or 9 mm revolver",
  "revolver-41": ".41 revolver",
  "revolver-45": ".45 revolver",
  "revolver-357": ".357 Magnum revolver",
  "revolver-44": ".44 Magnum revolver",
  "flintlock": "flintlock pistol"
};

const plain = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const named = (list, text) => list.find(([, test]) => test.test(text))?.[0] ?? null;

// Names that hold "pistol" or "automatic" and are no handgun.
const NOT_HANDGUN = /fusil|rifle|carabine|carbine|shotgun|mitraill|machine ?gun|sub-?machine|signal|fusee|flare|eclair|lightning|electri|taser|harpon|harpoon|a plomb|\bair\b|\bfal\b/;
const HANDGUN_SKILL = /firearms-handgun|armes? de poing|hand ?guns?|pistol/;
// In this order: a "Colt revolver" is a revolver, a "Colt" alone an automatic.
const FAMILIES = [
  ["derringer", /derringer/],
  ["duo", /\b(cz|z|dusek)[ -]?duo\b|\bduo[ -]?cz\b/],
  ["luger", /luger|parabellum|\bp-?08\b/],
  ["mauser", /mauser|\bc-?96\b/],
  ["flintlock", /silex|flintlock/],
  ["revolver", /revolver|webley|nagant|magnum/],
  ["auto", /automati|\bauto\b|pistol|\bcolt\b|browning|glock|beretta|walther|\bm?1911\b/]
];
const CALIBRES = [
  ["357", /\b357\b/], ["22", /\b22\b/], ["25", /\b25\b|\b6[.,-]35\b/], ["32", /\b32\b|\b7[.,-]65/],
  ["38", /\b38\b|\b380\b/], ["9mm", /\b9 ?mm\b/], ["41", /\b41\b/], ["44", /\b44\b/], ["45", /\b45\b|\b455\b|\b11[.,-]43\b/]
];
/** What a family shows when the exact model has no picture yet. */
const FALLBACKS = {
  derringer: ["derringer", "auto-22", "auto-25"],
  duo: ["cz-duo", "auto-25", "auto-22", "auto-32"],
  luger: ["luger-p08", "auto-32", "auto-45"],
  mauser: ["mauser-c96", "auto-32", "auto-45"],
  flintlock: ["flintlock"],
  revolver: ["revolver-38", "revolver-45", "revolver-32", "revolver-41"],
  auto: ["auto-45", "auto-32", "auto-38", "auto-22", "auto-25"]
};
const EXACT = {
  revolver: { "9mm": "revolver-38" },
  auto: { "9mm": "auto-9mm" }
};

/**
 * The pictures that suit a handgun, best first; none when the weapon is not one.
 * @param {string} name     The weapon's name, in French or English.
 * @param {string} [id]     Its CoC ID ("i.weapon.45-automatic").
 * @param {string} [skill]  What is known of its skill: a CoC ID or a name; empty when unknown.
 * @returns {string[]}
 */
export function handgunKeys(name, id = "", skill = "") {
  const text = `${plain(name)} ${plain(id)}`;
  const hint = plain(skill);
  if ( NOT_HANDGUN.test(text) ) return [];
  if ( hint && !HANDGUN_SKILL.test(hint) ) return [];
  const family = named(FAMILIES, text) ?? (hint ? "auto" : null);
  if ( !family ) return [];
  const calibre = named(CALIBRES, text);
  const keys = [];
  if ( calibre && ["revolver", "auto"].includes(family) ) {
    keys.push(EXACT[family][calibre] ?? `${family}-${calibre}`);
    if ( calibre === "9mm" ) keys.push(`${family}-38`);
    if ( calibre === "357" ) keys.push("revolver-38");
    if ( calibre === "44" ) keys.push("revolver-45");
  }
  return [...new Set([...keys, ...FALLBACKS[family]])];
}

/** A stock icon: none, Foundry's own library, the system's, or a pictogram. A picture the Keeper chose is left alone. */
export const isStock = src => !src || /^\/?(icons|systems)\//.test(src) || /\.svg(\?|$)/i.test(src);

/* ---------------------------------------- In Foundry ---------------------------------------- */

/** What is known of a weapon's main skill, read from the stored data (ready before the items are prepared). */
function skillHint(item) {
  const main = item._source?.system?.skill?.main ?? {};
  const skill = main.id ? item.parent?.items?.get(main.id)?._source : null;
  return skill ? `${skill.name} ${skill.flags?.CoC7?.cocidFlag?.id ?? ""}` : (main.name ?? "");
}

/**
 * The picture shown for an item, or null to leave its own.
 * `flags.das-cthulhu.icon`: "none" (never), a name of HANDGUN_ICONS, or the path of any picture.
 * @param {Item} item
 * @param {{weapons: string[]}} [files]
 * @returns {string|null}
 */
export function iconFor(item, files = ICON_FILES) {
  if ( item?.type !== "weapon" ) return null;
  const own = item.flags?.[MODULE_ID]?.icon;
  if ( own === "none" ) return null;
  if ( own && /[/.]/.test(own) ) return own;
  if ( !own && !isStock(item._source?.img) ) return null;
  const keys = own ? [own] : handgunKeys(item._source?.name ?? item.name, item.flags?.CoC7?.cocidFlag?.id, skillHint(item));
  const key = keys.find(k => files.weapons.includes(k));
  return key ? `${ICON_FOLDER}/weapons/${key}.webp` : null;
}

let enabled = true;
const readSetting = () => { try { enabled = game.settings.get(MODULE_ID, "periodIcons"); } catch { enabled = true; } };

/** Prepare every item again after the setting changed. */
export function refreshIcons() {
  readSetting();
  for ( const item of game.items ) item.reset();
  for ( const actor of game.actors ) actor.reset();
  for ( const token of canvas?.tokens?.placeables ?? [] ) if ( !token.document.actorLink ) token.actor?.reset();
}

/** Call at init, once the settings are registered: items are prepared right after. */
export function registerIcons() {
  readSetting();
  const proto = CONFIG.Item.documentClass.prototype;
  const prepare = proto.prepareDerivedData;
  proto.prepareDerivedData = function() {
    prepare.call(this);
    if ( !enabled ) return;
    try { const img = iconFor(this); if ( img ) this.img = img; }
    catch (error) { console.error(`${MODULE_ID} | icon of ${this.name}`, error); }
  };
  // A sheet saves the picture it shows along with the rest: the shown picture must never be written as the item's own.
  Hooks.on("preUpdateItem", (item, changes) => {
    if ( (changes.img !== undefined) && (changes.img === item.img) && (changes.img !== item._source.img) ) delete changes.img;
  });
}
