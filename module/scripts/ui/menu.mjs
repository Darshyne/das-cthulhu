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
 * @param {Array<{label: string, icon?: string, img?: string, heading?: boolean, callback?: Function}>} entries
 * @param {{title?: string, search?: boolean, side?: "top"|"right", onClose?: Function}} [options]
 */
export function openMenu(anchor, entries, { title = "", search = false, side = "top", onClose = null } = {}) {
  const same = open?.anchor === anchor;
  closeMenu();
  if ( same ) return;   // a second click on the same anchor closes the menu

  const element = document.createElement("div");
  element.className = "dasc dasc-menu";
  const row = (entry, index) => entry.heading
    ? `<div class="heading">${escape(entry.label)}</div>`
    : `<button type="button" data-index="${index}">${
      entry.img ? `<img src="${escape(entry.img)}" alt="">` : `<i class="fa-solid ${entry.icon ?? "fa-circle-small"}"></i>`
    }<span>${escape(entry.label)}</span></button>`;
  element.innerHTML = `${title ? `<header>${escape(title)}</header>` : ""}${
    search ? `<input type="search" placeholder="${escape(t("Menu.Search"))}">` : ""
  }<div class="rows">${entries.map(row).join("")}</div>`;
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
    const button = event.target.closest("button[data-index]");
    if ( !button ) return;
    const entry = entries[Number(button.dataset.index)];
    // Close first: the callback may open another menu on the same anchor.
    closeMenu();
    entry.callback?.(event);
  });
  const input = element.querySelector("input");
  if ( input ) {
    input.addEventListener("input", () => {
      const wanted = input.value.trim().toLocaleLowerCase();
      for ( const button of element.querySelectorAll("button[data-index]") ) {
        button.hidden = !!wanted && !button.textContent.toLocaleLowerCase().includes(wanted);
      }
    });
    input.addEventListener("keydown", event => {
      if ( event.key === "Enter" ) element.querySelector("button[data-index]:not([hidden])")?.click();
      event.stopPropagation();
    });
    input.focus();
  }
  const outside = event => { if ( !element.contains(event.target) && !anchor.contains(event.target) ) closeMenu(); };
  document.addEventListener("pointerdown", outside, { capture: true, signal: abort.signal });
  document.addEventListener("keydown", event => { if ( event.key === "Escape" ) closeMenu(); }, { signal: abort.signal });
}
