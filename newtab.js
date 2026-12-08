import { SITES } from "./sites.js";

const STORAGE_KEY = "customSites";
const DEFAULT_GLOW = "167, 139, 250";
const SVG_NS = "http://www.w3.org/2000/svg";

const gridEl = document.getElementById("grid");
const emptyHintEl = document.getElementById("empty-hint");
const modalBackdrop = document.getElementById("modal-backdrop");
const closeModalBtn = document.getElementById("close-modal-btn");
const addForm = document.getElementById("add-site-form");
const titleInput = document.getElementById("site-title");
const urlInput = document.getElementById("site-url");
const colorInput = document.getElementById("site-color");
const autoColorInput = document.getElementById("auto-color");
const submitSiteBtn = document.getElementById("submit-site-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const siteListEl = document.getElementById("site-list");
const importTopSitesBtn = document.getElementById("import-topsites-btn");
const resetBtn = document.getElementById("reset-btn");

const sampleCanvas = document.createElement("canvas");
sampleCanvas.width = 32;
sampleCanvas.height = 32;
const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

let currentSites = [];
let editingIndex = null;
let dragSource = null; // { kind: "grid" | "list", index: number }

function normalizeUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeHexColor(hex) {
  if (typeof hex !== "string") return null;
  let clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    clean = clean.split("").map((c) => c + c).join("");
  }
  return /^[0-9a-fA-F]{6}$/.test(clean) ? `#${clean.toLowerCase()}` : null;
}

function hexToRgb(hex) {
  const full = normalizeHexColor(hex);
  if (!full) return null;
  const num = parseInt(full.slice(1), 16);
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

function getFaviconUrl(site) {
  if (site.icon) return site.icon;
  if (typeof chrome !== "undefined" && chrome.runtime?.getURL) {
    return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(site.url)}&size=64`);
  }
  return "";
}

function makeMonogramSvg(title) {
  const letter = (String(title || "?").trim()[0] || "?").toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1e1635"/><text x="32" y="42" text-anchor="middle" font-family="system-ui,sans-serif" font-size="30" font-weight="600" fill="#e2ddf7">${letter.replace(/[<>&"]/g, "")}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makeSvgIcon(viewBox, draw) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  draw(svg);
  return svg;
}

function extractGlowRgb(img) {
  try {
    sampleCtx.clearRect(0, 0, 32, 32);
    sampleCtx.drawImage(img, 0, 0, 32, 32);
    const { data } = sampleCtx.getImageData(0, 0, 32, 32);

    const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
    let grayWeight = 0;
    let grayLumSum = 0;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      const val = max / 255;
      const sat = max === 0 ? 0 : delta / max;

      if (sat > 0.2 && val > 0.2) {
        let hue = 0;
        if (delta > 0) {
          if (max === r) hue = ((g - b) / delta + (g < b ? 6 : 0)) * 60;
          else if (max === g) hue = ((b - r) / delta + 2) * 60;
          else hue = ((r - g) / delta + 4) * 60;
        }
        const bin = Math.floor((hue % 360) / 30);
        const weight = sat * (0.4 + val) * (a / 255);
        bins[bin].w += weight;
        bins[bin].r += r * weight;
        bins[bin].g += g * weight;
        bins[bin].b += b * weight;
      } else {
        const w = a / 255;
        grayWeight += w;
        grayLumSum += val * w;
      }
    }

    let best = null;
    for (const bin of bins) {
      if (bin.w > 0 && (!best || bin.w > best.w)) best = bin;
    }

    if (best) {
      let r = best.r / best.w;
      let g = best.g / best.w;
      let b = best.b / best.w;
      const peak = Math.max(r, g, b);
      if (peak > 0 && peak < 185) {
        const boost = 185 / peak;
        r = Math.min(255, r * boost);
        g = Math.min(255, g * boost);
        b = Math.min(255, b * boost);
      }
      return `${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;
    }

    if (grayWeight > 0) {
      const avgLum = grayLumSum / grayWeight;
      return avgLum > 0.5 ? "226, 232, 240" : "196, 181, 253";
    }
  } catch {
    return DEFAULT_GLOW;
  }
  return DEFAULT_GLOW;
}

