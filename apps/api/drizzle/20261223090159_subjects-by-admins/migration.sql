ALTER TABLE "subjects" ADD COLUMN "hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_name_ar_idx" ON "subjects" (lower("name_ar"));--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_name_en_idx" ON "subjects" (lower("name_en"));