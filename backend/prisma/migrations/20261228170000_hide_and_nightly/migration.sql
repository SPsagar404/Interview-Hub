-- CreateTable
CREATE TABLE "QuestionAction" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "moderatorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobRun" (
    "name" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "ranAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobRun_pkey" PRIMARY KEY ("name")
);

-- CreateIndex
CREATE INDEX "QuestionAction_questionId_createdAt_idx" ON "QuestionAction"("questionId", "createdAt");

-- AddForeignKey
ALTER TABLE "QuestionAction" ADD CONSTRAINT "QuestionAction_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "QuestionAction" ADD CONSTRAINT "question_action_known" CHECK ("action" IN ('hide', 'restore'));
