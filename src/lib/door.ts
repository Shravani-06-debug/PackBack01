import type { User } from "@prisma/client";
import type { Tx } from "./db";
import { check, type Fields } from "./check";
import { log } from "./log";
import { z } from "zod";
const details = z.object({
  address: z.string(),
  grams: z.number(),
  resident: z.string(),
  driver: z.string().optional(),
  point: z.string().optional(),
  deposit: z.string().optional(),
});
export async function jobs(t: Tx) {
  const events = await t.event.findMany({
    where: { entityType: "Doorstep" },
    orderBy: { id: "desc" },
  });
  const seen = new Set<string>();
  return events
    .filter((e) => {
      if (seen.has(e.entityId)) return false;
      seen.add(e.entityId);
      return true;
    })
    .map((e) => ({
      id: e.entityId,
      status: e.action,
      ...details.parse({ resident: e.actorId, ...JSON.parse(e.data) }),
    }));
}
export async function doorAction(t: Tx, u: User, f: Fields) {
  const job = (await jobs(t)).find((j) => j.id === f.id);
  check(job && u.active, "Pickup request not found.");
  const { id, status, ...data } = job;
  const save = async (action: string) => {
    await log(t, u.id, "Doorstep", id, action, data);
  };
  if (f.op === "doorCancel") {
    check(u.id === data.resident && status === "REQUESTED");
    return save("CANCELLED");
  }
  if (f.op === "doorAssign") {
    check(u.role === "Admin" && ["REQUESTED", "ASSIGNED"].includes(status));
    data.driver = (
      await t.user.findFirstOrThrow({
        where: {
          id: z.string().min(1).parse(f.driver),
          role: "Driver",
          active: true,
        },
      })
    ).id;
    data.point = (
      await t.collectionPoint.findUniqueOrThrow({
        where: { id: z.string().min(1).parse(f.point) },
      })
    ).id;
    check(
      await t.user.count({
        where: { role: "Attendant", pointId: data.point, active: true },
      }),
      "This point needs an active attendant.",
    );
    return save("ASSIGNED");
  }
  if (f.op === "doorCollect" || f.op === "doorDeliver") {
    check(u.role === "Driver" && u.id === data.driver);
    const collect = f.op === "doorCollect";
    check(status === (collect ? "ASSIGNED" : "PICKED_UP"));
    return save(collect ? "PICKED_UP" : "DELIVERED");
  }
  if (f.op === "doorWeigh") {
    check(
      u.role === "Attendant" &&
        u.pointId &&
        u.pointId === data.point &&
        status === "DELIVERED",
    );
    check(
      !(await t.deposit.count({
        where: { attendantId: u.id, status: "DRAFT" },
      })),
      "Finish your current draft first.",
    );
    const d = await t.deposit.create({
      data: {
        residentId: data.resident,
        attendantId: u.id,
        pointId: u.pointId,
        status: "DRAFT",
      },
    });
    await log(t, u.id, "Deposit", d.id, d.status, { request: id });
    data.deposit = d.id;
    return save("WEIGHING");
  }
  throw Error();
}
export async function updateDoor(
  t: Tx,
  actor: string,
  deposit: string,
  confirmed: boolean,
) {
  const job = (await jobs(t)).find(
    (j) => j.deposit === deposit && j.status === "WEIGHING",
  );
  if (!job) return;
  const { id, status, ...data } = job;
  await log(
    t,
    actor,
    "Doorstep",
    id,
    confirmed ? "COMPLETED" : "DELIVERED",
    data,
  );
}
