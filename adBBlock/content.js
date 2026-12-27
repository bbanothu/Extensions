// Deletes every element that matches the list saved from the side panel.
// Waits 10 seconds after the page loads, then keeps watching for new ones.
//
// A saved element looks like { id, html, tag, attrs, classes, styles }.
setTimeout(async () => {
  let rules = [];

  // Styles must match exactly: extra inline styles mean it's a different element.
  // They are compared parsed, so spacing or formatting differences don't matter.
  const matches = (el, rule) => {
    if (el.localName !== rule.tag) return false;
    if (!rule.classes.every((c) => el.classList.contains(c))) return false;
    if (!Object.entries(rule.attrs).every(([k, v]) => el.getAttribute(k) === v)) {
      return false;
    }
    const styles = Object.entries(rule.styles);
    return (
      styles.length === 0 ||
      (el.style.length === styles.length &&
        styles.every(([k, v]) => el.style.getPropertyValue(k) === v))
    );
  };

  const removeIfMatch = (el) => {
    if (!rules.some((rule) => matches(el, rule))) return false;
    el.remove();
    return true;
  };

  const clean = (root) => {
    if (rules.length === 0) return;
    if (root.nodeType === Node.ELEMENT_NODE && removeIfMatch(root)) return;
    const tags = [...new Set(rules.map((r) => CSS.escape(r.tag)))].join(",");
    root.querySelectorAll(tags).forEach(removeIfMatch);
  };

  // Catch elements added or changed later.
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "attributes") {
        removeIfMatch(m.target);
      } else {
        for (const node of m.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) clean(node);
        }
      }
    }
  });

  const apply = (saved) => {
    rules = saved ?? [];
    observer.disconnect();
    if (rules.length === 0) return;
    clean(document);
    observer.observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        ...new Set(["style", "class", ...rules.flatMap((r) => Object.keys(r.attrs))]),
      ],
    });
  };

  // Pick up side panel changes without a page refresh.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.removedElements) {
      apply(changes.removedElements.newValue);
    }
  });

  apply((await chrome.storage.local.get("removedElements")).removedElements);
}, 10_000);
