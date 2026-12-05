// Party HUD: one plain frame per investigator (portrait and name). Figures only appear on hover,
// and only to the character's owner and the Keeper.
import { MODULE_ID, escape, setting, t } from "../constants.mjs";
import { figuresOf, tokenOf } from "../data/actor.mjs";
import { adjustVitals } from "./keeper-adjust.mjs";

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

function html() {
  if ( !setting("party") ) return "";
  const actors = party();
  if ( !actors.length ) return "";
  if ( setting("partyHidden") ) {
    return `<button type="button" class="toggle" data-action="show" data-tooltip="${escape(t("Party.Show"))}"><i class="fa-solid fa-chevron-left"></i></button>`;
  }
  const mine = game.user.character?.id;
  return `${actors.map(actor => `<div class="member${actor.id === mine ? " mine" : ""}" data-actor="${actor.id}">
      <div class="frame"><div style="background-image:url('${escape(actor.img)}')"></div></div>
      <span class="name">${escape(actor.name)}</span>
      ${more(actor)}
    </div>`).join("")}
    <button type="button" class="toggle" data-action="hide" data-tooltip="${escape(t("Party.Hide"))}"><i class="fa-solid fa-chevron-right"></i></button>`;
}

/**
 * Stand at the top right of the map, along the sidebar. (The left side is no safe place: Foundry's scene
 * navigation grows there, and frames placed under it ended up off the screen.)
 */
function place() {
  const sidebar = document.getElementById("sidebar")?.getBoundingClientRect();
  const edge = (sidebar && sidebar.width) ? sidebar.left : window.innerWidth;
  root.style.left = "auto";
  root.style.right = `${Math.round(Math.max(0, window.innerWidth - edge) + 14)}px`;
  root.style.top = "14px";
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
  if ( action ) return game.settings.set(MODULE_ID, "partyHidden", action === "hide");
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
  document.body.append(root);
  window.addEventListener("resize", () => root && place());
}
