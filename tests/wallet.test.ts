import { it, expect } from "vitest";
import { readFileSync, unlinkSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { act } from "../src/lib/actions";
it("credits once and serializes simultaneous withdrawals", async () => {
  const file = crypto.randomUUID() + ".db";
  const db = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: "file:./" + file }),
  });
  try {
    for (const sql of readFileSync(
      "prisma/migrations/001_init/migration.sql",
      "utf8",
    ).split(";"))
      if (sql.trim()) await db.$executeRawUnsafe(sql);
    const u = await db.user.create({
      data: { role: "Resident", phone: "9000000001" },
    });
    const d = await db.deposit.create({
      data: { residentId: u.id, status: "AWAITING_OTP" },
    });
    await db.depositLine.create({
      data: {
        depositId: d.id,
        grams: 6000,
        grade: "A",
        materialId: "paper",
        amountPaise: 6000,
      },
    });
    const confirm = () =>
      db.$transaction((t) =>
        act(t, u, { op: "confirm", id: d.id, otp: "123456" }),
      );
    await confirm();
    await expect(confirm()).rejects.toThrow();
    expect(await db.ledgerEntry.count()).toBe(1);
    const take = () =>
      db.$transaction((t) =>
        act(t, u, { op: "withdraw", key: crypto.randomUUID(), rupees: "50" }),
      );
    const results = await Promise.allSettled([take(), take()]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      (await db.ledgerEntry.aggregate({ _sum: { amountPaise: true } }))._sum
        .amountPaise,
    ).toBe(1000);
  } finally {
    await db.$disconnect();
    unlinkSync(file);
  }
}, 15000);
