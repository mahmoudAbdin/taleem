import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { DrizzleModule } from '@nestjs/drizzle';
import { StorageModule } from '@nestjs/storage';
import { drizzle } from 'drizzle-orm/node-postgres';
import { workerEnv } from '../config/env.js';
import { createWorkerStorage } from '../files/storage.js';
import { MediaProcessor } from './media.processor.js';
import { MediaQueueModule } from './media-queue.js';

/** Only what the conversion needs: no accounts, no emails, no web server. */
@Module({
  imports: [
    DrizzleModule.forRootAsync({
      useFactory: () => ({ drizzle, connection: workerEnv().DATABASE_URL }),
    }),
    BullModule.forRootAsync({
      useFactory: () => ({ connection: { url: workerEnv().REDIS_URL } }),
    }),
    StorageModule.forRootAsync({
      useFactory: () => createWorkerStorage(workerEnv()),
    }),
    MediaQueueModule,
  ],
  providers: [MediaProcessor],
})
export class WorkerModule {}
