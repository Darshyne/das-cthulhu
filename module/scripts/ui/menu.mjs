// A small popup list anchored above (or beside) an element: right-click menus, object picker, roll picker.
import { escape, t } from "../constants.mjs";

let open = null;

export function closeMenu() {
  const closing = open;
  open = null;
  closing?.element.remove();
  closing?.abort.abort();
  closing?.onClose?.();
}

/** Close the menu only when what it hung on is gone (its HUD was redrawn). */
export function closeOrphanMenu() {
  if ( open && !open.anchor.isConnected ) closeMenu();
}

/**
 * @param {HTMLElement} anchor
 * @param {Array<{label: string, icon?: string, img?: string, heading?: boolean, tone?: string, apart?: boolean, callback?: Function,
 *   counts?: Array<{value: *, label: string, hint?: string}>, start?: number}>} entries
 *   `tone` colours a row or a heading: "luck", "magic", "sanity" or "characteristic".
 *   A row set `apart` is an action above a list to search: typing hides it, Enter never takes it.
 *   A row with `counts` carries a − number + stepper; its callback receives the chosen value.
 * @param {{title?: string, search?: boolean, side?: "top"|"right", onClose?: Function}} [options]
 */
export function openMenu(anchor, entries, { title = "", search = false, side = "top", onClose = null } = {}) {
  const same = open?.anchor === anchor;
  closeMenu();
  if ( same ) return;   // a second click on the same anchor closes the menu

  const element = document.createElement("div");
  element.className = "dasc dasc-menu";
  const tone = entry => entry.tone ? ` data-tone="${escape(entry.tone)}"` : "";
  const button = (entry, index) => `<button type="button" data-index="${index}"${tone(entry)}>${
    entry.img ? `<img src="${escape(entry.img)}" alt="">` : `<i class="fa-solid ${entry.icon ?? "fa-circle-small"}"></i>`
  }<span>${escape(entry.label)}</span></button>`;
  const chosen = entries.map(entry => entry.start ?? 0);
  const row = (entry, index) => entry.heading ? `<div class="heading"${tone(entry)}>${escape(entry.label)}</div>`
    : !entry.counts?.length ? button(entry, index)
    : `<div class="counted">${button(entry, index)}<div class="stepper" data-stepper="${index}">
        <button type="button" data-step="-1" aria-label="${escape(t("Menu.Fewer"))}"><i class="fa-solid fa-minus"></i></button>
        <b></b><button type="button" data-step="1" aria-label="${escape(t("Menu.More"))}"><i class="fa-solid fa-plus"></i></button></div></div>`;
  element.innerHTML = `${title ? `<header>${escape(title)}</header>` : ""}${
    search ? `<input type="search" placeholder="${escape(t("Menu.Search"))}">` : ""
  }<div class="rows">${entries.map(row).join("")}</div>`;
  const showCount = stepper => {
    const index = Number(stepper.dataset.stepper), { counts } = entries[index], count = counts[chosen[index]];
    stepper.querySelector("b").textContent = count.label;
    stepper.dataset.tooltip = count.hint ?? "";
    const [fewer, more] = stepper.querySelectorAll("button");
    fewer.disabled = chosen[index] <= 0;
    more.disabled = chosen[index] >= (counts.length - 1);
  };
  element.querySelectorAll(".stepper").forEach(showCount);
  document.body.append(element);

  // Placement, kept inside the window.
  const box = anchor.getBoundingClientRect();
  const size = element.getBoundingClientRect();
  let left = (side === "right") ? box.right + 8 : box.left + (box.width / 2) - (size.width / 2);
  let top = (side === "right") ? box.top : box.top - size.height - 10;
  left = Math.max(8, Math.min(left, window.innerWidth - size.width - 8));
  top = Math.max(8, Math.min(top, window.innerHeight - size.height - 8));
  Object.assign(element.style, { left: `${left}px`, top: `${top}px` });

  const abort = new AbortController();
  open = { element, anchor, abort, onClose };

  element.addEventListener("click", event => {
    const step = event.target.closest("button[data-step]");
    if ( step ) {
      const stepper = step.closest(".stepper");
      chosen[Number(stepper.dataset.stepper)] += Number(step.dataset.step);
      return showCount(stepper);
    }
    const button = event.target.closest("button[data-index]");
    if ( !button ) return;
    const entry = entries[Number(button.dataset.index)];
    // Close first: the callback may open another menu on the same anchor.
    closeMenu();
    entry.callback?.(event, entry.counts?.[chosen[Number(button.dataset.index)]]?.value);
  });
  const input = element.querySelector("input");
  if ( input ) {
    const isApart = button => !!entries[Number(button.dataset.index)].apart;
    input.addEventListener("input", () => {
      const wanted = input.value.trim().toLocaleLowerCase();
      for ( const button of element.querySelectorAll("button[data-index]") ) {
        button.hidden = !!wanted && (isApart(button) || !button.textContent.toLocaleLowerCase().includes(wanted));
      }
    });
    input.addEventListener("keydown", event => {
      if ( event.key === "Enter" ) [...element.querySelectorAll("button[data-index]")].find(button => !button.hidden && !isApart(button))?.click();
      event.stopPropagation();
    });
    input.focus();
  }
  const outside = event => { if ( !element.contains(event.target) && !anchor.contains(event.target) ) closeMenu(); };
  document.addEventListener("pointerdown", outside, { capture: true, signal: abort.signal });
  document.addEventListener("keydown", event => { if ( event.key === "Escape" ) closeMenu(); }, { signal: abort.signal });
}
