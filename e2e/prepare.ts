import { db } from "../src/lib/db";
import { readFileSync } from "node:fs";
import { seed } from "../src/lib/seed";
async function prepare() {
  if (process.env.DATABASE_URL !== "file:./playwright.db") throw Error();
  if (
    !(
      await db.$queryRawUnsafe<unknown[]>(
        "SELECT name FROM sqlite_master WHERE name='User'",
      )
    ).length
  )
    for (const sql of readFileSync(
      "prisma/migrations/001_init/migration.sql",
      "utf8",
    ).split(";"))
      if (sql.trim()) await db.$executeRawUnsafe(sql);
  const old = await db.$queryRawUnsafe<unknown[]>(
    "SELECT name FROM sqlite_master WHERE name='LotSource_bagId_key'",
  );
  if (old.length)
    for (const sql of readFileSync(
      "prisma/migrations/002_lot_portions/migration.sql",
      "utf8",
    ).split(";"))
      if (sql.trim()) await db.$executeRawUnsafe(sql);
  await seed(true);
}
prepare().finally(() => db.$disconnect());
