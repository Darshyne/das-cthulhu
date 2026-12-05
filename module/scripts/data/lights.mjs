// Light sources carried in hand. An object is a light when it carries `flags.das-cthulhu.light`
// (a partial token light config) or when its name matches one of the presets below.
import { MODULE_ID, t } from "../constants.mjs";
import { tokenOf } from "./actor.mjs";

const WARM = "#ffc98a";
const FLAME = "#ffb066";

/** Radii in metres; converted to the scene's unit when lit. Order matters: the first match wins. */
const PRESETS = [
  { id: "flashlight", match: /lampe[ -]?torche|lampe de poche|flashlight|electric torch|pocket (lamp|torch)/i,
    light: { bright: 6, dim: 14, angle: 55, color: "#fff1d0", alpha: 0.22, animation: { type: null } } },
  { id: "lantern", match: /lanterne|lampe[- ]temp[êe]te|lampe à (pétrole|huile)|lantern|oil lamp|kerosene/i,
    light: { bright: 4, dim: 9, angle: 360, color: WARM, alpha: 0.28, animation: { type: "torch", speed: 1, intensity: 1 } } },
  { id: "candle", match: /bougie|chandelle|chandelier|candle/i,
    light: { bright: 1, dim: 3.5, angle: 360, color: FLAME, alpha: 0.3, animation: { type: "torch", speed: 2, intensity: 3 } } },
  { id: "match", match: /allumette|briquet|\bmatch(es)?\b|lighter/i,
    light: { bright: 0.5, dim: 2, angle: 360, color: FLAME, alpha: 0.3, animation: { type: "torch", speed: 3, intensity: 4 } } },
  { id: "torch", match: /torche|flambeau|\btorch\b/i,
    light: { bright: 5, dim: 10, angle: 360, color: FLAME, alpha: 0.32, animation: { type: "flame", speed: 2, intensity: 3 } } },
  { id: "lamp", match: /\blampe\b|\blamp\b/i,
    light: { bright: 4, dim: 9, angle: 360, color: WARM, alpha: 0.28, animation: { type: null } } }
];

const ICONS = { flashlight: "fa-flashlight", lantern: "fa-lightbulb", candle: "fa-fire-flame-simple", match: "fa-fire", torch: "fa-fire-flame-curved", lamp: "fa-lightbulb" };

/** Metres → the scene's distance unit (feet, yards or metres), from the unit label. */
function fromMetres(metres, scene) {
  const units = String(scene?.grid?.units ?? "").toLowerCase();
  if ( /^(ft|feet|foot|pi|pied|pieds)\.?$/.test(units) ) return Math.round(metres * 3.28);
  if ( /^(yd|yds|yard|yards|v)\.?$/.test(units) ) return Math.round(metres * 1.09 * 10) / 10;
  return metres;
}

/** The preset or custom light of an item, or null when the item is not a light. */
export function lightOf(item) {
  if ( !item || item.type === "weapon" ) return null;
  const custom = item.getFlag?.(MODULE_ID, "light");
  if ( custom && typeof custom === "object" ) return { id: "custom", icon: ICONS.lamp, light: custom, custom: true };
  const preset = PRESETS.find(entry => entry.match.test(item.name ?? ""));
  return preset ? { id: preset.id, icon: ICONS[preset.id], light: preset.light, custom: false } : null;
}

/** Id of the item currently lit on the actor's token, or null. */
export function litItemId(actor) {
  return tokenOf(actor)?.document?.getFlag(MODULE_ID, "lit") ?? null;
}

/** Light an item on the actor's token; the token's own light is kept aside to be restored. */
export async function lightUp(actor, item) {
  const source = lightOf(item);
  const token = tokenOf(actor)?.document;
  if ( !source ) return false;
  if ( !token ) { ui.notifications.warn(t("Warn.NoToken", { name: actor.name })); return false; }
  const scene = token.parent;
  const light = foundry.utils.deepClone(source.light);
  if ( !source.custom ) { light.bright = fromMetres(light.bright, scene); light.dim = fromMetres(light.dim, scene); }
  const before = token.getFlag(MODULE_ID, "lit") ? token.getFlag(MODULE_ID, "before") : token.light.toObject();
  await token.update({ light, [`flags.${MODULE_ID}.lit`]: item.id, [`flags.${MODULE_ID}.before`]: before });
  return true;
}

/** Put out whatever this module lit on the actor's token, restoring the light it had before. */
export async function putOut(actor) {
  const token = tokenOf(actor)?.document;
  if ( !token?.getFlag(MODULE_ID, "lit") ) return false;
  const before = token.getFlag(MODULE_ID, "before") ?? { bright: 0, dim: 0 };
  await token.update({ light: before, [`flags.${MODULE_ID}.-=lit`]: null, [`flags.${MODULE_ID}.-=before`]: null });
  return true;
}

export async function toggleLight(actor, item) {
  return (litItemId(actor) === item.id) ? putOut(actor) : lightUp(actor, item);
}
