/**
 * Delivers converted lessons from R2 (Cloudflare Worker). See README.md.
 *
 * Address: /<token>/<media id>/<file>. The token is `<expiry>.<signature>`, made by the API in
 * apps/api/src/media/media-token.ts: change both together. apps/api/src/media/media-token.spec.ts
 * checks that they agree.
 */
const PATH =
  /^\/(\d{10})\.([\w-]{43})\/([0-9a-f-]{36})\/([a-z0-9-]+\.(?:m3u8|mp4|m4s))$/;
// The link is the permission, so any page or app may play it. No cookies are used.
const CORS = { "Access-Control-Allow-Origin": "*" };

export default {
  async fetch(request, env, context) {
    if (request.method === "OPTIONS")
      return new Response(null, {
        headers: { ...CORS, "Access-Control-Allow-Methods": "GET, HEAD", "Access-Control-Max-Age": "86400" },
      });
    if (request.method !== "GET" && request.method !== "HEAD") return refuse(405);
    const url = new URL(request.url);
    const [, expires, signature, mediaId, file] = PATH.exec(url.pathname) ?? [];
    if (!file) return refuse(404);
    if (Number(expires) <= Date.now() / 1000 || !(await signed(env, mediaId, expires, signature)))
      return refuse(403);

    // The cached copy has no token in its address, so every student shares it.
    const cacheKey = new Request(`${url.origin}/${mediaId}/${file}`);
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;
    const object = await env.LESSONS.get(`${mediaId}/${file}`);
    if (!object) return refuse(404);
    const headers = new Headers(CORS);
    object.writeHttpMetadata(headers);
    headers.set("ETag", object.httpEtag);
    headers.set("Content-Length", String(object.size));
    const response = new Response(object.body, { headers });
    context.waitUntil(caches.default.put(cacheKey, response.clone()));
    return response;
  },
};

const refuse = (status) => new Response(null, { status, headers: { ...CORS, "Cache-Control": "no-store" } });

async function signed(env, mediaId, expires, signature) {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    text.encode(env.MEDIA_TOKEN_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const bytes = Uint8Array.from(atob(signature.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  return crypto.subtle.verify("HMAC", key, bytes, text.encode(`${mediaId}.${expires}`));
}
