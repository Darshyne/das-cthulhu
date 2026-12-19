// « Contexte IA »: the Keeper asks the listening Claude session for three consequences fitted to one investigator.
// The request goes through the universal MCP connector (module foundry-connecteur-claude >= 0.34.0, the same bridge
// as the GM Companion's « Ask Claude »): ONE event `das-cthulhu.trauma` per click, never sent automatically.
// The payload already carries everything Claude needs (psychiatric file, sheet, losses, scene, Keeper's context),
// so the answering agent needs no further reads. The reply comes back through the connector tool
// `call-module-handler` → `api.connector.traumaIdeas`.
import { MODULE_ID } from "../constants.mjs";
import { dailyOf } from "./trauma.mjs";

export const CONNECTOR_ID = "foundry-connecteur-claude";
export const TRAUMA_EVENT = `${MODULE_ID}.trauma`;
/** Longest psychiatric file and backstory sent, in characters. */
const FILE_MAX = 8000;
const BIO_MAX = 3000;

/** The connector's API, or null when it is missing, inactive or too old. */
export function connector() {
  const module = game.modules.get(CONNECTOR_ID);
  const api = module?.active ? module.api : null;
  return (typeof api?.emitEvent === "function") ? api : null;
}

/** "missing", "offline", or the connector's "waiting" / "busy" / "absent" for our event. */
export function listenerStatus() {
  const api = connector();
  if ( !api ) return "missing";
  if ( api.isConnected && !api.isConnected() ) return "offline";
  return api.getListenerStatus?.(TRAUMA_EVENT) ?? "absent";
}

export const canAsk = status => (status === "waiting") || (status === "busy");

/** Plain text of some HTML, enrichers kept as their label. */
function plain(html = "") {
  const text = String(html)
    .replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1")
    .replace(/<\/(p|div|h\d|li|tr)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ");
  const doc = new DOMParser().parseFromString(`<body>${text}</body>`, "text/html");
  return (doc.body.textContent ?? "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

const cut = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);

/** The journal « Suivi psychiatrique — <name> » (or one whose name says psychiatric and holds the first name). */
export function psychiatricJournal(actor) {
  if ( !actor ) return null;
  const exact = game.journal.getName(`Suivi psychiatrique — ${actor.name}`);
  if ( exact ) return exact;
  const first = actor.name.split(/\s+/)[0].toLowerCase();
  return game.journal.find(j => /psychiatri/i.test(j.name) && j.name.toLowerCase().includes(first)) ?? null;
}

function journalText(journal) {
  if ( !journal ) return "";
  return journal.pages.contents.sort((a, b) => a.sort - b.sort)
    .filter(p => p.type === "text").map(p => `## ${p.name}\n${plain(p.text?.content)}`).join("\n\n");
}

/** What Claude receives for one investigator. */
export async function traumaPayload({ requestId, kind, player, context, tableName, examples }) {
  const actor = player.actor;
  const d = dailyOf(actor);
  const sys = actor?.system ?? {};
  const bio = Array.isArray(sys.biography) ? sys.biography.map(b => `${b.title ?? ""}: ${plain(b.value)}`).join("\n") : "";
  const journal = psychiatricJournal(actor);
  return {
    requestId, kind,
    reply: { moduleId: MODULE_ID, handler: "traumaIdeas" },
    player: { userId: player.id, userName: game.users.get(player.id)?.name ?? "" },
    investigator: actor ? {
      name: actor.name,
      occupation: sys.infos?.occupation ?? "",
      age: sys.infos?.age ?? "",
      san: { value: d.value, max: d.max, dailyLoss: d.loss, dailyLimit: d.limit },
      statuses: actor.items.filter(i => ["status"].includes(i.type)).map(i => i.name),
      backstory: cut(bio, BIO_MAX)
    } : null,
    psychiatricFile: journal ? { name: journal.name, text: cut(journalText(journal), FILE_MAX) } : null,
    scene: canvas?.scene?.name ?? game.scenes.viewed?.name ?? "",
    keeperContext: context ?? "",
    tableName: tableName ?? "",
    examples: examples ?? [],
    language: game.i18n.lang
  };
}

/** Send one request. Only ever called from the Keeper's click. */
export function emitTrauma(payload) {
  const api = connector();
  if ( !api ) return { sent: false, reason: "missing" };
  return api.emitEvent(TRAUMA_EVENT, payload);
}

/** Redraw the given callback when listeners come and go. */
export function onListenersChange(callback) {
  Hooks.on(`${CONNECTOR_ID}.listeners`, callback);
}
