// Combat state read from the CoC7 system, and the few writes the system itself does from its tracker and cards.
import { MODULE_ID, SYSTEM_ID, t } from "../constants.mjs";

const MELEE = "CoC7ChatCombatMelee";
const TARGET = 1;   // CoC7ChatCombatMelee.participant.target
const RECENT = 25;  // only the last messages can still wait for an answer

const resolve = uuid => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
const sameActor = (a, b) => !!a && !!b && ((a === b) || (a.uuid === b.uuid));

/**
 * The melee card of the system that waits for this actor's answer, if any.
 * @returns {{messageId: string, attacker: string, choice: string|null}|null}
 */
export function pendingAttack(actor) {
  if ( !actor ) return null;
  const messages = game.messages.contents.slice(-RECENT).reverse();
  for ( const message of messages ) {
    const load = message.flags?.[SYSTEM_ID]?.load;
    if ( (load?.as !== MELEE) || (load.participant !== TARGET) || load.responded ) continue;
    if ( !sameActor(resolve(load.targetUuid), actor) ) continue;
    const chosen = resolve(load.itemUuid);
    const choice = load.isNoResponse ? "setNoResponse"
      : !chosen ? null
      : (chosen.type === "weapon") ? "setFightBack"
      : chosen.system?.isDodge ? "dodge" : "setManeuvers";
    return { messageId: message.id, attacker: resolve(load.attackerUuid)?.name ?? "…", choice };
  }
  return null;
}

const cardOf = messageId => document.querySelector(`#chat [data-message-id="${messageId}"], .chat-log [data-message-id="${messageId}"]`);

/**
 * Answer a melee card by pressing its own button, then its roll button when the card offers a single one.
 * The system keeps the whole resolution; nothing is computed here.
 */
export async function respond(messageId, action) {
  const press = selector => {
    const button = cardOf(messageId)?.querySelector(selector);
    if ( !button || button.disabled ) return false;
    button.click();
    return true;
  };
  if ( !press(`[data-action="${action}"]`) ) {
    ui.sidebar?.changeTab?.("chat", "primary");
    ui.notifications.warn(t("Warn.NoCard"));
    return false;
  }
  // The card re-renders once the system has stored the choice.
  await new Promise(done => {
    const timeout = setTimeout(done, 1500);
    Hooks.once("messageUpdatedCoC7", id => { if ( id === messageId ) { clearTimeout(timeout); setTimeout(done, 150); } });
  });
  const rolls = cardOf(messageId)?.querySelectorAll('[data-action="targetRoll"]') ?? [];
  if ( rolls.length === 1 ) rolls[0].click();
  else ui.sidebar?.changeTab?.("chat", "primary");
  return true;
}

/** The actor's combatant in the current combat, if any. */
export const combatantOf = actor => game.combat?.combatants.find(c => sameActor(c.actor, actor)) ?? null;

export const hasGunReady = combatant => !!combatant?.getFlag(SYSTEM_ID, "hasGun");

/** Same effect as the revolver button of the system's combat tracker. */
export async function toggleGun(combatant) {
  if ( !combatant?.actor?.isOwner ) return;
  const ready = !hasGunReady(combatant);
  await combatant.setFlag(SYSTEM_ID, "hasGun", ready);
  const initiative = await combatant.actor.rollInitiative(ready, { hidden: combatant.hidden });
  if ( !ready || (combatant.initiative < initiative) ) await combatant.parent.setInitiative(combatant.id, initiative);
}

/** Is the firearm out and ready? In a combat the system's own flag answers; outside, what the player declared. */
export function gunReadyOf(actor) {
  const combatant = combatantOf(actor);
  return combatant ? hasGunReady(combatant) : !!actor?.getFlag(MODULE_ID, "gunReady");
}

/** Draw or lower the firearm. Declared outside a combat, it is carried into the next one (the system's initiative counts it). */
export async function setGunReady(actor, ready) {
  await actor.setFlag(MODULE_ID, "gunReady", !!ready);
  const combatant = combatantOf(actor);
  if ( combatant && (hasGunReady(combatant) !== !!ready) ) await toggleGun(combatant);
}

/** An investigator who enters a combat with the firearm already out gets the system's "gun ready" initiative. */
export function registerCombatHooks() {
  Hooks.on("createCombatant", combatant => {
    if ( !game.users.activeGM?.isSelf ) return;
    if ( combatant.actor?.getFlag(MODULE_ID, "gunReady") && !hasGunReady(combatant) ) toggleGun(combatant);
  });
}

const RANGED = "CoC7ChatCombatRanged";
/** Firing modes of the system's ranged card, with the weapon data that offers each. */
const MODES = [
  ["singleShot", "CoC7.rangeCombatCard.SingleShot", item => item.system.singleShot],
  ["multipleShots", "CoC7.rangeCombatCard.MultipleShots", item => item.system.multipleShots],
  ["burst", "CoC7.rangeCombatCard.Burst", item => item.system.properties?.brst],
  ["fullAuto", "CoC7.rangeCombatCard.FullAuto", item => item.system.properties?.auto]
];

/** The firing modes this weapon offers on the system's card, named by the system. */
export function firingModes(item) {
  if ( !item?.system?.properties?.rngd ) return [];
  return MODES.filter(([, , offered]) => { try { return !!offered(item); } catch { return false; } })
    .map(([id, label]) => ({ id, label: game.i18n.localize(label) }));
}

/**
 * Attack a token with a weapon: the system opens its own card. For a firearm, the wanted firing mode is then set
 * by pressing the card's own switch.
 */
export async function attack(actor, item, target, mode = null) {
  target?.setTarget(true, { releaseOthers: true });
  if ( !mode ) return actor.weaponCheck({ id: item.id });
  const created = new Promise(done => {
    const timeout = setTimeout(() => { Hooks.off("createChatMessage", hook); done(null); }, 5000);
    const hook = Hooks.on("createChatMessage", message => {
      const load = message.flags?.[SYSTEM_ID]?.load;
      if ( (load?.as !== RANGED) || (load.itemUuid !== item.uuid) ) return;
      clearTimeout(timeout);
      Hooks.off("createChatMessage", hook);
      done(message);
    });
  });
  await actor.weaponCheck({ id: item.id });
  const message = await created;
  if ( !message || message.flags[SYSTEM_ID].load[mode] ) return;
  // The card is drawn a moment after the message exists.
  for ( let tries = 0; tries < 20; tries++ ) {
    const button = cardOf(message.id)?.querySelector(`[data-action="toggleValue"][data-set="${mode}"]`);
    if ( button ) { if ( !button.disabled ) button.click(); return; }
    await new Promise(done => setTimeout(done, 100));
  }
}
