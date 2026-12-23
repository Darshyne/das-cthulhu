// What kind of ranged weapon is this item? Read from its skill (the official CoC ID, else the skill's own name:
// a skill translated or made by hand gets an ID built from its name), then from the weapon's name when the skill does not
// settle it (rifle or shotgun, skill of its own…). No Foundry global here.
import { MODULE_ID } from "../constants.mjs";

/** Kinds that play something; an item may carry its own in `flags.das-cthulhu.shot` ("none" for silence). */
export const KINDS = ["handgun", "rifle", "shotgun", "smg", "machinegun", "bow", "knife", "spear", "rock"];

const SKILL_IDS = {
  "i.skill.firearms-handgun": "handgun",
  "i.skill.firearms-submachine-gun": "smg",
  "i.skill.firearms-machine-gun": "machinegun",
  "i.skill.firearms-bow": "bow",
  "i.skill.firearms-rifle-shotgun": "rifle",
  "i.skill.throw": "throw",
  "i.skill.firearms-throw": "throw"
};
// "Combat à distance (Armes de poing)", "Firearms (Handgun)"… In this order, for the same reasons as the names below.
const SKILL_NAMES = [
  ["none", /artill|flamme|flame|lourde|heavy/],
  ["smg", /mitraillette|pistolets?[- ]mitrailleur|sub-?machine/],
  ["machinegun", /mitrailleuse|machine ?gun/],
  ["handgun", /armes? de poing|hand ?gun|pistol/],
  ["rifle", /\bfusils?\b|\brifles?\b|shotgun|carabine/],
  ["bow", /\barcs?\b|\bbows?\b|arbalete/],
  ["throw", /^(lancer|throw)\b/]
];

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
  ["handgun", /revolver|pistol|derringer|\bcolt\b|luger|webley|automati(c|que)|mauser c96|flintlock|hand ?gun|armes? de poing|^gun$|\bglock\b|\bauto$/]
];
const THROWN = [
  ["spear", /spear|\blances?\b|javelot|javelin|epieu|harpon/],
  ["knife", /knife|knives|couteau|dague|dagger|poignard|shuriken|hachette|hatchet/],
  ["rock", /\brocks?\b|\bstones?\b|pierre|caillou|rocher|brique|brick/]
];

const plain = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const named = (list, name) => list.find(([, test]) => test.test(name))?.[0] ?? null;
/** What a skill is for: a kind, "throw", "none" (a known skill, but nothing to play), or null when it does not say. */
const skillKind = skill => skill ? SKILL_IDS[skill.flags?.CoC7?.cocidFlag?.id] ?? named(SKILL_NAMES, plain(skill.name)) : null;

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
  const main = skillKind(skillMain), other = skillKind(skillAlternative);
  if ( main === "none" ) return null;
  if ( main === "throw" ) return named(THROWN, name);
  // A submachine gun stays one, even when its bursts use the machine gun skill.
  if ( main === "smg" ) return "smg";
  const kind = (automatic && other) ? other : main;
  // Rifles and shotguns share one skill.
  if ( kind && (kind !== "rifle") ) return KINDS.includes(kind) ? kind : null;
  if ( properties.shotgun || SHOTGUN.test(name) ) return "shotgun";
  if ( kind ) return automatic ? "machinegun" : "rifle";
  return named(NAMES, name);
}
