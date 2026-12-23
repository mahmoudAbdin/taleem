import { existsSync } from 'node:fs';
import { z } from 'zod';

const secret = z.string().min(32, 'must be at least 32 characters');

/** Every setting the API reads. A missing or wrong one stops the API at startup and is named. */
export const envSchema = z.object({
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
