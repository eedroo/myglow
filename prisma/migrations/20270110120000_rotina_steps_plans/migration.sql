-- CreateTable
CREATE TABLE "RotinaStep" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RotinaStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RotinaStepCheck" (
    "stepId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "occurrence" DATE NOT NULL,
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RotinaStepCheck_pkey" PRIMARY KEY ("stepId","occurrence")
);

-- CreateTable
CREATE TABLE "RotinaPlan" (
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "occurrence" DATE NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RotinaPlan_pkey" PRIMARY KEY ("taskId","occurrence")
);

-- CreateIndex
CREATE INDEX "RotinaStep_taskId_position_idx" ON "RotinaStep"("taskId", "position");

-- CreateIndex
CREATE INDEX "RotinaStepCheck_userId_occurrence_idx" ON "RotinaStepCheck"("userId", "occurrence");

-- CreateIndex
CREATE INDEX "RotinaPlan_userId_occurrence_idx" ON "RotinaPlan"("userId", "occurrence");

-- AddForeignKey
ALTER TABLE "RotinaStep" ADD CONSTRAINT "RotinaStep_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "RotinaTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RotinaStepCheck" ADD CONSTRAINT "RotinaStepCheck_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "RotinaStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RotinaPlan" ADD CONSTRAINT "RotinaPlan_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "RotinaTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

