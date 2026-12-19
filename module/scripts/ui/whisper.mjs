// « Send a private message », from the Keeper's right-click menu on a token. Always sent by the Keeper (signed like
// the sanity rolls), as a whisper card in the chat and as a full-screen card on each recipient's screen.
// An investigator's token: to its players. Any other token (an NPC, a hallucination): to the investigators the
// Keeper ticks, those who see the hallucination ticked first.
import { MODULE_ID, escape, setting, t } from "../constants.mjs";
import { sendReveal } from "../sanity/reveal.mjs";
import { hallucinationOf, investigatorPicks, playerOwners, usersOf } from "../illusion/illusion.mjs";

/** Turn typed text into chat paragraphs. */
function paragraphs(text) {
  return text.split(/\n{2,}/).map(p => `<p>${escape(p).replace(/\n/g, "<br>")}</p>`).join("");
}

/** Send the Keeper's message to these users: one whisper card (users + Keepers) and the full-screen card. */
export async function sendKeeperMessage({ userIds, text }) {
  if ( !game.user.isGM || !userIds?.length || !text?.trim() ) return null;
  const html = paragraphs(text.trim());
  const alias = setting("sanSignature") || t("Whisper.Reveal");
  const keepers = game.users.filter(u => u.isGM).map(u => u.id);
  let message = null;
  try {
    message = await ChatMessage.create({
      speaker: { alias }, content: html,
      whisper: [...new Set([...userIds, ...keepers])],
      flags: { [MODULE_ID]: { whisper: true } }
    });
  }
  catch (error) { console.error(`${MODULE_ID} | private message not sent`, error); }
  sendReveal({ userIds, title: t("Whisper.Reveal"), html });
  return message;
}

export async function whisperDialog(token) {
  const tokenDoc = token?.document ?? token;
  if ( !game.user.isGM || !tokenDoc ) return;
  const owners = playerOwners(tokenDoc);
  const pick = !owners.length;
  const ticked = (hallucinationOf(tokenDoc) ?? []).filter(id => game.actors.get(id));
  const to = pick
    ? `<p class="hint">${escape(t("Whisper.PickHint"))}</p>${investigatorPicks(ticked, "a")}`
    : `<p class="dasc-whisper-to">${escape(t("Whisper.To", { names: owners.map(u => u.name).join(", ") }))}</p>`;
  const content = `${to}<textarea name="text" rows="5" autofocus placeholder="${escape(t("Whisper.Placeholder"))}"></textarea>`;
  const values = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("Whisper.Title", { name: tokenDoc.name }), icon: "fa-solid fa-envelope" },
    classes: ["dasc-whisper-dialog"],
    position: { width: 420 },
    content,
    ok: { label: t("Whisper.Send"), icon: "fa-solid fa-paper-plane", callback: (_event, button) => ({
      text: button.form.elements.text.value.trim(),
      actors: [...button.form.querySelectorAll('input[name="a"]:checked')].map(i => i.value)
    }) },
    rejectClose: false
  });
  if ( !values?.text ) return;
  const users = pick ? usersOf(values.actors) : owners;
  if ( !users.length ) return ui.notifications.warn(t("Whisper.Nobody"));
  return sendKeeperMessage({ userIds: users.map(u => u.id), text: values.text });
}
