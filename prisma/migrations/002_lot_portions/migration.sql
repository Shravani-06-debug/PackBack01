CREATE UNIQUE INDEX "LotSource_bagId_lotId_key" ON "LotSource"("bagId", "lotId");
DROP INDEX "LotSource_bagId_key";