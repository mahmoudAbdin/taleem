# Deferred work

- source_plan: none
  summary: E06 content removal — an admin removes a course or lesson that breaks the rules, with a reason, and the teacher is told.
  evidence: Split from E06 on 2026-12-23 at the founder's choice; teacher approval ships first because it alone meets E06's "done when" and unblocks OKR-1.
  status: done on 2026-12-23 — `docs/initiative-taleem-v1/plan-e06-content-removal.md`, dev-log Step 30, ADR 0017.

- source_plan: `docs/initiative-taleem-v1/plan-e06-teacher-approval.md`
  summary: Send teacher approval and rejection emails through a durable outbox, so a queue failure after the decision is saved never loses the email.
  evidence: `TeachersService.decide()` queues the email after the transaction commits; if Redis is down the email is lost (the review fix only logs it), and a retry gets 409 `not_pending`. `@nestjs/outbox` exists for this. The content removal and restore emails (`RemovalsService.tell()`) have the same gap.
