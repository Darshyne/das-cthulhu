// The look of the CoC7 system — states (prone, dying, bout of madness…): one flat, woodcut-like icon per state, wherever
// the system or Foundry shows it. Nothing is written in the world: an effect keeps the system's own picture in its data.
//   - token, combat tracker, effect lists: `ActiveEffect#img`, replaced when the effect is prepared;
//   - palette of the token HUD: `CONFIG.statusEffects`;
//   - sheets: the system draws font glyphs there; styles/system/conditions.css draws ours instead.
// A state whose picture does not exist yet keeps the system's icon. Spec: docs/SPEC-SYSTEM-UI.md.
import { MODULE_ID, setting } from "../constants.mjs";
import { ICON_FILES } from "../data/icon-files.mjs";
import { ICON_FOLDER, isStock } from "../data/icons.mjs";

/** Status id → name of its picture (art/icons/conditions/<name>.png). The first seven are the system's own states. */
export const CONDITIONS = {
  prone: "prone",
  unconscious: "unconscious",
  criticalWounds: "major-wound",
  dying: "dying",
  dead: "dead",
  tempoInsane: "bout-of-madness",
  indefInsane: "insanity",
  // Foundry's states that make sense in an investigation.
  stun: "stunned",
  restrain: "restrained",
  paralysis: "paralysed",
  sleep: "asleep",
  blind: "blind",
  deaf: "deaf",
  silence: "silenced",
  fear: "afraid",
  bleeding: "bleeding",
  poison: "poisoned",
  disease: "diseased",
  burning: "burning",
  frozen: "frozen",
  shock: "electrocuted",
  corrode: "acid",
  curse: "cursed",
  invisible: "invisible",
  eye: "marked"
};

/** For tools/build-icons.mjs: the names a picture may carry. */
export const CONDITION_PICTURES = Object.fromEntries(Object.entries(CONDITIONS).map(([id, name]) => [name, id]));

let enabled = true;
/** Status id → the icon it had before this module. */
const originals = new Map();

/** The icon of a state, or null (switched off, unknown state, not drawn yet). */
export function conditionPicture(id) {
  const name = CONDITIONS[id];
  return (enabled && ICON_FILES.conditions?.includes(name)) ? `${ICON_FOLDER}/conditions/${name}.webp` : null;
}

/** The picture of an effect that stands for one state; a picture chosen by the Keeper is left alone. */
function effectPicture(effect) {
  if ( (effect.statuses?.size !== 1) || !isStock(effect._source.img) ) return null;
  return conditionPicture(effect.statuses.first());
}

/** Dress the palette, and tell the stylesheet which states have a picture. */
function dress() {
  enabled = setting("conditionIcons");
  const drawn = [];
  for ( const id of Object.keys(CONDITIONS) ) {
    const status = CONFIG.statusEffects[id];
    if ( !status ) continue;
    if ( !originals.has(id) ) originals.set(id, status.img);
    const picture = conditionPicture(id);
    status.img = picture ?? originals.get(id);
    if ( !picture ) continue;
    drawn.push(id);
    document.body.style.setProperty(`--dasc-condition-${id}`, `url("${foundry.utils.getRoute(picture)}")`);
  }
  document.body.dataset.dascConditions = drawn.join(" ");
}

/** After the setting changed: prepare the effects again, then redraw what shows them. */
export function refreshConditions() {
  dress();
  for ( const actor of game.actors ) actor.reset();
  for ( const token of canvas?.tokens?.placeables ?? [] ) {
    if ( !token.document.actorLink ) token.actor?.reset();
    token.renderFlags.set({ redrawEffects: true });
  }
  ui.combat?.render();
  for ( const app of foundry.applications.instances.values() ) if ( app.document instanceof Actor ) app.render();
}

/**
 * The system's French calls a prone character "Vulnérable" on the sheets, and Foundry names the same state itself in the
 * token's palette. Our word, present in fr.json only, takes both places.
 */
function renameStates() {
  const key = "DASC.State.Prone";
  if ( !game.i18n.has(key, false) ) return;
  for ( const id of ["CoC7.Prone", "EFFECT.StatusProne"] ) {
    foundry.utils.setProperty(game.i18n.translations, id, game.i18n.localize(key));
  }
}

/** Call at init, once the settings are registered. */
export function registerConditions() {
  // Once every language file is read: a translation module loaded after this one would win over a plain entry of ours.
  Hooks.once("i18nInit", renameStates);

  // The system fills its list of states in its own "setup" hook, registered before this one.
  Hooks.once("setup", dress);

  const proto = CONFIG.ActiveEffect.documentClass.prototype;
  const prepare = proto.prepareDerivedData;
  proto.prepareDerivedData = function() {
    prepare.call(this);
    this.img = effectPicture(this) ?? this.img;
  };

  // An effect is created from the dressed palette, and an effect's window saves the picture it shows: the system's own
  // icon is what goes into the world, so that switching this module off leaves no broken picture.
  Hooks.on("preCreateActiveEffect", effect => {
    const id = effect.statuses.first(), own = originals.get(id);
    if ( own && (effect._source.img === conditionPicture(id)) ) effect.updateSource({ img: own });
  });
  Hooks.on("preUpdateActiveEffect", (effect, changes) => {
    if ( (changes.img !== undefined) && (changes.img === effectPicture(effect)) ) delete changes.img;
  });
}
