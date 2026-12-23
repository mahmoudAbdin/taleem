CREATE TYPE "play_outcome" AS ENUM('fast', 'slow', 'failed');--> statement-breakpoint
CREATE TABLE "lesson_progress" (
	"user_id" uuid,
	"lesson_id" uuid,
	"seconds" integer NOT NULL,
	"finished" boolean NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "lesson_progress_pkey" PRIMARY KEY("user_id","lesson_id")
);
--> statement-breakpoint
CREATE TABLE "play_counts" (
	"day" date,
	"version" text,
	"outcome" "play_outcome",
	"plays" integer NOT NULL,
	CONSTRAINT "play_counts_pkey" PRIMARY KEY("day","version","outcome")
);
--> statement-breakpoint
CREATE INDEX "lesson_progress_lesson_id_idx" ON "lesson_progress" ("lesson_id");--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_lessons_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE;