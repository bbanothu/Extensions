// Stops clicks on a video from leaving the page or opening a new tab.
// Runs in the page's own JS world so it can intercept window.open.
(() => {
  const BLOCK_MS = 3000; // how long after a video click redirects stay blocked
  let enabled = true;
  let blockUntil = 0;

  // The on/off state comes from video-guard-settings.js.
  window.addEventListener("div-remover:video-guard", (e) => {
    enabled = e.detail === true;
  });

  const blocking = () => enabled && performance.now() < blockUntil;

  // An embedded frame that may go fullscreen is almost always a video player,
  // even if its <video> only gets created after the first click.
  const isPlayerFrame = () =>
    window !== window.top &&
    document.fullscreenEnabled &&
    innerWidth >= 200 &&
    innerHeight >= 150;

  // Go by position, so invisible layers placed over a video count too. A click
  // this page receives on top of an embedded frame also hit such a layer.
  const isOverVideo = (e) => {
    if (e.composedPath().some((el) => el.localName === "video")) return true;
    if (e.type === "click" && e.detail === 0) return false; // keyboard
    if (isPlayerFrame()) return true;
    return [...document.querySelectorAll("video, iframe")].some((el) => {
      const r = el.getBoundingClientRect();
      const isFrame = el.localName === "iframe";
      return (
        r.width > (isFrame ? 200 : 0) &&
        r.height > (isFrame ? 150 : 0) &&
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      );
    });
  };

  const onPointer = (e) => {
    // Clicks made by scripts don't count as the user clicking.
    if (e.isTrusted) {
      const onVideo = e.button !== 2 && isOverVideo(e);
      blockUntil = onVideo ? performance.now() + BLOCK_MS : 0;
      if (e.type === "pointerdown" || e.type === "click") {
        window.dispatchEvent(
          new CustomEvent("div-remover:page-click", { detail: enabled && onVideo })
        );
      }
    }
    // Only cancel links, so play/pause and other controls keep working.
    if (
      (e.type === "click" || e.type === "auxclick") &&
      blocking() &&
      e.composedPath().some((el) => el.localName === "a" || el.localName === "area")
    ) {
      e.preventDefault();
    }
  };
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "auxclick"]) {
    window.addEventListener(type, onPointer, true);
  }

  window.addEventListener("submit", (e) => blocking() && e.preventDefault(), true);

  // New tabs and popups.
  const originalOpen = window.open;
  window.open = function (...args) {
    return blocking() ? null : originalOpen.apply(this, args);
  };
  const originalClick = HTMLElement.prototype.click;
  HTMLElement.prototype.click = function () {
    if (this.localName === "a" && blocking()) return;
    return originalClick.call(this);
  };

  // Same-tab redirects, such as location.href = "...".
  const withoutHash = (url) => url.split("#")[0];
  window.navigation?.addEventListener("navigate", (e) => {
    if (
      blocking() &&
      e.cancelable &&
      withoutHash(e.destination.url) !== withoutHash(location.href)
    ) {
      e.preventDefault();
    }
  });
})();
