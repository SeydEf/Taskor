-- DropForeignKey
ALTER TABLE "ScheduleEvent" DROP CONSTRAINT "ScheduleEvent_taskId_fkey";

-- AlterTable
ALTER TABLE "ScheduleEvent" DROP COLUMN "taskId",
ADD COLUMN     "color" TEXT,
ADD COLUMN     "priority" "Priority" NOT NULL DEFAULT 'MEDIUM';
