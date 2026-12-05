// Party HUD: one frame per investigator (portrait, wounds rising in red, name). Figures only appear on hover,
// and only to the character's owner and the Keeper. A player can ask to speak: a yellow hand shows on their frame.
import { MODULE_ID, escape, setting, t } from "../constants.mjs";
import { figuresOf, tokenOf, woundsOf } from "../data/actor.mjs";
import { adjustVitals } from "./keeper-adjust.mjs";
import { FRAMES } from "../settings.mjs";

let root = null;
let last = "";

/**
 * The investigators: the character of every player, in the players' order, then every investigator who stands on
 * the scene with a linked token (a table where the players have no assigned character still gets its frames).
 */
function party() {
  const seen = new Set();
  const assigned = game.users.filter(user => !user.isGM && user.character).map(user => user.character);
  const present = (canvas?.scene?.tokens ?? []).filter(token => token.actorLink && (token.actor?.type === "character")).map(token => token.actor);
  return [...assigned, ...present].filter(actor => !seen.has(actor.id) && seen.add(actor.id));
}

function more(actor) {
  if ( !actor.isOwner ) return "";
  const figures = figuresOf(actor);
  const line = (key, label, text) => `<div class="line ${key}"><span>${escape(t(label))}</span><div class="bar"><b style="width:${Math.round(figures[key].share * 100)}%"></b></div><span>${text}</span></div>`;
  return `<div class="more">
    ${line("hp", "Party.HP", `${figures.hp.value} / ${figures.hp.max}`)}
    ${line("san", "Party.SAN", `${figures.san.value}`)}
    ${line("mp", "Party.MP", `${figures.mp.value} / ${figures.mp.max}`)}
  </div>`;
}

const SCALE = { min: 0.7, max: 1.8, step: 0.1 };

/** The players who ask to speak, by the id of their character. */
function raisedHands() {
  const raised = new Map();
  for ( const user of game.users ) {
    if ( user.character && user.getFlag?.(MODULE_ID, "raised") ) raised.set(user.character.id, user);
  }
  return raised;
}

function html() {
  if ( !setting("party") ) return "";
  const actors = party();
  if ( !actors.length ) return "";
  if ( setting("partyHidden") ) {
    return `<button type="button" class="toggle" data-action="show" data-tooltip="${escape(t("Party.Show"))}"><i class="fa-solid fa-chevron-left"></i></button>`;
  }
  const mine = game.user.character?.id;
  const raised = raisedHands();
  const canDrop = !!game.user.can?.("TOKEN_CREATE");
  const frame = FRAMES.includes(setting("partyFrame")) ? setting("partyFrame") : FRAMES[0];
  // The Keeper tries the frames from here; the choice is the whole table's.
  const style = game.user.isGM ? `<button type="button" class="tool" data-action="frame" data-tooltip="${escape(t("Party.Frame", { name: t(`Frame.${frame}`) }))}"><i class="fa-solid fa-border-top-left"></i></button>` : "";
  const member = actor => {
    const hand = raised.has(actor.id)
      ? `<button type="button" class="raised" data-action="lower" data-tooltip="${escape(t("Party.Raised", { name: actor.name }))}"><i class="fa-solid fa-hand"></i></button>` : "";
    return `<div class="member${actor.id === mine ? " mine" : ""}" data-actor="${actor.id}" ${canDrop ? 'draggable="true"' : ""}>
      <div class="frame f-${frame}"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><div class="pic" style="background-image:url('${escape(actor.img)}')"><div class="blood" style="height:${Math.round(woundsOf(actor) * 100)}%"></div></div></div>
      ${hand}
      <span class="name">${escape(actor.name)}</span>
      ${more(actor)}
    </div>`;
  };
  // Asking to speak is for a player whose investigator is in the frames.
  const ask = (mine && actors.some(actor => actor.id === mine))
    ? `<button type="button" class="tool ask${raised.has(mine) ? " on" : ""}" data-action="hand" data-tooltip="${escape(t(raised.has(mine) ? "Party.Lower" : "Party.Raise"))}"><i class="fa-solid fa-hand"></i></button>` : "";
  return `${actors.map(member).join("")}
    <div class="tools">${ask}${style}
      <button type="button" class="tool" data-action="smaller" data-tooltip="${escape(t("Party.Smaller"))}"><i class="fa-solid fa-minus"></i></button>
      <button type="button" class="tool" data-action="bigger" data-tooltip="${escape(t("Party.Bigger"))}"><i class="fa-solid fa-plus"></i></button>
      <button type="button" class="tool" data-action="hide" data-tooltip="${escape(t("Party.Hide"))}"><i class="fa-solid fa-chevron-right"></i></button>
    </div>`;
}

