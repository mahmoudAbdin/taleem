# Media and performance design

- **Date:** 2026-12-23
- **Status:** Approved by the founder on 2026-12-23 ([ADR 0008](../decisions/0008-media-storage-and-streaming.md))
- **Answers:** PRD open question OQ-4 (where lessons are stored and streamed, link expiry)

## 1. The short version

1. **Lesson files never pass through our API.** Teachers upload straight to file storage; students stream from a content delivery network (CDN), which keeps copies in cities near them.
2. **Every lesson is converted once** into four small versions, from audio only to clear video, by a background worker.
3. **Students stream in 10-second pieces** (HLS) and the player moves between qualities as the connection changes.
4. **Access is checked by our API**, which gives out a link that works for that lesson only and expires after 2 hours.
5. **Services:** Cloudflare R2 for storage and Cloudflare Workers for delivery, with our own FFmpeg worker. R2 does not charge for data sent to viewers, so cost grows slowly as students grow.

```mermaid
flowchart LR
  T[Teacher browser] -- "1. ask to upload" --> API[Taleem API]
  T -- "2. upload in parts" --> R2[(R2 storage)]
  API -- "3. add job" --> Q[[Queue]]
  Q --> W[FFmpeg worker]
  W -- "4. four versions" --> R2
  S[Student player] -- "5. ask to play" --> API
  API -- "6. signed link, 2 hours" --> S
  S -- "7. small pieces" --> CDN[CDN + link check]
  CDN --> R2
```

## 2. What we design for

| Fact | What it means for us |
|---|---|
| Mobile data is expensive and connections drop | Audio only is the first choice; every version is small; playback resumes |
| Mobile internet has been shut down during exams (four times, about three hours each, on 7–10 July 2025, for university exams) | Load a whole audio lesson early, so it keeps playing through a cut |
| No Cloudflare or Bunny location is listed inside Sudan. Cloudflare lists Cairo, Jeddah, Djibouti and Addis Ababa nearby | Expect delay on each request: fewer, larger pieces and few round trips |
| One developer | As few moving parts as possible |

## 3. Uploading (teachers)

1. The API checks the teacher, file type and size, then returns signed upload links.
2. The browser sends the file **in 10 MB parts, 3 at a time**, straight to storage.
3. A failed part is retried alone. If the browser closes, the upload continues from the last finished part when the teacher picks the same file again.
4. The API confirms the file is complete and adds a processing job. The lesson moves `uploading → processing → ready` or `failed`, as in the PRD.

| Limit | Proposed value |
|---|---|
| Video file | 5 GB |
| Audio file | 500 MB |
| Accepted | MP4, MOV, MKV, WebM, MP3, M4A, WAV |
| Unfinished uploads | Deleted after 7 days |

A one-hour 1080p recording is about 1.5 GB and takes about 40 minutes to upload at 5 Mbps. The screen should say so and show progress. A teacher can always upload audio only.

## 4. Processing

A separate worker process (same codebase as the API, its own container) takes jobs from the queue and runs FFmpeg. It checks the real file contents, evens out the sound level, and writes these versions:

| Version | Picture | Total bitrate | Data per hour | Player choice |
|---|---|---|---|---|
| Audio | none | 32 kbps (AAC, mono) | **15 MB** | Audio only |
| Light | 240p | 150 kbps | **68 MB** | Light video |
| Medium | 360p | 300 kbps | 135 MB | Clear video, chosen automatically |
| Clear | 480p | 500 kbps | 225 MB | Clear video, chosen automatically |

How it was built, and what was measured: [ADR 0014](../decisions/0014-lesson-conversion.md).

- These rates suit a teacher, a board or slides, which move little. **Test them on five real lessons before E03 is finished**: writing on the board must be readable at 240p.
- Video uses H.264, which old phones can play.
- One or two jobs run at a time. More teachers means a longer wait, never a slower website. If waits pass 30 minutes, add a second worker.
- The original is kept in cheaper storage, so lessons can be converted again later.
- A job is retried 3 times, then the lesson becomes `failed` with a clear message to the teacher.

## 5. Streaming (students)

