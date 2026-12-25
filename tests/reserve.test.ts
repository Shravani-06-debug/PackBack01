import { it, expect } from "vitest";
import { db } from "../src/lib/db";
import { reserve, hold } from "../src/lib/reserve";
it("prevents overselling or competing holds", async () => {
  await expect(
    db.$transaction(async (t) => {
      const l = await t.lot.create({
        data: { route: "reuse", quantity: 4, status: "LISTED" },
      });
      await reserve(t, l.id, "b", "3");
      await expect(reserve(t, l.id, "b", "2")).rejects.toThrow();
      await expect(reserve(t, l.id, "other", "1")).rejects.toThrow();
      expect((await hold(t, l.id)).count).toBe(3);
      throw Error("rollback");
    }),
  ).rejects.toThrow("rollback");
});
