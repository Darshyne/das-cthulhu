// What kind of ranged weapon is this item? Read from the CoC ID of its skill (the same on French and English sheets),
// then from its name when the skill does not settle it (rifle or shotgun, skill made by hand…). No Foundry global here.
import { MODULE_ID } from "../constants.mjs";

/** Kinds that play something; an item may carry its own in `flags.das-cthulhu.shot` ("none" for silence). */
export const KINDS = ["handgun", "rifle", "shotgun", "smg", "machinegun", "bow", "knife", "spear", "rock"];

const SKILL_KINDS = {
  "i.skill.firearms-handgun": "handgun",
  "i.skill.firearms-submachine-gun": "smg",
  "i.skill.firearms-machine-gun": "machinegun",
  "i.skill.firearms-bow": "bow"
};

// Things that are not a gunshot, whatever skill they are used with: nothing suitable exists for them.
const SILENT = /taser|electri|lightning|eclair|flare|signal|fusee|\bmist\b|brume|lance-?flamme|flame ?thrower|grenade|mortier|mortar|canon (de (char|campagne|\d)|naval)|ship-mounted|field gun|tank gun|antichar|antitank|bazooka|missile|fusil a harpon|harpoon gun|spear ?gun/;
const AIR = /\bair rifle|air comprime|\bair gun|carabine a plomb/;
const SHOTGUN = /shotgun|fusils? de chasse|fusil a pompe|\bgauge\b|calibre (10|12|16|20|28)\b|cal\.? ?(10|12|16|20|28)\b|sawed|sawn|canons? scies?|chevrotine|buckshot|tromblon|blunderbuss|riot gun|trench gun|coach gun/;
// In this order: "pistolet-mitrailleur" is not a pistol, "fusil-mitrailleur" is not a rifle.
const NAMES = [
  ["smg", /mitraillette|pistolet[- ]mitrailleur|sub-?machine|\bsmg\b|thompson|tommy gun|bergmann mp|\bmp ?\d\d/],
  ["machinegun", /mitrailleu(r|se)|machine ?gun|(?<!semi-)auto(matic)? rifle|gatling|\blewis\b|vickers|\bmaxim\b|\bbren\b|browning .*m19/],
  ["shotgun", SHOTGUN],
  ["bow", /\barc\b|\bbow\b|arbalete|crossbow/],
  ["rifle", /\brifles?\b|\bfusils?\b|carabine|carbine|mousquet|musket|winchester|springfield|lee-enfield|mauser (98|gewehr)|elephant gun/],
  ["handgun", /revolver|pistol|derringer|\bcolt\b|luger|webley|automati(c|que)|mauser c96|flintlock|\bglock\b|\bauto$/]
];
const THROWN = [
  ["spear", /spear|\blances?\b|javelot|javelin|epieu|harpon/],
  ["knife", /knife|knives|couteau|dague|dagger|poignard|shuriken|hachette|hatchet/],
  ["rock", /\brocks?\b|\bstones?\b|pierre|caillou|rocher|brique|brick/]
];

const plain = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const named = (list, name) => list.find(([, test]) => test.test(name))?.[0] ?? null;
const cocId = skill => skill?.flags?.CoC7?.cocidFlag?.id ?? "";

/** The item's own choice: a kind, or `{ kind, sound, projectile }` (Sequencer names or file paths). */
export function ownShot(item) {
  const own = item?.flags?.[MODULE_ID]?.shot;
  if ( !own ) return {};
  return (typeof own === "string") ? { kind: own } : { kind: own.kind, sound: own.sound, projectile: own.projectile };
}

/**
 * @param {Item} item
 * @param {boolean} [automatic]  Fired as a burst or in full auto: the system then uses the weapon's second skill.
 * @returns {string|null}        One of KINDS, or null: nothing to play.
 */
export function weaponKind(item, automatic = false) {
  if ( !item?.system ) return null;
  const own = ownShot(item).kind;
  if ( own ) return KINDS.includes(own) ? own : null;
  const name = plain(item.name);
  const { properties = {}, skillMain, skillAlternative } = item.system;
  if ( SILENT.test(name) || AIR.test(name) || properties.burn ) return null;
  const main = cocId(skillMain), other = cocId(skillAlternative);
  if ( (main === "i.skill.throw") || (main === "i.skill.firearms-throw") ) return named(THROWN, name);
  // A submachine gun stays one, even when its bursts use the machine gun skill.
  if ( main === "i.skill.firearms-submachine-gun" ) return "smg";
  const kind = SKILL_KINDS[(automatic && other) ? other : main];
  if ( kind ) return kind;
  if ( properties.shotgun || SHOTGUN.test(name) ) return "shotgun";
  if ( main === "i.skill.firearms-rifle-shotgun" ) return automatic ? "machinegun" : "rifle";
  // A known skill that is none of these (artillery, whip…) is not a gunshot; a skill without CoC ID leaves the names.
  if ( /^i\.skill\.(?!firearms-any)/.test(main) ) return null;
  return named(NAMES, name) ?? named(NAMES, plain(skillMain?.name));
}