1. The player asks the API to play a lesson.
2. The API checks that the lesson is free or that the student has an active subscription (INV-3).
3. The API returns three addresses, for sound only, light and clear video: `https://<media domain>/<token>/<lesson files>/audio.m3u8`, `light.m3u8` and `clear.m3u8`. The token is the expiry time and a signature that covers it and the lesson.
4. A small program at the CDN ([`apps/delivery`](../../apps/delivery/README.md)) checks the token on every piece, then serves it from the nearby cache or from storage.

**Why the token is in the address:** each piece inherits it, so it works the same in browsers, iPhones and the future mobile app, without cookies. The cache ignores the token, so all students share the same cached copy.

**Expiry:** 2 hours. The player asks for a new link before then. After a subscription ends, access stops within 2 hours at most.

**Player:** hls.js, or the built-in player on iPhones. It starts on audio only or the student's last choice, never jumps to a higher quality than they chose, and saves progress every 30 seconds and on pause ([ADR 0015](../decisions/0015-progress-and-play-counts.md)). For audio, it loads the whole lesson ahead (15 MB an hour). For video, it loads about 2 minutes ahead, to avoid wasting data.

**Copying:** expiring links stop link sharing. They do not stop screen recording. Paid copy protection (DRM) is not proposed for v1.

## 6. Where every file is stored

