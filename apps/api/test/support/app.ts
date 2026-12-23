import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PasswordHasher } from '@nestjs/authentication';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Redis } from 'ioredis';
import { Client } from 'pg';
import request from 'supertest';

const DATABASE =
  process.env.DATABASE_URL ?? 'postgres://taleem:taleem@localhost:5433/taleem';
const REDIS = process.env.REDIS_URL ?? 'redis://localhost:6380';
export const ORIGIN = 'http://localhost:3000';

/** A new, empty database with the migrations applied. Dropped by `drop()`. */
export async function createDatabase() {
  const name = `taleem_test_${randomUUID().replaceAll('-', '')}`;
  const admin = async (sql: string) => {
    const client = new Client({ connectionString: DATABASE });
    await client.connect();
    await client.query(sql).finally(() => client.end());
  };
  await admin(`CREATE DATABASE ${name}`);
  const url = new URL(DATABASE);
  url.pathname = `/${name}`;
  const db = drizzle(url.href);
  await migrate(db, {
    migrationsFolder: join(import.meta.dirname, '../../drizzle'),
  });
  return {
    url: url.href,
    db: db as NodePgDatabase,
    drop: async () => {
      await db.$client.end();
      await admin(`DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}

/** The whole API on its own database and Redis database, with emails kept in memory. */
export async function startApp() {
  const database = await createDatabase();
  const files = await mkdtemp(join(tmpdir(), 'taleem-files-'));
  const redisUrl = new URL(REDIS);
  // Test files run at the same time: each worker gets its own Redis database (1 to 15; 0 is development).
  // Two runs at the same time, such as this computer and the worker's container, need different offsets.
  const pool =
    Number(process.env.VITEST_POOL_ID ?? 1) +
    Number(process.env.TEST_REDIS_OFFSET ?? 0);
  redisUrl.pathname = `/${(pool % 15) + 1}`;
  const redis = new Redis(redisUrl.href);
  await redis.flushdb();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    CORS_ORIGINS: ORIGIN,
    WEB_URL: ORIGIN,
    DATABASE_URL: database.url,
    REDIS_URL: redisUrl.href,
    SMTP_URL: 'smtp://localhost:1',
    MAIL_FROM: 'Taleem <no-reply@taleem.test>',
    AUTH_SECRET: 'test-auth-secret-0123456789-0123456789',
    TOTP_ENCRYPTION_KEY: 'test-totp-key-0123456789-0123456789',
    MEDIA_TOKEN_KEY: 'test-media-key-0123456789-0123456789',
    STORAGE_LOCAL_ROOT: files,
    STORAGE_SIGNING_KEY: 'test-storage-key-0123456789-0123456789',
  });
  const { AppModule } = await import('../../src/app.module.js');
  const { setupApp } = await import('../../src/setup-app.js');

  const mail = new InMemoryMailTransport();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailTransport)
    .useValue(mail)
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 })) // the real cost is 0.3 s a password
    .compile();
  const app = module.createNestApplication<NestExpressApplication>();
  app.set('trust proxy', 1); // lets tests choose their address with X-Forwarded-For
  setupApp(app);
  await app.init();

  return {
    app,
    files,
    db: database.db,
    redis,
    /** A browser: keeps cookies, sends the website's origin. */
    browser: () => new Browser(app),
    /** Waits for the newest email to an address with this in the subject. */
    async email(to: string, subject: RegExp) {
      for (let i = 0; i < 100; i++) {
        const found = mail.mails.findLast(
          (message) =>
            message.to.some((address) => address.address === to) &&
            subject.test(message.subject),
        );
        if (found) {
          const html = String(found.html);
          return {
            subject: found.subject,
            html,
            code: /\b\d{6}\b/.exec(found.subject)?.[0] ?? '',
            token: decodeURIComponent(
              /#token=([^"&\s]+)/.exec(html)?.[1] ?? '',
            ),
            url: /href="([^"]+)"/.exec(html)?.[1] ?? '',
          };
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`No email to ${to} matching ${subject}`);
    },
    clearMail: () => mail.clear(),
    async stop() {
      await app.close();
      await redis.quit();
      await database.drop();
      await rm(files, { recursive: true, force: true });
    },
  };
}
export type TestApp = Awaited<ReturnType<typeof startApp>>;

export class Browser {
  private cookie = '';
  ip = '203.0.113.1';
  origin: string | null = ORIGIN;

  constructor(private readonly app: NestExpressApplication) {}

  async send(
    method: 'get' | 'post' | 'patch' | 'put' | 'delete',
    path: string,
    body?: object,
  ) {
    const call = request(this.app.getHttpServer())
      [method](`/api/v1${path}`)
      .set('X-Forwarded-For', this.ip);
    if (this.cookie) call.set('Cookie', this.cookie);
    if (this.origin) call.set('Origin', this.origin);
    const response = await call.send(body);
    for (const line of (response.headers['set-cookie'] as unknown as
      string[] | undefined) ?? []) {
      const [pair] = line.split(';');
      this.cookie = pair.endsWith('=') ? '' : pair;
    }
    return response;
  }
  get = (path: string) => this.send('get', path);
  post = (path: string, body?: object) => this.send('post', path, body);
}
