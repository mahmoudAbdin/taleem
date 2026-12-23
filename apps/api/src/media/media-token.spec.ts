import { randomUUID } from 'node:crypto';
// @ts-expect-error plain JavaScript, as it is deployed
import delivery from '../../../delivery/worker.mjs';
import { LINK_SECONDS, mediaLink, tokenOpens } from './media-token.js';

const KEY = 'x'.repeat(40);
Object.assign(process.env, {
  NODE_ENV: 'test',
  WEB_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgres://x',
  REDIS_URL: 'redis://x',
  SMTP_URL: 'smtp://x',
  MAIL_FROM: 'x',
  AUTH_SECRET: KEY,
  TOTP_ENCRYPTION_KEY: KEY,
  STORAGE_SIGNING_KEY: KEY,
  MEDIA_TOKEN_KEY: KEY,
  MEDIA_BASE_URL: 'https://media.example.com/',
});
const id = randomUUID();
const tokenOf = (base: string) => new URL(base).pathname.split('/')[1];
afterEach(() => vi.useRealTimers());

describe('lesson links (INV-6)', () => {
  it('open one lesson until they expire', () => {
    const { base, expiresAt } = mediaLink(id);
    const token = tokenOf(base);
    expect(base).toBe(`https://media.example.com/${token}/${id}`);
    expect(tokenOpens(token, id)).toBe(true);
    expect(tokenOpens(token, randomUUID())).toBe(false);
    const [expires, signature] = token.split('.');
    expect(tokenOpens(`${Number(expires) + 60}.${signature}`, id)).toBe(false);
    expect(tokenOpens('', id)).toBe(false);
    vi.useFakeTimers({ now: Date.parse(expiresAt) + 1000 });
    expect(tokenOpens(token, id)).toBe(false);
  });

  it('mean the same to the delivery Worker', async () => {
    const stored = new Map<string, Response>();
    vi.stubGlobal('caches', {
      default: {
        match: (key: Request) => Promise.resolve(stored.get(key.url)?.clone()),
        put: (key: Request, response: Response) =>
          Promise.resolve(void stored.set(key.url, response)),
      },
    });
    const reads: string[] = [];
    const env = {
      MEDIA_TOKEN_KEY: KEY,
      LESSONS: {
        get: (key: string) => {
          reads.push(key);
          return Promise.resolve(
            key === `${id}/audio.m3u8`
              ? {
                  body: '#EXTM3U',
                  size: 7,
                  httpEtag: '"1"',
                  writeHttpMetadata: (headers: Headers) =>
                    headers.set(
                      'Content-Type',
                      'application/vnd.apple.mpegurl',
                    ),
                }
              : null,
          );
        },
      },
    };
    const open = async (url: string, method = 'GET') => {
      const response = await (
        delivery as {
          fetch(...args: unknown[]): Promise<Response>;
        }
      ).fetch(new Request(url, { method }), env, { waitUntil: () => {} });
      return { status: response.status, text: await response.text() };
    };

    const { base } = mediaLink(id);
    expect(await open(`${base}/audio.m3u8`)).toEqual({
      status: 200,
      text: '#EXTM3U',
    });
    // Another student's link reads the same cached copy.
    vi.useFakeTimers({ now: Date.now() + 5000 });
    const second = mediaLink(id).base;
    expect(second).not.toBe(base);
    expect((await open(`${second}/audio.m3u8`)).status).toBe(200);
    expect(reads).toHaveLength(1);

    expect((await open(`${base}/nothing.m4s`)).status).toBe(404);
    expect((await open(`${base}/audio.m3u8`, 'POST')).status).toBe(405);
    const token = tokenOf(base);
    const other = `https://media.example.com/${token}/${randomUUID()}`;
    expect((await open(`${other}/audio.m3u8`)).status).toBe(403);
    vi.useFakeTimers({ now: Date.now() + LINK_SECONDS * 1000 + 6000 });
    expect((await open(`${base}/audio.m3u8`)).status).toBe(403);
  });
});
