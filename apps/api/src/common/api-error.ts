import { HttpException } from '@nestjs/common';

/** Codes the website and mobile app translate. Adding one is safe; renaming one breaks installed apps. */
export type ErrorCode =
  | 'account_suspended'
  | 'already_submitted'
  | 'already_verified'
  | 'email_taken'
  | 'email_unverified'
  | 'invalid_code'
  | 'invalid_credentials'
  | 'invalid_link'
  | 'invalid_photo'
  | 'invitation_exists'
  | 'profile_incomplete'
  | 'subject_exists'
  | 'subject_in_use'
  | 'too_many_attempts'
  | 'weak_password'
  | 'wrong_password';

/** An error with a stable `errorCode`, and `details` such as `{ retryAfter: 60 }` (seconds). */
export function apiError(
  status: number,
  errorCode: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
) {
  return new HttpException(
    { statusCode: status, message, errorCode, ...(details && { details }) },
    status,
  );
}

export const tooManyAttempts = (retryAfter: number) =>
  apiError(429, 'too_many_attempts', 'Too many attempts. Try again later.', {
    retryAfter,
  });
