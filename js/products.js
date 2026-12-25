const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSSz-oWF0jOFFWhMFm5TFmxGdXarww3evJeYjz6oz2ojDRxLCLggivu-bU4xYa5q4YBNEbef1S_png0/pub?gid=1474441439&single=true&output=csv";

window.PRODUCTS = [];
window.PRODUCT_GROUPS = [];
window.PRODUCTS_READY = null;

// Sheet paths look like "images\foo bar.jpg"; normalise to "images/foo bar.jpg".
function getOriginalUrl(src) {
  if (!src) return src;
  return src.trim().replace(/\\/g, "/").replace(/^\.\//, "");
}

// Local photos (images/<category>/<file>) have compressed WebP copies in
// images/opt (full) and images/opt/thumb (cards), named "<file>.webp". Photos added
// later without a copy fall back to the original via data-fallback (see the
// error listener below).
function getOptimizedUrl(src, size) {
  const original = getOriginalUrl(src);
  const match = original && original.match(/^images\/(?:[^/]+\/)?([^/]+\.(?:jpe?g|png))$/i);
  if (!match) return original;
  return size === "thumb"
    ? `images/opt/thumb/${match[1]}.webp`
    : `images/opt/${match[1]}.webp`;
}

function getThumbnailUrl(src) {
  if (!src) return src;

  const driveMatch = src.match(/(?:\/file\/d\/|id=)([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w400`;
  }

  return getOptimizedUrl(src, "thumb");
}

function getFullImageUrl(src) {
  if (!src) return src;

  const driveMatch = src.match(/(?:\/file\/d\/|id=)([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    return `https://drive.google.com/uc?export=view&id=${driveMatch[1]}`;
  }

  return getOptimizedUrl(src, "full");
}

// Points an <img> at the optimized photo, remembering the original for
// fallback and the full-size version for the lightbox.
function setProductImage(img, src, size = "thumb") {
  img.classList.add("is-loading");
  img.dataset.fallback = getOriginalUrl(src);
  img.dataset.fullsrc = getFullImageUrl(src);
  img.dataset.fullfallback = getOriginalUrl(src);
  img.src = size === "thumb" ? getThumbnailUrl(src) : getFullImageUrl(src);
}

document.addEventListener("load", event => {
  if (event.target.tagName === "IMG") event.target.classList.remove("is-loading");
}, true);

document.addEventListener("error", event => {
  const img = event.target;
  if (img.tagName !== "IMG" || !img.dataset.fallback) return;
  const fallback = new URL(img.dataset.fallback, location.href).href;
  if (img.src !== fallback) img.src = img.dataset.fallback;
  else img.classList.remove("is-loading");
}, true);

// Handles quoted cells, so commas and quotes inside a cell stay in that cell.
function parseCSV(csv) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (quoted) {
      if (ch === "\"" && csv[i + 1] === "\"") {
        cell += "\"";
        i++;
      } else if (ch === "\"") {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === "\"") {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && csv[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  const headers = (rows.shift() || []).map((h) => h.trim().toLowerCase());
  return rows
    .filter((cols) => cols.some((col) => col.trim()))
    .map((cols) => {
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = (cols[i] || "").trim();
      });
      return obj;
    });
}

function normalizeProduct(row) {
  const parsePrice = (value) => {
    if (!value) return 0;
    const cleaned = String(value)
      .replace(/,/g, "")
      .match(/[\d.]+/g);
    if (!cleaned) return 0;
    return Number(cleaned.join("")) || 0;
  };

  const imageField = row.images || row.image || "";
  const images = imageField
    ? imageField
        .split("|")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

  return {
    id: Number(row.id) || row.id,
    name: row.title || row.name || "Unnamed Product",
    price: parsePrice(row.price),
    category: row.category || "",
    description: row.description || "",
    in_stock: (row.in_stock || "yes").toLowerCase() === "yes",
    images: images.length ? images : ["logo.png"],
    group: (row.group || "").trim(),
    color: (row.color || "").trim(),
    oldPrice: parsePrice(row.old_price),
    fits: (row.fits || "")
      .split(/[|;,]/)
      .map((item) => item.trim())
      .filter(Boolean),
  };
}

function isUniversalFit(bike) {
  return /^(universal|all bikes?)$/i.test(bike);
}

// A bike filter of "" means no filter. Universal parts fit every bike.
function groupFitsBike(group, bike) {
  if (!bike) return true;
  const wanted = bike.toLowerCase();
  return group.fits.some((fit) => isUniversalFit(fit) || fit.toLowerCase() === wanted);
}

function getSaleInfo(variant) {
  if (!variant.oldPrice || variant.oldPrice <= variant.price) return null;
  return {
    oldPrice: variant.oldPrice,
    percent: Math.round(((variant.oldPrice - variant.price) / variant.oldPrice) * 100),
  };
}

// Rows sharing the same "group" value become one item whose variants are the
// individual colors. Rows without a group stay as single-variant items.
function buildProductGroups(products) {
  const groups = [];
  const byKey = new Map();

  products.forEach((product, index) => {
    const key = product.group ? product.group.toLowerCase() : `row:${index}`;
    let group = byKey.get(key);
    if (!group) {
      group = {
        name: product.group || product.name,
        category: product.category,
        variants: [],
      };
      byKey.set(key, group);
      groups.push(group);
    }
    group.variants.push(product);
  });

  // Variants usually share fitment; merge them so the group lists every bike.
  groups.forEach((group) => {
    const seen = new Map();
    group.variants.forEach((variant) => {
      variant.fits.forEach((fit) => {
        if (!seen.has(fit.toLowerCase())) seen.set(fit.toLowerCase(), fit);
      });
    });
    group.fits = Array.from(seen.values());
    group.onSale = group.variants.some((variant) => getSaleInfo(variant));
  });

  return groups;
}

function findGroupByProductId(productId) {
  for (const group of window.PRODUCT_GROUPS) {
    const index = group.variants.findIndex(
      (variant) => String(variant.id) === String(productId)
    );
    if (index !== -1) return { group, index };
  }
  return null;
}

// The last good sheet download is kept on this device so pages open instantly.
// A copy younger than CACHE_FRESH_MS is used straight away (Google's published
// CSV only updates every few minutes anyway) and refreshed in the background.
// An older copy is only used if the sheet cannot be reached.
const PRODUCTS_CACHE_KEY = "motoz_products_cache";
const CACHE_FRESH_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;

window.PRODUCTS_ERROR = false;

function readProductsCache() {
  try {
    const cache = JSON.parse(localStorage.getItem(PRODUCTS_CACHE_KEY) || "null");
    return cache && typeof cache.csv === "string" ? cache : null;
  } catch (err) {
    return null;
  }
}

function writeProductsCache(csv) {
  try {
    localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify({ time: Date.now(), csv }));
  } catch (err) {
    // Storage full or blocked - pages just load from the sheet each time.
  }
}

function productsFromCsv(csv) {
  return parseCSV(csv).map(normalizeProduct);
}

// Resolves with the sheet's CSV text, or throws if it can't be reached or
// doesn't look like the product sheet (e.g. a Google error page).
async function fetchSheetCsv() {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;
  try {
    const res = await fetch(SHEET_CSV_URL + "&t=" + Date.now(), controller ? { signal: controller.signal } : {});
    if (!res.ok) throw new Error(`Sheet returned ${res.status}`);
    const csv = await res.text();
    if (!productsFromCsv(csv).length) throw new Error("Sheet has no products");
    return csv;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function setProducts(csv) {
  window.PRODUCTS = productsFromCsv(csv);
  window.PRODUCT_GROUPS = buildProductGroups(window.PRODUCTS);
}

async function loadProducts() {
  const cache = readProductsCache();

  if (cache && Date.now() - cache.time < CACHE_FRESH_MS) {
    setProducts(cache.csv);
    fetchSheetCsv().then(writeProductsCache).catch(() => {});
    return;
  }

  try {
    let csv;
    try {
      csv = await fetchSheetCsv();
    } catch (err) {
      csv = await fetchSheetCsv(); // one retry for flaky mobile connections
    }
    writeProductsCache(csv);
    setProducts(csv);
  } catch (err) {
    console.error("CSV load error:", err);
    if (cache) {
      setProducts(cache.csv);
    } else {
      window.PRODUCTS = [];
      window.PRODUCT_GROUPS = [];
      window.PRODUCTS_ERROR = true;
    }
  }
}

// Shown in place of products when the sheet couldn't be loaded, so visitors
// don't think the shop is empty.
function renderProductsLoadError(container) {
  container.innerHTML = `
    <div class="empty-state products__empty">
      <p>We couldn't load our products. Please check your connection and try again.</p>
      <div class="empty-state__actions">
        <button type="button" class="btn" data-retry>Try again</button>
        <a class="btn btn--ghost" href="https://wa.me/94764474693" target="_blank" rel="noopener" data-whatsapp>Ask on WhatsApp</a>
      </div>
    </div>
  `;
  container.querySelector("[data-retry]").addEventListener("click", () => location.reload());
}

window.PRODUCTS_READY = loadProducts();
