-- AlterTable
-- Additive: keeps every existing user row; null locale = not chosen yet.
ALTER TABLE "user" ADD COLUMN "locale" TEXT;
ALTER TABLE "user" ADD COLUMN "date_format" TEXT NOT NULL DEFAULT 'auto';
