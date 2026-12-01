-- O Foco no corpo saiu do MYGLOW (app próprio) e o peso já não se regista: apagam-se as tabelas do corpo,
-- o peso semanal (Week.weightGrams) e a autorização do Guia para ler o corpo (User.guideIncludeBody).

-- DropForeignKey
ALTER TABLE "BodyGoal" DROP CONSTRAINT "BodyGoal_userId_fkey";

-- DropForeignKey
ALTER TABLE "BodyWeightEntry" DROP CONSTRAINT "BodyWeightEntry_userId_fkey";

-- DropForeignKey
ALTER TABLE "Exercise" DROP CONSTRAINT "Exercise_ownerId_fkey";

-- DropForeignKey
ALTER TABLE "FitnessPrefs" DROP CONSTRAINT "FitnessPrefs_userId_fkey";

-- DropForeignKey
ALTER TABLE "FitnessProgram" DROP CONSTRAINT "FitnessProgram_userId_fkey";

-- DropForeignKey
ALTER TABLE "FitnessSession" DROP CONSTRAINT "FitnessSession_userId_fkey";

-- DropForeignKey
ALTER TABLE "FitnessSession" DROP CONSTRAINT "FitnessSession_workoutId_fkey";

-- DropForeignKey
ALTER TABLE "FitnessWorkout" DROP CONSTRAINT "FitnessWorkout_programId_fkey";

-- DropForeignKey
ALTER TABLE "SessionSet" DROP CONSTRAINT "SessionSet_exerciseId_fkey";

-- DropForeignKey
ALTER TABLE "SessionSet" DROP CONSTRAINT "SessionSet_sessionId_fkey";

-- DropForeignKey
ALTER TABLE "WorkoutItem" DROP CONSTRAINT "WorkoutItem_exerciseId_fkey";

-- DropForeignKey
ALTER TABLE "WorkoutItem" DROP CONSTRAINT "WorkoutItem_workoutId_fkey";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "guideIncludeBody";

-- AlterTable
ALTER TABLE "Week" DROP COLUMN "weightGrams";

-- DropTable
DROP TABLE "BodyGoal";

-- DropTable
DROP TABLE "BodyWeightEntry";

-- DropTable
DROP TABLE "Exercise";

-- DropTable
DROP TABLE "FitnessPrefs";

-- DropTable
DROP TABLE "FitnessProgram";

-- DropTable
DROP TABLE "FitnessSession";

-- DropTable
DROP TABLE "FitnessWorkout";

-- DropTable
DROP TABLE "SessionSet";

-- DropTable
DROP TABLE "WorkoutItem";

-- DropEnum
DROP TYPE "BodyGoalDirection";

-- DropEnum
DROP TYPE "ExerciseMeasure";

-- DropEnum
DROP TYPE "ExerciseSource";

-- DropEnum
DROP TYPE "ProgramKind";

