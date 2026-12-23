# 0012. Photos are prepared by the API at once, without the queue

- **Date:** 2026-12-23
- **Status:** Accepted. Changes one consequence of [ADR 0008](0008-media-storage-and-streaming.md): photos no longer need the queue and worker.

## Context
Teachers upload a profile photo (E02). It must be checked, cleaned of hidden details and made small. ADR 0008 planned to do this in the conversion worker, which is built for lessons in E03.

## Decision
- The browser uploads the photo straight to storage. It then tells the API, which makes the three small copies with `sharp` in the same request and deletes the original.
- Accepted: JPG, PNG and WebP, up to 10 MB and 100 megapixels. At most 20 upload links an hour for each teacher.
- HEIC is not accepted. The upload box asks for the other types, for which iPhones normally convert the photo themselves.

## Alternatives
- **In the queue, by the worker:** the teacher would wait for a result that arrives later, and the website and mobile app would need a "preparing" state, for a small amount of work.
- **Accept HEIC:** the ready-made `sharp` package cannot read iPhone HEIC photos. It needs our own build of the image library.
- **Cloudflare Images:** another paid service, and not available in development.

## Consequences
- The teacher sees the new photo, or a clear reason, straight away.
- Preparing a large photo uses the API server's processor and memory for a moment. If photos slow the API down, move `PhotosService.publish` into the worker.
- A photo that is uploaded but never confirmed stays in the private `originals` area. In R2 a bucket rule deletes `incoming/` after one day.
- iPhone conversion has not been tested on a real phone yet.
