// Combat HUD: the order of action as a row of small round portraits. No figures; the system's tracker keeps them.
import { escape, setting, t } from "../constants.mjs";
import { hasGunReady } from "../data/combat.mjs";

let root = null;
let last = "";

function html() {
  const combat = game.combat;
  if ( !setting("combat") || !combat?.started ) return "";
  const turns = combat.turns.filter(c => game.user.isGM || (!c.hidden && c.visible !== false));
  if ( !turns.length ) return "";
  const current = combat.combatant?.id;
  const done = new Set(combat.turns.slice(0, Math.max(combat.turn ?? 0, 0)).map(c => c.id));
  const faces = turns.map(c => {
    const classes = ["who"];
    if ( c.id === current ) classes.push("now");
    if ( c.isDefeated ) classes.push("out");
    else if ( done.has(c.id) ) classes.push("done");
    if ( (c.token?.disposition ?? 0) < 0 ) classes.push("foe");
    const img = c.actor?.img ?? c.img;
    const ready = hasGunReady(c) ? `<span class="ready" data-tooltip="${escape(t("Combat.Ready"))}"><i class="fa-solid fa-gun"></i></span>` : "";
    return `<div class="${classes.join(" ")}" data-combatant="${c.id}" data-tooltip="${escape(c.name)}" style="background-image:url('${escape(img)}')">${ready}</div>`;
  }).join("");
  const mayEnd = game.user.isGM || combat.combatant?.isOwner;
  const next = mayEnd ? `<button type="button" class="next" data-action="next" data-tooltip="${escape(t("Combat.Next"))}"><i class="fa-solid fa-forward-step"></i></button>` : "";
  return faces + next;
}

function place() {
  const navigation = document.getElementById("scene-navigation")?.getBoundingClientRect();
  root.style.top = `${Math.round(Math.max(navigation?.bottom ?? 0, 0) + 12)}px`;
}

export function renderCombatHud() {
  if ( !root ) return;
  const next = html();
  if ( next !== last ) root.innerHTML = last = next;
  root.hidden = !next;
  place();
}

function onClick(event) {
  if ( event.target.closest('[data-action="next"]') ) return game.combat?.nextTurn();
  const combatant = game.combat?.combatants.get(event.target.closest("[data-combatant]")?.dataset.combatant);
  const token = combatant?.token?.object;
  if ( !token?.visible ) return;
  if ( combatant.isOwner ) token.control({ releaseOthers: true });
  canvas.animatePan({ x: token.center.x, y: token.center.y, duration: 400 });
}

export function mountCombatHud() {
  root = document.createElement("div");
  root.id = "dasc-combat";
  root.className = "dasc";
  root.hidden = true;
  root.addEventListener("click", onClick);
  document.body.append(root);
  window.addEventListener("resize", () => root && place());
}
