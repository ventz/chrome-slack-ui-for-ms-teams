// Your own messages, Slack style: name and avatar on the first message of
// each of your groups (Teams shows neither). Teams keeps your name in the DOM
// but visually hidden; slack.css un-hides it on messages tagged here.
//
// Which message starts a group is only visible in computed style, so it is
// detected here rather than in CSS.
(() => {
  "use strict";

  const FIRST = "data-tsx-first";

  function setAvatar() {
    const img = document.querySelector('[data-tid="me-control-avatar"] img');
    const src = img?.currentSrc || img?.src || "";
    const root = document.documentElement.style;
    // Same-origin Teams URL (served with your session cookie); only allow
    // http(s) and escape quotes so the value can't break out of url("").
    if (/^https:\/\//.test(src)) {
      root.setProperty("--tsx-me-avatar", `url("${src.replace(/["\\\n]/g, "")}")`);
    }
  }

  // Follow-up messages get an absolutely positioned (hover-only) timestamp;
  // the first message of a group has it in normal flow. slack.css never
  // changes the timestamp's position, so this stays a clean signal even
  // after the header is restyled, and when Teams recycles elements.
  function tag() {
    for (const m of document.querySelectorAll(".fui-ChatMyMessage")) {
      const time = m.querySelector(":scope > div > .fui-ChatMyMessage__timestamp");
      const first = !!time && getComputedStyle(time).position !== "absolute";
      if (first && !m.hasAttribute(FIRST)) m.setAttribute(FIRST, "");
      else if (!first && m.hasAttribute(FIRST)) m.removeAttribute(FIRST);
    }
  }

  let timer = null;
  let observer = null;
  function start() {
    setAvatar();
    tag();
    observer = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setAvatar();
        tag();
      }, 250);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
  function stop() {
    observer?.disconnect();
    clearTimeout(timer);
  }

  window.TSX.me = { start, stop };
})();
