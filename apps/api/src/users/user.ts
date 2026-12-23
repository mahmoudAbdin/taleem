import { z } from 'zod';
import type { users } from '../database/schema.js';

export type UserRow = typeof users.$inferSelect;

/** What the API returns about a signed-in person. Never add the password hash here. */
export const userSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  pendingEmail: z.email().nullable(),
  emailVerified: z.boolean(),
  name: z.string(),
  role: z.enum(['student', 'teacher', 'admin']),
  locale: z.enum(['ar', 'en']),
  shareProfileViews: z.boolean(),
});
export type User = z.infer<typeof userSchema>;

export function toUser(row: UserRow): User {
  const {
    id,
    email,
    pendingEmail,
    emailVerified,
    name,
    role,
    locale,
    shareProfileViews,
  } = row;
  return {
    id,
    email,
    pendingEmail,
    emailVerified,
    name,
    role,
    locale,
    shareProfileViews,
  };
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}

/** One spelling per address, so nobody can register the same one twice. */
export const normalizeEmail = (email: string) =>
  email.trim().normalize('NFC').toLowerCase();
