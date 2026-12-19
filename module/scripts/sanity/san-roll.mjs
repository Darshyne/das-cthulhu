// Keeper's « Sanity roll » window: pick the investigators of connected players, set the loss on a success and on a
// failure (a number or a dice formula), send. Each chosen player gets a full-screen card holding the CoC7
// `@coc7.sanloss` link, and the same link in a whisper. The system rolls and applies everything; nothing here
// rolls a die or writes on a sheet.
import { escape, setting, t } from "../constants.mjs";
import { connectedPlayers, sendReveal } from "./reveal.mjs";
import { TraumaWindow } from "./trauma.mjs";

const { ApplicationV2 } = foundry.applications.api;

/** A loss is a whole number or a dice formula (`1d4`, `1D6+1`, `2d10`). */
export function validLoss(value) {
  const text = String(value ?? "").trim();
  if ( !text ) return false;
  if ( /^\d+$/.test(text) ) return true;
  if ( !/^[\dd+\-*/() ]+$/i.test(text) || !/d/i.test(text) ) return false;
  try { return Roll.validate(text); }
  catch { return false; }
}

/** The CoC7 link for a sanity check. */
export function sanLossLink({ success, failure, reason }) {
  const params = [`sanMin:${success}`, `sanMax:${failure}`];
  if ( reason ) params.push(`sanReason:${reason}`);
  return `@coc7.sanloss[${params.join(",")}]{${t("San.LinkLabel", { success, failure })}}`;
}

/** Send the check to each chosen player: whisper (player + Keepers) and full-screen card. */
export async function sendSanRoll({ userIds, success, failure, text = "", reason = "" }) {
  if ( !game.user.isGM ) return;
  const link = sanLossLink({ success, failure, reason });
  const seen = text.trim() ? `<p><em>${escape(text.trim())}</em></p>` : "";
  const html = `${seen}<p>${link}</p>`;
  const keepers = game.users.filter(u => u.isGM).map(u => u.id);
  const alias = setting("sanSignature") || t("San.Title");
  for ( const userId of userIds ) {
    await ChatMessage.create({
      speaker: { alias },
      content: html,
      whisper: [...new Set([userId, ...keepers])]
    });
  }
  sendReveal({ userIds, title: t("San.Title"), html, kind: "san" });
  const names = connectedPlayers().filter(p => userIds.includes(p.id)).map(p => p.label);
  ui.notifications.info(t("San.Sent", { names: names.join(", ") }));
}

