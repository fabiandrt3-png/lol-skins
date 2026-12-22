// Read-only audit of the actual gallery, including aliases, manual entries and LoR.
// Run with Node 22+ from the project root. Add --live to check remote sources.
import { readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { loadSkinData } from "../data-loader.js";
import { artworkKey } from "../catalog-order.js";

const wiki = "wiki.leagueoflegends.com";
const headers = { "user-agent": "lol-skins-gallery-audit/1.0 (+https://github.com/fabiandrt3-png/lol-skins)" };
const hosts = new Set(["raw.communitydragon.org", "ddragon.leagueoflegends.com", "dd.b.pvp.net",
  "game.gtimg.cn", "images3.alphacoders.com", "cmsassets.rgpub.io"]);

async function catalogue() {
  const request = globalThis.fetch;
  try {
    globalThis.fetch = async path => {
      const file = path.split("?")[0];
      if (!/^data\/[a-z-]+\.(json|txt)$/.test(file)) throw Error(file);
      return new Response(await readFile(file));
    };
    return await loadSkinData();
  } finally { globalThis.fetch = request; }
}

function file(url) {
  if (!url || new URL(url).hostname !== wiki) return "";
  return decodeURIComponent(new URL(url).pathname.split("/").pop()).replace(/^\d+px-/, "");
}
const standard = name => name.replace(/_HD(?=\.)/i, "");
const stem = name => standard(name).replace(/\.[^.]+$/, "");
const id = name => name.replace(/ /g, "_").toLowerCase();
const variant = (name, suffix) => stem(name) + suffix + ".jpg";

async function lookup(files) {
  const results = new Map();
  let errors = 0;
  for (let start = 0; start < files.length; start += 40) {
    if (errors >= 3) break;
    const batch = files.slice(start, start + 40);
    const params = new URLSearchParams({ action: "query", format: "json", formatversion: 2,
      prop: "imageinfo", iiprop: "size|mime|url", titles: batch.map(name => "File:" + name).join("|") });
    try {
      const res = await fetch(`https://${wiki}/en-us/api.php?${params}`, { headers, signal: AbortSignal.timeout(15000) });
      if (res.status === 429) {
        const wait = Number(res.headers.get("retry-after")) || 10;
        if (wait > 60) break;
        await sleep(wait * 1000);
        errors++;
        start -= 40;
        continue;
      }
      const data = await res.json();
      if (!data.query?.pages) throw Error(data.error?.info || res.status);
      for (const page of data.query.pages) {
        const info = page.imageinfo?.[0];
        results.set(id(page.title.slice(5)), info?.width && info?.mime.startsWith("image/") ? info : null);
      }
      errors = 0;
    } catch (error) {
      console.warn("Wiki batch unavailable", start, error.message);
      errors++;
    }
    await sleep(350);
  }
  return results;
}

async function probe(urls) {
  const results = new Map();
  const queue = [...new Set(urls.filter(Boolean))];
  async function worker() {
    while (queue.length) {
      const url = queue.shift();
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" || !hosts.has(parsed.hostname)) continue;
      try {
        const res = await fetch(url, { headers: { ...headers, range: "bytes=0-2047" },
          redirect: "manual", signal: AbortSignal.timeout(10000) });
        const ok = res.ok && res.headers.get("content-type")?.startsWith("image/");
        await res.body?.cancel();
        results.set(url, ok ? true : [404, 410].includes(res.status) ? false : undefined);
        if (res.status === 429) return;
      } catch { results.set(url, undefined); }
      await sleep(240);
    }
  }
  await Promise.all([worker(), worker()]);
  return results;
}

export async function audit(live = false) {
  const cards = await catalogue();
  const totals = { cards: cards.length, champions: new Set(cards.map(s => s.champ)).size,
    uniqueIds: new Set(cards.flatMap(s => [s._id, ...s._duplicateIds])).size,
    missingURLs: 0, mismatches: 0, confirmedPairs: 0, unconfirmed: 0, previous: 0 };
  const names = new Set(), external = new Set();
  for (const card of cards) {
    const { image, highResImageCandidates: hd, _id } = card;
    if (!image || !hd.length) totals.missingURLs++;
    for (const source of [image, hd[0]]) {
      if (!source) continue;
      const name = file(source);
      if (name) names.add(name);
      else external.add(source);
    }
    const base = file(image);
    if (!base || card.lorCardCode) continue;
    if (file(hd[0]) && artworkKey(image) !== artworkKey(hd[0]) &&
        id(stem(base)) !== id(stem(file(hd[0])))) {
      totals.mismatches++;
      console.log("Review", _id, base, file(hd[0]));
    }
    if (!/Skin(?:_WR)?(?:_HD)?\.(png|jpe?g)$/i.test(base)) continue;
    for (const suffix of ["_HD", "_old", "_old_HD"]) names.add(variant(base, suffix));
    names.add(variant(base, "_HD").replace(/\.jpg$/, ".png"));
  }
  if (live) {
    const [results, others] = await Promise.all([lookup([...names]), probe([...external])]);
    const present = url => file(url) ? results.get(id(file(url))) : others.get(url);
    const known = name => results.get(id(name));
    for (const card of cards) {
      const base = file(card.image), hd = card.highResImageCandidates[0];
      const cardOK = present(card.image), hdOK = present(hd);
      if (cardOK && hdOK) totals.confirmedPairs++;
      else {
        totals.unconfirmed++;
        console.log("Check", JSON.stringify([card._id, Boolean(cardOK), Boolean(hdOK)]));
      }
      if (!base || card.lorCardCode) continue;
      const exact = known(variant(base, "_HD")) || known(variant(base, "_HD").replace(/\.jpg$/, ".png"));
      const previous = known(variant(base, "_old_HD")) || known(variant(base, "_old"));
      if (previous) totals.previous++;
      if (previous || !hdOK || !cardOK || (file(hd) && id(stem(base)) !== id(stem(file(hd))))) {
        const summary = info => info ? [file(info.url), info.width, info.height] : null;
        console.log("Sources", JSON.stringify([card._id, summary(exact), summary(previous)]));
      }
    }
    totals.wikiLookups = results.size;
    totals.externalLookups = others.size;
  }
  console.log("Audit totals", JSON.stringify(totals));
  return totals;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await audit(process.argv.includes("--live"));
}
