// The map that changes with the zoom: tiles and journal pins that come and go as the camera moves down, FXMaster's clouds
// that part, and two ambient sounds that cross-fade. Everything here is local to this client and follows its own camera; the only
// documents written are the flags the Keeper sets in the tile's and the scene's own windows.
//
// One pair of zooms drives each thing: `from` = not there yet, `to` = fully there. With `from` above `to`, it works the
// other way round (there from afar, gone up close). Zoom 1 = one pixel of the scene for one pixel of the screen.
import { MODULE_ID, escape, t } from "../constants.mjs";

const TILE_FLAG = "zoom";
const SCENE_FLAG = "mapZoom";
/** While the Keeper works on the tiles (or the pins), those the zoom hides stay this visible. */
const EDIT_ALPHA = 0.35;
/** Smoothing of the sounds' volume, in seconds. */
const SOUND_EASE = 0.4;

const positive = value => Number.isFinite(value) && (value > 0);
export const isRange = range => positive(range?.from) && positive(range?.to) && (range.from !== range.to);

/** How much of a zoom-driven thing is there, 0 to 1. Even steps of the wheel give even steps here (log scale), eased. */
export function presence(scale, { from, to }) {
  const p = Math.clamp(Math.log(scale / from) / Math.log(to / from), 0, 1);
  return p * p * (3 - (2 * p));
}

/**
 * A place the Keeper has not opened to the players: a detailed tile hidden with the core's own eye. For them the level of
 * detail stops there: the map still enlarges, but the pins and the smaller tiles within stay as they are from further up.
 * @returns {number}  The zoom at which the detail stops for this document; Infinity when nothing stops it.
 */
function closedAt(doc) {
  if ( game.user.isGM ) return Infinity;
  let cap = Infinity;
  for ( const tile of canvas.tiles?.placeables ?? [] ) {
    if ( !tile.document.hidden || (tile.document === doc) ) continue;
    const range = tile.document.getFlag(MODULE_ID, TILE_FLAG);
    if ( !isRange(range) || (range.from > range.to) || (range.from >= cap) ) continue;
    if ( isWithin(doc, tile.bounds) ) cap = range.from;
  }
  return cap;
}

/** A pin is in a place by its point, a tile by its whole surface. */
function isWithin(doc, area) {
  if ( doc.documentName === "Note" ) return area.contains(doc.x, doc.y);
  const own = doc.object?.bounds;
  return !!own && (own.width * own.height < area.width * area.height)
    && (own.left >= area.left) && (own.right <= area.right) && (own.top >= area.top) && (own.bottom <= area.bottom);
}

/** The presence, where a change not over by the zoom `cap` does not even begin: no faint hint of a closed place. */
function cappedPresence(range, cap) {
  if ( Math.max(range.from, range.to) > cap ) return range.from < range.to ? 0 : 1;
  return presence(zoom(), range);
}

/**
 * A tile or a pin may come at one zoom and go at another (`out`), to live on one step of the descent only.
 * @returns {number|null}  Its share, or null when the zoom has no say.
 */
function shareOf(doc, layer) {
  const flag = doc.getFlag(MODULE_ID, TILE_FLAG);
  const comes = isRange(flag);
  const goes = isRange(flag?.out);
  if ( !comes && !goes ) return null;
  const cap = closedAt(doc);
  const p = (comes ? cappedPresence(flag, cap) : 1) * (goes ? 1 - cappedPresence(flag.out, cap) : 1);
  return (doc.object?.isPreview || (layer.active && game.user.isGM)) ? Math.max(p, EDIT_ALPHA) : p;
}

const zoom = () => canvas.stage.scale.x;
const sceneConfig = () => canvas.scene?.getFlag(MODULE_ID, SCENE_FLAG) ?? {};

/* ---------- Tiles ---------- */

function syncTile(tile) {
  const mesh = tile.mesh;
  if ( !mesh || mesh.destroyed ) return;
  const p = shareOf(tile.document, canvas.tiles);
  mesh.renderable = p !== 0;
  if ( p === null ) return;   // the core's own alpha stands
  // Same base as the core's Tile#_refreshState, times the zoom's share.
  mesh.alpha = tile.alpha * (tile.isPreview ? 0.8 : 1) * (tile.document.hidden ? 0.5 : 1) * p;
}

/* ---------- Journal pins ---------- */

/** Pins whose size this module holds, to give it back when the Keeper unticks the box. */
const resized = new WeakSet();

function syncNote(note) {
  if ( note.destroyed ) return;
  // Same size on screen whatever the zoom: the icon size then counts in pixels of the screen.
  const fixed = !!note.document.getFlag(MODULE_ID, TILE_FLAG)?.fixed;
  if ( fixed ) { note.scale.set(1 / zoom()); resized.add(note); }
  else if ( resized.delete(note) ) note.scale.set(1);
  const p = shareOf(note.document, canvas.notes);
  if ( p === null ) return;
  note.alpha = note._getTargetAlpha() * p;   // the core's own, fainter while dragged
  note.visible = note.isVisible && (p > 0.02);   // out of sight, it cannot be clicked either
}

