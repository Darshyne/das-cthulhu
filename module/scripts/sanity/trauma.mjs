// Keeper's « Traumas » window. Top: today's sanity loss of each connected investigator against the daily limit
// (figures for the Keeper only). Below: bouts of madness, drawn on the usual CoC7 tables, one draw per player,
// each redrawn or dropped on its own line, then sent to that player as a signed whisper and a full-screen card.
// Second tab, hallucinations: three choices from each investigator's own table, the Keeper picks one, then sends it.
// Draws use `RollTable#roll()` (no result is marked drawn). Sending a timed bout rolls its duration on the Keeper's client
// and puts CoC7's « Temporary insanity » state on the investigator (bout.mjs); the head shows it, with « End of bout ».
import { escape, setting, t } from "../constants.mjs";
import { connectedPlayers, sendReveal } from "./reveal.mjs";
import { canAsk, emitTrauma, listenerStatus, onListenersChange, traumaPayload } from "./ai-context.mjs";
import { boutOf, endBout, rollBoutDuration, startBout, withDuration } from "./bout.mjs";

const { ApplicationV2 } = foundry.applications.api;
const WINDOW_ID = "dasc-trauma";
/** Names of the tables offered for a bout of madness (system examples, translations, world tables). */
const MADNESS = /madness|folie|crise|bout|phobi|mania|manie/i;
/** World folder whose tables are always offered (sub-folders included), as in the GM Companion. */
const SAN_FOLDER = "SAN";
/** How long the window waits for Claude's three proposals before giving up, in ms. */
const AI_TIMEOUT = 120000;

/** Today's loss of an investigator, read on CoC7: { loss, limit, near, over }. */
export function dailyOf(actor) {
  const san = actor?.system?.attribs?.san ?? {};
  const loss = Number(san.dailyLoss) || 0;
  const limit = Number(san.dailyLimit) || 0;
  return { loss, limit, value: san.value ?? null, max: san.max ?? null,
    near: limit > 0 && loss >= limit * 0.6 && loss < limit, over: limit > 0 && loss >= limit };
}

/** Duration of a bout read from the table's name: summary = 1D10 hours, otherwise real time = 1D10 rounds. */
export function durationFor(tableName = "") {
  if ( /summary|r[ée]sum[ée]/i.test(tableName) ) return "hours";
  return "rounds";
}

/** Every table that can serve for a bout of madness, grouped: CoC7 settings, compendiums, world. */
export async function madnessTables() {
  const groups = [];
  const seen = new Set();
  const push = (label, entries) => {
    const list = entries.filter(e => e.uuid && !seen.has(e.uuid));
    list.forEach(e => seen.add(e.uuid));
    if ( list.length ) groups.push({ label, tables: list.sort((a, b) => a.name.localeCompare(b.name)) });
  };

  // 1. The tables chosen in the CoC7 settings (the ones its own sanity card draws).
  const set = [];
  for ( const key of ["boutOfMadnessRealTimeTable", "boutOfMadnessSummaryTable"] ) {
    let uuid = null;
    try { uuid = game.settings.get("CoC7", key); } catch { /* setting absent */ }
    if ( !uuid || (uuid === "none") ) continue;
    const table = await fromUuid(uuid).catch(() => null);
    if ( table ) set.push({ uuid: table.uuid, name: table.name });
  }
  push(t("Trauma.Group.System"), set);

  // 2. World tables: the SAN folder (recursive) and any table whose name says madness.
  const folders = game.folders.filter(f => f.type === "RollTable");
  const root = folders.find(f => (f.name === SAN_FOLDER) && !f.folder) ?? folders.find(f => f.name === SAN_FOLDER);
  const inSan = new Set();
  const collect = folder => {
    inSan.add(folder.id);
    for ( const child of folders.filter(f => f.folder?.id === folder.id) ) collect(child);
  };
  if ( root ) collect(root);
  push(t("Trauma.Group.World"), game.tables.filter(table => inSan.has(table.folder?.id) || MADNESS.test(table.name))
    .map(table => ({ uuid: table.uuid, name: table.name })));

  // 3. Compendiums (CoC7's sanity tables, translations, premium content): index only, documents loaded on draw.
  const packed = [];
  for ( const pack of game.packs.filter(p => p.documentName === "RollTable") ) {
    const index = await pack.getIndex().catch(() => []);
    for ( const entry of index ) if ( MADNESS.test(entry.name) ) packed.push({ uuid: entry.uuid ?? `Compendium.${pack.collection}.RollTable.${entry._id}`, name: entry.name });
  }
  push(t("Trauma.Group.Packs"), packed);
  return groups;
}

