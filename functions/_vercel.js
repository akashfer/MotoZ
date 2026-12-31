// Cloudflare Pages copy of the site (motoz.zentalogic.com) runs the same
// api/ handlers that Vercel runs for motoz.store. This turns a Vercel-style
// handler(req, res) call into a Cloudflare Response.

export async function runVercelHandler(handler, request, query) {
  const headers = Object.fromEntries(request.headers);
  let status = 200;
  let body = "";
  const outHeaders = new Headers();

  const res = {
    setHeader(name, value) { outHeaders.set(name, value); return res; },
    status(code) { status = code; return res; },
    send(text) { body = text; return res; },
  };

  await handler({ query, headers }, res);
  return new Response(body, { status, headers: outHeaders });
}
