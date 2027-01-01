// Every setting of the module, and the plan of the settings window (tabs, then "whole table" / "this machine").
// Settings stay out of Foundry's own list: one button there opens the window.
import { MODULE_ID } from "./constants.mjs";

const bool = (key, scope, fallback = true) => ({ key, scope, type: Boolean, default: fallback });
const range = (key, scope, fallback, min, max, step) => ({ key, scope, type: Number, default: fallback, range: { min, max, step } });

/** The art deco frames of the party portraits (styles in party-hud.css, `.f-<id>`). */
export const FRAMES = ["step", "cut", "arch", "tower", "sun", "chev", "oval", "block", "brass", "tentacles", "corrupted"];
const choice = (key, scope, fallback, ids, group) => ({ key, scope, type: String, default: fallback,
  choices: Object.fromEntries(ids.map(id => [id, `DASC.${group}.${id}`])) });

/** Kinds of full-screen card; each has its own visual (looping video, e.g. Winemancer), sound, volume and shake. */
export const FX_KINDS = ["San", "Crisis", "Hallucination"];
const fxSettings = kind => [
  { key: `fx${kind}Overlay`, scope: "world", type: String, default: "", file: "video" },
  { key: `fx${kind}Sound`, scope: "world", type: String, default: "", file: "audio" },
  range(`fx${kind}Volume`, "world", 0.8, 0, 1, 0.05),
  bool(`fx${kind}Shake`, "world", kind === "Crisis")
];

/** @type {Array<{id: string, icon: string, settings: object[]}>} */
export const TABS = [
  { id: "Interface", icon: "fa-solid fa-user-circle", settings: [
    bool("hideHotbar", "world"),
    choice("hotbar", "client", "table", ["table", "show", "hide"], "Hotbar"),
    range("hudScale", "client", 1, 0.7, 1.4, 0.05),
    bool("tremor", "client"),
    bool("party", "client"),
    range("partyScale", "client", 1, 0.7, 1.8, 0.1),
    choice("partyFrame", "world", "step", FRAMES, "Frame"),
    bool("combat", "client"),
    bool("aim", "client"),
    bool("releaseTarget", "client"),
    bool("periodIcons", "world")
  ] },
  { id: "System", icon: "fa-solid fa-id-card", settings: [
    bool("conditionIcons", "world"),
    bool("chatFonts", "world"),
    bool("chatResults", "world"), bool("chatFrames", "world"),
    choice("sheetTheme", "world", "system", ["system", "horror"], "SheetTheme"), bool("equipmentGrid", "client", false)
  ] },
  { id: "Lights", icon: "fa-solid fa-lightbulb", settings: [
    range("flashlightAngle", "world", 55, 30, 120, 5),
    range("lightRange", "world", 1, 0.5, 2, 0.1),
    bool("coneFollows", "world"),
    bool("uprightImage", "world")
  ] },
  { id: "Shadows", icon: "fa-solid fa-circle-half-stroke", settings: [
    bool("contactShadows", "world"),
    bool("castShadows", "world"),
    range("shadowStrength", "world", 1, 0.4, 1.6, 0.1)
  ] },
  { id: "Sanity", icon: "fa-solid fa-brain", settings: [
    { key: "sanSignature", scope: "world", type: String, default: "Gardien · Darshyne" },
    bool("sanAutoLoss", "world"),
    ...FX_KINDS.flatMap(kind => fxSettings(kind))
  ] },
  { id: "Shots", icon: "fa-solid fa-gun", settings: [
    bool("shotAnimations", "client"),
    bool("shotSounds", "client"),
    range("shotVolume", "client", 0.8, 0, 1, 0.05)
  ] },
  { id: "Map", icon: "fa-solid fa-map-location-dot", settings: [
    bool("smoothMovement", "world"),
    bool("groundMenu", "client"),
    bool("attackMenu", "client"),
    { ...bool("keeperMenu", "client"), keeper: true }
  ] }
];

export const ALL_SETTINGS = TABS.flatMap(tab => tab.settings);
const label = key => key.charAt(0).toUpperCase() + key.slice(1);
export const nameOf = entry => `DASC.Settings.${label(entry.key)}.Name`;
export const hintOf = entry => `DASC.Settings.${label(entry.key)}.Hint`;

/** @param {Record<string, Function>} onChange  What to refresh when a setting changes, by key ("*" for the others). */
export function registerSettings(onChange) {
  for ( const entry of ALL_SETTINGS ) {
    game.settings.register(MODULE_ID, entry.key, {
      name: nameOf(entry), hint: hintOf(entry), scope: entry.scope, config: false,
      type: entry.type, default: entry.default, range: entry.range, choices: entry.choices,
      onChange: onChange[entry.key] ?? onChange["*"]
    });
  }
  for ( const key of ["hudHidden", "partyHidden"] ) {
    game.settings.register(MODULE_ID, key, { scope: "client", config: false, type: Boolean, default: false, onChange: onChange["*"] });
  }
}
