import { upgrade, preview } from "../images.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { indexGallery, describe, restoreFavorites, filterSkins, searchTerms, matches, key, championIcons } from "../english-ui.js";
import { limits, zoomPoint } from "../lightbox-hd.js";

const items = [
  { champ: "Kai'Sa", skin: "Classic Kai'Sa", platforms: ["PC", "Wild Rift"], _id: "base",
    _duplicateIds: ["base-wr"], _duplicateSkinNames: ["Original Kai'Sa"], releaseDate: "2018-03-07" },
  { champ: "Kai'Sa", skin: "Prestige K/DA Kai'Sa", _id: "prestige", releaseDate: "2018-11-03" },
  { champ: "Kai'Sa", skin: "K/DA Kai'Sa (Ruby Chroma)", _id: "ruby", type: "Wild Rift" },
  { champ: "Kai'Sa", skin: "Original Kai'Sa — Level 2", _id: "lor", type: "Legends of Runeterra" },
];
const { all, byId } = indexGallery(items);

test("search tolerates punctuation, spacing, accents, word order and merged aliases", () => {
  assert.equal(key("K’Sante"), key("ksante"));
  assert.equal(key("Café Cuties"), key("cafe cuties"));
  assert.equal(key("Nunu & Willump"), key("Nunu and Willump"));
  assert.ok(matches(all[1].search, searchTerms("kaisa kda prestige")));
  assert.ok(matches(all[0].search, searchTerms("original")));
  assert.ok(matches(all[3].search, searchTerms("LoR level 2")));
  assert.equal(all[3].title, "Original Kai'Sa");
  assert.deepEqual(all[3].badges, [["lor", "LoR · Level 2"]]);
});

test("global favorites map merged IDs, keep unknown IDs and support combination filters", () => {
  const favorites = restoreFavorites('["base-wr","base","ruby","gone"]', byId);
  assert.deepEqual([...favorites], ["base", "ruby", "gone"]);
  assert.equal(restoreFavorites("malformed", byId).size, 0);
  assert.deepEqual(filterSkins(all, { platform: "Wild Rift", onlyFavorites: true, category: "chroma" }, favorites), [all[2]]);
  assert.deepEqual(filterSkins(all, { platform: "PC", onlyFavorites: true }, favorites), [all[0]]);
  assert.equal(describe({ champ: "Jinx", skin: "Chromacrash Jinx" }).isChroma, false);
  assert.equal(describe({ champ: "Lee Sin", skin: "Storm Dragon Lee Sin Mythic Chroma" }).isChroma, true);
});

test("sort keeps unknown dates at the end and preserves collection order", () => {
  assert.deepEqual(filterSkins(all, { order: "new" }), [all[1], all[0], all[2], all[3]]);
  assert.deepEqual(filterSkins(all, { order: "old" }), all);
  assert.deepEqual(all.map(item => item.skin._id), items.map(item => item._id));
});

test("custom icons stay first, square fallbacks precede full art", () => {
  const url = "https://wiki.leagueoflegends.com/en-us/images/Kai%27Sa_OriginalSkin.jpg?89821";
  const icons = championIcons([{ iconCandidates: ["custom"], imageCandidates: [url] }]);
  assert.deepEqual(icons, ["custom", url.replace("Skin.jpg?89821", "Square.png"), url]);
});

test("zoom fits both orientations, follows the pointer, and clamps panning", () => {
  assert.deepEqual(limits(400, 800, 1920, 1080, 1), { x: 0, y: 0 });
  assert.deepEqual(limits(400, 800, 1920, 1080, 2), { x: 200, y: 0 });
  assert.deepEqual(limits(1200, 600, 800, 1600, 2), { x: 0, y: 300 });
  assert.equal(zoomPoint(0, 70, 2, 200), -70);
  assert.equal(zoomPoint(0, 70, 2, 40), -40);
  assert.equal(zoomPoint(-70, 70, .5, 200), 0);
});

test("every artwork and alias is addressable with original collection order", async t => {
  t.mock.method(globalThis, "fetch", async url => {
    const data = await readFile(new URL("../" + url.split("?")[0], import.meta.url), "utf8");
    return { ok: true, json: () => JSON.parse(data), text: () => data };
  });
  const { loadSkinData } = await import("../data-loader.js?v=gallery-test");
  const skins = await loadSkinData();
  const index = indexGallery(skins);
  assert.ok(index.champions.length > 150);
  assert.equal(index.all.length, skins.length);
  assert.deepEqual(filterSkins(index.all, {}).map(item => item.skin._id), skins.map(skin => skin._id));
  for (const skin of skins) {
    for (const id of [skin._id, ...skin._duplicateIds]) assert.equal(index.byId.get(id)?.skin._id, skin._id);
  }
  t.diagnostic(`${index.champions.length} champions, ${skins.length} illustrations, ${index.byId.size} IDs, ${index.all.filter(i => i.platforms.includes("Legends of Runeterra")).length} LoR`);
});

test("legacy icon links keep the original Imgur ID and provide a square fallback", () => {
  const img = "https://wiki.leagueoflegends.com/en-us/Special:Redirect/file/Aatrox_OriginalSkin.jpg";
  assert.deepEqual(championIcons([{ iconCandidates: ["https://imgur.com/o7IphRR.png"], imageCandidates: [img] }]), [
    "https://i.imgur.com/o7IphRR.png", "https://wiki.leagueoflegends.com/en-us/images/Aatrox_OriginalSquare.png", img,
  ]);
});

test("preview failures advance to a fallback and expire without a reload", t => {
  let now = 100;
  t.mock.method(Date, "now", () => now);
  const image = { classList: { add() {}, remove() {} } };
  const urls = ["https://example.test/first.jpg", "https://example.test/second.jpg"];
  preview(image, urls);
  assert.equal(image.src, urls[0]);
  image.onerror();
  assert.equal(image.src, urls[1]);
  preview(image, urls);
  assert.equal(image.src, urls[1]);
  now += 61000;
  preview(image, urls);
  assert.equal(image.src, urls[0]);
});

test("cancelled HD decoding cannot replace the next skin", async t => {
  const previous = globalThis.Image;
  t.after(() => {
    if (previous === undefined) delete globalThis.Image;
    else globalThis.Image = previous;
  });
  const { promise, resolve } = Promise.withResolvers();
  globalThis.Image = class {
    decode() { return promise; }
    removeAttribute() {}
  };
  const controller = new AbortController();
  const status = { dataset: { hdState: "loading" } };
  const image = { replaceWith: () => assert.fail("stale HD image installed") };
  const handling = upgrade(image, { highResImageCandidates: ["https://example.test/hd.jpg"] },
    controller.signal, status, () => assert.fail("stale callback"));
  controller.abort();
  resolve();
  await handling;
  assert.equal(status.dataset.hdState, "loading");
});
