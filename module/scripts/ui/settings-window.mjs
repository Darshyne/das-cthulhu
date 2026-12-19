// The settings window: tabs on the left; in each tab, what the Keeper sets for the whole table, then what each
// player sets for their own machine. Nothing is written before "Save".
import { MODULE_ID, escape, setting, t } from "../constants.mjs";
import { TABS, hintOf, nameOf } from "../settings.mjs";

const { ApplicationV2 } = foundry.applications.api;
const loc = key => escape(game.i18n.localize(key));

function fieldHtml(entry) {
  const value = setting(entry.key);
  const input = (entry.type === Boolean)
    ? `<input type="checkbox" name="${entry.key}" ${value ? "checked" : ""}>`
    : entry.choices ? `<select name="${entry.key}">${Object.entries(entry.choices).map(([id, label]) => `<option value="${id}" ${id === value ? "selected" : ""}>${loc(label)}</option>`).join("")}</select>`
    : entry.file ? `<file-picker name="${entry.key}" type="${entry.file}" value="${escape(value)}"></file-picker>`
    : (entry.type === String) ? `<input type="text" name="${entry.key}" value="${escape(value)}">`
    : `<range-picker name="${entry.key}" value="${value}" min="${entry.range.min}" max="${entry.range.max}" step="${entry.range.step}"></range-picker>`;
  return `<div class="form-group"><label>${loc(nameOf(entry))}</label><div class="form-fields">${input}</div>
    <p class="hint">${loc(hintOf(entry))}</p></div>`;
}

function sectionHtml(title, entries) {
  return entries.length ? `<fieldset><legend>${escape(t(title))}</legend>${entries.map(fieldHtml).join("")}</fieldset>` : "";
}

export class SettingsWindow extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "dasc-settings",
    tag: "form",
    classes: ["dasc-settings"],
    window: { title: "DASC.Config.Title", icon: "fa-solid fa-sliders", contentClasses: ["standard-form"] },
    position: { width: 640, height: "auto" },
    form: { handler: SettingsWindow.#save, closeOnSubmit: true }
  };

  #tab = TABS[0].id;

  /** The tabs this user has something in: a player only sees the settings of their own machine. */
  #plan() {
    const world = game.user.isGM;
    return TABS.map(tab => ({
      ...tab,
      table: world ? tab.settings.filter(entry => entry.scope === "world") : [],
      mine: tab.settings.filter(entry => (entry.scope === "client") && (world || !entry.keeper))
    })).filter(tab => tab.table.length || tab.mine.length);
  }

  async _renderHTML() {
    const plan = this.#plan();
    if ( !plan.some(tab => tab.id === this.#tab) ) this.#tab = plan[0]?.id;
    const tabs = plan.map(tab => `<a class="${tab.id === this.#tab ? "active" : ""}" data-tab="${tab.id}"><i class="${tab.icon}"></i><span>${escape(t(`Config.Tab.${tab.id}`))}</span></a>`).join("");
    const panes = plan.map(tab => `<section class="pane" data-pane="${tab.id}" ${tab.id === this.#tab ? "" : "hidden"}>
      ${sectionHtml("Config.Table", tab.table)}${sectionHtml("Config.Mine", tab.mine)}</section>`).join("");
    return `<div class="dasc-settings-body"><nav class="dasc-settings-tabs">${tabs}</nav><div class="dasc-settings-panes">${panes}</div></div>
      <footer class="form-footer">
        <button type="button" data-reset><i class="fa-solid fa-rotate-left"></i> ${escape(t("Config.Reset"))}</button>
        <button type="submit"><i class="fa-solid fa-floppy-disk"></i> ${escape(t("Config.Save"))}</button>
      </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    for ( const link of content.querySelectorAll("[data-tab]") ) {
      link.addEventListener("click", () => {
        this.#tab = link.dataset.tab;
        for ( const other of content.querySelectorAll("[data-tab]") ) other.classList.toggle("active", other === link);
        for ( const pane of content.querySelectorAll("[data-pane]") ) pane.hidden = pane.dataset.pane !== this.#tab;
      });
    }
    // Back to the defaults of the tab shown; still nothing written before "Save".
    content.querySelector("[data-reset]")?.addEventListener("click", () => {
      const pane = content.querySelector(`[data-pane="${this.#tab}"]`);
      for ( const entry of TABS.find(tab => tab.id === this.#tab)?.settings ?? [] ) {
        const input = pane?.querySelector(`[name="${entry.key}"]`);
        if ( !input ) continue;
        if ( entry.type === Boolean ) input.checked = entry.default;
        else input.value = entry.default;
      }
    });
  }

  static async #save(_event, _form, formData) {
    const values = formData.object;
    for ( const tab of this.#plan() ) {
      for ( const entry of [...tab.table, ...tab.mine] ) {
        if ( !(entry.key in values) ) continue;
        const value = (entry.type === Boolean) ? !!values[entry.key] : (entry.type === String) ? String(values[entry.key]) : Number(values[entry.key]);
        if ( value !== setting(entry.key) ) await game.settings.set(MODULE_ID, entry.key, value);
      }
    }
  }
}

/** A button in the sidebar's Settings tab, next to Foundry's own "Configure Settings". */
function sidebarButton(_app, html) {
  const root = html instanceof HTMLElement ? html : html?.[0];
  const anchor = root?.querySelector?.('button[data-app="configure"]');
  if ( !anchor || root.querySelector(".dasc-sidebar-settings") ) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dasc-sidebar-settings";
  button.innerHTML = `<i class="fa-solid fa-sliders" inert></i> ${escape(game.modules.get(MODULE_ID)?.title ?? "DAS · Cthulhu")}`;
  button.addEventListener("click", event => { event.preventDefault(); new SettingsWindow().render({ force: true }); });
  anchor.after(button);
}

export function registerSettingsMenu() {
  Hooks.on("renderSettings", sidebarButton);
  game.settings.registerMenu(MODULE_ID, "window", {
    name: "DASC.Config.Menu.Name", label: "DASC.Config.Menu.Label", hint: "DASC.Config.Menu.Hint",
    icon: "fa-solid fa-sliders", type: SettingsWindow, restricted: false
  });
}
