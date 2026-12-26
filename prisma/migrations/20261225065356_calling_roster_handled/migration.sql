ALTER TABLE "task" ADD COLUMN "calling_roster_handled" BOOLEAN NOT NULL DEFAULT false;

UPDATE "task" SET "calling_roster_handled" = true
WHERE "type" IN ('calling', 'calling_release') AND "completed_at" IS NOT NULL;
