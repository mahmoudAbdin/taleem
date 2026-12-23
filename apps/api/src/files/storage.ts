import {
  LocalDisk,
  S3Disk,
  type StorageDisk,
  type StorageModuleOptions,
} from '@nestjs/storage';
import type { Env } from '../config/env.js';

/** Private: files as people sent them, not checked yet. */
export const ORIGINALS = 'originals';
/** Public: small, cleaned pictures. */
export const IMAGES = 'images';

/**
 * The areas where files are kept. Code asks for an area and never knows whether it is a folder or
 * R2. `lessons` and `identity` are added with E03 and E06 (docs/architecture/media-and-performance.md).
 */
export function createStorage(
  env: Env,
): StorageModuleOptions & { disks: Record<string, StorageDisk> } {
  if (env.STORAGE_DRIVER === 'r2') {
    const r2 = {
      endpoint: env.R2_ENDPOINT,
      region: 'auto',
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      },
    };
    return {
      default: ORIGINALS,
      disks: {
        [ORIGINALS]: new S3Disk({ ...r2, bucket: env.R2_BUCKET_ORIGINALS! }),
        [IMAGES]: new S3Disk({
          ...r2,
          bucket: env.R2_BUCKET_IMAGES!,
          publicUrl: env.IMAGES_BASE_URL,
        }),
      },
    };
  }
  const files = `${env.API_URL}/api/v1/files`;
  return {
    default: ORIGINALS,
    disks: {
      [ORIGINALS]: new LocalDisk({
        root: `${env.STORAGE_LOCAL_ROOT}/${ORIGINALS}`,
        signedUrls: {
          baseUrl: `${files}/${ORIGINALS}`,
          keys: [env.STORAGE_SIGNING_KEY!],
        },
      }),
      [IMAGES]: new LocalDisk({
        root: `${env.STORAGE_LOCAL_ROOT}/${IMAGES}`,
        publicUrl: `${files}/${IMAGES}`,
      }),
    },
  };
}
