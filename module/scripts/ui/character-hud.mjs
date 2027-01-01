// Character HUD: round portrait (wounds inside, today's sanity around), one circle per hand, Spot Hidden and rolls.
// It only reads the actor and calls the system's own functions; every roll and card stays the system's.
import { MODULE_ID, SPOT_HIDDEN, escape, setting, t } from "../constants.mjs";
import { hudActor, sanityLeftOf, woundsOf } from "../data/actor.mjs";
import { HANDS, ammoOf, handsOf, hold, holdable, kindOf, stow } from "../data/hands.mjs";
import { lightOf, litItemId, toggleLight } from "../data/lights.mjs";
import { ICON_FOLDER, isStock } from "../data/icons.mjs";
import { gunReadyOf, pendingAttack, respond, setGunReady, systemSetting } from "../data/combat.mjs";
import { canAttackWith } from "../data/weapon-skill.mjs";
import { canPunch, fistsOf, isFists, readyFists } from "../data/fists.mjs";
import { aimWith, needsAim } from "./aim.mjs";
import { weaponEntries } from "./attack-entries.mjs";
import { closeOrphanMenu, openMenu } from "./menu.mjs";
import { adjustVitals } from "./keeper-adjust.mjs";

const RESPONSES = [
  ["dodge", "Combat.Dodge", "dodge"],
  ["setFightBack", "Combat.FightBack", "fight-back"],
  ["setManeuvers", "Combat.Maneuver", "maneuver"],
  ["setNoResponse", "Combat.NoResponse", "no-response"]
];
const MAX_PIPS = 10;

let root = null;
let last = "";

/* ---------- Rendering ---------- */

function handHtml(actor, hand, item, lit) {
  const side = t(hand === "left" ? "Hand.Left" : "Hand.Right");
  const kind = kindOf(item);
  if ( kind === "empty" ) {
    return `<button type="button" class="hand empty" data-hand="${hand}" data-tooltip="${escape(t("Hand.Empty", { hand: side }))}"><i class="fa-regular fa-hand"></i></button>`;
  }
  const ammo = ammoOf(item);
  // Nothing left to shoot: struck through, unless the table does not count its bullets.
  const dry = !!ammo && !ammo.loaded && !systemSetting("disregardAmmo");
  const tip = t(dry ? "Hand.Dry" : kind === "weapon" ? "Hand.Weapon" : kind === "light" ? "Hand.Light" : "Hand.Item", { name: item.name });
  const on = (kind === "light") && (lit === item.id);
  let pips = "";
  if ( ammo && (ammo.size <= MAX_PIPS) ) {
    pips = `<span class="pips">${Array.from({ length: ammo.size }, (_, i) => `<i class="${i < ammo.loaded ? "" : "spent"}"></i>`).join("")}</span>`;
  } else if ( ammo ) {
    pips = `<span class="pips bar"><b style="width:${Math.round((ammo.loaded / ammo.size) * 100)}%"></b></span>`;
  }
  const light = lightOf(item);
  // A light shows its own picture; a stock one says less than the pictogram of its kind.
  const face = (light && isStock(item.img)) ? `<i class="fa-solid ${light.icon}"></i>` : `<img src="${escape(item.img)}" alt="">`;
  // A firearm that is not out is shown greyed: the system's initiative only counts a gun that is ready.
  const lowered = (kind === "weapon") && item.system?.properties?.rngd && !gunReadyOf(actor);
  return `<button type="button" class="hand ${kind}${on ? " on" : ""}${lowered ? " lowered" : ""}${dry ? " dry" : ""}" data-hand="${hand}" data-tooltip="${escape(tip)}">${face}${pips}</button>`;
}

