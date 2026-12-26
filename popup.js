const DEFAULTS = {
  enabled: true,
  youtube: true,
  instagram: true,
  facebook: true,
  pausedUntil: 0,
  blockedTotal: 0,
  blockedToday: 0,
  blockedDate: "",
  // Password lock. Only a salted SHA-256 hash is stored, never the password.
  passwordHash: "",
  passwordSalt: "",
  failedAttempts: 0,
  lockoutUntil: 0
};

const $ = (id) => document.getElementById(id);
const TOGGLES = ["enabled", "youtube", "instagram", "facebook"];
const MAX_ATTEMPTS = 3;
const LOCKOUT_MS = 60 * 1000;

let pausedUntil = 0;
let timer = null;
let lockoutTimer = null;

const store = {
  get: (defaults) =>
    new Promise((resolve) => chrome.storage.local.get(defaults, resolve)),
  set: (obj) =>
    new Promise((resolve) => chrome.storage.local.set(obj, resolve))
};

function show(viewId) {
  for (const id of ["setupView", "lockView", "mainView"]) {
    $(id).classList.toggle("hidden", id !== viewId);
  }
}

function makeSalt() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function validateNewPassword(password, confirm, errorEl) {
  if (password.length < 6) {
    errorEl.textContent = "Use at least 6 characters. Longer = more friction.";
    return false;
  }
  if (password !== confirm) {
    errorEl.textContent = "The two passwords don't match.";
    return false;
  }
  errorEl.textContent = "";
  return true;
}

async function savePassword(password) {
  const salt = makeSalt();
  const hash = await hashPassword(password, salt);
  await store.set({
    passwordSalt: salt,
    passwordHash: hash,
    failedAttempts: 0,
    lockoutUntil: 0
  });
}

/* ---------------- Setup (first run) ---------------- */

$("setupBtn").addEventListener("click", async () => {
  const password = $("newPassword").value;
  const confirm = $("confirmPassword").value;
  if (!validateNewPassword(password, confirm, $("setupError"))) return;
  await savePassword(password);
  $("newPassword").value = "";
  $("confirmPassword").value = "";
  await enterMain();
});

/* ---------------- Unlock ---------------- */

function renderLockout(lockoutUntil) {
  const remaining = lockoutUntil - Date.now();
  if (remaining > 0) {
    $("unlockBtn").disabled = true;
    $("unlockPassword").disabled = true;
    $("lockError").textContent =
      `Too many wrong tries. Try again in ${Math.ceil(remaining / 1000)}s. ` +
      `Use this minute to ask yourself if you really need to unblock.`;
    if (!lockoutTimer) {
      lockoutTimer = setInterval(async () => {
        const data = await store.get(DEFAULTS);
        renderLockout(data.lockoutUntil || 0);
      }, 1000);
    }
  } else {
    $("unlockBtn").disabled = false;
    $("unlockPassword").disabled = false;
    if (lockoutTimer) { clearInterval(lockoutTimer); lockoutTimer = null; }
  }
}

$("unlockBtn").addEventListener("click", async () => {
  const data = await store.get(DEFAULTS);
  if ((data.lockoutUntil || 0) > Date.now()) {
    renderLockout(data.lockoutUntil);
    return;
  }

  const attempt = await hashPassword($("unlockPassword").value, data.passwordSalt);
  if (attempt === data.passwordHash) {
    await store.set({ failedAttempts: 0, lockoutUntil: 0 });
    $("unlockPassword").value = "";
    $("lockError").textContent = "";
    await enterMain();
    return;
  }

  const failed = (data.failedAttempts || 0) + 1;
  if (failed >= MAX_ATTEMPTS) {
    const lockoutUntil = Date.now() + LOCKOUT_MS;
    await store.set({ failedAttempts: 0, lockoutUntil });
    renderLockout(lockoutUntil);
  } else {
    await store.set({ failedAttempts: failed });
    $("lockError").textContent =
      `Wrong password. ${MAX_ATTEMPTS - failed} ${MAX_ATTEMPTS - failed === 1 ? "try" : "tries"} left before a 1-minute lockout.`;
  }
  $("unlockPassword").value = "";
  $("unlockPassword").focus();
});

/* ---------------- Main settings (after unlock) ---------------- */

function renderStatus() {
  const remaining = pausedUntil - Date.now();
  if (remaining > 0) {
    const mins = Math.floor(remaining / 60000);
    const secs = Math.floor((remaining % 60000) / 1000);
    $("status").textContent =
      `Paused — blocking resumes in ${mins}:${String(secs).padStart(2, "0")}`;
    $("pauseBtn").textContent = "Resume blocking now";
  } else {
    $("status").textContent = "";
    $("pauseBtn").textContent = "Pause blocking for 5 minutes";
    if (timer) { clearInterval(timer); timer = null; }
  }
}

async function enterMain() {
  const data = await store.get(DEFAULTS);
  for (const key of TOGGLES) $(key).checked = Boolean(data[key]);
  pausedUntil = data.pausedUntil || 0;

  const today = new Date().toISOString().slice(0, 10);
  $("today").textContent = data.blockedDate === today ? data.blockedToday || 0 : 0;
  $("total").textContent = data.blockedTotal || 0;

  show("mainView");
  renderStatus();
  if (pausedUntil > Date.now() && !timer) timer = setInterval(renderStatus, 1000);
}

for (const key of TOGGLES) {
  $(key).addEventListener("change", (e) => {
    chrome.storage.local.set({ [key]: e.target.checked });
  });
}

$("pauseBtn").addEventListener("click", () => {
  if (pausedUntil > Date.now()) {
    pausedUntil = 0;
  } else {
    pausedUntil = Date.now() + 5 * 60 * 1000;
    if (!timer) timer = setInterval(renderStatus, 1000);
  }
  chrome.storage.local.set({ pausedUntil });
  renderStatus();
});

/* ---------------- Change password ---------------- */

$("changeToggleBtn").addEventListener("click", () => {
  $("changeView").classList.toggle("hidden");
  $("changeSuccess").textContent = "";
});

$("changeBtn").addEventListener("click", async () => {
  const password = $("changeNew").value;
  const confirm = $("changeConfirm").value;
  if (!validateNewPassword(password, confirm, $("changeError"))) return;
  await savePassword(password);
  $("changeNew").value = "";
  $("changeConfirm").value = "";
  $("changeSuccess").textContent =
    "Password changed. Use the new one next time you open NoScroll.";
});

/* ---------------- Enter key submits ---------------- */

for (const [inputId, btnId] of [
  ["confirmPassword", "setupBtn"],
  ["unlockPassword", "unlockBtn"],
  ["changeConfirm", "changeBtn"]
]) {
  $(inputId).addEventListener("keydown", (e) => {
    if (e.key === "Enter") $(btnId).click();
  });
}

/* ---------------- Boot: setup, lock, never straight to settings ---------------- */

(async () => {
  const data = await store.get(DEFAULTS);
  if (!data.passwordHash) {
    show("setupView");
    $("newPassword").focus();
  } else {
    show("lockView");
    renderLockout(data.lockoutUntil || 0);
    if ((data.lockoutUntil || 0) <= Date.now()) $("unlockPassword").focus();
  }
})();
