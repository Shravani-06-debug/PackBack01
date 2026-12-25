import type { Tx } from "./db";
import { log } from "./log";
import { positive } from "./prices";
export async function hold(t: Tx, id: string) {
  const last = await t.event.findFirst({
    where: { entityType: "Lot", entityId: id, action: "RESERVED" },
    orderBy: { id: "desc" },
  });
  return last
    ? {
        buyer: last.actorId,
        count: positive.parse(JSON.parse(last.data).count),
      }
    : { buyer: "", count: 0 };
}
export async function reserve(t: Tx, id: string, buyer: string, input: string) {
  const lot = await t.lot.findFirstOrThrow({
    where: { id, route: "reuse", status: "LISTED" },
  });
  const current = await hold(t, id);
  if (current.buyer && current.buyer !== buyer) throw Error();
  const count =
    current.count + positive.max(lot.quantity - current.count).parse(input);
  await log(t, buyer, "Lot", id, "RESERVED", { count });
}