function clearDropMarkers(container) {
  for (const el of container.querySelectorAll(".is-dragging, .drop-before, .drop-after")) {
    el.classList.remove("is-dragging", "drop-before", "drop-after");
  }
}

async function reorderSite(fromIndex, targetIndex, insertAfter) {
  let toIndex = insertAfter ? targetIndex + 1 : targetIndex;
  if (fromIndex < toIndex) toIndex -= 1;
  if (fromIndex === toIndex || toIndex < 0 || toIndex >= currentSites.length) return;

  const [moved] = currentSites.splice(fromIndex, 1);
  currentSites.splice(toIndex, 0, moved);

  if (editingIndex !== null) {
    if (editingIndex === fromIndex) {
      editingIndex = toIndex;
    } else if (fromIndex < editingIndex && editingIndex <= toIndex) {
      editingIndex -= 1;
    } else if (toIndex <= editingIndex && editingIndex < fromIndex) {
      editingIndex += 1;
    }
  }

  await saveCustomSites(currentSites);
  renderGrid(currentSites);
  renderModalList();
}

function createAddCard() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "card card-add";
  btn.title = "Add or manage sites";
  btn.setAttribute("aria-label", "Add or manage favorite sites");

  const svg = makeSvgIcon("0 0 24 24", (el) => {
    const v = document.createElementNS(SVG_NS, "line");
    v.setAttribute("x1", "12");
    v.setAttribute("y1", "5");
    v.setAttribute("x2", "12");
    v.setAttribute("y2", "19");

    const h = document.createElementNS(SVG_NS, "line");
    h.setAttribute("x1", "5");
    h.setAttribute("y1", "12");
    h.setAttribute("x2", "19");
    h.setAttribute("y2", "12");

    el.append(v, h);
  });
  svg.setAttribute("class", "card-add-icon");

  btn.appendChild(svg);
  btn.addEventListener("click", openModal);
  return btn;
}

