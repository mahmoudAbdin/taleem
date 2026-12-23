import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { env } from './config/env.js';
import { setupApp } from './setup-app.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Behind a proxy, the visitor's address comes from it. The attempt limits depend on this.
  app.set('trust proxy', env().TRUST_PROXY);
  setupApp(app);
  await app.listen(env().PORT, '0.0.0.0');
}
await bootstrap();
