ALTER TABLE "courses" ADD COLUMN "removal_reason" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "removed_by" uuid;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "removal_reason" text;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "removed_by" uuid;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_removed_by_users_id_fkey" FOREIGN KEY ("removed_by") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_removed_by_users_id_fkey" FOREIGN KEY ("removed_by") REFERENCES "users"("id") ON DELETE SET NULL;