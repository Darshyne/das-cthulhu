// Read-only views of a CoC7 actor. Nothing here writes a document.
import { SYSTEM_ID } from "../constants.mjs";

const clamp01 = value => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
const attrib = (actor, key) => actor?.system?.attribs?.[key] ?? {};

/** The actor the character HUD shows: an owned controlled token first, else the user's character. */
export function hudActor() {
  const controlled = canvas?.tokens?.controlled?.find(token => token.actor?.isOwner);
  return controlled?.actor ?? game.user.character ?? null;
}

/** The token of an actor on the viewed scene (a controlled one first). */
export function tokenOf(actor) {
  if ( !actor ) return null;
  const tokens = actor.getActiveTokens?.(false, false) ?? [];
  return tokens.find(token => token.controlled) ?? tokens[0] ?? null;
}

/** Share of hit points lost, 0 (unhurt) to 1. */
export function woundsOf(actor) {
  const { value, max } = attrib(actor, "hp");
  if ( !max ) return 0;
  return clamp01(1 - (value / max));
}

/** Share of today's sanity margin still intact, 1 (nothing lost today) to 0 (daily limit reached). */
export function sanityLeftOf(actor) {
  const { dailyLoss, dailyLimit } = attrib(actor, "san");
  if ( !dailyLimit ) return 1;
  return clamp01(1 - ((dailyLoss ?? 0) / dailyLimit));
}

/** Figures for the party hover card (owners and the Keeper only). */
export function figuresOf(actor) {
  const hp = attrib(actor, "hp"), mp = attrib(actor, "mp"), san = attrib(actor, "san");
  const share = (value, max) => clamp01(max ? value / max : 0);
  return {
    hp: { value: hp.value ?? 0, max: hp.max ?? 0, share: share(hp.value, hp.max) },
    mp: { value: mp.value ?? 0, max: mp.max ?? 0, share: share(mp.value, mp.max) },
    san: { value: san.value ?? 0, max: san.max ?? 99, share: share(san.value, san.max || 99) }
  };
}

/** Whether a document can be shown to this user at all (hidden combatants, etc. are handled by callers). */
export const isCoC7 = () => game.system.id === SYSTEM_ID;
