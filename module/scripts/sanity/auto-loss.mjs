// CoC7's sanity card waits for the Keeper after the investigator's roll: « Involuntary action performed », then « Roll
// SAN loss » when the loss is a dice formula, then « Apply ». Until those clicks nothing is taken off the sheet, and the
// player sees none of these buttons. With the world setting `sanAutoLoss` (on by default), the active Keeper's client
// clicks them itself, one after the other, through the system's own handlers: CoC7 still rolls the loss (shown on the
// card) and writes the sheet. Decisions stay the Keeper's (bout of madness, Cthulhu Mythos, creature data), and the
// player keeps their own roll (sanity check, INT check).
import { setting } from "../constants.mjs";

/** The steps done for the Keeper, in this order. */
export const AUTO_STEPS = ["involuntaryActionPerformed", "roll-san-loss", "sanLossApplied"];
const STEP_DELAY = 700;

const busy = new Set();
const isSanCard = message => message?.flags?.CoC7?.load?.as === "CoC7SanCheckCard";

/**
 * The next step a card waits for, or null. The card is rendered off screen: CoC7's render hook attaches its click
 * handlers to that element, so a click there runs the system's own code with this message.
 */
async function nextStep(message) {
  const html = await message.renderHTML();
  for ( const action of AUTO_STEPS ) {
    const button = html?.querySelector(`button[data-action="${action}"]`);
    if ( button ) return button;
  }
  return null;
}

/** Play every step the card waits for, one at a time (each click updates the message). */
export async function advanceSanCard(message) {
  if ( !message || busy.has(message.id) ) return;
  busy.add(message.id);
  try {
    for ( let i = 0; i < AUTO_STEPS.length + 1; i++ ) {
      await new Promise(r => setTimeout(r, STEP_DELAY));
      const current = game.messages.get(message.id);
      if ( !isSanCard(current) ) return;
      const button = await nextStep(current);
      if ( !button ) return;
      const before = current._source.content;
      button.click();
      for ( let t = 0; t < 50 && game.messages.get(message.id)?._source.content === before; t++ ) {
        await new Promise(r => setTimeout(r, 100));
      }
    }
  } catch(err) {
    console.error("das-cthulhu | automatic sanity loss", err);
  } finally {
    busy.delete(message.id);
  }
}

function onCard(message) {
  if ( game.users.activeGM?.id !== game.user.id || !isSanCard(message) || !setting("sanAutoLoss") ) return;
  advanceSanCard(message);
}

export function registerAutoLoss() {
  Hooks.on("createChatMessage", onCard);
  Hooks.on("updateChatMessage", onCard);
}
