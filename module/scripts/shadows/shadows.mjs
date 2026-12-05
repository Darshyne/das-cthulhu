// Token shadows on the canvas (ported from DAS · Shadows & Ambience, same author, MIT): a contact shadow under
// each token, and up to two shadows cast by the scene's lights. Rendering only, local to this client: no
// document is ever written.
//
// Shadows are PrimarySpriteMesh of the primary group, on the ground of the token's level, just under the
// tokens: above tiles of the same elevation, hidden by higher tiles, lit like the rest of the scene.
// Geometry is recomputed on events (refreshToken, lightingRefresh), never each frame; only the shadows of a
// flame are touched each frame, from their base geometry.
import { MODULE_ID, setting } from "../constants.mjs";
import { CAST, castShadowGeometry, contactShadowGeometry, flicker, lightIntensity, pickLights } from "./geometry.mjs";

/** Height of a light above its elevation, in grid squares. */
const LIGHT_HEIGHT = 2.4;
/** Statuses of the CoC7 system (and Foundry) that lay a creature on the ground: no shadow then. */
const DOWN = ["dead", "dying", "unconscious", "prone"];

const SIZE = 128;
let texture = null;
/** One black disc with a soft edge, shared by every shadow; each shadow is a mesh stretched over it. */
function shadowTexture() {
  if ( texture && !texture.baseTexture?.destroyed ) return texture;
  const el = document.createElement("canvas");
  el.width = el.height = SIZE;
  const ctx = el.getContext("2d");
  const r = SIZE / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.65, "rgba(0,0,0,0.95)");
  g.addColorStop(0.88, "rgba(0,0,0,0.5)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  return (texture = PIXI.Texture.from(el));
}

const sortLayer = offset => foundry.canvas.groups.PrimaryCanvasGroup.SORT_LAYERS.TOKENS - offset;

/** Ground of the token's level (V14 scene levels), 0 without levels. */
function groundOf(doc) {
  const bottom = doc.parent?.levels?.get(doc.level)?.elevation?.bottom;
  return Number.isFinite(bottom) ? bottom : 0;
}

function isDown(token) {
  const statuses = token.actor?.statuses;
  if ( token.combatant?.isDefeated ) return true;
  return !!statuses && DOWN.some(id => statuses.has(id));
}

function newMesh(name) {
  const { PrimarySpriteMesh } = foundry.canvas.primary;
  const mesh = canvas.primary.addChild(new PrimarySpriteMesh({ name, texture: shadowTexture() }));
  mesh.anchor.set(0.5, 0.5);
  mesh.eventMode = "none";
  return mesh;
}

/* ---------- Contact shadow ---------- */

/** @type {WeakMap<Token, PrimarySpriteMesh>} */
const contacts = new WeakMap();

function removeContact(token) {
  const shadow = contacts.get(token);
  if ( !shadow ) return;
  contacts.delete(token);
  if ( !shadow.destroyed ) shadow.destroy();
}

function syncContact(token) {
  const mesh = token.mesh;
  if ( !mesh || mesh.destroyed || !setting("contactShadows") || isDown(token) ) return removeContact(token);
  let shadow = contacts.get(token);
  if ( !shadow || shadow.destroyed ) contacts.set(token, shadow = newMesh(`${MODULE_ID}.contact.${token.objectId}`));
  const geom = contactShadowGeometry(token.document.getSize());
  const { x, y } = token.center;
  shadow.position.set(x, y + geom.offsetY);
  shadow.width = geom.width;
  shadow.height = geom.height;
  shadow.elevation = groundOf(token.document);
  shadow.sortLayer = sortLayer(1);
  shadow.sort = mesh.sort;
  shadow.alpha = Math.min(1, geom.alpha * setting("shadowStrength") * token.alpha * token.document.alpha);
  shadow.visible = mesh.visible;
}

/* ---------- Cast shadows ---------- */

/** @type {WeakMap<Token, PrimarySpriteMesh[]>} */
const pools = new WeakMap();
/** Shadows of a flame, with their base geometry. @type {Map<PrimarySpriteMesh, object>} */
const flickering = new Map();
let tickerAdded = false;

const pulseOf = source => source.layers?.illumination?.shader?.uniforms?.brightnessPulse;

/** Does this light waver? Only flame-like animations touch `brightnessPulse`. */
function flickers(source) {
  if ( !source.isAnimated ) return false;
  const { animateFlickering, animateTorch } = foundry.canvas.sources.PointLightSource.prototype;
  const animation = CONFIG.Canvas.lightAnimations[source.data.animation?.type]?.animation;
  return ((animation === animateFlickering) || (animation === animateTorch)) && Number.isFinite(pulseOf(source));
}

