// Slack-style Cmd+K quick switcher, rendered in a shadow root so Teams' CSS
// cannot touch it and ours cannot leak into Teams.
(() => {
  "use strict";
  const { store, indexer, S } = window.TSX;

  const APP_ITEMS = [
    { id: "app:activity", kind: "app", app: "activity", name: "Activity", sub: "Mentions, replies and reactions" },
    { id: "app:chat", kind: "app", app: "chat", name: "Chat", sub: "All direct messages and group chats" },
    { id: "app:teams", kind: "app", app: "teams", name: "Teams", sub: "All teams" },
    { id: "app:calendar", kind: "app", app: "calendar", name: "Calendar", sub: "Meetings" },
    { id: "app:calls", kind: "app", app: "calls", name: "Calls", sub: "Call history" },
    { id: "app:onedrive", kind: "app", app: "onedrive", name: "Files", sub: "OneDrive" },
  ];

  const KIND_LABEL = { dm: "Direct message", group: "Group chat", meeting: "Meeting chat", channel: "Channel", team: "Team", app: "" };

  // ---- Matching --------------------------------------------------------------

  // Score one token against one string: substring beats subsequence, matches
  // at word starts beat matches mid-word. Returns -1 for no match.
  function tokenScore(tok, text) {
    const s = text.toLowerCase();
    const i = s.indexOf(tok);
    if (i === 0) return 120 - Math.min(s.length, 60) / 6;
    if (i > 0) {
      const wordStart = /[\s,#\-_/(.]/.test(s[i - 1]);
      return (wordStart ? 90 : 55) - i / 10;
    }
    // Subsequence, rewarding word-start hits ("jd" -> "Doe, Jane").
    let pos = 0;
    let score = 0;
    for (const ch of tok) {
      const j = s.indexOf(ch, pos);
      if (j < 0) return -1;
      score += j === 0 || /[\s,#\-_/(.]/.test(s[j - 1]) ? 6 : j === pos ? 3 : 1;
      pos = j + 1;
    }
    return 10 + score;
  }

  function scoreItem(tokens, it) {
    let total = 0;
    for (const tok of tokens) {
      const a = tokenScore(tok, it.name || "");
      const b = it.sub ? tokenScore(tok, it.sub) * 0.6 : -1;
      const best = Math.max(a, b);
      if (best < 0) return -1;
      total += best;
    }
    return total;
  }

  function results(query) {
    const all = [...Object.values(store.items), ...APP_ITEMS];
    const qstr = query.trim().toLowerCase().replace(/^[#@]/, "");
    if (!qstr) {
      const recent = Object.values(store.items)
        .filter((it) => it.kind !== "team" && (it.visits || []).length)
        .sort((a, b) => store.frecency(b) - store.frecency(a) || (b.visits[0] || 0) - (a.visits[0] || 0))
        .slice(0, 12);
      return { recent: true, list: recent.length ? recent : all.slice(0, 12) };
    }
    const tokens = qstr.split(/\s+/).filter(Boolean);
    const list = all
      .map((it) => ({ it, s: scoreItem(tokens, it) }))
      .filter((x) => x.s >= 0)
      .map((x) => ({ ...x, s: x.s + Math.min(store.frecency(x.it), 300) / 6 }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 30)
      .map((x) => x.it);
    return { recent: false, list };
  }

  // ---- UI --------------------------------------------------------------------

  const STYLE = `
    :host { all: initial; }
    /* [hidden] must win over the display rules below, or closing leaves the
       dialog on screen. */
    [hidden] { display: none !important; }
    .backdrop { position: fixed; inset: 0; background: rgba(29,28,29,.45); z-index: 2147483646;
      display: flex; align-items: flex-start; justify-content: center; padding-top: 12vh;
      font-family: "TSX Sans", Lato, "Slack-Lato", -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", sans-serif; }
    .modal { width: min(640px, calc(100vw - 32px)); background: #fff; color: #1d1c1d; border-radius: 12px;
      box-shadow: 0 18px 48px rgba(0,0,0,.35); overflow: hidden; display: flex; flex-direction: column;
      max-height: 70vh; }
    .head { display: flex; align-items: center; gap: 10px; padding: 14px 18px; border-bottom: 1px solid #e8e8e8; }
    .head svg { flex: none; color: #616061; }
    input { flex: 1; border: 0; outline: 0; font: inherit; font-size: 18px; color: #1d1c1d; background: transparent; }
    input::placeholder { color: #6e6d6e; }
    .section { font-size: 12px; font-weight: 700; color: #616061; padding: 10px 18px 4px; text-transform: none; }
    ul { list-style: none; margin: 0; padding: 4px 8px 8px; overflow-y: auto; }
    li { display: flex; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 6px; cursor: pointer;
      font-size: 15px; line-height: 1.3; min-height: 22px; }
    li .icon { width: 22px; height: 22px; flex: none; display: grid; place-items: center; border-radius: 5px;
      font-size: 13px; font-weight: 700; background: #f0eef0; color: #4a154b; }
    li .icon.dm { border-radius: 50%; background: #e8f5fa; color: #1264a3; }
    li .icon.meeting { background: #fdf3e1; color: #9a5b00; }
    li .icon.team { background: #4a154b; color: #fff; }
    li .icon.app { background: #eef1f6; color: #3c4a5c; }
    li .name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
    li .sub { color: #616061; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; min-width: 0; }
    li .kind { color: #6e6d6e; font-size: 12px; flex: none; }
    li.active { background: #1164a3; color: #fff; }
    li.active .sub, li.active .kind { color: rgba(255,255,255,.8); }
    li.active .icon { background: rgba(255,255,255,.2); color: #fff; }
    .foot { display: flex; gap: 16px; padding: 8px 18px; border-top: 1px solid #e8e8e8; font-size: 12px; color: #616061; background: #f8f8f8; }
    kbd { font: inherit; font-weight: 700; color: #1d1c1d; }
    .toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); background: #1d1c1d; color: #fff;
      padding: 10px 16px; border-radius: 8px; font: 14px -apple-system, BlinkMacSystemFont, sans-serif; z-index: 2147483647;
      box-shadow: 0 6px 20px rgba(0,0,0,.3); }
    @media (prefers-color-scheme: dark) {
      .modal { background: #1a1d21; color: #d1d2d3; }
      .head, .foot { border-color: #35373b; }
      .foot { background: #222529; color: #ababad; }
      input { color: #d1d2d3; }
      kbd { color: #d1d2d3; }
      li .sub, .section { color: #ababad; }
      li .icon { background: #35373b; color: #d1d2d3; }
      input::placeholder, li .kind { color: #ababad; }
      li.active { outline: 2px solid #5aa9e6; outline-offset: -2px; }
    }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `;

  const SEARCH_ICON =
    '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5" stroke-linecap="round"/></svg>';

  let host, root, input, listEl, sectionEl, countEl, announceEl;
  let rows = [], active = 0, open = false, lastFocus = null, renderSeq = 0, countTimer = null;

  function iconFor(it) {
    const span = document.createElement("span");
    span.className = "icon " + it.kind;
    span.setAttribute("aria-hidden", "true");
    span.textContent =
      it.kind === "channel" ? "#" :
      it.kind === "team" ? (it.name || "?").trim()[0]?.toUpperCase() || "T" :
      it.kind === "meeting" ? "◷" :
      it.kind === "group" ? "◆" :
      it.kind === "app" ? "›" :
      (it.name || "?").trim()[0]?.toUpperCase() || "@";
    return span;
  }

  function build() {
    host = document.createElement("div");
    host.id = "tsx-switcher-host";
    root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `
      <style>${STYLE}</style>
      <div class="backdrop" hidden>
        <div class="modal" role="dialog" aria-modal="true" aria-label="Jump to a conversation">
          <div class="head">${SEARCH_ICON}<input type="text" placeholder="Jump to…" aria-label="Jump to a chat, channel or team" spellcheck="false" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="tsx-list" aria-autocomplete="list"></div>
          <div class="section"></div>
          <ul id="tsx-list" role="listbox"></ul>
          <div class="sr" role="status" aria-live="polite" id="tsx-count"></div>
          <div class="foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to navigate</span><span><kbd>↵</kbd> to open</span><span><kbd>esc</kbd> to close</span></div>
        </div>
      </div>
      <div class="sr" role="status" aria-live="polite" id="tsx-announce"></div>`;
    const backdrop = root.querySelector(".backdrop");
    input = root.querySelector("input");
    listEl = root.querySelector("ul");
    sectionEl = root.querySelector(".section");
    countEl = root.getElementById("tsx-count");
    announceEl = root.getElementById("tsx-announce");

    // Keys, outside clicks and option clicks are handled from keys.js's
    // window capture listeners (registered before Teams' own), because Teams
    // stops some events (Escape in particular) before they reach the input.
    input.addEventListener("input", render);
    // Keep typing inside the switcher away from Teams' own key handlers.
    for (const t of ["keydown", "keyup", "keypress", "input"]) {
      host.addEventListener(t, (e) => e.stopPropagation());
    }
    document.documentElement.appendChild(host);
  }

  function render() {
    const q = input.value;
    const { recent, list } = results(q);
    const extra = [];
    if (q.trim()) {
      extra.push({ id: "cmd:search", kind: "app", name: `Search Teams for “${q.trim()}”`, sub: "Messages, people and files", run: () => searchTeams(q.trim()) });
    } else {
      extra.push({ id: "cmd:index", kind: "app", name: "Index all teams and channels", sub: "Visits each team once so every channel can be found", run: runIndexAll });
    }
    rows = [...list, ...extra];
    active = Math.min(active, Math.max(rows.length - 1, 0));
    if (q !== render._lastQ) active = 0;
    render._lastQ = q;

    sectionEl.textContent = recent ? "Recent" : "";
    sectionEl.hidden = !recent;
    listEl.replaceChildren();
    // Fresh option ids each render, so screen readers notice that the
    // highlighted option changed even when it is still the first one.
    const seq = ++renderSeq;
    clearTimeout(countTimer);
    countTimer = setTimeout(() => {
      countEl.textContent = q.trim()
        ? `${list.length} result${list.length === 1 ? "" : "s"}`
        : `${list.length} recent conversation${list.length === 1 ? "" : "s"}`;
    }, 350);
    rows.forEach((it, i) => {
      const li = document.createElement("li");
      li.setAttribute("role", "option");
      li.id = `tsx-opt-${seq}-${i}`;
      if (i === active) {
        li.className = "active";
        li.setAttribute("aria-selected", "true");
      }
      li.appendChild(iconFor(it));
      const name = document.createElement("span");
      name.className = "name";
      name.textContent = it.name;
      li.appendChild(name);
      const sub = document.createElement("span");
      sub.className = "sub";
      sub.textContent = it.sub || "";
      li.appendChild(sub);
      const kind = document.createElement("span");
      kind.className = "kind";
      kind.textContent = KIND_LABEL[it.kind] || "";
      li.appendChild(kind);
      li.addEventListener("mousemove", () => {
        if (active !== i) {
          active = i;
          paintActive(false); // no scrolling for mouse-driven changes
        }
      });
      listEl.appendChild(li);
    });
    input.setAttribute("aria-activedescendant", `tsx-opt-${seq}-${active}`);
  }

  function paintActive(scroll = true) {
    [...listEl.children].forEach((li, i) => {
      li.classList.toggle("active", i === active);
      li.setAttribute("aria-selected", i === active ? "true" : "false");
    });
    const li = listEl.children[active];
    if (scroll) li?.scrollIntoView({ block: "nearest" });
    if (li) input.setAttribute("aria-activedescendant", li.id);
  }

  // Returns true when the key was a switcher command.
  function onKey(e) {
    const k = e.key;
    // Ctrl+N / Ctrl+P (emacs-style) only on macOS; elsewhere Chrome owns Ctrl+N.
    const emacs = IS_MAC && e.ctrlKey && !e.metaKey && !e.altKey;
    if (k === "Escape" || (window.TSX.isSwitcherChord?.(e))) {
      e.preventDefault();
      hide();
    } else if (k === "ArrowDown" || (emacs && e.code === "KeyN") || (k === "Tab" && !e.shiftKey)) {
      e.preventDefault();
      active = (active + 1) % Math.max(rows.length, 1);
      paintActive();
    } else if (k === "ArrowUp" || (emacs && e.code === "KeyP") || (k === "Tab" && e.shiftKey)) {
      e.preventDefault();
      active = (active - 1 + rows.length) % Math.max(rows.length, 1);
      paintActive();
    } else if (k === "Enter") {
      e.preventDefault();
      choose(active);
    } else {
      return false;
    }
    return true;
  }

  const isOpen = () => open && !!host && host.isConnected;
  const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  // After the switcher closes from a click, the rest of that gesture (the
  // click after a mousedown, the second click of a double-click) must not
  // fall through to whatever Teams shows underneath.
  let swallowUntil = 0;

  // Outside a closed shadow root, events on our UI are retargeted to the host,
  // so hit-testing uses the shadow root's own elementFromPoint.
  function onPointer(e) {
    if (!isOpen()) return e.type === "click" && Date.now() < swallowUntil;
    const modal = root.querySelector(".modal");
    const r = modal.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (e.type === "mousedown") {
      if (!inside) {
        swallowUntil = Date.now() + 350;
        hide();
        return true;
      }
      return false;
    }
    if (e.type === "click" && inside) {
      const li = root.elementFromPoint(e.clientX, e.clientY)?.closest("li");
      if (li) {
        swallowUntil = Date.now() + 350;
        choose([...listEl.children].indexOf(li));
        return true;
      }
    }
    return false;
  }

  // Teams' focus manager can pull focus out of the input; typing should
  // still land in the switcher.
  function ensureFocus() {
    if (isOpen() && root.activeElement !== input) input.focus();
  }

  async function choose(i) {
    const it = rows[i];
    if (!it) return;
    hide(false);
    if (it.run) return it.run();
    const ok = await indexer.jump(it);
    if (!ok) {
      restoreFocus();
      toast(`Couldn't open “${it.name}”. Try the Teams search instead.`);
    } else {
      announce(`Opened ${it.name}`);
      focusAfterJump();
    }
  }

  // After a jump, land in the message box like Slack does. Pages without one
  // (Activity, Calendar, the teams grid) get the selected sidebar row or the
  // previously focused element, never a hidden input.
  function focusAfterJump() {
    setTimeout(() => {
      if (document.activeElement?.isContentEditable) return;
      const target =
        S.composer() ||
        document.querySelector('[data-tid="app-layout-area--mid-nav"] [role="treeitem"][aria-selected="true"], [data-tid="app-layout-area--mid-nav"] [data-tabster*="LeftRailSelectedItem"]');
      if (target) target.focus();
      else restoreFocus();
    }, 600);
  }

  function restoreFocus() {
    if (lastFocus && lastFocus.isConnected) lastFocus.focus?.();
  }

  function announce(msg) {
    if (!host) build();
    announceEl.textContent = "";
    setTimeout(() => (announceEl.textContent = msg), 50);
  }

  function searchTeams(text) {
    const box = S.searchInput();
    if (!box) return toast("Couldn't find the Teams search box.");
    box.focus();
    box.select?.();
    document.execCommand("insertText", false, text);
    // Submit, as if Enter were pressed in the search box.
    for (const type of ["keydown", "keyup"]) {
      box.dispatchEvent(new KeyboardEvent(type, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    }
  }

  async function runIndexAll() {
    const t = toast("Indexing teams…", 0);
    try {
      const n = await indexer.indexAllTeams((i, total, name) => {
        t.textContent = `Indexing teams… ${i}/${total}${name ? " · " + name : ""}`;
      });
      if (n < 0) return toast("Already indexing.");
      const channels = Object.values(store.items).filter((x) => x.kind === "channel").length;
      toast(`Indexed ${n} teams, ${channels} channels.`);
    } finally {
      t.remove();
    }
  }

  function toast(msg, ms = 3500) {
    if (!host) build();
    const el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("aria-hidden", "true");
    el.textContent = msg;
    root.appendChild(el);
    announce(msg);
    if (ms) setTimeout(() => el.remove(), ms);
    return el;
  }

  function show() {
    if (!host || !host.isConnected) build();
    lastFocus = document.activeElement;
    open = true;
    input.value = "";
    active = 0;
    render();
    root.querySelector(".backdrop").hidden = false;
    input.focus();
    // Teams' focus manager sometimes grabs focus back on the next frame.
    requestAnimationFrame(() => input.focus());
  }

  function hide(restoreFocus = true) {
    if (!open) return;
    if (!host || !host.isConnected) {
      open = false;
      return;
    }
    open = false;
    root.querySelector(".backdrop").hidden = true;
    if (restoreFocus) window.TSX.switcher._restore();
  }

  window.TSX.switcher = {
    toggle: () => (isOpen() ? hide() : show()),
    isOpen,
    onKey,
    onPointer,
    ensureFocus,
    toast,
    _restore: () => restoreFocus(),
  };
})();
