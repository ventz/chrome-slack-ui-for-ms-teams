(() => {
  "use strict";
  const { store, indexer } = window.TSX;

  // Teams rewrites <html class="..."> when it applies its own theme, so the
  // skin is switched with a data attribute instead, and re-applied if Teams
  // ever strips it.
  const ATTR = "data-tsx-theme";
  const DARK_TEXT = [29, 28, 29]; // Slack's #1d1c1d
  const WHITE = [255, 255, 255];

  // ---- Color math (WCAG relative luminance and contrast) ---------------------
  const HEX = /^#?([0-9a-f]{6})$/i;
  const toRgb = (hex) => {
    const n = parseInt(hex.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const toHex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // Same hue and saturation, lightness set to l (0-1): a pastel that keeps
  // the color's character, unlike mixing with white.
  function lighten(rgb, l) {
    const [r, g, b] = rgb.map((v) => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const l0 = (max + min) / 2;
    const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l0 - 1));
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const [r1, g1, b1] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [r1, g1, b1].map((v) => Math.round((v + m) * 255));
  }

  // Text color with the better contrast on this background.
  const fgFor = (bg) => (contrast(WHITE, bg) >= contrast(DARK_TEXT, bg) ? WHITE : DARK_TEXT);
  // Shade a background away from the light: darken light colors less
  // aggressively than dark ones so hover stays visible on both.
  const deepen = (rgb, t) => mix(rgb, lum(rgb) > 0.5 ? DARK_TEXT : [0, 0, 0], t);

  const VARS = [
    "--tsx-frame", "--tsx-frame-bottom", "--tsx-frame-fg", "--tsx-frame-fg-rgb",
    "--tsx-side", "--tsx-side-bottom", "--tsx-side-hover", "--tsx-side-pressed", "--tsx-side-fg", "--tsx-side-fg-rgb",
    "--tsx-active", "--tsx-active-fg", "--tsx-presence", "--tsx-badge", "--tsx-badge-fg", "--tsx-badge-soft", "--tsx-badge-soft-fg",
  ];

  // Slack theme string: "navigation,selected,presence,notifications", plus
  // Slack's two theme checkboxes. Invalid strings are ignored and the CSS
  // defaults stay in effect.
  function applyColors(s) {
    const parts = String(s.slackTheme || "").split(",").map((p) => p.trim());
    const style = document.documentElement.style;
    if (parts.length < 4 || !parts.slice(0, 4).every((p) => HEX.test(p))) {
      VARS.forEach((v) => style.removeProperty(v));
      return;
    }
    const [nav, active, presence, badge] = parts.slice(0, 4).map(toRgb);
    const set = (k, v) => style.setProperty(k, v);

    // Frame (title bar + rail). "Window gradient" blends toward the
    // selected-items color at the bottom, as Slack does.
    const bottom = s.windowGradient ? mix(nav, active, 0.55) : nav;
    // Text must work at both ends of the gradient: take the color whose
    // worst-case contrast across the two ends is higher.
    const worst = (c) => Math.min(contrast(c, nav), contrast(c, bottom));
    const frameFg = worst(WHITE) >= worst(DARK_TEXT) ? WHITE : DARK_TEXT;
    set("--tsx-frame", toHex(nav));
    set("--tsx-frame-bottom", toHex(bottom));
    set("--tsx-frame-fg", toHex(frameFg));
    set("--tsx-frame-fg-rgb", frameFg.join(", "));

    // Sidebar: a pale tint of the navigation color by default, or a dark
    // shade with "Darker sidebars".
    const side = s.darkerSidebars ? deepen(nav, 0.45) : mix(nav, WHITE, 0.9);
    // With the window gradient, the light sidebar's tint follows it too.
    const sideBottom = s.darkerSidebars ? side : mix(bottom, WHITE, 0.9);
    // Slack tints light-sidebar text with the navigation color (a deep shade
    // of it). Use that when it stays clearly readable (7:1) on both ends of
    // the sidebar, otherwise plain near-black/white.
    const tinted = mix(nav, DARK_TEXT, 0.25);
    const tintOk = !s.darkerSidebars && Math.min(contrast(tinted, side), contrast(tinted, sideBottom)) >= 7;
    const sideFg = tintOk ? tinted.map(Math.round) : fgFor(side);
    set("--tsx-side", toHex(side));
    set("--tsx-side-bottom", toHex(sideBottom));
    set("--tsx-side-hover", toHex(mix(side, s.darkerSidebars ? WHITE : nav, 0.1)));
    set("--tsx-side-pressed", toHex(mix(side, s.darkerSidebars ? WHITE : nav, 0.16)));
    set("--tsx-side-fg", toHex(sideFg));
    set("--tsx-side-fg-rgb", sideFg.join(", "));

    set("--tsx-active", toHex(active));
    set("--tsx-active-fg", toHex(fgFor(active)));
    set("--tsx-presence", toHex(presence));
    set("--tsx-badge", toHex(badge));
    set("--tsx-badge-fg", toHex(fgFor(badge)));
    // Slack draws notification badges as a soft pastel of the color with
    // dark text (the "99+" pill on Activity).
    const soft = lighten(badge, 0.7);
    set("--tsx-badge-soft", toHex(soft));
    set("--tsx-badge-soft-fg", toHex(fgFor(soft)));
  }

  // "Increase contrast" in the OS turns on the high-contrast variant too.
  const moreContrast = window.matchMedia("(prefers-contrast: more)");

  // Windows High Contrast / forced colors: leave Teams alone so the system
  // colors (including selection highlight) work as the user configured them.
  const forced = window.matchMedia("(forced-colors: active)");

  function applySettings(s) {
    applyColors(s);
    window.TSX.a11y?.sync();
    const el = document.documentElement;
    el.toggleAttribute("data-tsx-hc", !!s.highContrast || moreContrast.matches);
    el.toggleAttribute("data-tsx-readable", !!s.readableWidth);
    const on = !!s.theme && !forced.matches;
    if (on) {
      if (!el.hasAttribute(ATTR)) el.setAttribute(ATTR, "");
    } else if (el.hasAttribute(ATTR)) {
      el.removeAttribute(ATTR);
    }
  }
  // Re-apply if Teams strips our attribute or rewrites <html style> (which
  // holds the computed theme colors).
  new MutationObserver(() => {
    const el = document.documentElement;
    const wantOn = !!store.settings.theme && !forced.matches;
    const lostColors = HEX.test(String(store.settings.slackTheme).split(",")[0]?.trim() || "") && !el.style.getPropertyValue("--tsx-frame");
    if (wantOn !== el.hasAttribute(ATTR) || lostColors) applySettings(store.settings);
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: [ATTR, "style"],
  });
  forced.addEventListener("change", () => applySettings(store.settings));
  moreContrast.addEventListener("change", () => applySettings(store.settings));

  // Apply immediately (from defaults) so there is no flash of the stock UI,
  // then again once stored settings load.
  applySettings(store.settings);

  // Slack opens on your conversations; Teams opens on whatever app it last
  // showed (often the Teams grid). Switch to Chat once at startup, but only
  // on the plain start page (not a deep link) and only if you haven't
  // clicked or typed anything yet.
  async function openInChat() {
    if (location.hash.length > 2 || /\/l\//.test(location.pathname)) return;
    let touched = false;
    const mark = () => (touched = true);
    window.addEventListener("pointerdown", mark, { capture: true, once: true });
    window.addEventListener("keydown", mark, { capture: true, once: true });
    const { S } = window.TSX;
    const btn = await indexer.waitFor(() => S.appButton("chat"), 30000, 250);
    // Give Teams a moment to restore its last app first, then override it.
    await indexer.sleep(1200);
    if (!btn || touched || S.chatTitleEls().length) return;
    S.appButton("chat")?.click();
  }

  window.TSX.shutdown = () => {
    if (window.TSX.dead) return;
    window.TSX.dead = true;
    indexer.stop();
    window.TSX.me?.stop();
    window.TSX.a11y?.stop();
  };

  store.load().then(() => {
    applySettings(store.settings);
    store.onSettingsChange(applySettings);
    const boot = () => {
      indexer.start();
      window.TSX.a11y.start();
      window.TSX.me.start();
      if (store.settings.openInChat) openInChat();
    };
    if (document.body) boot();
    else document.addEventListener("DOMContentLoaded", boot, { once: true });
  });
})();
