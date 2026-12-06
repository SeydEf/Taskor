-- AlterTable
ALTER TABLE "ScheduleEvent" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "ScheduleEvent_status_sortOrder_idx" ON "ScheduleEvent"("status", "sortOrder");