function html(actor) {
  if ( !actor ) return "";
  if ( setting("hudHidden") ) {
    return `<button type="button" class="stub" data-action="show" data-tooltip="${escape(t("Hud.Show"))}" style="background-image:url('${escape(actor.img)}')"></button>`;
  }
  const hands = handsOf(actor);
  const lit = litItemId(actor);
  const attack = pendingAttack(actor);
  const sanityLeft = sanityLeftOf(actor);
  const lost = 1 - sanityLeft;
  // Nothing under half the margin lost; then a faint shiver, a little stronger and more frequent as the ring empties.
  const shiver = setting("tremor") && (lost >= 0.5);
  const style = [
    `--wounds:${woundsOf(actor).toFixed(3)}`,
    `--san-left:${sanityLeft.toFixed(3)}`,
    `--amp:${shiver ? (0.5 + ((lost - 0.5) * 2)).toFixed(2) : 0}px`,
    `--tremor:${(26 - (lost * 14)).toFixed(1)}s`
  ].join(";");

  const responses = attack ? `<div class="acts" data-message="${attack.messageId}">
      <span class="from">${escape(t("Combat.Attacked", { attacker: attack.attacker, target: actor.name }))}</span>
      ${RESPONSES.map(([action, label, icon]) => `<button type="button" class="act${attack.choice === action ? " on" : ""}" data-response="${action}" data-tooltip="${escape(t(label))}"><i class="dasc-reaction ${icon}"></i></button>`).join("")}
    </div>` : "";

  return `${handHtml(actor, "left", hands.left, lit)}
    <div class="portrait" style="${style}">
      ${responses}
      <div class="ring-track"></div>
      <div class="ring" data-tooltip="${escape(t("Sanity.Today"))}"></div>
      <button type="button" class="face" data-action="sheet" data-tooltip="${escape(t("Portrait.Open", { name: actor.name }))}" style="background-image:url('${escape(actor.img)}')"><span class="blood"></span></button>
      <div class="glass"></div>
      <button type="button" class="sat spot" data-action="spot" data-tooltip="${escape(t("Spot"))}"><img src="${ICON_FOLDER}/gear/magnifier.webp" alt=""></button>
      <button type="button" class="sat roll" data-action="rolls" data-tooltip="${escape(t("Rolls.Title"))}"><img src="${ICON_FOLDER}/hud/die.webp" alt=""></button>
      <button type="button" class="hide" data-action="hide" data-tooltip="${escape(t("Hud.Hide"))}"><i class="fa-solid fa-chevron-down"></i></button>
    </div>
    ${handHtml(actor, "right", hands.right, lit)}`;
}

/** Sit just above Foundry's hotbar, whatever its size. */
function place() {
  const hotbar = document.getElementById("hotbar")?.getBoundingClientRect();
  const bottom = (hotbar && hotbar.height) ? (window.innerHeight - hotbar.top) + 14 : 18;
  root.style.bottom = `${Math.round(bottom)}px`;
  root.style.setProperty("--dasc-scale", setting("hudScale"));
}

export function renderCharacterHud() {
  if ( !root ) return;
  const next = html(hudActor());
  if ( next !== last ) { root.innerHTML = last = next; closeOrphanMenu(); }
  root.hidden = !next;
  place();
}

/* ---------- Actions ---------- */

/** Bare hands, always offered whatever a hand holds, unless it already holds them. */
function punchEntries(actor, held = null) {
  if ( isFists(held) || !(fistsOf(actor) || canPunch(actor)) ) return [];
  return [{ label: t("Menu.Punch"), icon: "fa-hand-fist", apart: true, callback: async event => attackWith(actor, await readyFists(actor), event) }];
}

function pickObject(actor, hand, anchor) {
  const objects = holdable(actor).map(item => ({ label: item.name, img: item.img, callback: () => hold(actor, hand, item) }));
  const search = objects.length > 8;
  if ( !objects.length ) objects.push({ heading: true, label: t("Hand.Nothing") });
  // An empty hand has no other menu than this one.
  const punch = handsOf(actor)[hand] ? [] : punchEntries(actor);
  if ( !punch.length ) return openMenu(anchor, objects, { title: t("Hand.Pick"), search });
  openMenu(anchor, [...punch, { heading: true, label: t("Hand.Pick") }, ...objects], { search });
}

/** Without a target, the reticle asks for one on the map first (aim.mjs). */
async function attackWith(actor, item, event) {
  if ( isFists(item) ) item = await readyFists(actor, item);
  if ( !canAttackWith(item) ) return;
  if ( needsAim(actor) ) return aimWith(actor, item, !!event?.shiftKey);
  return actor.weaponCheck({ id: item.id }, !!event?.shiftKey);
}

function useHand(actor, hand, anchor, event) {
  const item = handsOf(actor)[hand];
  switch ( kindOf(item) ) {
    case "empty": return pickObject(actor, hand, anchor);
    case "weapon": return attackWith(actor, item, event);
    case "light": return toggleLight(actor, item);
    default: return item.sheet.render(true);
  }
}

