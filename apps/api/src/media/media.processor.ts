import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { InjectDisk, S3Disk, StorageDisk } from '@nestjs/storage';
import type { Job } from 'bullmq';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { lessons } from '../database/schema.js';
import { LESSONS, ORIGINALS } from '../files/storage.js';
import { convert, UnusableFile } from './convert.js';
import { type ConvertJob, type DeleteJob, MEDIA_QUEUE } from './media-queue.js';

/** Runs in the media worker only (src/worker.ts), one lesson at a time. */
@Processor(MEDIA_QUEUE, { concurrency: 1 })
export class MediaProcessor extends WorkerHost {
  private readonly logger = new Logger(MediaProcessor.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    @InjectDisk(ORIGINALS) private readonly originals: StorageDisk,
    @InjectDisk(LESSONS) private readonly lessons: StorageDisk,
  ) {
    super();
  }

  async process(job: Job<ConvertJob | DeleteJob>): Promise<void> {
    if ('lessonId' in job.data) await this.convert(job.data);
    else await this.delete(job.data);
  }

  /** Emitted for every failed try, and when a job is given up because the worker died with it. */
  @OnWorkerEvent('failed')
  async failed(job: Job<ConvertJob | DeleteJob> | undefined, error: Error) {
    if (!job) return;
    this.logger.warn(`${job.name} ${job.id} failed: ${error.message}`);
    if (!job.finishedOn || !('lessonId' in job.data)) return; // it is tried again
    await this.save(job.data, {
      state: 'failed',
      failure: 'conversion_failed',
    }).catch((problem: Error) => this.logger.error(problem.message));
  }

  private async convert(job: ConvertJob): Promise<void> {
    // Deleted, or another file was chosen.
    if (!(await this.db.$count(lessons, waiting(job)))) return;
    const folder = await mkdtemp(join(tmpdir(), 'lesson-'));
    const mediaId = randomUUID();
    try {
      const input = join(folder, 'original');
      const out = join(folder, 'out');
      await mkdir(out);
      const { body } = await this.originals.get(job.originalKey);
      await pipeline(body, createWriteStream(input));
      const started = Date.now();
      const result = await convert(input, out);
      await this.upload(out, mediaId);
      const saved = await this.save(job, {
        ...result,
        mediaId,
        state: 'ready',
        failure: null,
      });
      if (!saved) await this.deleteMedia(mediaId);
      this.logger.log(
        `Lesson ${job.lessonId}: ${result.durationSeconds} s converted in ${Math.round((Date.now() - started) / 1000)} s`,
      );
    } catch (error) {
      await this.deleteMedia(mediaId).catch(() => undefined);
      if (!(error instanceof UnusableFile)) throw error;
      await this.save(job, { state: 'failed', failure: error.failure });
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }

  private async upload(folder: string, mediaId: string) {
    const files = await readdir(folder);
    const send = async () => {
      for (let file = files.pop(); file; file = files.pop())
        await this.lessons.put(
          `${mediaId}/${file}`,
          createReadStream(join(folder, file)),
          {
            contentType: file.endsWith('.m3u8')
              ? 'application/vnd.apple.mpegurl'
              : 'video/mp4',
            cacheControl: 'public, max-age=31536000, immutable',
          },
        );
    };
    await Promise.all(Array.from({ length: 6 }, send));
  }

  /** Only while the lesson still waits for this file. */
  private async save(
    job: ConvertJob,
    values: Partial<typeof lessons.$inferInsert>,
  ): Promise<boolean> {
    const rows = await this.db
      .update(lessons)
      .set(values)
      .where(waiting(job))
      .returning({ id: lessons.id });
    return rows.length > 0;
  }

  private async delete({ originalKey, uploadId, mediaId }: DeleteJob) {
    if (uploadId && this.originals instanceof S3Disk)
      await this.originals.abortMultipartUpload(originalKey, uploadId);
    await this.originals.delete(originalKey);
    if (mediaId) await this.deleteMedia(mediaId);
  }

  private async deleteMedia(mediaId: string) {
    const keys: string[] = [];
    for await (const { key } of this.lessons.listAll({ prefix: `${mediaId}/` }))
      keys.push(key);
    if (keys.length) await this.lessons.delete(keys);
  }
}

const waiting = ({ lessonId, originalKey }: ConvertJob) =>
  and(
    eq(lessons.id, lessonId),
    eq(lessons.originalKey, originalKey),
    eq(lessons.state, 'processing'),
  );
