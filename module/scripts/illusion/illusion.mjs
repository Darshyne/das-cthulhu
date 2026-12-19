// Hallucinations on the map. Two token flags, set by the Keeper, read on every client while the token is prepared:
//   flags.das-cthulhu.seenBy   = [actorId…]  the token is hidden (core `hidden`), except for the players owning one of
//                                            these investigators: on their client only, it is prepared as not hidden.
//   flags.das-cthulhu.disguise = { name, img, for: [actorId…] }  for those players (every player but the token's own
//                                            owners when the list is empty), the token wears another name and image.
// Only the prepared (derived) values change, never the source: nothing is written, and with the module off a
// hallucination simply stays hidden from the players.
import { MODULE_ID, escape, t } from "../constants.mjs";
import { playerCharacter } from "../sanity/reveal.mjs";

const del = () => new foundry.data.operators.ForcedDeletion();
const flagsOf = doc => doc?.flags?.[MODULE_ID] ?? {};

/** Investigators of the players (connected or not), each once: { id, name, img, users }. */
export function investigators() {
  const byActor = new Map();
  for ( const user of game.users.filter(u => !u.isGM) ) {
    const actor = playerCharacter(user);
    if ( !actor ) continue;
    const entry = byActor.get(actor.id) ?? { id: actor.id, name: actor.name, img: actor.img, users: [] };
    entry.users.push(user);
    byActor.set(actor.id, entry);
  }
  return [...byActor.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Non-Keeper users owning a token's actor. */
export function playerOwners(tokenDoc) {
  const actor = tokenDoc?.actor;
  if ( !actor ) return [];
  return game.users.filter(u => !u.isGM && actor.testUserPermission(u, "OWNER"));
}

/** Players owning one of these investigators. */
export function usersOf(actorIds = []) {
  return game.users.filter(u => !u.isGM && actorIds.some(id => game.actors?.get(id)?.testUserPermission(u, "OWNER")));
}

/** Whether this client's user plays one of these investigators. */
function plays(actorIds) {
  return actorIds.some(id => game.actors?.get(id)?.isOwner);
}

/** Change the prepared values for this client's user. Called before the core preparation (which zeroes the alpha
 * of a hidden token for players). */
function applyIllusion(doc) {
  const user = game.user;
  if ( !user || user.isGM ) return;
  const { seenBy, disguise } = flagsOf(doc);
  if ( Array.isArray(seenBy) && seenBy.length && doc.hidden && plays(seenBy) ) doc.hidden = false;
  if ( disguise && (disguise.name || disguise.img) ) {
    const list = Array.isArray(disguise.for) ? disguise.for : [];
    const concerned = list.length ? plays(list) : !doc.actor?.isOwner;
    if ( !concerned ) return;
    if ( disguise.name ) doc.name = disguise.name;
    if ( disguise.img ) doc.texture.src = disguise.img;
  }
}

/** Prepare and redraw a token again after its flags changed. */
function refreshIllusion(doc) {
  try { doc.reset(); }
  catch (error) { console.warn(`${MODULE_ID} | token not prepared again`, error); }
  const token = doc.object;
  if ( !token || token.destroyed ) return;
  token.renderFlags.set({ redraw: true });
  canvas.perception.update({ refreshVision: true, refreshSounds: true, refreshOcclusion: true });
}

/** The Keeper's mark on a token carrying an illusion: a small violet eye-dot at its top right corner. */
function drawMark(token) {
  if ( !game.user.isGM ) return;
  const { seenBy, disguise } = flagsOf(token.document);
  const wanted = (seenBy?.length ? 1 : 0) + (disguise ? 2 : 0);
  let mark = token.dascIllusionMark;
  if ( mark?.destroyed ) mark = token.dascIllusionMark = null;
  if ( !wanted ) { mark?.destroy(); token.dascIllusionMark = null; return; }
  if ( !mark ) {
    mark = token.dascIllusionMark = token.addChild(new PIXI.Graphics());
    mark.eventMode = "none";
  }
  if ( mark.dascKind !== wanted || mark.dascWidth !== token.w ) {
    mark.clear();
    const r = Math.max(5, Math.round(token.w * 0.07));
    const draw = (x, color) => mark.lineStyle({ width: 2, color: 0x111111, alpha: 0.8 }).beginFill(color, 0.95).drawCircle(x, r + 2, r).endFill();
    let x = token.w - r - 2;
    if ( wanted & 1 ) { draw(x, 0x9b6bd6); x -= (r * 2) + 3; }
    if ( wanted & 2 ) draw(x, 0x5fa39a);
    mark.dascKind = wanted;
    mark.dascWidth = token.w;
  }
  mark.zIndex = 1000;
}

export function registerIllusions() {
  // Base class, so a system subclass calling super keeps it.
  const proto = foundry.documents.TokenDocument.prototype;
  const original = proto.prepareBaseData;
  proto.prepareBaseData = function(...args) {
    try { applyIllusion(this); }
    catch (error) { console.error(`${MODULE_ID} | illusion not applied`, error); }
    return original.apply(this, args);
  };
  Hooks.on("updateToken", (doc, changed) => {
    if ( JSON.stringify(changed.flags ?? {}).includes(MODULE_ID) ) refreshIllusion(doc);
  });
  Hooks.on("refreshToken", drawMark);
}

/* -------------------------------------------- */
/*  Keeper's actions                            */
/* -------------------------------------------- */

/** Show a token only to these investigators' players (and the Keeper). An empty list makes it a plain token again. */
export async function showOnlyTo(tokenDoc, actorIds) {
  if ( !game.user.isGM || !tokenDoc ) return;
  if ( !actorIds?.length ) return clearHallucination(tokenDoc, { reveal: true });
  await tokenDoc.update({ hidden: true, [`flags.${MODULE_ID}.seenBy`]: [...new Set(actorIds)] });
}

/** Stop the hallucination: hidden from everyone (default), or seen by everyone with `reveal`. */
export async function clearHallucination(tokenDoc, { reveal = false } = {}) {
  if ( !game.user.isGM || !tokenDoc ) return;
  await tokenDoc.update({ hidden: !reveal, [`flags.${MODULE_ID}.seenBy`]: del() });
}

/** Make a token look like another: name, image, for these investigators (empty: every player). */
export async function disguise(tokenDoc, { name = "", img = "", for: actorIds = [] } = {}) {
  if ( !game.user.isGM || !tokenDoc ) return;
  if ( !name && !img ) return removeDisguise(tokenDoc);
  await tokenDoc.update({ [`flags.${MODULE_ID}.disguise`]: { name, img, for: [...new Set(actorIds)] } });
}

export async function removeDisguise(tokenDoc) {
  if ( !game.user.isGM || !tokenDoc ) return;
  await tokenDoc.update({ [`flags.${MODULE_ID}.disguise`]: del() });
}

export const hallucinationOf = tokenDoc => flagsOf(tokenDoc).seenBy ?? null;
export const disguiseOf = tokenDoc => flagsOf(tokenDoc).disguise ?? null;

/* -------------------------------------------- */
/*  Keeper's dialogs                            */
/* -------------------------------------------- */

/** Checkboxes of the investigators, `checked` ticked. */
export function investigatorPicks(checked = [], name = "a") {
  const list = investigators();
  if ( !list.length ) return `<p class="hint">${escape(t("Illusion.NoInvestigator"))}</p>`;
  return `<div class="dasc-picks">${list.map(i => `<label class="dasc-pick">
      <input type="checkbox" name="${name}" value="${i.id}" ${checked.includes(i.id) ? "checked" : ""}>
      <img src="${escape(i.img)}" alt=""><span><strong>${escape(i.name)}</strong><em>${escape(i.users.map(u => u.name).join(", "))}</em></span>
    </label>`).join("")}</div>`;
}

const checkedIn = (form, name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);

/** « Hallucination: seen only by… » */
export async function hallucinationDialog(tokenDoc) {
  if ( !game.user.isGM || !tokenDoc ) return;
  const current = hallucinationOf(tokenDoc) ?? [];
  const content = `<p class="hint">${escape(t("Illusion.SeenByHint"))}</p>${investigatorPicks(current)}`;
  const ids = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("Illusion.SeenByTitle", { name: tokenDoc.name }), icon: "fa-solid fa-eye-low-vision" },
    classes: ["dasc-illusion-dialog"],
    position: { width: 400 },
    content,
    ok: { label: t("Illusion.Apply"), icon: "fa-solid fa-eye", callback: (_event, button) => checkedIn(button.form, "a") },
    rejectClose: false
  });
  if ( !ids ) return;
  if ( !ids.length ) return ui.notifications.warn(t("Illusion.NoneChecked"));
  await showOnlyTo(tokenDoc, ids);
}

