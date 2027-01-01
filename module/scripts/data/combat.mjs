// Combat state read from the CoC7 system, and the few writes the system itself does from its tracker and cards.
import { MODULE_ID, SYSTEM_ID, t } from "../constants.mjs";
import { canAttackWith } from "./weapon-skill.mjs";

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
 * Press a card's button as a player would. The system's handlers read `event.currentTarget` after waiting for the card
 * to load: a real click still has it by then, a scripted `button.click()` no longer does and nothing happens. The event
 * therefore carries its button itself.
 */
function pressButton(button) {
  const event = new MouseEvent("click", { cancelable: true });
  Object.defineProperty(event, "currentTarget", { value: button });
  button.dispatchEvent(event);
}

/**
 * Answer a melee card by pressing its own button, then its roll button when the card offers a single one.
 * The system keeps the whole resolution; nothing is computed here.
 */
export async function respond(messageId, action) {
  const press = selector => {
    const button = cardOf(messageId)?.querySelector(selector);
    if ( !button || button.disabled ) return false;
    pressButton(button);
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
  if ( rolls.length === 1 ) pressButton(rolls[0]);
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

const MIN_VOLLEY = 3;   // CoC7ChatCombatRanged.minVolleySize
export const systemSetting = key => { try { return !!game.settings.get(SYSTEM_ID, key); } catch { return false; } };

/** Full auto: split a number of bullets into the fewest volleys, each between the system's minimum and `max`; or null. */
export function splitVolleys(bullets, max) {
  const count = Math.ceil(bullets / max);
  if ( bullets < (count * MIN_VOLLEY) ) return null;
  const size = Math.floor(bullets / count), extra = bullets % count;
  return Array.from({ length: count }, (_, i) => size + (i < extra ? 1 : 0));
}

/**
 * How many bullets a firing mode can shoot this turn: within the weapon's rate and what is left in the magazine, unless
 * the system's settings ignore either. A choice is the list of its shots (bullets of each); `start` is the proposed one.
 * No choice for a mode whose number is fixed (single shot, burst) or when there is nothing to choose.
 * @returns {{choices: number[][], start: number}}
 */
export function bulletChoices(item, mode) {
  const { ammo, bullets, usesPerRound } = item.system;
  const free = systemSetting("disregardAmmo");
  const left = free ? Infinity : (Number(ammo) || 0);
  const choices = [];
  if ( mode === "multipleShots" ) {
    const rate = systemSetting("disregardUsePerRound") ? Infinity : (Number(usesPerRound?.max) || 1);
    let most = Math.min(rate, left);
    if ( !Number.isFinite(most) ) most = Number(bullets) || 6;
    for ( let shots = 2; shots <= most; shots++ ) choices.push(Array(shots).fill(1));
    return { choices, start: Math.max(0, choices.length - 1) };
  }
  if ( mode === "fullAuto" ) {
    const max = Math.max(MIN_VOLLEY, Math.floor((Number(item.system.skillAlternative?.system.value) || 0) / 10));
    const most = Number.isFinite(left) ? left : (Number(bullets) || 30);
    for ( let count = MIN_VOLLEY; count <= most; count++ ) {
      const volleys = splitVolleys(count, max);
      if ( volleys ) choices.push(volleys);
    }
    // The last bullets of the magazine always leave, even when they do not make a whole volley.
    if ( !free && most && !splitVolleys(most, max) ) {
      choices.push([...Array(Math.floor(most / max)).fill(max), most % max].filter(Boolean));
    }
    return { choices, start: Math.max(0, choices.findLastIndex(volleys => volleys.length === 1)) };
  }
  return { choices, start: 0 };
}

/**
 * Attack nobody. The system asks « continue without a target? » unless its own setting says not to; the player has just
 * answered. That setting is read before the first wait of the call: it only needs to say yes until the call returns.
 */
export function attackNobody(actor, item) {
  if ( !canAttackWith(item) ) return;
  canvas.tokens.setTargets([]);
  const { settings } = game, own = Object.getOwnPropertyDescriptor(settings, "get"), read = settings.get;
  settings.get = function(namespace, key, ...rest) {
    return ((namespace === SYSTEM_ID) && (key === "disregardNoTargets")) || read.call(this, namespace, key, ...rest);
  };
  try { return actor.weaponCheck({ id: item.id }); }
  finally {
    if ( own ) Object.defineProperty(settings, "get", own);
    else delete settings.get;
  }
}

/** Wait until a test is true, at most `time` ms. */
async function until(test, time) {
  for ( const end = performance.now() + time; performance.now() < end; ) {
    if ( test() ) return true;
    await new Promise(done => setTimeout(done, 50));
  }
  return !!test();
}

/** Press a button of a ranged card, then wait until the system has stored the change and drawn the card again. */
async function pressRanged(message, selector, stored) {
  const find = () => cardOf(message.id)?.querySelector(selector);
  if ( !await until(find, 2000) ) return false;
  const button = find();
  if ( button.disabled ) return false;
  pressButton(button);
  if ( !await until(() => stored(message.flags[SYSTEM_ID].load), 5000) ) return false;
  await until(() => !button.isConnected, 1000);
  return true;
}

/**
 * Attack a token with a weapon: the system opens its own card. For a firearm, the wanted firing mode is then set, and
 * its shots loaded on the target, by pressing the card's own buttons; the player still presses the last one to fire.
 * @param {number[]} [volleys]  Bullets of each shot to load (see bulletChoices); none leaves the card to the player.
 */
export async function attack(actor, item, target, mode = null, volleys = []) {
  if ( !canAttackWith(item) ) return;
  target?.setTarget(true, { releaseOthers: true });
  if ( !mode ) return actor.weaponCheck({ id: item.id });
  const created = new Promise(done => {
    const timeout = setTimeout(() => { Hooks.off("createChatMessage", hook); done(null); }, 5000);
    const hook = Hooks.on("createChatMessage", message => {
      const load = message.flags?.[SYSTEM_ID]?.load;
      if ( (load?.as !== RANGED) || (load.itemUuid !== item.uuid) || !message.isAuthor ) return;
      clearTimeout(timeout);
      Hooks.off("createChatMessage", hook);
      done(message);
    });
  });
  await actor.weaponCheck({ id: item.id });
  const message = await created;
  if ( !message ) return;
  if ( !message.flags[SYSTEM_ID].load[mode]
    && !await pressRanged(message, `[data-action="toggleValue"][data-set="${mode}"]`, load => load[mode]) ) return;
  for ( const [index, size] of volleys.entries() ) {
    // The card only lets a Keeper press its volley size buttons: the size is written where they write it.
    const volley = Math.max(MIN_VOLLEY, size);
    if ( (mode === "fullAuto") && (message.flags[SYSTEM_ID].load.volleySize !== volley) ) {
      await message.update({ [`flags.${SYSTEM_ID}.load.volleySize`]: volley });
    }
    const loaded = await pressRanged(message, '.ranged-targets-option.active [data-action="range-initiator-shoot"]',
      load => load.shots.length > index);
    if ( !loaded ) return ui.notifications.warn(t("Warn.ShotsStopped", { done: index, wanted: volleys.length }));
  }
}
