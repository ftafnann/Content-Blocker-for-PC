(() => {
  "use strict";

  const DEFAULTS = {
    enabled: true,
    youtube: true,
    instagram: true,
    facebook: true,
    pausedUntil: 0,
    blockedTotal: 0,
    blockedToday: 0,
    blockedDate: ""
  };

  let settings = { ...DEFAULTS };
  let blocking = false;
  let lastUrl = location.href;

  const host = location.hostname.replace(/^www\./, "");
  const site =
    host.endsWith("youtube.com") ? "youtube" :
    host.endsWith("instagram.com") ? "instagram" :
    host.endsWith("facebook.com") ? "facebook" : null;

  if (!site) return;

  const CSS = `
    /* ---------- YouTube Shorts ---------- */
    html.noscroll-on.noscroll-youtube ytd-rich-shelf-renderer[is-shorts],
    html.noscroll-on.noscroll-youtube ytd-reel-shelf-renderer,
    html.noscroll-on.noscroll-youtube ytd-guide-entry-renderer:has(a[href^="/shorts"]),
    html.noscroll-on.noscroll-youtube ytd-mini-guide-entry-renderer:has(a[href^="/shorts"]),
    html.noscroll-on.noscroll-youtube ytd-rich-item-renderer:has(a[href^="/shorts/"]),
    html.noscroll-on.noscroll-youtube ytd-video-renderer:has(a[href^="/shorts/"]),
    html.noscroll-on.noscroll-youtube ytd-grid-video-renderer:has(a[href^="/shorts/"]),
    html.noscroll-on.noscroll-youtube ytd-compact-video-renderer:has(a[href^="/shorts/"]),
    html.noscroll-on.noscroll-youtube yt-tab-shape:has([aria-label="Shorts"]),
    html.noscroll-on.noscroll-youtube a[href="/shorts"],
    html.noscroll-on.noscroll-youtube a[href="/shorts/"] {
      display: none !important;
    }

    /* ---------- Instagram Reels ---------- */
    html.noscroll-on.noscroll-instagram a[href="/reels/"],
    html.noscroll-on.noscroll-instagram a[href="/reels"],
    html.noscroll-on.noscroll-instagram article:has(a[href^="/reel/"]),
    html.noscroll-on.noscroll-instagram div:has(> a[href^="/reel/"]) {
      display: none !important;
    }

    /* ---------- Facebook Reels ---------- */
    html.noscroll-on.noscroll-facebook a[href^="/reel/"],
    html.noscroll-on.noscroll-facebook a[href="/reels/"],
    html.noscroll-on.noscroll-facebook a[href="/reels"],
    html.noscroll-on.noscroll-facebook div[role="article"]:has(a[href^="/reel/"]) {
      display: none !important;
    }
  `;

  function injectStyle() {
    if (document.getElementById("noscroll-style")) return;
    const style = document.createElement("style");
    style.id = "noscroll-style";
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function isActive() {
    return Boolean(settings.enabled && settings[site] && Date.now() > (settings.pausedUntil || 0));
  }

  function isBlockedPath() {
    const p = location.pathname;
    if (site === "youtube") return p === "/shorts" || p.startsWith("/shorts/");
    if (site === "instagram") {
      return (
        p === "/reels" || p.startsWith("/reels/") ||
        p.startsWith("/reel/") ||
        /^\/[^/]+\/reels\/?$/.test(p)
      );
    }
    if (site === "facebook") {
      return p === "/reels" || p.startsWith("/reels/") || p.startsWith("/reel/");
    }
    return false;
  }

  function block() {
    if (blocking) return;
    blocking = true;

    const today = new Date().toISOString().slice(0, 10);
    chrome.storage.local.get(
      ["blockedTotal", "blockedToday", "blockedDate"],
      (data) => {
        const sameDay = data.blockedDate === today;
        chrome.storage.local.set(
          {
            blockedTotal: (data.blockedTotal || 0) + 1,
            blockedToday: (sameDay ? data.blockedToday || 0 : 0) + 1,
            blockedDate: today
          },
          () => {
            const target = chrome.runtime.getURL(`blocked.html?site=${site}`);
            location.replace(target);
          }
        );
      }
    );
  }

  function apply() {
    injectStyle();
    const root = document.documentElement;
    root.classList.toggle("noscroll-on", isActive());
    root.classList.add(`noscroll-${site}`);
    if (isActive() && isBlockedPath()) block();
  }

  chrome.storage.local.get(DEFAULTS, (data) => {
    settings = { ...DEFAULTS, ...data };
    apply();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [key, change] of Object.entries(changes)) {
      settings[key] = change.newValue;
    }
    // If the user just re-enabled blocking while sitting on a Short/Reel,
    // apply() will catch it. If they paused, the hiding CSS lifts.
    if (!isActive()) blocking = false;
    apply();
  });

  // YouTube / Instagram / Facebook are single-page apps: the URL changes
  // without a full page load, so watch for it.
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      blocking = false;
      apply();
    }
  }, 400);

  document.addEventListener("DOMContentLoaded", apply);
})();
