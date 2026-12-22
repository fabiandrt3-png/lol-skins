// English titles, badges and search keys are derived before creating the DOM.
// The original catalogue records (and their stable ids) are never rewritten.
export const LOR = "Legends of Runeterra";
export const WR = "Wild Rift";
const edition = /\b(prestige|mythic|special edition|exquisite edition)\b/i;
const chroma = /\bchroma\b/i;
const byName = new Intl.Collator("en", { sensitivity: "base", numeric: true });

export function key(value) {
  return String(value ?? "").normalize("NFKD").toLowerCase()
    .replace(/\p{M}/gu, "").replace(/&/g, "and").replace(/[^\p{L}\p{N}]+/gu, "");
}

export function searchTerms(value) {
  return value.trim().split(/\s+/).map(key).filter(Boolean);
}

export function matches(index, terms) {
  return terms.every(term => index.includes(term));
}

export function describe(skin) {
  const platforms = skin.platforms || [skin.type || "PC"];
  const level = skin.lorLevel || skin.skin.match(/[-–—]\s*(Level\s*\d+)$/i)?.[1];
  let variant = "";
  const title = skin.skin.replace(/\s*[-–—]\s*Level\s*\d+$/i, "")
    .replace(/\s*\(Wild Rift\)/ig, "")
    .replace(/\s*\(([^()]*\bchroma\b[^()]*)\)|\s+(Mythic Chroma)$/i, (_, label, mythic) => {
      variant = label || mythic;
      return "";
    }).replace(/[()]/g, "").replace(/\s+/g, " ").trim() || skin.skin;
  const isChroma = chroma.test(skin.skin);
  const isSpecial = edition.test(skin.skin);
  const badges = [];
  if (platforms.includes("PC")) badges.push(["pc", "PC"]);
  if (platforms.includes(WR)) badges.push(["wr", WR]);
  if (platforms.includes(LOR)) badges.push(["lor", level ? `LoR · ${level}` : "LoR"]);
  if (isSpecial && !/mythic chroma/i.test(variant)) {
    badges.push(["prestige", /prestige/i.test(skin.skin) ? "Prestige" : "Mythic"]);
  }
  if (isChroma) badges.push(["chroma", variant || "Chroma"]);
  const search = [skin.champ, skin.skin, ...(skin._duplicateSkinNames || []),
    ...(skin.skinLines || []), ...(skin.universes || []), ...platforms,
    ...badges.map(([, label]) => label), skin.releaseDate?.slice(0, 4)]
    .filter(Boolean).map(key).join(" ");
  return { skin, title, badges, search, platforms, isChroma, isSpecial };
}

export function championIcons(skins) {
  const explicit = skins.flatMap(skin => skin.iconCandidates || []);
  // Follow the same Wiki naming convention as the existing square icons.
  // Never substitute another champion when only LoR art is available.
  const classic = skins.find(skin => /^Classic\b/i.test(skin.skin)) || skins[0];
  const originals = classic.imageCandidates || [];
  const squares = originals.flatMap(url => {
    const file = url.match(/^https:\/\/wiki\.leagueoflegends\.com\/en-us\/(?:images|Special:Redirect\/file)\/([^/?#]+)_OriginalSkin(?:_HD)?\.(?:jpg|png)(?:[?#].*)?$/i);
    return file ? [`https://wiki.leagueoflegends.com/en-us/images/${file[1]}_OriginalSquare.png`] : [];
  });
  const direct = explicit.map(url => url.replace(/^https:\/\/imgur\.com\//, "https://i.imgur.com/"));
  return [...new Set([...direct, ...squares, ...originals, classic.image].filter(Boolean))];
}

export function indexGallery(skins) {
  const byChampion = new Map();
  const byId = new Map();
  const all = skins.map(describe);
  for (const item of all) {
    const { champ, _id, _duplicateIds = [] } = item.skin;
    if (!byChampion.has(champ)) byChampion.set(champ, []);
    byChampion.get(champ).push(item);
    byId.set(_id, item);
    for (const alias of _duplicateIds) byId.set(alias, item);
  }
  const champions = Array.from(byChampion, ([name, items]) => ({
    name, search: key(name), icons: championIcons(items.map(item => item.skin)),
  })).sort((a, b) => byName.compare(a.name, b.name));
  return { all, byChampion, byId, champions };
}

export function filterSkins(items, { terms = [], platform, category, onlyFavorites, order }, favorites) {
  const result = items.filter(item => {
    if (platform && !item.platforms.includes(platform)) return false;
    if (onlyFavorites && !favorites.has(item.skin._id)) return false;
    if (category === "special" && !item.isSpecial) return false;
    if (category === "chroma" && !item.isChroma) return false;
    return matches(item.search, terms);
  });
  if (order === "name") result.sort((a, b) => byName.compare(a.title, b.title));
  if (order === "new" || order === "old") {
    const direction = order === "new" ? -1 : 1;
    result.sort(({ skin: a }, { skin: b }) => {
      if (!a.releaseDate || !b.releaseDate) return Number(!a.releaseDate) - Number(!b.releaseDate);
      return direction * a.releaseDate.localeCompare(b.releaseDate);
    });
  }
  return result;
}

export function restoreFavorites(raw, byId) {
  try {
    const ids = JSON.parse(raw || "[]");
    if (Array.isArray(ids)) {
      return new Set(ids.filter(id => typeof id === "string")
        .map(id => byId.get(id)?.skin._id || id));
    }
  } catch { /* Corrupted or unavailable storage must not break the gallery. */ }
  return new Set();
}