/** Text of a draw: each result's name and text; a result pointing at a document (a phobia…) becomes a link. */
function drawText(draw) {
  return draw.results.map(r => {
    const name = r.name ?? "";
    const desc = r.description ?? "";
    const link = r.documentUuid ? `@UUID[${r.documentUuid}]{${name || r.documentUuid}}` : "";
    if ( link ) return desc ? `<p>${link}</p>${desc}` : `<p>${link}</p>`;
    if ( name && desc && !desc.includes(name) ) return `<p><strong>${escape(name)}</strong></p>${desc}`;
    return desc || (name ? `<p>${escape(name)}</p>` : "");
  }).filter(Boolean).join("");
}

export class TraumaWindow extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: WINDOW_ID,
    classes: ["dasc-trauma"],
    window: { title: "DASC.Trauma.Title", icon: "fa-solid fa-head-side-virus", resizable: true },
    position: { width: 560, height: "auto" }
  };

  /** Chosen table, duration mode ("auto", "none", "rounds", "hours"), unchecked players, pending draws by user. */
  #tableUuid = "";
  #duration = "auto";
  #unchecked = new Set();
  /** @type {Record<string, {html: string, total: number|null, tableName: string, duration: string}>} */
  #draws = {};
  /** Tab shown: "crisis" or "hallucination". */
  #tab = "crisis";
  /** Hallucinations offered to each player: three choices, the Keeper's pick (index or -1). */
  /** @type {Record<string, {options: string[], chosen: number, tableName: string}>} */
  #visions = {};
  /** Keeper's free context for Claude, per tab. */
  #context = { crisis: "", hallucination: "" };
  /** Requests sent to Claude and not answered yet, by user id: { requestId, kind, timer }. */
  #pending = {};

  /** One window for the session: its draws and pending requests survive closing it. */
  static instance = null;

  /**
   * @param {{only?: string[]}} [options]  `only`: user ids to keep ticked, every other connected player unticked
   *   (the Keeper's token menu preselects one investigator).
   */
  static open({ only = null } = {}) {
    if ( !game.user.isGM ) return;
    const app = TraumaWindow.instance ??= new TraumaWindow();
    if ( Array.isArray(only) ) app.#unchecked = new Set(connectedPlayers().map(p => p.id).filter(id => !only.includes(id)));
    return app.render({ force: true });
  }

  /** Read-only state, for tests and the Keeper's console. */
  get state() {
    return { tab: this.#tab, tableUuid: this.#tableUuid, duration: this.#duration, draws: foundry.utils.deepClone(this.#draws),
      visions: foundry.utils.deepClone(this.#visions), unchecked: [...this.#unchecked],
      pending: Object.fromEntries(Object.entries(this.#pending).map(([id, p]) => [id, { requestId: p.requestId, kind: p.kind }])),
      context: { ...this.#context } };
  }

  #durationOf(tableName) {
    return (this.#duration === "auto") ? durationFor(tableName) : this.#duration;
  }

  async _renderHTML() {
    const players = connectedPlayers();
    const groups = await madnessTables();
    const all = groups.flatMap(g => g.tables);
    if ( !all.some(e => e.uuid === this.#tableUuid) ) this.#tableUuid = all[0]?.uuid ?? "";
    // Drop draws of players who left.
    for ( const id of Object.keys(this.#draws) ) if ( !players.some(p => p.id === id) ) delete this.#draws[id];
    for ( const id of Object.keys(this.#visions) ) if ( !players.some(p => p.id === id) ) delete this.#visions[id];

    const daily = players.map(p => {
      const d = dailyOf(p.actor);
      const cls = d.over ? "is-over" : d.near ? "is-near" : "";
      const figures = p.actor ? `<b>−${d.loss}</b> / ${d.limit || "–"}` : "–";
      const san = (d.value != null) ? `<small>${t("Trauma.San", { value: d.value, max: d.max ?? 99 })}</small>` : "";
      const bout = boutOf(p.actor);
      const boutHtml = bout ? `<span class="bout"><i class="fa-solid fa-bolt"></i> ${escape(bout.left || t("Trauma.InBout"))}
          <button type="button" data-action="endBout" data-tooltip="${escape(t("Trauma.EndBoutHint"))}">${escape(t("Trauma.EndBout"))}</button></span>` : "";
      return `<li class="${cls} ${bout ? "in-bout" : ""}" data-user="${p.id}" data-tooltip="${escape(d.over ? t("Trauma.Over") : d.near ? t("Trauma.Near") : t("Trauma.Daily"))}">
        <img src="${escape(p.img)}" alt=""><span class="who">${escape(p.label)}</span><span class="loss">${figures}</span>${san}${boutHtml}</li>`;
    }).join("");

    const options = groups.map(g => `<optgroup label="${escape(g.label)}">${g.tables.map(e =>
      `<option value="${escape(e.uuid)}" ${e.uuid === this.#tableUuid ? "selected" : ""}>${escape(e.name)}</option>`).join("")}</optgroup>`).join("");
    const durations = ["auto", "none", "rounds", "hours"].map(k =>
      `<option value="${k}" ${k === this.#duration ? "selected" : ""}>${escape(t(`Trauma.Duration.${k}`))}</option>`).join("");

    const TextEditor = foundry.applications.ux.TextEditor.implementation;
    const rows = [];
    const ai = this.#aiState();
    for ( const p of players ) {
      const draw = this.#draws[p.id];
      let result;
      if ( this.#pending[p.id]?.kind === "crisis" ) result = this.#waitingHtml();
      else if ( draw?.options ) result = `<div class="result visions">${await this.#choicesHtml(`c-${p.id}`, draw.options, draw.chosen)}
            <em class="from">${escape(draw.tableName)}</em></div>`;
      else if ( draw ) result = `<div class="result">${await TextEditor.enrichHTML(withDuration(draw.html, draw.duration, null), { secrets: false })}
            <em class="from">${escape(draw.tableName)}${draw.total != null ? ` · ${draw.total}` : ""}</em></div>`;
      else result = `<div class="result empty">${escape(t("Trauma.NoDraw"))}</div>`;
      const ready = draw && (!draw.options || draw.chosen >= 0);
      rows.push(`<li class="dasc-trauma-row ${ready ? "has-draw" : ""}" data-user="${p.id}">
        <label class="pick"><input type="checkbox" name="u" value="${p.id}" ${this.#unchecked.has(p.id) ? "" : "checked"}>
          <img src="${escape(p.img)}" alt=""><strong>${escape(p.label)}</strong></label>
        ${result}
        <div class="row-actions">
          <button type="button" data-action="redraw" data-tooltip="${escape(t(draw ? "Trauma.Redraw" : "Trauma.DrawOne"))}"><i class="fa-solid fa-dice"></i></button>
          <button type="button" data-action="drop" ${draw ? "" : "disabled"} data-tooltip="${escape(t("Trauma.Drop"))}"><i class="fa-solid fa-xmark"></i></button>
          ${this.#aiButton(ai, p, "crisis")}
        </div></li>`);
    }
    const pending = Object.values(this.#draws).filter(d => !d.options || d.chosen >= 0).length;

    const tabs = ["crisis", "hallucination"].map(id => `<a data-tab="${id}" class="${id === this.#tab ? "active" : ""}">
      <i class="fa-solid ${id === "crisis" ? "fa-bolt" : "fa-eye"}"></i> ${escape(t(id === "crisis" ? "Trauma.Crisis" : "Trauma.Hallucinations"))}</a>`).join("");
    const head = `<section class="dasc-trauma-daily"><h3>${escape(t("Trauma.DailyTitle"))}</h3>
        ${players.length ? `<ul>${daily}</ul>` : `<p class="none">${escape(t("San.NoPlayer"))}</p>`}</section>
      <nav class="dasc-trauma-tabs">${tabs}</nav>`;
    if ( this.#tab === "hallucination" ) return head + await this.#hallucinationHtml(players);

    return `${head}
      <section class="dasc-trauma-crisis">
        <div class="controls">
          <label>${escape(t("Trauma.Table"))}<select name="table" ${all.length ? "" : "disabled"}>${options || `<option>${escape(t("Trauma.NoTable"))}</option>`}</select></label>
          <label>${escape(t("Trauma.DurationLabel"))}<select name="duration">${durations}</select></label>
        </div>
        ${this.#contextHtml(ai, "crisis")}
        <ul class="rows">${rows.join("")}</ul>
        <footer class="form-footer">
          <button type="button" data-action="drawAll" ${all.length && players.length ? "" : "disabled"}><i class="fa-solid fa-dice"></i> ${escape(t("Trauma.DrawAll"))}</button>
          <button type="button" data-action="send" ${pending ? "" : "disabled"}><i class="fa-solid fa-paper-plane"></i> ${escape(t("Trauma.Send", { n: pending }))}</button>
        </footer></section>`;
  }

  /** The Hallucinations tab: three choices from each player's own table, the Keeper picks one per player. */
  async #hallucinationHtml(players) {
    const ai = this.#aiState();
    const rows = [];
    for ( const p of players ) {
      const table = await hallucinationTable(p.actor);
      const vision = this.#visions[p.id];
      let body;
      if ( !p.actor ) body = `<div class="result empty">${escape(t("Trauma.NoCharacter"))}</div>`;
      else if ( this.#pending[p.id]?.kind === "hallucination" ) body = this.#waitingHtml();
      else if ( !vision && !table ) body = `<div class="result empty missing">${escape(t("Trauma.NoHallucinationTable", { name: p.actor.name }))}</div>`;
      else if ( !vision ) body = `<div class="result empty">${escape(t("Trauma.NoDraw"))} <em class="from">${escape(table.name)} · ${table.results.size}</em></div>`;
      else body = `<div class="result visions">${await this.#choicesHtml(`v-${p.id}`, vision.options, vision.chosen)}<em class="from">${escape(vision.tableName)}</em></div>`;
      rows.push(`<li class="dasc-trauma-row ${vision?.chosen >= 0 ? "has-draw" : ""}" data-user="${p.id}">
        <label class="pick"><input type="checkbox" name="u" value="${p.id}" ${this.#unchecked.has(p.id) ? "" : "checked"}>
          <img src="${escape(p.img)}" alt=""><strong>${escape(p.label)}</strong></label>
        ${body}
        <div class="row-actions">
          <button type="button" data-action="visions" ${table ? "" : "disabled"} data-tooltip="${escape(t(vision ? "Trauma.Redraw" : "Trauma.DrawOne"))}"><i class="fa-solid fa-dice"></i></button>
          <button type="button" data-action="dropVision" ${vision ? "" : "disabled"} data-tooltip="${escape(t("Trauma.Drop"))}"><i class="fa-solid fa-xmark"></i></button>
          ${this.#aiButton(ai, p, "hallucination")}
        </div></li>`);
    }
    const ready = Object.values(this.#visions).filter(v => v.chosen >= 0).length;
    return `<section class="dasc-trauma-hallucination">
        <p class="hint">${escape(t("Trauma.HallucinationHint"))}</p>
        ${this.#contextHtml(ai, "hallucination")}
        <ul class="rows">${rows.join("")}</ul>
        <footer class="form-footer">
          <button type="button" data-action="visionsAll" ${players.length ? "" : "disabled"}><i class="fa-solid fa-dice"></i> ${escape(t("Trauma.DrawAll"))}</button>
          <button type="button" data-action="sendVisions" ${ready ? "" : "disabled"}><i class="fa-solid fa-paper-plane"></i> ${escape(t("Trauma.Send", { n: ready }))}</button>
        </footer></section>`;
  }

  /** Whether Claude can be asked now, and why not. */
  #aiState() {
    const status = listenerStatus();
    return { status, shown: status !== "missing", can: canAsk(status) };
  }

  #aiButton(ai, p, kind) {
    if ( !ai.shown ) return "";
    const off = !ai.can || !p.actor || this.#pending[p.id];
    const tip = !ai.can ? t(`Ai.Status.${ai.status}`) : !p.actor ? t("Trauma.NoCharacter") : t("Ai.Ask");
    return `<button type="button" class="dasc-ai" data-action="ai" data-kind="${kind}" ${off ? "disabled" : ""} data-tooltip="${escape(tip)}"><i class="fa-solid fa-wand-magic-sparkles"></i></button>`;
  }

  #contextHtml(ai, kind) {
    if ( !ai.shown ) return "";
    return `<div class="dasc-ai-context ${ai.can ? "" : "is-off"}">
        <i class="fa-solid fa-wand-magic-sparkles"></i>
        <input type="text" name="aiContext" data-kind="${kind}" value="${escape(this.#context[kind])}" placeholder="${escape(t("Ai.ContextPlaceholder"))}">
        <span class="status" data-tooltip="${escape(t(`Ai.Status.${ai.status}`))}"></span></div>`;
  }

  #waitingHtml() {
    return `<div class="result empty waiting"><i class="fa-solid fa-spinner fa-spin"></i> ${escape(t("Ai.Waiting"))}</div>`;
  }

  async #choicesHtml(name, options, chosen) {
    const TextEditor = foundry.applications.ux.TextEditor.implementation;
    const out = [];
    for ( const [i, html] of options.entries() ) {
      out.push(`<label class="vision ${i === chosen ? "chosen" : ""}"><input type="radio" name="${name}" value="${i}" ${i === chosen ? "checked" : ""}>
            <span>${await TextEditor.enrichHTML(html, { secrets: false })}</span></label>`);
    }
    return out.join("");
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    if ( content.dataset.listening ) return;
    content.dataset.listening = "1";
    content.addEventListener("click", event => {
      const tab = event.target.closest("[data-tab]");
      if ( !tab ) return;
      this.#tab = tab.dataset.tab;
      this.render();
    });
    content.addEventListener("input", event => {
      if ( event.target.name === "aiContext" ) this.#context[event.target.dataset.kind] = event.target.value;
    });
    content.addEventListener("change", event => {
      const el = event.target;
      if ( el.name?.startsWith("v-") || el.name?.startsWith("c-") ) {
        const crisis = el.name.startsWith("c-");
        const entry = (crisis ? this.#draws : this.#visions)[el.name.slice(2)];
        if ( entry ) entry.chosen = Number(el.value);
        for ( const label of el.closest(".visions")?.querySelectorAll(".vision") ?? [] ) label.classList.toggle("chosen", label.contains(el));
        el.closest(".dasc-trauma-row")?.classList.add("has-draw");
        const ready = crisis ? Object.values(this.#draws).filter(d => !d.options || d.chosen >= 0).length
          : Object.values(this.#visions).filter(v => v.chosen >= 0).length;
        const send = content.querySelector(`button[data-action=${crisis ? "send" : "sendVisions"}]`);
        if ( send ) { send.disabled = !ready; send.lastChild.textContent = ` ${t("Trauma.Send", { n: ready })}`; }
      }
      else if ( el.name === "aiContext" ) this.#context[el.dataset.kind] = el.value;
      else if ( el.name === "table" ) this.#tableUuid = el.value;
      else if ( el.name === "duration" ) { this.#duration = el.value; this.render(); }
      else if ( el.name === "u" ) el.checked ? this.#unchecked.delete(el.value) : this.#unchecked.add(el.value);
    });
    content.addEventListener("click", async event => {
      const button = event.target.closest("button[data-action]");
      if ( !button || button.disabled ) return;
      const userId = button.closest("[data-user]")?.dataset.user;
      button.disabled = true;
      try {
        switch ( button.dataset.action ) {
          case "drawAll": await this.drawAll(); break;
          case "redraw": await this.draw([userId]); break;
          case "drop": delete this.#draws[userId]; break;
          case "send": await this.send(); break;
          case "visions": await this.drawVisions([userId]); break;
          case "dropVision": delete this.#visions[userId]; break;
          case "visionsAll": await this.drawVisions(); break;
          case "sendVisions": await this.sendVisions(); break;
          case "ai": await this.askAi([userId], button.dataset.kind); break;
          case "endBout": await this.endBout(userId); break;
        }
      }
      finally { this.render(); }
    });
  }

  /**
   * Three different hallucinations from each player's own table (all checked players without choices yet, or the
   * given ones, whose choices are replaced). No choice is picked: the Keeper picks.
   */
  async drawVisions(userIds = null) {
    const players = connectedPlayers();
    const ids = userIds ?? players.map(p => p.id).filter(id => !this.#unchecked.has(id) && !this.#visions[id]);
    if ( !ids.length ) return ui.notifications.warn(t("San.NoneChecked"));
    for ( const userId of ids ) {
      const p = players.find(x => x.id === userId);
      const table = await hallucinationTable(p?.actor);
      if ( !table ) { ui.notifications.warn(t("Trauma.NoHallucinationTable", { name: p?.label ?? userId })); continue; }
      const options = await distinctDraws(table, 3);
      if ( options.length ) this.#visions[userId] = { options, chosen: -1, tableName: table.name };
    }
  }

  /**
   * Send each picked hallucination to its player: whisper (player + Keepers) and a full-screen card. The card is
   * titled with the investigator's name, never « hallucination »: the player lives it as real.
   */
  async sendVisions() {
    const players = connectedPlayers();
    const keepers = game.users.filter(u => u.isGM).map(u => u.id);
    const alias = setting("sanSignature") || t("Trauma.Title");
    const sent = [];
    for ( const [userId, vision] of Object.entries(this.#visions) ) {
      if ( vision.chosen < 0 ) continue;
      const p = players.find(x => x.id === userId);
      if ( !p ) continue;
      const html = vision.options[vision.chosen];
      await ChatMessage.create({
        speaker: { alias },
        content: `<h3>${escape(p.label)}</h3>${html}`,
        whisper: [...new Set([userId, ...keepers])]
      });
      sendReveal({ userIds: [userId], title: p.label, html, kind: "hallucination" });
      sent.push(p.label);
      delete this.#visions[userId];
    }
    if ( sent.length ) ui.notifications.info(t("Trauma.VisionSent", { names: sent.join(", ") }));
  }

  /** « End of bout »: lift the investigator's Temporary insanity state (out of combat, rounds never run out). */
  async endBout(userId) {
    const p = connectedPlayers().find(x => x.id === userId);
    if ( !p?.actor ) return;
    await endBout(p.actor);
    ui.notifications.info(t("Trauma.BoutEnded", { name: p.label }));
  }

  /** Draw for every checked player who has no pending draw yet. */
  async drawAll() {
    const ids = connectedPlayers().map(p => p.id).filter(id => !this.#unchecked.has(id) && !this.#draws[id]);
    if ( !ids.length ) return ui.notifications.warn(t("San.NoneChecked"));
    return this.draw(ids);
  }

  /** Draw the chosen table once for each of these players (replaces their pending draw). */
  async draw(userIds) {
    const table = this.#tableUuid ? await fromUuid(this.#tableUuid).catch(() => null) : null;
    if ( !table ) return ui.notifications.warn(t("Trauma.NoTable"));
    for ( const userId of userIds ) {
      const draw = await table.roll();
      this.#draws[userId] = { html: drawText(draw), total: draw.roll?.total ?? null, tableName: table.name,
        duration: this.#durationOf(table.name) };
    }
  }

  /** Send every pending draw to its player: signed whisper (player + Keepers) and full-screen card (effects set per kind). */
  async send() {
    const players = connectedPlayers();
    const keepers = game.users.filter(u => u.isGM).map(u => u.id);
    const alias = setting("sanSignature") || t("Trauma.Title");
    const sent = [];
    for ( const [userId, draw] of Object.entries(this.#draws) ) {
      const p = players.find(x => x.id === userId);
      if ( !p || (draw.options && !(draw.chosen >= 0)) ) continue;
      // The Keeper's client rolls the duration (the player has none to roll) and CoC7 puts its « Temporary insanity »
      // state on the investigator for that long.
      const kind = draw.duration;
      const timed = ["rounds", "hours"].includes(kind);
      const value = timed ? await rollBoutDuration(kind, p.label) : null;
      const html = withDuration(draw.options ? draw.options[draw.chosen] : draw.html, kind, value);
      if ( timed && p.actor ) await startBout(p.actor, kind, value);
      await ChatMessage.create({
        speaker: { alias },
        content: `<h3>${escape(t("Trauma.CrisisFor", { name: p.label }))}</h3>${html}`,
        whisper: [...new Set([userId, ...keepers])]
      });
      sendReveal({ userIds: [userId], title: t("Trauma.CrisisTitle"), html, kind: "crisis" });
      sent.push(p.label);
      delete this.#draws[userId];
    }
    if ( sent.length ) ui.notifications.info(t("Trauma.Sent", { names: sent.join(", ") }));
  }

  /**
   * Ask the listening Claude session for three consequences for each of these players (one event per player).
   * Only ever called from the Keeper's click.
   */
  async askAi(userIds, kind) {
    if ( !canAsk(listenerStatus()) ) return ui.notifications.warn(t(`Ai.Status.${listenerStatus()}`));
    const players = connectedPlayers();
    for ( const userId of userIds ) {
      const player = players.find(p => p.id === userId);
      if ( !player?.actor || this.#pending[userId] ) continue;
      let tableName = "", examples = [];
      if ( kind === "hallucination" ) {
        const table = await hallucinationTable(player.actor);
        if ( table ) { tableName = table.name; examples = table.results.contents.slice(0, 6).map(r => (r.description || r.name || "").replace(/<[^>]+>/g, " ").trim()).filter(Boolean); }
      }
      else {
        const table = this.#tableUuid ? await fromUuid(this.#tableUuid).catch(() => null) : null;
        if ( table ) { tableName = table.name; examples = table.results.contents.slice(0, 4).map(r => (r.name || r.description || "").replace(/<[^>]+>/g, " ").trim()).filter(Boolean); }
      }
      const requestId = foundry.utils.randomID();
      const payload = await traumaPayload({ requestId, kind, player, context: this.#context[kind], tableName, examples });
      const result = emitTrauma(payload);
      if ( !result?.sent ) { ui.notifications.warn(t(`Ai.Status.${result?.reason ?? "absent"}`)); continue; }
      const timer = setTimeout(() => {
        if ( this.#pending[userId]?.requestId !== requestId ) return;
        delete this.#pending[userId];
        ui.notifications.warn(t("Ai.Timeout", { name: player.label }));
        this.render();
      }, AI_TIMEOUT);
      this.#pending[userId] = { requestId, kind, timer };
    }
  }

  /** Claude's answer: three proposals (HTML) for one pending request, shown as choices in the right tab. */
  receiveIdeas({ requestId, options, error } = {}) {
    const entry = Object.entries(this.#pending).find(([, p]) => p.requestId === requestId);
    if ( !entry ) return { ok: false, reason: "unknown-request" };
    const [userId, pending] = entry;
    clearTimeout(pending.timer);
    delete this.#pending[userId];
    const list = (Array.isArray(options) ? options : []).map(o => String(o ?? "").trim()).filter(Boolean).slice(0, 5);
    if ( error || !list.length ) {
      ui.notifications.warn(t("Ai.Failed", { reason: error || "—" }));
      this.render();
      return { ok: false, reason: error || "no-options" };
    }
    const source = t("Ai.Source");
    if ( pending.kind === "crisis" ) this.#draws[userId] = { html: "", options: list, chosen: -1, total: null, tableName: source, duration: this.#durationOf("") };
    else this.#visions[userId] = { options: list, chosen: -1, tableName: source };
    this.#tab = pending.kind;
    this.render({ force: true });
    return { ok: true, userId, kind: pending.kind, options: list.length };
  }
}

/**
 * An investigator's personal hallucination table: the flag `das-cthulhu.hallucinationTable` (a UUID), then the
 * older flags of the GM Companion and the Arkham campaign, then the world table « Hallucinations — <name> ».
 */
export async function hallucinationTable(actor) {
  if ( !actor ) return null;
  const uuid = actor.getFlag?.("das-cthulhu", "hallucinationTable")
    ?? actor.flags?.["gm-companion"]?.hallucinationTable ?? actor.flags?.["arkham-suivi"]?.hallucinationTableUuid;
  const byFlag = uuid ? await fromUuid(uuid).catch(() => null) : null;
  return byFlag ?? game.tables.getName(`Hallucinations — ${actor.name}`) ?? null;
}

/** Up to `count` different results of a table, each drawn with `RollTable#roll()` (nothing marked drawn). */
export async function distinctDraws(table, count = 3) {
  const found = new Map();
  for ( let tries = 0; (found.size < count) && (tries < count * 8); tries++ ) {
    const draw = await table.roll();
    const key = draw.results.map(r => r.id).join("+");
    if ( key && !found.has(key) ) found.set(key, drawText(draw));
  }
  return [...found.values()];
}

/** Redraw the open window when what it shows changes (players, sanity). */
export function registerTrauma() {
  const refresh = () => {
    const app = TraumaWindow.instance;
    if ( app?.rendered ) app.render();
  };
  onListenersChange(refresh);
  for ( const hook of ["userConnected", "updateUser"] ) Hooks.on(hook, refresh);
  Hooks.on("updateActor", (actor, changes) => {
    if ( foundry.utils.hasProperty(changes, "system.attribs.san") || foundry.utils.hasProperty(changes, "system.conditions") ) refresh();
  });
  // A bout starting, counting down or ending redraws its line.
  for ( const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"] ) Hooks.on(hook, refresh);
}
