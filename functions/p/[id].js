// /p/<id> share links on Cloudflare Pages - same as the vercel.json rewrite.
import handler from "../../api/share.js";
import { runVercelHandler } from "../_vercel.js";

export function onRequest({ request, params }) {
  return runVercelHandler(handler, request, { id: params.id });
}
