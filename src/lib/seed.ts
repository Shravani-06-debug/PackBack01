import { catalog } from "./prices";
import { db, Tx } from "./db";
import { log } from "./log";
export const roles = [
  "Resident",
  "Attendant",
  "Driver",
  "Sorter",
  "Buyer",
  "Admin",
] as const;
export async function seed(reset = false) {
  await db.$transaction(
    async (t: Tx) => {
      if ((await t.user.count()) && !reset) return catalog(t);
      if (reset)
        for (const table of [
          "Event",
          "Flag",
          "Sale",
          "LotSource",
          "Lot",
          "Intake",
          "Pickup",
          "DepositBag",
          "Bag",
          "LedgerEntry",
          "DepositLine",
          "Deposit",
          "Price",
          "Material",
          "User",
          "CollectionPoint",
          "Society",
        ])
          await t.$executeRawUnsafe('DELETE FROM "' + table + '"');
      for (const name of ["Gulmohar", "Lake View"])
        await t.society.create({ data: { id: name, name } });
      for (const [i, partnerName] of [
        "Green Corner",
        "Sunrise Stores",
        "Patil Paper Mart",
      ].entries())
        await t.collectionPoint.create({
          data: { id: "p" + i, partnerName, capacityGrams: 50000 },
        });
      let n = 0;
      for (const role of roles)
        for (
          let i = 0;
          i <
          (role === "Resident"
            ? 30
            : ["Buyer", "Attendant"].includes(role)
              ? 3
              : 1);
          i++
        )
          await t.user.create({
            data: {
              id: role + i,
              role,
              phone: String(9000000001 + n++),
              name: i
                ? role + " " + (i + 1)
                : {
                    Resident: "Asha Rao",
                    Attendant: "Dev Shah",
                    Admin: "Mira Kale",
                    Driver: "Ali Khan",
                    Sorter: "Nila Roy",
                    Buyer: "Loop Works",
                  }[role],
              pointId: role === "Attendant" ? "p" + i : null,
              societyId:
                role === "Resident" ? (i % 2 ? "Lake View" : "Gulmohar") : null,
            },
          });
      await t.material.create({
        data: {
          id: "paper",
          name: "Newspaper",
          unit: "kg",
          stream: "recycle",
          icon: "📰",
          acceptanceRules: "Dry stacks only. No wet paper.",
        },
      });
      await t.price.create({
        data: {
          materialId: "paper",
          buyRate: 1000,
          expectedSellRate: 1500,
          validFrom: new Date(0),
        },
      });
      await catalog(t);
      for (let i = 60; i > 0; i--) {
        const createdAt = new Date(Date.now() - i * 86400000),
          residentId = "Resident" + (i % 30),
          pointId = "p" + (i % 3),
          attendantId = "Attendant" + (i % 3),
          grams = 2000 + 100 * i,
          materialId = "paper",
          amountPaise = grams;
        const { id: depositId } = await t.deposit.create({
          data: {
            createdAt,
            residentId,
            pointId,
            attendantId,
            status: "CONFIRMED",
          },
        });
        const line = await t.depositLine.create({
          data: {
            depositId,
            grams,
            materialId,
            grade: "A",
            rateSnapshot: 1000,
            amountPaise,
          },
        });
        await t.ledgerEntry.create({
          data: {
            userId: residentId,
            referenceId: depositId,
            amountPaise,
            type: "Deposit",
            createdAt,
          },
        });
        const pickup = await t.pickup.create({
          data: {
            driverId: "Driver0",
            pointId,
            status: "COLLECTED",
            createdAt,
          },
        });
        const { id: bagId } = await t.bag.create({
          data: {
            pointId,
            materialId,
            grams,
            status: "SORTED",
            pickupId: pickup.id,
            code: "PB-H" + i,
          },
        });
        await t.depositBag.create({ data: { lineId: line.id, bagId } });
        await t.intake.create({ data: { bagId, receivedGrams: grams } });
        const { id: lotId } = await t.lot.create({
          data: { materialId, grams, route: "recycle", status: "SOLD" },
        });
        await t.lotSource.create({ data: { lotId, bagId, grams } });
        const sale = await t.sale.create({
          data: {
            buyerId: "Buyer0",
            processed: true,
            lotId,
            sentGrams: grams,
            acceptedGrams: grams,
            ratePaise: 1500,
            status: "ACCEPTED",
          },
        });
        for (const [actor, entity, id, status] of [
          [attendantId, "Deposit", depositId, "DRAFT"],
          [attendantId, "Deposit", depositId, "AWAITING_OTP"],
          [residentId, "Deposit", depositId, "CONFIRMED"],
          [attendantId, "Bag", bagId, "OPEN"],
          [attendantId, "Bag", bagId, "SEALED"],
          ["Driver0", "Bag", bagId, "PICKED_UP"],
          ["Sorter0", "Bag", bagId, "RECEIVED"],
          ["Sorter0", "Bag", bagId, "SORTED"],
          ["Sorter0", "Lot", lotId, "OPEN"],
          ["Sorter0", "Lot", lotId, "LISTED"],
          ["Admin0", "Sale", sale.id, "DISPATCHED"],
          ["Admin0", "Lot", lotId, "SOLD"],
          ["Buyer0", "Sale", sale.id, "ACCEPTED"],
          ["Buyer0", "Sale", sale.id, "PROCESSED"],
        ])
          await log(t, actor, entity, id, status, { grams }, createdAt);
      }
    },
    { timeout: 90000 },
  );
}
