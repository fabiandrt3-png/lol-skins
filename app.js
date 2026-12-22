import { indexGallery, matches, searchTerms, filterSkins, restoreFavorites, WR, LOR } from "./english-ui.js?v=20261222-1";
import { preview, upgrade } from "./images.js?v=20261222-1";
import { createViewer } from "./lightbox-hd.js?v=20261222-1";

const $ = id => document.getElementById(id);
const input = $("searchInput");
const controls = $("filterRow");
const grid = $("cardGrid");
const dialog = $("lightbox");
const FAVORITES_KEY = "lol-skins:favorites:v2";
const BATCH = 36;
const platforms = { pc: "PC", "wild-rift": WR, lor: LOR };
const views = new Map([["champions", "Champions"], ["skins", "All skins"], ["favorites", "Favorites"]]);
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
let gallery, favorites, route, filters, visible = [], activeIndex = -1;
let limit = BATCH;
let searchFrame;
let refreshOnClose = false;
let lastLocation;
const viewer = createViewer({ preview, upgrade, onSlide: slide, onClose: closePreview,
  onFavorite: toggleFavorite, onShare: copyLink });

async function assets() {
  let version = "20261222-1";
  try {
    const response = await fetch("version.json", { cache: "no-store" });
    if (response.ok) version = (await response.json()).version || version;
  } catch { /* The bundled version also works without the version endpoint. */ }
  const suffix = "?v=" + encodeURIComponent(version);
  import("./lore.js" + suffix).then(() => {
    if (dialog.open && visible[activeIndex]) dialog.dispatchEvent(new CustomEvent("artwork", { detail: visible[activeIndex].skin }));
  }).catch(error => console.warn("Lore unavailable", error));
  return import("./data-loader.js" + suffix);
}

function getFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const ids = restoreFavorites(raw, gallery.byId);
    if (raw && ids.size && JSON.stringify([...ids]) !== raw) saveFavorites(ids);
    return ids;
  } catch { return new Set(); }
}

function saveFavorites(ids) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...ids]));
  } catch {
    $("resultCount").classList.remove("visually-hidden");
    $("resultCount").textContent = "Favorites are available in this tab only.";
  }
}

function defaults() {
  return { letter: "", platform: "", category: "", onlyFavorites: false, order: "collection" };
}

function readRoute() {
  const params = new URLSearchParams(location.hash.slice(1));
  const requested = params.get("champion") || new URLSearchParams(location.search).get("champ");
  const champion = gallery.byChampion.has(requested) ? requested : null;
  const view = views.has(params.get("view")) ? params.get("view") : "champions";
  const skin = gallery.byId.get(params.get("skin"));
  // A copied address opens the champion. Browser history can also reopen
  // an artwork within the global results that led to it.
  const source = history.state?.preview && history.state?.source;
  if (skin && source) return { ...source, skin };
  return { champion: skin?.skin.champ || champion, view, skin };
}

function snapshot() {
  return { ...history.state, gallery: true, filters, search: input.value, y: scrollY, limit };
}

function savePage() {
  history.replaceState(snapshot(), "");
}

function go(url, fromGallery = false) {
  savePage();
  history.pushState({ gallery: true, fromGallery }, "", url);
  restorePage();
  (route.champion ? $("pageTitle") : $("sectionTitle")).focus({ preventScroll: true });
}

function restorePage() {
  cancelAnimationFrame(searchFrame);
  lastLocation = location.href;
  const next = readRoute();
  const saved = history.state?.gallery ? history.state : {};
  if (dialog.open && !next.skin && next.champion === route.champion && next.view === route.view) {
    hidePreview();
    return;
  }
  hidePreview();
  route = next;
  filters = saved.filters || defaults();
  input.value = saved.search || "";
  limit = saved.limit || BATCH;
  const { champion, view } = route;
  const heading = champion || views.get(view);
  document.title = heading + " · LoL Skins";
  $("hero").hidden = !champion;
  $("sectionTitle").hidden = Boolean(champion);
  $("sectionTitle").textContent = heading;
  $("pageTitle").textContent = champion || "";
  if (champion) {
    const items = gallery.byChampion.get(champion);
    const cover = items.find(item => /^Classic\b/i.test(item.skin.skin)) || items[0];
    preview($("heroImage"), cover.skin.imageCandidates, "high");
  }
  input.placeholder = champion ? `Search ${champion} skins`
    : view === "champions" ? "Search champions or skins" : "Search " + heading.toLowerCase();
  input.setAttribute("aria-label", input.placeholder);
  for (const link of $("views").children) {
    if (link.dataset.view === view && !champion) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  render();
  window.scrollTo(0, saved.y || 0);
  if (next.skin) {
    const index = visible.indexOf(next.skin);
    if (index >= 0) showPreview(index, false);
    else if (history.state?.gallery) {
      // A shared favorite may have been removed since this history entry.
      const url = new URL(location.href);
      url.hash = new URLSearchParams({ champion: next.skin.skin.champ, skin: next.skin._id });
      history.replaceState(null, "", url);
      restorePage();
    }
  }
}

function buildAlphabet() {
  const letters = new Set(gallery.champions.map(item => item.name[0]));
  for (const letter of ["", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]) {
    if (letter && !letters.has(letter)) continue;
    const button = document.createElement("button");
    button.dataset.letter = letter;
    button.textContent = letter || "All";
    $("alphabet").append(button);
  }
}

function championCard({ name, icons }, index) {
  const card = $("championTemplate").content.firstElementChild.cloneNode(true);
  card.href = "#" + new URLSearchParams({ champion: name });
  card.dataset.champion = name;
  card.setAttribute("aria-label", `View ${name} skins`);
  card.querySelector("strong").textContent = name;
  preview(card.querySelector("img"), icons, index < 4 ? "high" : "auto");
  return card;
}

function favoriteButton(button, id) {
  const saved = favorites.has(id);
  const label = saved ? "Remove from favorites" : "Add to favorites";
  button.dataset.favoriteId = id;
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-pressed", String(saved));
  button.title = label;
}

function skinCard({ skin, title, badges }, index) {
  const card = $("skinTemplate").content.firstElementChild.cloneNode(true);
  const button = card.querySelector(".skin-preview");
  button.dataset.skinIndex = index;
  button.setAttribute("aria-label", `Open ${skin.skin} · ${skin.platforms.join(" + ")}`);
  card.querySelector("h3").textContent = title;
  const row = card.querySelector(".badges");
  for (const [type, text] of badges) {
    const badge = document.createElement("span");
    badge.className = "badge badge-" + type;
    badge.textContent = text;
    row.append(badge);
  }
  if (skin.releaseDate) {
    const date = document.createElement("time");
    date.dateTime = skin.releaseDate;
    date.textContent = dateFormat.format(new Date(skin.releaseDate));
    row.append(date);
  }
  favoriteButton(card.querySelector(".favorite-button"), skin._id);
  const img = button.querySelector("img");
  img.alt = title;
  preview(img, skin.imageCandidates);
  return card;
}

function appendBatch() {
  const fragment = document.createDocumentFragment();
  for (let i = grid.childElementCount; i < Math.min(limit, visible.length); i++) {
    fragment.append(skinCard(visible[i], i));
  }
  grid.append(fragment);
  $("more").hidden = limit >= visible.length;
}

function onlyFavorites() {
  return route.view === "favorites" || filters.onlyFavorites;
}

function render() {
  cancelAnimationFrame(searchFrame);
  const { champion, view } = route;
  const home = !champion && view === "champions";
  const terms = searchTerms(input.value);
  const showSkins = !home || terms.length > 0;
  $("alphabet").hidden = !home || showSkins;
  for (const button of $("alphabet").children) {
    button.setAttribute("aria-pressed", String(button.dataset.letter === filters.letter));
  }
  const champions = home ? gallery.champions.filter(item =>
    (!filters.letter || item.name.startsWith(filters.letter)) && matches(item.search, terms)) : [];
  $("champions").replaceChildren(...champions.map(championCard));
  controls.hidden = home;
  $("sort").value = filters.order;
  $("sort").parentElement.hidden = home;
  for (const button of controls.querySelectorAll("button")) {
    const type = button.dataset.filter;
    button.hidden = type === "favorites" && view === "favorites";
    const active = type === "all" ? !filters.platform && !filters.category && !filters.onlyFavorites
      : type === "favorites" ? filters.onlyFavorites : platforms[type]
        ? filters.platform === platforms[type] : filters.category === type;
    button.setAttribute("aria-pressed", String(active));
  }
  const items = champion ? gallery.byChampion.get(champion) : gallery.all;
  visible = showSkins ? filterSkins(items, { ...filters, terms, onlyFavorites: onlyFavorites() }, favorites) : [];
  $("skinHeading").hidden = !showSkins || !visible.length;
  $("skinHeading").querySelector("h2").textContent = home || champion ? "Skins" : "Results";
  $("count").textContent = String(visible.length);
  grid.replaceChildren();
  appendBatch();
  $("resultCount").textContent = [home && `${champions.length} champions`, showSkins && `${visible.length} skins`]
    .filter(Boolean).join(", ");
  const empty = $("emptyState");
  empty.hidden = Boolean(champions.length || visible.length);
  if (!empty.hidden) {
    const noneSaved = view === "favorites" && !gallery.all.some(item => favorites.has(item.skin._id));
    empty.querySelector("h2").textContent = noneSaved ? "No favorites yet" : "No results";
    empty.querySelector("p").textContent = noneSaved ? "Tap the heart on a skin to save it here." : "Try another search or clear the filters.";
    $("reset").dataset.explore = String(noneSaved);
    $("reset").textContent = noneSaved ? "Explore skins" : "Clear filters";
  }
}

function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  saveFavorites(favorites);
  syncFavorites();
}

function syncFavorites() {
  for (const button of document.querySelectorAll("[data-favorite-id]")) {
    favoriteButton(button, button.dataset.favoriteId);
  }
  if (!onlyFavorites()) return;
  if (dialog.open) {
    // Defer removal until close to keep the current artwork and zoom stable.
    refreshOnClose = true;
  } else {
    const focused = document.activeElement?.closest(".skin-card");
    const index = focused ? [...grid.children].indexOf(focused) : -1;
    render();
    if (index >= 0) {
      const replacement = grid.children[Math.min(index, grid.childElementCount - 1)];
      (replacement?.querySelector(".favorite-button") || $("reset")).focus({ preventScroll: true });
    }
  }
}

function showPreview(index, push) {
  if (!visible[index]) return;
  const { skin } = visible[index];
  cancelAnimationFrame(searchFrame);
  if (push) savePage();
  const url = new URL(location.href);
  url.hash = new URLSearchParams({ champion: skin.champ, skin: skin._id });
  const source = { champion: route.champion, view: route.view };
  if (push) history.pushState({ ...snapshot(), preview: true, source }, "", url);
  else history.replaceState(history.state, "", url);
  lastLocation = location.href;
  activeIndex = index;
  viewer.render(visible, index);
  favoriteButton($("lightboxFavorite"), skin._id);
}

function slide(direction) {
  showPreview((activeIndex + direction + visible.length) % visible.length, false);
}

function hidePreview() {
  if (!dialog.open) return;
  viewer.close();
  activeIndex = -1;
  if (refreshOnClose) {
    refreshOnClose = false;
    render();
    (grid.querySelector("button") || $("reset")).focus({ preventScroll: true });
  }
}

function closePreview() {
  if (history.state?.preview && history.length > 1) return history.back();
  const url = new URL(location.href);
  const params = new URLSearchParams(url.hash.slice(1));
  params.delete("skin");
  url.hash = params;
  history.replaceState(snapshot(), "", url);
  lastLocation = location.href;
  hidePreview();
}

async function copyLink(skin, notify) {
  const url = new URL(location.pathname, location.origin);
  url.hash = new URLSearchParams({ champion: skin.champ, skin: skin._id });
  try {
    await navigator.clipboard.writeText(url.href);
    notify("Link copied");
  } catch {
    window.prompt("Copy link to skin", url.href);
  }
}

function bindEvents() {
  history.scrollRestoration = "manual";
  window.addEventListener("popstate", restorePage);
  window.addEventListener("hashchange", () => {
    if (lastLocation !== location.href) restorePage();
  });
  window.addEventListener("pagehide", savePage);
  window.addEventListener("storage", event => {
    if (event.key !== FAVORITES_KEY && event.key !== null) return;
    favorites = getFavorites();
    syncFavorites();
  });
  document.querySelector("main").addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (!link || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    const url = new URL(link.href);
    url.searchParams.delete("champ");
    go(url, Boolean(link.dataset.champion));
  });
  $("backButton").onclick = () => {
    if (history.state?.fromGallery && history.length > 1) history.back();
    else go(location.pathname);
  };
  $("reset").onclick = () => {
    if ($("reset").dataset.explore === "true") return go("#view=skins");
    input.value = "";
    filters = defaults();
    limit = BATCH;
    render();
    input.focus();
  };
  $("more").onclick = () => {
    const first = grid.childElementCount;
    limit += BATCH;
    appendBatch();
    grid.children[first]?.querySelector("button").focus({ preventScroll: true });
  };
  $("alphabet").onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    filters.letter = button.dataset.letter;
    input.value = "";
    render();
  };
  controls.addEventListener("click", event => {
    const value = event.target.closest("[data-filter]")?.dataset.filter;
    if (!value) return;
    if (value === "all") filters = { ...defaults(), order: filters.order };
    else if (value === "favorites") filters.onlyFavorites = !filters.onlyFavorites;
    else if (platforms[value]) filters.platform = filters.platform === platforms[value] ? "" : platforms[value];
    else filters.category = filters.category === value ? "" : value;
    limit = BATCH;
    render();
  });
  $("sort").onchange = event => {
    filters.order = event.target.value;
    limit = BATCH;
    render();
  };
  grid.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (button?.dataset.favoriteId) toggleFavorite(button.dataset.favoriteId);
    else if (button?.dataset.skinIndex != null) showPreview(Number(button.dataset.skinIndex), true);
  });
  input.addEventListener("input", () => {
    filters.letter = "";
    limit = BATCH;
    cancelAnimationFrame(searchFrame);
    searchFrame = requestAnimationFrame(render);
  });
  document.addEventListener("keydown", event => {
    if (dialog.open || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "/" && document.activeElement !== input) {
      event.preventDefault();
      input.focus();
      input.select();
    } else if (event.key === "Escape" && document.activeElement === input && !input.value) {
      input.blur();
    }
  });
}

async function start() {
  const { loadSkinData } = await assets();
  async function load() {
    $("loadingState").textContent = "Loading gallery…";
    try {
      gallery = indexGallery(await loadSkinData());
    } catch (error) {
      console.error(error);
      const retry = document.createElement("button");
      retry.textContent = "Try again";
      retry.onclick = load;
      $("loadingState").replaceChildren("Could not load the gallery. ", retry);
      return;
    }
    favorites = getFavorites();
    buildAlphabet();
    bindEvents();
    $("loadingState").hidden = true;
    if (!history.state?.gallery && input.value) history.replaceState(snapshot(), "");
    restorePage();
  }
  await load();
}

await start();
