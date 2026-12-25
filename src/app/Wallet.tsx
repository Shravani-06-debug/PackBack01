import { translate } from "@/lib/i18n";
import { db } from "@/lib/db";
import { money } from "@/lib/prices";
import type { User } from "@prisma/client";
import Form from "./Form";
export default async function Wallet({ user }: { user: User }) {
  const tr = await translate(true);
  const rows = await db.ledgerEntry.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const grams =
    (
      await db.depositLine.aggregate({
        where: {
          depositId: { in: rows.map((r) => r.referenceId) },
          grade: { not: "Reject" },
        },
        _sum: { grams: true },
      })
    )._sum.grams ?? 0;
  return (
    <>
      <section className="hero">
        <p>{tr("WALLET BALANCE")}</p>
        <h2 className="text-4xl">
          {money(rows.reduce((s, r) => s + r.amountPaise, 0))}
        </h2>
        <p>
          {grams / 1000} {tr("kg deposited")} ·{" "}
          {money(rows.reduce((s, r) => s + Math.max(0, r.amountPaise), 0))}{" "}
          {tr("earned")}
        </p>
      </section>
      <Form op="withdraw">
        <input type="hidden" name="key" value={crypto.randomUUID()} />
        <label>
          {tr("UPI · Simulated (₹50 minimum)")}
          <input name="rupees" min="50" type="number" required />
        </label>
        <button>{tr("Withdraw")}</button>
      </Form>
      <h3>{tr("Wallet history")}</h3>
      {!rows.length && <p>{tr("No activity yet")}</p>}
      {rows.map((r) => (
        <article key={r.id}>
          <strong>{money(r.amountPaise)}</strong> · {tr(r.type)} ·{" "}
          {r.createdAt.toLocaleDateString("en-IN")}{" "}
          {r.type === "Deposit" && (
            <a href={"/proof/" + r.referenceId}>{tr("Proof of Recovery")}</a>
          )}
        </article>
      ))}
    </>
  );
}
