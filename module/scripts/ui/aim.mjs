// Aiming reticle: a weapon used from the hands HUD without a target first asks for one on the map. One click picks the
// token and the attack leaves. With a firearm that can shoot several times, each further click on it is one more bullet and
// Enter fires: no time limit. A click on the empty map attacks without a target. Right-click or Escape gives up.
import { escape, setting, t } from "../constants.mjs";
import { tokenOf } from "../data/actor.mjs";
import { attack, attackNobody, bulletChoices, firingModes } from "../data/combat.mjs";

const DOUBLE_CLICK = 500;   // ms
const MAX_DOTS = 10;

let current = null;
let pointer = { x: 0, y: 0 };

/** The most bullets one click each can load: the multiple shots of the weapon, or one. */
function mostBullets(item) {
  if ( !firingModes(item).some(mode => mode.id === "multipleShots") ) return 1;
  return 1 + bulletChoices(item, "multipleShots").choices.length;
}

const others = token => canvas.tokens.placeables.filter(other => (other !== token) && other.visible);

/** The user aims at someone else than the attacker: nothing to ask. */
const hasTarget = token => [...game.user.targets].some(target => target !== token);

const pointAt = event => canvas.canvasCoordinatesFromClient({ x: event.clientX, y: event.clientY });

/** The token to shoot at under the pointer, the topmost first. */
function tokenAt(event, token) {
  const point = pointAt(event);
  return others(token).filter(other => other.bounds.contains(point.x, point.y))
    .sort((a, b) => (b.document.elevation - a.document.elevation) || (b.document.sort - a.document.sort))[0] ?? null;
}

/** Should this weapon ask for its target on the map? Not without a map to click on, nor with a target already set. */
export function needsAim(actor) {
  if ( !setting("aim") || !canvas?.ready ) return false;
  const token = tokenOf(actor);
  return !!token && !hasTarget(token) && (others(token).length > 0);
}

function draw() {
  const { element, bullets, most } = current;
  element.style.transform = `translate(${pointer.x}px, ${pointer.y}px)`;
  element.classList.toggle("ready", !!current.over);
  element.classList.toggle("picked", !!current.target);
  // One dot per bullet that can leave (only the loaded ones for a very long burst); no figures.
  const left = (most <= MAX_DOTS) ? most - bullets : 0;
  element.querySelector(".bullets").innerHTML = (most > 1) ? `<i class="on"></i>`.repeat(bullets) + "<i></i>".repeat(left) : "";
}

/** Close the reticle. Without a shot, the target picked meanwhile is let go. */
function close(shoot = false) {
  const aim = current;
  if ( !aim ) return;
  current = null;
  aim.element.remove();
  aim.listeners.abort();
  document.body.classList.remove("dasc-aiming");
  if ( !shoot ) return aim.target?.setTarget(false, { releaseOthers: false });
  fire(aim);
}

function fire({ actor, item, target, bullets, fast }) {
  if ( target.destroyed || !actor.items.has(item.id) ) return;
  const modes = firingModes(item).map(mode => mode.id);
  if ( bullets > 1 ) return attack(actor, item, target, "multipleShots", Array(bullets).fill(1));
  // For a single shot the system's card already stands at its last button: nothing to load.
  if ( modes.includes("singleShot") ) return attack(actor, item, target, "singleShot");
  target.setTarget(true, { releaseOthers: true });
  return actor.weaponCheck({ id: item.id }, fast);
}

function onPick(token) {
  const aim = current;
  // Another token: start again on that one.
  aim.bullets = (aim.target === token) ? Math.min(aim.bullets + 1, aim.most) : 1;
  aim.target = token;
  token.setTarget(true, { releaseOthers: true });
  if ( aim.most > 1 ) return draw();
  holdClicks();
  close(true);
}

/** The empty map: attack without a target. Once a bullet is aimed at someone, a slip of the hand must not lose it. */
function onNowhere() {
  const { actor, item, target } = current;
  if ( target ) return;
  holdClicks();
  close();
  if ( actor.items.has(item.id) ) attackNobody(actor, item);
}

const swallow = event => { event.preventDefault(); event.stopImmediatePropagation(); };

/** The second half of a double-click, once the attack has left, must not reach Foundry: it would select the target. */
function holdClicks() {
  const listeners = new AbortController();
  window.addEventListener("pointerdown", event => { if ( (event.button === 0) && (event.target?.id === "board") ) swallow(event); },
    { capture: true, signal: listeners.signal });
  setTimeout(() => listeners.abort(), DOUBLE_CLICK);
}

/**
 * Open the reticle for a weapon; the same weapon again closes it.
 * @param {boolean} [fast]  Skip the system's window, as a Shift + click on the weapon does.
 */
export function aimWith(actor, item, fast = false) {
  const again = current?.item === item;
  close();
  if ( again ) return;
  const element = document.createElement("div");
  element.className = "dasc-aim";
  const most = mostBullets(item);
  element.innerHTML = `<div class="ring"></div><div class="cross"></div>
    <div class="label">${escape(t("Aim.Target", { name: item.name }))}<div class="bullets"></div>${(most > 1) ? `<small>${escape(t("Aim.Bullets"))}</small>` : ""}<small class="free">${escape(t("Aim.Nobody"))}</small></div>`;
  document.body.append(element);
  // Enter must reach the reticle, not a chat message left unfinished.
  document.activeElement?.blur();
  document.body.classList.add("dasc-aiming");
  const listeners = new AbortController();
  const token = tokenOf(actor);
  current = { actor, item, token, fast, element, listeners, most, bullets: 0, target: null, over: null };
  const on = (type, handler) => window.addEventListener(type, handler, { capture: true, signal: listeners.signal });
  on("pointermove", event => {
    pointer = { x: event.clientX, y: event.clientY };
    current.over = (event.target?.id === "board") ? tokenAt(event, token) : null;
    draw();
  });
  on("pointerdown", event => {
    if ( event.target?.id !== "board" ) return;
    if ( event.button === 2 ) { swallow(event); return close(); }
    if ( event.button !== 0 ) return;
    // Foundry must not select the token, nor release the attacker's.
    swallow(event);
    pointer = { x: event.clientX, y: event.clientY };
    const picked = tokenAt(event, token);
    const { x, y } = pointAt(event);
    if ( picked ) onPick(picked);
    else if ( !token?.bounds.contains(x, y) ) onNowhere();
  });
  on("keydown", event => {
    if ( event.key === "Escape" ) { swallow(event); close(); }
    else if ( (event.key === "Enter") && current.target && !event.target.closest?.("input, textarea, [contenteditable='true']") ) {
      swallow(event);
      close(true);
    }
  });
  draw();
}

export function registerAim() {
  // Where the pointer stands when a reticle opens.
  window.addEventListener("pointerdown", event => { pointer = { x: event.clientX, y: event.clientY }; }, true);
  Hooks.on("canvasTearDown", () => close());
}
