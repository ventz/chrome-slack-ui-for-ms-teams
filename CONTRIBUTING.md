# Contributing

Thanks for helping. The most useful contributions are reports and fixes for things Teams changed: its web app updates often, and every update can move an element the skin depends on.

## Reporting a problem

Open an issue with:

- what looks or behaves wrong, and what you expected;
- a screenshot with any private conversation content blurred or cropped out;
- your Chrome version and whether Teams is in its light or dark theme.

## Development setup

1. Clone the repo and load it unpacked (see the README's Quick Install).
2. Edit any file. While the extension is loaded unpacked, `src/background.js` notices the change within a second and reloads the extension.
3. Reload the Teams tab to pick up the new content scripts.

There is no build step and there are no dependencies. Before you send a pull request:

- run `node --check` on each changed `.js` file;
- keep every assumption about Teams' page structure in `src/selectors.js` or `src/slack.css`, and never depend on Teams' generated class names (see [docs/architecture.md](docs/architecture.md));
- keep the extension free of network requests and new permissions.

## Pull requests

Keep each pull request to one change, describe what you tested in Teams, and include a before/after screenshot for visual changes.
