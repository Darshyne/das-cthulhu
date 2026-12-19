// The Keeper's right-click menu on a token (opened by ground-menu.mjs): a sanity roll or a trauma for its investigator
// (preselected in the windows), hallucination (seen only by some investigators), disguise, private message, and
// Foundry's own token HUD, which the Keeper's right-click no longer opens by itself (Shift + right-click still does).
import { setting, t } from "../constants.mjs";
import { connectedPlayers } from "../sanity/reveal.mjs";
import { SanRollWindow } from "../sanity/san-roll.mjs";
import { TraumaWindow } from "../sanity/trauma.mjs";
import { clearHallucination, disguiseDialog, disguiseOf, hallucinationDialog, hallucinationOf, playerOwners,
  removeDisguise } from "../illusion/illusion.mjs";
import { whisperDialog } from "./whisper.mjs";

/** The players of a token, warned about when none is connected (the windows only list connected players). */
function ownersFor(tokenDoc) {
  const owners = playerOwners(tokenDoc).map(u => u.id);
  const online = connectedPlayers().map(p => p.id);
  if ( !owners.some(id => online.includes(id)) ) ui.notifications.warn(t("Keeper.Offline", { name: tokenDoc.name }));
  return owners;
}

/** @returns {Array<object>} menu entries (see openMenu) for the Keeper, about this token. */
export function keeperEntries(token) {
  if ( !game.user.isGM ) return [];
  const doc = token.document;
  const entries = [];
  if ( playerOwners(doc).length ) {
    entries.push({ heading: true, label: t("Keeper.Investigator") });
    entries.push({ label: t("Keeper.SanRoll"), icon: "fa-brain", callback: () => SanRollWindow.open({}, { only: ownersFor(doc) }) });
    entries.push({ label: t("Keeper.Trauma"), icon: "fa-head-side-virus", callback: () => TraumaWindow.open({ only: ownersFor(doc) }) });
  }
  entries.push({ heading: true, label: t("Keeper.Illusions") });
  entries.push({ label: t(hallucinationOf(doc) ? "Keeper.SeenByChange" : "Keeper.SeenBy"), icon: "fa-eye-low-vision",
    callback: () => hallucinationDialog(doc) });
  if ( hallucinationOf(doc) ) {
    entries.push({ label: t("Keeper.Vanish"), icon: "fa-ghost", callback: () => clearHallucination(doc) });
    entries.push({ label: t("Keeper.RevealAll"), icon: "fa-eye", callback: () => clearHallucination(doc, { reveal: true }) });
  }
  entries.push({ label: t(disguiseOf(doc) ? "Keeper.DisguiseChange" : "Keeper.Disguise"), icon: "fa-masks-theater",
    callback: () => disguiseDialog(doc) });
  if ( disguiseOf(doc) ) entries.push({ label: t("Keeper.Undisguise"), icon: "fa-face-meh-blank", callback: () => removeDisguise(doc) });
  entries.push({ heading: true, label: t("Keeper.Talk") });
  entries.push({ label: t("Whisper.Entry"), icon: "fa-envelope", callback: () => whisperDialog(token) });
  // Foundry's HUD (visibility, states, combat…), for a token on the canvas.
  if ( token.layer?.hud ) {
    entries.push({ heading: true, label: t("Keeper.Token") });
    entries.push({ label: t("Keeper.Hud"), icon: "fa-sliders", callback: () => {
      if ( token.destroyed ) return;
      token.control({ releaseOthers: true });
      token.layer.hud.bind(token);
    } });
  }
  return entries;
}

/** Whether this right-click opens the Keeper's menu: Keeper, setting on, no Shift (Shift keeps Foundry's HUD). */
export function keeperMenuWanted(event) {
  return game.user.isGM && !event?.shiftKey && setting("keeperMenu");
}

/**
 * Foundry opens its token HUD on a right-click only when `_canHUD` allows it: held back for the Keeper, whose
 * right-click opens the DAS menu instead. The menu's « Token HUD » entry opens it all the same.
 */
export function registerTokenMenu() {
  const proto = foundry.canvas.placeables.Token.prototype;
  const original = proto._canHUD;
  proto._canHUD = function(user, event) {
    if ( (user === game.user) && keeperMenuWanted(event) ) return false;
    return original.call(this, user, event);
  };
}
