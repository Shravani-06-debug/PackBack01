import { it, expect } from "vitest";
import { amount, act } from "../src/lib/actions";
import { db } from "../src/lib/db";
it("grades, rounding, invalid weights and pieces", () => {
  expect(amount(1234, 0, "A", 1400)).toBe(1728);
  expect(amount(1000, 0, "B", 1400)).toBe(980);
  expect(amount(500, 2, "A", 400)).toBe(800);
  expect(amount(500, 0, "Reject", 400)).toBe(0);
  for (const n of [0, -1, 0.5, NaN])
    expect(() => amount(n, 0, "A", 1400)).toThrow();
});
it("blocks other roles and duplicate submits", async () => {
  await expect(
    db.$transaction(async (t) => {
      const a = await t.user.findUniqueOrThrow({ where: { id: "Attendant0" } });
      const r = await t.user.findUniqueOrThrow({ where: { id: "Resident0" } });
      const f = { op: "find", key: crypto.randomUUID(), phone: r.phone };
      await expect(act(t, r, f)).rejects.toThrow();
      await act(t, a, f);
      await act(t, a, f);
      expect(await t.deposit.count({ where: { id: f.key } })).toBe(1);
      throw Error("rollback");
    }),
  ).rejects.toThrow("rollback");
});
