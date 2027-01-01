// The investigator sheet: the « Horror » theme (foggy night, torn paper and photographs, the same whether the interface is light or
// dark), and the Equipment tab shown as compartments instead of a list.
// styles/system/sheet.css draws the theme; this offers it, puts it on and prepares the Equipment tab. Spec: docs/SPEC-SYSTEM-UI.md.
import { MODULE_ID, setting, t } from "../constants.mjs";

const THEME = "horror", GRID = "dasc-grid";
const SHEET = "CoC7.CoC7ModelsActorCharacterSheetV3";

const isInvestigator = app => app.element?.classList.contains("investigator") && (app.document?.type === "character");

export function refreshSheets() {
  for ( const app of foundry.applications.instances.values() ) if ( isInvestigator(app) ) prepareSheet(app);
}

/** « Horror » beside Light and Dark in Foundry's own sheet configuration: each player's choice, for one investigator or for all. */
function offerTheme() {
  const sheet = CONFIG.Actor.sheetClasses.character?.[SHEET];
  if ( sheet?.themes ) sheet.themes = { ...sheet.themes, [THEME]: "DASC.SheetTheme.horror" };
}

/** The player's own choice first, else the table's. */
function isHorror(app) {
  const own = foundry.applications.apps.DocumentSheetConfig.getSheetThemeForDocument(app.document);
  return (own || setting("sheetTheme")) === THEME;
}

/** Horror is drawn over the system's dark theme, whatever the interface's: the sheet carries both classes. */
function applyTheme(app) {
  const classes = app.element.classList, horror = isHorror(app);
  if ( horror === (classes.contains(`theme-${THEME}`) && classes.contains("theme-dark")) ) return;
  classes.remove("themed", "theme-light", "theme-dark", `theme-${THEME}`);
  if ( horror ) classes.add("themed", "theme-dark", `theme-${THEME}`);
  else {
    const own = foundry.applications.apps.DocumentSheetConfig.getSheetThemeForDocument(app.document);
    if ( own ) classes.add("themed", `theme-${own}`);
  }
}

/** The button of the Equipment tab: compartments or list, each player's own choice. */
function addViewButton(tab) {
  const header = tab.querySelector(":scope > .tab-header");
  if ( !header || header.querySelector(".dasc-view") ) return;
  const button = document.createElement("a");
  button.className = "item-control dasc-view";
  button.setAttribute("role", "button");
  button.dataset.action = "dascEquipmentView"; // the system hides every .item-control without an action
  button.append(document.createElement("i"));
  button.addEventListener("click", () => game.settings.set(MODULE_ID, "equipmentGrid", !setting("equipmentGrid")));
  header.append(button);
}

/** A cell shows the picture and the name; the system writes « 12 x Matches » in one text, so the count is set apart. */
function prepareItem(row) {
  if ( row.dataset.dascReady ) return;
  row.dataset.dascReady = "1";
  const name = row.querySelector(":scope > .item-name"), item = fromUuidSync(row.dataset.itemUuid);
  if ( !name || !item ) return;
  row.dataset.dascType = item.type;
  const quantity = Number(item.system.quantity), text = name.firstChild;
  if ( (item.type === "item") && (text?.nodeType === Node.TEXT_NODE) ) {
    const at = text.data.lastIndexOf(item.name);
    if ( at > 0 ) {
      const count = document.createElement("span");
      count.className = "dasc-count";
      count.textContent = text.data.slice(0, at);
      text.data = text.data.slice(at);
      name.prepend(count);
    }
    if ( quantity !== 1 ) row.dataset.dascQuantity = item.system.quantity;
  }
  // In a cell the picture is the item: it answers like its name. In the list it stays inert, as the system has it.
  const picture = row.querySelector(":scope > .item-image");
  for ( const type of ["click", "dblclick"] ) picture?.addEventListener(type, () => {
    if ( picture.closest(`.${GRID}`) ) name.dispatchEvent(new MouseEvent(type, { bubbles: false }));
  });
}

function prepareEquipment(app) {
  const tab = app.element.querySelector(".sheet-body > .tab.possessions");
  if ( !tab ) return;
  const grid = setting("equipmentGrid");
  addViewButton(tab);
  const button = tab.querySelector(".dasc-view");
  if ( button ) {
    button.firstChild.className = `fa-solid ${grid ? "fa-list" : "fa-table-cells-large"} fa-fw`;
    button.dataset.tooltip = button.ariaLabel = t(grid ? "Sheet.ShowList" : "Sheet.ShowGrid");
  }
  tab.classList.toggle(GRID, grid);
  for ( const row of tab.querySelectorAll(".gear li.item") ) prepareItem(row);
}

/** The ribbons, « Clear all conditions » and « Add a section » only show a picture: the name is their tooltip. The system names the small ribbons only. */
function nameRibbons(app) {
  const look = isHorror(app);
  for ( const ribbon of app.element.querySelectorAll("nav.sheet-tabs .tab:not(.small-ribbon), :is(.keeper, .background) > .tab-header .item-control:is(button, .button)") ) {
    const name = ribbon.textContent.trim();
    if ( look && name ) ribbon.dataset.tooltip = name;
    else delete ribbon.dataset.tooltip;
  }
}

/** How full each of the four gauges is, from 0 to 1. */
function fillGauges(app) {
  for ( const box of app.element.querySelectorAll(".secondary-attribute") ) {
    const value = parseFloat(box.querySelector(".attribute-value")?.value), total = parseFloat(box.querySelector(".attribute-total")?.value);
    box.style.setProperty("--dasc-fill", total > 0 ? Math.clamp(value / total, 0, 1) || 0 : 0);
  }
}

function prepareSheet(app) {
  applyTheme(app);
  nameRibbons(app);
  fillGauges(app);
  prepareEquipment(app);
}

export function registerSheet() {
  Hooks.once("ready", offerTheme); // the system's sheets are registered by then
  Hooks.on("renderApplicationV2", app => { if ( isInvestigator(app) ) prepareSheet(app); });
}
