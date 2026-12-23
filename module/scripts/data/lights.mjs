// Light sources carried in hand. An object is a light when it carries `flags.das-cthulhu.light`
// (a partial token light config) or when its name matches one of the presets below.
import { MODULE_ID, setting, t } from "../constants.mjs";
import { tokenOf } from "./actor.mjs";

const WARM = "#ffc98a";
const FLAME = "#ffb066";

/** Radii in metres; converted to the scene's unit when lit. Order matters: the first match wins. */
const PRESETS = [
  { id: "flashlight", match: /lampe[ -]?torche|lampe de poche|(lampe|torche) [ée]lectrique|flashlight|electric (torch|lamp)|pocket (lamp|torch)/i,
    light: { bright: 6, dim: 14, angle: 55, color: "#ffd77a", alpha: 0.3, animation: { type: null } } },
  { id: "lantern", match: /lanterne|lampe[- ]temp[êe]te|lampe à (pétrole|huile)|lantern|oil lamp|kerosene/i,
    light: { bright: 4, dim: 9, angle: 360, color: WARM, alpha: 0.28, animation: { type: "torch", speed: 1, intensity: 1 } } },
  { id: "candle", match: /bougie|chandelle|chandelier|candle/i,
    light: { bright: 1, dim: 3.5, angle: 360, color: FLAME, alpha: 0.3, animation: { type: "torch", speed: 2, intensity: 3 } } },
  { id: "match", match: /allumette|briquet|(?<!(pour|de|du|un) )\bmatch(es)?\b(?! de )|lighter/i,
    light: { bright: 0.5, dim: 2, angle: 360, color: FLAME, alpha: 0.3, animation: { type: "torch", speed: 3, intensity: 4 } } },
  { id: "torch", match: /torche|flambeau|\btorch\b/i,
    light: { bright: 5, dim: 10, angle: 360, color: FLAME, alpha: 0.32, animation: { type: "flame", speed: 2, intensity: 3 } } },
  { id: "lamp", match: /\blampe\b(?! à souder)|\blamp\b/i,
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
  if ( !source.custom ) {
    const reach = setting("lightRange");
    light.bright = fromMetres(light.bright * reach, scene);
    light.dim = fromMetres(light.dim * reach, scene);
    if ( source.id === "flashlight" ) light.angle = setting("flashlightAngle");
  }
  const already = !!token.getFlag(MODULE_ID, "lit");
  const before = already ? token.getFlag(MODULE_ID, "before") : token.light.toObject();
  const beforeLock = already ? !!token.getFlag(MODULE_ID, "beforeLock") : !!token.lockRotation;
  // A beam turns with the token's rotation: the token's picture is held upright meanwhile, so a portrait does not spin.
  const beam = (light.angle ?? 360) < 360;
  const held = beam && setting("uprightImage");
  // While the picture is held upright, only the beam uses the rotation: the token's own rotation is kept aside
  // and given back when the light goes out, so the picture does not swing to where the beam pointed.
  const beforeRotation = already ? token.getFlag(MODULE_ID, "beforeRotation") : (held ? token.rotation : null);
  await token.update({
    light, lockRotation: held ? true : beforeLock,
    [`flags.${MODULE_ID}.lit`]: item.id, [`flags.${MODULE_ID}.before`]: before, [`flags.${MODULE_ID}.beforeLock`]: beforeLock,
    [`flags.${MODULE_ID}.beforeRotation`]: beforeRotation ?? null
  });
  return true;
}

/** Put out whatever this module lit on the actor's token, restoring the light it had before. */
export async function putOut(actor) {
  const token = tokenOf(actor)?.document;
  if ( !token?.getFlag(MODULE_ID, "lit") ) return false;
  const before = token.getFlag(MODULE_ID, "before") ?? { bright: 0, dim: 0 };
  const changes = {
    light: before, lockRotation: !!token.getFlag(MODULE_ID, "beforeLock"),
    [`flags.${MODULE_ID}.-=lit`]: null, [`flags.${MODULE_ID}.-=before`]: null, [`flags.${MODULE_ID}.-=beforeLock`]: null,
    [`flags.${MODULE_ID}.-=beforeRotation`]: null
  };
  const rotation = token.getFlag(MODULE_ID, "beforeRotation");
  if ( Number.isFinite(rotation) ) changes.rotation = rotation;
  // No turning animation: the picture never moved on screen.
  await token.update(changes, { animate: false });
  return true;
}

export async function toggleLight(actor, item) {
  return (litItemId(actor) === item.id) ? putOut(actor) : lightUp(actor, item);
}

/** Does this token carry a beam (a light of this module narrower than a full circle)? */
export const hasBeam = token => !!token?.getFlag(MODULE_ID, "lit") && ((token.light?.angle ?? 360) < 360);

/** Turn the beam towards a point of the scene. Foundry's rotation 0 looks down the screen. */
export async function aimBeam(token, point) {
  const { x, y } = token.object.center;
  const degrees = (Math.atan2(point.y - y, point.x - x) * 180 / Math.PI) - 90;
  return token.update({ rotation: ((degrees % 360) + 360) % 360 });
}

/** A token that carries a beam turns in the direction it walks, whatever the core's auto-rotate setting. */
export function registerLightHooks() {
  Hooks.on("preMoveToken", (token, move) => {
    if ( hasBeam(token) && setting("coneFollows") ) move.autoRotate = true;
  });
}
