// /sitemap.xml on Cloudflare Pages - same as the vercel.json rewrite.
import handler from "../api/sitemap.js";
import { runVercelHandler } from "./_vercel.js";

export function onRequest({ request }) {
  return runVercelHandler(handler, request, {});
}
