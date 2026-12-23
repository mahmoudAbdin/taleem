import {
  LocalDisk,
  S3Disk,
  type StorageDisk,
  type StorageModuleOptions,
} from '@nestjs/storage';
import type { Env, WorkerEnv } from '../config/env.js';

/** Private: files as people sent them, not checked yet. */
export const ORIGINALS = 'originals';
/** Private: converted lessons, opened with an expiring link. */
export const LESSONS = 'lessons';
/** Public: small, cleaned pictures. */
export const IMAGES = 'images';
/** Private: teachers' ID documents. Admins open one at a time with a 5-minute link. */
export const IDENTITY = 'identity';

type Storage = StorageModuleOptions & { disks: Record<string, StorageDisk> };

const r2 = (env: WorkerEnv) => ({
  endpoint: env.R2_ENDPOINT,
  region: 'auto',
  credentials: {
    accessKeyId: env.R2_ACCESS_KEY_ID!,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
  },
});

/**
 * The areas where files are kept. Code asks for an area and never knows whether it is a folder or
 * R2 (docs/architecture/media-and-performance.md). The media worker never gets `identity`.
 */
export function createStorage(env: Env): Storage {
  if (env.STORAGE_DRIVER === 'r2')
    return {
      default: ORIGINALS,
      disks: {
        ...createWorkerStorage(env).disks,
        [IMAGES]: new S3Disk({
          ...r2(env),
          bucket: env.R2_BUCKET_IMAGES!,
          publicUrl: env.IMAGES_BASE_URL,
        }),
        // No public address: R2 signs each link itself.
        [IDENTITY]: new S3Disk({ ...r2(env), bucket: env.R2_BUCKET_IDENTITY! }),
      },
    };
  const files = `${env.API_URL}/api/v1/files`;
  return {
    default: ORIGINALS,
    disks: {
      ...createWorkerStorage(env).disks,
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
      // Its own route, never FilesController: see IdentityFilesController.
      [IDENTITY]: new LocalDisk({
        root: `${env.STORAGE_LOCAL_ROOT}/${IDENTITY}`,
        signedUrls: {
          baseUrl: `${env.API_URL}/api/v1/identity-files`,
          keys: [env.STORAGE_SIGNING_KEY!],
        },
      }),
    },
  };
}

/** The two areas the media worker needs. */
export function createWorkerStorage(env: WorkerEnv): Storage {
  const local = (area: string) =>
    new LocalDisk({ root: `${env.STORAGE_LOCAL_ROOT}/${area}` });
  return {
    default: ORIGINALS,
    disks:
      env.STORAGE_DRIVER === 'r2'
        ? {
            [ORIGINALS]: new S3Disk({
              ...r2(env),
              bucket: env.R2_BUCKET_ORIGINALS!,
            }),
            [LESSONS]: new S3Disk({
              ...r2(env),
              bucket: env.R2_BUCKET_LESSONS!,
            }),
          }
        : { [ORIGINALS]: local(ORIGINALS), [LESSONS]: local(LESSONS) },
  };
}
