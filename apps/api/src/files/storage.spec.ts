import { envSchema } from '../config/env.js';
import { createStorage } from './storage.js';

const base = {
  WEB_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgres://x',
  REDIS_URL: 'redis://x',
  SMTP_URL: 'smtp://x',
  MAIL_FROM: 'x',
  AUTH_SECRET: 'x'.repeat(32),
  TOTP_ENCRYPTION_KEY: 'x'.repeat(32),
  MEDIA_TOKEN_KEY: 'x'.repeat(32),
};
const r2 = {
  STORAGE_DRIVER: 'r2',
  R2_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
  R2_ACCESS_KEY_ID: 'id',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET_ORIGINALS: 'taleem-originals',
  R2_BUCKET_IMAGES: 'taleem-images',
  R2_BUCKET_LESSONS: 'taleem-lessons',
  MEDIA_BASE_URL: 'https://media.example.com',
  IMAGES_BASE_URL: 'https://images.example.com',
};
const wrong = (settings: object) =>
  envSchema
    .safeParse({ ...base, ...settings })
    .error?.issues.map(({ path }) => path.join('.'));

describe('storage settings', () => {
  it('refuses local files in production, and names what is missing', () => {
    const local = { STORAGE_SIGNING_KEY: 'x'.repeat(32) };
    expect(wrong(local)).toBeUndefined();
    expect(wrong({ ...local, NODE_ENV: 'production' })).toEqual([
      'STORAGE_DRIVER',
    ]);
    expect(wrong({})).toEqual(['STORAGE_SIGNING_KEY']);
    expect(wrong({ ...r2, R2_BUCKET_IMAGES: undefined })).toEqual([
      'R2_BUCKET_IMAGES',
    ]);
    expect(wrong({ ...r2, NODE_ENV: 'production' })).toBeUndefined();
  });

  it('points uploads and pictures at R2 in production', async () => {
    const { disks } = createStorage(envSchema.parse({ ...base, ...r2 }));
    const { url } = await disks.originals.signedUpload('incoming/a', {
      contentType: 'image/png',
      contentLength: 5,
    });
    expect(new URL(url).host).toContain('account.r2.cloudflarestorage.com');
    expect(url).toContain('taleem-originals');
    expect(disks.images.url('photos/a/96.webp')).toBe(
      'https://images.example.com/photos/a/96.webp',
    );
  });
});
