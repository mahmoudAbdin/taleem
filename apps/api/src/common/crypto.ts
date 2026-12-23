import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { env } from '../config/env.js';

/** One key per purpose, derived from AUTH_SECRET. */
const key = (purpose: string) =>
  Buffer.from(hkdfSync('sha256', env().AUTH_SECRET, '', purpose, 32));

export const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

export const randomToken = () => randomBytes(32).toString('base64url');

/** Keyed hash for values short enough to guess, such as 6-digit codes. */
export const keyedHash = (purpose: string, value: string) =>
  createHmac('sha256', key(purpose)).update(value).digest('hex');

export function equalHashes(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Encrypts data that waits in the queue (AES-256-GCM): emails there hold codes and links. */
export function seal(purpose: string, data: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(purpose), iv);
  const body = Buffer.concat([
    cipher.update(JSON.stringify(data), 'utf8'),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

export function unseal<T>(purpose: string, sealed: string): T {
  const bytes = Buffer.from(sealed, 'base64');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key(purpose),
    bytes.subarray(0, 12),
  );
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      decipher.update(bytes.subarray(28)),
      decipher.final(),
    ]).toString('utf8'),
  ) as T;
}
