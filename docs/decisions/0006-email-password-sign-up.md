# 0006. Email and password sign-up with email verification

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
The first PRD (21 December 2026) had users sign up and log in by phone number with an SMS code. The founder changed this on review, before any account code was written.

## Decision
- Users sign up and log in with an email address and a password.
- After sign-up, the user verifies the email in either of two ways: a 6-digit one-time code (OTP) or a link.
- An account stays unverified until one of them succeeds.

## Alternatives
Phone number verified by SMS (the earlier plan): replaced.

## Consequences
- v1 needs an email provider instead of an SMS provider (PRD OQ-5, still to be chosen). Receipts and notices also go by email.
- Passwords must be stored hashed, and a password reset by email is needed.
- Students and teachers need an email address to join.
- Expiry times, resend limits and attempt limits for the code and link are set in the architecture work, before E01.
