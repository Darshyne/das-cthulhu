// Combat state read from the CoC7 system, and the few writes the system itself does from its tracker and cards.
import { SYSTEM_ID, t } from "../constants.mjs";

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
  if ( !ready || (combatant.initiative < initiative) ) await game.combat.setInitiative(combatant.id, initiative);
}
