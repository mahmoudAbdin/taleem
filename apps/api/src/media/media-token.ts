import { createHmac } from 'node:crypto';
import { equalHashes } from '../common/crypto.js';
import { env } from '../config/env.js';

export const LINK_SECONDS = 2 * 3600;

/**
 * Lesson links look like `<MEDIA_BASE_URL>/<token>/<media id>/<file>`. The token opens one lesson's
 * files until it expires. It stands in the path, so every piece of the lesson inherits it.
 * apps/delivery/worker.js checks the same token in production: change both together.
 */
const signature = (mediaId: string, expires: number) =>
  createHmac('sha256', env().MEDIA_TOKEN_KEY)
    .update(`${mediaId}.${expires}`)
    .digest('base64url');

export function mediaLink(mediaId: string) {
  const expires = Math.floor(Date.now() / 1000) + LINK_SECONDS;
  const base = env().MEDIA_BASE_URL ?? `${env().API_URL}/api/v1/media`;
  return {
    base: `${base}/${expires}.${signature(mediaId, expires)}/${mediaId}`,
    expiresAt: new Date(expires * 1000).toISOString(),
  };
}

export function tokenOpens(token: string, mediaId: string): boolean {
  const [expires, signed = ''] = token.split('.');
  return (
    /^\d{10}$/.test(expires) &&
    Number(expires) > Date.now() / 1000 &&
    equalHashes(signed, signature(mediaId, Number(expires)))
  );
}
