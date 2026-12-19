// Keeper's « Traumas » window. Top: today's sanity loss of each connected investigator against the daily limit
// (figures for the Keeper only). Below: bouts of madness, drawn on the usual CoC7 tables, one draw per player,
// each redrawn or dropped on its own line, then sent to that player as a signed whisper and a full-screen card.
// Draws use `RollTable#roll()` (no result is marked drawn) and nothing is written on a sheet.
import { escape, setting, t } from "../constants.mjs";
import { connectedPlayers, sendReveal } from "./reveal.mjs";

const { ApplicationV2 } = foundry.applications.api;
const WINDOW_ID = "dasc-trauma";
/** Names of the tables offered for a bout of madness (system examples, translations, world tables). */
const MADNESS = /madness|folie|crise|bout|phobi|mania|manie/i;
/** World folder whose tables are always offered (sub-folders included), as in the GM Companion. */
const SAN_FOLDER = "SAN";

/** Today's loss of an investigator, read on CoC7: { loss, limit, near, over }. */
export function dailyOf(actor) {
  const san = actor?.system?.attribs?.san ?? {};
  const loss = Number(san.dailyLoss) || 0;
  const limit = Number(san.dailyLimit) || 0;
  return { loss, limit, value: san.value ?? null, max: san.max ?? null,
    near: limit > 0 && loss >= limit * 0.6 && loss < limit, over: limit > 0 && loss >= limit };
}

