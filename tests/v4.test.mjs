import test from "node:test";
import assert from "node:assert/strict";
import { backupText, mergeBackup } from "../collections.js";
import { groupArt, latest, platformPairs } from "../discover.js";
import { selectEdition } from "../editions.js";
import { audit } from "../scripts/audit-gallery.mjs";
import { loadSkinData } from "../data-loader.js";
import { indexGallery } from "../english-ui.js";

test("the published catalogue keeps editions aligned and an explicit archive", async t => {
  const results = await audit();
  assert.equal(results.missingURLs, 0);
  assert.equal(results.mismatches, 0);
  const skins = await loadSkinData();
  const gallery = indexGallery(skins);
  const pairs = platformPairs(gallery.byChampion);
  const archives = skins.filter(s => s.previousImage);
  for (const skin of archives) {
    assert.match(skin.previousImage, /_old(?:_HD)?\.(?:jpg|png)$/i);
    assert.ok(!skin.highResImageCandidates.includes(skin.previousImage));
  }
  for (const [id, [pc, wr]] of pairs) {
    assert.equal(pc.champ, wr.champ);
    assert.notEqual(pc.image, wr.image);
    assert.ok(id === pc._id || id === wr._id);
    assert.equal(pairs.get(pc._id)[1], wr);
    assert.equal(pairs.get(wr._id)[0], pc);
  }
  for (const champ of ["jayce", "mel"]) {
    const target = gallery.byId.get(champ + "::confession-melody-" + champ + "::wild-rift");
    assert.ok(target && target.skin._duplicateIds.some(id => id.includes("love-confession")));
  }
  assert.ok(pairs.has("ahri::classic-ahri::19"));
  assert.match(gallery.byId.get("ahri::classic-ahri::19").skin.previousImage, /Ahri_OriginalSkin_old/);
  const lines = groupArt(gallery.all, "skinLines");
  const worlds = groupArt(gallery.all, "universes");
  assert.ok(lines.has("K/DA"));
  t.diagnostic(`${pairs.size/2} platform pairs, ${archives.length} archives, ${lines.size} lines, ${worlds.size} universes`);
});

test("do not substitute an unrelated HD, retired primary or previous edition", () => {
  const url = name => "https://wiki.leagueoflegends.com/en-us/images/" + name + ".jpg";
  for (const [right, wrong] of [["Lux_CosmicSkin", "Lux_DarkCosmicSkin_HD"],
    ["Vi_PROJECTSkin", "Sivir_PROJECTSkin_HD"], ["Ahri_OriginalSkin", "Ahri_OriginalSkin_old_HD"]]) {
    const card = { image: url(right), imageCandidates: [url(right), url(wrong)],
      highResImageCandidates: [url(wrong)] };
    const result = selectEdition(card);
    assert.deepEqual(result.imageCandidates, [url(right)]);
    assert.equal(result.highResImageCandidates[0], url(right + "_HD"));
    const manual = { ...card, _manual: true };
    assert.equal(selectEdition(manual), manual);
  }
});

test("backup merges aliases without losing existing and unknown IDs", () => {
  const index = new Map([["alias", { skin: { _id: "kept" } }]]);
  const folders = new Map([["Art", new Set(["mine"])]]);
  const source = backupText(["alias", "kept", "future"], [["Art", ["alias"]], ["Other", []]]);
  const { hearts, groups } = mergeBackup(source, ["existing"], folders, index);
  assert.deepEqual([...hearts], ["existing", "kept", "future"]);
  assert.deepEqual([...groups.get("Art")], ["mine", "kept"]);
  assert.equal(groups.get("Other").size, 0);
  assert.throws(() => mergeBackup(source.replace('"Other"', '"  "'), [], folders, index));
  assert.deepEqual([...folders.get("Art")], ["mine"]);
  for (const bad of ["{}", "null", backupText([null], []), backupText([], [["A", [1]]])]) {
    assert.throws(() => mergeBackup(bad, [], folders, index));
  }
});

test("latest releases exclude future and unknown dates without mutating catalogue order", () => {
  const all = ["2027-01-01", null, "2024-01-01", "2026-01-01"].map(releaseDate => ({ skin: { releaseDate } }));
  assert.deepEqual(latest(all, "2026-01-01"), [all[3], all[2]]);
  assert.equal(all[0].skin.releaseDate, "2027-01-01");
});

test("ambiguous, shared and LoR illustrations have no platform slider", () => {
  const make = (platforms, id, extra) => ({ skin: { _id: id, skin: "Classic", image: id, platforms, ...extra } });
  const a = make(["PC"], "a"), b = make(["Wild Rift"], "b");
  const pairs = items => platformPairs(new Map([["Champ", items]])).size;
  assert.equal(pairs([a, b]), 2);
  assert.equal(pairs([a, b, make(["PC"], "c")]), 0);
  assert.equal(pairs([a, make(["Wild Rift", "PC"], "d")]), 0);
  assert.equal(pairs([a, make(["Wild Rift"], "e", { lorCardCode: "1" })]), 0);
});