function tick() {
  for ( const [shadow, base] of flickering ) {
    if ( shadow.destroyed || base.source.destroyed ) { flickering.delete(shadow); continue; }
    if ( !shadow.visible ) continue;
    const f = flicker(pulseOf(base.source), CAST.flicker);
    const length = base.length * f.length;
    const push = (length - base.length) / 2;   // the shadow grows outwards
    shadow.position.set(base.x + (Math.cos(base.rotation) * push), base.y + (Math.sin(base.rotation) * push));
    shadow.rotation = base.rotation + f.rotation;
    shadow.width = length;
    shadow.alpha = base.alpha * f.alpha;
  }
}

/** Lights that reach the token: not the global light, not its own; walls are respected by `testPoint`. */
function candidateLights(token) {
  const { GlobalLightSource } = foundry.canvas.sources;
  const { x, y } = token.center;
  const point = { x, y, elevation: token.document.elevation };
  const found = [];
  for ( const source of canvas.effects.lightSources ) {
    if ( (source instanceof GlobalLightSource) || !source.active || (source.object === token) ) continue;
    const intensity = lightIntensity(Math.hypot(x - source.data.x, y - source.data.y), source.data.bright, source.data.dim);
    if ( (intensity <= 0.05) || !source.testPoint(point) ) continue;
    found.push({ source, intensity });
  }
  return found;
}

function removeCast(token) {
  const pool = pools.get(token);
  if ( !pool ) return;
  pools.delete(token);
  for ( const shadow of pool ) {
    if ( !shadow ) continue;
    flickering.delete(shadow);
    if ( !shadow.destroyed ) shadow.destroy();
  }
}

function syncCast(token) {
  const mesh = token.mesh;
  if ( token.destroyed || !mesh || mesh.destroyed || !setting("castShadows") || isDown(token) ) return removeCast(token);
  const pool = pools.get(token) ?? [];
  pools.set(token, pool);

  const picks = mesh.visible ? pickLights(candidateLights(token)) : [];
  const grid = { distance: canvas.grid.distance, size: canvas.grid.size };
  const { width, height } = token.document.getSize();
  const ground = groundOf(token.document);
  const { x, y } = token.center;
  const shape = {
    x, y, footprint: Math.min(width, height),
    height: (token.document.depth || 1) * grid.distance,
    elevation: token.document.elevation - ground
  };
  const strength = CAST.intensity * setting("shadowStrength") * token.alpha * token.document.alpha;

  let used = 0;
  for ( const { source, intensity } of picks ) {
    const geom = castShadowGeometry({ token: shape, grid, light: {
      x: source.data.x, y: source.data.y,
      height: Math.max(0, source.data.elevation - ground) + (LIGHT_HEIGHT * grid.distance)
    } });
    if ( !geom ) continue;
    let shadow = pool[used];
    if ( !shadow || shadow.destroyed ) shadow = pool[used] = newMesh(`${MODULE_ID}.cast.${used}.${token.objectId}`);
    const alpha = Math.min(1, strength * intensity * geom.fade);
    shadow.position.set(geom.x, geom.y);
    shadow.rotation = geom.rotation;
    shadow.width = geom.length;   // the texture's x axis runs along the shadow
    shadow.height = geom.width;
    shadow.elevation = ground;
    shadow.sortLayer = sortLayer(2);
    shadow.sort = mesh.sort;
    shadow.alpha = alpha;
    shadow.visible = true;
    if ( flickers(source) ) {
      flickering.set(shadow, { source, x: geom.x, y: geom.y, length: geom.length, rotation: geom.rotation, alpha });
      if ( !tickerAdded ) { canvas.app.ticker.add(tick); tickerAdded = true; }
    }
    else flickering.delete(shadow);
    used++;
  }
  for ( let i = used; i < pool.length; i++ ) {
    const shadow = pool[i];
    if ( !shadow || shadow.destroyed ) continue;
    shadow.visible = false;
    flickering.delete(shadow);
  }
}

/* ---------- Wiring ---------- */

function syncToken(token) {
  try { syncContact(token); syncCast(token); }
  catch (error) { console.error(`${MODULE_ID} | shadow sync failed`, error); }
}

export function refreshAllShadows() {
  if ( !canvas?.ready ) return;
  for ( const token of canvas.tokens.placeables ) syncToken(token);
}

export function registerShadows() {
  Hooks.on("drawToken", syncToken);
  Hooks.on("refreshToken", syncToken);
  Hooks.on("destroyToken", token => { removeContact(token); removeCast(token); });
  // A light moved, changed or went out: every cast shadow changes.
  Hooks.on("lightingRefresh", refreshAllShadows);
  // Fallen or back on its feet: the shadow goes or returns.
  const onStatus = effect => { const actor = effect?.parent; for ( const token of actor?.getActiveTokens?.() ?? [] ) syncToken(token); };
  for ( const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"] ) Hooks.on(hook, onStatus);
  Hooks.on("updateCombatant", combatant => { const token = combatant.token?.object; if ( token ) syncToken(token); });
}
