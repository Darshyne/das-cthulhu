// The look of the CoC7 system — chat: messages written with the investigator sheet's fonts, roll results, buttons and frames
// flat and engraved; over them, the « Horror » theme's own materials.
// The style sheets do it (styles/system/chat-*.css); the theme of the table switches them, and names the level of a firearm's shot, which the
// system only writes in the text of its line. Spec: docs/SPEC-SYSTEM-UI.md.
import { setting } from "../constants.mjs";

/** Mark of a roll result (art/icons/results/<name>.png) → the system's icon it takes the place of (chat-results.css). */
export const RESULT_PICTURES = { success: "fa-star", critical: "fa-medal", failure: "fa-spider", fumble: "fa-skull" };

/** Classes of the page that the style sheets wait for → the themes that wear them. « default » is the system's own chat. */
const LOOKS = {
  "dasc-chat-fonts": ["chat", "horror"], "dasc-chat-results": ["chat", "horror"], "dasc-chat-frames": ["chat", "horror"],
  "dasc-chat-horror": ["horror"]
};

/** Level of a success → the system's words for it. Critical has its own class already. */
const LEVELS = { hard: "CoC7.HardSuccess", extreme: "CoC7.ExtremeSuccess" };

export function refreshChatCards() {
  const theme = setting("theme");
  for ( const [name, themes] of Object.entries(LOOKS) ) document.body.classList.toggle(name, themes.includes(theme));
}

export function registerChatCards() {
  refreshChatCards();
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for ( const line of html.querySelectorAll(".ranged-results .dice-formula.success") ) {
      const level = Object.keys(LEVELS).find(id => line.textContent.includes(`(${game.i18n.localize(LEVELS[id])})`));
      if ( level ) line.dataset.dascLevel = level;
    }
  });
}
