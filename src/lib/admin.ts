import { Tx } from "./db";
import type { Deposit, DepositLine, User } from "@prisma/client";
import { z } from "zod";
import { money, positive } from "./prices";
import { log } from "./log";
export const defaults = {
  sale: 18.4,
  resident: 10,
  commission: 1.5,
  transport: 2,
  sorting: 2,
  rejects: 0.9,
  fixed: 120000,
  household: 30,
  bulk: 0,
  sponsor: 0,
};
export function economics(input: Record<string, unknown>) {
  const n = (key: string) =>
    Math.round(z.coerce.number().min(0).max(1000000).parse(input[key]) * 100);
  const margin =
    n("sale") -
    n("resident") -
    n("commission") -
    n("transport") -
    n("sorting") -
    n("rejects");
  const net = n("fixed") - n("sponsor"),
    volume = (n("household") + n("bulk")) * 10;
  return {
    margin: money(margin),
    profit: money(volume * margin - net),
    target:
      margin <= 0
        ? "No break-even"
        : Number((Math.max(0, net) / margin / 1000).toFixed(2)) + " t",
  };
}
export async function review(t: Tx, d: Deposit, lines: DepositLine[]) {
  const flag = (type: string, note: string) =>
    t.flag.create({
      data: {
        referenceId: d.id,
        type,
        note,
        status: "OPEN",
        severity: "Review",
      },
    });
  if (d.residentId === d.attendantId)
    await flag("Own phone", "Attendant used their own phone.");
  const prior = await t.deposit.findMany({
    where: { residentId: d.residentId, status: "CONFIRMED", id: { not: d.id } },
  });
  const day = (date: Date) =>
    date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  if (prior.filter((p) => day(p.createdAt) === day(d.createdAt)).length >= 3)
    await flag("Frequent visits", "More than three deposits today.");
  const total =
    (
      await t.depositLine.aggregate({
        where: { depositId: { in: prior.map((p) => p.id) } },
        _sum: { grams: true },
      })
    )._sum.grams || 0;
  const grams = lines.reduce((s, l) => s + l.grams, 0);
  if (total && grams * prior.length > total * 2)
    await flag("Heavy deposit", grams + " g exceeds twice the usual weight.");
}
export async function manage(t: Tx, u: User, f: Record<string, string>) {
  if (u.role !== "Admin" || !u.active) throw Error();
  const name = z.string().trim().min(2).max(70);
  if (f.op === "addPoint") {
    const point = await t.collectionPoint.create({
      data: {
        partnerName: name.parse(f.name),
        capacityGrams: positive.parse(f.capacity),
      },
    });
    await log(t, u.id, "CollectionPoint", point.id, "CREATED", point);
    return;
  }
  if (f.op === "addUser") {
    const role = z
      .enum(["Resident", "Attendant", "Buyer", "Driver", "Sorter"])
      .parse(f.role);
    const pointId =
      role === "Attendant"
        ? (
            await t.collectionPoint.findUniqueOrThrow({
              where: { id: f.point },
            })
          ).id
        : null;
    const societyId =
      role === "Resident" && f.society
        ? (await t.society.findUniqueOrThrow({ where: { id: f.society } })).id
        : null;
    const user = await t.user.create({
      data: {
        name: name.parse(f.name),
        phone: z
          .string()
          .regex(/^\d{10}$/)
          .parse(f.phone),
        pointId,
        societyId,
        role,
      },
    });
    await log(t, u.id, "User", user.id, "CREATED", {
      role,
      pointId,
      societyId,
    });
    return;
  }
  if (f.op === "point")
    await t.collectionPoint.update({
      where: { id: f.id },
      data: {
        partnerName: name.parse(f.name),
        capacityGrams: positive.parse(f.capacity),
      },
    });
  else if (f.op === "user" && f.id !== u.id)
    await t.user.update({
      where: { id: f.id },
      data: { active: z.enum(["true", "false"]).parse(f.active) === "true" },
    });
  else if (f.op === "review")
    await t.flag.update({
      where: { id: f.id, status: "OPEN" },
      data: {
        status: "REVIEWED",
        note:
          (await t.flag.findUniqueOrThrow({ where: { id: f.id } })).note +
          " · " +
          z.string().trim().min(1).parse(f.note),
      },
    });
  else throw Error();
  await log(t, u.id, "Admin", f.id, f.op, f);
}
