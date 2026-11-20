// Development helper: when the extension is loaded unpacked ("Load
// unpacked" in chrome://extensions), poll its own files and reload the
// extension when any of them change, so edits apply without clicking reload.
// Does nothing for a packed/store install. Only reads the extension's own
// files; no network access.
"use strict";

const WATCH = [
  "manifest.json",
  "src/selectors.js",
  "src/store.js",
  "src/indexer.js",
  "src/switcher.js",
  "src/keys.js",
  "src/fonts.js",
  "src/a11y.js",
  "src/me.js",
  "src/main.js",
  "src/background.js",
  "src/slack.css",
  "popup/popup.html",
  "popup/popup.js",
];

async function snapshot() {
  const parts = await Promise.all(
    WATCH.map((p) =>
      fetch(chrome.runtime.getURL(p), { cache: "no-store" })
        .then((r) => r.text())
        .catch(() => "")
    )
  );
  return parts.join("\u0000");
}

// Started from top-level code (each time the worker spins up) and from the
// startup/install events, which wake the worker after a browser restart.
// The guard makes repeated starts harmless.
let watching = false;
function watch() {
  if (watching) return;
  chrome.management.getSelf(async (self) => {
    if (watching || self.installType !== "development") return;
    watching = true;
    let last = await snapshot();
    setInterval(async () => {
      // Any extension API call resets the service worker's idle timer, which
      // keeps this watcher alive while the unpacked extension is loaded.
      chrome.runtime.getPlatformInfo(() => {});
      const now = await snapshot();
      if (now !== last) chrome.runtime.reload();
    }, 1000);
  });
}
chrome.runtime.onStartup.addListener(watch);
chrome.runtime.onInstalled.addListener(watch);
watch();
