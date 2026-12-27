// Closes tabs and popup windows that a video click managed to open anyway.
const CLOSE_MS = 3000; // how long after a video click new tabs get closed
const EARLY_MS = 1000; // a new tab can be reported just before its click is

const videoClicks = new Map(); // tab id -> time of the last video click
const recentTabs = new Map(); // new tab id -> { opener, time }

const close = (tabId) => {
  recentTabs.delete(tabId);
  chrome.tabs.remove(tabId).catch(() => {}); // it may already be closed
};

const onOpened = (tabId, opener) => {
  const now = Date.now();
  if (now - (videoClicks.get(opener) ?? 0) < CLOSE_MS) {
    close(tabId);
    return;
  }
  for (const [id, tab] of recentTabs) {
    if (now - tab.time > EARLY_MS) recentTabs.delete(id);
  }
  recentTabs.set(tabId, { opener, time: now });
};

chrome.runtime.onMessage.addListener((message, sender) => {
  const opener = sender.tab?.id;
  if (message?.type !== "page-click" || opener === undefined) return;

  // Clicking anything else means the next new tab is one the user wants.
  if (!message.onVideo) {
    videoClicks.delete(opener);
    return;
  }
  const now = Date.now();
  videoClicks.set(opener, now);
  for (const [id, tab] of recentTabs) {
    if (tab.opener === opener && now - tab.time < EARLY_MS) close(id);
  }
});

// Links and window.open, including popups in their own window.
chrome.webNavigation.onCreatedNavigationTarget.addListener((d) =>
  onOpened(d.tabId, d.sourceTabId)
);

// Blank tabs that get their address later. Skips tabs the user opens with Ctrl+T.
chrome.tabs.onCreated.addListener((tab) => {
  const url = tab.pendingUrl || tab.url || "";
  if (tab.openerTabId !== undefined && /^($|about:blank|https?:)/.test(url)) {
    onOpened(tab.id, tab.openerTabId);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  videoClicks.delete(tabId);
  recentTabs.delete(tabId);
});

// Puts the first element into local storage once. After that the side panel
// owns the list, so removing it there is permanent.
chrome.runtime.onInstalled.addListener(async () => {
  const { removedElements } = await chrome.storage.local.get("removedElements");
  if (removedElements) return;
  await chrome.storage.local.set({
    removedElements: [
      {
        id: crypto.randomUUID(),
        html: '<div style="float:left; padding: 40px 10px 0px 10px;">',
        tag: "div",
        attrs: {},
        classes: [],
        styles: {
          float: "left",
          "padding-top": "40px",
          "padding-right": "10px",
          "padding-bottom": "0px",
          "padding-left": "10px",
        },
      },
    ],
  });
});
