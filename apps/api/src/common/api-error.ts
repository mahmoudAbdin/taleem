import { HttpException } from '@nestjs/common';

/** Codes the website and mobile app translate. Adding one is safe; renaming one breaks installed apps. */
export type ErrorCode =
  | 'account_suspended'
  | 'already_submitted'
  | 'already_verified'
  | 'course_incomplete'
  | 'course_removed'
  | 'course_was_published'
  | 'email_taken'
  | 'email_unverified'
  | 'id_document_too_large'
  | 'invalid_code'
  | 'invalid_credentials'
  | 'invalid_link'
  | 'invalid_id_document'
  | 'invalid_photo'
  | 'invalid_sample_lesson'
  | 'invitation_exists'
  | 'lesson_not_ready'
  | 'lesson_removed'
  | 'limit_reached'
  | 'not_pending'
  | 'not_removed'
  | 'profile_incomplete'
  | 'subject_exists'
  | 'subject_in_use'
  | 'subscription_needed'
  | 'too_many_attempts'
  | 'upload_closed'
  | 'upload_incomplete'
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

/** An unverified account can't publish, upload or ask for approval. */
export function assertVerified(user: { emailVerified: boolean }) {
  if (!user.emailVerified)
    throw apiError(403, 'email_unverified', 'Verify your email first');
}