function syncPlaceables() {
  for ( const tile of canvas.tiles?.placeables ?? [] ) if ( tile.document.flags[MODULE_ID]?.[TILE_FLAG] ) syncTile(tile);
  for ( const note of canvas.notes?.placeables ?? [] ) if ( note.document.flags[MODULE_ID]?.[TILE_FLAG] ) syncNote(note);
}

/** The core does not redraw for a flag alone; and a tile opened, closed or moved changes what the players see within. */
function onUpdatePlaceable(doc, changed) {
  if ( (doc.documentName === "Tile") && (doc.parent === canvas.scene) ) setTimeout(syncPlaceables, 50);   // once redrawn
  if ( !foundry.utils.hasProperty(changed, `flags.${MODULE_ID}`) ) return;
  doc.object?.renderFlags.set({ refreshState: true, ...(doc.documentName === "Note" ? { refreshVisibility: true } : {}) });
}

/* ---------- Clouds (FXMaster) ---------- */

/** The cloud effects FXMaster plays on this scene (its own window, or its API, creates them). */
function cloudEffects() {
  const Clouds = CONFIG.fxmaster?.particleEffects?.clouds;
  const effects = canvas.particleeffects?.particleEffects;
  if ( !Clouds || !effects ) return [];
  return [...effects.values()].filter(fx => (fx instanceof Clouds) && !fx.destroyed);
}

function syncClouds() {
  const range = sceneConfig().clouds;
  if ( !isRange(range) ) return;
  const alpha = presence(zoom(), range);
  for ( const fx of cloudEffects() ) {
    if ( fx._fadeTicker ) continue;   // FXMaster is fading it in or out
    if ( fx.alpha !== alpha ) fx.alpha = alpha;
  }
}

/* ---------- Sounds ---------- */

/** @type {{far: Sound|null, near: Sound|null}} */
let sounds = { far: null, near: null };
/** Changes at each start or stop, so that a sound still loading knows it is no longer wanted. */
let soundRun = 0;

/** Volumes of both sounds: equal power, so the middle of the fade is not a dip. */
function soundVolumes() {
  const { sound = {} } = sceneConfig();
  const p = isRange(sound) ? presence(zoom(), sound) : 0;
  const volume = foundry.audio.AudioHelper.inputToVolume(sound.volume ?? 0.5);
  return { far: Math.cos(p * Math.PI / 2) * volume, near: Math.sin(p * Math.PI / 2) * volume };
}

function syncSounds() {
  if ( !sounds.far && !sounds.near ) return;
  const volumes = soundVolumes();
  for ( const side of ["far", "near"] ) {
    const gain = sounds[side]?.gain;
    if ( !gain ) continue;
    const now = sounds[side].context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(volumes[side], now, SOUND_EASE / 3);
  }
}

function stopSounds() {
  soundRun++;
  for ( const sound of Object.values(sounds) ) sound?.stop({ fade: 500 });
  sounds = { far: null, near: null };
}

async function startSounds() {
  stopSounds();
  const run = soundRun;
  const { sound } = sceneConfig();
  if ( !isRange(sound) || !(sound.far || sound.near) ) return;
  await game.audio.unlock;   // the browser wants a first click
  await Promise.all(["far", "near"].filter(side => sound[side]).map(async side => {
    try {
      const track = new foundry.audio.Sound(sound[side], { context: game.audio.environment });
      await track.load();
      if ( (run !== soundRun) || track.failed ) return;
      await track.play({ loop: true, volume: 0 });
      if ( run !== soundRun ) return track.stop();
      sounds[side] = track;
    }
    catch (error) { console.error(`${MODULE_ID} | map zoom: sound "${sound[side]}" cannot be played`, error); }
  }));
  if ( run === soundRun ) syncSounds();
}

/* ---------- Following the camera ---------- */

let lastZoom = null;
function onPan() {
  const scale = zoom();
  if ( scale === lastZoom ) return;
  lastZoom = scale;
  syncPlaceables();
  syncSounds();
}

/** The clouds are checked each frame: FXMaster rebuilds its effects and resets their alpha when it likes. */
let ticking = false;
function setTicker(on) {
  if ( on === ticking ) return;
  ticking = on;
  if ( on ) canvas.app.ticker.add(syncClouds);
  else canvas.app.ticker.remove(syncClouds);
}

function onReady() {
  lastZoom = null;
  onPan();
  setTicker(isRange(sceneConfig().clouds));
  startSounds();
}

/** The Keeper took the clouds out of the zoom's hands: back to full. */
function releaseClouds() {
  for ( const fx of cloudEffects() ) if ( !fx._fadeTicker ) fx.alpha = 1;
}

function onUpdateScene(scene, changed) {
  if ( !canvas.ready || (scene !== canvas.scene) || !foundry.utils.hasProperty(changed, `flags.${MODULE_ID}.${SCENE_FLAG}`) ) return;
  const clouds = isRange(sceneConfig().clouds);
  setTicker(clouds);
  if ( !clouds ) releaseClouds();
  startSounds();
}

