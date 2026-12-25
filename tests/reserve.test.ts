import { it, expect } from "vitest";
import { db } from "../src/lib/db";
import { reserve, hold } from "../src/lib/reserve";
it("prevents overselling or competing holds", async () => {
  await expect(
    db.$transaction(async (t) => {
      const l = await t.lot.create({
        data: { route: "reuse", grams: 1001, quantity: 4, status: "LISTED" },
      });
      await t.lotSource.create({
        data: { lotId: l.id, bagId: "test-bag", grams: 1001 },
      });
      await reserve(t, l.id, "b", "3");
      const parts = await t.lotSource.findMany({
        where: { bagId: "test-bag" },
      });
      expect(parts.reduce((n, p) => n + p.grams, 0)).toBe(1001);
      const rest = parts.find((p) => p.lotId !== l.id)!;
      await expect(reserve(t, rest.lotId, "other", "2")).rejects.toThrow();
      await reserve(t, rest.lotId, "other", "1");
      expect((await hold(t, rest.lotId)).count).toBe(1);
      await expect(reserve(t, l.id, "b", "2")).rejects.toThrow();
      await expect(reserve(t, l.id, "other", "1")).rejects.toThrow();
      expect((await hold(t, l.id)).count).toBe(3);
      throw Error("rollback");
    }),
  ).rejects.toThrow("rollback");
});
