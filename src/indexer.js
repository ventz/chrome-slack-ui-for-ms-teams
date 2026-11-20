// Watches the Teams DOM and remembers every chat, team and channel it has
// seen, so the quick switcher can jump to things that are not on screen.
// Also owns navigation: how to get from anywhere to a given conversation.
(() => {
  "use strict";
  const { S, store } = window.TSX;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitFor(fn, timeout = 5000, step = 100) {
    const end = Date.now() + timeout;
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() > end) return null;
      await sleep(step);
    }
  }

  let lastSelected = null;

  function scan() {
    // Chats
    for (const t of S.chatTitleEls()) {
      const row = t.closest('[role="treeitem"]');
      if (!row) continue;
      const id = S.chatIdFromTitleEl(t);
      const name = t.textContent.trim();
      if (!id || !name) continue;
      store.upsert({ id, kind: S.chatKind(row), name, sub: "" });
    }
    // Teams (grid view cards)
    for (const card of S.teamCards()) {
      const id = S.teamIdFromCard(card);
      const name = S.teamNameFromCard(card);
      if (id && name) store.upsert({ id, kind: "team", name, sub: "Team" });
    }
    // Channels
    for (const t of S.channelTextEls()) {
      const id = S.channelIdFromTextEl(t);
      const name = t.textContent.trim();
      if (!id || !name) continue;
      const teamId = S.teamIdForChannelEl(t);
      let team = teamId ? store.items[teamId] : null;
      if (teamId && !team) {
        const tn = S.teamNameFromMenuButton(teamId);
        if (tn) {
          store.upsert({ id: teamId, kind: "team", name: tn, sub: "Team" });
          team = store.items[teamId];
        }
      }
      store.upsert({ id, kind: "channel", name, teamId: teamId || undefined, sub: team?.name || "" });
    }
    // Visits: whatever is selected now counts as a visit when it changes,
    // except while this code is navigating (opening a team on the way to a
    // channel selects its General channel; that is not a visit).
    const sel = S.selectedChatId() || S.selectedChannelId();
    if (sel && sel !== lastSelected) {
      lastSelected = sel;
      if (!navigating) store.visit(sel);
    }
  }

  let scanTimer = null;
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      try {
        scan();
      } catch (e) {
        console.warn("[TSX] scan failed", e);
      }
    }, 400);
  }

  let observer = null;
  function start() {
    observer = new MutationObserver(scheduleScan);
    observer.observe(document.body, { childList: true, subtree: true });
    scheduleScan();
  }
  function stop() {
    observer?.disconnect();
    observer = null;
    clearTimeout(scanTimer);
    scanTimer = null;
  }

  // ---- Navigation ----------------------------------------------------------
  // Every navigation takes a sequence number. A newer jump (or index run)
  // makes older ones stale, and stale ones stop at their next await, so a
  // slow jump can never land after a newer choice.
  let navSeq = 0;
  let navigating = false;
  let indexing = false;
  const stale = (my) => my !== navSeq;

  function clickApp(key) {
    const b = S.appButton(key);
    if (b) b.click();
    return !!b;
  }

  // Opens a team from the Teams app, in either layout: the list layout shows
  // the team's header row in the sidebar; the grid layout shows a card.
  async function openTeam(teamId, my) {
    const header = () => S.teamHeaderRow(teamId);
    if (!S.teamCard(teamId) && !header()) {
      clickApp("teams");
      // From inside a team, the Teams button returns to the grid; if it
      // doesn't, use the explicit back button.
      if (!(await waitFor(() => S.teamCard(teamId) || header(), 2500))) {
        if (stale(my)) return false;
        S.backToAllTeams()?.click();
      }
    }
    const target = await waitFor(() => S.teamCard(teamId) || header(), 4000);
    if (!target || stale(my)) return false;
    target.click();
    return true;
  }

  async function navigate(item, my) {
    if (item.kind === "app") return clickApp(item.app);

    if (item.kind === "channel") {
      let row = S.channelRow(item.id);
      if (!row) {
        // List layout: the Teams app shows every team's channels directly.
        clickApp("teams");
        row = await waitFor(() => S.channelRow(item.id), 2500);
      }
      if (!row && item.teamId && !stale(my)) {
        if (await openTeam(item.teamId, my)) row = await waitFor(() => S.channelRow(item.id), 5000);
      }
      if (!row || stale(my)) return false;
      row.click();
      return true;
    }

    if (item.kind === "team") return openTeam(item.id, my);

    // Chats: click the row if we can find it, otherwise use the web app's
    // internal deep link (full reload, but always works).
    let row = S.chatRow(item.id);
    if (!row) {
      clickApp("chat");
      row = await waitFor(() => S.chatRow(item.id), 3000);
    }
    if (stale(my)) return false;
    if (row) {
      row.click();
      return true;
    }
    // The ID only ever lands in the URL fragment, and is validated anyway.
    if (!S.isChatId(item.id)) return false;
    store.visit(item.id);
    location.assign(`${location.origin}/_#/l/chat/${item.id}/0`);
    return true;
  }

  async function jump(item) {
    const my = ++navSeq;
    navigating = true;
    try {
      const ok = await navigate(item, my);
      if (ok && !stale(my) && item.kind !== "app") {
        // One visit per jump; mark it as the current selection so the next
        // scan doesn't count the same selection change a second time.
        store.visit(item.id);
        lastSelected = item.id;
      }
      return ok;
    } finally {
      if (!stale(my)) {
        await sleep(500);
        if (!stale(my)) {
          lastSelected = S.selectedChatId() || S.selectedChannelId() || lastSelected;
          navigating = false;
        }
      }
    }
  }

  // Walks every team once so all channels get indexed. Visits are not
  // recorded while it runs, and any jump you make cancels it.
  async function indexAllTeams(onProgress) {
    if (indexing) return -1;
    indexing = true;
    const my = ++navSeq;
    navigating = true;
    try {
      clickApp("teams");
      await sleep(300);
      if (!(await waitFor(() => S.teamCards().length, 2500))) S.backToAllTeams()?.click();
      const cards = await waitFor(() => (S.teamCards().length ? S.teamCards() : null), 5000);
      if (!cards || stale(my)) return 0;
      scan();
      const teamIds = cards.map(S.teamIdFromCard);
      let n = 0;
      for (const id of teamIds) {
        if (stale(my)) break;
        onProgress?.(++n, teamIds.length, store.items[id]?.name || "");
        if (!(await openTeam(id, my))) continue;
        await waitFor(() => S.anyChannelRendered(), 5000);
        await sleep(400);
        scan();
      }
      if (!stale(my)) clickApp("teams");
      return n;
    } finally {
      indexing = false;
      if (!stale(my)) {
        lastSelected = S.selectedChatId() || S.selectedChannelId() || lastSelected;
        navigating = false;
      }
    }
  }

  window.TSX.indexer = { start, stop, scan, jump, clickApp, indexAllTeams, waitFor, sleep };
})();
