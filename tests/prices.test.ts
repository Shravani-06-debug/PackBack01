import { it, expect } from "vitest";
import { db } from "../src/lib/db";
import { price } from "../src/lib/prices";
it("preserves snapshots when prices change", async () => {
  await db
    .$transaction(async (t) => {
      const old = await t.depositLine.findFirstOrThrow({
        where: { materialId: "paper" },
      });
      await t.price.create({ data: { materialId: "paper", buyRate: 999 } });
      expect((await price(t, "paper")).buyRate).toBe(999);
      expect(
        (await t.depositLine.findUniqueOrThrow({ where: { id: old.id } }))
          .rateSnapshot,
      ).toBe(old.rateSnapshot);
      throw Error("rollback");
    })
    .catch((e) => {
      if (e.message !== "rollback") throw e;
    });
});
