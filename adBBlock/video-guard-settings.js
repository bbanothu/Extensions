// Passes the popup's switch to video-guard.js, which can't read storage itself.
const sendVideoGuard = (enabled) =>
  window.dispatchEvent(
    new CustomEvent("div-remover:video-guard", { detail: enabled })
  );

chrome.storage.local
  .get({ blockVideoRedirects: true })
  .then((s) => sendVideoGuard(s.blockVideoRedirects));

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.blockVideoRedirects) {
    sendVideoGuard(changes.blockVideoRedirects.newValue !== false);
  }
});

// Tells background.js about clicks, so it can close tabs that still get opened.
window.addEventListener("div-remover:page-click", (e) => {
  // chrome.runtime.id is gone once the extension has been reloaded.
  if (!chrome.runtime?.id) return;
  chrome.runtime
    .sendMessage({ type: "page-click", onVideo: e.detail === true })
    .catch(() => {});
});
