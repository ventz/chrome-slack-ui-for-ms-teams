// Settings and the conversation index, kept in chrome.storage.local.
// Nothing here ever leaves the browser: the extension makes no network calls.
(() => {
  "use strict";

  // slackTheme uses Slack's "Copy theme" format: navigation, selected item,
  // presence, notifications.
  const DEFAULTS = {
    theme: true,
    switcher: true,
    altArrows: true,
    slackTheme: "#9E0B2E,#0B4C8C,#137700,#1A8343",
    // Slack's "Window gradient": blend navigation and selected colors in the frame.
    windowGradient: true,
    // Slack's "Darker sidebars": dark sidebar instead of a pale tint.
    darkerSidebars: false,
    // Open on Chat instead of whatever app Teams restores.
    openInChat: true,
    // Accessibility: read new messages in the open conversation aloud.
    announceMessages: false,
    // Accessibility: cap message lines at about 80 characters.
    readableWidth: false,
    // Accessibility: stronger text and borders (also follows the OS "increase contrast" setting).
    highContrast: false,
  };
  const INDEX_KEY = "tsx:index";
  const SETTINGS_KEY = "tsx:settings";
  const MAX_AGE_MS = 90 * 24 * 3600 * 1000;

  const store = {
    settings: { ...DEFAULTS },
    // id -> { id, kind, name, sub, teamId, seen, visits: [ts...] }. No
    // prototype, so an ID like "__proto__" is just a key.
    items: Object.create(null),
    _saveTimer: null,

    async load() {
      try {
        const got = await chrome.storage.local.get([INDEX_KEY, SETTINGS_KEY]);
        store.settings = { ...DEFAULTS, ...(got[SETTINGS_KEY] || {}) };
        store.items = Object.assign(Object.create(null), got[INDEX_KEY] || {});
        const cutoff = Date.now() - MAX_AGE_MS;
        let pruned = false;
        for (const [id, it] of Object.entries(store.items)) {
          if ((it.seen || 0) < cutoff) {
            delete store.items[id];
            pruned = true;
          }
        }
        if (pruned) store.save();
      } catch (e) {
        console.warn("[TSX] storage unavailable", e);
      }
    },

    upsert(item) {
      const prev = store.items[item.id];
      const next = { ...prev, ...item, seen: Date.now(), visits: prev?.visits || [] };
      // Never let a blank scan overwrite a known name or team.
      if (!item.name && prev?.name) next.name = prev.name;
      if (!item.sub && prev?.sub) next.sub = prev.sub;
      if (!item.teamId && prev?.teamId) next.teamId = prev.teamId;
      const changed =
        !prev ||
        prev.name !== next.name ||
        prev.sub !== next.sub ||
        prev.teamId !== next.teamId ||
        prev.kind !== next.kind;
      store.items[item.id] = next;
      if (changed) store.save();
    },

    visit(id) {
      const it = store.items[id];
      if (!it) return;
      it.visits = [Date.now(), ...(it.visits || [])].slice(0, 12);
      store.save();
    },

    // Firefox-style frecency: recent visits count more than old ones.
    frecency(it) {
      const now = Date.now();
      let s = 0;
      for (const t of it.visits || []) {
        const h = (now - t) / 3600000;
        s += h < 4 ? 100 : h < 24 ? 70 : h < 72 ? 50 : h < 168 ? 30 : h < 720 ? 15 : 5;
      }
      return s;
    },

    // After the extension is reloaded or updated, the copy of this script
    // already running in an open Teams tab is orphaned: every chrome.* call
    // throws "Extension context invalidated" synchronously. Detect that and
    // shut down quietly; the reloaded tab gets a fresh copy.
    alive() {
      try {
        return !!chrome.runtime?.id;
      } catch {
        return false;
      }
    },

    save() {
      clearTimeout(store._saveTimer);
      store._saveTimer = setTimeout(() => {
        if (!store.alive()) return window.TSX.shutdown?.();
        try {
          chrome.storage.local.set({ [INDEX_KEY]: store.items }).catch(() => {});
        } catch {
          window.TSX.shutdown?.();
        }
      }, 800);
    },

    // Another Teams tab saved its index: merge it in (newer entry wins,
    // visit histories are combined) so tabs don't overwrite each other.
    merge(other) {
      for (const [id, it] of Object.entries(other || {})) {
        const mine = store.items[id];
        if (!mine) {
          store.items[id] = it;
          continue;
        }
        const base = (it.seen || 0) > (mine.seen || 0) ? it : mine;
        const visits = [...new Set([...(mine.visits || []), ...(it.visits || [])])].sort((a, b) => b - a).slice(0, 12);
        store.items[id] = { ...base, visits };
      }
    },

    onSettingsChange(fn) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (changes[SETTINGS_KEY]) {
          store.settings = { ...DEFAULTS, ...(changes[SETTINGS_KEY].newValue || {}) };
          fn(store.settings);
        }
        if (changes[INDEX_KEY]) {
          const v = changes[INDEX_KEY].newValue;
          if (!v) store.items = Object.create(null); // "Clear index" in the popup
          else store.merge(v);
        }
      });
    },
  };

  window.TSX = window.TSX || {};
  window.TSX.store = store;
  window.TSX.DEFAULTS = DEFAULTS;
  window.TSX.SETTINGS_KEY = SETTINGS_KEY;
  window.TSX.INDEX_KEY = INDEX_KEY;
})();