/** Identities to borrow, synchronous part: the scene's other tokens, then the world's actors. */
function nearIdentities(tokenDoc) {
  const tokens = (tokenDoc.parent?.tokens ?? []).filter(d => d.id !== tokenDoc.id)
    .map(d => ({ name: d._source.name || d.actor?.name || "?", img: d._source.texture?.src || d.actor?.img, from: t("Illusion.SceneTokens") }));
  const actors = game.actors.filter(a => a.id !== tokenDoc.actor?.id)
    .map(a => ({ name: a.prototypeToken?.name || a.name, img: a.prototypeToken?.texture?.src || a.img, from: t("Illusion.Actors") }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...tokens, ...actors];
}

/** The same name with the same image once only (a token and its actor, a compendium copy). */
function unique(list) {
  const seen = new Set();
  return list.filter(e => {
    const key = `${e.name}\u0000${e.img}`;
    if ( seen.has(key) ) return false;
    seen.add(key);
    return true;
  });
}

/** Identities kept in actor compendiums (index only, nothing loaded): the NPCs of Arkham, Innsmouth, scenarios… */
let packCache = null;
async function packIdentities() {
  if ( packCache ) return packCache;
  const list = [];
  for ( const pack of game.packs.filter(p => p.documentName === "Actor") ) {
    const index = await pack.getIndex({ fields: ["img", "prototypeToken.name", "prototypeToken.texture.src"] }).catch(() => []);
    for ( const e of index ) {
      list.push({ name: e.prototypeToken?.name || e.name, img: e.prototypeToken?.texture?.src || e.img, from: pack.metadata.label });
    }
  }
  return packCache = list.sort((a, b) => a.name.localeCompare(b.name));
}

const MAX_SHOWN = 60;
const fold = text => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();

/** « Pass for… »: search another identity (scene, actors, compendiums), or type a name and pick an image. */
export async function disguiseDialog(tokenDoc) {
  if ( !game.user.isGM || !tokenDoc ) return;
  const current = disguiseOf(tokenDoc) ?? { name: "", img: "", for: [] };
  let identities = unique(nearIdentities(tokenDoc));
  const content = `
    <div class="dasc-identity">
      <input type="search" name="search" placeholder="${escape(t("Illusion.Search"))}" autocomplete="off" spellcheck="false" autofocus>
      <div class="dasc-identity-list"></div>
      <p class="dasc-identity-note hint">${escape(t("Illusion.Loading"))}</p>
    </div>
    <div class="form-group"><label>${escape(t("Illusion.Name"))}</label><div class="form-fields">
      <input type="text" name="name" value="${escape(current.name)}"></div></div>
    <div class="form-group"><label>${escape(t("Illusion.Image"))}</label><div class="form-fields">
      <file-picker name="img" type="imagevideo" value="${escape(current.img)}"></file-picker></div></div>
    <p class="hint">${escape(t("Illusion.ForHint"))}</p>
    ${investigatorPicks(current.for ?? [])}`;
  const values = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("Illusion.DisguiseTitle", { name: tokenDoc._source.name || tokenDoc.name }), icon: "fa-solid fa-masks-theater" },
    classes: ["dasc-illusion-dialog"],
    position: { width: 460 },
    content,
    render: (_event, dialog) => {
      const form = dialog.element.querySelector("form") ?? dialog.element;
      const search = form.querySelector("input[name=search]");
      const list = form.querySelector(".dasc-identity-list");
      const note = form.querySelector(".dasc-identity-note");
      let shown = [];
      const draw = () => {
        const wanted = fold(search.value.trim());
        const words = wanted.split(/\s+/).filter(Boolean);
        const found = identities.filter(e => words.every(w => fold(e.name).includes(w)));
        shown = found.slice(0, MAX_SHOWN);
        list.innerHTML = shown.length ? shown.map((e, i) => `<button type="button" data-index="${i}">
            <img src="${escape(e.img || "icons/svg/mystery-man.svg")}" alt=""><span><strong>${escape(e.name)}</strong><em>${escape(e.from)}</em></span>
          </button>`).join("") : `<p class="hint">${escape(t("Illusion.NoMatch"))}</p>`;
      };
      search.addEventListener("input", draw);
      // Enter picks the first match instead of submitting the window.
      search.addEventListener("keydown", event => {
        if ( event.key !== "Enter" ) return;
        event.preventDefault();
        list.querySelector("button[data-index]")?.click();
      });
      list.addEventListener("click", event => {
        const button = event.target.closest("button[data-index]");
        if ( !button ) return;
        const e = shown[Number(button.dataset.index)];
        form.querySelector("input[name=name]").value = e.name;
        const picker = form.querySelector("file-picker[name=img]");
        if ( picker ) picker.value = e.img ?? "";
        list.querySelectorAll("button.is-picked").forEach(b => b.classList.remove("is-picked"));
        button.classList.add("is-picked");
      });
      draw();
      packIdentities().then(packed => {
        identities = unique([...nearIdentities(tokenDoc), ...packed]);
        note.remove();
        draw();
      });
    },
    ok: { label: t("Illusion.Apply"), icon: "fa-solid fa-masks-theater", callback: (_event, button) => {
      const form = button.form;
      return { name: form.elements.name.value.trim(), img: String(form.querySelector("file-picker[name=img]")?.value ?? "").trim(),
        for: checkedIn(form, "a") };
    } },
    rejectClose: false
  });
  if ( !values ) return;
  if ( !values.name && !values.img ) return ui.notifications.warn(t("Illusion.NothingToWear"));
  await disguise(tokenDoc, values);
}
