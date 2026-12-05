export const MODULE_ID = "das-cthulhu";
export const SYSTEM_ID = "CoC7";

/** CoC ID of the Spot Hidden skill (works whatever the sheet's language). */
export const SPOT_HIDDEN = "i.skill.spot-hidden";

export const t = (key, data) => (data ? game.i18n.format(`DASC.${key}`, data) : game.i18n.localize(`DASC.${key}`));
export const setting = key => game.settings.get(MODULE_ID, key);
export const escape = text => foundry.utils.escapeHTML(String(text ?? ""));
