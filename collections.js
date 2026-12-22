// Collection membership is independent of the heart. Both use stable skin IDs.
export const FOLDERS_KEY = "lol-skins:collections:v1";
const FORMAT = "lol-skins-backup-v1";
const $ = id => document.getElementById(id);
const normal = value => value.trim().normalize("NFC");
const canonical = (id, index) => index.get(id)?.skin._id || id;

export function backupText(favorites, folders) {
  return JSON.stringify({ format: FORMAT, favorites: [...favorites],
    collections: [...folders].map(([name, ids]) => ({ name, ids: [...ids] })) }, null, 2);
}

export function mergeBackup(text, favorites, folders, index) {
  const data = JSON.parse(text);
  const invalid = () => { throw Error("Invalid gallery backup"); };
  const clean = values => {
    if (!Array.isArray(values)) invalid();
    return values.map(value => {
      if (typeof value !== "string" || !value || value.length > 512) invalid();
      return canonical(value, index);
    });
  };
  if (data?.format !== FORMAT || !Array.isArray(data.collections)) invalid();
  const hearts = new Set([...favorites, ...clean(data.favorites)]);
  const groups = new Map(folders);
  for (const entry of data.collections) {
    if (typeof entry?.name !== "string") invalid();
    const name = normal(entry.name);
    if (!name || name.length > 48 || /[\u0000-\u001f]/u.test(name)) invalid();
    groups.set(name, new Set([...(groups.get(name) || []), ...clean(entry.ids)]));
  }
  return { hearts, groups };
}

export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function setupCollections({ index, getHearts, updateHearts, changed }) {
  const select = $("collection");
  const modal = $("folders");
  let groups = new Map();
  let selectedId = null;
  let stale = false;
  const report = text => {
    $("libraryStatus").hidden = !text;
    $("libraryStatus").textContent = text;
  };

  function updateOptions(selected = select.value) {
    select.replaceChildren(new Option("All favorites", ""));
    for (const [name, ids] of groups) select.add(new Option(`${name} (${ids.size})`, name));
    select.value = groups.has(selected) ? selected : "";
    $("removeCollection").hidden = !select.value;
  }

  function read() {
    try {
      const raw = localStorage.getItem(FOLDERS_KEY);
      groups = raw ? mergeBackup(raw, [], [], index).groups : new Map();
      updateOptions();
    } catch { report("Could not read saved collections."); }
  }

  function persist(next, selected) {
    try {
      localStorage.setItem(FOLDERS_KEY, backupText([], next));
    } catch {
      const message = "Could not save. Check the browser’s storage space and permissions.";
      if (modal.open) $("folderStatus").textContent = message;
      else report(message);
      return false;
    }
    groups = next;
    updateOptions(selected);
    stale = true;
    return true;
  }

  function renderChoices() {
    const list = $("folderList");
    list.replaceChildren();
    if (!selectedId) return;
    for (const [name, ids] of groups) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = name;
      button.setAttribute("aria-pressed", String(ids.has(selectedId)));
      button.onclick = () => {
        const next = new Set(groups.get(name));
        if (next.has(selectedId)) next.delete(selectedId);
        else next.add(selectedId);
        if (persist(new Map(groups).set(name, next))) {
          button.setAttribute("aria-pressed", String(next.has(selectedId)));
          $("folderStatus").textContent = next.has(selectedId) ? "Saved to collection." : "Removed from collection.";
        }
      };
      list.append(button);
    }
  }

  function open(id = null) {
    selectedId = id;
    stale = false;
    $("folderName").value = "";
    $("folderStatus").textContent = "";
    $("foldersTitle").textContent = id ? "Save to collection" : "New collection";
    renderChoices();
    modal.showModal();
    if (!id || !groups.size) $("folderName").focus();
  }

  $("createFolder").onsubmit = event => {
    event.preventDefault();
    const name = normal($("folderName").value);
    if (!name || groups.has(name)) {
      $("folderStatus").textContent = "Choose a new, non-empty name.";
      return;
    }
    const ids = new Set(selectedId ? [selectedId] : []);
    if (persist(new Map(groups).set(name, ids), selectedId ? select.value : name)) modal.close();
  };
  modal.addEventListener("close", () => {
    if (stale) changed();
    stale = false;
  });
  select.onchange = () => {
    $("removeCollection").hidden = !select.value;
    report("");
    changed();
  };
  $("newCollection").onclick = () => open();
  $("removeCollection").onclick = () => {
    if (!select.value || !confirm(`Delete “${select.value}”? Your favorites will be kept.`)) return;
    const next = new Map(groups);
    next.delete(select.value);
    if (persist(next, "")) changed();
  };
  $("backup").onclick = () => {
    saveFile(new Blob([backupText(getHearts(), groups)], { type: "application/json" }), "lol-skins-backup.json");
  };
  $("restore").onclick = () => $("backupFile").click();
  $("backupFile").onchange = async event => {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw Error();
      const raw = await file.text();
      const result = mergeBackup(raw, getHearts(), groups, index);
      if (!persist(result.groups, "")) return;
      const saved = updateHearts(result.hearts);
      report(saved ? "Backup merged. Existing favorites and collections were kept." : "Favorites could not be saved to this browser.");
      changed();
    } catch { report("Select a valid LoL Skins JSON backup up to 5 MB."); }
  };
  read();
  window.addEventListener("storage", event => {
    if (event.key !== FOLDERS_KEY && event.key !== null) return;
    read();
    if (modal.open) renderChoices();
    changed();
  });

  return { open, select: updateOptions, name: () => select.value, current: () => groups.get(select.value) };
}
