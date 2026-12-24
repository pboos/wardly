ALTER TABLE "ward" ADD COLUMN "callings_revision" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "member_ward_id_id_key" ON "member"("ward_id", "id");

-- CreateTable
CREATE TABLE "current_calling" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ward_id" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "member_id" TEXT,
    "sustained" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "current_calling_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "ward" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "current_calling_ward_id_member_id_fkey" FOREIGN KEY ("ward_id", "member_id") REFERENCES "member" ("ward_id", "id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "calling_variant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ward_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "calling_variant_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "ward" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "calling_change" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ward_id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "memo" TEXT NOT NULL DEFAULT '',
    "pray" BOOLEAN NOT NULL DEFAULT false,
    "replaced" BOOLEAN NOT NULL DEFAULT false,
    "task_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "calling_change_ward_id_variant_id_fkey" FOREIGN KEY ("ward_id", "variant_id") REFERENCES "calling_variant" ("ward_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "calling_change_ward_id_member_id_fkey" FOREIGN KEY ("ward_id", "member_id") REFERENCES "member" ("ward_id", "id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "calling_change_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "task" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "current_calling_ward_id_member_id_idx" ON "current_calling"("ward_id", "member_id");

-- CreateIndex
CREATE UNIQUE INDEX "calling_variant_ward_id_id_key" ON "calling_variant"("ward_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "calling_variant_ward_id_name_key" ON "calling_variant"("ward_id", "name");

-- CreateIndex
CREATE INDEX "calling_change_ward_id_member_id_idx" ON "calling_change"("ward_id", "member_id");

-- CreateIndex
CREATE INDEX "calling_change_task_id_idx" ON "calling_change"("task_id");

-- CreateIndex
CREATE UNIQUE INDEX "calling_change_variant_id_position_member_id_key" ON "calling_change"("variant_id", "position", "member_id");
