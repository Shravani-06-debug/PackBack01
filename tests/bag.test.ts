import { it, expect } from "vitest";
import { allocation } from "../src/lib/transport";
import { act } from "../src/lib/actions";
import { db } from "../src/lib/db";
it("caps lot mass and consumes a source once", async () => {
  expect(allocation(1200, 50, 1000)).toBe(1000);
  expect(allocation(950, 50, 1000)).toBe(900);
  await expect(
    db.$transaction(async (t) => {
      const b = await t.bag.create({
        data: { code: "PB-TEST", grams: 1000, status: "RECEIVED" },
      });
      await t.intake.create({ data: { bagId: b.id, receivedGrams: 900 } });
      const u = await t.user.findUniqueOrThrow({ where: { id: "Sorter0" } });
      const f = { op: "sort", id: b.code, route: "recycle" };
      await act(t, u, f);
      await expect(act(t, u, f)).rejects.toThrow();
      expect(
        (await t.lotSource.findUniqueOrThrow({ where: { bagId: b.id } })).grams,
      ).toBe(900);
      throw Error("rollback");
    }),
  ).rejects.toThrow("rollback");
});
