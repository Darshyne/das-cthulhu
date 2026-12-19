// Right-click on the map: "Go here", with a path that walks around walls. Right-click on another token: attack
// with what is held. The Keeper's right-click on any token opens their own menu (token-menu.mjs). A right-drag still
// pans the map, and a player's right-click on their own token keeps Foundry's token HUD.
import { MODULE_ID, setting, t } from "../constants.mjs";
import { hudActor, tokenOf } from "../data/actor.mjs";
import { handsOf, kindOf } from "../data/hands.mjs";
import { attack, firingModes } from "../data/combat.mjs";
import { aimBeam, hasBeam } from "../data/lights.mjs";
import { openMenu } from "../ui/menu.mjs";
import { keeperEntries, keeperMenuWanted } from "../ui/token-menu.mjs";
import { findPath, turningPoints } from "./pathfind.mjs";

const CLICK_SLOP = 6;     // pixels the pointer may travel and still be a click
const CLICK_TIME = 450;   // milliseconds

let down = null;
let preview = null;
let anchor = null;

const isSquare = () => canvas.grid?.type === CONST.GRID_TYPES.SQUARE;
const centreOf = cell => canvas.grid.getCenterPoint(cell);

/** Top-left position of the token's document when its centre stands on this point. */
function documentPosition(token, centre) {
  const { width, height } = token.document.getSize();
  return { x: Math.round(centre.x - (width / 2)), y: Math.round(centre.y - (height / 2)) };
}

/** A step is open when no wall stands between the two cell centres; a diagonal must not cut a corner. */
function stepper(token) {
  const open = (a, b) => !token.checkCollision(centreOf(b), { origin: centreOf(a), type: "move", mode: "any" });
  return (from, to) => {
    if ( !open(from, to) ) return false;
    if ( (from.i === to.i) || (from.j === to.j) ) return true;
    return open(from, { i: to.i, j: from.j }) && open(from, { i: from.i, j: to.j });
  };
}

/** The centres to walk through, start excluded, or null when there is no way. */
function pathTo(token, point) {
  if ( !isSquare() ) {
    const blocked = token.checkCollision(point, { origin: token.center, type: "move", mode: "any" });
    return blocked ? null : [point];
  }
  const start = canvas.grid.getOffset(token.center);
  const goal = canvas.grid.getOffset(point);
  const cells = findPath({ start, goal, canStep: stepper(token) });
  return cells ? turningPoints(cells).slice(1).map(centreOf) : null;
}

function clearPreview() {
  preview?.destroy();
  preview = null;
  anchor?.remove();
  anchor = null;
}

function drawPreview(token, centres) {
  preview = canvas.interface.addChild(new PIXI.Graphics());
  preview.eventMode = "none";
  preview.lineStyle({ width: 3, color: 0xd9d4c1, alpha: 0.75 });
  preview.moveTo(token.center.x, token.center.y);
  for ( const centre of centres ) preview.lineTo(centre.x, centre.y);
  const end = centres.at(-1);
  preview.beginFill(0xd9d4c1, 0.85).drawCircle(end.x, end.y, 6).endFill();
}

async function walk(token, centres) {
  const waypoints = centres.map(centre => ({ ...documentPosition(token, centre), snapped: isSquare() }));
  try { await token.document.move(waypoints); }
  catch (error) { console.error(`${MODULE_ID} | move failed`, error); }
}

/** An invisible element under the pointer, for the menu to hang on. */
function anchorAt(event) {
  anchor = document.createElement("div");
  Object.assign(anchor.style, { position: "fixed", left: `${event.clientX}px`, top: `${event.clientY}px`, width: "1px", height: "1px" });
  document.body.append(anchor);
  return anchor;
}

/** Attack entries against another token. Weapons held come first; with empty hands, every weapon of the sheet. */
function attackEntries(actor, hovered) {
  let weapons = Object.values(handsOf(actor)).filter(item => kindOf(item) === "weapon");
  if ( !weapons.length ) weapons = actor.items.filter(item => item.type === "weapon").slice(0, 8);
  const entries = [];
  for ( const item of weapons ) {
    const modes = firingModes(item);
    if ( modes.length < 2 ) {
      entries.push({ label: t("Menu.AttackWith", { name: item.name }), img: item.img, callback: () => attack(actor, item, hovered, modes[0]?.id) });
      continue;
    }
    entries.push({ heading: true, label: item.name });
    for ( const mode of modes ) entries.push({ label: mode.label, img: item.img, callback: () => attack(actor, item, hovered, mode.id) });
  }
  return entries;
}

function onRightClick(event, { actor, token }) {
  clearPreview();
  const actorReady = !!actor && !!token?.isOwner && !token.destroyed;
  const point = canvas.mousePosition;
  const hovered = canvas.tokens.hover;

  if ( hovered ) {
    // The Keeper's right-click opens their menu (Foundry's HUD is held back, token-menu.mjs); Shift keeps the HUD.
    if ( keeperMenuWanted(event) ) {
      const attacks = (actorReady && (hovered !== token) && setting("attackMenu")) ? attackEntries(actor, hovered) : [];
      return openMenu(anchorAt(event), [...attacks, ...keeperEntries(hovered)], { title: hovered.document.name, onClose: clearPreview });
    }
    // Another token: attack it.
    if ( !actorReady || (hovered === token) || !setting("attackMenu") ) return;
    if ( hovered.isOwner && !game.user.isGM ) return;
    const entries = attackEntries(actor, hovered);
    if ( !entries.length ) return;
    // Foundry gives a Keeper (or an owner) the right-clicked token and its HUD: hand the attacker back.
    setTimeout(() => {
      if ( hovered.hasActiveHUD ) canvas.hud?.token?.close();
      if ( !token.destroyed && !token.controlled ) token.control({ releaseOthers: true });
    }, 60);
    return openMenu(anchorAt(event), entries, { title: t("Menu.AttackTarget", { name: hovered.document.name }), onClose: clearPreview });
  }

  if ( !actorReady || !setting("groundMenu") ) return;
  const entries = [];
  const centres = pathTo(token, point);
  if ( centres?.length ) {
    drawPreview(token, centres);
    entries.push({ label: t("Menu.GoHere"), icon: "fa-shoe-prints", callback: () => walk(token, centres) });
  }
  if ( hasBeam(token.document) ) entries.push({ label: t("Menu.LightHere"), icon: "fa-flashlight", callback: () => aimBeam(token.document, point) });
  if ( !entries.length ) return ui.notifications.info(t("Menu.NoPath"));
  openMenu(anchorAt(event), entries, { onClose: clearPreview });
}

export function registerGroundMenu() {
  const onBoard = event => event.target?.id === "board";
  document.addEventListener("pointerdown", event => {
    down = null;
    if ( (event.button !== 2) || !onBoard(event) || !canvas?.ready ) return;
    // Who acts is read now: Foundry's own right-click then takes control of the token under the pointer.
    const actor = hudActor();
    down = { x: event.clientX, y: event.clientY, at: performance.now(), actor, token: tokenOf(actor) };
  }, true);
  document.addEventListener("pointerup", event => {
    const start = down;
    down = null;
    if ( !start || (event.button !== 2) || !onBoard(event) ) return;
    if ( (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP) || ((performance.now() - start.at) > CLICK_TIME) ) return;
    try { onRightClick(event, start); }
    catch (error) { console.error(`${MODULE_ID} | ground menu failed`, error); }
  }, true);
}
