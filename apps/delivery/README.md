# Lesson delivery

A small [Cloudflare Worker](https://developers.cloudflare.com/workers/) that sends lesson pieces to students in production. It checks the expiring link on every request, then answers from Cloudflare's cache or from the `lessons` bucket. Design: [Media and performance, section 5](../../docs/architecture/media-and-performance.md).

In development it isn't used: the API does the same job (`apps/api/src/media/media.controller.ts`).

**Not deployed yet.** To deploy, sign in to Cloudflare, put the media domain and bucket name in `wrangler.toml`, then from this folder:

```bash
npx wrangler secret put MEDIA_TOKEN_KEY   # the same value as the API's MEDIA_TOKEN_KEY
npx wrangler deploy
```

Then set the API's `MEDIA_BASE_URL` to the media domain.
