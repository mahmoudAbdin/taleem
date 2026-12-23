CREATE TYPE "teacher_status" AS ENUM('draft', 'pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" text PRIMARY KEY,
	"name_ar" text NOT NULL,
	"name_en" text NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teacher_profiles" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"user_id" uuid NOT NULL UNIQUE,
	"status" "teacher_status" DEFAULT 'draft'::"teacher_status" NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"school" text DEFAULT '' NOT NULL,
	"years_experience" integer,
	"photo_id" uuid,
	"submitted_at" timestamp with time zone,
	"reviewed_at" timestamp with time zone,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teacher_subjects" (
	"profile_id" uuid,
	"subject_id" text,
	CONSTRAINT "teacher_subjects_pkey" PRIMARY KEY("profile_id","subject_id")
);
--> statement-breakpoint
CREATE INDEX "teacher_profiles_status_id_idx" ON "teacher_profiles" ("status","id");--> statement-breakpoint
CREATE INDEX "teacher_subjects_subject_id_idx" ON "teacher_subjects" ("subject_id");--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD CONSTRAINT "teacher_profiles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "teacher_subjects" ADD CONSTRAINT "teacher_subjects_profile_id_teacher_profiles_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "teacher_profiles"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "teacher_subjects" ADD CONSTRAINT "teacher_subjects_subject_id_subjects_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id");--> statement-breakpoint
INSERT INTO "subjects" ("id", "name_ar", "name_en", "position") VALUES
	('arabic', 'اللغة العربية', 'Arabic', 1),
	('english', 'اللغة الإنجليزية', 'English', 2),
	('maths', 'الرياضيات', 'Maths', 3),
	('physics', 'الفيزياء', 'Physics', 4),
	('chemistry', 'الكيمياء', 'Chemistry', 5),
	('biology', 'الأحياء', 'Biology', 6),
	('geography', 'الجغرافيا', 'Geography', 7),
	('history', 'التاريخ', 'History', 8),
	('islamic-studies', 'التربية الإسلامية', 'Islamic Studies', 9),
	('computer', 'علوم الحاسوب', 'Computer Science', 10);
