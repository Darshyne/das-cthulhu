# DAS · Cthulhu

A quiet, atmospheric interface for **Call of Cthulhu 7e** on Foundry VTT V14 (system CoC7 9.2+), in one module.
The system keeps every rule, roll and chat card: this module only shows things and presses the system's own buttons.
No figures on screen: this is a game of mood first.

## What it does

- **Character HUD** — a round portrait under glass. Wounds rise in red inside it; the green ring around it is
  today's sanity margin, and the portrait shivers faintly once half of it is gone (can be turned off). The HUD can
  be hidden.
- **Hands** — two circles for what the investigator holds. Click a weapon to attack, right-click to reload, put
  away or change object, or attack with bare hands, always offered even with a weapon equipped. Click a lamp, torch, lantern or candle to light it on the token.
- **Magnifier and die** — Spot Hidden in one click; the die turns under the mouse and opens every roll of the sheet.
- **Answers to an attack** — Dodge, Fight back, Maneuver and No response appear only while a melee card of the
  system waits for the character, and press that card's buttons. Flat drawings, of the same hand as the states.
- **Party frames** — portrait and name; HP, SAN and MP on hover, for the Keeper and for a player's own character.
- **Combat strip** — order of action, firearm ready, end of turn.
- **Token shadows** — a contact shadow, and shadows cast by the scene's and hand-held lights.
- **Right-click on the map** — "Go here", with a path around walls; "Light this way" when a flashlight is lit.
- **Right-click on another token** — attack it; a firearm lists its firing modes (single shot, multiple shots,
  burst, full auto) and sets the chosen one on the system's card. For multiple shots and full auto, − and + choose how
  many bullets leave, within the weapon's rate and what is left in the magazine: the shots are already loaded on the
  card, only its last button remains to fire. The same rows are in a held firearm's right-click menu once a single
  target is set. The punch is always offered, whatever the hands hold; an investigator or NPC without one on their sheet
  gets it at the first blow, tied to their own Brawl skill; a punch that lost its skill is tied to it again.
- **Aiming reticle** — a weapon used from the HUD without a target asks for one: hold the button on a token, a circle fills
  around the reticle, then the attack leaves. With a firearm that can shoot several times, each short click on the target is
  one bullet, each short right click takes one back; hold (or press Enter) to fire: the card opens, shots loaded. Held on the
  empty map, it attacks without a target. Holding the right button or Escape gives up; a setting turns the reticle off.
- **Weapon without a skill** — an imported weapon may have lost its link to a skill, and the system then opens a card that
  cannot be played. A clear warning names the weapon instead, wherever the attack comes from (HUD, token menu, link, macro).
- **Target released** — once an attack is rolled (firearm, melee or maneuver, wherever it was opened from), its target is no
  longer targeted. Each player can turn this off.
- **Shots seen and heard** (optional modules below) — when the shots of the system's ranged card are rolled, and once the
  3D dice have settled: muzzle flash, bullet, impact and gunshot, one bullet after the other, on the target when it
  hits and beside it when it misses. Bursts and full auto fire at the pace of an automatic weapon; a jammed weapon only
  clicks. The kind of weapon (handgun, rifle, shotgun, submachine gun, machine gun, bow, thrown knife, spear or rock) is
  read from its skill, then from its name in English or French. Everyone looking at the scene sees the same shot; each
  player sets sounds, animations and volume for their own machine.
- **Maneuver** — on the same menu. The defender's player (or the Keeper) chooses Dodge or Fight back, then the
  system's opposed card opens with both sides on it, one penalty die per point of Build the target has above the
  attacker (two at most; from three points a warning says the target is too big). A Keeper must be connected.
- **Flashlights light in a cone**, turned towards the walk; the token's picture stays upright.
- **Gun out or lowered** — a firearm's right-click menu draws or lowers it, in or out of combat; a lowered gun is
  greyed, and a gun that is out gives the system's "gun ready" initiative when the combat starts.
- **Hallucinations** — the Keeper can show a token to some investigators only (hidden from the others), or make a
  token pass for another (name and image), for every player or for some investigators only. Only what each client
  shows changes: nothing is written on the token but two flags, and with the module off the token simply stays hidden.
  The Keeper sees a small violet (seen by some) or green (disguised) dot on such tokens.
- **Keeper's right-click on a token** — opens the DAS menu instead of Foundry's HUD: ask for a sanity roll or a trauma
  with that token's investigator ticked, hallucination, disguise (search an identity among the scene's tokens, the
  world's actors and the actor compendiums), private message, and an entry for Foundry's token HUD. Shift +
  right-click still opens the HUD; a setting turns the menu off.
- **Private message** — always from the Keeper (signed like the sanity rolls): a whisper card in the chat and a
  full-screen card, to the players of that investigator, or to the investigators the Keeper ticks for any other token.
- **Keeper** — right-click a portrait (central or party frame) to set hit points and sanity through the system.
- **Map that changes with the zoom** — a tile or a journal pin can fade in at one zoom and out at another, set in its
  own window; a pin can also keep the same size on screen. Hide a detailed
  tile with the core's eye and the place is closed to the players: they still zoom, the detail does not change. Lay a
  detailed plan over a wide map and it appears as the view comes down. In the scene's settings, FXMaster's clouds part
  and two ambient sounds (from afar, up close) cross-fade with the zoom. Each player's own camera drives what they see.
