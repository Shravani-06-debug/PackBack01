import { translate } from "@/lib/i18n";
import { db } from "@/lib/db";
import { money, price } from "@/lib/prices";
import type { User } from "@prisma/client";
import Form from "./Form";
import Line from "./Line";
export default async function Deposits({ user: u }: { user: User }) {
  const attendant = u.role === "Attendant";
  const tr = await translate(!attendant);
  const ds = await db.deposit.findMany({
    where: {
      ...(attendant ? { attendantId: u.id } : { residentId: u.id }),
      status: { in: attendant ? ["DRAFT", "AWAITING_OTP"] : ["AWAITING_OTP"] },
    },
    orderBy: { createdAt: "desc" },
  });
  const items = await db.material.findMany({ orderBy: { name: "asc" } });
  return (
    <>
      <h2 className="mt-5">
        {attendant ? "Record a deposit" : tr("Pending confirmation")}
      </h2>
      {attendant && !ds.some((d) => d.status === "DRAFT") && (
        <Form op="find">
          <input type="hidden" name="key" value={crypto.randomUUID()} />
          <label>
            Resident phone
            <input name="phone" required defaultValue="9000000001" />
          </label>
          <label>
            Name if new
            <input name="name" />
          </label>
          <label>
            Society if new
            <select name="society">
              <option value="">None</option>
              {(await db.society.findMany()).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <button>Find or register</button>
        </Form>
      )}
      {!ds.length && <p>{tr("No pending deposits.")}</p>}
      {await Promise.all(
        ds.map(async (d) => {
          const lines = await db.depositLine.findMany({
            where: { depositId: d.id },
          });
          const key = crypto.randomUUID();
          return (
            <article key={d.id}>
              <h3>
                {
                  (
                    await db.user.findUniqueOrThrow({
                      where: { id: d.residentId },
                    })
                  ).name
                }{" "}
                · {d.status === "DRAFT" ? "Draft" : tr("Awaiting OTP")}
              </h3>
              {lines.map((l) => {
                const m = items.find((m) => m.id === l.materialId)!;
                return (
                  <div key={l.id}>
                    {m.icon} {tr(m.name)} · {l.grams} g{" "}
                    {l.quantity ? "/ " + l.quantity + " pcs" : ""} · {l.grade}{" "}
                    {l.reason} · {money(l.amountPaise)}
                    {d.status === "DRAFT" && (
                      <Form op="removeLine" id={d.id}>
                        <button name="line" value={l.id}>
                          Remove line
                        </button>
                      </Form>
                    )}
                  </div>
                );
              })}
              <h3>
                {tr("Total")}{" "}
                {money(lines.reduce((s, l) => s + l.amountPaise, 0))}
              </h3>
              {d.status === "DRAFT" ? (
                <>
                  <Line
                    key={key}
                    nonce={key}
                    items={await Promise.all(
                      items.map(async (m) => {
                        const p = await price(db, m.id, d.createdAt);
                        return {
                          ...m,
                          rate: money(p.buyRate) + " / " + m.unit,
                          enabled: m.stream !== "sponsored" || p.sponsor > 0,
                        };
                      }),
                    )}
                    id={d.id}
                  />
                  {!!lines.length && (
                    <Form op="send" id={d.id}>
                      <button>Send OTP</button>
                    </Form>
                  )}
                </>
              ) : (
                d.residentId === u.id && (
                  <Form op="confirm" id={d.id}>
                    <label>
                      {tr("Demo OTP · 123456")}
                      <input required name="otp" />
                    </label>
                    <button>{tr("Confirm deposit")}</button>
                  </Form>
                )
              )}
              <Form op="cancel" id={d.id}>
                <button>{tr("Cancel deposit")}</button>
              </Form>
            </article>
          );
        }),
      )}
    </>
  );
}
