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
    res.setHeader("Content-Security-Policy", "img-src 'self' data:");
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
  for (let i = 0; i < 240; i++) {
    if (await fn()) return;
    await sleep(75);
  }
  assert.fail("Timed out waiting for " + description);
}

test("Live V4 on GitHub Pages", { timeout: 90000 }, async t => {
  const binary = process.env.CHROMEDRIVER || "chromedriver";
  if (spawnSync(binary, ["--version"]).status !== 0) {
    return t.skip("ChromeDriver not installed");
  }
  let offline = false;
  const server = http.createServer((req, res) => {
    if (offline) return res.writeHead(503).end();
    serve(req, res).catch(() => {
      res.writeHead(500);
      res.end();
    });
  });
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
  const site = "https://fabiandrt3-png.github.io/lol-skins/";
  const url = site + "?v4check=" + Date.now();
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /viewerTools/);
  const version = await fetch(site + "version.json?check=" + Date.now());
  t.diagnostic("Public version " + (await version.json()).version);
  await emulate(1280, 900, false);
  await request("/url", {url: url + "#champion=Ahri&skin=ahri%3A%3Aclassic-ahri%3A%3A19"});
  await wait("$('#lightbox')?.open && $('#lightboxImage').naturalWidth > 100 && $('#lightbox').dataset.hdState === 'ready'");
  await click("#viewerTools");
  t.diagnostic("Live Ahri " + await js("return $('#resolution').textContent"));
  for (const button of ['#compareGame', '#compareTime']) {
    await click(button);
    await wait("$('#comparison').open && $('#matchStatus').textContent === '' && $('#before').naturalWidth > 100 && $('#after').naturalWidth > 100");
    t.diagnostic("Public comparison " + await js("return [$('#leftLabel').textContent, $('#before').naturalWidth, $('#rightLabel').textContent, $('#after').naturalWidth].join(' ')"));
    await click("#comparison [data-dismiss]");
    await sleep(80);
    await click("#viewerTools");
  }
  await click('#options [data-dismiss]');
  await click('#lightboxClose');
  await wait("!$('#lightbox').open && !!navigator.serviceWorker.controller");
  await emulate(390,844,true);
  await request("/url",{url:site + "#view=explore"});
  await wait("!!$('.theme-tile') && $('.theme-tile img').naturalWidth > 100");
  assert.equal(await js("return document.documentElement.scrollWidth <= innerWidth"),true);
  t.diagnostic("Public Explore loaded on phone width");
});
