import assert from "node:assert/strict";
import test from "node:test";

let moduleId = 0;
const skin = (name, extra = {}) => ({ champ: "Aatrox", skin: name, image: `https://images.example/${encodeURIComponent(name)}.jpg`, ...extra });
const lor = (id, level, extra = {}) => skin(`Original Aatrox — Level ${level}`, {
  id, type: "Legends of Runeterra", sourceKind: "lor", lorSkinName: "Original",
  lorLevelNumber: level, releaseDate: "2023-01-01", ...extra,
});

async function setup(t, { catalog = [skin("Classic Aatrox")], entries = {}, lorSkins = [], manual = "", failCatalog = false, metadata = { entries: {} }, failMetadata = false } = {}) {
  const requests = [];
  const payload = { catalog, entries };
  const original = JSON.stringify(payload);
  let failures = Number(failCatalog);
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, options });
    if (url.startsWith("data/image-overrides.json")) {
      if (failures-- > 0) return { ok: false, status: 503 };
      return { ok: true, json: async () => payload };
    }
    if (url.startsWith("data/lor-skins.json")) return { ok: true, json: async () => ({ entries: lorSkins }) };
    if (url.startsWith("data/manual-skins.txt")) return { ok: true, text: async () => manual };
    if (url.startsWith("data/skin-order.json")) return { ok: !failMetadata, status: failMetadata ? 503 : 200, json: async () => metadata };
    throw new Error(`Unexpected request: ${url}`);
  });
  const loader = await import(`../data-loader.js?v=test-${++moduleId}`);
  return { ...loader, requests, assertUnchanged: () => assert.equal(JSON.stringify(payload), original) };
}

test("merges LoR levels in order, without changing original catalog objects", async (t) => {
  const loader = await setup(t, {
    catalog: [skin("Classic Aatrox"), skin("Mecha Aatrox")],
    lorSkins: [lor("original-2", 2), lor("original-1", 1)],
  });
  const result = await loader.loadSkinData();
  assert.deepEqual(result.map((item) => item._id), ["aatrox::classic-aatrox::pc", "original-1", "original-2", "aatrox::mecha-aatrox::pc"]);
  loader.assertUnchanged();
});

test("updates the first duplicate ID and keeps non-LoR entries authoritative", async (t) => {
  const loader = await setup(t, {
    catalog: [lor("duplicate", 1), lor("duplicate", 2), skin("Mecha Aatrox", { id: "protected" })],
    lorSkins: [lor("duplicate", 1, { image: "https://images.example/updated.jpg" }), lor("protected", 2)],
  });
  const result = await loader.loadSkinData();
  assert.equal(result.length, 2);
  assert.equal(result[0]._legacyImage, "https://images.example/updated.jpg");
  assert.equal(result[1].skin, "Mecha Aatrox");
  loader.assertUnchanged();
});

test("new duplicate LoR IDs update the inserted entry rather than adding it twice", async (t) => {
  const loader = await setup(t, { lorSkins: [lor("new", 1), lor("new", 2)] });
  const result = await loader.loadSkinData();
  assert.equal(result.length, 2);
  assert.equal(result[1].skin, "Original Aatrox — Level 2");
});

test("manual overrides and parent anchors retain their images and ordering", async (t) => {
  const loader = await setup(t, {
    catalog: [skin("Classic Aatrox"), skin("Mecha Aatrox")],
    manual: [
      "# comment",
      "Aatrox | Mecha Aatrox | PC | https://images.example/manual.jpg | https://images.example/manual-hd.jpg",
      "Aatrox | Mecha Aatrox Chroma | PC | https://images.example/chroma.jpg | | Mecha Aatrox",
      "Aatrox | Mecha Aatrox Chroma | PC | https://images.example/chroma-update.jpg",
    ].join("\n"),
  });
  const result = await loader.loadSkinData();
  assert.deepEqual(result.map((item) => item.skin), ["Classic Aatrox", "Mecha Aatrox", "Mecha Aatrox Chroma"]);
  assert.equal(result[1].image, "https://images.example/manual.jpg");
  assert.equal(result[1].highResImageCandidates[0], "https://images.example/manual-hd.jpg");
  assert.equal(result[2].image, "https://images.example/chroma-update.jpg");
  assert.equal(loader.requests.find(({ url }) => url.startsWith("data/manual")).options.cache, "no-store");
  loader.assertUnchanged();
});

test("simultaneous consumers share one catalog request", async (t) => {
  const loader = await setup(t);
  const first = loader.loadSkinData();
  const second = loader.loadSkinData();
  assert.equal(first, second);
  assert.equal(await first, await second);
  assert.equal(loader.requests.length, 4);
  assert.match(loader.requests[0].url, /\?v=test-/);
});

test("a manual correction of LoR level 2 never overwrites level 1", async (t) => {
  const loader = await setup(t, {
    lorSkins: [lor("level-1", 1), lor("level-2", 2)],
    manual: "Aatrox | Original Aatrox — Level 2 | LoR | https://images.example/correct-level-2.png",
  });
  const result = await loader.loadSkinData();
  assert.equal(result.length, 3);
  assert.equal(result[1]._id, "level-1");
  assert.equal(result[1].skin, "Original Aatrox — Level 1");
  assert.equal(result[2]._id, "level-2");
  assert.equal(result[2].image, "https://images.example/correct-level-2.png");
});

test("missing chronology metadata retains all art and falls back to catalog dates", async (t) => {
  t.mock.method(console, "warn", () => {});
  const loader = await setup(t, {
    failMetadata: true,
    catalog: [skin("Mecha Aatrox", { releaseDate: "2014-01-01" }), skin("Justicar Aatrox", { releaseDate: "2013-01-01" })],
  });
  const result = await loader.loadSkinData();
  assert.deepEqual(result.map(item => item.skin), ["Justicar Aatrox", "Mecha Aatrox"]);
});

test("a failed catalog request can be retried without reloading the module", async (t) => {
  const loader = await setup(t, { failCatalog: true });
  await assert.rejects(loader.loadSkinData(), /Central catalog \(503\)/);
  const result = await loader.loadSkinData();
  assert.equal(result.length, 1);
  assert.equal(loader.requests.filter(({ url }) => url.startsWith("data/image-overrides")).length, 2);
});

test("resolution upgrades cannot replace a named Wiki file with another edition", async t => {
  const wiki = "https://wiki.leagueoflegends.com/en-us/images/";
  const original = wiki + "Akali_TrueDamageSkin_HD.jpg";
  const other = wiki + "Akali_TrueDamageKnowMyNameSkin_HD.jpg";
  const loader = await setup(t, {
    catalog: [
      { id: "original", champ: "Akali", skin: "True Damage Akali", image: original, sourceKind: "legacy" },
      { id: "variant", champ: "Akali", skin: "True Damage Know My Name Akali", image: other },
    ],
    entries: { original: { url: other, fallbacks: [
      wiki + "Akali_TrueDamageSkin_old.jpg", wiki + "Akali_TrueDamageSkin_TFT.png", original,
      "https://images.example/matching.jpg",
    ] } },
  });
  const result = await loader.loadSkinData();
  const base = result.find(item => item._id === "original");
  assert.ok(base.imageCandidates.includes("https://images.example/matching.jpg"));
  assert.ok(base.highResImageCandidates.includes(original));
  for (const url of [...base.imageCandidates, ...base.highResImageCandidates]) {
    assert.doesNotMatch(url, /KnowMyName|_old|_TFT/);
  }
  assert.ok(result.find(item => item._id === "variant").imageCandidates.includes(other));
  loader.assertUnchanged();
});
