// Real browser, real repository catalogue. The test server substitutes only
// remote bitmaps and lore so CI is independent of third-party availability.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

function fixtures() {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  Object.defineProperty(HTMLImageElement.prototype, "src", {
    ...descriptor,
    set(value) {
      if (/^https:/.test(value)) {
        this.dataset.original = value;
        if (this.dataset.review && ['wiki.leagueoflegends.com','i.imgur.com','imgur.com','ddragon.leagueoflegends.com','raw.communitydragon.org','game.gtimg.cn','dd.b.pvp.net'].includes(new URL(value).hostname)) {
          descriptor.set.call(this, value);
          return;
        }
        value = this.fetchPriority === "high" && !this.isConnected ? "/hd.svg" : "/card.svg";
      }
      descriptor.set.call(this, value);
    },
  });
  const originalFetch = window.fetch;
  window.fetch = (url, ...args) => {
    if (!String(url).startsWith("https:")) return originalFetch(url, ...args);
    const data = url.endsWith("champion-summary.json") ? [{ name: "Camille", id: 164 }] : { shortBio: "Test lore" };
    return Promise.resolve(Response.json(data));
  };
  if (!localStorage.getItem("lol-skins:favorites:v2")) {
    localStorage.setItem("lol-skins:favorites:v2", '["camille::classic-camille::wild-rift"]');
  }
}

async function serve(req, res) {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/card.svg" || pathname === "/hd.svg") {
    const hd = pathname === "/hd.svg";
    if (hd) await sleep(220);
    res.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "no-store" });
    return res.end(`<svg xmlns="http://www.w3.org/2000/svg" width="${hd ? 3200 : 800}" height="${hd ? 1800 : 450}"><rect width="100%" height="100%" fill="steelblue"/></svg>`);
  }
  if (pathname !== "/" && !/^\/(?:[a-z-]+\.(?:js|css)|version\.json|manifest\.webmanifest|icons\/gallery-\d+\.png|data\/[a-z-]+\.(?:json|txt))$/.test(pathname)) {
    res.writeHead(404);
    return res.end();
  }
  const file = pathname === "/" ? "/index.html" : pathname;
  if (file.endsWith(".png")) {
    res.writeHead(200, { "Content-Type": "image/png" });
    return res.end(await readFile(new URL(".." + file, import.meta.url)));
  }
  let content = await readFile(new URL(".." + file, import.meta.url), "utf8");
  if (file === "/index.html") {
    res.setHeader("Content-Security-Policy", "img-src 'self' data: https:");
    content = content.replace(/<link rel="preconnect".*>/g, "")
      .replace("<head>", `<head><script>(${fixtures.toString()})();</script>`);
  }
  const type = { webmanifest: "application/manifest+json", js: "text/javascript", css: "text/css", html: "text/html", json: "application/json" };
  res.writeHead(200, { "Content-Type": (type[file.split(".").pop()] || "text/plain") + ";charset=utf-8" });
  res.end(content);
}

