import { saveFile } from "./collections.js?v=20261222-5";
import { preview, upgrade } from "./images.js?v=20261222-5";

const $ = id => document.getElementById(id);
const bitmap = () => $("lightboxImage");
const usable = img => img.complete && img.naturalWidth && !img.classList.contains("missing");

export function setupTools({ viewer, pairs, collections }) {
  const box = $("lightbox"), sheet = $("options"), compare = $("comparison");
  let active, download, comparison;
  function refresh() {
    if (!active || !sheet.open) return;
    const image = bitmap();
    const pending = box.dataset.hdState === "loading";
    $("resolution").textContent = usable(image)
      ? `${image.naturalWidth} × ${image.naturalHeight} px${pending ? " · Loading HD…" : ""}`
      : image.classList.contains("missing") ? "Image unavailable" : "Loading image…";
    $("download").disabled = pending || !usable(image) || !!download;
    $("original").hidden = !usable(image) || pending;
    if (!$("original").hidden) $("original").href = image.currentSrc || image.src;
  }

  for (const modal of [sheet, compare, $("folders")]) {
    modal.querySelector("[data-dismiss]").onclick = () => modal.close();
    modal.addEventListener("click", event => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) modal.close();
    });
  }

  function cancelDownload() {
    download?.abort();
    download = null;
  }

  function endCompare() {
    comparison?.abort();
    comparison = null;
    for (const img of compare.querySelectorAll("img")) {
      img.onload = img.onerror = null;
      img.removeAttribute("src");
    }
  }

  function close() {
    cancelDownload();
    endCompare();
    for (const modal of [sheet, compare, $("folders")]) {
      if (modal.open) modal.close();
    }
  }
  box.addEventListener("artwork", event => {
    active = event.detail;
    if (!active) close();
  });
  box.addEventListener("bitmap", refresh);
  sheet.addEventListener("close", cancelDownload);
  compare.addEventListener("close", endCompare);
  $("viewerTools").onclick = () => {
    if (!active) return;
    $("toolsTitle").textContent = active.skin;
    $("compareGame").hidden = !pairs.has(active._id);
    $("compareTime").hidden = !active.previousImage;
    $("downloadStatus").textContent = "";
    sheet.showModal();
    refresh();
  };
  $("saveCollection").onclick = () => {
    sheet.close();
    collections.open(active._id);
  };
  $("immersive").onclick = () => {
    sheet.close();
    viewer.immerse(true);
  };
  $("share").addEventListener("click", () => sheet.close());

  $("download").onclick = async () => {
    const image = bitmap();
    if (!usable(image) || download) return;
    const controller = new AbortController();
    download = controller;
    refresh();
    $("downloadStatus").textContent = "Preparing original…";
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const url = new URL(image.currentSrc || image.src);
      if (url.protocol !== "https:" && url.origin !== location.origin) throw Error();
      const response = await fetch(url, { signal: controller.signal, credentials: "omit" });
      const blob = await response.blob();
      if (!response.ok || !/^image\/(png|jpeg|webp|avif)$/i.test(blob.type)) throw Error();
      if (download !== controller) return;
      const name = active.skin.replace(/[\\/:*?"<>|]+/g, "-");
      saveFile(blob, name + "." + blob.type.split("/")[1].replace("jpeg", "jpg"));
      $("downloadStatus").textContent = "Download requested.";
    } catch {
      if (download === controller) $("downloadStatus").textContent =
        "Direct download unavailable. Open the original and save it from your browser.";
    } finally {
      clearTimeout(timeout);
      if (controller === download) download = null;
      refresh();
    }
  };

  function updateSplit() {
    const value = Number($("divider").value);
    compare.style.setProperty("--split", value + "%");
    $("divider").setAttribute("aria-valuetext", value + "% " + $("leftLabel").textContent);
  }
  $("divider").oninput = updateSplit;

  function showComparison(left, right, labels) {
    sheet.close();
    endCompare();
    comparison = new AbortController();
    const signal = comparison.signal;
    $("compareTitle").textContent = active.skin;
    $("leftLabel").textContent = labels[0];
    $("rightLabel").textContent = labels[1];
    $("divider").value = 50;
    updateSplit();
    compare.showModal();
    $("divider").focus();
    const report = () => {
      if (signal.aborted) return;
      const images = [$("before"), $("after")];
      $("matchStatus").textContent = images.some(img => img.classList.contains("missing"))
        ? "Source unavailable" : images.every(usable) ? "" : "Loading…";
    };
    for (const [id, skin, label] of [["before", left, labels[0]], ["after", right, labels[1]]]) {
      const img = $(id);
      img.alt = label + " · " + skin.skin;
      img.onload = report;
      preview(img, skin.imageCandidates, "high");
      upgrade(img, skin, signal, img, report).then(report);
    }
    report();
  }
  $("compareGame").onclick = () => {
    const pair = pairs.get(active._id);
    if (pair) showComparison(...pair, ["PC", "Wild Rift"]);
  };
  $("compareTime").onclick = () => {
    if (!active.previousImage) return;
    const previous = { skin: active.skin, imageCandidates: [active.previousImage], highResImageCandidates: [] };
    showComparison(previous, active, ["Previous", "Current"]);
  };
  return { close };
}
