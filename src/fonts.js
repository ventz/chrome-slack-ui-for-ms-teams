// Loads the bundled Lato (Slack's typeface is based on Lato) for the skin.
// The font files are read as bytes and registered with the FontFace API,
// which works regardless of the Teams page's Content Security Policy
// (a url() to the extension would be subject to the page's font-src rules).
// Lato is licensed under the SIL Open Font License; see fonts/OFL.txt. The
// files are a Latin subset, a modified version under that license, so they are
// registered as "TSX Sans" rather than under the reserved name.
(() => {
  "use strict";

  const FACES = [
    { file: "fonts/lato-400.woff2", weight: "400", style: "normal" },
    { file: "fonts/lato-400-italic.woff2", weight: "400", style: "italic" },
    { file: "fonts/lato-700.woff2", weight: "700", style: "normal" },
    { file: "fonts/lato-900.woff2", weight: "900", style: "normal" },
  ];

  async function load() {
    await Promise.all(
      FACES.map(async (f) => {
        try {
          const buf = await (await fetch(chrome.runtime.getURL(f.file))).arrayBuffer();
          const face = new FontFace("TSX Sans", buf, { weight: f.weight, style: f.style, display: "swap" });
          await face.load();
          document.fonts.add(face);
        } catch (e) {
          console.warn("[TSX] font not loaded", f.file, e);
        }
      })
    );
  }

  load();
})();
