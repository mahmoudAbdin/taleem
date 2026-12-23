# 0016. Teacher approval: ID documents, sample lessons and decisions

- **Date:** 2026-12-23
- **Status:** Accepted (the deletion periods wait for legal advice)

## Context
Students may only see teachers the Taleem team has checked (INV-10). Until now a development command approved teachers, with no ID check, no sample, no record of who decided and no message to the teacher (E06). The [media design](../architecture/media-and-performance.md#id-documents) already set the rules for ID files; this records the choices made to build the review.

## Decision
- **The sample lesson is one of the teacher's own ready lessons**, chosen before sending the page (founder's choice). It plays with the existing link and player, which already open any lesson to admins. Choosing it publishes nothing.
- **ID documents are kept as sent**, in their own private storage area (`identity`, the `R2_BUCKET_IDENTITY` bucket). The type comes from the file's first bytes: JPG, PNG, HEIC or PDF, up to 10 MB. Pictures are not converted, because the image library cannot read HEIC and a PDF is not a picture. The upload goes to `incoming/` and moves under the profile once checked; unused uploads are deleted after a day.
- **Admins open an ID with a 5-minute signed link.** On R2 it is signed by R2. In development, a separate route (`/api/v1/identity-files`) checks the signature: never the route that serves public pictures. Each request for a link writes an `admin_audit` row before the link is given.
- **A decision is applied only while the page is `pending`**, in one transaction with its `admin_audit` row. The second decision gets `409 not_pending`. The profile keeps who decided (`reviewed_by`) and when.
- **The teacher is emailed** in their language: approval, or rejection with the admin's reason and a link to their page (founder's choice). The ID is never in an email.
- **Deletion, every night:** 30 days after the decision on the file, and 90 days after an upload that was never sent (founder's choice, pending legal advice). Never while the page waits for a decision. The result, the date and the admin stay.
- **The ID and the sample are fixed once sent**, until the decision.
- The development command `teacher:review` is removed.

## Alternatives
- **A separate sample upload:** a second upload pipeline, and a lesson nobody else would see. The teacher's own lessons are what students will get.
- **Converting IDs to clean pictures, as photos are:** HEIC can't be read, and the file must stay unchanged as proof.
- **Serving IDs through the API in production:** it would carry the file through our servers and logs. A signed R2 link keeps it out of both.
- **Recording only decisions, not views:** an ID is the most sensitive file we hold; who looked at it matters as much.

## Consequences
- Before release, the identity bucket needs CORS for `PUT` from the website, a rule that deletes `incoming/` after one day, and no public address. The media worker's key must not include it.
- A teacher who deletes the sample lesson while waiting leaves the admin with no sample; the admin can reject with that reason.
- An admin can still open an approved teacher's ID until it is deleted, and each opening is recorded.
