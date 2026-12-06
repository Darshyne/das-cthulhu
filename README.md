# DAS · Cthulhu

A quiet, atmospheric interface for **Call of Cthulhu 7e** on Foundry VTT V14 (system CoC7 9.2+), in one module.
The system keeps every rule, roll and chat card: this module only shows things and presses the system's own buttons.
No figures on screen: this is a game of mood first.

## What it does

- **Character HUD** — a round portrait under glass. Wounds rise in red inside it; the green ring around it is
  today's sanity margin, and the portrait shivers faintly once half of it is gone (can be turned off). The HUD can
  be hidden.
- **Hands** — two circles for what the investigator holds. Click a weapon to attack, right-click to reload, put
  away or change object. Click a lamp, torch, lantern or candle to light it on the token.
- **Magnifier and die** — Spot Hidden in one click; the die opens every roll of the sheet.
- **Answers to an attack** — Dodge, Fight back, Maneuver and No response appear only while a melee card of the
  system waits for the character, and press that card's buttons.
- **Party frames** — portrait and name; HP, SAN and MP on hover, for the Keeper and for a player's own character.
- **Combat strip** — order of action, firearm ready, end of turn.
- **Token shadows** — a contact shadow, and shadows cast by the scene's and hand-held lights.
- **Right-click on the map** — "Go here", with a path around walls; "Light this way" when a flashlight is lit.
- **Right-click on another token** — attack it; a firearm lists its firing modes (single shot, multiple shots,
  burst, full auto) and sets the chosen one on the system's card.
- **Flashlights light in a cone**, turned towards the walk; the token's picture stays upright.
- **Gun out or lowered** — a firearm's right-click menu draws or lowers it, in or out of combat; a lowered gun is
  greyed, and a gun that is out gives the system's "gun ready" initiative when the combat starts.
- **Keeper** — right-click a portrait (central or party frame) to set hit points and sanity through the system.
- **Players' macro bar hidden** by default (Keeper's setting); a "DAS · Cthulhu" button sits in the sidebar's
  Settings tab.
- **Settings window** — one button in Foundry's settings: Interface, Lights, Shadows, Map; what the Keeper sets
  for the whole table, and what each player sets for their own machine.

## Install

Copy or link the `module/` folder into `Data/modules/das-cthulhu`, then enable **DAS · Cthulhu** in a CoC7 world.
Or install it from this manifest: `https://github.com/Darshyne/das-cthulhu/releases/latest/download/module.json`.

## For authors

- Hands are stored on the actor (`flags.das-cthulhu.hands`).
- A light source is recognised by its name (flashlight, lantern, candle, match, torch, lamp, in English or
  French); an item can carry its own token light in `flags.das-cthulhu.light`.
- Code and comments in English; texts in `module/lang/` (en, fr).

MIT licence.
