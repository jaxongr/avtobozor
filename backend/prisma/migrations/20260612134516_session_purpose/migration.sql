-- CreateEnum
CREATE TYPE "TelegramSessionPurpose" AS ENUM ('GENERAL', 'CAR_SALE', 'TAXI');

-- AlterTable
ALTER TABLE "TelegramSession" ADD COLUMN     "purpose" "TelegramSessionPurpose" NOT NULL DEFAULT 'GENERAL';

-- CreateIndex
CREATE INDEX "TelegramSession_purpose_idx" ON "TelegramSession"("purpose");
