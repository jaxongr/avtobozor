-- CreateEnum
CREATE TYPE "ServiceClientStatus" AS ENUM ('ACTIVE', 'EXPIRING', 'EXPIRED', 'RENEWED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReminderChannel" AS ENUM ('SMS', 'BOT');

-- CreateTable
CREATE TABLE "ServiceType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "defaultDays" INTEGER NOT NULL DEFAULT 365,
    "price" DECIMAL(14,2),
    "reminderDays" JSONB NOT NULL DEFAULT '[7,3,1]',
    "smsTemplate" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceClient" (
    "id" TEXT NOT NULL,
    "serviceTypeId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phoneEnc" TEXT NOT NULL,
    "phoneHash" TEXT NOT NULL,
    "carInfo" TEXT,
    "plateNumber" TEXT,
    "amount" DECIMAL(14,2),
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "ServiceClientStatus" NOT NULL DEFAULT 'ACTIVE',
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReminderLog" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "channel" "ReminderChannel" NOT NULL,
    "daysBefore" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "error" TEXT,

    CONSTRAINT "ReminderLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ServiceType_slug_key" ON "ServiceType"("slug");

-- CreateIndex
CREATE INDEX "ServiceType_active_idx" ON "ServiceType"("active");

-- CreateIndex
CREATE INDEX "ServiceClient_serviceTypeId_idx" ON "ServiceClient"("serviceTypeId");

-- CreateIndex
CREATE INDEX "ServiceClient_status_idx" ON "ServiceClient"("status");

-- CreateIndex
CREATE INDEX "ServiceClient_endDate_idx" ON "ServiceClient"("endDate");

-- CreateIndex
CREATE INDEX "ServiceClient_phoneHash_idx" ON "ServiceClient"("phoneHash");

-- CreateIndex
CREATE INDEX "ReminderLog_clientId_idx" ON "ReminderLog"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderLog_clientId_channel_daysBefore_key" ON "ReminderLog"("clientId", "channel", "daysBefore");

-- AddForeignKey
ALTER TABLE "ServiceClient" ADD CONSTRAINT "ServiceClient_serviceTypeId_fkey" FOREIGN KEY ("serviceTypeId") REFERENCES "ServiceType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "ServiceClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
