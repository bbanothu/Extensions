const toggle = document.getElementById("toggle");

chrome.storage.local.get({ blockVideoRedirects: true }).then((s) => {
  toggle.checked = s.blockVideoRedirects;
});

toggle.addEventListener("change", () => {
  chrome.storage.local.set({ blockVideoRedirects: toggle.checked });
});

// Looked up early, because the panel must open directly from the click.
let windowId;
chrome.windows.getCurrent().then((w) => {
  windowId = w.id;
});

document.getElementById("open-panel").addEventListener("click", async () => {
  await chrome.sidePanel.open({ windowId });
  window.close();
});
