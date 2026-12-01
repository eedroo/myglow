-- CreateEnum
CREATE TYPE "RitualSlot" AS ENUM ('MORNING', 'NIGHT');

-- CreateEnum
CREATE TYPE "RitualHabitKind" AS ENUM ('CUSTOM', 'BANISH');

-- CreateTable
CREATE TABLE "RitualHabit" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slot" "RitualSlot" NOT NULL,
    "kind" "RitualHabitKind" NOT NULL DEFAULT 'CUSTOM',
    "name" VARCHAR(60) NOT NULL,
    "durationSec" INTEGER,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RitualHabit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RitualHabitLog" (
    "habitId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "doneAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RitualHabitLog_pkey" PRIMARY KEY ("habitId","date")
);

-- CreateIndex
CREATE INDEX "RitualHabit_userId_slot_position_idx" ON "RitualHabit"("userId", "slot", "position");

-- CreateIndex
CREATE INDEX "RitualHabitLog_userId_date_idx" ON "RitualHabitLog"("userId", "date");

-- AddForeignKey
ALTER TABLE "RitualHabit" ADD CONSTRAINT "RitualHabit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RitualHabitLog" ADD CONSTRAINT "RitualHabitLog_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "RitualHabit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

