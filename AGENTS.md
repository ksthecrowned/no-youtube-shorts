# AGENTS.md

## Cursor Cloud specific instructions

### Project overview

This is **No YouTube Shorts**, a Chrome Manifest V3 browser extension that hides/blocks YouTube Shorts content. It is written in vanilla JavaScript, HTML, and CSS with no build system, no package manager, and no external dependencies.

### Key files

| File | Role |
|---|---|
| `manifest.json` | Chrome Extension Manifest V3 config |
| `content.js` | Content script injected on `youtube.com` — hides Shorts sections, blocks playback, redirects `/shorts/` URLs |
| `shared-settings.js` | Settings defaults, get/save via `chrome.storage.sync`, normalization logic |
| `settings.js` | Settings popup page logic |
| `settings.html` | Settings popup UI (also used as the options page) |
| `settings.css` | Styles for settings popup |

### Running / testing

- **No build step required.** Files are loaded directly by the browser.
- **No automated tests exist.** Testing is manual via a Chromium-based browser.
- **No linter is configured.** No `package.json` or linting config files exist.
- **Loading the extension:** Open `chrome://extensions` in Chromium/Chrome, enable Developer Mode, click "Load unpacked", and select the `/workspace` directory.
- **Settings popup:** Click the extension icon in the toolbar, or go to `chrome://extensions` → extension details → "Extension options" to view `settings.html`.
- **Content script:** Navigate to `https://www.youtube.com` to verify Shorts sections are hidden.
- The settings UI can also be previewed standalone by opening `settings.html` directly in a browser (the `chrome.storage` API calls will gracefully degrade).

### Gotchas

- The extension UI and all user-facing strings are in French.
- `shared-settings.js` is loaded as a content script (before `content.js`) and also as a regular `<script>` in `settings.html`. It exposes `window.NoShortsSharedSettings`.
- `content.js` falls back to `FALLBACK_SETTINGS` if `window.NoShortsSharedSettings` is not available.
