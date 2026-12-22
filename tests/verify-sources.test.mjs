import { test } from "node:test";
import { audit } from "../scripts/audit-gallery.mjs";
import { loadSkinData } from "../data-loader.js";
test("Verify unresolved edition sources",async()=>{
  await audit();
  const ids=["aatrox::primordian-aatrox-catseye-chroma::16","aatrox::primordian-aatrox-ruby-chroma::pc","akali::k-da-firestarter-akali::pc","alistar::black-alistar-modern::pc","alistar::chibi-alistar::wild-rift","amumu::classic-amumu::118","aurelion-sol::mecha-aurelion-sol::221","corki::classic-corki::384","ryze::ascended-movie-director-ryze::wild-rift","skarner::scorpio-deity-skarner::wild-rift","skarner::scorpio-deity-ancient-wisdom-skarner::wild-rift","varus::ascended-soul-fighter-varus::wild-rift"];
  await Promise.all((await loadSkinData()).filter(s=>ids.includes(s._id)).map(async s=>{
    console.log("Retry",s._id,JSON.stringify([s.imageCandidates,s.highResImageCandidates]));
    for(const url of new Set([s.image, s.highResImageCandidates[0]])) {
      if(!s._id.startsWith("aatrox") && (!s._id.startsWith("alistar::black") && !/^(?:corki|amumu|aurelion)/.test(s._id)))continue;
      if(!['wiki.leagueoflegends.com','raw.communitydragon.org','ddragon.leagueoflegends.com','game.gtimg.cn','cmsassets.rgpub.io'].includes(new URL(url).hostname))continue;
      try {
        const r=await fetch(url,{headers:{range:'bytes=0-2047'},signal:AbortSignal.timeout(20000)});
        console.log('Verify',s._id,r.status,r.headers.get('content-type'),url);
        await r.body?.cancel();
      } catch(e) {console.log('Verify timeout',s._id,e.message,url)}
    }
  }));
});
