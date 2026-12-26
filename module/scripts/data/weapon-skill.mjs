// A weapon whose skill is missing (docs/SPEC-ARMES.md): outside its sheets, the system opens a card that cannot be played,
// and stops on an error when a firearm rolls. Say it clearly before any card opens.
import { t } from "../constants.mjs";

/** Can the system roll this weapon? The alternative skill alone is enough in melee, in bursts and in full auto. */
export function hasUsableSkill(item) {
  const { skillMain, skillAlternative, properties } = item.system;
  if ( skillMain ) return true;
  return !!skillAlternative && (!properties.rngd || properties.brst || properties.auto);
}

/** Warn when a weapon has no skill to roll. To call before asking for a target or opening a card. */
export function canAttackWith(item) {
  if ( (item?.type !== "weapon") || hasUsableSkill(item) ) return true;
  ui.notifications.warn(t("Warn.WeaponSkill", { name: item.name }));
  return false;
}

/** Call at init. Every attack of the system goes through this method: sheets, links, macros. */
export function registerWeaponSkill() {
  const proto = CONFIG.Actor.documentClass.prototype;
  const roll = proto.weaponRoll;
  proto.weaponRoll = async function(weapon, ...args) {
    if ( canAttackWith(weapon) ) return roll.call(this, weapon, ...args);
  };
}
