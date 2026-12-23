// Once an attack is made, its target is let go, so that the next one asks for its own. « Made » = the attacker's dice are
// rolled on the system's card, wherever it was opened from (HUD, map, sheet, tracker); the card keeps its target itself.
import { MODULE_ID, SYSTEM_ID, setting } from "../constants.mjs";

const MELEE = "CoC7ChatCombatMelee", RANGED = "CoC7ChatCombatRanged", OPPOSED = "CoC7ChatOpposedMessage";
const INITIATOR = 0;   // CoC7ChatCombatMelee.participant.initiator
const done = new Set();
/** Maneuvers asked from this client, attacker UUID → target UUID: a Keeper's client creates their card. */
const maneuvers = new Map();

const isRolled = pool => !!pool?.rolledDice?.some(dice => dice.rolled);

/** The actors attacked with a card this user rolled for, or null while the attack is not made. */
function attackedOn(message, changes) {
  const load = message.flags?.[SYSTEM_ID]?.load, changed = changes.flags?.[SYSTEM_ID]?.load;
  if ( !load || !changed ) return null;
  if ( load.as === RANGED ) {
    return (message.isAuthor && (changed.weaponRolled === true)) ? load.targets.map(target => target.uuid) : null;
  }
  if ( load.as === MELEE ) {
    const made = message.isAuthor && (load.participant === INITIATOR) && changed.dicePool?.rolledDice && isRolled(load.dicePool);
    return made ? [load.targetUuid] : null;
  }
  if ( (load.as === OPPOSED) && load.isCombat ) {
    for ( const [attacker, target] of maneuvers ) {
      // The system writes the UUIDs of this card with slashes.
      const [own, other] = [attacker, target].map(uuid => load.actorRolls?.[uuid.replaceAll(".", "/")]);
      if ( !own || !other || !isRolled(own.dicePool) ) continue;
      maneuvers.delete(attacker);
      return [target];
    }
  }
  return null;
}

/** A maneuver is asked for: its target will be let go once the attacker has rolled. */
export const expectManeuver = (attacker, target) => maneuvers.set(attacker.uuid, target.uuid);

export function registerReleaseTarget() {
  Hooks.on("updateChatMessage", (message, changes) => {
    try {
      if ( done.has(message.id) ) return;
      const attacked = attackedOn(message, changes);
      if ( !attacked ) return;
      done.add(message.id);
      if ( !setting("releaseTarget") ) return;
      for ( const token of [...game.user.targets] ) {
        if ( attacked.includes(token.actor?.uuid) ) token.setTarget(false, { releaseOthers: false });
      }
    } catch(error) { console.warn(`${MODULE_ID} | release target`, error); }
  });
}
