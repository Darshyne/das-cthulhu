// Combat maneuver: the system's own opposed card (« Attack maneuver »), opened with both sides already on it. That card
// needs its two rolls from the start, so the defender is asked first (Dodge or Fight back), on their player's screen, or
// on the Keeper's when no player is connected for them. The system keeps the rolls, the ties and the result.
import { MODULE_ID, SYSTEM_ID, escape, t } from "../constants.mjs";
import { expectManeuver } from "./release-target.mjs";

const SOCKET = `module.${MODULE_ID}`;
const DODGE = "i.skill.dodge";
const BRAWL = "i.skill.fighting-brawl";
const REGULAR = 1;       // CoC7DicePool.difficultyLevel.regular
const TOO_BIG = 3;       // a target this many points of Build above cannot be maneuvered

const is = (skill, id) => { try { return skill.system.isSpecificSkill(id); } catch { return false; } };
const fightingSkills = actor => actor.items.filter(item => (item.type === "skill") && item.system.properties?.fighting);
const buildOf = actor => Number(actor?.system?.attribs?.build?.value) || 0;

/** How much bigger the target is (points of Build), never under 0: each point is a penalty die for the attacker. */
const buildGap = (actor, target) => Math.max(0, buildOf(target) - buildOf(actor));

/** Skills to try a maneuver with: Brawl, then the skills of the melee weapons held. Without Brawl, every fighting skill. */
export function maneuverSkills(actor, held = []) {
  const all = fightingSkills(actor);
  const brawl = all.find(skill => is(skill, BRAWL));
  if ( !brawl ) return all;
  const armed = held.filter(item => (item?.type === "weapon") && !item.system.properties?.rngd)
    .map(item => item.system.skillMain).filter(skill => all.includes(skill));
  return [...new Set([brawl, ...armed])];
}

/** Who answers for the target: a connected player who owns it (the one who plays it first), else the active Keeper. */
function responderFor(target) {
  const owners = game.users.filter(user => user.active && !user.isGM && target.testUserPermission(user, "OWNER"));
  return owners.find(user => user.character?.uuid === target.uuid) ?? owners[0] ?? game.users.activeGM;
}

/** Try a maneuver on a target: a warning when it is far too big, then the defender's client is asked for an answer. */
export async function startManeuver(actor, target, skill) {
  if ( !actor || !target || !skill ) return;
  if ( !game.users.activeGM ) return ui.notifications.warn(game.i18n.localize("CoC7.ErrorMissingKeeperUser"));
  if ( buildGap(actor, target) >= TOO_BIG ) {
    const go = await foundry.applications.api.DialogV2.confirm({
      window: { title: t("Combat.Maneuver"), icon: "fa-solid fa-people-pulling" },
      content: `<p>${escape(t("Maneuver.TooBig", { name: target.name }))}</p>`,
      yes: { label: t("Maneuver.Anyway") }, no: { default: true }, rejectClose: false
    });
    if ( !go ) return;
  }
  expectManeuver(actor, target);
  const request = { attacker: actor.uuid, target: target.uuid, skill: skill.uuid };
  const responder = responderFor(target);
  if ( responder.isSelf ) return askDefender(request);
  game.socket.emit(SOCKET, { action: "maneuver", userId: responder.id, request });
  ui.notifications.info(t("Maneuver.Waiting", { name: target.name }));
}

/** On the defender's side: Dodge or Fight back, then the card. Closing the window drops the maneuver. */
async function askDefender({ attacker: attackerUuid, target: targetUuid, skill: skillUuid }) {
  const [attacker, target, skill] = await Promise.all([attackerUuid, targetUuid, skillUuid].map(uuid => fromUuid(uuid)));
  if ( !attacker || !target || !skill ) return;
  const dodge = target.items.find(item => (item.type === "skill") && item.system.isDodge);
  const buttons = [
    // Without the skill on the sheet, the system adds it at its base value from this id.
    { action: "dodge", key: dodge?.uuid ?? DODGE, label: t("Combat.Dodge"), icon: "fa-solid fa-person-walking-arrow-loop-left", default: true },
    ...fightingSkills(target).map((item, i) => ({ action: `fight${i}`, key: item.uuid, icon: "fa-solid fa-hand-fist",
      label: t("Maneuver.FightBackWith", { name: item.name }) }))
  ];
  const answer = await foundry.applications.api.DialogV2.wait({
    window: { title: t("Combat.Maneuver"), icon: "fa-solid fa-people-pulling" },
    classes: ["dasc-maneuver"],
    position: { width: 360 },
    content: `<p>${escape(t("Maneuver.Ask", { attacker: attacker.name, target: target.name }))}</p>`,
    buttons: buttons.map(({ key, ...button }) => button),
    rejectClose: false
  });
  const key = buttons.find(button => button.action === answer)?.key;
  if ( !key ) return;
  const penalty = Math.min(2, buildGap(attacker, target));
  requestOpposedCard([
    rollOf(attacker, skill.uuid, (Number(skill.system.bonusDice) || 0) - penalty),
    rollOf(target, key, Number((await fromUuidOrNull(key))?.system?.bonusDice) || 0)
  ]);
}

const fromUuidOrNull = async key => (key === DODGE) ? null : fromUuid(key);

/** One side of the card, in the shape the system's own parser gives (CoC7ChatOpposedMessage.parseRolls). */
function rollOf(actor, key, dice) {
  const poolModifier = Math.clamp(dice, -2, 2);
  return { actorUuid: actor.uuid, build: 0, fullName: "-", isDodge: false, isManeuver: false, isPushable: false, key, name: "-",
    // The card writes its « penalty die » label from `poolModifier`, but its dice pool only reads `poolModifiers`.
    dicePool: { difficulty: REGULAR, poolModifier, poolModifiers: [poolModifier], threshold: 0 },
    participant: "", portrait: "", shortName: "-", tags: [], type: "skill",
    playerOwnersOnline: game.users.filter(user => user.active && !user.isGM && actor.testUserPermission(user, "OWNER")).map(user => user.uuid) };
}

/**
 * Have a Keeper's client create the opposed combat card, by the system's own request (« chatOpposedMessageNew »): the
 * first roll is the attacker, the second the defender. A socket never comes back to its sender, so a Keeper hands the
 * request straight to the system's listener.
 */
function requestOpposedCard(rolls) {
  const keeper = game.user.isGM ? game.user : game.users.activeGM;
  if ( !keeper ) return ui.notifications.warn(game.i18n.localize("CoC7.ErrorMissingKeeperUser"));
  const config = { isCombat: true, actorRolls: Object.fromEntries(rolls.map(({ actorUuid, ...roll }) => [actorUuid, roll])) };
  const data = { type: "chatOpposedMessageNew", listener: keeper.id, config };
  const channel = `system.${SYSTEM_ID}`;
  if ( !keeper.isSelf ) return game.socket.emit(channel, data);
  for ( const listener of game.socket.listeners(channel) ) listener(data);
}

export function registerManeuverSocket() {
  game.socket.on(SOCKET, data => {
    if ( (data?.action === "maneuver") && (data.userId === game.user.id) ) askDefender(data.request);
  });
}
