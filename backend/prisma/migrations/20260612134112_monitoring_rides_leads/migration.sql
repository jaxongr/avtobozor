-- CreateEnum
CREATE TYPE "ScrapeSourcePurpose" AS ENUM ('CAR_SALE', 'TAXI');

-- AlterTable
ALTER TABLE "ScrapeSource" ADD COLUMN     "purpose" "ScrapeSourcePurpose" NOT NULL DEFAULT 'CAR_SALE';

-- CreateTable
CREATE TABLE "RidePost" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT,
    "fromCity" TEXT,
    "toCity" TEXT,
    "fromArea" TEXT,
    "toArea" TEXT,
    "departAt" TIMESTAMP(3),
    "departText" TEXT,
    "carModel" TEXT,
    "seats" INTEGER,
    "price" DECIMAL(14,2),
    "currency" TEXT NOT NULL DEFAULT 'UZS',
    "direction" TEXT,
    "phoneEnc" TEXT,
    "phoneHash" TEXT,
    "rawText" TEXT,
    "dedupeHash" TEXT NOT NULL,
    "postedAt" TIMESTAMP(3),
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leadId" TEXT,

    CONSTRAINT "RidePost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "phoneEnc" TEXT NOT NULL,
    "phoneHash" TEXT NOT NULL,
    "name" TEXT,
    "lastFromCity" TEXT,
    "lastToCity" TEXT,
    "carModel" TEXT,
    "ridePostCount" INTEGER NOT NULL DEFAULT 0,
    "sourceRef" TEXT,
    "joinedBot" BOOLEAN NOT NULL DEFAULT false,
    "joinedGroup" BOOLEAN NOT NULL DEFAULT false,
    "optOut" BOOLEAN NOT NULL DEFAULT false,
    "lastAdSmsAt" TIMESTAMP(3),
    "adSmsCount" INTEGER NOT NULL DEFAULT 0,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RidePost_dedupeHash_key" ON "RidePost"("dedupeHash");

-- CreateIndex
CREATE INDEX "RidePost_fromCity_toCity_idx" ON "RidePost"("fromCity", "toCity");

-- CreateIndex
CREATE INDEX "RidePost_phoneHash_idx" ON "RidePost"("phoneHash");

-- CreateIndex
CREATE INDEX "RidePost_sourceId_idx" ON "RidePost"("sourceId");

-- CreateIndex
CREATE INDEX "RidePost_createdAt_idx" ON "RidePost"("createdAt");

-- CreateIndex
CREATE INDEX "RidePost_departAt_idx" ON "RidePost"("departAt");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_phoneHash_key" ON "Lead"("phoneHash");

-- CreateIndex
CREATE INDEX "Lead_joinedBot_idx" ON "Lead"("joinedBot");

-- CreateIndex
CREATE INDEX "Lead_joinedGroup_idx" ON "Lead"("joinedGroup");

-- CreateIndex
CREATE INDEX "Lead_optOut_idx" ON "Lead"("optOut");

-- CreateIndex
CREATE INDEX "Lead_lastAdSmsAt_idx" ON "Lead"("lastAdSmsAt");

-- CreateIndex
CREATE INDEX "Lead_lastSeenAt_idx" ON "Lead"("lastSeenAt");

-- CreateIndex
CREATE INDEX "ScrapeSource_purpose_idx" ON "ScrapeSource"("purpose");

-- AddForeignKey
ALTER TABLE "RidePost" ADD CONSTRAINT "RidePost_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "ScrapeSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RidePost" ADD CONSTRAINT "RidePost_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
