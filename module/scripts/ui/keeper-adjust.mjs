// Keeper only: set an investigator's hit points and sanity from a portrait. The values go through the system's
// own setters, which keep the day's sanity loss and the wound states.
import { SYSTEM_ID, escape, t } from "../constants.mjs";

export async function adjustVitals(actor) {
  if ( !game.user.isGM || !actor ) return;
  const { hp, san } = actor.system?.attribs ?? {};
  const field = (name, label, attribute) => !attribute ? "" : `<div class="form-group"><label>${escape(game.i18n.localize(label))}</label>
    <div class="form-fields"><input type="number" name="${name}" value="${attribute.value ?? 0}" min="0" ${Number.isFinite(attribute.max) ? `max="${attribute.max}"` : ""} step="1" ${name === "hp" ? "autofocus" : ""}>
    <span>/ ${attribute.max ?? "–"}</span></div></div>`;
  const content = field("hp", "CoC7.HitPoints", hp) + field("san", "CoC7.Sanity", san);
  if ( !content ) return;
  const values = await foundry.applications.api.DialogV2.prompt({
    window: { title: actor.name, icon: "fa-solid fa-heart-pulse" },
    position: { width: 340 },
    content,
    ok: { label: t("Config.Save"), icon: "fa-solid fa-floppy-disk", callback: (_event, button) => ({
      hp: button.form.elements.hp?.valueAsNumber, san: button.form.elements.san?.valueAsNumber
    }) },
    rejectClose: false
  });
  if ( !values ) return;
  try {
    if ( hp && Number.isFinite(values.hp) && (values.hp !== hp.value) ) await actor.setHp(values.hp);
    if ( san && Number.isFinite(values.san) && (values.san !== san.value) ) await actor.setSan(values.san);
  }
  catch (error) { console.error(`das-cthulhu | ${SYSTEM_ID} refused the change`, error); }
}
