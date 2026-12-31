// Cloudflare Worker for motoz.zentalogic.com. Static files come from dist/
// (see wrangler.jsonc); only the two routes from vercel.json reach this code.
import share from "../api/share.js";
import sitemap from "../api/sitemap.js";
import { runVercelHandler } from "./vercel-adapter.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    const shareMatch = pathname.match(/^\/p\/([^/]+)$/);
    if (shareMatch) {
      return runVercelHandler(share, request, { id: decodeURIComponent(shareMatch[1]) });
    }
    if (pathname === "/sitemap.xml") {
      return runVercelHandler(sitemap, request, {});
    }
    return env.ASSETS.fetch(request);
  },
};
