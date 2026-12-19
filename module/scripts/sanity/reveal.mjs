// Full-screen card on a player's screen (ported from the GM Companion's reveal, CoC7 look only).
// Transport: the module socket; the Keeper's client emits, each player's client keeps only what is addressed to it.
// Texts are enriched on the player's own client, so a sanity link in the card is clicked by the player who sees it.
import { MODULE_ID, escape, t } from "../constants.mjs";

const SOCKET = `module.${MODULE_ID}`;
const ROOT_ID = "dasc-reveal";

/** The character a user plays: the assigned one, else a character actor they own. */
export function playerCharacter(user) {
  if ( user.character ) return user.character;
  return game.actors.find(a => (a.type === "character") && a.testUserPermission(user, "OWNER")) ?? null;
}

/** Connected players (non-Keeper users) with their investigator. */
export function connectedPlayers() {
  return game.users.filter(u => u.active && !u.isGM).map(user => {
    const actor = playerCharacter(user);
    return { id: user.id, name: user.name, actor, label: actor?.name ?? user.name,
      img: actor?.img ?? user.avatar ?? "icons/svg/mystery-man.svg" };
  }).sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Show a card on chosen players' screens (Keeper only).
 * @param {{userIds: string[], title?: string, html?: string, kind?: string, shake?: boolean}} reveal
 */
export function sendReveal({ userIds, title = "", html = "", kind = "", shake = false }) {
  if ( !game.user.isGM || !userIds?.length ) return;
  const reveal = { id: foundry.utils.randomID(), title, html, kind, shake };
  game.socket.emit(SOCKET, { action: "reveal", userIds, reveal });
}

export function registerRevealSocket() {
  game.socket.on(SOCKET, data => {
    if ( (data?.action === "reveal") && data.userIds?.includes(game.user.id) ) showReveal(data.reveal);
  });
}

/**
 * A `@coc7.sanloss` link never rolls by itself: it posts a sanity check card with a « Sanity check » button
 * (the system's flow). From a full-screen card the player expects the click to roll, so the next sanity card this
 * user creates within 30 s gets its own button pressed for them. The system keeps every rule.
 */
function armSanAutoRoll() {
  const since = Date.now();
  const hookId = Hooks.on("createChatMessage", message => {
    if ( Date.now() - since > 30000 ) return Hooks.off("createChatMessage", hookId);
    if ( (message.author?.id !== game.user.id) || (message.flags?.CoC7?.load?.as !== "CoC7SanCheckCard") ) return;
    Hooks.off("createChatMessage", hookId);
    let tries = 0;
    const press = () => {
      const button = document.querySelector(`[data-message-id="${message.id}"] button[data-action="rollSanCheck"]`);
      if ( button ) return button.click();
      if ( ++tries < 40 ) setTimeout(press, 150);
    };
    setTimeout(press, 100);
  });
}

let escHandler = null;

function hideReveal() {
  const el = document.getElementById(ROOT_ID);
  if ( escHandler ) document.removeEventListener("keydown", escHandler, true);
  escHandler = null;
  if ( !el ) return;
  el.classList.remove("is-open");
  setTimeout(() => el.remove(), 250);
}

/**
 * The Keeper's effects for a kind of card (world settings, readable on every client): looping video behind the
 * card, sound played once, its volume, screen shake.
 * @param {string} kind  "san", "crisis" or "hallucination"
 */
export function effectsFor(kind) {
  const key = { san: "San", crisis: "Crisis", hallucination: "Hallucination" }[kind];
  if ( !key ) return { overlay: "", sound: "", volume: 0.8, shake: false };
  const read = (name, fallback) => { try { return game.settings.get(MODULE_ID, `fx${key}${name}`); } catch { return fallback; } };
  return { overlay: read("Overlay", ""), sound: read("Sound", ""), volume: Number(read("Volume", 0.8)), shake: !!read("Shake", false) };
}

/** Build and show the card on this client. */
export async function showReveal({ title = "", html = "", kind = "", shake = false } = {}) {
  document.getElementById(ROOT_ID)?.remove();
  const fx = effectsFor(kind);
  shake = shake || fx.shake;
  const TextEditor = foundry.applications.ux.TextEditor.implementation;
  const text = html ? await TextEditor.enrichHTML(html, { secrets: false }) : "";
  const el = document.createElement("div");
  el.id = ROOT_ID;
  el.className = `dasc-reveal${kind ? ` dasc-reveal--${kind}` : ""}`;
  el.innerHTML = `
    ${fx.overlay ? `<video class="dasc-reveal-overlay" src="${escape(fx.overlay)}" autoplay loop muted playsinline></video>` : ""}
    <div class="dasc-reveal-card" role="dialog" aria-modal="true">
      <button type="button" class="dasc-reveal-close" aria-label="${escape(t("Reveal.Close"))}"><i class="fa-solid fa-xmark"></i></button>
      ${title ? `<h2 class="dasc-reveal-title">${escape(title)}</h2>` : ""}
      ${text ? `<div class="dasc-reveal-text">${text}</div>` : ""}
      <p class="dasc-reveal-hint">${escape(t("Reveal.Hint"))}</p>
    </div>`;
  el.addEventListener("click", event => {
    if ( (event.target === el) || event.target.closest(".dasc-reveal-close") ) hideReveal();
  });
  // Capture phase, before the system's own link listener (which still does its job): a roll link opens a card
  // that would sit under this overlay, so the overlay closes as the link is clicked.
  el.addEventListener("click", event => {
    const link = event.target.closest("a.coc7-link, a.inline-roll, a[data-check]");
    if ( !link ) return;
    if ( link.matches('a.coc7-link[data-check="sanloss"]') ) armSanAutoRoll();
    hideReveal();
  }, true);
  escHandler = event => {
    if ( event.key !== "Escape" ) return;
    event.stopPropagation();
    event.preventDefault();
    hideReveal();
  };
  document.addEventListener("keydown", escHandler, true);
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add("is-open"));
  if ( fx.sound ) {
    try { foundry.audio.AudioHelper.play({ src: fx.sound, volume: fx.volume, loop: false }, false); }
    catch (error) { console.warn(`${MODULE_ID} | sound not played`, error); }
  }
  if ( shake ) {
    document.body.classList.remove("dasc-shake");
    void document.body.offsetWidth;
    document.body.classList.add("dasc-shake");
    setTimeout(() => document.body.classList.remove("dasc-shake"), 900);
  }
}
