-- A question can be asked for several roles.
CREATE TABLE "QuestionRole" (
    "questionId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,

    CONSTRAINT "QuestionRole_pkey" PRIMARY KEY ("questionId","roleId")
);

-- CreateIndex
CREATE INDEX "QuestionRole_roleId_idx" ON "QuestionRole"("roleId");

-- AddForeignKey
ALTER TABLE "QuestionRole" ADD CONSTRAINT "QuestionRole_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionRole" ADD CONSTRAINT "QuestionRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Keep every role we already have, before the old column goes.
INSERT INTO "QuestionRole" ("questionId", "roleId") SELECT "id", "roleId" FROM "Question" WHERE "roleId" IS NOT NULL;

-- DropForeignKey
ALTER TABLE "Question" DROP CONSTRAINT "Question_roleId_fkey";

-- DropIndex
DROP INDEX "Question_roleId_status_freshnessScore_idx";

-- AlterTable
ALTER TABLE "Question" DROP COLUMN "roleId";
