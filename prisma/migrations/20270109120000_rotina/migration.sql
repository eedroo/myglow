-- CreateEnum
CREATE TYPE "RotinaFrequency" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "RotinaDayPart" AS ENUM ('MORNING', 'AFTERNOON', 'EVENING', 'ANYTIME');

-- CreateTable
CREATE TABLE "RotinaList" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "color" VARCHAR(12) NOT NULL,
    "icon" VARCHAR(16) NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RotinaList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RotinaTask" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "listId" TEXT NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "notes" VARCHAR(500),
    "frequency" "RotinaFrequency" NOT NULL,
    "interval" INTEGER NOT NULL DEFAULT 1,
    "weekdays" INTEGER[],
    "monthDay" INTEGER,
    "dayPart" "RotinaDayPart" NOT NULL DEFAULT 'ANYTIME',
    "minutes" INTEGER,
    "startDate" DATE NOT NULL,
    "position" INTEGER NOT NULL,
    "pausedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RotinaTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RotinaCheck" (
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "occurrence" DATE NOT NULL,
    "doneOn" DATE NOT NULL,
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RotinaCheck_pkey" PRIMARY KEY ("taskId","occurrence")
);

-- CreateIndex
CREATE INDEX "RotinaList_userId_position_idx" ON "RotinaList"("userId", "position");

-- CreateIndex
CREATE INDEX "RotinaTask_userId_listId_position_idx" ON "RotinaTask"("userId", "listId", "position");

-- CreateIndex
CREATE INDEX "RotinaCheck_userId_occurrence_idx" ON "RotinaCheck"("userId", "occurrence");

-- AddForeignKey
ALTER TABLE "RotinaList" ADD CONSTRAINT "RotinaList_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RotinaTask" ADD CONSTRAINT "RotinaTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RotinaTask" ADD CONSTRAINT "RotinaTask_listId_fkey" FOREIGN KEY ("listId") REFERENCES "RotinaList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RotinaCheck" ADD CONSTRAINT "RotinaCheck_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "RotinaTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RotinaCheck" ADD CONSTRAINT "RotinaCheck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

