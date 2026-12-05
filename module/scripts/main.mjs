// DAS · Cthulhu — a quiet interface for Call of Cthulhu 7e. The system keeps every rule, roll and card.
import { MODULE_ID } from "./constants.mjs";
import { isCoC7 } from "./data/actor.mjs";
import { mountCharacterHud, renderCharacterHud } from "./ui/character-hud.mjs";
import { mountPartyHud, renderPartyHud } from "./ui/party-hud.mjs";
import { mountCombatHud, renderCombatHud } from "./ui/combat-hud.mjs";
import { refreshAllShadows, registerShadows } from "./shadows/shadows.mjs";
import { registerGroundMenu } from "./move/ground-menu.mjs";

let pending = null;

/** Redraw the three HUDs once, shortly after the last change. */
function refresh() {
  clearTimeout(pending);
  pending = setTimeout(() => {
    try { renderCharacterHud(); renderPartyHud(); renderCombatHud(); }
    catch (error) { console.error(`${MODULE_ID} | HUD refresh failed`, error); }
  }, 40);
}

Hooks.once("init", () => {
  const world = (key, name) => game.settings.register(MODULE_ID, key, {
    name: `DASC.Settings.${name}.Name`, hint: `DASC.Settings.${name}.Hint`,
    scope: "client", config: true, type: Boolean, default: true, onChange: refresh
  });
  world("tremor", "Tremor");
  world("party", "Party");
  world("combat", "Combat");
  // Shadows are the Keeper's choice for the whole table.
  for ( const [key, name] of [["contactShadows", "ContactShadows"], ["castShadows", "CastShadows"]] ) {
    game.settings.register(MODULE_ID, key, {
      name: `DASC.Settings.${name}.Name`, hint: `DASC.Settings.${name}.Hint`,
      scope: "world", config: true, type: Boolean, default: true, onChange: refreshAllShadows
    });
  }
  if ( isCoC7() ) registerShadows();
  for ( const key of ["hudHidden", "partyHidden"] ) {
    game.settings.register(MODULE_ID, key, { scope: "client", config: false, type: Boolean, default: false, onChange: refresh });
  }
});

Hooks.once("ready", () => {
  if ( !isCoC7() ) return;
  mountCharacterHud();
  mountPartyHud();
  mountCombatHud();
  registerGroundMenu();

  // Anything that can change what the HUDs show. Rendering is cheap: the DOM is only touched when the markup differs.
  const hooks = [
    "canvasReady", "controlToken", "updateActor", "updateToken", "createToken", "deleteToken",
    "createItem", "updateItem", "deleteItem", "updateUser",
    "createCombat", "updateCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant",
    "createChatMessage", "updateChatMessage", "deleteChatMessage",
    "collapseSidebar", "renderHotbar", "renderSceneNavigation", "renderSceneControls"
  ];
  for ( const hook of hooks ) Hooks.on(hook, refresh);
  refresh();
});
