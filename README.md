<div align="center">

<img src="docs/images/chrome-slack-ui-for-ms-teams-icon.png" alt="project logo: a white hash sign on a crimson-to-purple rounded square with a green presence dot" width="160">

<h1>Slack UI for MS Teams</h1>

<p><strong>⭐ If Slack UI for MS Teams is useful to you, please star it: click the ☆ Star button at the top right of the <a href="https://github.com/ventz/chrome-slack-ui-for-ms-teams">GitHub repo page</a>.</strong></p>

<p>
A Chrome extension that makes the Microsoft Teams web app look and behave like Slack:<br>
your Slack theme, a compact Slack sidebar, flat messages, Slack's message box, and a <code>⌘K</code> quick switcher.
</p>

<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
<img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4.svg" alt="Chrome Manifest V3">
<img src="https://img.shields.io/badge/network%20requests-none-2BAC76.svg" alt="Network requests: none">
<a href="https://github.com/ventz/chrome-slack-ui-for-ms-teams/stargazers"><img src="https://img.shields.io/github/stars/ventz/chrome-slack-ui-for-ms-teams?style=social" alt="GitHub stars"></a>

</div>

<p align="center">
  <img src="docs/images/screenshot-chat.jpg" alt="Microsoft Teams with the Slack skin: a crimson frame and app rail, a pale pink sidebar with a blue pill on the selected chat, and flat left-aligned messages with avatars and names" width="900">
</p>
<p align="center">
  <img src="docs/images/screenshot-switcher.jpg" alt="The Cmd+K quick switcher open over Teams, listing channels, chats, a team and a Teams search for the query des" width="900">
</p>
<p align="center"><sub>Screenshots use made-up names and messages.</sub></p>

## Table of Contents

- [Overview](#overview)
- [Quick Install](#quick-install)
- [Features](#features)
- [Usage](#usage)
- [Your Slack theme](#your-slack-theme)
- [Privacy](#privacy)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

## Overview

If you live in Slack and have to use Microsoft Teams, Teams' layout and navigation get in the way: two-line chat rows, message bubbles, a centered column of text, and no fast way to jump between conversations.

This extension reskins the Teams web app (`teams.cloud.microsoft` and `teams.microsoft.com`) to look like the Slack desktop client and adds Slack's keyboard workflow on top. It runs entirely in your browser, uses only the `storage` permission, and makes no network requests.

It is unofficial and not affiliated with, endorsed by, or sponsored by Slack Technologies, Salesforce, or Microsoft.

## Quick Install

```bash
git clone https://github.com/ventz/chrome-slack-ui-for-ms-teams
```

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and choose the `chrome-slack-ui-for-ms-teams` folder.
3. Open or reload [teams.cloud.microsoft](https://teams.cloud.microsoft/).

Optional: in Chrome's menu choose **Cast, save, and share → Install page as app** to run Teams in its own window, like a desktop app. The extension still applies.

## Features

- **Slack's look, measured from the Slack client:**
  - Frame and sidebar: your theme's navigation color on the title bar and app rail (with Slack's window gradient), and a pale tinted sidebar with 28px single-line rows.
  - Layout: the selected conversation as a pill, sidebar and content in one rounded card, set in Lato (bundled).
  - Messages: flat and left-aligned, with your own name and avatar shown, avatars aligned with names, and space between senders.
  - Message box: Slack's layout, with the tools under the text and Send on the right.
- **`⌘K` quick switcher:** fuzzy search over every chat, channel, team and Teams section you have seen, ranked by how often and how recently you open them.
- **Slack's hover actions:** the reaction toolbar appears when you hover anywhere on a message's row, pinned to the right.
- **Keyboard navigation:** `⌥↑` / `⌥↓` for the previous or next conversation, and `⌥F6` to cycle between regions.
- **Opens in Chat**, like Slack, instead of whatever Teams app was last open.
- **Accessibility:**
  - Screen-reader announcements and a stronger keyboard focus ring.
  - A high-contrast mode that also follows the system's "Increase contrast" setting.
  - Optional: a readable line length, and new messages read aloud.
  - The skin steps aside in Windows High Contrast mode.

## Usage

| Keys | Action |
|---|---|
| `⌘K` (macOS) / `Ctrl+K` | Open or close the quick switcher |
| `↑` `↓`, `Tab` (and `Ctrl+N` / `Ctrl+P` on macOS) | Move through results |
| `↵` / `Esc` | Open the highlighted result / close |
| `⌥↑` / `⌥↓` (`Alt+↑` / `Alt+↓`) | Previous / next conversation in the sidebar (not while typing) |
| `⌥F6` / `⇧⌥F6` (`Alt+F6` / `Shift+Alt+F6`) | Next / previous region: search, app bar, sidebar, messages, message box |

Type part of a name (`jan doe`), initials (`jd`), or a channel plus its team (`design web`). The last row always offers a full Teams search for what you typed.

The switcher knows conversations once it has seen them. Chats are picked up as soon as Teams loads; channels when you open a team. To index every channel at once, open the switcher with an empty query and choose **Index all teams and channels**.

`⌘K` replaces Teams' own "insert link" shortcut in the message box. Use the link button in the formatting toolbar instead.

The toolbar popup turns each part on or off: the Slack look, the switcher, the `⌥↑`/`⌥↓` keys, opening in Chat, and the accessibility options.

## Your Slack theme

In Slack, open **Preferences → Appearance → Custom theme → Share** and copy the colors. Then paste them into this extension's popup:

```
#9E0B2E,#0B4C8C,#137700,#1A8343
```

The four colors are navigation, selected items, presence and notifications, in Slack's order. Slack's **Window gradient** and **Darker sidebars** options are in the popup too. Text colors are picked for contrast automatically, and the popup warns you if a color can't reach WCAG's 4.5:1.

## Privacy

- **No network access.** The extension makes no network requests of any kind and has no host permissions; its only permission is `storage`.
- **What it stores:** conversation names, IDs and recent visit times, so `⌘K` can find and rank them. They live in `chrome.storage.local` on your computer, and entries not seen for 90 days are dropped.
- **What it never stores:** message text. The optional announcer passes new messages to your screen reader and nothing else.
- **Clear index** in the popup deletes the stored conversations at any time.

See [SECURITY.md](SECURITY.md) to report a vulnerability.

## Documentation

- [Architecture](docs/architecture.md): how the extension hooks into Teams, file by file, and what to fix when a Teams update breaks something.
- [Contributing](CONTRIBUTING.md): development setup, including auto-reload while you edit.

## Contributing

Issues and pull requests are welcome. Teams changes its web app often, so reports of anything that stopped matching are especially useful. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © Ventz Petkov

Lato is bundled under the [SIL Open Font License](fonts/OFL.txt). Slack is a trademark of Slack Technologies, LLC; Microsoft Teams is a trademark of Microsoft Corporation.
