// Vercel Web Analytics (enable it in the Vercel dashboard: Project > Analytics).
window.va = window.va || function () {
  (window.vaq = window.vaq || []).push(arguments);
};

// Record product views as /product/<id> so each product gets its own row in
// the dashboard, and drop other query strings.
window.va("beforeSend", event => {
  const url = new URL(event.url);
  const id = url.searchParams.get("id");
  if (url.pathname.endsWith("/product.html") && id) {
    url.pathname = `/product/${id}`;
  }
  url.search = "";
  return { ...event, url: url.toString() };
});
