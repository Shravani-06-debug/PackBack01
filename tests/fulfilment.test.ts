import { expect, it } from "vitest";
import { act } from "../src/lib/actions";
import { db } from "../src/lib/db";
import { jobs } from "../src/lib/door";
it("keeps pickup ownership, cancellation and assignment consistent", async () => {
  await expect(
    db.$transaction(async (t) => {
      const get = (id: string) => t.user.findUniqueOrThrow({ where: { id } });
      const resident = await get("Resident0"),
        admin = await get("Admin0"),
        driver = await get("Driver0");
      const id = crypto.randomUUID();
      await act(t, resident, {
        op: "door",
        key: id,
        grams: "11000",
        address: "Demo street",
      });
      await expect(
        act(t, await get("Resident1"), { op: "doorCancel", id }),
      ).rejects.toThrow();
      await act(t, admin, {
        op: "doorAssign",
        id,
        point: "p0",
        driver: driver.id,
      });
      await expect(
        act(t, resident, { op: "doorCancel", id }),
      ).rejects.toThrow();
      await expect(act(t, driver, { op: "doorDeliver", id })).rejects.toThrow();
      await act(t, driver, { op: "doorCollect", id });
      await act(t, driver, { op: "doorDeliver", id });
      await expect(
        act(t, await get("Attendant1"), { op: "doorWeigh", id }),
      ).rejects.toThrow();
      expect((await jobs(t)).find((j) => j.id === id)?.status).toBe(
        "DELIVERED",
      );
      throw Error("rollback");
    }),
  ).rejects.toThrow("rollback");
});
it("requires rejection reasons and separate processing confirmation", async () => {
  await expect(
    db.$transaction(async (t) => {
      const buyer = await t.user.findUniqueOrThrow({ where: { id: "Buyer0" } });
      for (const accepted of ["0", "500"]) {
        const { id } = await t.sale.create({
          data: {
            lotId: crypto.randomUUID(),
            buyerId: buyer.id,
            status: "DISPATCHED",
            sentGrams: 1000,
          },
        });
        const f = { op: "accept", id, accepted, reason: "", receipt: "D-23" };
        await expect(act(t, buyer, f)).rejects.toThrow("reason");
        await act(t, buyer, { ...f, reason: "Damaged" });
        const sale = await t.sale.findUniqueOrThrow({ where: { id } });
        expect(sale.processed).toBe(false);
        expect(sale.status).toBe(
          accepted === "0" ? "REJECTED" : "PARTLY_ACCEPTED",
        );
        await expect(act(t, buyer, f)).rejects.toThrow();
        const process = () => act(t, buyer, { id, op: "process" });
        if (accepted === "500") await process();
        await expect(process()).rejects.toThrow();
      }
      throw Error("rollback");
    }),
  ).rejects.toThrow("rollback");
});
