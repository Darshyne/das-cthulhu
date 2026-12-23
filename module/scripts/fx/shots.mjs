// Ranged attacks seen and heard, when the shots of the system's ranged card are really rolled. The packs are optional:
// Sequencer plays, JB2A gives the images, PSFX the sounds; what is missing is simply not played.
// The client that rolled decides once what is shown (shot-plan.mjs) and sends it to the others; each client then plays it
// on its own, with its own settings. Nothing is written in the world.
import { MODULE_ID, SYSTEM_ID, setting } from "../constants.mjs";
import { ownShot, weaponKind } from "./weapon-kind.mjs";
import { CLICK, FLASH, IMPACT, RECIPES, TONED, flightTime, planShots } from "./shot-plan.mjs";

const SOCKET = `module.${MODULE_ID}`;
const RANGED = "CoC7ChatCombatRanged";
const DICE_WAIT = 10000;      // 3D dice that never settle (window in the background) do not hold the shot back
const LATE = 400;             // an event this late (window asleep) is skipped, not played in a heap with the others
const played = new Set();
const sleep = ms => new Promise(done => setTimeout(done, ms));

const FILE = /\.(webm|webp|mp4|png|ogg|oga|mp3|wav|flac|m4a|opus)$/i;
const database = () => globalThis.Sequencer?.Database ?? null;
const known = name => !!name && !!database() && (FILE.test(name) || database().entryExists(name));
const firstKnown = names => names.find(known) ?? null;

/** A file of a Sequencer entry, at random when it holds several takes of the same sound. */
function soundFile(names) {
  const name = firstKnown(names);
  if ( !name ) return null;
  if ( FILE.test(name) ) return name;
  const files = database().getAllFileEntries(name) || [];
  return files[Math.floor(Math.random() * files.length)] ?? null;
}

/** What a kind of weapon plays, with the item's own sound and projectile first. */
function recipeOf({ kind, sound, projectile }) {
  const recipe = RECIPES[kind];
  return { ...recipe, sound: [sound, ...recipe.sound].filter(Boolean), projectile: [projectile, ...recipe.projectile].filter(Boolean),
    // The pitch corrects the packs' only gunshot; a sound chosen for this weapon is left as it is.
    pitch: known(sound) ? 1 : recipe.pitch };
}

/* -------------------------------------------- */
/*  One client plays                            */
/* -------------------------------------------- */

/** @param {number} [cut]  Fade the tail out after this many ms: in a burst, only the last shot rings. */
async function playSound(names, { volume, pitch = 1, cut = 0 }) {
  // Before the first click in the page, the browser would keep the sounds and play them all at once later.
  const src = (setting("shotSounds") && !game.audio.locked) ? soundFile(names) : null;
  const level = volume * setting("shotVolume");
  if ( !src || !level ) return null;
  const sound = await game.audio.play(src, { context: game.audio.interface, volume: level });
  if ( sound.sourceNode?.playbackRate ) sound.sourceNode.playbackRate.value = pitch * (0.98 + (Math.random() * 0.04));
  if ( cut ) setTimeout(() => sound.stop({ fade: 150 }), cut);
  return src;
}

/** The flash, the projectiles and the impact of one event. Returns the files played. */
function drawShot(event, plan, recipe) {
  if ( !event.to || !setting("shotAnimations") ) return [];
  const { from } = plan;
  const flash = recipe.gun ? firstKnown(FLASH) : null, projectile = firstKnown(recipe.projectile);
  const impact = event.hit ? firstKnown(IMPACT) : null;
  if ( !flash && !projectile && !impact ) return [];
  const files = [];
  const sequence = new Sequence({ moduleName: MODULE_ID, softFail: true });
  const effect = file => {
    files.push(file);
    const section = sequence.effect().file(file);
    if ( from.level ) section.onLevels([from.level]);
    if ( from.elevation ) section.elevation(from.elevation, { absolute: true });
    return section;
  };
  // The shot leaves from the edge of the token, not from its middle.
  const reach = Math.hypot(event.aim.x - from.x, event.aim.y - from.y) || 1;
  const part = Math.min(from.size * 0.45, reach * 0.4) / reach;
  const muzzle = { x: from.x + ((event.aim.x - from.x) * part), y: from.y + ((event.aim.y - from.y) * part) };
  if ( flash ) {
    const width = from.size * recipe.flash;
    effect(flash).atLocation(muzzle).rotateTowards(event.aim).anchor({ x: 0.1, y: 0.5 }).size({ width, height: width / 2 });
  }
  const flight = projectile ? flightTime(projectile, Math.hypot(event.aim.x - muzzle.x, event.aim.y - muzzle.y) / canvas.grid.size) : 0;
  if ( projectile ) for ( const to of event.to ) {
    const section = effect(projectile).atLocation(muzzle).stretchTo(to);
    const toned = TONED[projectile];
    if ( !toned ) continue;
    section.scale({ x: 1, y: toned.thin * (recipe.pellets ? 0.7 : 1) }).opacity(toned.opacity).filter("ColorMatrix", { saturate: toned.saturate });
    if ( toned.rate ) section.playbackRate(toned.rate);
    // Sequencer counts the duration from the start of the file, cut part included.
    if ( toned.skip ) section.startTime(toned.skip).duration(toned.skip + flight + 80).fadeOut(80);
  }
  if ( impact ) effect(impact).atLocation(event.aim).size(event.size * 0.45).opacity(0.85).randomRotation().delay(flight);
  sequence.play({ local: true });
  return files;
}

