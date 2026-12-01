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

// Local photos have compressed WebP copies in images/opt (full) and
// images/opt/thumb (cards), named "<original file name>.webp". Photos added
// later without a copy fall back to the original via data-fallback (see the
// error listener below).
function getOptimizedUrl(src, size) {
  const original = getOriginalUrl(src);
  const match = original && original.match(/^images\/([^/]+\.(?:jpe?g|png))$/i);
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

async function loadProducts() {
  try {
    const res = await fetch(SHEET_CSV_URL + "&t=" + Date.now());
    const data = await res.text();
    const rows = parseCSV(data);
    window.PRODUCTS = rows.map(normalizeProduct);
  } catch (err) {
    console.error("CSV load error:", err);
    window.PRODUCTS = [];
  }
  window.PRODUCT_GROUPS = buildProductGroups(window.PRODUCTS);
}

window.PRODUCTS_READY = loadProducts();
