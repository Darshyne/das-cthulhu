// Menu rows to act against another token: attack with a weapon (firing mode and number of bullets), or try a maneuver.
import { t } from "../constants.mjs";
import { handsOf, kindOf } from "../data/hands.mjs";
import { attack, bulletChoices, firingModes } from "../data/combat.mjs";
import { canPunch, fistsOf, isFists, punch } from "../data/fists.mjs";
import { maneuverSkills, startManeuver } from "../data/maneuver.mjs";

/** One row per firing mode; a mode that takes several bullets lets the player set how many, and the card is filled in. */
export function weaponEntries(actor, item, target) {
  const modes = firingModes(item);
  if ( !modes.length ) return [{ label: t("Menu.AttackWith", { name: item.name }), img: item.img, callback: () => attack(actor, item, target) }];
  const alone = modes.length < 2;
  const rows = modes.map(mode => {
    const { choices, start } = bulletChoices(item, mode.id);
    return {
      label: alone ? t("Menu.AttackWith", { name: item.name }) : mode.label, img: item.img, start,
      counts: choices.map(volleys => {
        const bullets = volleys.reduce((sum, size) => sum + size, 0);
        const hint = (mode.id === "fullAuto") ? "Menu.BulletsInVolleys" : "Menu.Bullets";
        return { value: volleys, label: String(bullets), hint: t(hint, { bullets, volleys: volleys.length }) };
      }),
      callback: (_event, volleys) => attack(actor, item, target, mode.id, volleys)
    };
  });
  return alone ? rows : [{ heading: true, label: item.name }, ...rows];
}

/** Everything the actor can do to this token. Weapons held (or every weapon of the sheet), then bare hands. */
export function attackEntries(actor, target) {
  const held = Object.values(handsOf(actor)).filter(item => kindOf(item) === "weapon");
  const weapons = held.length ? held : actor.items.filter(item => item.type === "weapon").slice(0, 8);
  const fists = fistsOf(actor);
  if ( fists && !weapons.some(isFists) ) weapons.push(fists);
  const entries = weapons.flatMap(item => isFists(item)
    ? [{ label: t("Menu.AttackWith", { name: item.name }), img: item.img, callback: () => punch(actor, target, item) }]
    : weaponEntries(actor, item, target));
  if ( !fists && canPunch(actor) ) {
    entries.push({ label: t("Menu.AttackWith", { name: t("Weapon.Punch") }), icon: "fa-hand-fist", callback: () => punch(actor, target) });
  }
  const skills = target.actor ? maneuverSkills(actor, held) : [];
  if ( !skills.length ) return entries;
  const row = (skill, label) => ({ label, icon: "fa-people-pulling", callback: () => startManeuver(actor, target.actor, skill) });
  if ( skills.length === 1 ) return [...entries, row(skills[0], t("Combat.Maneuver"))];
  return [...entries, { heading: true, label: t("Combat.Maneuver") }, ...skills.map(skill => row(skill, skill.name))];
}
