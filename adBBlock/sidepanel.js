const form = document.getElementById("form");
const input = document.getElementById("html");
const message = document.getElementById("message");
const list = document.getElementById("list");
const empty = document.getElementById("empty");

const load = async () =>
  (await chrome.storage.local.get({ removedElements: [] })).removedElements;
const save = (removedElements) => chrome.storage.local.set({ removedElements });

// Turns pasted HTML into a saved element. Only the outermost tag is used.
const parse = (html) => {
  const template = document.createElement("template"); // inert: runs nothing
  template.innerHTML = html;
  const el = template.content.firstElementChild;
  if (!el) throw new Error('Paste an opening tag, like <div class="ad-banner">.');

  const attrs = {};
  for (const { name, value } of el.attributes) {
    if (name !== "class" && name !== "style") attrs[name] = value;
  }
  const styles = {};
  for (const name of el.style ?? []) {
    styles[name] = el.style.getPropertyValue(name);
  }
  const classes = [...el.classList];

  // A bare <div> would delete every div on every page.
  if (![attrs, styles, classes].some((x) => Object.keys(x).length > 0)) {
    throw new Error("Include a class, id, style or other attribute, or every matching tag would be deleted.");
  }
  return {
    id: crypto.randomUUID(),
    html: el.cloneNode(false).outerHTML.replace(/<\/[^>]+>$/, ""),
    tag: el.localName,
    attrs,
    classes,
    styles,
  };
};

const render = (items) => {
  empty.hidden = items.length > 0;
  list.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement("li");
      const code = document.createElement("code");
      code.textContent = item.html;
      const button = document.createElement("button");
      button.textContent = "Remove";
      button.setAttribute("aria-label", `Remove ${item.html} from the list`);
      button.addEventListener("click", async () => {
        await save((await load()).filter((x) => x.id !== item.id));
        message.textContent = "Removed from the list. Refresh pages to bring it back.";
      });
      li.append(code, button);
      return li;
    })
  );
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const item = parse(input.value);
    const items = await load();
    if (items.some((x) => x.html === item.html)) {
      throw new Error("That element is already saved.");
    }
    await save([...items, item]);
    input.value = "";
    message.textContent = "Added.";
  } catch (error) {
    message.textContent = error.message;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.removedElements) {
    render(changes.removedElements.newValue ?? []);
  }
});

load().then(render);
