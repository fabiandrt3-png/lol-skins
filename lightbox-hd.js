import { stopWarming, warmNext } from "./images.js?v=20261222-5";
// One gesture controller for the carousel. The browser handles native pinch zoom.
// Desktop zoom uses the actual contained bitmap, not the surrounding letterbox.
export function limits(width, height, naturalWidth, naturalHeight, scale) {
  const ratio = Math.min(width / naturalWidth, height / naturalHeight);
  return {
    x: Math.max(0, (naturalWidth * ratio * scale - width) / 2),
    y: Math.max(0, (naturalHeight * ratio * scale - height) / 2),
  };
}

export function zoomPoint(offset, pointer, factor, bound) {
  return Math.max(-bound, Math.min(bound, pointer - (pointer - offset) * factor));
}

export function createViewer({ preview, upgrade, onSlide, onClose, onFavorite, onShare }) {
  const $ = id => document.getElementById(id);
  const dialog = $("lightbox");
  const figure = $("lightboxFigure");
  const track = $("track");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const nativeZoom = () => (window.visualViewport?.scale || 1) > 1.01;
  const loreOpen = () => dialog.classList.contains("is-lore-open");
  let image = $("lightboxImage");
  let active, lastIndex = -1;
  let panFrame = 0;
  function immerse(enabled) {
    dialog.classList.toggle("immersive", enabled);
    if (enabled) {
      figure.tabIndex = -1;
      figure.focus({ preventScroll: true });
    } else if (dialog.open) $("lightboxClose").focus({ preventScroll: true });
    applyZoom();
  }
  function bitmapReady() {
    dialog.dispatchEvent(new Event("bitmap"));
  }
  figure.addEventListener("load", event => {
    if (event.target !== image) return;
    bitmapReady();
  }, true);
  figure.addEventListener("click", event => {
    if (dialog.classList.contains("immersive") && !timer && !nativeZoom() &&
        scale === 1 && event.detail < 2 && !suppressClick) immerse(false);
  });
  let suppressClick = false;
  let length = 0;
  let request;
  let gesture;
  let timer;
  let noticeTimer;
  let scale = 1, x = 0, y = 0;

  function cancelSlide() {
    clearTimeout(timer);
    timer = null;
    cancelAnimationFrame(panFrame);
    panFrame = 0;
    gesture = null;
    track.style.transition = "none";
    track.style.transform = "";
  }

  function applyZoom() {
    const bounds = limits(figure.clientWidth, figure.clientHeight,
      image.naturalWidth || 1, image.naturalHeight || 1, scale);
    x = Math.max(-bounds.x, Math.min(x, bounds.x));
    y = Math.max(-bounds.y, Math.min(y, bounds.y));
    image.style.transform = scale === 1 ? "" : `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    dialog.dataset.zoomed = String(scale > 1 || nativeZoom());
    dialog.dataset.desktopZoomed = String(scale > 1);
    figure.style.touchAction = nativeZoom() ? "auto" : "pinch-zoom";
  }

  function resetZoom() {
    scale = 1;
    x = y = 0;
    applyZoom();
  }

  function zoom(target, px, py) {
    if (!image.naturalWidth || nativeZoom() || gesture || timer || loreOpen()) return;
    if (target <= 1.001) return resetZoom();
    const rect = figure.getBoundingClientRect();
    const next = Math.min(target, 4);
    const bounds = limits(rect.width, rect.height, image.naturalWidth, image.naturalHeight, next);
    x = zoomPoint(x, px - rect.left - rect.width / 2, next / scale, bounds.x);
    y = zoomPoint(y, py - rect.top - rect.height / 2, next / scale, bounds.y);
    scale = next;
    applyZoom();
  }

  function render(items, index) {
    request?.abort();
    request = new AbortController();
    cancelSlide();
    resetZoom();
    $("message").hidden = true;
    const item = items[index];
    const { skin } = item;
    length = items.length;
    const direction = lastIndex >= 0 && (index - lastIndex + length) % length === length - 1 ? -1 : 1;
    active = skin;
    lastIndex = index;
    dialog.dataset.skinId = skin._id;
    dialog.dataset.hdState = "loading";
    $("lightboxTitle").textContent = skin.skin.replace(/\s*\(Wild Rift\)$/i, "");
    $("lightboxPosition").textContent = `${index + 1} / ${length}   ·   ${item.platforms.join(" + ")}`;
    for (const id of ["lightboxPrev", "lightboxNext"]) $(id).disabled = length < 2;
    image.removeAttribute("src");
    image.alt = skin.skin;
    const background = skin.imageCandidates.find(url => /^https:\/\//.test(url));
    dialog.style.setProperty("--ambient", background ? "url(" + JSON.stringify(background) + ")" : "none");
    preview(image, skin.imageCandidates, "high");
    if (length > 1) {
      preview($("previous"), items[(index + length - 1) % length].skin.imageCandidates, "low");
      preview($("next"), items[(index + 1) % length].skin.imageCandidates, "low");
    }
    if (!dialog.open) dialog.showModal();
    dialog.dispatchEvent(new CustomEvent("artwork", { detail: skin }));
    const { signal } = request;
    upgrade(image, skin, signal, dialog, decoded => {
      image = decoded;
      applyZoom();
    }).then(() => {
      if (signal.aborted) return;
      bitmapReady();
      if (length > 1) warmNext(items[(index + direction + length) % length].skin, signal);
    });
  }

  function close() {
    if (!dialog.open) return;
    request?.abort();
    cancelSlide();
    resetZoom();
    active = null;
    lastIndex = -1;
    dialog.classList.remove("immersive");
    dialog.style.removeProperty("--ambient");
    stopWarming();
    dialog.dispatchEvent(new CustomEvent("artwork", { detail: null }));
    dialog.close();
    for (const img of track.querySelectorAll("img")) {
      img.onerror = null;
      img.removeAttribute("src");
    }
  }

  function move(direction) {
    if (!dialog.open || nativeZoom() || loreOpen() || length < 2) return;
    cancelSlide();
    onSlide(direction);
  }

  function notify(value) {
    clearTimeout(noticeTimer);
    $("message").textContent = value;
    $("message").hidden = false;
    noticeTimer = setTimeout(() => { $("message").hidden = true; }, 2300);
  }

  $("lightboxClose").onclick = onClose;
  $("lightboxPrev").onclick = () => move(-1);
  $("lightboxNext").onclick = () => move(1);
  $("lightboxFavorite").onclick = () => onFavorite(active._id);
  $("share").onclick = () => onShare(active, notify);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    if (loreOpen()) $("lightboxLore").click();
    else if (scale > 1) resetZoom();
    else if (dialog.classList.contains("immersive")) immerse(false);
    else onClose();
  });
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey || loreOpen()) return;
    if (event.key.toLowerCase() === "f" && !event.repeat) {
      event.preventDefault();
      immerse(!dialog.classList.contains("immersive"));
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
    if (["+", "=", "-", "0"].includes(event.key)) {
      const rect = figure.getBoundingClientRect();
      event.preventDefault();
      zoom(event.key === "0" ? 1 : scale * (event.key === "-" ? 0.8 : 1.25),
        rect.left + rect.width / 2, rect.top + rect.height / 2);
    }
  });

  figure.addEventListener("wheel", event => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode ? 16 : 1);
    zoom(scale * Math.exp(-pixels * 0.0015), event.clientX, event.clientY);
  }, { passive: false });
  figure.addEventListener("dblclick", event => {
    if (nativeZoom()) return;
    event.preventDefault();
    zoom(scale > 1 ? 1 : 2, event.clientX, event.clientY);
  });

  function translate(dx) {
    track.style.transform = `translate3d(calc(-100% + ${dx}px), 0, 0)`;
  }

  figure.addEventListener("pointerdown", event => {
    suppressClick = !event.isPrimary;
    if (!event.isPrimary) return cancelSlide();
    if (event.button !== 0 || nativeZoom() || timer || loreOpen()) return;
    if (length < 2 && scale === 1) return;
    figure.setPointerCapture(event.pointerId);
    gesture = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
      x, y, start: performance.now(), horizontal: false };
  });
  figure.addEventListener("pointermove", event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 5) suppressClick = true;
    if (scale > 1) {
      x = gesture.x + dx;
      y = gesture.y + dy;
      if (!panFrame) panFrame = requestAnimationFrame(() => { panFrame = 0; applyZoom(); });
      return;
    }
    if (!gesture.horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) return cancelSlide();
      gesture.horizontal = true;
    }
    translate(dx);
  });

  function endGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    const drag = gesture;
    gesture = null;
    if (!drag.horizontal || scale > 1 || nativeZoom()) {
      if (panFrame) applyZoom();
      return cancelSlide();
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const fast = Math.abs(dx) / Math.max(1, performance.now() - drag.start) >= 0.45;
    const threshold = fast ? 28 : Math.min(90, Math.max(48, figure.clientWidth * 0.16));
    const turn = event.type === "pointerup" && Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.15;
    const direction = dx < 0 ? 1 : -1;
    const finish = () => {
      cancelSlide();
      if (turn) move(direction);
    };
    if (reduced.matches) return finish();
    track.style.transition = "transform 190ms cubic-bezier(.2,.7,.25,1)";
    translate(turn ? -direction * figure.clientWidth : 0);
    timer = setTimeout(finish, 200);
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    figure.addEventListener(type, endGesture);
  }
  const resize = () => {
    if (!dialog.open) return;
    cancelSlide();
    applyZoom();
  };
  window.visualViewport?.addEventListener("resize", resize);
  window.addEventListener("resize", resize);
  return { render, close, immerse };
}
