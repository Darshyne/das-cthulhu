// What a character holds. CoC7 has no notion of hands: the two slots live in `flags.das-cthulhu.hands`.
import { MODULE_ID } from "../constants.mjs";
import { lightOf, litItemId, putOut } from "./lights.mjs";

export const HANDS = ["left", "right"];

/** Item types that can be held. */
const HOLDABLE = new Set(["weapon", "item", "book"]);

export function handsOf(actor) {
  const stored = actor?.getFlag(MODULE_ID, "hands") ?? {};
  const held = {};
  for ( const hand of HANDS ) held[hand] = actor?.items.get(stored[hand]) ?? null;
  return held;
}

/** What kind of thing an item is for the HUD. */
export function kindOf(item) {
  if ( !item ) return "empty";
  if ( item.type === "weapon" ) return "weapon";
  return lightOf(item) ? "light" : "item";
}

/** Objects the actor could take in hand: weapons first, then lights, then the rest; held ones left out. */
export function holdable(actor) {
  const held = new Set(Object.values(handsOf(actor)).filter(Boolean).map(item => item.id));
  const rank = { weapon: 0, light: 1, item: 2 };
  return actor.items
    .filter(item => HOLDABLE.has(item.type) && !held.has(item.id))
    .sort((a, b) => (rank[kindOf(a)] - rank[kindOf(b)]) || a.name.localeCompare(b.name, game.i18n.lang));
}

export async function hold(actor, hand, item) {
  const current = handsOf(actor)[hand];
  if ( current && (litItemId(actor) === current.id) ) await putOut(actor);
  return actor.setFlag(MODULE_ID, "hands", { [hand]: item?.id ?? null });
}

export const stow = (actor, hand) => hold(actor, hand, null);

/** Loaded rounds and magazine size of a firearm, or null for anything else. */
export function ammoOf(item) {
  if ( (item?.type !== "weapon") || !item.system.properties?.rngd ) return null;
  const size = Number(item.system.bullets);
  if ( !Number.isFinite(size) || (size <= 0) ) return null;
  return { loaded: Math.min(size, Math.max(0, Number(item.system.ammo) || 0)), size };
}
