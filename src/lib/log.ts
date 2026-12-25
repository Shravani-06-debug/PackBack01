import { createHash } from "node:crypto";
import type { Event } from "@prisma/client";
import type { Tx } from "./db";
type RecordData = Omit<Event, "id" | "hash">;
function digest(e: RecordData) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        e.prevHash,
        e.entityType,
        e.entityId,
        e.action,
        e.actorId,
        e.data,
        e.createdAt,
      ]),
    )
    .digest("hex");
}
export function verify(events: Event[]) {
  let last = "";
  for (const e of events) {
    if (e.prevHash !== last || digest(e) !== e.hash) return false;
    last = e.hash;
  }
  return true;
}
export async function log(
  t: Tx,
  actorId: string,
  entityType: string,
  entityId: string,
  action: string,
  data: unknown = {},
  createdAt = new Date(),
) {
  const prevHash =
    (await t.event.findFirst({ orderBy: { id: "desc" } }))?.hash || "";
  const row = {
    actorId,
    entityType,
    entityId,
    action,
    data: JSON.stringify(data),
    createdAt,
    prevHash,
  };
  return t.event.create({ data: { ...row, hash: digest(row) } });
}
