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
    'IMAGES_BASE_URL',
  ],
} as const;

export const envSchema = settings.superRefine((values, context) => {
  if (values.NODE_ENV === 'production' && values.STORAGE_DRIVER !== 'r2') {
    context.addIssue({
      code: 'custom',
      path: ['STORAGE_DRIVER'],
      message:
        'must be r2 in production: local files are lost with the container',
    });
  }
  for (const name of needed[values.STORAGE_DRIVER]) {
    if (!values[name])
      context.addIssue({
        code: 'custom',
        path: [name],
        message: `is needed when STORAGE_DRIVER is ${values.STORAGE_DRIVER}`,
      });
  }
});

export type Env = z.infer<typeof envSchema>;

/** Reads `.env` for local runs outside Docker. Variables that are already set win. */
export function loadLocalSettings() {
  if (!process.env.NODE_ENV && existsSync('.env')) process.loadEnvFile('.env');
}

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  loadLocalSettings();
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(
      `Missing or wrong settings (see apps/api/.env.example):\n${problems.join('\n')}`,
    );
  }
  return (cached = result.data);
}
