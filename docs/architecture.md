# Architecture

Plain Manifest V3 content scripts: no build step, no dependencies, no network access.

## Contents

- [Files](#files)
- [How the skin works](#how-the-skin-works)
- [How navigation works](#how-navigation-works)
- [When Teams changes its UI](#when-teams-changes-its-ui)

## Files

| File | Role |
|---|---|
| `manifest.json` | MV3 manifest: content scripts on the two Teams origins, `storage` permission only |
| `src/selectors.js` | Every assumption about Teams' page structure, in one place |
| `src/slack.css` | The Slack skin, scoped under `html[data-tsx-theme]` |
| `src/main.js` | Settings, theme colors computed by contrast, "open in Chat" |
| `src/indexer.js` | Watches the sidebar, remembers chats/channels/teams, navigates to them |
| `src/switcher.js` | The `⌘K` UI, in a closed shadow root |
| `src/keys.js` | Global shortcuts and switcher input, registered before Teams' own |
| `src/a11y.js` | Live region, `⌥F6` region cycling, optional new-message announcements |
| `src/me.js` | Your name and avatar on your own messages |
| `src/fonts.js` | Loads the bundled Lato through the FontFace API, which page CSP doesn't block |
| `src/store.js` | Settings defaults (shared with the popup) and the index in `chrome.storage.local` |
| `src/background.js` | Development-only auto-reload when the extension is loaded unpacked |
| `popup/` | The toolbar popup: feature switches, theme, accessibility options |
| `fonts/` | Lato (Latin subset, registered as "TSX Sans" because subsetting makes it a modified version under its license) and the license |
| `icons/` | Toolbar and store icons |
| `.github/` | CI check (script syntax, manifest files, permissions) and Dependabot for the workflow's actions |

## How the skin works

Teams' CSS class names are generated hashes that change between releases, so the skin never uses them. It relies on:

- `data-tid` attributes (`app-layout-area--mid-nav`, `chat-pane-message`, `ckeditor`, ...)
- ARIA roles and element ids (`role="treeitem"`, `title-chat-list-item_<id>`)
- Fluent UI's semantic class names (`fui-ChatMessage__body`, `fui-TreeItemLayout`, ...)

**Colors.** Fluent UI v9 reads colors from CSS custom properties that each `FluentProvider` defines on its own element. Each region (the frame or the sidebar) sets a few `--r-*` variables, and one shared block maps Fluent's tokens, plus Teams' own `--colorDefaultBackground*` tokens, onto them. The overrides use `!important`, on the region and on every provider nested inside it. Hover, pressed and selected states then follow automatically.

**Theme.** `main.js` turns the four Slack colors into CSS variables on `<html>`:

- the frame and its gradient
- the sidebar tint
- text colors chosen by WCAG contrast
- the pastel badge

**Layout fixes that need script.** A few things can't be detected with CSS, so a small script tags them and the CSS styles the tag:

- Teams marks which of your messages starts a group only through computed style; `me.js` reads it and adds a `data-tsx-first` attribute.
- Your avatar URL comes from the profile button and is passed to the CSS as a variable.

## How navigation works

The indexer watches only the sidebar and the teams grid, and accepts IDs only in Teams' formats. It records names, IDs and visit times.

A jump from the switcher clicks the same row you would click:

- **Chats:** if the row isn't rendered, it opens the Chat app first. As a last resort it uses the web app's internal link `/_#/l/chat/<id>/0`, which reloads the page.
- **Channels:** it opens the Teams app, then the team (from the grid or the list layout), then the channel.

Every navigation has a sequence number, so a slow jump never lands after a newer one, and selections the code makes on the way are not counted as visits.

The switcher's keys and clicks are handled in window capture listeners registered at `document_start`. Teams stops some events, Escape in particular, before they would reach the switcher's input.

## When Teams changes its UI

When something breaks after a Teams update, the fix almost always belongs in `src/selectors.js` (where things are) or `src/slack.css` (how they look). To find the new structure:

1. Open Teams with DevTools.
2. Inspect the element that changed.
3. Look for a stable `data-tid`, role, id or `fui-*` class on it or a parent.
