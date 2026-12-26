# Content Blocker for PC

**NoScroll** — a Chrome / Edge / Brave extension that blocks short-form video
on your PC, so YouTube, Instagram and Facebook stop eating your time.

Normal videos, posts and messages keep working. Only the infinite-scroll
stuff dies.

## What it blocks

| Platform | Blocked |
| --- | --- |
| YouTube | Shorts shelf, sidebar entry and Shorts cards are hidden; any `/shorts/...` link redirects to a block page |
| Instagram | Reels tab and reel posts are hidden; `/reels/` and `/reel/...` links redirect to a block page |
| Facebook | Reel links and posts are hidden; `/reel/...` links redirect to a block page |

## Features

- **Password lock** — set a password on first open; after that, every time
  you open the extension it asks for the password before you can pause or
  unblock anything, so you can't undo blocking on impulse. Only a salted
  SHA-256 hash is stored, never the password itself. 3 wrong tries =
  1-minute lockout. There is no reset button — forgetting the password means
  removing and reinstalling the extension. That hassle is the point.
- **Two-layer blocking** — Shorts/Reels UI is hidden so there's nothing to
  click, and direct Shorts/Reels URLs are redirected before the video loads.
- **Per-site toggles** + a master on/off switch.
- **Pause for 5 minutes**, then blocking auto-resumes.
- **Blocked counter** — how many Shorts/Reels it stopped today and in total.
- **Private by design** — no account, no tracking, no server. Settings and
  the counter live in `chrome.storage.local` inside your browser only.

## Install (Chrome / Edge / Brave)

1. Download this repo: green **Code** button → **Download ZIP**, then unzip it
   somewhere permanent, e.g. `C:\dev\content-blocker-for-pc`.
   (Don't delete the folder afterwards — the browser loads the extension
   from it.)
2. Open `chrome://extensions` (Edge: `edge://extensions`,
   Brave: `brave://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the folder that directly contains
   `manifest.json`.
5. Pin the NoScroll icon from the puzzle-piece menu.
6. Click the icon and set your password.
7. Test it: open `youtube.com/shorts` — you should land on the
   "Not today." page, and the Shorts shelf should be gone from the homepage.

### Firefox

Firefox supports most of this, but unpacked extensions are temporary there:
open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** →
pick `manifest.json`. It disappears when Firefox closes. Chrome/Edge/Brave
is the recommended home for it.

## How it works

- `manifest.json` — Manifest V3 extension definition. Permissions are kept
  minimal: `storage`, plus access to YouTube, Instagram and Facebook only.
- `content.js` — injected into those three sites. It hides Shorts/Reels UI
  with CSS, watches for URL changes (these sites are single-page apps, so
  navigation doesn't reload the page), and redirects direct Shorts/Reels
  URLs to the block page.
- `popup.html` / `popup.js` — the toolbar popup: password lock/unlock,
  toggles, pause button and counter. The password is verified by comparing
  salted SHA-256 hashes via the Web Crypto API.
- `blocked.html` / `blocked.js` — the "Not today." page.
- `icons/` — extension icons.

## Tech stack

- JavaScript (vanilla, no frameworks, no build step)
- HTML / CSS
- Chrome Extension Manifest V3 APIs (`chrome.storage`, content scripts)
- Web Crypto API (SHA-256 password hashing)

## Limitations

- The password guards the extension popup only. No extension can stop you
  from disabling or removing it in `chrome://extensions` — that's a browser
  rule. The password's job is friction against the impulse click, not a vault.
- If YouTube/Instagram/Facebook redesign their pages, the CSS selectors that
  hide Shorts/Reels UI may need updating. The URL redirect layer keeps
  working regardless.

## Roadmap

- Scheduled focus hours (e.g. block only 9am–9pm)
- Daily allowance (e.g. 10 minutes of Shorts, then hard block)
- Block TikTok and the X video tab too
- Sync settings across PCs with `chrome.storage.sync`

## Author

**Afnan Shariff** — [github.com/ftafnann](https://github.com/ftafnann)