function handMenu(actor, hand, anchor) {
  const item = handsOf(actor)[hand];
  const kind = kindOf(item);
  if ( kind === "empty" ) return pickObject(actor, hand, anchor);
  const entries = [];
  if ( kind === "weapon" ) {
    // A firearm with a single target: the firing modes and the number of bullets, as on the map.
    const target = (game.user.targets.size === 1) ? game.user.targets.first() : null;
    if ( target && item.system.properties?.rngd ) entries.push(...weaponEntries(actor, item, target));
    else entries.push({ label: t("Menu.Attack"), icon: "fa-crosshairs", callback: event => attackWith(actor, item, event) });
    if ( ammoOf(item) ) entries.push({ label: t("Menu.Reload"), icon: "fa-rotate", callback: () => item.system.reload() });
    // Always offered for a firearm: the system's initiative counts a gun that is out.
    if ( item.system.properties?.rngd ) {
      const ready = gunReadyOf(actor);
      entries.push({ label: t(ready ? "Menu.Lower" : "Menu.Ready"), icon: "fa-gun", callback: () => setGunReady(actor, !ready) });
    }
  }
  entries.push(...punchEntries(actor, item));
  if ( kind === "light" ) {
    const lit = litItemId(actor) === item.id;
    entries.push({ label: t(lit ? "Menu.LightOff" : "Menu.LightOn"), icon: "fa-lightbulb", callback: () => toggleLight(actor, item) });
  }
  entries.push(
    { label: t("Menu.Sheet"), icon: "fa-file-lines", callback: () => item.sheet.render(true) },
    { label: t("Menu.Stow"), icon: "fa-box-archive", callback: () => { if ( item.system?.properties?.rngd && gunReadyOf(actor) ) setGunReady(actor, false); return stow(actor, hand); } },
    { label: t("Menu.Swap"), icon: "fa-right-left", callback: () => pickObject(actor, hand, anchor) }
  );
  openMenu(anchor, entries);
}

function rollMenu(actor, anchor) {
  const shift = event => !!event?.shiftKey;
  const entries = [];
  const characteristics = Object.keys(actor.system.characteristics ?? {});
  const sys = key => game.i18n.localize(`CoC7.${key}`);
  // The everyday rolls first, apart: Luck, Idea (INT), Know (EDU) and Sanity. Colours: those of the sheet's own blocks.
  if ( actor.system.attribs?.lck ) entries.push({ label: sys("Luck"), icon: "fa-clover", tone: "luck", callback: event => actor.attributeCheck("lck", shift(event)) });
  if ( characteristics.includes("int") ) entries.push({ label: sys("Idea"), icon: "fa-lightbulb", tone: "magic", callback: event => actor.characteristicCheck("int", shift(event)) });
  if ( characteristics.includes("edu") ) entries.push({ label: sys("Know"), icon: "fa-book-open", tone: "magic", callback: event => actor.characteristicCheck("edu", shift(event)) });
  if ( actor.system.attribs?.san ) entries.push({ label: t("Rolls.Sanity"), icon: "fa-brain", tone: "sanity", callback: event => actor.attributeCheck("san", shift(event)) });
  if ( characteristics.length ) entries.push({ heading: true, label: t("Rolls.Characteristics"), tone: "characteristic" });
  for ( const key of characteristics ) {
    const full = { str: "Strength", con: "Constitution", siz: "Size", dex: "Dexterity", app: "Appearance", int: "Intelligence", pow: "Power", edu: "Education" }[key];
    const label = full ? game.i18n.localize(`CHARAC.${full}`) : key.toUpperCase();
    entries.push({ label, icon: "fa-dice-d10", tone: "characteristic", callback: event => actor.characteristicCheck(key, shift(event)) });
  }
  const skills = actor.items.filter(item => item.type === "skill").sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
  if ( skills.length ) entries.push({ heading: true, label: t("Rolls.Skills") });
  for ( const skill of skills ) entries.push({ label: skill.name, icon: "fa-dice-d10", callback: event => actor.skillCheck(skill.uuid, shift(event)) });
  openMenu(anchor, entries, { title: t("Rolls.Title"), search: true });
}

function onClick(event) {
  const actor = hudActor();
  if ( !actor ) return;
  const response = event.target.closest("[data-response]");
  if ( response ) return respond(response.closest(".acts").dataset.message, response.dataset.response);
  const hand = event.target.closest("[data-hand]");
  if ( hand ) return useHand(actor, hand.dataset.hand, hand, event);
  const button = event.target.closest("[data-action]");
  switch ( button?.dataset.action ) {
    case "sheet": return actor.sheet.render(true);
    case "spot": return actor.skillCheck(SPOT_HIDDEN, event.shiftKey);
    case "rolls": return rollMenu(actor, button);
    case "hide": return game.settings.set(MODULE_ID, "hudHidden", true);
    case "show": return game.settings.set(MODULE_ID, "hudHidden", false);
  }
}

function onContextMenu(event) {
  const hand = event.target.closest("[data-hand]");
  const actor = hudActor();
  if ( hand ) {
    event.preventDefault();
    if ( actor ) handMenu(actor, hand.dataset.hand, hand);
    return;
  }
  // Keeper: right-click on the portrait sets hit points and sanity.
  if ( game.user.isGM && actor && event.target.closest(".portrait") ) {
    event.preventDefault();
    adjustVitals(actor);
  }
}

export function mountCharacterHud() {
  root = document.createElement("div");
  root.id = "dasc-character";
  root.className = "dasc";
  root.hidden = true;
  root.addEventListener("click", onClick);
  root.addEventListener("contextmenu", onContextMenu);
  document.body.append(root);
  window.addEventListener("resize", () => root && place());
  // Hands are listed for other modules and macros.
  return { HANDS };
}
