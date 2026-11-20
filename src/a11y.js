// Accessibility helpers layered on top of Teams:
//   - announce(): a polite live region for page-level announcements (the
//     switcher has its own inside its shadow root)
//   - Option/Alt+F6 (Shift to reverse): cycle focus between the title-bar
//     search, app rail, sidebar, message list and message box
//   - optional: read new messages in the open conversation aloud
(() => {
  "use strict";
  const { S, store } = window.TSX;

  // ---- Live region ---------------------------------------------------------
  // Created once and left in place: screen readers only announce changes to
  // a live region that already existed when the change happened.
  let region = null;
  function ensureRegion() {
    if (region && region.isConnected) return region;
    region = document.createElement("div");
    region.id = "tsx-live";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "true");
    Object.assign(region.style, {
      position: "fixed", width: "1px", height: "1px", overflow: "hidden",
      clip: "rect(0 0 0 0)", whiteSpace: "nowrap", left: "0", top: "0",
    });
    document.documentElement.appendChild(region);
    return region;
  }
  let announceTimer = null;
  function announce(msg) {
    const r = ensureRegion();
    clearTimeout(announceTimer);
    r.textContent = "";
    // Clearing first and setting on a later tick makes repeats re-announce.
    announceTimer = setTimeout(() => (r.textContent = msg), 60);
  }

  // ---- Region cycling (Option/Alt+F6) --------------------------------------
  const REGIONS = [
    {
      name: "Search",
      find: () => S.searchInput(),
    },
    {
      name: "App bar",
      find: () =>
        document.querySelector('[data-tid="app-bar-wrapper"] button[aria-pressed="true"], [data-tid="app-bar-wrapper"] button[aria-current]') ||
        document.querySelector('[data-tid="app-bar-wrapper"] button'),
    },
    {
      name: "Sidebar",
      find: () => {
        const nav = S.midNav();
        if (!nav) return null;
        return (
          nav.querySelector('[role="treeitem"][aria-selected="true"], [role="treeitem"][data-tabster*="LeftRailSelectedItem"]') ||
          nav.querySelector('[role="treeitem"]')
        );
      },
    },
    {
      name: "Messages",
      find: () => {
        const v =
          document.querySelector('[data-tid="message-pane-list-viewport"]') ||
          document.querySelector('[data-tid="channel-pane-viewport"]');
        if (v && !v.hasAttribute("tabindex")) v.setAttribute("tabindex", "-1");
        return v;
      },
    },
    {
      name: "Message box",
      find: () => S.composer() || document.querySelector('[data-tid="compose-start-post"]'),
    },
  ];

  function currentRegionIndex() {
    const a = document.activeElement;
    if (!a) return -1;
    if (a === S.searchInput() || a.closest?.('[data-tid="app-layout-area--title-bar"]')) return 0;
    if (a.closest?.('[data-tid="app-layout-area--nav"]')) return 1;
    if (a.closest?.('[data-tid="app-layout-area--mid-nav"]')) return 2;
    if (a.closest?.('[data-tid="message-pane-list-viewport"], [data-tid="channel-pane-viewport"]')) return 3;
    if (a.isContentEditable || a.closest?.('[data-tid="message-pane-footer"]')) return 4;
    return -1;
  }

  function cycleRegion(dir) {
    const n = REGIONS.length;
    let i = currentRegionIndex();
    for (let step = 0; step < n; step++) {
      i = i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n;
      const el = REGIONS[i].find();
      if (el && el.offsetParent !== null) {
        el.focus();
        announce(REGIONS[i].name);
        return true;
      }
    }
    return false;
  }

  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "F6" && e.altKey && !e.metaKey && !e.ctrlKey) {
        if (window.TSX.switcher?.isOpen()) return;
        if (cycleRegion(e.shiftKey ? -1 : 1)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }
    },
    true
  );

  // ---- New message announcements (opt-in) ----------------------------------
  // Reads a message aloud only when it is a new, newest message from someone
  // else in the conversation you are looking at, and you are scrolled to the
  // bottom. Messages are keyed on Teams' timestamp element id (a stable
  // per-message id), so reactions, edits and delivery-status changes don't
  // re-announce them. After switching conversations the list is given time
  // to settle before anything counts as new.
  const SETTLE_MS = 2000;
  let convo = null;
  let settleUntil = 0;
  let seen = new Set();

  const keyOf = (item) => item.querySelector('time[id^="timestamp-"]')?.id || null;

  function atBottom() {
    const v = document.querySelector('[data-tid="message-pane-list-viewport"]');
    if (!v) return false;
    return v.scrollTop + v.clientHeight >= v.scrollHeight - 80;
  }

  function authorFor(item) {
    // Consecutive messages from one person only show the name once; walk back.
    for (let it = item; it; it = it.previousElementSibling) {
      const a = it.querySelector(".fui-ChatMessage__author");
      if (a && a.textContent.trim()) return a.textContent.trim();
      if (it !== item && it.querySelector(".fui-ChatMyMessage")) break;
    }
    return "";
  }

  function checkMessages() {
    const id = S.selectedChatId() || S.selectedChannelId() || location.href;
    const items = [...document.querySelectorAll('[data-tid="chat-pane-item"]')];
    const keys = items.map(keyOf).filter(Boolean);
    if (id !== convo) {
      convo = id;
      settleUntil = Date.now() + SETTLE_MS;
      fresh.clear();
    }
    if (Date.now() < settleUntil) {
      // Still loading this conversation: everything here is history.
      for (const k of keys) seen.add(k);
      return;
    }
    const last = items[items.length - 1];
    const k = last && keyOf(last);
    for (const key of keys) seen.add(key);
    if (!k || announced.has(k) || !fresh.has(k)) return;
    // Keys are per message; trim so a tab left open for days stays small.
    if (announced.size > 500) announced.clear();
    if (seen.size > 5000) seen = new Set(keys);
    announced.add(k);
    if (last.querySelector(".fui-ChatMyMessage") || !atBottom()) return;
    const body = last.querySelector('[data-tid="chat-pane-message"]');
    const text = body?.innerText.trim().replace(/\s+/g, " ").slice(0, 240);
    const who = authorFor(last);
    if (text) announce(who ? `${who}: ${text}` : text);
  }

  // A key is "fresh" when it first appears after the conversation settled.
  const fresh = new Set();
  const announced = new Set();
  function noteFresh() {
    // A conversation switch that checkMessages hasn't seen yet: nothing is
    // fresh until it has, and the new conversation has settled.
    const id = S.selectedChatId() || S.selectedChannelId() || location.href;
    if (id !== convo || Date.now() < settleUntil) return;
    for (const item of document.querySelectorAll('[data-tid="chat-pane-item"]')) {
      const k = keyOf(item);
      if (k && !seen.has(k)) fresh.add(k);
    }
  }

  // Trailing debounce with a maximum wait, so constant DOM churn can't
  // postpone the check forever.
  let msgTimer = null;
  let firstPending = 0;
  function schedule() {
    noteFresh();
    const now = Date.now();
    if (!firstPending) firstPending = now;
    clearTimeout(msgTimer);
    const wait = now - firstPending > 1500 ? 0 : 400;
    msgTimer = setTimeout(() => {
      firstPending = 0;
      checkMessages();
    }, wait);
  }

  let observer = null;
  function sync() {
    const want = !!store.settings.announceMessages;
    if (!document.body) return; // start() runs again once the page has a body
    if (want && !observer) {
      convo = null;
      seen = new Set();
      observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });
      schedule();
    } else if (!want && observer) {
      observer.disconnect();
      observer = null;
      clearTimeout(msgTimer);
    }
  }
  function start() {
    sync();
  }
  function stop() {
    observer?.disconnect();
    observer = null;
    clearTimeout(msgTimer);
  }

  window.TSX.a11y = { announce, start, stop, sync };
})();
