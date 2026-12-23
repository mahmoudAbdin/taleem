# 0014. How lessons are converted and played

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
[ADR 0008](0008-media-storage-and-streaming.md) chose our own FFmpeg worker, HLS and four versions. Building it (E03) raised choices that the design left open or got wrong.

## Decision
- **Sound is AAC-LC, not HE-AAC.** The FFmpeg we install has no HE-AAC encoder. Mono at 24 kHz and 32 kbps for "sound only", 48 kbps with the clear pictures.
- **Three addresses for a lesson, not one list:** `audio`, `light` and `clear`. The student chooses, and the player only moves between 360p and 480p inside `clear`. One shared list would let a player jump to an expensive version by itself.
- **The light version has 15 pictures a second,** so each picture of a board gets more of the small budget. The others have 25.
- **A picture is never enlarged.** A 240p recording gets no clear version.
- **Pieces are fragmented MP4** files of 10 seconds, smaller than the older MPEG-TS format.
- **A video without sound is refused,** and so are recordings over 6 hours.
- **FFmpeg opens only the accepted file types, and only from the worker's own disk.** A file that pretends to be a video can't make it read other files or addresses. The worker's container has no login, email or link-signing secrets.
- **Sound only plays first,** as designed. hls.js is loaded when a lesson opens; iPhones use their built-in player.
- **The whole lesson is converted before it is ready.** There is no preview of a half-converted lesson.

Measured on two generated videos (60 s of a still board, 45 s of constant movement):

| Version | Target | Board | Movement |
|---|---|---|---|
| Sound only | 32 kbps | 33 kbps (15 MB an hour) | 33 kbps |
| Light, 240p | 150 kbps | 132 kbps | 152 kbps (68 MB an hour) |
| 360p | 300 kbps | 211 kbps | 302 kbps |
| 480p | 500 kbps | 368 kbps | 502 kbps |

## Alternatives
- **HE-AAC through our own FFmpeg build:** better sound at 32 kbps, but we would maintain a build of FFmpeg, and the encoder's licence doesn't allow sharing it. Reconsider if teachers' voices sound poor.
- **Opus:** better still at low rates, but old iPhones can't play it in HLS.

## Consequences
- **Still to do before launch: test on five real lessons.** Generated pictures say nothing about handwriting on a real board or a voice in a real classroom.
- Changing the rates later means converting again from the kept originals. A lesson's folder gets a new name each time, so caches never mix.
- `apps/delivery/worker.mjs` and `media-token.ts` must agree about the link. A unit test checks it.
