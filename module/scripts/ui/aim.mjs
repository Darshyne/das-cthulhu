// Aiming reticle: a weapon used from the hands HUD without a target first asks for one on the map. A short
// click picks the token; with a firearm that can shoot several times, each further one is one more bullet. Holding the button
// fills a circle around the reticle, and the attack leaves once it is full: at the token, or without a target on the empty
// map. Enter validates too. A short right click takes a bullet back; held, it fills the circle and gives up, as Escape does
// at once. Rules: docs/SPEC-ARMES.md §3 and §5.
import { escape, setting, t } from "../constants.mjs";
import { tokenOf } from "../data/actor.mjs";
import { attack, attackNobody, bulletChoices, firingModes } from "../data/combat.mjs";

const CLICK = 200;   // ms: the button released sooner is a click; held longer, the circle starts to fill
const FILL = 600;    // ms: from the empty circle to the full one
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

/**
 * What the attack would aim at under the pointer: the topmost token, null for the empty map, undefined on the attacker.
 * @param {{clientX: number, clientY: number}} event
 */
function aimedAt(event, token) {
  const { x, y } = pointAt(event);
  const [top] = others(token).filter(other => other.bounds.contains(x, y))
    .sort((a, b) => (b.document.elevation - a.document.elevation) || (b.document.sort - a.document.sort));
  return top ?? (token?.bounds.contains(x, y) ? undefined : null);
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
  letGo();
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
  draw();
}

/** A short right click: one bullet less. With the last one, the target is let go. */
function takeBack() {
  const aim = current;
  if ( !aim.target ) return;
  aim.bullets--;
  if ( !aim.bullets ) {
    aim.target.setTarget(false, { releaseOthers: false });
    aim.target = null;
  }
  draw();
}

/**
 * A button goes down: the circle fills around the reticle, and `done` is called once it is full.
 * @param {Token|null} [at]  What the attack aims at, for the left button.
 */
function press(event, done, at) {
  letGo();
  const { button, timeStamp: since } = event;
  current.press = { button, at, since, timer: setTimeout(done, CLICK + FILL) };
  current.element.classList.add("holding");
  current.element.classList.toggle("quitting", button === 2);
}

/** The left button goes down: the attack leaves once the circle is full. */
function pressToAttack(event) {
  const at = aimedAt(event, current.token);
  // The attacker; or a slip of the hand beside the target, which must not lose the bullets already placed.
  if ( (at === undefined) || (!at && current.target) ) return;
  press(event, () => validate(at), at);
}

/** The circle empties: button released, pointer gone elsewhere, or second button pressed. */
function letGo() {
  clearTimeout(current?.press?.timer);
  if ( current ) current.press = null;
  current?.element.classList.remove("holding", "quitting");
}

/** The button goes up before the circle is full: only a short click counts, for one bullet more or less. */
function release(event) {
  const pressed = current.press;
  letGo();
  if ( !pressed || ((event.timeStamp - pressed.since) >= CLICK) ) return;
  if ( pressed.button === 2 ) takeBack();
  else if ( pressed.at ) onPick(pressed.at);
}

/** The circle is full. The token may have moved from under a still pointer meanwhile. */
function validate(at) {
  const aim = current, { actor, item } = aim;
  if ( aimedAt({ clientX: pointer.x, clientY: pointer.y }, aim.token) !== at ) return letGo();
  if ( at ) {
    if ( aim.target !== at ) onPick(at);
    return close(true);
  }
  close();
  if ( actor.items.has(item.id) ) attackNobody(actor, item);
}

const swallow = event => { event.preventDefault(); event.stopImmediatePropagation(); };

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
  element.style.setProperty("--dasc-click", `${CLICK}ms`);
  element.style.setProperty("--dasc-fill", `${FILL}ms`);
  element.innerHTML = `<div class="ring"></div><div class="cross"></div>
    <svg class="hold" viewBox="-50 -50 100 100"><circle r="45"/><circle r="45" pathLength="1"/></svg>
    <div class="label">${escape(t("Aim.Target", { name: item.name }))}<div class="bullets"></div><small>${escape(t((most > 1) ? "Aim.Bullets" : "Aim.Hold"))}</small><small class="free">${escape(t("Aim.Nobody"))}</small><small class="back">${escape(t((most > 1) ? "Aim.Less" : "Aim.Cancel"))}</small></div>`;
  document.body.append(element);
  // Enter must reach the reticle, not a chat message left unfinished.
  document.activeElement?.blur();
  document.body.classList.add("dasc-aiming");
  const listeners = new AbortController();
  const token = tokenOf(actor);
  current = { actor, item, token, fast, element, listeners, most, bullets: 0, target: null, over: null, press: null };
  const on = (type, handler) => window.addEventListener(type, handler, { capture: true, signal: listeners.signal });
  on("pointermove", event => {
    pointer = { x: event.clientX, y: event.clientY };
    // A second button pressed while the first is held comes as a move, not as a new press.
    if ( current.press && (event.buttons !== ((current.press.button === 2) ? 2 : 1)) ) { swallow(event); letGo(); }
    const at = (event.target?.id === "board") ? aimedAt(event, token) : undefined;
    current.over = at ?? null;
    if ( (current.press?.button === 0) && (current.press.at !== at) ) letGo();
    draw();
  });
  on("pointerdown", event => {
    if ( event.target?.id !== "board" ) return;
    if ( event.button === 2 ) { swallow(event); return press(event, () => close()); }
    if ( event.button !== 0 ) return;
    // Foundry must not select the token, nor release the attacker's.
    swallow(event);
    pointer = { x: event.clientX, y: event.clientY };
    pressToAttack(event);
  });
  on("pointerup", release);
  on("pointercancel", letGo);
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
