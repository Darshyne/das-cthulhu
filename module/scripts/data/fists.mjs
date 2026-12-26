// Bare hands: the unarmed attack of a sheet, and a way to give it one when it has none.
import { SYSTEM_ID, t } from "../constants.mjs";
import { attack } from "./combat.mjs";
import { hasUsableSkill } from "./weapon-skill.mjs";

const BRAWL = "i.skill.fighting-brawl";
const PUNCH = "i.weapon.brawl";

const plain = text => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const cocId = item => item?.flags?.[SYSTEM_ID]?.cocidFlag?.id ?? "";

// The whole name, so that brass knuckles ("coup de poing américain") stay a weapon of their own.
const FISTS = /^(punch|coups? de poings?|poings?|fists?|unarmed|sans arme|mains? nues?|brawl|bagarre|corps a corps|(fighting|combat rapproche)( \((brawl|unarmed|bagarre|corps a corps|mains nues)\))?)$/;
const BRAWL_NAME = /brawl|bagarre|corps a corps/;

/** Is this weapon the bare hands? By its name, else by its CoC ID (some knives were copied from it: damage tells). */
export function isFists(item) {
  if ( (item?.type !== "weapon") || item.system?.properties?.rngd ) return false;
  if ( FISTS.test(plain(item.name)) ) return true;
  return /^i\.weapon\..*brawl$/.test(cocId(item)) && /^1d3\b/i.test(item.system?.range?.normal?.damage ?? "");
}

export const fistsOf = actor => actor?.items.find(isFists) ?? null;

/** People always have fists; a creature only has the attacks of its sheet. */
export const canPunch = actor => ["character", "npc"].includes(actor?.type);

/**
 * The sheet's own Brawl skill. A translated skill may carry a CoC ID built from its French name, which the system does
 * not match: it would add a second Brawl, at its base value.
 */
function brawlSkillOf(actor) {
  const skills = actor.items.filter(item => (item.type === "skill") && item.system.properties?.fighting);
  return skills.find(skill => cocId(skill) === BRAWL) ?? skills.find(skill => BRAWL_NAME.test(plain(skill.name))) ?? null;
}

/**
 * The bare hands of a sheet, ready to strike. A sheet without any gets the system's unarmed weapon (1D3 + damage bonus);
 * fists that lost their skill are tied to Brawl again (docs/SPEC-ARMES.md, M3).
 */
export async function readyFists(actor, item = fistsOf(actor)) {
  if ( item && hasUsableSkill(item) ) return item;
  // Without the skill on the sheet, the system adds it at its base value.
  const skill = brawlSkillOf(actor) ?? await actor.getItemOrAdd(BRAWL, "skill");
  const main = { id: skill?.id ?? "", name: skill?.name ?? BRAWL };
  if ( item ) {
    await item.update({ "system.skill.main": main });
    return item;
  }
  const [created] = await actor.createEmbeddedDocuments("Item", [{
    name: t("Weapon.Punch"), type: "weapon", img: "icons/skills/melee/unarmed-punch-fist.webp",
    system: { skill: { main }, range: { normal: { damage: "1D3" } }, properties: { addb: true, rngd: false } },
    flags: { [SYSTEM_ID]: { cocidFlag: { id: PUNCH, lang: game.i18n.lang, priority: 0 } } }
  }]);
  return created ?? null;
}

/** Attack a token with bare hands. */
export async function punch(actor, target, item) {
  const fists = await readyFists(actor, item);
  return fists ? attack(actor, fists, target) : null;
}
