// A failed CDN must not trap a card in a retry loop, or stay blacklisted forever.
const failed = new Map();
const fallback = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#17181c"/><text x="320" y="185" text-anchor="middle" fill="#adadb5" font-family="sans-serif" font-size="21">Image unavailable</text></svg>'
);

function available(url) {
  return url && (!failed.has(url) || failed.get(url) < Date.now());
}

export function preview(img, urls, priority = "auto") {
  const sources = [...new Set(urls)].filter(available);
  img.loading = priority === "auto" ? "lazy" : "eager";
  img.fetchPriority = priority;
  img.classList.remove("missing");
  const next = () => {
    const source = sources.shift();
    if (!source) {
      img.onerror = null;
      img.classList.add("missing");
      img.src = fallback;
      return;
    }
    img.onerror = () => {
      failed.set(source, Date.now() + 60000);
      next();
    };
    img.src = source;
  };
  next();
}

// Decode off screen. Only a still-current request may replace the active frame.
// Reusing the decoded element avoids another network request or an empty frame.
export async function upgrade(img, skin, signal, status, onSwap) {
  for (const url of new Set(skin.highResImageCandidates || [])) {
    if (signal.aborted) return;
    if (!available(url)) continue;
    if (img.complete && img.naturalWidth && img.src === url) {
      status.dataset.hdState = "ready";
      return;
    }
    const candidate = new Image();
    candidate.decoding = "async";
    candidate.fetchPriority = "high";
    const cancel = () => candidate.removeAttribute("src");
    signal.addEventListener("abort", cancel, { once: true });
    try {
      candidate.src = url;
      await candidate.decode();
    } catch {
      if (signal.aborted) return;
      failed.set(url, Date.now() + 60000);
      continue;
    } finally {
      signal.removeEventListener("abort", cancel);
    }
    if (signal.aborted) return;
    if (img.complete && img.naturalWidth && !img.classList.contains("missing")
      && img.naturalWidth * img.naturalHeight >= candidate.naturalWidth * candidate.naturalHeight) {
      status.dataset.hdState = "ready";
      return;
    }
    candidate.id = img.id;
    candidate.alt = img.alt;
    candidate.draggable = false;
    img.onerror = null;
    img.replaceWith(candidate);
    onSwap(candidate);
    status.dataset.hdState = "ready";
    return;
  }
  if (!signal.aborted) status.dataset.hdState = "unavailable";
}