/** Play a plan on this client, if it looks at the scene of the shot. */
export async function playPlan(plan) {
  if ( !database() || !RECIPES[plan?.kind] || !Array.isArray(plan.events) ) return;
  if ( plan.scene && (canvas.scene?.id !== plan.scene) ) return;
  const recipe = recipeOf(plan);
  const start = performance.now();
  for ( const [index, event] of plan.events.entries() ) {
    const wait = event.t - (performance.now() - start);
    if ( wait > 0 ) await sleep(wait);
    else if ( wait < -LATE ) continue;
    if ( plan.scene && (canvas.scene?.id !== plan.scene) ) return;
    try {
      const next = plan.events[index + 1];
      const files = event.click ? [] : drawShot(event, plan, recipe);
      const sound = event.click ? playSound(CLICK, { volume: 0.8, pitch: 1.2 })
        : playSound(recipe.sound, { volume: recipe.volume * (plan.quiet ? 0.3 : 1), pitch: recipe.pitch,
          cut: (next && ((next.t - event.t) < 250)) ? 260 : 0 });
      // For macros and tests: one call per bullet or dry click, when it plays.
      sound.then(src => Hooks.callAll(`${MODULE_ID}.shot`, { ...event, kind: plan.kind, files, sound: src }))
        .catch(error => console.warn(`${MODULE_ID} | shot sound`, error));
    } catch(error) { console.warn(`${MODULE_ID} | shot effect`, error); }
  }
}

/* -------------------------------------------- */
/*  The client that rolled decides              */
/* -------------------------------------------- */

const resolve = async uuid => { try { return uuid ? await fromUuid(uuid) : null; } catch { return null; } };

/** The place of an actor's token on a scene. A hidden token gives none: the shot is heard, not seen. */
function placeOf(actor, scene) {
  if ( !actor || !scene ) return null;
  const tokens = actor.token ? [actor.token] : actor.getDependentTokens({ scenes: [scene] });
  const token = tokens.find(doc => (doc.parent === scene) && !doc.hidden && doc.object) ?? null;
  if ( !token ) return null;
  const { center, w, h } = token.object;
  return { x: center.x, y: center.y, size: Math.min(w, h), level: token.level ?? null, elevation: token.elevation || 0 };
}

export async function planOf(message) {
  const load = message.flags[SYSTEM_ID].load;
  const [actor, item, cardScene] = await Promise.all([resolve(load.actorUuid), resolve(load.itemUuid), resolve(load.sceneUuid)]);
  const automatic = !!(load.fullAuto || load.burst);
  const kind = weaponKind(item, automatic);
  if ( !kind ) return null;
  const scene = cardScene ?? canvas.scene;
  // Positions are read on the canvas: a client that looks at another scene only makes the shot heard there.
  const shown = (scene === canvas.scene) ? scene : null;
  const targets = new Map();
  for ( const shot of load.shots ) {
    if ( !targets.has(shot.targetUuid) ) targets.set(shot.targetUuid, placeOf(await resolve(shot.targetUuid), shown));
  }
  const from = placeOf(actor, shown);
  const events = planShots({ kind, shots: load.shots, automatic, from, targetOf: uuid => targets.get(uuid) ?? null });
  const { sound, projectile } = ownShot(item);
  return events.length ? { scene: scene?.id ?? null, kind, sound, projectile, quiet: !!item.system.properties?.slnt, from, events } : null;
}

/** Wait until this message's 3D dice have settled, when a module shows some (Dice So Nice's API). */
async function diceSettled(message) {
  if ( document.hidden || !game.dice3d?.waitFor3DAnimationByMessageID ) return;
  await sleep(100);   // Dice So Nice marks the message as rolling in its own hook
  await Promise.race([game.dice3d.waitFor3DAnimationByMessageID(message.id), sleep(DICE_WAIT)]);
}

const isRanged = message => message.flags?.[SYSTEM_ID]?.load?.as === RANGED;

async function onRolled(message, changes, _options, userId) {
  if ( (userId !== game.user.id) || !isRanged(message) || !database() ) return;
  if ( foundry.utils.getProperty(changes, `flags.${SYSTEM_ID}.load.weaponRolled`) !== true || played.has(message.id) ) return;
  played.add(message.id);
  const [plan] = await Promise.all([planOf(message), diceSettled(message)]);
  if ( !plan ) return;
  game.socket.emit(SOCKET, { action: "shots", plan });
  await playPlan(plan);
}

/** A card just opened: fetch what its shots will play, so that the first one is not late. */
async function onCard(message) {
  if ( !isRanged(message) || !database() ) return;
  const item = await resolve(message.flags[SYSTEM_ID].load.itemUuid);
  const kind = weaponKind(item);
  if ( !kind ) return;
  const recipe = recipeOf({ kind, ...ownShot(item) });
  const images = setting("shotAnimations") ? [recipe.gun && firstKnown(FLASH), firstKnown(recipe.projectile), firstKnown(IMPACT)].filter(Boolean) : [];
  if ( images.length ) Sequencer.Preloader.preload(images);
  if ( !setting("shotSounds") || game.audio.locked ) return;
  for ( const names of [recipe.sound, recipe.gun ? CLICK : []] ) {
    const name = firstKnown(names);
    for ( const src of name ? (FILE.test(name) ? [name] : database().getAllFileEntries(name)) : [] ) foundry.audio.AudioHelper.preloadSound(src);
  }
}

const quietly = handler => (...args) => { Promise.resolve(handler(...args)).catch(error => console.warn(`${MODULE_ID} | shots`, error)); };

export function registerShots() {
  Hooks.on("updateChatMessage", quietly(onRolled));
  Hooks.on("createChatMessage", quietly(onCard));
  game.socket.on(SOCKET, data => { if ( data?.action === "shots" ) quietly(playPlan)(data.plan); });
}
