ALTER TABLE "teacher_profiles" ADD COLUMN "reviewed_by" uuid;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "id_document_key" text;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "id_document_type" text;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "id_document_uploaded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD COLUMN "sample_lesson_id" uuid;--> statement-breakpoint
CREATE INDEX "teacher_profiles_status_submitted_at_idx" ON "teacher_profiles" ("status","submitted_at","id");--> statement-breakpoint
CREATE INDEX "teacher_profiles_id_document_idx" ON "teacher_profiles" ("id_document_uploaded_at") WHERE "id_document_key" is not null;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD CONSTRAINT "teacher_profiles_reviewed_by_users_id_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD CONSTRAINT "teacher_profiles_sample_lesson_id_lessons_id_fkey" FOREIGN KEY ("sample_lesson_id") REFERENCES "lessons"("id") ON DELETE SET NULL;