export class SanRollWindow extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "dasc-san-roll",
    tag: "form",
    classes: ["dasc-san-roll"],
    window: { title: "DASC.San.Title", icon: "fa-solid fa-brain", resizable: false },
    position: { width: 460, height: "auto" },
    form: { handler: SanRollWindow.#submit, closeOnSubmit: false }
  };

  /** Values kept between renders (a player connecting redraws the list). */
  #values = { success: "0", failure: "1d4", text: "", reason: "" };
  #unchecked = new Set();

  /**
   * Open the window (one instance), optionally filled from a journal link.
   * @param {object} [values]
   * @param {{only?: string[]}} [options]  `only`: user ids to keep ticked, every other player unticked.
   */
  static open(values = {}, { only = null } = {}) {
    if ( !game.user.isGM ) return;
    const existing = foundry.applications.instances.get("dasc-san-roll");
    const app = existing ?? new SanRollWindow();
    app.#values = { success: "0", failure: "1d4", text: "", reason: "", ...values };
    app.#unchecked.clear();
    if ( Array.isArray(only) ) for ( const p of connectedPlayers() ) if ( !only.includes(p.id) ) app.#unchecked.add(p.id);
    return app.render({ force: true });
  }

  async _renderHTML() {
    const players = connectedPlayers();
    const list = players.length
      ? players.map(p => `<label class="dasc-san-pick">
          <input type="checkbox" name="u" value="${p.id}" ${this.#unchecked.has(p.id) ? "" : "checked"}>
          <img src="${escape(p.img)}" alt="">
          <span><strong>${escape(p.label)}</strong>${p.actor ? `<em>${escape(p.name)}</em>` : ""}</span>
        </label>`).join("")
      : `<p class="dasc-san-none">${escape(t("San.NoPlayer"))}</p>`;
    const v = this.#values;
    return `<fieldset class="dasc-san-who"><legend>${escape(t("San.Who"))}</legend>${list}</fieldset>
      <div class="dasc-san-losses">
        <label class="dasc-san-loss"><span>${escape(t("San.Success"))}</span>
          <input type="text" name="success" value="${escape(v.success)}" autocomplete="off" spellcheck="false"></label>
        <label class="dasc-san-loss is-fail"><span>${escape(t("San.Failure"))}</span>
          <input type="text" name="failure" value="${escape(v.failure)}" autocomplete="off" spellcheck="false"></label>
      </div>
      <p class="hint">${escape(t("San.FormulaHint"))}</p>
      <label class="dasc-san-text"><span>${escape(t("San.Seen"))}</span>
        <textarea name="text" rows="2" placeholder="${escape(t("San.SeenHint"))}">${escape(v.text)}</textarea></label>
      <input type="hidden" name="reason" value="${escape(v.reason)}">
      <footer class="form-footer">
        <button type="submit" ${players.length ? "" : "disabled"}><i class="fa-solid fa-brain"></i> ${escape(t("San.Send"))}</button>
      </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    if ( content.dataset.listening ) return;
    content.dataset.listening = "1";
    // Keep what the Keeper typed and unchecked if the list redraws.
    content.addEventListener("input", event => {
      const el = event.target;
      if ( el.name === "u" ) el.checked ? this.#unchecked.delete(el.value) : this.#unchecked.add(el.value);
      else if ( el.name in this.#values ) this.#values[el.name] = el.value;
      if ( ["success", "failure"].includes(el.name) ) el.classList.toggle("invalid", !validLoss(el.value));
    });
  }

  static async #submit(_event, form) {
    const userIds = [...form.querySelectorAll("input[name=u]:checked")].map(i => i.value);
    const success = form.elements.success.value.trim();
    const failure = form.elements.failure.value.trim();
    if ( !userIds.length ) return ui.notifications.warn(t("San.NoneChecked"));
    if ( !validLoss(success) || !validLoss(failure) ) return ui.notifications.warn(t("San.BadFormula"));
    await sendSanRoll({ userIds, success, failure, text: form.elements.text.value, reason: form.elements.reason.value });
    this.close();
  }
}

/**
 * The Keeper's click on a `@coc7.sanloss` link (journal, chat) opens the window filled with the link's losses
 * instead of the system's own handling. Capture phase on the document, so it runs before the listener CoC7 puts
 * on each link. With Shift, Ctrl or Alt held, the system's handling is kept. Players are never concerned.
 */
function onLinkClick(event) {
  if ( !game.user.isGM || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey ) return;
  const link = event.target.closest?.('a.coc7-link[data-check="sanloss"]');
  if ( !link || link.closest("#dasc-reveal") ) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const { sanMin, sanMax, sanReason } = link.dataset;
  SanRollWindow.open({ success: sanMin || "0", failure: sanMax || "1d4", reason: sanReason || "" });
}

export function registerSanRoll() {
  document.addEventListener("click", onLinkClick, true);
  // A player connecting or leaving redraws the open window's list.
  for ( const hook of ["userConnected", "updateUser"] ) {
    Hooks.on(hook, () => foundry.applications.instances.get("dasc-san-roll")?.render());
  }
}

/** The Keeper's buttons in the token tools. */
export function registerSanControls() {
  Hooks.on("getSceneControlButtons", controls => {
    if ( !game.user.isGM || Array.isArray(controls) ) return;
    const tokens = controls.tokens;
    if ( !tokens?.tools ) return;
    const last = Math.max(0, ...Object.values(tokens.tools).map(tool => tool.order ?? 0));
    tokens.tools.dascSanRoll = {
      name: "dascSanRoll", title: "DASC.San.Title", icon: "fa-solid fa-brain",
      order: last + 1, button: true, visible: true, onChange: () => SanRollWindow.open()
    };
    tokens.tools.dascTrauma = {
      name: "dascTrauma", title: "DASC.Trauma.Title", icon: "fa-solid fa-head-side-virus",
      order: last + 2, button: true, visible: true, onChange: () => TraumaWindow.open()
    };
  });
}
