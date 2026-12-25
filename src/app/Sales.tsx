import { hold } from "@/lib/reserve";
import Form from "./Form";
import { db } from "@/lib/db";
import { price } from "@/lib/prices";
import type { User } from "@prisma/client";
async function SaleHistory({ buyer }: { buyer?: string }) {
  const rows = await db.sale.findMany({
    where: buyer ? { buyerId: buyer } : {},
    orderBy: { id: "desc" },
  });
  const lots = await db.lot.findMany(),
    materials = await db.material.findMany(),
    buyers = await db.user.findMany({ where: { role: "Buyer" } });
  return (
    <details>
      <summary>Sales & receipts ({rows.length})</summary>
      {!rows.length && "No sales yet."}
      {rows.map((s) => {
        const lot = lots.find((l) => l.id === s.lotId),
          m = materials.find((m) => m.id === lot?.materialId);
        return (
          <article key={s.id}>
            <h3>
              {m?.icon} {m?.name} ·{" "}
              {buyers.find((b) => b.id === s.buyerId)?.name}
            </h3>
            <p>
              {s.processed ? "Processed" : s.status.replaceAll("_", " ")} ·{" "}
              {s.acceptedGrams} / {s.sentGrams} g accepted
            </p>
            {s.receipt && <p>Receipt · {s.receipt}</p>}
            {s.reason && <p>Reason · {s.reason}</p>}
          </article>
        );
      })}
    </details>
  );
}
export default async function Sales({ user }: { user: User }) {
  const materials = await db.material.findMany();
  function name(id: string) {
    const m = materials.find((m) => m.id === id)!;
    return m.icon + " " + m.name;
  }
  if (user.role === "Admin") {
    const lots = await db.lot.findMany({ where: { status: "LISTED" } });
    const buyers = await db.user.findMany({
      where: { role: "Buyer", active: true },
    });
    return (
      <>
        <SaleHistory />
        <h2>Lots ready for sale</h2>
        {!lots.length && "No lots ready."}
        {await Promise.all(
          lots.map(async (l) => {
            const held = await hold(db, l.id);
            return (
              <article key={l.id}>
                <h3>
                  {name(l.materialId)} · {l.route}
                </h3>
                <p>
                  {l.grams} g {l.quantity ? l.quantity + " pcs" : ""}
                </p>
                {!!held.count && (
                  <p>{held.count} reserved · Dispatch reserved pieces only</p>
                )}
                <Form op="dispatch" id={l.id}>
                  <label>
                    Buyer
                    <select name="buyer">
                      {buyers
                        .filter((b) => !held.buyer || held.buyer === b.id)
                        .map((b) => (
                          <option value={b.id} key={b.id}>
                            {b.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Paise per {l.quantity ? "piece" : "kg"}
                    <input
                      type="number"
                      required
                      name="rate"
                      defaultValue={
                        (await price(db, l.materialId)).expectedSellRate
                      }
                    />
                  </label>
                  <button>Dispatch sale</button>
                </Form>
              </article>
            );
          }),
        )}
      </>
    );
  }
  const sales = await db.sale.findMany({
    where: { buyerId: user.id, processed: false, status: { not: "REJECTED" } },
    orderBy: { id: "desc" },
  });
  const listings = await db.lot.findMany({
    where: { status: "LISTED", route: "reuse" },
  });
  return (
    <>
      <h2>Reuse marketplace</h2>
      {!listings.length && "No listings right now."}
      {await Promise.all(
        listings.map(async (l) => {
          const held = await hold(db, l.id),
            remaining = l.quantity - held.count;
          return (
            <article key={l.id}>
              <h3>
                {name(l.materialId)} · {l.quantity} pieces
              </h3>
              {held.buyer && held.buyer !== user.id ? (
                "Reserved by another buyer"
              ) : (
                <>
                  <p>{held.count} reserved by you.</p>
                  {held.count > 0 ? (
                    <Form op="release" id={l.id}>
                      <button>Release reservation</button>
                    </Form>
                  ) : (
                    <Form op="reserve" id={l.id}>
                      <label>
                        Pieces (up to {remaining})
                        <input
                          type="number"
                          min="1"
                          max={remaining}
                          name="quantity"
                          required
                        />
                      </label>
                      <button>Reserve</button>
                    </Form>
                  )}
                </>
              )}
            </article>
          );
        }),
      )}
      <SaleHistory buyer={user.id} />
      <h2>Deliveries</h2>
      {!sales.some((s) => s.status === "DISPATCHED") &&
        "No pending deliveries."}
      {await Promise.all(
        sales.map(async (s) => {
          const l = await db.lot.findUniqueOrThrow({ where: { id: s.lotId } });
          return (
            <article key={s.id}>
              <h3>
                {name(l.materialId)} · {l.route} · {s.sentGrams} g{" "}
                {l.quantity > 0 && " · " + l.quantity + " pieces"}
              </h3>
              {s.status === "DISPATCHED" ? (
                <Form op="accept" id={s.id}>
                  <label>
                    Accepted grams (0 to reject)
                    <input
                      required
                      name="accepted"
                      type="number"
                      min="0"
                      max={s.sentGrams}
                      defaultValue={s.sentGrams}
                    />
                  </label>
                  <label>
                    Reason if reduced
                    <input name="reason" />
                  </label>
                  <label>
                    Receipt reference
                    <input name="receipt" />
                  </label>
                  <button>Confirm receipt</button>
                </Form>
              ) : (
                <details>
                  <summary>{s.acceptedGrams} g accepted</summary>
                  <Form op="process" id={s.id}>
                    <button>Confirm processing</button>
                  </Form>
                </details>
              )}
            </article>
          );
        }),
      )}
    </>
  );
}
