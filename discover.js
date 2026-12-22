import { key, matches, searchTerms } from "./english-ui.js?v=20261222-5";

export function groupArt(all, field) {
  const groups = new Map();
  for (const item of all) for (const name of new Set(item.skin[field] || [])) {
    if (!name?.trim()) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(item);
  }
  return new Map([...groups].sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })));
}

export function latest(all, today = new Date().toISOString().slice(0, 10)) {
  return all.filter(({ skin }) => skin.releaseDate && skin.releaseDate <= today)
    .sort((a, b) => b.skin.releaseDate.localeCompare(a.skin.releaseDate));
}

export function platformPairs(byChampion) {
  const pairs = new Map();
  for (const items of byChampion.values()) {
    // Match exact editions only. A shared card represents identical artwork.
    const editions = new Map();
    for (const { skin } of items) {
      if (skin.platforms.length !== 1 || skin.lorCardCode || skin.type === "Legends of Runeterra") continue;
      const name = key(skin.skin.replace(/\s*\(Wild Rift\)$/i, ""));
      if (!editions.has(name)) editions.set(name, []);
      editions.get(name).push(skin);
    }
    for (const group of editions.values()) {
      if (group.length !== 2) continue;
      const pc = group.find(s => s.platforms[0] === "PC");
      const wr = group.find(s => s.platforms[0] === "Wild Rift");
      if (!pc || !wr || pc.image === wr.image) continue;
      pairs.set(pc._id, [pc, wr]);
      pairs.set(wr._id, [pc, wr]);
    }
  }
  return pairs;
}

export function setupDiscovery(gallery, preview) {
  const groups = { universes: groupArt(gallery.all, "universes"), skinLines: groupArt(gallery.all, "skinLines") };
  const recent = latest(gallery.all);
  const $ = id => document.getElementById(id);
  const themeGrid = $("themes");
  let shown = 0;
  let candidates = [];
  let field = "universes";

  function more() {
    const fragment = document.createDocumentFragment();
    for (const [name, items] of candidates.slice(shown, shown + 24)) {
      const tile = document.createElement("a");
      tile.href = "#" + new URLSearchParams({ view: "explore", group: field, theme: name });
      tile.className = "theme-tile";
      const art = new Image();
      art.alt = "";
      const example = items.find(item => !item.isChroma && !item.skin.lorLevel) || items[0];
      preview(art, example.skin.imageCandidates);
      const title = document.createElement("strong");
      title.textContent = name;
      const count = document.createElement("span");
      count.textContent = items.length + (items.length === 1 ? " skin" : " skins");
      tile.append(art, title, count);
      fragment.append(tile);
    }
    themeGrid.append(fragment);
    shown = themeGrid.childElementCount;
    $("more").hidden = shown >= candidates.length;
  }

  function display(route, query, batches = 1) {
    const explore = route.view === "explore" && !route.champion;
    const releases = route.view === "latest" && !route.champion;
    field = route.group === "skinLines" ? "skinLines" : "universes";
    const selected = explore && groups[field].get(route.theme);
    const directory = explore && !selected;
    $("trail").hidden = !(selected || releases);
    $("exploreBack").href = "#view=explore&group=" + field;
    $("themeName").textContent = selected ? route.theme : "";
    $("discovery").hidden = !directory;
    $("themeTabs").hidden = !directory;
    themeGrid.hidden = !directory;
    themeGrid.replaceChildren();
    if (directory) {
      for (const button of $("themeTabs").children) {
        button.setAttribute("aria-pressed", String(button.dataset.group === field));
      }
      const terms = searchTerms(query);
      candidates = [...groups[field]].filter(([name]) => matches(key(name), terms));
      shown = 0;
      for (let i = 0; i < batches; i++) more();
    }
    return { directory, count: candidates.length, items: releases ? recent : selected || gallery.all };
  }
  return { display, more, batches: () => Math.max(1, Math.ceil(shown / 24)) };
}
