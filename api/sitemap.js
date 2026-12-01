// Serves /sitemap.xml (see vercel.json): the home page plus one URL per product,
// built from the sheet so new products are listed without a deploy.

const { escapeHtml, fetchRows, canonicalRowId } = require("./_sheet");

module.exports = async function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "motoz.store";
  const origin = `https://${host}`;
  const urls = [`${origin}/`];

  try {
    const rows = await fetchRows();
    const seen = new Set();
    rows.forEach((row) => {
      if (!row.id) return;
      const id = canonicalRowId(rows, row);
      if (seen.has(id)) return;
      seen.add(id);
      urls.push(`${origin}/product.html?id=${encodeURIComponent(id)}`);
    });
  } catch (err) {
    // Sheet unreachable - still return the home page.
  }

  const body = urls
    .map((url) => `  <url><loc>${escapeHtml(url)}</loc></url>`)
    .join("\n");

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
  );
};