/** Duration of a bout read from the table's name: real time = 1D10 rounds, summary = 1D10 hours. */
export function durationFor(tableName = "") {
  if ( /real ?time|temps r[ée]el/i.test(tableName) ) return "rounds";
  if ( /summary|r[ée]sum[ée]/i.test(tableName) ) return "hours";
  return "none";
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

/** The clickable duration line, rolled by the player on their own card. */
function durationHtml(kind) {
  if ( kind === "rounds" ) return `<p class="dasc-duration">${t("Trauma.DurationRounds", { roll: "[[/r 1d10]]" })}</p>`;
  if ( kind === "hours" ) return `<p class="dasc-duration">${t("Trauma.DurationHours", { roll: "[[/r 1d10]]" })}</p>`;
  return "";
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

  static open() {
    if ( !game.user.isGM ) return;
    const app = foundry.applications.instances.get(WINDOW_ID) ?? new TraumaWindow();
    return app.render({ force: true });
  }

  /** Read-only state, for tests and the Keeper's console. */
  get state() {
    return { tableUuid: this.#tableUuid, duration: this.#duration, draws: foundry.utils.deepClone(this.#draws), unchecked: [...this.#unchecked] };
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

    const daily = players.map(p => {
      const d = dailyOf(p.actor);
      const cls = d.over ? "is-over" : d.near ? "is-near" : "";
      const figures = p.actor ? `<b>−${d.loss}</b> / ${d.limit || "–"}` : "–";
      const san = (d.value != null) ? `<small>${t("Trauma.San", { value: d.value, max: d.max ?? 99 })}</small>` : "";
      return `<li class="${cls}" data-tooltip="${escape(d.over ? t("Trauma.Over") : d.near ? t("Trauma.Near") : t("Trauma.Daily"))}">
        <img src="${escape(p.img)}" alt=""><span class="who">${escape(p.label)}</span><span class="loss">${figures}</span>${san}</li>`;
    }).join("");

    const options = groups.map(g => `<optgroup label="${escape(g.label)}">${g.tables.map(e =>
      `<option value="${escape(e.uuid)}" ${e.uuid === this.#tableUuid ? "selected" : ""}>${escape(e.name)}</option>`).join("")}</optgroup>`).join("");
    const durations = ["auto", "none", "rounds", "hours"].map(k =>
      `<option value="${k}" ${k === this.#duration ? "selected" : ""}>${escape(t(`Trauma.Duration.${k}`))}</option>`).join("");

    const TextEditor = foundry.applications.ux.TextEditor.implementation;
    const rows = [];
    for ( const p of players ) {
      const draw = this.#draws[p.id];
      const result = draw
        ? `<div class="result">${await TextEditor.enrichHTML(draw.html + durationHtml(draw.duration), { secrets: false })}
            <em class="from">${escape(draw.tableName)}${draw.total != null ? ` · ${draw.total}` : ""}</em></div>`
        : `<div class="result empty">${escape(t("Trauma.NoDraw"))}</div>`;
      rows.push(`<li class="dasc-trauma-row ${draw ? "has-draw" : ""}" data-user="${p.id}">
        <label class="pick"><input type="checkbox" name="u" value="${p.id}" ${this.#unchecked.has(p.id) ? "" : "checked"}>
          <img src="${escape(p.img)}" alt=""><strong>${escape(p.label)}</strong></label>
        ${result}
        <div class="row-actions">
          <button type="button" data-action="redraw" data-tooltip="${escape(t(draw ? "Trauma.Redraw" : "Trauma.DrawOne"))}"><i class="fa-solid fa-dice"></i></button>
          <button type="button" data-action="drop" ${draw ? "" : "disabled"} data-tooltip="${escape(t("Trauma.Drop"))}"><i class="fa-solid fa-xmark"></i></button>
        </div></li>`);
    }
    const pending = Object.keys(this.#draws).length;

    return `<section class="dasc-trauma-daily"><h3>${escape(t("Trauma.DailyTitle"))}</h3>
        ${players.length ? `<ul>${daily}</ul>` : `<p class="none">${escape(t("San.NoPlayer"))}</p>`}</section>
      <section class="dasc-trauma-crisis"><h3>${escape(t("Trauma.Crisis"))}</h3>
        <div class="controls">
          <label>${escape(t("Trauma.Table"))}<select name="table" ${all.length ? "" : "disabled"}>${options || `<option>${escape(t("Trauma.NoTable"))}</option>`}</select></label>
          <label>${escape(t("Trauma.DurationLabel"))}<select name="duration">${durations}</select></label>
        </div>
        <ul class="rows">${rows.join("")}</ul>
        <footer class="form-footer">
          <button type="button" data-action="drawAll" ${all.length && players.length ? "" : "disabled"}><i class="fa-solid fa-dice"></i> ${escape(t("Trauma.DrawAll"))}</button>
          <button type="button" data-action="send" ${pending ? "" : "disabled"}><i class="fa-solid fa-paper-plane"></i> ${escape(t("Trauma.Send", { n: pending }))}</button>
        </footer></section>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    if ( content.dataset.listening ) return;
    content.dataset.listening = "1";
    content.addEventListener("change", event => {
      const el = event.target;
      if ( el.name === "table" ) this.#tableUuid = el.value;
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
        }
      }
      finally { this.render(); }
    });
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

  /** Send every pending draw to its player: signed whisper (player + Keepers) and full-screen card with a shake. */
  async send() {
    const players = connectedPlayers();
    const keepers = game.users.filter(u => u.isGM).map(u => u.id);
    const alias = setting("sanSignature") || t("Trauma.Title");
    const sent = [];
    for ( const [userId, draw] of Object.entries(this.#draws) ) {
      const p = players.find(x => x.id === userId);
      if ( !p ) continue;
      const html = draw.html + durationHtml(draw.duration);
      await ChatMessage.create({
        speaker: { alias },
        content: `<h3>${escape(t("Trauma.CrisisFor", { name: p.label }))}</h3>${html}`,
        whisper: [...new Set([userId, ...keepers])]
      });
      sendReveal({ userIds: [userId], title: t("Trauma.CrisisTitle"), html, kind: "crisis", shake: true });
      sent.push(p.label);
      delete this.#draws[userId];
    }
    if ( sent.length ) ui.notifications.info(t("Trauma.Sent", { names: sent.join(", ") }));
  }
}

/** Redraw the open window when what it shows changes (players, sanity). */
export function registerTrauma() {
  const refresh = () => foundry.applications.instances.get(WINDOW_ID)?.render();
  for ( const hook of ["userConnected", "updateUser"] ) Hooks.on(hook, refresh);
  Hooks.on("updateActor", (actor, changes) => {
    if ( foundry.utils.hasProperty(changes, "system.attribs.san") ) refresh();
  });
}
