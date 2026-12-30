-- One answer for each wording, shared by every company that asked it.
CREATE TABLE "Answer" (
    "key" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Answer_pkey" PRIMARY KEY ("key")
);

ALTER TABLE "QuestionAction" DROP CONSTRAINT "question_action_known";
ALTER TABLE "QuestionAction" ADD CONSTRAINT "question_action_known" CHECK ("action" IN ('hide', 'restore', 'edit', 'merge', 'note', 'add', 'answer'));