async function listen(server) {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

async function until(fn, description) {
  for (let i = 0; i < 100; i++) {
    if (await fn()) return;
    await sleep(75);
  }
  assert.fail("Timed out waiting for " + description);
}

test("Chrome gallery on desktop and phone", { timeout: 160000 }, async t => {
  const binary = process.env.CHROMEDRIVER || "chromedriver";
  if (spawnSync(binary, ["--version"]).status !== 0) {
    return t.skip("ChromeDriver not installed");
  }
  const server = http.createServer((req, res) => serve(req, res).catch(() => {
    res.writeHead(500);
    res.end();
  }));
  const base = await listen(server);
  t.after(() => server.close());
  const placeholder = http.createServer();
  const endpoint = await listen(placeholder);
  await new Promise(resolve => placeholder.close(resolve));
  const processDriver = spawn(binary, ["--port=" + new URL(endpoint).port], { stdio: "ignore" });
  let session = "";
  async function request(path, data, method = data ? "POST" : "GET") {
    const response = await fetch(endpoint + session + path, {
      method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    });
    const { value } = await response.json();
    if (!response.ok) throw new Error(value.message);
    return value;
  }
  t.after(async () => {
    try { if (session) await request("", undefined, "DELETE"); }
    finally { processDriver.kill(); }
  });
  await until(() => request("/status").catch(() => false), "ChromeDriver");
  const { sessionId } = await request("/session", { capabilities: { alwaysMatch: {
    browserName: "chrome",
    "goog:chromeOptions": { args: ["--headless=new", "--disable-dev-shm-usage", "--disable-background-networking"] },
  } } });
  session = "/session/" + sessionId;
  const js = (script, ...args) => request("/execute/sync", {
    script: "const $ = s => document.querySelector(s); " + script, args,
  });
  const click = selector => js("$(arguments[0]).click()", selector);
  const wait = condition => until(() => js("return " + condition), condition);
  const search = term => js(`$('#searchInput').value = arguments[0];
    $('#searchInput').dispatchEvent(new Event('input'))`, term);
  const emulate = (width, height, mobile) => request("/goog/cdp/execute", {
    cmd: "Emulation.setDeviceMetricsOverride", params: { width, height, mobile, deviceScaleFactor: 1 },
  });
  for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true]]) {
    await emulate(width, height, mobile);
    await request("/url", { url: base + "/?viewport=" + width });
    await wait("document.querySelectorAll('.champion-card').length > 150");
    assert.equal(await js("return document.documentElement.scrollWidth <= innerWidth"), true);
    assert.equal(await js("return innerWidth"), width);
    await search("no-such-skin-00000");
    await wait("!$('#emptyState').hidden");
    await click("#reset");
    assert.equal(await js("return $('#searchInput').value"), "");
    await click('[data-letter="C"]');
    assert.equal(await js('return !!$(`[data-champion="Camille"]`) && !$(`[data-champion="Ahri"]`)'), true);
    await search("kaisa");
    await wait(`$(".champion-card")?.textContent.trim() === "Kai'Sa" && $(".skin-card")`);
    await search("camille");
    await wait(`$(".champion-card")?.textContent.trim() === "Camille"`);
    await click(".champion-card");
    await wait("$('#pageTitle').textContent === 'Camille'");
    assert.equal(await js("return $('.favorite-button').getAttribute('aria-pressed')"), "true");
    await click('[data-filter="wild-rift"]');
    await click('[data-filter="special"]');
    assert.equal(await js("return !!$('.badge-wr') && !!$('.badge-prestige')"), true);
    await click('[data-filter="all"]');
    await click(".skin-preview");
    await wait("$('#lightbox').open && $('#lightboxImage').naturalWidth > 0");
    if (!mobile) {
      await js(`const box = $('#lightboxFigure').getBoundingClientRect();
        $('#lightboxFigure').dispatchEvent(new WheelEvent('wheel', {deltaY:-460, clientX:box.left + box.width*.65, clientY:box.top + box.height*.5}));`);
      await wait("$('#lightbox').dataset.desktopZoomed === 'true'");
    }
    await wait("$('#lightbox').dataset.hdState === 'ready'");
    assert.equal(await js("return $('#lightbox').dataset.desktopZoomed"), String(!mobile));
    if (!mobile) await js("$('#lightboxFigure').dispatchEvent(new MouseEvent('dblclick'))");
    await wait("!$('#lightboxLore').disabled");
    await click("#lightboxLore");
    assert.equal(await js("return $('#loreText').textContent"), "Test lore");
    await click(".lore-close");
    await js("window.reviewImage = $('#lightboxImage')");
    await click("#lightboxFavorite");
    assert.equal(await js("return $('#lightboxFavorite').getAttribute('aria-pressed')"), "false");
    assert.equal(await js("return window.reviewImage === $('#lightboxImage')"), true);
    await click("#lightboxFavorite");
    assert.equal(await js(`const a = $('#lightboxImage').getBoundingClientRect();
      const f = $('#lightboxFigure').getBoundingClientRect();
      return Math.abs(a.x-f.x) < 1 && Math.abs(a.width-f.width) < 1 && a.bottom <= innerHeight &&
        a.top >= $('.lightbox-toolbar').getBoundingClientRect().bottom && getComputedStyle($('#lightboxImage')).objectFit === 'contain'`), true);
    if (mobile) {
      const touch = (type, x) => request("/goog/cdp/execute", {
        cmd: "Input.dispatchTouchEvent", params: { type, touchPoints: x ? [{ x, y: 380 }] : [] },
      });
      await touch("touchStart", 320);
      await touch("touchMove", 190);
      await touch("touchMove", 75);
      await touch("touchEnd");
    } else await click("#lightboxNext");
    await wait("$('#lightboxTitle').textContent === 'Program Camille'");
    await click("#lightboxClose");
    await wait("!$('#lightbox').open");
    await click("#backButton");
    await wait("$('#hero').hidden && $('#searchInput').value === 'camille'");
    await click('[data-view="favorites"]');
    assert.equal(await js("return $('#cardGrid').childElementCount"), 1);
    await click(".skin-preview");
    await wait("$('#lightbox').open");
    assert.ok(await js("return location.hash.includes('champion=Camille&skin=')"));
    await click("#lightboxClose");
    await wait("!$('#lightbox').open");
    assert.equal(await js("return location.hash"), "#view=favorites");
    await click(".favorite-button");
    assert.equal(await js("return $('#emptyState h2').textContent"), "No favorites yet");
    await click("#reset");
    assert.equal(await js("return location.hash"), "#view=skins");
    await request("/url", { url: base + "/?next=" + width + "#champion=Camille" });
    await wait("$('#pageTitle').textContent === 'Camille' && $('.favorite-button')");
    await click(".favorite-button");
    await click('[data-view="skins"]');
    assert.equal(await js("return $('#cardGrid').childElementCount"), 36);
    await click("#more");
    assert.equal(await js("return $('#cardGrid').childElementCount"), 72);
    assert.equal(await js("return document.documentElement.scrollWidth <= innerWidth"), true);
    await request("/url", { url: base + "/?direct=" + width + "#champion=Akshan&skin=lor%3A%3Aakshan%3A%3Aoriginal%3A%3Alevel-2" });
    await wait("$('#lightbox').open && $('#lightbox').dataset.skinId.endsWith('level-2')");
    await wait("$('#lightbox').dataset.hdState === 'ready'");
    const levelTwo = await js("return $('#lightboxImage').dataset.original");
    await js("$('#lightbox').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))");
    await wait("$('#lightbox').dataset.skinId.endsWith('level-1') && $('#lightbox').dataset.hdState === 'ready'");
    const levelOne = await js("return $('#lightboxImage').dataset.original");
    assert.ok(levelTwo && levelOne && levelOne !== levelTwo);
    await click("#lightboxClose");
    await wait("!$('#lightbox').open");
    assert.equal(await js("return location.hash"), "#champion=Akshan");
    await click('[data-view="explore"]');
    await wait("!!$('.theme-tile')");
    await click('[data-group="skinLines"]');
    await search("K/DA");
    await wait("$('.theme-tile strong')?.textContent === 'K/DA'");
    await click(".theme-tile");
    await wait("$('#themeName').textContent === 'K/DA' && !!$('.skin-card')");
    assert.equal(await js("return document.documentElement.scrollWidth <= innerWidth"), true);
    await click(".add-folder");
    await js("$('#folderName').value = 'Test ' + innerWidth; $('#createFolder').requestSubmit()");
    await wait("!$('#folders').open");
    await click('[data-view="favorites"]');
    await js("$('#collection').value = 'Test ' + innerWidth; $('#collection').dispatchEvent(new Event('change'))");
    await wait("$('#cardGrid').childElementCount === 1");
    assert.equal(await js("return document.documentElement.scrollWidth <= innerWidth"), true);
    await click('[data-view="explore"]');
    await click('#discovery a[href="#view=latest"]');
    await wait("!!$('.skin-card') && $('#sort').value === 'new'");
    await click("#exploreBack");
    await click("#shuffle");
    await wait("$('#lightbox').open");
    await click("#lightboxClose");
    await wait("!$('#lightbox').open");
    await request("/url", { url: base + "/?tools=" + width + "#champion=Ahri" });
    await wait("$('#pageTitle').textContent === 'Ahri' && !!$('.skin-card')");
    await click("#nextChampion");
    await wait("$('#pageTitle').textContent !== 'Ahri'");
    await click("#prevChampion");
    await wait("$('#pageTitle').textContent === 'Ahri'");
    await click(".skin-preview");
    await wait("$('#lightbox').open && $('#lightbox').dataset.hdState === 'ready'");
    await click("#viewerTools");
    await wait("$('#resolution').textContent.startsWith('3200') && !$('#download').disabled");
    await click("#immersive");
    assert.equal(await js("return $('#lightbox').classList.contains('immersive')"), true);
    await js("$('#lightbox').dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))");
    for (const [button, label] of [["#compareGame", "PC"], ["#compareTime", "Previous"]]) {
      await click("#viewerTools");
      assert.equal(await js("return !$(arguments[0]).hidden", button), true);
      await click(button);
      await wait("$('#comparison').open && $('#matchStatus').textContent === ''");
      assert.equal(await js("return $('#leftLabel').textContent"), label);
      assert.equal(await js("return $('#before').dataset.original !== $('#after').dataset.original"), true);
      await js("$('#divider').value = 30; $('#divider').dispatchEvent(new Event('input'))");
      assert.equal(await js("return $('#comparison').style.getPropertyValue('--split')"), "30%");
      await click("#comparison [data-dismiss]");
      await sleep(50);
    }
    await click("#lightboxClose");
    await wait("!$('#lightbox').open && !!navigator.serviceWorker.controller");
    t.diagnostic(`Chrome ${width}×${height} passed`);
  }
  await request("/goog/cdp/execute",{cmd:"Emulation.setEmulatedMedia",params:{features:[{name:"prefers-color-scheme",value:"dark"}]}});
  const capture = async(label,selector) => {
    await js(`for (const img of document.querySelectorAll(arguments[0])) {
      if(img.getBoundingClientRect().top>innerHeight || !img.dataset.original)continue;
      img.loading='eager';img.dataset.review="true";img.src=img.dataset.original;
    }`,selector);
    for(let tries=0;tries<36;tries++){if(await js("return Array.from(document.images).every(i=>i.getBoundingClientRect().top>=innerHeight||i.complete||!i.src)"))break;await sleep(250)}
    await sleep(500);
    const shot=await request("/goog/cdp/execute",{cmd:"Page.captureScreenshot",params:{format:"jpeg",quality:84}});
    for(const part of shot.data.match(/.{1,4096}/g))t.diagnostic("Review-"+label+" "+part);
  };
  await emulate(1280,770,false);
  await request("/url",{url:base+"/?preview"});
  await wait("document.querySelectorAll('.champion-card').length>150");
  await capture("desktop",".champion-card img");
  await emulate(390,844,true);
  await capture("phone",".champion-card img");
  await click('[data-champion="Camille"]');
  await wait("$('#pageTitle').textContent==='Camille'");
  await capture("detail","#heroImage, .skin-preview img");
  await emulate(1280,780,false);
  await capture("wide","#heroImage, .skin-preview img");
  await click('[data-view="explore"]');
  await wait("!!$('.theme-tile')");
  await capture("explore",".theme-tile img");
  await emulate(390,844,true);
  await capture("discover",".theme-tile img");
});
