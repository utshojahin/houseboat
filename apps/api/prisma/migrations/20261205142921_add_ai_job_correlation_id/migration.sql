-- AlterTable
ALTER TABLE "ai_jobs" ADD COLUMN     "correlation_id" VARCHAR(128);

-- CreateIndex
CREATE INDEX "ai_jobs_correlation_id_idx" ON "ai_jobs"("correlation_id");
