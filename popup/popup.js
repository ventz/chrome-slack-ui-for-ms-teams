"use strict";
const SETTINGS_KEY = "tsx:settings";
const INDEX_KEY = "tsx:index";
// One source of truth for defaults: src/store.js (loaded before this file).
const DEFAULTS = window.TSX.DEFAULTS;
const DEFAULT_THEME = DEFAULTS.slackTheme;
const TOGGLES = ["theme", "switcher", "altArrows", "windowGradient", "darkerSidebars", "openInChat", "highContrast", "readableWidth", "announceMessages"];

// Slack's "Copy theme" gives 4 hex colors (older versions give 8 or 10; the
// first 4 positions don't line up with the new order, so only 4 are accepted).
function parseTheme(str) {
  const parts = String(str).split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length !== 4 || !parts.every((p) => /^#?[0-9a-f]{6}$/i.test(p))) return null;
  return parts.map((p) => "#" + p.replace("#", "").toUpperCase());
}

// WCAG contrast of the best text color (white or near-black) on a color.
function bestContrast(hex) {
  const lum = (h) => {
    const n = parseInt(h.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
      .map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  };
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const l = lum(hex);
  return Math.max(ratio(l, 1), ratio(l, lum("#1d1c1d")));
}

function contrastWarning(colors) {
  const names = ["Navigation", "Selected items"];
  const weak = [0, 1].filter((i) => bestContrast(colors[i]) < 4.5).map((i) => names[i]);
  return weak.length
    ? `${weak.join(" and ")} can't reach 4.5:1 contrast with any text color; labels there may be hard to read.`
    : "";
}

async function init() {
  const got = await chrome.storage.local.get([SETTINGS_KEY, INDEX_KEY]);
  const settings = { ...DEFAULTS, ...(got[SETTINGS_KEY] || {}) };
  const save = () => chrome.storage.local.set({ [SETTINGS_KEY]: settings });

  for (const key of TOGGLES) {
    const box = document.getElementById(key);
    box.checked = !!settings[key];
    box.addEventListener("change", () => {
      settings[key] = box.checked;
      save();
    });
  }

  const input = document.getElementById("slackTheme");
  const err = document.getElementById("themeError");
  const warn = document.getElementById("themeWarn");
  const swatches = [...document.querySelectorAll(".swatches span")];
  const paint = (colors) => swatches.forEach((s, i) => (s.style.background = colors?.[i] || "transparent"));
  input.value = settings.slackTheme;
  paint(parseTheme(settings.slackTheme));
  const initial = parseTheme(settings.slackTheme);
  warn.textContent = initial ? contrastWarning(initial) : "";

  // Slack's copied text can include a label before the colors.
  const read = () => parseTheme(input.value.replace(/^[^#]*(?=#)/, ""));

  // Apply valid themes live while typing; only complain once the user leaves
  // the field, so a screen reader isn't interrupted on every keystroke.
  input.addEventListener("input", () => {
    const colors = read();
    paint(colors);
    warn.textContent = colors ? contrastWarning(colors) : "";
    if (colors) {
      input.setAttribute("aria-invalid", "false");
      err.textContent = "";
      settings.slackTheme = colors.join(",");
      save();
    }
  });
  input.addEventListener("change", () => {
    const colors = read();
    const empty = !input.value.trim();
    input.setAttribute("aria-invalid", colors || empty ? "false" : "true");
    err.textContent = colors || empty ? "" : "Expected 4 colors, like #9E0B2E,#0B4C8C,#137700,#1A8343";
  });
  document.getElementById("resetTheme").addEventListener("click", () => {
    input.value = DEFAULT_THEME;
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("change"));
  });

  showCount(got[INDEX_KEY] || {});
  document.getElementById("clear").addEventListener("click", async () => {
    await chrome.storage.local.remove(INDEX_KEY);
    showCount({});
  });
}

function showCount(index) {
  const items = Object.values(index);
  const n = (k) => items.filter((i) => (Array.isArray(k) ? k.includes(i.kind) : i.kind === k)).length;
  document.getElementById("count").textContent =
    `${n(["dm", "group", "meeting"])} chats · ${n("channel")} channels · ${n("team")} teams indexed`;
}

init();
