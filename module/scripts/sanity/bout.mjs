// Duration and state of a bout of madness sent from the Traumas window (user's request, 2026-12-19).
// The Keeper's client rolls the duration (1D10, rounds in real time or hours in summary) as the bout is sent, so the
// player has no roll to make; the drawn text gets that figure in place of its own 1D10. The investigator then gets
// CoC7's own « Temporary insanity » state (`Actor#conditionsSet`), shown on the sheet and the token, with that duration:
// in combat Foundry counts the rounds down; out of combat it only counts them when a round has a length in world time
// (Calendaria sets CONFIG.time.roundTime to 6 s; core's default is 0, and then the state stays until the Keeper's
// « End of bout », `endBout`). When the duration runs out Foundry only marks the effect
// expired; the active Keeper's client then lifts the state, so the token icon goes.
import { t } from "../constants.mjs";

export const TEMPO_INSANE = "tempoInsane";

/** Roll the duration of a bout for the Keeper's eyes only (GM roll message). */
export async function rollBoutDuration(kind, name) {
  const roll = await new Roll("1d10").evaluate();
  await roll.toMessage({ flavor: t("Trauma.DurationFlavor", { name, unit: t(kind === "hours" ? "Trauma.Hours" : "Trauma.Rounds") }) },
    { messageMode: "gm" });
  return roll.total;
}

/** A 1D10 duration in a drawn text: an inline roll of 1d10, or « 1D10 » followed by a time unit. */
const INLINE_1D10 = /\[\[\s*(?:\/(?:r|roll|gmr|br|sr)\s+)?1d10\s*\]\](?:\{[^}]*\})?/gi;
const PLAIN_1D10 = /\b1d10\b(?=\s*(?:rounds?|tours?|heures?|hours?|minutes?))/gi;

/**
 * The text of a bout with its duration fixed: every 1D10 duration of the drawn text becomes the rolled figure, and a
 * « Duration: n rounds » line is added when the text gave none. With `value` null (not rolled yet: the Keeper's
 * preview), the line says the roll comes at sending.
 */
export function withDuration(html, kind, value) {
  if ( !["rounds", "hours"].includes(kind) ) return html;
  const shown = value == null ? "1D10" : `<strong>${value}</strong>`;
  const note = value == null ? ` <em>${t("Trauma.RolledAtSending")}</em>` : "";
  let found = false;
  const fixed = String(html ?? "").replace(INLINE_1D10, () => { found = true; return shown; })
    .replace(PLAIN_1D10, m => { found = true; return shown; });
  // The text gives the duration: the Keeper's preview only says it is rolled at sending.
  if ( found ) return value == null ? fixed.replace(/(1D10\s*(?:rounds?|tours?|heures?|hours?|minutes?)?)/i, `$1${note}`) : fixed;
  const key = kind === "hours" ? "Trauma.DurationHours" : "Trauma.DurationRounds";
  return `${fixed}<p class="dasc-duration">${t(key, { roll: shown })}${note}</p>`;
}

/** Put CoC7's « Temporary insanity » state on the investigator for that duration. */
export async function startBout(actor, kind, value) {
  if ( !actor?.conditionsSet ) return;
  await actor.conditionsSet([TEMPO_INSANE], { realTime: kind === "rounds", duration: value });
}

/**
 * The investigator's bout state, or null: the effect and what is left of it. A real-time bout is told in rounds: when a
 * module gives a round a length (Calendaria: CONFIG.time.roundTime = 6 s), Foundry turns the rounds into seconds.
 */
export function boutOf(actor) {
  const effect = actor?.effects?.find(e => e.statuses?.has(TEMPO_INSANE));
  if ( !effect && !actor?.system?.conditions?.[TEMPO_INSANE]?.value ) return null;
  const d = effect?.duration ?? {};
  const roundTime = Number(CONFIG.time?.roundTime) || 0;
  let left = d.label ?? "";
  if ( effect?.flags?.CoC7?.realTime === true ) {
    const rounds = d.units === "rounds" ? d.remaining : (roundTime && Number.isFinite(d.secondsRemaining) ? Math.ceil(d.secondsRemaining / roundTime) : null);
    if ( Number.isFinite(rounds) && rounds > 0 ) left = t(rounds === 1 ? "Trauma.RoundLeft" : "Trauma.RoundsLeft", { n: rounds });
  }
  return { effect, left };
}

/** Lift the state (Keeper's « End of bout », or the duration ran out). */
export async function endBout(actor) {
  if ( actor?.conditionsUnset ) await actor.conditionsUnset([TEMPO_INSANE]);
}

export function registerBoutExpiry() {
  Hooks.on("updateActiveEffect", (effect, changes) => {
    if ( game.users.activeGM?.id !== game.user.id ) return;
    if ( foundry.utils.getProperty(changes, "duration.expired") !== true || !effect.statuses?.has(TEMPO_INSANE) ) return;
    const actor = effect.parent;
    if ( actor instanceof Actor ) endBout(actor);
  });
}
