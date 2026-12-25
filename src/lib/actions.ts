import { doorAction, updateDoor } from "./door";
import { pickupWeight } from "./community";
import { reserve, hold, split } from "./reserve";
import { review, manage } from "./admin";
import { Tx } from "./db";
import { User } from "@prisma/client";
import { integer, positive, price } from "./prices";
import { z } from "zod";
import { log } from "./log";
export function amount(
  g: number,
  q: number,
  grade: "A" | "B" | "Reject",
  rate: number,
) {
  positive.parse(g);
  return integer
    .max(2147483647)
    .parse(
      Math.round(
        ((q || g) * rate * { A: 10, B: 7, Reject: 0 }[grade]) /
          (q ? 10 : 10000),
      ),
    );
}
import { pack, transport } from "./transport";
import { check, InputError, type Fields } from "./check";

export async function act(t: Tx, u: User, f: Fields) {
  check(u.active);
  const role = (r: string) => check(u.role === r);
  if (f.op === "price") {
    role("Admin");
    const material = await t.material.findUniqueOrThrow({
      where: { id: f.id },
    });
    const data = {
      materialId: material.id,
      buyRate: integer.parse(f.buy),
      expectedSellRate: integer.parse(f.sell),
      validFrom: new Date(z.iso.date().parse(f.date) + "T00:00:00+05:30"),
      sponsor: material.stream === "sponsored" ? integer.parse(f.sponsor) : 0,
    };
    await t.price.create({ data });
    await log(t, u.id, "Material", material.id, "PRICE", data);
    return;
  }
  if (f.op === "find") {
    role("Attendant");
    check(u.pointId);
    if (await t.deposit.findUnique({ where: { id: z.uuid().parse(f.key) } }))
      return;
    const phone = z
      .string()
      .regex(/^\d{10}$/)
      .parse(f.phone);
    let resident = await t.user.findUnique({ where: { phone } });
    if (!resident && (!f.name || f.name.trim().length < 2))
      throw new InputError(
        "New phone number. Enter the resident name to register.",
      );
    if (!resident)
      resident = await t.user.create({
        data: {
          name: z.string().trim().min(2).max(60).parse(f.name),
          societyId: f.society
            ? (await t.society.findUniqueOrThrow({ where: { id: f.society } }))
                .id
            : null,
          phone,
          role: "Resident",
        },
      });
    check(
      resident.active && (resident.role === "Resident" || resident.id === u.id),
    );
    if (
      await t.deposit.findFirst({
        where: { attendantId: u.id, status: "DRAFT" },
      })
    )
      return;
    const d = await t.deposit.create({
      data: {
        id: z.uuid().parse(f.key),
        residentId: resident.id,
        attendantId: u.id,
        pointId: u.pointId,
        status: "DRAFT",
      },
    });
    await log(t, u.id, "Deposit", d.id, d.status);
    return;
  }
  if (["removeLine", "line", "send", "confirm", "cancel"].includes(f.op)) {
    const d = await t.deposit.findUniqueOrThrow({ where: { id: f.id } });
    const owner =
      u.id === d.attendantId &&
      u.pointId === d.pointId &&
      u.role === "Attendant";
    const recipient = u.id === d.residentId;
    const transition = async (
      status: "CONFIRMED" | "CANCELLED" | "AWAITING_OTP",
    ) => {
      await t.deposit.update({
        where: { id: d.id, status: d.status },
        data: { status },
      });
      await log(t, u.id, "Deposit", d.id, status);
      if (status !== "AWAITING_OTP")
        await updateDoor(t, u.id, d.id, status === "CONFIRMED");
    };
    if (f.op === "cancel") {
      check(
        (recipient && d.status === "AWAITING_OTP") ||
          (owner && ["DRAFT", "AWAITING_OTP"].includes(d.status)),
      );
      return transition("CANCELLED");
    }
    if (f.op === "confirm") {
      check(recipient && d.status === "AWAITING_OTP");
      check(f.otp === "123456", "Incorrect demo OTP. Enter 123456.");
      await transition("CONFIRMED");
      const lines = await t.depositLine.findMany({
        where: { depositId: d.id },
      });
      await pack(t, d, lines);
      await review(t, d, lines);
      await t.ledgerEntry.create({
        data: {
          userId: u.id,
          referenceId: d.id,
          type: "Deposit",
          amountPaise: lines.reduce((s, l) => s + l.amountPaise, 0),
        },
      });
      return;
    }
    check(owner && d.status === "DRAFT");
    if (f.op === "removeLine") {
      const line = await t.depositLine.delete({
        where: { id: z.string().min(1).parse(f.line), depositId: d.id },
      });
      await log(t, u.id, "Deposit", d.id, "REMOVED", line);
      return;
    }
    if (f.op === "send") {
      check(await t.depositLine.count({ where: { depositId: d.id } }));
      return transition("AWAITING_OTP");
    }
    const m = await t.material.findUniqueOrThrow({ where: { id: f.material } });
    const p = await price(t, m.id, d.createdAt);
    check(
      m.stream !== "sponsored" || p.sponsor > 0,
      "No active sponsor for this material.",
    );
    const grade = z.enum(["A", "B", "Reject"]).parse(f.grade);
    const grams = positive.parse(f.grams),
      quantity = m.unit === "piece" ? positive.parse(f.quantity) : 0;
    const reason =
      grade === "Reject" ? z.string().trim().min(1).parse(f.reason) : "";
    const rateSnapshot = p.buyRate,
      amountPaise = amount(grams, quantity, grade, rateSnapshot);
    const line = await t.depositLine.create({
      data: {
        id: z.uuid().parse(f.key),
        depositId: d.id,
        grams,
        quantity,
        reason,
        grade,
        materialId: m.id,
        rateSnapshot,
        amountPaise,
      },
    });
    await log(t, u.id, "Deposit", d.id, "LINE", {
      ...line,
      sponsorPaise:
        grade === "Reject" ? 0 : Math.round((p.sponsor * grams) / 1000),
    });
    if (f.submit === "send") await transition("AWAITING_OTP");
    return;
  }
  if (f.op === "withdraw") {
    role("Resident");
    const amountPaise = positive.min(50).parse(f.rupees) * 100;
    const balance =
      (
        await t.ledgerEntry.aggregate({
          where: { userId: u.id },
          _sum: { amountPaise: true },
        })
      )._sum.amountPaise ?? 0;
    check(balance >= amountPaise, "Insufficient wallet balance.");
    const row = await t.ledgerEntry.create({
      data: {
        userId: u.id,
        referenceId: z.uuid().parse(f.key),
        type: "UPI · Simulated",
        amountPaise: -amountPaise,
      },
    });
    await log(t, u.id, "Ledger", row.id, "WITHDRAW", { amountPaise });
    return;
  }
  if (f.op.startsWith("door") && f.op !== "door") return doorAction(t, u, f);
  if (f.op === "door") {
    role("Resident");
    const id = z.uuid().parse(f.key);
    if (await t.event.findFirst({ where: { entityId: id } })) return;
    await log(t, u.id, "Doorstep", id, "REQUESTED", {
      grams: pickupWeight.parse(f.grams),
      address: z.string().trim().min(3).max(150).parse(f.address),
    });
    return;
  }
  if (f.op === "release") {
    role("Buyer");
    const held = await hold(t, f.id);
    check(held.buyer === u.id);
    await t.lot.findFirstOrThrow({ where: { id: f.id, status: "LISTED" } });
    await log(t, u.id, "Lot", f.id, "RELEASED");
    return;
  }
  if (f.op === "reserve") {
    role("Buyer");
    return reserve(t, f.id, u.id, f.quantity);
  }
  if (f.op === "dispatch") {
    role("Admin");
    const held = await hold(t, f.id);
    if (held.count) await split(t, f.id, held.count, u.id);
    const lot = await t.lot.update({
      where: { id: f.id, status: "LISTED" },
      data: { status: "SOLD" },
    });
    const buyer = await t.user.findFirstOrThrow({
      where: {
        id: z.string().min(1).parse(f.buyer),
        role: "Buyer",
        active: true,
      },
    });

    check(!held.buyer || held.buyer === buyer.id);
    const sale = await t.sale.create({
      data: {
        buyerId: buyer.id,
        lotId: lot.id,
        sentGrams: lot.grams,
        ratePaise: integer.parse(f.rate),
        status: "DISPATCHED",
      },
    });
    await log(t, u.id, "Lot", lot.id, "SOLD");
    await log(t, u.id, "Sale", sale.id, "DISPATCHED", sale);
    return;
  }
  if (f.op === "accept" || f.op === "process") {
    role("Buyer");
    const sale = await t.sale.findFirstOrThrow({
      where: { id: z.string().min(1).parse(f.id), buyerId: u.id },
    });
    if (f.op === "process") {
      check(sale.acceptedGrams > 0 && !sale.processed);
      await t.sale.update({ where: { id: f.id }, data: { processed: true } });
      await log(t, u.id, "Sale", f.id, "PROCESSED");
      return;
    }
    check(sale.status === "DISPATCHED");
    const acceptedGrams = integer.max(sale.sentGrams).parse(f.accepted);
    const status =
      acceptedGrams === 0
        ? "REJECTED"
        : acceptedGrams === sale.sentGrams
          ? "ACCEPTED"
          : "PARTLY_ACCEPTED";
    check(
      status === "ACCEPTED" || f.reason?.trim(),
      "Enter a reason for a reduced or rejected delivery.",
    );
    const reason = z
      .string()
      .trim()
      .min(status === "ACCEPTED" ? 0 : 1)
      .parse(f.reason);
    const data = {
      acceptedGrams,
      status,
      reason,
      receipt: z.string().max(100).parse(f.receipt),
    };
    await t.sale.update({ where: { id: f.id }, data });
    await log(t, u.id, "Sale", f.id, status, data);
    return;
  }
  if (["addPoint", "addUser", "point", "user", "review"].includes(f.op))
    return manage(t, u, f);
  return transport(t, u, f);
}