function renderGrid(sites) {
  gridEl.replaceChildren();
  emptyHintEl.hidden = true;

  sites.forEach((site, index) => {
    const safeUrl = normalizeUrl(site.url);
    if (!safeUrl) return;

    const title = String(site.title || new URL(safeUrl).hostname);
    const card = document.createElement("a");
    card.className = "card";
    card.href = safeUrl;
    card.title = title;
    card.draggable = true;
    card.setAttribute("aria-label", title);

    const customGlow = hexToRgb(site.color);
    if (customGlow) {
      card.style.setProperty("--glow-rgb", customGlow);
    }

    const img = document.createElement("img");
    img.className = "card-icon";
    img.alt = "";
    img.draggable = false;
    img.src = getFaviconUrl({ ...site, url: safeUrl });

    img.addEventListener("load", () => {
      if (!customGlow) {
        card.style.setProperty("--glow-rgb", extractGlowRgb(img));
      }
    });

    img.addEventListener("error", () => {
      if (!img.dataset.fallback) {
        img.dataset.fallback = "1";
        img.src = makeMonogramSvg(title);
      }
    });

    card.addEventListener("dragstart", (e) => {
      dragSource = { kind: "grid", index };
      card.classList.add("is-dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(index));
    });

    card.addEventListener("dragover", (e) => {
      if (!dragSource || dragSource.kind !== "grid" || dragSource.index === index) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      clearDropMarkers(gridEl);
      const rect = card.getBoundingClientRect();
      const insertAfter = e.clientX >= rect.left + rect.width / 2;
      card.classList.add(insertAfter ? "drop-after" : "drop-before");
    });

    card.addEventListener("dragleave", () => {
      card.classList.remove("drop-before", "drop-after");
    });

    card.addEventListener("drop", async (e) => {
      if (!dragSource || dragSource.kind !== "grid") return;
      e.preventDefault();
      const fromIndex = dragSource.index;
      const rect = card.getBoundingClientRect();
      const insertAfter = e.clientX >= rect.left + rect.width / 2;
      dragSource = null;
      clearDropMarkers(gridEl);
      await reorderSite(fromIndex, index, insertAfter);
    });

    card.addEventListener("dragend", () => {
      dragSource = null;
      clearDropMarkers(gridEl);
    });

    card.appendChild(img);
    gridEl.appendChild(card);
  });

  gridEl.appendChild(createAddCard());
}

function renderModalList() {
  siteListEl.replaceChildren();

  currentSites.forEach((site, index) => {
    const li = document.createElement("li");
    li.className = "site-row";
    if (editingIndex === index) li.classList.add("is-editing");
    li.draggable = true;

    const info = document.createElement("div");
    info.className = "site-row-info";

    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.title = "Drag to reorder";
    handle.appendChild(
      makeSvgIcon("0 0 24 24", (el) => {
        el.setAttribute("width", "14");
        el.setAttribute("height", "14");
        el.setAttribute("fill", "currentColor");
        el.setAttribute("stroke", "none");
        for (const [cx, cy] of [
          [9, 5],
          [15, 5],
          [9, 12],
          [15, 12],
          [9, 19],
          [15, 19],
        ]) {
          const dot = document.createElementNS(SVG_NS, "circle");
          dot.setAttribute("cx", String(cx));
          dot.setAttribute("cy", String(cy));
          dot.setAttribute("r", "1.6");
          el.appendChild(dot);
        }
      })
    );

    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    img.src = getFaviconUrl(site);
    img.addEventListener("error", () => {
      if (!img.dataset.fallback) {
        img.dataset.fallback = "1";
        img.src = makeMonogramSvg(site.title);
      }
    });

    const text = document.createElement("div");
    text.className = "site-row-text";

    const titleSpan = document.createElement("span");
    titleSpan.className = "site-row-title";
    titleSpan.textContent = site.title || site.url;

    const urlSpan = document.createElement("span");
    urlSpan.className = "site-row-url";
    urlSpan.textContent = site.url;

    text.append(titleSpan, urlSpan);
    info.append(handle, img, text);

    const actions = document.createElement("div");
    actions.className = "site-row-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "edit-btn";
    editBtn.title = "Edit";
    editBtn.setAttribute("aria-label", `Edit ${site.title || site.url}`);
    editBtn.appendChild(
      makeSvgIcon("0 0 24 24", (el) => {
        el.setAttribute("width", "14");
        el.setAttribute("height", "14");
        const path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z");
        el.appendChild(path);
      })
    );
    editBtn.addEventListener("click", () => startEdit(index));

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-btn";
    removeBtn.title = "Remove";
    removeBtn.setAttribute("aria-label", `Remove ${site.title || site.url}`);
    removeBtn.textContent = "\u00d7";
    removeBtn.addEventListener("click", async () => {
      currentSites.splice(index, 1);
      if (editingIndex === index) {
        exitEditMode();
      } else if (editingIndex !== null && index < editingIndex) {
        editingIndex -= 1;
      }
      await saveCustomSites(currentSites);
      renderGrid(currentSites);
      renderModalList();
    });

    actions.append(editBtn, removeBtn);
    li.append(info, actions);

    li.addEventListener("dragstart", (e) => {
      if (e.target.closest("button")) {
        e.preventDefault();
        return;
      }
      dragSource = { kind: "list", index };
      li.classList.add("is-dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(index));
    });

    li.addEventListener("dragover", (e) => {
      if (!dragSource || dragSource.kind !== "list" || dragSource.index === index) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      clearDropMarkers(siteListEl);
      const rect = li.getBoundingClientRect();
      const insertAfter = e.clientY >= rect.top + rect.height / 2;
      li.classList.add(insertAfter ? "drop-after" : "drop-before");
    });

    li.addEventListener("dragleave", () => {
      li.classList.remove("drop-before", "drop-after");
    });

    li.addEventListener("drop", async (e) => {
      if (!dragSource || dragSource.kind !== "list") return;
      e.preventDefault();
      const fromIndex = dragSource.index;
      const rect = li.getBoundingClientRect();
      const insertAfter = e.clientY >= rect.top + rect.height / 2;
      dragSource = null;
      clearDropMarkers(siteListEl);
      await reorderSite(fromIndex, index, insertAfter);
    });

    li.addEventListener("dragend", () => {
      dragSource = null;
      clearDropMarkers(siteListEl);
    });

    siteListEl.appendChild(li);
  });
}

function startEdit(index) {
  const site = currentSites[index];
  if (!site) return;

  editingIndex = index;
  titleInput.value = site.title || "";
  urlInput.value = site.url || "";

  const hex = normalizeHexColor(site.color);
  if (hex) {
    autoColorInput.checked = false;
    colorInput.disabled = false;
    colorInput.value = hex;
  } else {
    autoColorInput.checked = true;
    colorInput.disabled = true;
    colorInput.value = "#a78bfa";
  }

  submitSiteBtn.textContent = "Save";
  cancelEditBtn.hidden = false;
  renderModalList();
  titleInput.focus();
  titleInput.select();
}

function exitEditMode() {
  editingIndex = null;
  addForm.reset();
  autoColorInput.checked = true;
  colorInput.disabled = true;
  colorInput.value = "#a78bfa";
  submitSiteBtn.textContent = "Add";
  cancelEditBtn.hidden = true;
}

async function getBrowserTopSites() {
  if (typeof chrome === "undefined" || !chrome.topSites?.get) return [];
  try {
    const list = await chrome.topSites.get();
    return (list || []).map((item) => ({
      title: item.title || item.url,
      url: item.url,
    }));
  } catch {
    return [];
  }
}

async function getStoredSites() {
  if (typeof chrome === "undefined" || !chrome.storage?.local) return null;
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return Array.isArray(data[STORAGE_KEY]) ? data[STORAGE_KEY] : null;
}

async function saveCustomSites(sites) {
  if (typeof chrome === "undefined" || !chrome.storage?.local) return;
  await chrome.storage.local.set({ [STORAGE_KEY]: sites });
}

async function loadInitialSites() {
  const stored = await getStoredSites();
  if (stored !== null) {
    currentSites = stored;
  } else if (SITES.length > 0) {
    currentSites = [...SITES];
  } else {
    currentSites = await getBrowserTopSites();
  }
  renderGrid(currentSites);
}

function openModal() {
  exitEditMode();
  renderModalList();
  modalBackdrop.hidden = false;
  titleInput.focus();
}

function closeModal() {
  exitEditMode();
  modalBackdrop.hidden = true;
}

closeModalBtn.addEventListener("click", closeModal);
cancelEditBtn.addEventListener("click", () => {
  exitEditMode();
  renderModalList();
  titleInput.focus();
});
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalBackdrop.hidden) closeModal();
});

