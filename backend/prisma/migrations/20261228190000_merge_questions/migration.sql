-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "mergedIntoId" TEXT;

-- CreateIndex
CREATE INDEX "Question_mergedIntoId_idx" ON "Question"("mergedIntoId");

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A merged question is only a signpost. It must never be shown again.
ALTER TABLE "Question" ADD CONSTRAINT "merged_is_removed" CHECK ("mergedIntoId" IS NULL OR ("status" = 'REMOVED' AND "mergedIntoId" <> "id"));

ALTER TABLE "QuestionAction" DROP CONSTRAINT "question_action_known";
ALTER TABLE "QuestionAction" ADD CONSTRAINT "question_action_known" CHECK ("action" IN ('hide', 'restore', 'edit', 'merge', 'note', 'add'));
