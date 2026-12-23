import { z } from 'zod';
import { normalizeEmail, userSchema } from '../users/user.js';

export const localeSchema = z.enum(['ar', 'en']);
export const emailSchema = z
  .string()
  .max(254)
  .transform(normalizeEmail)
  .pipe(z.email());
export const nameSchema = z
  .string()
  .transform((name) => name.normalize('NFC').replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(2)
      .max(80)
      .regex(/^\P{Cc}+$/u),
  );
/** Only a size limit here. The password rules answer with a reason the website can explain. */
export const passwordSchema = z.string().min(1).max(512);
export const codeSchema = z
  .string()
  .max(20)
  // Accepts Arabic and Persian digits, spaces and dashes.
  .transform((code) =>
    code
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0))
      .replace(/[\s-]/g, ''),
  )
  .pipe(z.string().regex(/^\d{6}$/));
export const tokenSchema = z.string().min(20).max(200);

export const signUpSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  // Admins are invited (ADR 0010), so 'admin' is refused here.
  role: z.enum(['student', 'teacher']),
  locale: localeSchema.default('ar'),
});
export type SignUp = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});
export type SignIn = z.infer<typeof signInSchema>;

export const codeBodySchema = z.object({ code: codeSchema });
export type CodeBody = z.infer<typeof codeBodySchema>;

export const tokenBodySchema = z.object({ token: tokenSchema });
export type TokenBody = z.infer<typeof tokenBodySchema>;

export const forgotSchema = z.object({ email: emailSchema });
export type Forgot = z.infer<typeof forgotSchema>;

export const resetSchema = z.object({
  token: tokenSchema,
  password: passwordSchema,
});
export type Reset = z.infer<typeof resetSchema>;

export const secondStepSchema = z
  .object({
    code: codeSchema.optional(),
    recoveryCode: z.string().min(4).max(64).optional(),
  })
  .refine(
    (body) => (body.code === undefined) !== (body.recoveryCode === undefined),
    'Send code or recoveryCode',
  );
export type SecondStep = z.infer<typeof secondStepSchema>;

export const userResponse = z.object({ user: userSchema });
export const signInResponse = z.object({
  /** True when an authenticator code is still needed; `user` is then null. */
  secondStepRequired: z.boolean(),
  user: userSchema.nullable(),
});
export type SignInResponse = z.infer<typeof signInResponse>;
