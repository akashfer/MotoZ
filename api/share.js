// Serves /p/<id> share links (see vercel.json). WhatsApp and Facebook don't run
// the site's JavaScript, so this returns the product's own title, price and
// photo as preview tags, then sends real visitors on to product.html.

// Keep in sync with SHEET_CSV_URL in js/products.js.
const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSSz-oWF0jOFFWhMFm5TFmxGdXarww3evJeYjz6oz2ojDRxLCLggivu-bU4xYa5q4YBNEbef1S_png0/pub?gid=1474441439&single=true&output=csv";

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
  return rows.map((cols) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = (cols[i] || "").trim();
    });
    return obj;
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[ch]);
}

function parsePrice(value) {
  const digits = String(value || "").replace(/,/g, "").match(/[\d.]+/g);
  return digits ? Number(digits.join("")) || 0 : 0;
}

function formatLkr(value) {
  return `${value.toLocaleString("en-LK")} LKR`;
}

// "images\foo bar.png | images\x.jpg" -> "/images/og/foo%20bar.png.jpg"
function previewImagePath(imageField) {
  const first = (imageField || "").split("|")[0].trim().replace(/\\/g, "/");
  const match = first.match(/^images\/([^/]+\.(?:jpe?g|png))$/i);
  if (!match) return "/images/og-image.jpg";
  return `/images/og/${encodeURIComponent(match[1])}.jpg`;
}

function buildPreview(row, origin, productUrl) {
  const groupName = row.group || row.title || "MotoZ product";
  const title = `${groupName}${row.color ? ` - ${row.color}` : ""} | MotoZ`;
  const price = parsePrice(row.price);
  const oldPrice = parsePrice(row.old_price);
  const inStock = (row.in_stock || "yes").toLowerCase() === "yes";

  const parts = [formatLkr(price)];
  if (oldPrice > price) {
    parts[0] += ` (was ${formatLkr(oldPrice)}, -${Math.round(((oldPrice - price) / oldPrice) * 100)}%)`;
  }
  parts.push(inStock ? "In stock" : "Currently out of stock");
  if (row.fits) parts.push(`Fits: ${row.fits.split(/[|;,]/).map((f) => f.trim()).filter(Boolean).join(", ")}`);
  parts.push("Order on WhatsApp with island-wide delivery.");

  return {
    title,
    description: parts.join(" · "),
    image: `${origin}${previewImagePath(row.image || row.images)}`,
    url: productUrl,
  };
}

function renderPage(preview, redirectTo) {
  const p = {
    title: escapeHtml(preview.title),
    description: escapeHtml(preview.description),
    image: escapeHtml(preview.image),
    url: escapeHtml(preview.url),
    redirect: escapeHtml(redirectTo),
  };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${p.title}</title>
<meta name="description" content="${p.description}" />
<meta property="og:type" content="product" />
<meta property="og:site_name" content="MotoZ" />
<meta property="og:title" content="${p.title}" />
<meta property="og:description" content="${p.description}" />
<meta property="og:image" content="${p.image}" />
<meta property="og:image:width" content="600" />
<meta property="og:image:height" content="600" />
<meta property="og:url" content="${p.url}" />
<meta name="twitter:card" content="summary" />
<meta http-equiv="refresh" content="0; url=${p.redirect}" />
<link rel="canonical" href="${p.url}" />
</head>
<body style="background:#0b0b0c;color:#f4f4f5;font-family:sans-serif">
<p>Opening <a href="${p.redirect}" style="color:#ffc83d">${p.title}</a>...</p>
<script>location.replace(${JSON.stringify(redirectTo)});</script>
</body>
</html>`;
}

module.exports = async function handler(req, res) {
  const id = String((req.query && req.query.id) || "").trim();
  const host = req.headers["x-forwarded-host"] || req.headers.host || "motoz.store";
  const origin = `https://${host}`;
  const redirectTo = id ? `/product.html?id=${encodeURIComponent(id)}` : "/";
  const productUrl = `${origin}/p/${encodeURIComponent(id)}`;

  let preview = {
    title: "MotoZ | Dirt Bike Parts & Accessories",
    description: "Handguards, brake hoses, fork protectors and more. Order on WhatsApp with island-wide delivery.",
    image: `${origin}/images/og-image.jpg`,
    url: productUrl,
  };

  try {
    const response = await fetch(SHEET_CSV_URL);
    if (response.ok) {
      const row = parseCSV(await response.text()).find((item) => item.id === id);
      if (row) preview = buildPreview(row, origin, productUrl);
    }
  } catch (err) {
    // Sheet unreachable - fall back to the generic MotoZ preview.
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
  res.status(200).send(renderPage(preview, redirectTo));
};