In production all files are in Cloudflare R2, in four separate storage areas (buckets). In development the same four areas are folders on the app server (see [below](#development-and-production-storage)). A test environment on R2 has its own buckets.

| Bucket | Holds | Who can open it |
|---|---|---|
| `originals` | Teachers' original recordings | The conversion worker only |
| `lessons` | Converted lessons | Students, through the signed link in section 5 |
| `images` | Profile photos and course images | Everyone; these are public pages |
| `identity` | Teachers' ID documents | Admins only, one file at a time |

The API and the worker each get a key limited to the buckets they need. The delivery program can read `lessons` only.

### Development and production storage

One setting, `STORAGE_DRIVER`, chooses where files go. Feature code never knows which one is in use: it asks for a named area (`originals`, `lessons`, `images`, `identity`) through [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md), the official NestJS package, which has a local-folder driver and an S3 driver that works with R2.

| | Development | Production |
|---|---|---|
| `STORAGE_DRIVER` | `local` | `r2` |
| Files are in | `apps/api/storage/<area>/` on the app server, ignored by git | R2 buckets |
| Signed links point to | The API | R2, or the CDN for lessons |
| Upload | One request to the API | In parts, straight to R2, can resume |
| Lesson link check | A development-only API route, using the same token code | The Cloudflare Worker |

Settings, read once at startup:

| Variable | Used by | Meaning |
|---|---|---|
| `STORAGE_DRIVER` | both | `local` or `r2` |
| `STORAGE_LOCAL_ROOT` | local | Folder for the files; default `storage` inside `apps/api` |
| `STORAGE_SIGNING_KEY` | local | Signs local links; at least 32 characters |
| `MEDIA_TOKEN_KEY` | both | Signs lesson links; the Worker has the same key |
| `MEDIA_BASE_URL` | both | Where lessons are played from: the API locally, the media domain in production |
| `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | r2 | Cloudflare connection; secrets are never committed |
| `API_URL` | local | Address of the API, used in local links |
| `IMAGES_BASE_URL` | r2 | Public address of the `images` bucket |
| `R2_BUCKET_ORIGINALS`, `R2_BUCKET_LESSONS`, `R2_BUCKET_IMAGES`, `R2_BUCKET_IDENTITY` | r2 | Bucket names |

Built so far: `originals` and `images` (E02), `lessons` and `MEDIA_*` (E03), `identity` (E06). The worker reads only the storage settings it needs (`workerEnvSchema` in `env.ts`) and should get its own R2 key, limited to `originals` and `lessons`.

What the R2 buckets need, set once in Cloudflare:

- `originals`: private. CORS allows `PUT` with the `Content-Type` header from the website's address. A rule deletes files under `incoming/` after one day. Lessons are under `lessons/` and are kept. Unfinished uploads in parts are dropped by R2 after 7 days, its default.
- `lessons`: private. Only the media worker writes to it, and only the delivery Worker reads it.
- `images`: public, on its own address (`IMAGES_BASE_URL`).
- `identity`: private, no public address, never behind the CDN. CORS allows `PUT` with the `Content-Type` header from the website's address. A rule deletes files under `incoming/` after one day. Only the API's key can open it.

Rules:

- **The API refuses to start** when `NODE_ENV=production` and the driver is not `r2`, or when a needed setting is missing. Local files in production would be lost when a container is replaced, and could not be shared between servers.
- The API and the conversion worker must see the same local folder, so in the development Docker stack both mount `apps/api`.
- The production-like Docker stack uses R2 test buckets.
- Never use real ID documents in development.

**What local storage cannot test:** uploading in parts, resuming an upload, R2 permissions, the Worker and the CDN. The local driver has no upload in parts, so the upload screen supports both ways, chosen by what the API returns. Check these on R2 test buckets before each release that changes uploads or playback.

### Photos and course images

1. The browser uploads straight to storage with a signed link. Accepted: JPG, PNG and WebP, up to 10 MB.
2. The API ([ADR 0012](../decisions/0012-photos-in-the-api.md)) checks that the file is a real image, **removes hidden details such as the location where it was taken**, and saves small WebP copies: 96, 256 and 512 px square for profile photos; 400 and 800 px wide for course images.
3. Only the small copies are public, cached near the student. The uploaded file is deleted once they exist.
4. A new photo gets a new address, so nobody sees an old cached one.

An unapproved teacher's photo is not linked from any page (INV-10).

### ID documents

ID documents are the most sensitive files in Taleem. They exist for one purpose: checking a teacher in E06.

- **Private:** the bucket has no public address and is never served through the CDN.
- **Upload:** the teacher sends the file with a signed link that works for 10 minutes. Accepted: JPG, PNG, HEIC and PDF, up to 10 MB. The teacher cannot download it again, only replace it before the review.
- **View:** the API checks that the person is an admin, records who opened which document and when, then gives a link that works for **5 minutes**.
- **Delete (proposed, to be confirmed):** the file is deleted **30 days after the teacher is approved or rejected**. Taleem keeps only the result, the date and the admin who checked it. An unfinished application is deleted after 90 days.
- **Never** in emails, logs, error reports, test data or backups kept longer than the file itself.

Before E06, the same legal advice as in section 10 should cover how long ID documents may or must be kept.

**Built in E06** ([ADR 0016](../decisions/0016-teacher-approval.md)): the file is checked by its first bytes and kept as sent; admins get the link from `POST /admin/teachers/{id}/id-document-link`, and each request writes an `admin_audit` row; a nightly job applies the 30 and 90 days, and deletes unused uploads after a day. The founder chose the 30 and 90 days on 2026-12-23, still to be confirmed by legal advice.

## 7. Keeping the website and API fast

| Area | Rule | Target |
|---|---|---|
| Public pages (teachers, courses, search landing) | Pre-built and cached at the CDN, refreshed when a teacher publishes | Main content within 2.5 s on slow 4G |
| JavaScript | Player code loads only when a lesson opens | At most 170 KB compressed on first load |
| Images | Resized, modern formats, loaded when visible; initials if there is no photo | At most 40 KB each |
| Font | Two weights of IBM Plex Sans Arabic, served by us; text shows before it loads | |
| API | Lists always paged; indexes on every lookup; short caching of subjects and course lists | 95% of requests under 300 ms on the server |
| Slow work | Emails, conversion and payouts go to the queue | Never during a request |
| Playback | Starts without error (OKR-5) | 98% |
| Playback start, audio | On slow 4G | Under 3 s |

The API keeps no session data in memory, so more copies can run behind a load balancer when needed. **PostgreSQL** holds the data ([ADR 0009](../decisions/0009-postgresql-database.md)). **Redis** is proposed for the queue, caching and login attempt limits.

## 8. Load and cost

Assumptions, to be replaced with real numbers: 20 hours of study per student a month; 60% audio, 30% light, 10% clear video (51 MB an hour on average); 20% of students online at the same moment at peak; a library of 2,000 hours.

| Students | Peak media traffic | Progress saves reaching the API |
|---|---|---|
| 2,000 | 46 Mbps | 13 a second |
| 10,000 | 228 Mbps | 67 a second |
| 50,000 | 1.1 Gbps | 333 a second |

The CDN carries the media traffic. The API only sees small requests, so one modest server and the database should cope with 10,000 students; a load test must confirm it.

**Estimated monthly media cost (US dollars, list prices on 23 December 2026)**

| Option | 2,000 students | 10,000 | 50,000 |
|---|---|---|---|
| **A. R2 + Workers + our own conversion (chosen)** | **$54** | **$92** | **$282** |
| B. Our own conversion, delivered by Bunny CDN | $170 | $663 | $3,130 |
| C. Bunny Stream (ready-made), lowest video quality | $752 | $3,758 | $18,792 |
| D. Cloudflare Stream (ready-made) | $3,000 | $12,600 | $60,600 |

- Not included: the server for the API and worker, taxes, and Bunny Stream's storage. Photos and ID documents are small and hardly change the total.
- **A** counts every piece as read from storage, which is the worst case.
- **C** uses Bunny's $0.06 per GB for the Middle East and Africa. Its lowest documented quality is 240p at about 700 kbps, or **313 MB an hour**: over 4 times our light version and 20 times our audio.
- The saving in C and D is developer time: no conversion worker to build and run.

## 9. What to build, and when

| When | What |
|---|---|
| Before E03 | Test from phones in Sudan: open a page, play a sample lesson, upload a file. Confirm the services work there |
| E02 | Storage setting (local folder or R2); teacher photo uploads. **Built**, not yet tried on real R2 buckets |
| E03, small | Course image uploads, with the same photo code. **Built** |
| E03 | Upload in parts, queue, worker, four versions, lesson states. **Built**, tried on a local stand-in for R2, not on real buckets or real lessons |
| E03, small | Signed links and a simple player, so free lessons and admin review work. **Built**; the delivery Worker is written but not deployed |
| E04 | Full player: quality choice, load ahead, resume, playback reports. **Built**, not tried on a real iPhone or a connection in Sudan |
| E06 | ID document upload, admin viewing with a record of each view, automatic deletion. **Built**, not yet tried on a real R2 bucket |
| Before launch | Load test at 2 times the expected peak; alerts on playback errors, queue wait and API speed |
| Later | Offline downloads, more qualities, a second worker, database read copies: only when the measurements ask for it |

## 10. Risks and open points

| Point | What to do |
|---|---|
| **Sanctions.** Broad US sanctions on Sudan ended in 2017, but targeted sanctions remain and new measures were added in 2026. We found no clear statement on online education services | Get legal advice for the country where Taleem is registered, and written confirmation from Cloudflare, before E03 |
| **Service blocked or slow in Sudan** | Storage uses the common S3 interface and lessons are ordinary HLS files, so option B is a fallback without converting again |
| **Cloudflare terms.** Video through its CDN must use its paid services; the terms name the Developer Platform and Stream, not R2 itself | Confirm in the same written question |
| **Exam-time shutdowns** | Loading audio ahead helps only if the lesson is already open. Consider bringing audio downloads forward from "with the mobile app" |
| **Keeping ID documents** | Confirm the 30-day and 90-day deletion rule |
| **Account sharing** | Decide whether to limit how many devices can play at once |

## Sources

Read on 23 December 2026: [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [R2 limits](https://developers.cloudflare.com/r2/platform/limits/), [R2 signed links](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Cloudflare Stream pricing](https://developers.cloudflare.com/stream/pricing/), [Cloudflare terms](https://www.cloudflare.com/service-specific-terms-application-services/), [Cloudflare locations](https://www.cloudflare.com/network/), [Bunny CDN pricing](https://bunny.net/pricing/cdn/), [Bunny Stream video formats](https://bunny.net/docs/stream/video-specification), [Internet shutdowns in Sudan](https://en.wikipedia.org/wiki/Internet_shutdowns_in_Sudan), [US Treasury: Sudan sanctions](https://ofac.treasury.gov/sanctions-programs-and-country-information/sudan-and-darfur-sanctions). R2 storage is counted at the $0.0185 per GB price that applies to new subscriptions from 1 January 2027.
