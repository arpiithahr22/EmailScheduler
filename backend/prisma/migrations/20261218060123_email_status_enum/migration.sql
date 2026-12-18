/*
  Warnings:

  - The `status` column on the `Email` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('scheduled', 'sent', 'failed');

-- AlterTable
ALTER TABLE "Email" ADD COLUMN     "errorMessage" TEXT,
ADD COLUMN     "hourlyLimit" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "ownerEmail" TEXT,
ADD COLUMN     "previewUrl" TEXT,
DROP COLUMN "status",
ADD COLUMN     "status" "EmailStatus" NOT NULL DEFAULT 'scheduled';

-- CreateIndex
CREATE INDEX "Email_status_scheduledAt_idx" ON "Email"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "Email_ownerEmail_status_idx" ON "Email"("ownerEmail", "status");
