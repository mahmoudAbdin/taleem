import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, Module } from '@nestjs/common';
import type { Queue } from 'bullmq';

export const MEDIA_QUEUE = 'media';

export interface ConvertJob {
  lessonId: string;
  originalKey: string;
}
/** Files nobody needs any more. */
export interface DeleteJob {
  originalKey: string;
  uploadId: string | null;
  mediaId: string | null;
}

/** Work for the media worker (src/worker.ts), which runs beside the API in its own container. */
@Injectable()
export class MediaQueue {
  private readonly logger = new Logger(MediaQueue.name);

  constructor(
    @InjectQueue(MEDIA_QUEUE)
    private readonly queue: Queue<ConvertJob | DeleteJob>,
  ) {}

  async convert(job: ConvertJob): Promise<void> {
    await this.queue.add('convert', job);
  }

  /** The lesson is already gone, so a failure here only leaves files behind. */
  async deleteFiles(jobs: DeleteJob[]): Promise<void> {
    await this.queue
      .addBulk(jobs.map((data) => ({ name: 'delete', data })))
      .catch((error: Error) =>
        this.logger.warn(
          `Files left behind (${jobs.map(({ originalKey }) => originalKey).join(', ')}): ${error.message}`,
        ),
      );
  }
}

@Module({
  imports: [
    BullModule.registerQueue({
      name: MEDIA_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: { age: 24 * 3600, count: 1000 },
        removeOnFail: { age: 14 * 24 * 3600 },
      },
    }),
  ],
  providers: [MediaQueue],
  exports: [MediaQueue, BullModule],
})
export class MediaQueueModule {}
