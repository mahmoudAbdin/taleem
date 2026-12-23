import {
  type INestApplication,
  StandardSchemaValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { env } from './config/env.js';

/**
 * HTTP conventions shared by every Taleem client (web today, mobile apps later).
 * main.ts and the e2e tests both call this, so tests hit the same URLs as clients.
 *
 * - Every route lives under /api/v{n}/... (e.g. /api/v1/courses). A breaking change
 *   gets a new version, so installed mobile apps on old releases keep working.
 * - /health stays at the root for Docker and load balancers.
 * - The OpenAPI contract at /api/docs-json is the source for generated web and mobile clients.
 * - CORS only matters for browsers; native mobile apps are not affected by it.
 * - Other websites can't send changes with a visitor's session cookie (CSRF protection).
 */
export function setupApp(app: INestApplication): void {
  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  const origins = env().CORS_ORIGINS;
  app.enableCors({ origin: origins, credentials: true, maxAge: 7200 });
  app.enableCsrfProtection({ trustedOrigins: origins });
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('Taleem API')
    .setDescription('REST API for the Taleem web and mobile apps')
    .setVersion('1')
    .addCookieAuth('__Host-sid')
    .build();
  SwaggerModule.setup(
    'docs',
    app,
    () => SwaggerModule.createDocument(app, config),
    {
      useGlobalPrefix: true, // UI at /api/docs, JSON at /api/docs-json
    },
  );
}
