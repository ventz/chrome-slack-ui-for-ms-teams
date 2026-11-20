// Global keyboard shortcuts. Registered on window in the capture phase at
// document_start, so they run before Teams' own handlers.
//   Cmd/Ctrl+K          quick switcher (replaces Teams' "insert link" in the composer)
//   Option/Alt+Up/Down  previous/next conversation in the sidebar
(() => {
  "use strict";
  const { S, store } = window.TSX;

  // Option/Alt+Up/Down already mean something in text fields (macOS: move by
  // paragraph) and in comboboxes, listboxes and menus (Alt+Down opens). Only
  // take the keys when focus is somewhere those meanings don't apply.
  const KEEP_ROLES = /^(combobox|listbox|menu|menuitem|option|slider|spinbutton|textbox|grid)$/;
  function keyIsTaken(target) {
    for (let el = target; el && el !== document.body; el = el.parentElement) {
      if (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
      if (KEEP_ROLES.test(el.getAttribute?.("role") || "")) return true;
    }
    return false;
  }

  function moveSidebar(dir) {
    const rows = S.sidebarRows();
    if (!rows.length) return false;
    let i = rows.findIndex(S.isSelectedRow);
    i = i < 0 ? (dir > 0 ? 0 : rows.length - 1) : i + dir;
    if (i < 0 || i >= rows.length) return true;
    rows[i].click();
    rows[i].scrollIntoView({ block: "nearest" });
    const name = rows[i].querySelector('[id^="title-chat-list-item_"], [data-tid^="channel-list-item-text-"]');
    if (name) window.TSX.a11y?.announce(`Opened ${name.textContent.trim()}`);
    return true;
  }

  // Cmd+K on macOS, Ctrl+K elsewhere (on macOS, Ctrl+K is the system "delete
  // to end of line"). Matched on the physical key so non-Latin layouts work.
  const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  window.TSX.isSwitcherChord = (e) =>
    e.code === "KeyK" && !e.shiftKey && !e.altKey && (IS_MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);

  window.addEventListener(
    "keydown",
    (e) => {
      if (e.isComposing) return;
      const sw = window.TSX.switcher;
      if (sw.isOpen()) {
        if (sw.onKey(e)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        } else {
          sw.ensureFocus();
        }
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (window.TSX.isSwitcherChord(e) && store.settings.switcher) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.TSX.switcher.toggle();
        return;
      }
      if (e.altKey && !mod && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && store.settings.altArrows) {
        if (window.TSX.switcher.isOpen() || keyIsTaken(e.target)) return;
        if (moveSidebar(e.key === "ArrowDown" ? 1 : -1)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }
    },
    true
  );

  // Clicks for the switcher: outside closes, an option opens. Handled here
  // for the same reason as the keys: Teams may stop these events first.
  for (const type of ["mousedown", "click"]) {
    window.addEventListener(
      type,
      (e) => {
        if (window.TSX.switcher.onPointer(e)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true
    );
  }
})();