/**
 * Stand along the sidebar, centred in height. (The left side is no safe place: Foundry's scene navigation grows
 * there, and frames placed under it ended up off the screen.)
 */
function place() {
  // The sidebar is two elements: its strip of tabs, and the drawer that slides out beside it.
  let edge = window.innerWidth;
  for ( const id of ["sidebar", "sidebar-content"] ) {
    const box = document.getElementById(id)?.getBoundingClientRect();
    if ( box && box.width && box.height ) edge = Math.min(edge, box.left);
  }
  watchSidebar();
  root.style.left = "auto";
  root.style.right = `${Math.round(Math.max(0, window.innerWidth - edge) + 14)}px`;
  root.style.setProperty("--dasc-party-scale", setting("partyScale"));
}

let watching = false;
/** Follow the drawer while it slides open or shut: the hook fires before the animation, and its size changes after. */
function watchSidebar() {
  if ( watching ) return;
  const parts = ["sidebar", "sidebar-content"].map(id => document.getElementById(id)).filter(Boolean);
  if ( !parts.length ) return;
  watching = true;
  const observer = new ResizeObserver(() => root && place());
  for ( const part of parts ) {
    observer.observe(part);
    part.addEventListener("transitionend", () => root && place());
  }
  Hooks.on("collapseSidebar", () => { for ( const delay of [60, 200, 400, 700] ) setTimeout(() => root && place(), delay); });
}

async function resize(direction) {
  const next = Math.round((setting("partyScale") + (direction * SCALE.step)) * 10) / 10;
  await game.settings.set(MODULE_ID, "partyScale", Math.min(SCALE.max, Math.max(SCALE.min, next)));
}

/** A player lowers their own hand; the Keeper lowers anyone's by clicking the hand on the frame. */
function lowerHand(actorId) {
  const user = raisedHands().get(actorId);
  if ( user && (user.isSelf || game.user.isGM) ) user.setFlag(MODULE_ID, "raised", false);
}

export function renderPartyHud() {
  if ( !root ) return;
  const next = html();
  if ( next !== last ) root.innerHTML = last = next;
  root.hidden = !next;
  place();
}

function onClick(event) {
  const action = event.target.closest("[data-action]")?.dataset.action;
  switch ( action ) {
    case "hide": case "show": return game.settings.set(MODULE_ID, "partyHidden", action === "hide");
    case "frame": return game.settings.set(MODULE_ID, "partyFrame", FRAMES[(FRAMES.indexOf(setting("partyFrame")) + 1) % FRAMES.length]);
    case "smaller": return resize(-1);
    case "bigger": return resize(1);
    case "hand": return game.user.setFlag(MODULE_ID, "raised", !game.user.getFlag(MODULE_ID, "raised"));
    case "lower": return lowerHand(event.target.closest("[data-actor]")?.dataset.actor);
  }
  const actor = game.actors.get(event.target.closest("[data-actor]")?.dataset.actor);
  if ( !actor ) return;
  // Click: go to the investigator's token (and take it when it is yours). Double click: the sheet.
  if ( event.detail >= 2 ) return actor.isOwner ? actor.sheet.render(true) : null;
  const token = tokenOf(actor);
  if ( !token ) return;
  if ( actor.isOwner ) token.control({ releaseOthers: true });
  if ( token.visible ) canvas.animatePan({ x: token.center.x, y: token.center.y, duration: 400 });
}

export function mountPartyHud() {
  root = document.createElement("aside");
  root.id = "dasc-party";
  root.className = "dasc";
  root.hidden = true;
  root.addEventListener("click", onClick);
  // Keeper: right-click on a frame sets hit points and sanity.
  root.addEventListener("contextmenu", event => {
    const actor = game.actors.get(event.target.closest("[data-actor]")?.dataset.actor);
    if ( !game.user.isGM || !actor ) return;
    event.preventDefault();
    adjustVitals(actor);
  });
  // Drag a portrait onto the map: Foundry drops the investigator's token there, as from the Actors tab.
  root.addEventListener("dragstart", event => {
    const actor = game.actors.get(event.target.closest?.("[data-actor]")?.dataset.actor);
    if ( !actor ) return;
    event.dataTransfer.setData("text/plain", JSON.stringify({ type: "Actor", uuid: actor.uuid }));
  });
  document.body.append(root);
  window.addEventListener("resize", () => root && place());
}
