import { type INestApplication, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * HTTP conventions shared by every Taleem client (web today, mobile apps later).
 * main.ts and the e2e tests both call this, so tests hit the same URLs as clients.
 *
 * - Every route lives under /api/v{n}/... (e.g. /api/v1/courses). A breaking change
 *   gets a new version, so installed mobile apps on old releases keep working.
 * - /health stays at the root for Docker and load balancers.
 * - The OpenAPI contract at /api/docs-json is the source for generated web and mobile clients.
 * - CORS only matters for browsers; native mobile apps are not affected by it.
 */
export function setupApp(app: INestApplication): void {
  app.setGlobalPrefix('api', { exclude: ['health'] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({ origin: origins, credentials: true });

  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('Taleem API')
    .setDescription('REST API for the Taleem web and mobile apps')
    .setVersion('1')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config), {
    useGlobalPrefix: true, // UI at /api/docs, JSON at /api/docs-json
  });
}
