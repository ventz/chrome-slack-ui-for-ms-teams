// Every piece of knowledge about Teams' DOM lives in this file.
// Teams' class names are generated hashes that change between releases, so we
// only rely on data-tid attributes, ARIA roles/ids and Fluent's semantic
// "fui-*" class names. When Teams ships a UI change that breaks something,
// this is the file to fix.
(() => {
  "use strict";

  // App-bar buttons use app GUIDs as their id/data-tid. These IDs are global
  // Teams app IDs, not tenant-specific, so they are stable. aria-label is the
  // fallback (English only).
  const APPS = {
    activity: { guid: "14d6962d-6eeb-4f48-8890-de55454bb136", label: "Activity" },
    chat: { guid: "86fcd49b-61a2-4701-b771-54728cd291fb", label: "Chat" },
    teams: { guid: "2a84919f-59d8-4441-a975-2a8c2643b741", label: "Teams" },
    calendar: { guid: "ef56c0de-36fc-4ef8-b417-3d82ba9d073c", label: "Calendar" },
    calls: { guid: "20c3440d-c67e-4420-9f80-0e50c39693df", label: "Calls" },
    onedrive: { guid: "5af6a76b-40fc-4ba1-af29-8f49b08e44fd", label: "OneDrive" },
    copilot: { guid: "b5abf2ae-c16b-4310-8f8a-d3bcdb52f162", label: "Copilot" },
  };

  const CHAT_TITLE_PREFIX = "title-chat-list-item_";
  const CHANNEL_TEXT_PREFIX = "channel-list-item-text-";
  const TEAM_CARD_SUFFIX = "-team-card";
  const TEAM_MENU_PREFIX = "team-context-menu-more-button-";

  // Only accept IDs in Teams' own formats, so content inside a message (rich
  // text, cards) that happens to carry a look-alike id or data-tid can't be
  // indexed as a chat or channel.
  const CHAT_ID = /^(19:[\w.@=:-]+|48:[\w-]+|\d+:[\w.@=:-]+)$/;
  const CHANNEL_ID = /^19:[\w.@=:-]+$/;
  const TEAM_ID = /^19:[\w.@=:-]+$/;
  const inSidebar = (el) => !!el.closest('[data-tid="app-layout-area--mid-nav"] [role="treeitem"]');

  const q = (s, root = document) => root.querySelector(s);
  const qa = (s, root = document) => Array.from(root.querySelectorAll(s));
  const css = (v) => CSS.escape(v);

  const S = {
    APPS,

    midNav: () => q('[data-tid="app-layout-area--mid-nav"]'),
    searchInput: () => q('[data-tid="AUTOSUGGEST_INPUT"]'),
    composer: () => q('[data-tid="ckeditor"]'),

    appButton(key) {
      const app = APPS[key];
      if (!app) return null;
      return (
        q(`button[data-tid="${app.guid}"]`) ||
        q(`[data-tid="app-bar-wrapper"] button[aria-label="${app.label}"]`) ||
        q(`button[aria-label="${app.label}"]`)
      );
    },

    // --- Chats (Chat app sidebar) -------------------------------------------
    chatTitleEls: () =>
      qa(`[data-tid="app-layout-area--mid-nav"] [id^="${CHAT_TITLE_PREFIX}"]`).filter(
        (el) => inSidebar(el) && CHAT_ID.test(el.id.slice(CHAT_TITLE_PREFIX.length))
      ),
    chatIdFromTitleEl: (el) => el.id.slice(CHAT_TITLE_PREFIX.length),
    chatRow(id) {
      const t = document.getElementById(CHAT_TITLE_PREFIX + id);
      return t && inSidebar(t) ? t.closest('[role="treeitem"]') : null;
    },
    // "Chat" | "Group chat" | "Meeting chat", read from the row's first
    // aria-labelledby element.
    chatKind(row) {
      const first = (row.getAttribute("aria-labelledby") || "").trim().split(/\s+/)[0];
      if (/one-on-one/.test(first)) return "dm";
      if (/meeting/.test(first)) return "meeting";
      if (/group/.test(first)) return "group";
      return "dm";
    },
    selectedChatId() {
      const row = q('[role="treeitem"][data-tabster*="LeftRailSelectedItem"]');
      const t = row && q(`[id^="${CHAT_TITLE_PREFIX}"]`, row);
      return t ? S.chatIdFromTitleEl(t) : null;
    },

    // --- Teams & channels ----------------------------------------------------
    teamCards: () =>
      qa(`[data-tid="teams-grid-view"] [data-tid$="${TEAM_CARD_SUFFIX}"]`).filter((el) =>
        TEAM_ID.test(el.dataset.tid.slice(0, -TEAM_CARD_SUFFIX.length))
      ),
    teamIdFromCard: (el) => el.dataset.tid.slice(0, -TEAM_CARD_SUFFIX.length),
    teamCard: (teamId) => q(`[data-tid="teams-grid-view"] [data-tid="${css(teamId + TEAM_CARD_SUFFIX)}"]`),
    teamNameFromCard(el) {
      return (el.innerText || "").split("\n").map((s) => s.trim()).filter(Boolean)[0] || "";
    },
    channelTextEls: () =>
      qa(`[data-tid="app-layout-area--mid-nav"] [data-tid^="${CHANNEL_TEXT_PREFIX}"]`).filter(
        (el) => inSidebar(el) && CHANNEL_ID.test(el.dataset.tid.slice(CHANNEL_TEXT_PREFIX.length))
      ),
    channelIdFromTextEl: (el) => el.dataset.tid.slice(CHANNEL_TEXT_PREFIX.length),
    channelRow(id) {
      const t = q(`[data-tid="app-layout-area--mid-nav"] [data-tid="${css(CHANNEL_TEXT_PREFIX + id)}"]`);
      return t ? t.closest('[role="treeitem"]') : null;
    },
    // Works for both the single-team view (menu button in the header) and
    // the list layout (one menu button per team group): the nearest ancestor
    // that contains exactly one team menu button owns this channel.
    // The walk stops at the sidebar, so nothing in the message pane can match.
    teamIdForChannelEl(el) {
      const nav = S.midNav();
      if (!nav || !nav.contains(el)) return null;
      for (let a = el.parentElement; a && nav.contains(a); a = a.parentElement) {
        const btns = a.querySelectorAll(`[data-tid^="${TEAM_MENU_PREFIX}"]`);
        if (btns.length === 1) {
          const id = btns[0].dataset.tid.slice(TEAM_MENU_PREFIX.length);
          return TEAM_ID.test(id) ? id : null;
        }
        if (btns.length > 1) return null;
      }
      return null;
    },
    // List layout: the team's own row in the sidebar, which holds its menu button.
    teamHeaderRow(teamId) {
      const b = q(`[data-tid="app-layout-area--mid-nav"] [data-tid="${css(TEAM_MENU_PREFIX + teamId)}"]`);
      // Fluent nests a team's channel rows inside its row, so click the
      // row's own layout element, not the whole subtree.
      const row = b && b.closest('[role="treeitem"]');
      return row ? row.querySelector(":scope > .fui-TreeItemLayout") || row : null;
    },
    teamNameFromMenuButton(teamId) {
      const b = q(`[data-tid="app-layout-area--mid-nav"] [data-tid="${css(TEAM_MENU_PREFIX + teamId)}"]`);
      if (!b) return "";
      const label = b.getAttribute("aria-label") || "";
      const m = label.match(/(?:options for|for)\s+(.+)$/i);
      return m ? m[1].trim() : "";
    },
    selectedChannelId() {
      const row = q('[role="treeitem"][aria-selected="true"]');
      const t = row && q(`[data-tid^="${CHANNEL_TEXT_PREFIX}"]`, row);
      return t ? S.channelIdFromTextEl(t) : null;
    },
    anyChannelRendered: () => !!q(`[data-tid="app-layout-area--mid-nav"] [data-tid^="${CHANNEL_TEXT_PREFIX}"]`),
    isChatId: (id) => CHAT_ID.test(id),
    backToAllTeams: () => q('button[aria-label="Back to All teams"]'),

    // --- Sidebar rows for Alt+Up/Down ----------------------------------------
    sidebarRows() {
      const nav = S.midNav();
      if (!nav) return [];
      return qa('[role="treeitem"]', nav).filter(
        (r) =>
          r.offsetParent !== null &&
          (r.dataset.itemType === "chat" || q(`[data-tid^="${CHANNEL_TEXT_PREFIX}"]`, r))
      );
    },
    isSelectedRow: (r) =>
      r.getAttribute("aria-selected") === "true" ||
      (r.dataset.tabster || "").includes("LeftRailSelectedItem"),
  };

  window.TSX = window.TSX || {};
  window.TSX.S = S;
})();
