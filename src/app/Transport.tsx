import { allocation } from "@/lib/transport";
import { db } from "@/lib/db";
import type { User } from "@prisma/client";
import Form from "./Form";
import Scanner from "./Scanner";
import QR from "qrcode";
export default async function Transport({ user: u }: { user: User }) {
  const points = await db.collectionPoint.findMany({
    where: u.role === "Attendant" ? { id: u.pointId! } : {},
  });
  const materials = await db.material.findMany();
  const name = (id: string) => {
    const m = materials.find((m) => m.id === id)!;
    return m.icon + " " + m.name;
  };
  if (u.role === "Driver") {
    const stops = await db.pickup.findMany({
      where: { driverId: u.id, status: "ASSIGNED" },
      orderBy: { createdAt: "asc" },
    });
    return (
      <>
        <h2>Pickup route</h2>
        {!stops.length && "No stops assigned."}
        <ol>
          {await Promise.all(
            stops.map(async (s, index) => (
              <li key={s.id}>
                <article>
                  <h3>
                    {index + 1}.{" "}
                    {points.find((p) => p.id === s.pointId)?.partnerName}
                  </h3>
                  {(await db.bag.findMany({ where: { pickupId: s.id } })).map(
                    (b) => (
                      <p key={b.id}>
                        {name(b.materialId)} · {b.code} · {b.grams} g
                      </p>
                    ),
                  )}
                  <Form op="collect" id={s.id}>
                    <button>Collect bags</button>
                  </Form>
                </article>
              </li>
            )),
          )}
        </ol>
      </>
    );
  }
  const bags = await db.bag.findMany({
    where: {
      status: { not: "SORTED" },
      pointId: { in: points.map((p) => p.id) },
    },
  });
  if (u.role === "Sorter") {
    const intakes = await db.intake.findMany({
      where: { bagId: { in: bags.map((b) => b.id) } },
    });
    const usable = (b: (typeof bags)[number]) => {
      const intake = intakes.find((i) => i.bagId === b.id)!;
      return allocation(intake.receivedGrams, intake.rejectGrams, b.grams);
    };
    return (
      <>
        <h2>Sorting centre</h2>
        {!bags.some((b) => ["PICKED_UP", "RECEIVED"].includes(b.status)) &&
          "No bags in transit."}
        {bags.map((b) =>
          b.status === "PICKED_UP" ? (
            <article key={b.id}>
              <h3>
                {name(b.materialId)} · {b.code}
              </h3>
              <p>{b.grams} g declared</p>
              <Form op="receive" id={b.code}>
                <Scanner code={b.code} />
                <label>
                  Scan or type code
                  <input required name="code" defaultValue={b.code} />
                </label>
                <label>
                  Received grams
                  <input
                    name="received"
                    type="number"
                    min="1"
                    required
                    defaultValue={b.grams}
                  />
                </label>
                <label>
                  Reject grams
                  <input
                    name="reject"
                    type="number"
                    defaultValue={0}
                    min="0"
                    required
                  />
                </label>
                <button>Receive bag</button>
              </Form>
            </article>
          ) : b.status === "RECEIVED" ? (
            <article key={b.id}>
              <h3>
                {name(b.materialId)} · {b.code}
              </h3>
              <p>{usable(b)} g available after reweighing and rejects</p>
              <Form op="sort" id={b.code}>
                {usable(b) === 0 ? (
                  <>
                    <input type="hidden" name="route" value="recycle" />
                    <button>Close rejected bag</button>
                  </>
                ) : (
                  <>
                    {!!b.quantity && (
                      <label>
                        Reusable pieces
                        <input
                          type="number"
                          name="quantity"
                          max={b.quantity}
                          defaultValue={b.quantity}
                        />
                      </label>
                    )}
                    <label>
                      Route
                      <select name="route">
                        {!!b.quantity && <option value="reuse">Reuse</option>}
                        <option value="recycle">Recycle</option>
                      </select>
                    </label>
                    <button>Create lot</button>
                  </>
                )}
              </Form>
            </article>
          ) : null,
        )}
      </>
    );
  }
  const drivers =
    u.role === "Admin"
      ? await db.user.findMany({ where: { role: "Driver", active: true } })
      : [];
  return (
    <>
      <h2>Collection points</h2>
      {await Promise.all(
        points.map(async (p) => {
          const list = bags.filter(
              (b) =>
                b.pointId === p.id && ["OPEN", "SEALED"].includes(b.status),
            ),
            grams = list.reduce((s, b) => s + b.grams, 0);
          return (
            <article key={p.id}>
              <h3>{p.partnerName}</h3>
              <progress
                className="w-full accent-emerald-700"
                value={grams}
                max={p.capacityGrams}
              />
              <p>
                {grams / 1000} / {p.capacityGrams / 1000} kg{" "}
                {grams >= 0.8 * p.capacityGrams && " · Pickup suggested"}
              </p>
              {await Promise.all(
                list.map(async (b) => (
                  <article key={b.id}>
                    <h3>
                      {name(b.materialId)} · {b.grams} g
                    </h3>
                    <p>
                      {b.code} · {b.pickupId ? "Assigned" : b.status}
                    </p>
                    {u.role === "Attendant" &&
                      (b.status === "OPEN" ? (
                        <Form op="seal" id={b.code}>
                          <button>Seal bag</button>
                        </Form>
                      ) : (
                        <img
                          alt="Bag QR label"
                          width="140"
                          src={await QR.toDataURL(b.code)}
                        />
                      ))}
                  </article>
                )),
              )}
              {u.role === "Admin" &&
                list.some((b) => !b.pickupId && b.status === "SEALED") && (
                  <Form op="assign" id={p.id}>
                    <label>
                      Driver
                      <select name="driver">
                        {drivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button>Assign pickup</button>
                  </Form>
                )}
            </article>
          );
        }),
      )}
    </>
  );
}
