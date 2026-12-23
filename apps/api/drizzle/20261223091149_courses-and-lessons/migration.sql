CREATE TYPE "course_status" AS ENUM('draft', 'published', 'unpublished', 'removed');--> statement-breakpoint
CREATE TYPE "lesson_kind" AS ENUM('audio', 'video');--> statement-breakpoint
CREATE TYPE "lesson_state" AS ENUM('uploading', 'processing', 'ready', 'failed');--> statement-breakpoint
CREATE TABLE "courses" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"profile_id" uuid NOT NULL,
	"subject_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" "course_status" DEFAULT 'draft'::"course_status" NOT NULL,
	"cover_id" uuid,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lessons" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"course_id" uuid NOT NULL,
	"title" text NOT NULL,
	"position" integer NOT NULL,
	"free" boolean DEFAULT false NOT NULL,
	"state" "lesson_state" DEFAULT 'uploading'::"lesson_state" NOT NULL,
	"kind" "lesson_kind" NOT NULL,
	"file_name" text NOT NULL,
	"file_size" bigint NOT NULL,
	"file_type" text NOT NULL,
	"original_key" text NOT NULL,
	"upload_id" text,
	"media_id" uuid,
	"versions" text[] DEFAULT '{}'::text[] NOT NULL,
	"duration_seconds" integer,
	"failure" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "courses_profile_id_id_idx" ON "courses" ("profile_id","id");--> statement-breakpoint
CREATE INDEX "courses_status_id_idx" ON "courses" ("status","id");--> statement-breakpoint
CREATE INDEX "courses_subject_id_idx" ON "courses" ("subject_id");--> statement-breakpoint
CREATE INDEX "lessons_course_id_position_idx" ON "lessons" ("course_id","position");--> statement-breakpoint
CREATE INDEX "lessons_state_updated_at_idx" ON "lessons" ("state","updated_at");--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_profile_id_teacher_profiles_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "teacher_profiles"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_subject_id_subjects_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id");--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_course_id_courses_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE;