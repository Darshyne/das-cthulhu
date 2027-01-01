// DAS · Cthulhu — a quiet interface for Call of Cthulhu 7e. The system keeps every rule, roll and card.
import { MODULE_ID } from "./constants.mjs";
import { isCoC7 } from "./data/actor.mjs";
import { mountCharacterHud, renderCharacterHud } from "./ui/character-hud.mjs";
import { mountPartyHud, renderPartyHud } from "./ui/party-hud.mjs";
import { mountCombatHud, renderCombatHud } from "./ui/combat-hud.mjs";
import { refreshAllShadows, registerShadows } from "./shadows/shadows.mjs";
import { registerGroundMenu } from "./move/ground-menu.mjs";
import { registerSettings } from "./settings.mjs";
import { registerSettingsMenu } from "./ui/settings-window.mjs";
import { registerLightHooks } from "./data/lights.mjs";
import { registerCombatHooks } from "./data/combat.mjs";
import { registerWeaponSkill } from "./data/weapon-skill.mjs";
import { registerManeuverSocket } from "./data/maneuver.mjs";
import { registerReleaseTarget } from "./data/release-target.mjs";
import { installMotion } from "./move/motion.mjs";
import { registerRevealSocket } from "./sanity/reveal.mjs";
import { registerSanControls, registerSanRoll } from "./sanity/san-roll.mjs";
import { registerTrauma, TraumaWindow } from "./sanity/trauma.mjs";
import { registerAutoLoss } from "./sanity/auto-loss.mjs";
import { registerBoutExpiry } from "./sanity/bout.mjs";
import { clearHallucination, disguise, registerIllusions, removeDisguise, showOnlyTo } from "./illusion/illusion.mjs";
import { registerTokenMenu } from "./ui/token-menu.mjs";
import { registerMapZoom } from "./zoom/map-zoom.mjs";
import { registerShots } from "./fx/shots.mjs";
import { registerAim } from "./ui/aim.mjs";
import { refreshIcons, registerIcons } from "./data/icons.mjs";
import { refreshConditions, registerConditions } from "./system/conditions.mjs";
import { refreshChatCards, registerChatCards } from "./system/chat-cards.mjs";
import { refreshSheets, registerSheet } from "./system/sheet.mjs";

let pending = null;

/** Redraw the three HUDs once, shortly after the last change. */
function refresh() {
  clearTimeout(pending);
  pending = setTimeout(() => {
    try {
      // The Keeper sets what players get by default (a bare screen); each player may still show or hide their own bar.
      const own = game.settings.get(MODULE_ID, "hotbar");
      const hidden = (own === "hide") || ((own === "table") && !game.user.isGM && game.settings.get(MODULE_ID, "hideHotbar"));
      document.body.classList.toggle("dasc-no-hotbar", hidden);
      renderCharacterHud(); renderPartyHud(); renderCombatHud();
    }
    catch (error) { console.error(`${MODULE_ID} | HUD refresh failed`, error); }
  }, 40);
}

Hooks.once("init", () => {
  // Shadows are the Keeper's choice for the whole table; the rest redraws the HUDs.
  registerSettings({
    "*": refresh, contactShadows: refreshAllShadows, castShadows: refreshAllShadows, shadowStrength: refreshAllShadows,
    periodIcons: () => { refreshIcons(); refresh(); }, conditionIcons: refreshConditions,
    chatFonts: refreshChatCards, chatResults: refreshChatCards, chatFrames: refreshChatCards,
    sheetTheme: refreshSheets, equipmentGrid: refreshSheets
  });
  registerSettingsMenu();
  if ( !isCoC7() ) return;
  registerWeaponSkill();
  registerIcons();
  registerConditions();
  registerChatCards();
  registerSheet();
  registerShadows();
  registerLightHooks();
  installMotion();
  registerSanControls();
  registerIllusions();
  registerMapZoom();
});

Hooks.once("ready", () => {
  if ( !isCoC7() ) return;
  mountCharacterHud();
  mountPartyHud();
  mountCombatHud();
  registerGroundMenu();
  registerCombatHooks();
  registerManeuverSocket();
  registerRevealSocket();
  registerSanRoll();
  registerTrauma();
  registerTokenMenu();
  registerShots();
  registerAim();
  registerReleaseTarget();
  registerAutoLoss();
  registerBoutExpiry();

  // Handlers called by Claude through the universal connector (tool call-module-handler).
  const module = game.modules.get(MODULE_ID);
  // Hallucinations, for macros and Claude (call-module-api): tokens are given by UUID, investigators by actor id.
  const tokenAt = async uuid => (await fromUuid(uuid)) ?? null;
  const illusion = {
    showOnlyTo: async (tokenUuid, actorIds) => showOnlyTo(await tokenAt(tokenUuid), actorIds),
    vanish: async tokenUuid => clearHallucination(await tokenAt(tokenUuid)),
    revealToAll: async tokenUuid => clearHallucination(await tokenAt(tokenUuid), { reveal: true }),
    disguise: async (tokenUuid, { name, img, for: actorIds } = {}) => disguise(await tokenAt(tokenUuid), { name, img, for: actorIds }),
    removeDisguise: async tokenUuid => removeDisguise(await tokenAt(tokenUuid))
  };
  module.api = { ...(module.api ?? {}), illusion, connector: {
    /** Claude's three proposals for a « Contexte IA » request. */
    traumaIdeas: payload => {
      if ( !game.user.isGM ) return { ok: false, reason: "not-gm" };
      const app = TraumaWindow.instance ??= new TraumaWindow();
      return app.receiveIdeas(payload);
    }
  } };

  // Anything that can change what the HUDs show. Rendering is cheap: the DOM is only touched when the markup differs.
  const hooks = [
    "canvasReady", "controlToken", "updateActor", "updateToken", "createToken", "deleteToken",
    "createItem", "updateItem", "deleteItem", "updateUser", "userConnected",
    "createCombat", "updateCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant",
    "createChatMessage", "updateChatMessage", "deleteChatMessage",
    "collapseSidebar", "renderHotbar", "renderSceneNavigation", "renderSceneControls"
  ];
  for ( const hook of hooks ) Hooks.on(hook, refresh);
  refresh();
});
