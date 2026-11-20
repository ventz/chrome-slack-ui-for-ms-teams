# Security Policy

## Reporting a vulnerability

Please report security issues privately through GitHub's **Report a vulnerability** button on the repository's Security tab, not in a public issue. Include what an attacker could do, the steps to reproduce it, and the Chrome version.

## Design commitments

- The extension makes no network requests and has no host permissions. Its only permission is `storage`.
- It never stores message text. It stores conversation names, IDs and visit times in `chrome.storage.local`, on your computer only.
- It loads no remote code. Everything it runs ships in this repository.
- Page content is always inserted as text, never as HTML.

A change that weakens any of these is treated as a security bug.