/* ---------- The Keeper's fields, in Foundry's own windows ---------- */

const numberInput = (name, value, label) => `<label>${escape(t(label))}</label>
  <input type="number" name="${name}" value="${positive(value) ? value : ""}" min="0.01" max="20" step="any" placeholder="—">
  <button type="button" class="icon fa-solid fa-crosshairs" data-dasc-zoom="${name}" data-tooltip="${escape(t("Zoom.Current"))}" aria-label="${escape(t("Zoom.Current"))}"></button>`;

function rangeRow(label, path, range, hint, toLabel = "Zoom.To") {
  return `<div class="form-group slim"><label>${escape(t(label))}</label>
    <div class="form-fields">${numberInput(`${path}.from`, range?.from, "Zoom.From")}${numberInput(`${path}.to`, range?.to, toLabel)}</div>
    <p class="hint">${escape(t(hint))}</p></div>`;
}

/** Add the fieldset once, and let each target button fill its field with the zoom of the moment. */
function addFields(root, selector, html) {
  const pane = root?.querySelector?.(selector);
  if ( !pane || pane.querySelector(".dasc-zoom") ) return;
  const box = document.createElement("fieldset");
  box.className = "dasc-zoom";
  box.innerHTML = html;
  for ( const button of box.querySelectorAll("[data-dasc-zoom]") ) {
    button.addEventListener("click", () => {
      const input = box.querySelector(`[name="${button.dataset.dascZoom}"]`);
      input.value = zoom().toFixed(2);
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  pane.append(box);
}

function placeableRows(doc) {
  const path = `flags.${MODULE_ID}.${TILE_FLAG}`;
  const flag = doc.getFlag(MODULE_ID, TILE_FLAG);
  return `<legend>${escape(t("Zoom.Tile"))}</legend>
    ${rangeRow("Zoom.Appears", path, flag, "Zoom.AppearsHint")}
    ${rangeRow("Zoom.Leaves", `${path}.out`, flag?.out, "Zoom.LeavesHint", "Zoom.Gone")}`;
}

function checkRow(label, key, checked, hint) {
  return `<div class="form-group"><label>${escape(t(label))}</label><div class="form-fields">
      <input type="checkbox" name="flags.${MODULE_ID}.${TILE_FLAG}.${key}" ${checked ? "checked" : ""}></div>
      <p class="hint">${escape(t(hint))}</p></div>`;
}

function onTileConfig(app, element) {
  addFields(element, '.tab[data-tab="appearance"]', placeableRows(app.document)
    + `<p class="hint">${escape(t("Zoom.ClosedHint"))}</p>`);
}

function onNoteConfig(app, element) {
  addFields(element, ".form-body", placeableRows(app.document)
    + checkRow("Zoom.Fixed", "fixed", app.document.getFlag(MODULE_ID, TILE_FLAG)?.fixed, "Zoom.FixedHint"));
}

function onSceneConfig(app, element) {
  const path = `flags.${MODULE_ID}.${SCENE_FLAG}`;
  const { clouds, sound } = app.document.getFlag(MODULE_ID, SCENE_FLAG) ?? {};
  const file = side => `<div class="form-group"><label>${escape(t(`Zoom.Sound.${side}`))}</label><div class="form-fields">
    <file-picker name="${path}.sound.${side}" type="audio" value="${escape(sound?.[side])}"></file-picker></div></div>`;
  addFields(element, '.tab[data-tab="misc"]', `<legend>${escape(t("Zoom.Scene"))}</legend>
    ${rangeRow("Zoom.Clouds", `${path}.clouds`, clouds, "Zoom.CloudsHint")}
    ${file("far")}${file("near")}
    ${rangeRow("Zoom.Sound.Range", `${path}.sound`, sound, "Zoom.Sound.RangeHint")}
    <div class="form-group"><label>${escape(t("Zoom.Sound.Volume"))}</label><div class="form-fields">
      <range-picker name="${path}.sound.volume" value="${sound?.volume ?? 0.5}" min="0" max="1" step="0.05"></range-picker></div></div>`);
}

/* ---------- Wiring ---------- */

export function registerMapZoom() {
  Hooks.on("canvasReady", onReady);
  Hooks.on("canvasPan", onPan);
  Hooks.on("canvasTearDown", () => { setTicker(false); stopSounds(); });
  Hooks.on("refreshTile", syncTile);
  Hooks.on("refreshNote", syncNote);
  Hooks.on("updateTile", onUpdatePlaceable);
  Hooks.on("updateNote", onUpdatePlaceable);
  for ( const hook of ["createTile", "deleteTile"] ) Hooks.on(hook, () => setTimeout(syncPlaceables, 50));
  Hooks.on("activateCanvasLayer", syncPlaceables);
  Hooks.on("updateScene", onUpdateScene);
  Hooks.on("renderTileConfig", onTileConfig);
  Hooks.on("renderNoteConfig", onNoteConfig);
  Hooks.on("renderSceneConfig", onSceneConfig);
}
