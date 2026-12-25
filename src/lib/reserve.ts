import type { Tx } from "./db";
import { log } from "./log";
import { positive } from "./prices";
import { check } from "./check";
export async function hold(t: Tx, id: string) {
  const last = await t.event.findFirst({
    where: {
      entityType: "Lot",
      entityId: id,
      action: { in: ["RESERVED", "RELEASED"] },
    },
    orderBy: { id: "desc" },
  });
  return last?.action === "RESERVED"
    ? {
        buyer: last.actorId,
        count: positive.parse(JSON.parse(last.data).count),
      }
    : { buyer: "", count: 0 };
}
// Keep the reserved portion on its original ID, returning only unreserved stock to the market.
export async function split(t: Tx, id: string, count: number, actor: string) {
  const lot = await t.lot.findFirstOrThrow({
    where: { id, route: "reuse", status: "LISTED" },
  });
  check(count > 0 && count <= lot.quantity);
  if (count === lot.quantity) return lot;
  const source = await t.lotSource.findFirstOrThrow({ where: { lotId: id } });
  check(
    source.grams === lot.grams && lot.grams >= lot.quantity,
    "Check the weight and piece count before splitting this lot.",
  );
  const grams = Math.round((lot.grams * count) / lot.quantity);
  const reserved = await t.lot.update({
    where: { id, quantity: lot.quantity, status: "LISTED" },
    data: { grams, quantity: count },
  });
  const rest = await t.lot.create({
    data: {
      route: "reuse",
      materialId: lot.materialId,
      quantity: lot.quantity - count,
      grams: lot.grams - grams,
      status: "OPEN",
    },
  });
  await t.lotSource.update({ where: { id: source.id }, data: { grams } });
  await t.lotSource.create({
    data: { bagId: source.bagId, lotId: rest.id, grams: rest.grams },
  });
  await log(t, actor, "Lot", id, "SPLIT", { grams, count, remainder: rest.id });
  await log(t, actor, "Lot", rest.id, "OPEN", {
    source: id,
    grams: rest.grams,
    quantity: rest.quantity,
  });
  await t.lot.update({ where: { id: rest.id }, data: { status: "LISTED" } });
  await log(t, actor, "Lot", rest.id, "LISTED");
  return reserved;
}
export async function reserve(t: Tx, id: string, buyer: string, input: string) {
  check(
    !(await hold(t, id)).buyer,
    "This listing is already reserved. Refresh to see available pieces.",
  );
  const count = positive.parse(input);
  await split(t, id, count, buyer);
  await log(t, buyer, "Lot", id, "RESERVED", { count });
}