- **Players' macro bar hidden** by default (Keeper's setting); a "DAS · Cthulhu" button sits in the sidebar's
  Settings tab.
- **Period icons** — a weapon still wearing a stock icon (Foundry's library, the system's, a pictogram) shows a picture
  of its own model wherever it appears: sheets, chat cards, hands, menus. Recognised by CoC ID, then by name in English or
  French, and by its skill. Handguns, long guns, melee weapons (a long one's icon shows its telling part only), light sources, clothes, books, investigation gear, camping, toilet and medical goods, tools, luggage, vehicles, spells (a pentagram, one colour and one sign for each type of spell). Nothing is written in the item, a picture chosen by the Keeper is
  never replaced, and one setting turns it all off.
- **Engraved states** — prone, dying, bout of madness…: a flat, woodcut-like icon takes the place of the system's on tokens,
  sheets, the token HUD's palette and the combat tracker. A state whose drawing is not made yet keeps the system's icon.
  Nothing is written in the world, and one setting turns it off.
- **« Horror » sheet theme** — fog, torn paper, photographs and art deco titles on the investigator sheet, the same whether the
  interface is light or dark. Chosen for the table in the module's settings, or by each player in the sheet configuration.
- **Sheet fonts in the chat** — messages and roll cards are written with the investigator sheet's fonts, a custom sheet font
  included. One setting turns it off.
- **Engraved results in the chat** — a roll's result is printed in ink on the parchment, one ink and one to three
  rules for each level of success; a critical and a fumble stand out in negative. One setting turns it off.
- **Engraved buttons and frames in the chat** — buttons are flat plates with a clean line, a chosen option turns negative, labels lose their
  box, grooves become cut rules; hatching in the margin marks what only the Keeper sees. One setting turns it off.
- **Settings window** — one button in Foundry's settings: Interface, Lights, Shadows, Shots, Map…; what the Keeper sets
  for the whole table, and what each player sets for their own machine.

## Install

Copy or link the `module/` folder into `Data/modules/das-cthulhu`, then enable **DAS · Cthulhu** in a CoC7 world.
Or install it from this manifest: `https://github.com/Darshyne/das-cthulhu/releases/latest/download/module.json`.

### Optional modules

Nothing is required. For the ranged attacks, install and enable:

- [Sequencer](https://foundryvtt.com/packages/sequencer), which plays the effects: without it nothing is shown or heard;
- **JB2A**, free or Patreon, for the images (a thrown spear or rock is only drawn with the Patreon version);
- **PSFX** for the sounds.

What is missing is simply not played. No file of these packs is included here.

## For authors

- A weapon can choose what it plays in `flags.das-cthulhu.shot`: a kind (`handgun`, `rifle`, `shotgun`, `smg`,
  `machinegun`, `bow`, `knife`, `spear`, `rock`), `"none"` for silence, or `{ kind, sound, projectile }` where
  `sound` and `projectile` are Sequencer database names or file paths. From a macro:
  `item.setFlag("das-cthulhu", "shot", { kind: "rifle", sound: "sounds/my-rifle.ogg" })`.
- A weapon can choose its picture in `flags.das-cthulhu.icon`: `"none"` (never replaced), a name of the list in
  `scripts/data/icons.mjs` (`"luger-p08"`, `"lever-action"`, even over a picture of its own), or the path of any picture.
- New pictures: drop them in `art/icons/weapons/` under the name of what they show (`auto-45.png`…), then run
  `node tools/build-icons.mjs` (needs ffmpeg; `--all` after changing a long gun's or blade's framing in `LONGGUN_CROPS` / `MELEE_CROPS`): a picture painted on flat black is cut out, one that already has
  transparency is kept as it is; then square around the object, 256 px, WebP, and the list the module reads.
- The look of the CoC7 system itself (states, chat cards) is a section of its own: `scripts/system/`,
  `styles/system/`, specified in `docs/SPEC-SYSTEM-UI.md`. State icons go in `art/icons/conditions/`, roll marks in `art/icons/results/` and
  answers to an attack in `art/icons/reactions/`, drawn light on black.
- One stylesheet per element in `module/styles/`, loaded in the order of `module.json`.
- The hook `das-cthulhu.shot` is called on each client for every bullet or dry click it plays.
- Hands are stored on the actor (`flags.das-cthulhu.hands`).
- Hallucinations are token flags: `flags.das-cthulhu.seenBy` (actor ids; the token is `hidden`) and
  `flags.das-cthulhu.disguise` (`{ name, img, for }`). From a macro: `game.modules.get("das-cthulhu").api.illusion`
  — `showOnlyTo(tokenUuid, actorIds)`, `vanish(tokenUuid)`, `revealToAll(tokenUuid)`,
  `disguise(tokenUuid, { name, img, for })`, `removeDisguise(tokenUuid)`.
- A light source is recognised by its name (flashlight, lantern, candle, match, torch, lamp, in English or
  French); an item can carry its own token light in `flags.das-cthulhu.light`.
- Code and comments in English; texts in `module/lang/` (en, fr).

MIT licence.

The titles of the investigator sheet use [Oranienbaum](https://fonts.google.com/specimen/Oranienbaum), by Oleg Pospelov and Jovanny Lemonad,
SIL Open Font License 1.1 (`module/assets/fonts/oranienbaum-OFL.txt`).
