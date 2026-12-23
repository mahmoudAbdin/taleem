import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './media/worker.module.js';

/** The media worker: converts lessons in its own container, so the API stays fast. */
const app = await NestFactory.createApplicationContext(WorkerModule);
app.enableShutdownHooks();