colorInput.disabled = autoColorInput.checked;
autoColorInput.addEventListener("change", () => {
  colorInput.disabled = autoColorInput.checked;
});

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const url = normalizeUrl(urlInput.value);
  if (!url) {
    urlInput.focus();
    return;
  }
  const title = titleInput.value.trim() || new URL(url).hostname;
  const prev = editingIndex !== null ? currentSites[editingIndex] : null;
  const entry = { title, url };
  if (prev?.icon) {
    entry.icon = prev.icon;
  }
  if (!autoColorInput.checked) {
    entry.color = colorInput.value;
  }

  if (editingIndex !== null && prev) {
    currentSites[editingIndex] = entry;
  } else {
    currentSites.push(entry);
  }

  await saveCustomSites(currentSites);
  exitEditMode();
  renderGrid(currentSites);
  renderModalList();
  titleInput.focus();
});

importTopSitesBtn.addEventListener("click", async () => {
  const topSites = await getBrowserTopSites();
  const seen = new Set(currentSites.map((s) => normalizeUrl(s.url)));
  for (const item of topSites) {
    const normalized = normalizeUrl(item.url);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      currentSites.push({ title: item.title, url: normalized });
    }
  }
  await saveCustomSites(currentSites);
  renderGrid(currentSites);
  renderModalList();
});

resetBtn.addEventListener("click", async () => {
  exitEditMode();
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    await chrome.storage.local.remove(STORAGE_KEY);
  }
  await loadInitialSites();
  renderModalList();
});

loadInitialSites();
