-- CreateTable
CREATE TABLE "Society" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL DEFAULT ''
);

-- CreateTable
CREATE TABLE "CollectionPoint" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "partnerName" TEXT NOT NULL DEFAULT '',
    "capacityGrams" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT '',
    "societyId" TEXT,
    "pointId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "Material" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL DEFAULT '',
    "stream" TEXT NOT NULL DEFAULT '',
    "acceptanceRules" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT ''
);

-- CreateTable
CREATE TABLE "Price" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "materialId" TEXT NOT NULL DEFAULT '',
    "buyRate" INTEGER NOT NULL DEFAULT 0,
    "expectedSellRate" INTEGER NOT NULL DEFAULT 0,
    "validFrom" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sponsor" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "Deposit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "residentId" TEXT NOT NULL DEFAULT '',
    "pointId" TEXT NOT NULL DEFAULT '',
    "attendantId" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "DepositLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "depositId" TEXT NOT NULL DEFAULT '',
    "materialId" TEXT NOT NULL DEFAULT '',
    "grams" INTEGER NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "grade" TEXT NOT NULL DEFAULT '',
    "rateSnapshot" INTEGER NOT NULL DEFAULT 0,
    "amountPaise" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT NOT NULL DEFAULT ''
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL DEFAULT '',
    "type" TEXT NOT NULL DEFAULT '',
    "amountPaise" INTEGER NOT NULL DEFAULT 0,
    "referenceId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Bag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "pointId" TEXT NOT NULL DEFAULT '',
    "materialId" TEXT NOT NULL DEFAULT '',
    "grams" INTEGER NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT '',
    "pickupId" TEXT
);

-- CreateTable
CREATE TABLE "DepositBag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lineId" TEXT NOT NULL,
    "bagId" TEXT NOT NULL DEFAULT ''
);

-- CreateTable
CREATE TABLE "Pickup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "driverId" TEXT NOT NULL DEFAULT '',
    "pointId" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Intake" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bagId" TEXT NOT NULL,
    "receivedGrams" INTEGER NOT NULL DEFAULT 0,
    "rejectGrams" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "Lot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "materialId" TEXT NOT NULL DEFAULT '',
    "grams" INTEGER NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "route" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT ''
);

-- CreateTable
CREATE TABLE "LotSource" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lotId" TEXT NOT NULL DEFAULT '',
    "bagId" TEXT NOT NULL,
    "grams" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "Sale" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lotId" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL DEFAULT '',
    "sentGrams" INTEGER NOT NULL DEFAULT 0,
    "acceptedGrams" INTEGER NOT NULL DEFAULT 0,
    "ratePaise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT '',
    "reason" TEXT NOT NULL DEFAULT '',
    "receipt" TEXT NOT NULL DEFAULT '',
    "processed" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "Flag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL DEFAULT '',
    "severity" TEXT NOT NULL DEFAULT '',
    "referenceId" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT ''
);

-- CreateTable
CREATE TABLE "Event" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entityType" TEXT NOT NULL DEFAULT '',
    "entityId" TEXT NOT NULL DEFAULT '',
    "action" TEXT NOT NULL DEFAULT '',
    "actorId" TEXT NOT NULL DEFAULT '',
    "data" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prevHash" TEXT NOT NULL DEFAULT '',
    "hash" TEXT NOT NULL DEFAULT ''
);

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_referenceId_key" ON "LedgerEntry"("referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "Bag_code_key" ON "Bag"("code");

-- CreateIndex
CREATE UNIQUE INDEX "DepositBag_lineId_key" ON "DepositBag"("lineId");

-- CreateIndex
CREATE UNIQUE INDEX "Intake_bagId_key" ON "Intake"("bagId");

-- CreateIndex
CREATE UNIQUE INDEX "LotSource_bagId_key" ON "LotSource"("bagId");

-- CreateIndex
CREATE UNIQUE INDEX "Sale_lotId_key" ON "Sale"("lotId");
