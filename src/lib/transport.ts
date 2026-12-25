import type { Deposit, DepositLine, User, Bag } from "@prisma/client";
import { Tx } from "./db";
import { log } from "./log";
import { positive, integer } from "./prices";
import { z } from "zod";
import { check, type Fields } from "./check";
export async function pack(t: Tx, d: Deposit, lines: DepositLine[]) {
  for (const l of lines.filter((l) => l.grade !== "Reject")) {
    const where = {
      pointId: d.pointId,
      materialId: l.materialId,
      status: "OPEN",
    };
    let b = await t.bag.findFirst({ where });
    if (!b) {
      b = await t.bag.create({
        data: {
          ...where,
          code: "PB-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
        },
      });
      await log(t, d.residentId, "Bag", b.id, "OPEN");
    }
    await t.bag.update({
      where: { id: b.id },
      data: {
        grams: { increment: l.grams },
        quantity: { increment: l.quantity },
      },
    });
    await t.depositBag.create({ data: { lineId: l.id, bagId: b.id } });
    await log(t, d.residentId, "Bag", b.id, "ADDED", {
      line: l.id,
      grams: l.grams,
    });
  }
}
export function allocation(received: number, reject: number, declared: number) {
  check(reject <= received);
  return Math.min(declared, received - reject);
}
export async function transport(t: Tx, u: User, f: Fields) {
  const role = (r: string) => check(u.active && u.role === r);
  async function move(
    b: Bag,
    status: "SEALED" | "PICKED_UP" | "RECEIVED" | "SORTED",
    data: unknown = {},
  ) {
    await t.bag.update({
      where: { id: b.id, status: b.status },
      data: { status },
    });
    await log(t, u.id, "Bag", b.id, status, data);
  }
  if (f.op === "assign") {
    role("Admin");
    const driver = await t.user.findFirstOrThrow({
      where: { id: f.driver, role: "Driver", active: true },
    });
    const pickup = await t.pickup.create({
      data: { pointId: f.id, driverId: driver.id, status: "ASSIGNED" },
    });
    const rows = await t.bag.updateMany({
      where: { pointId: f.id, status: "SEALED", pickupId: null },
      data: { pickupId: pickup.id },
    });
    check(rows.count);
    await log(t, u.id, "Pickup", pickup.id, "ASSIGNED", { driver: driver.id });
    return;
  }
  if (f.op === "collect") {
    role("Driver");
    await t.pickup.update({
      where: { id: f.id, driverId: u.id, status: "ASSIGNED" },
      data: { status: "COLLECTED" },
    });
    for (const b of await t.bag.findMany({ where: { pickupId: f.id } })) {
      check(b.status === "SEALED");
      await move(b, "PICKED_UP", { pickup: f.id });
    }
    return;
  }
  if (f.op === "receive")
    check(
      f.code?.trim().toUpperCase() === f.id,
      "Check the bag code against this label.",
    );
  const b = await t.bag.findUniqueOrThrow({
    where: {
      code: z
        .string()
        .trim()
        .toUpperCase()
        .parse(f.code || f.id),
    },
  });
  if (f.op === "seal") {
    role("Attendant");
    check(u.pointId === b.pointId && b.status === "OPEN");
    return move(b, "SEALED");
  }
  role("Sorter");
  if (f.op === "receive") {
    check(
      b.status === "PICKED_UP" && f.id === b.code,
      "Check the bag code against this label.",
    );
    const receivedGrams = positive.parse(f.received),
      rejectGrams = integer.max(receivedGrams).parse(f.reject);
    const intake = await t.intake.create({
      data: { bagId: b.id, receivedGrams, rejectGrams },
    });
    if (Math.abs(receivedGrams - b.grams) * 100 > b.grams * 3)
      await t.flag.create({
        data: {
          referenceId: b.id,
          type: "Intake mismatch",
          severity: "Review",
          status: "OPEN",
          note:
            b.code +
            " · " +
            b.grams +
            " g declared / " +
            receivedGrams +
            " g received",
        },
      });
    return move(b, "RECEIVED", intake);
  }
  check(f.op === "sort" && b.status === "RECEIVED");
  const i = await t.intake.findUniqueOrThrow({ where: { bagId: b.id } });
  const grams = allocation(i.receivedGrams, i.rejectGrams, b.grams);
  const route = z.enum(["reuse", "recycle"]).parse(f.route);
  const quantity =
    route === "reuse" ? positive.max(b.quantity).parse(f.quantity) : 0;
  if (grams) {
    check(
      quantity <= grams,
      "The piece count exceeds the usable weight in grams.",
    );
    const lot = await t.lot.create({
      data: {
        materialId: b.materialId,
        route,
        grams,
        quantity,
        status: "OPEN",
      },
    });
    await t.lotSource.create({ data: { lotId: lot.id, bagId: b.id, grams } });
    await log(t, u.id, "Lot", lot.id, "OPEN", { grams, quantity, route });
    await t.lot.update({ where: { id: lot.id }, data: { status: "LISTED" } });
    await log(t, u.id, "Lot", lot.id, "LISTED");
  }
  await move(b, "SORTED", { grams });
}
