import { existsSync } from 'node:fs';
import { z } from 'zod';

const secret = z.string().min(32, 'must be at least 32 characters');

/** Every setting the API reads. A missing or wrong one stops the API at startup and is named. */
const settings = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().default(4000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  WEB_URL: z.url().transform((url) => url.replace(/\/$/, '')),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  SMTP_URL: z.string().min(1),
  MAIL_FROM: z.string().min(1),
  /** Keys the hashes of verification codes and encrypts queued emails. */
  AUTH_SECRET: secret,
  /** Encrypts authenticator-app secrets in the database. */
  TOTP_ENCRYPTION_KEY: secret,
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  /** Where browsers reach this API. Used in local file links. */
  API_URL: z
    .url()
    .default('http://localhost:4000')
    .transform((url) => url.replace(/\/$/, '')),
  /** Where files go: a folder for development, Cloudflare R2 in production (ADR 0008). */
  STORAGE_DRIVER: z.enum(['local', 'r2']).default('local'),
  STORAGE_LOCAL_ROOT: z.string().min(1).default('storage'),
  STORAGE_SIGNING_KEY: secret.optional(),
  R2_ENDPOINT: z.url().optional(),
  R2_ACCESS_KEY_ID: z.string().min(1).optional(),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  R2_BUCKET_ORIGINALS: z.string().min(1).optional(),
  R2_BUCKET_IMAGES: z.string().min(1).optional(),
  R2_BUCKET_LESSONS: z.string().min(1).optional(),
  /** Teachers' ID documents. Private, and never given to the media worker. */
  R2_BUCKET_IDENTITY: z.string().min(1).optional(),
  /** Signs lesson links. The delivery Worker has the same key. */
  MEDIA_TOKEN_KEY: secret,
  /** Where lessons are played from: the delivery Worker, or this API with local files. */
  MEDIA_BASE_URL: z
    .url()
    .transform((url) => url.replace(/\/$/, ''))
    .optional(),
  /** Public address of the images bucket. */
  IMAGES_BASE_URL: z.url().optional(),
});

const needed = {
  local: ['STORAGE_SIGNING_KEY'],
  r2: [
    'R2_ENDPOINT',
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'R2_BUCKET_ORIGINALS',
    'R2_BUCKET_IMAGES',
    'R2_BUCKET_LESSONS',
    'R2_BUCKET_IDENTITY',
    'MEDIA_BASE_URL',
    'IMAGES_BASE_URL',
  ],
} as const;

function checkStorage(
  values: { NODE_ENV: string; STORAGE_DRIVER: 'local' | 'r2' },
  context: z.core.$RefinementCtx,
  names: Record<'local' | 'r2', readonly string[]>,
) {
  if (values.NODE_ENV === 'production' && values.STORAGE_DRIVER !== 'r2') {
    context.addIssue({
      code: 'custom',
      path: ['STORAGE_DRIVER'],
      message:
        'must be r2 in production: local files are lost with the container',
    });
  }
  for (const name of names[values.STORAGE_DRIVER]) {
    if (!(values as Record<string, unknown>)[name])
      context.addIssue({
        code: 'custom',
        path: [name],
        message: `is needed when STORAGE_DRIVER is ${values.STORAGE_DRIVER}`,
      });
  }
}

export const envSchema = settings.superRefine((values, context) =>
  checkStorage(values, context, needed),
);

export type Env = z.infer<typeof envSchema>;

/**
 * What the media worker reads (src/worker.ts). It opens files from strangers, so it is given no
 * other secret.
 */
export const workerEnvSchema = settings
  .pick({
    NODE_ENV: true,
    DATABASE_URL: true,
    REDIS_URL: true,
    STORAGE_DRIVER: true,
    STORAGE_LOCAL_ROOT: true,
    R2_ENDPOINT: true,
    R2_ACCESS_KEY_ID: true,
    R2_SECRET_ACCESS_KEY: true,
    R2_BUCKET_ORIGINALS: true,
    R2_BUCKET_LESSONS: true,
  })
  .superRefine((values, context) =>
    checkStorage(values, context, {
      local: [],
      r2: [
        'R2_ENDPOINT',
        'R2_ACCESS_KEY_ID',
        'R2_SECRET_ACCESS_KEY',
        'R2_BUCKET_ORIGINALS',
        'R2_BUCKET_LESSONS',
      ],
    }),
  );
export type WorkerEnv = z.infer<typeof workerEnvSchema>;

/** Reads `.env` for local runs outside Docker. Variables that are already set win. */
export function loadLocalSettings() {
  if (!process.env.NODE_ENV && existsSync('.env')) process.loadEnvFile('.env');
}

/** Reads the settings once. */
function reader<T>(schema: z.ZodType<T>): () => T {
  let cached: T | undefined;
  return () => {
    if (cached) return cached;
    loadLocalSettings();
    const result = schema.safeParse(process.env);
    if (!result.success) {
      const problems = result.error.issues.map(
        (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
      );
      throw new Error(
        `Missing or wrong settings (see apps/api/.env.example):\n${problems.join('\n')}`,
      );
    }
    return (cached = result.data);
  };
}

export const env = reader(envSchema);
export const workerEnv = reader(workerEnvSchema);
