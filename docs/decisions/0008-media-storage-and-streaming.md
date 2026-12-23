# 0008. Media storage, processing and streaming

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
Taleem streams video and audio lessons to many students on weak, expensive internet, and is built by one developer. PRD OQ-4 asks where lessons are stored and streamed. Full design: [Media and performance](../architecture/media-and-performance.md).

## Decision
- Upload straight from the browser to Cloudflare R2, in parts that can resume.
- Convert each lesson with our own FFmpeg worker into HLS: audio only at 32 kbps, and video at 240p, 360p and 480p.
- Deliver through a Cloudflare Worker that checks a signed link, valid for 2 hours.
- Keep photos and ID documents in R2 too, in separate buckets. ID documents are private: admins open them through 5-minute links, and every view is recorded.
- Make storage configurable: `STORAGE_DRIVER=local` keeps files in a folder on the app server for development, `r2` is the only choice allowed in production. Both go through `@nestjs/storage`.

## Alternatives
- **Cloudflare Stream:** least work, but about $12,600 a month at 10,000 students against about $92.
- **Bunny Stream:** little work, but about $3,758 a month, and its lowest documented quality uses 313 MB an hour with no documented audio-only version.
- **Our conversion with Bunny CDN:** about $663 a month; kept as the fallback.
- **Streaming through our API:** rejected; lesson traffic would slow the whole application.

## Consequences
- We build and run a conversion worker and a queue.
- Data use per lesson is ours to control, which matters most to students in Sudan.
- Standard S3 storage and HLS files keep a change of provider possible.
- Development needs no Cloudflare account. Uploading in parts, the Worker and the CDN can only be tested on R2 test buckets.
- Photos need the queue and worker already in E02. (Changed by [ADR 0012](0012-photos-in-the-api.md): the API prepares photos itself.)
- How long ID documents are kept is still to be confirmed (proposed: 30 days after the decision).
- Before E03: legal advice on sanctions, written confirmation from Cloudflare, and a test from phones in Sudan.
