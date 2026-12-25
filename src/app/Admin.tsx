import { db, demo } from "@/lib/db";
import { defaults, economics } from "@/lib/admin";
import { money } from "@/lib/prices";
import Form from "./Form";
import Simulator from "./Simulator";
export default async function Admin() {
  const ids = (
    await db.deposit.findMany({ where: { status: "CONFIRMED" } })
  ).map((d) => d.id);
  const lines = await db.depositLine.findMany({
    where: { depositId: { in: ids } },
  });
  const lots = await db.lot.findMany(),
    sales = await db.sale.findMany(),
    flags = await db.flag.findMany({ where: { status: "OPEN" } });
  const grams = lines.reduce(
    (s, l) => s + (l.grade === "Reject" ? 0 : l.grams),
    0,
  );
  const sponsor = (
    await db.event.findMany({
      where: { entityType: "Deposit", action: "LINE", entityId: { in: ids } },
    })
  ).reduce((sum, e) => {
    const data = JSON.parse(e.data);
    return (
      sum +
      (data.sponsorPaise && lines.some((l) => l.id === data.id)
        ? data.sponsorPaise
        : 0)
    );
  }, 0);
  const accepted = sales.reduce((s, l) => s + l.acceptedGrams, 0);
  const rejects =
    lines.reduce((s, l) => s + (l.grade === "Reject" ? l.grams : 0), 0) +
    ((await db.intake.aggregate({ _sum: { rejectGrams: true } }))._sum
      .rejectGrams || 0) +
    sales.reduce(
      (s, l) =>
        s + (l.status === "DISPATCHED" ? 0 : l.sentGrams - l.acceptedGrams),
      0,
    );
  const revenue = sales.reduce((s, l) => {
    const q = lots.find((x) => x.id === l.lotId)?.quantity;
    return (
      s +
      Math.round(
        l.ratePaise *
          (q
            ? Math.floor((q * l.acceptedGrams) / l.sentGrams)
            : l.acceptedGrams / 1000),
      )
    );
  }, 0);
  const stock =
    (
      await db.bag.aggregate({
        where: { status: { in: ["OPEN", "SEALED", "PICKED_UP"] } },
        _sum: { grams: true },
      })
    )._sum.grams || 0;
  const intake = (await db.bag.findMany({ where: { status: "RECEIVED" } })).map(
    (b) => b.id,
  );
  const waiting = (
    await db.intake.findMany({ where: { bagId: { in: intake } } })
  ).reduce((s, i) => s + i.receivedGrams - i.rejectGrams, 0);
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 my-4">
        {Object.entries({
          Collected: grams / 1000 + " kg",
          Paid: money(lines.reduce((s, l) => s + l.amountPaise, 0)),
          Stock:
            (stock +
              waiting +
              lots.reduce(
                (s, l) => s + (l.status === "SOLD" ? 0 : l.grams),
                0,
              )) /
              1000 +
            " kg",
          Sales: money(revenue),
          "Sponsor fees": money(sponsor),
          Diversion: (grams ? (100 * accepted) / grams : 0).toFixed(1) + "%",
          Rejects: rejects / 1000 + " kg",
        }).map(([k, v]) => (
          <div key={k} className="bg-emerald-50 p-4 rounded-xl">
            {k}
            <h3>{v}</h3>
          </div>
        ))}
      </div>
      <h2>Review flags</h2>
      <p>For human review only. No automatic penalties.</p>
      {!flags.length && "No open flags."}
      {flags.map((f) => (
        <article key={f.id}>
          <h3>{f.type}</h3>
          {f.note} · {f.referenceId}
          <Form op="review" id={f.id}>
            <label>
              Review note
              <input name="note" required />
            </label>
            <button>Mark reviewed</button>
          </Form>
        </article>
      ))}
      <details>
        <summary>Reviewed flags</summary>
        {(await db.flag.findMany({ where: { status: "REVIEWED" } })).map(
          (f) => (
            <p key={f.id}>
              {f.type} · {f.note}
            </p>
          ),
        )}
      </details>
      <Simulator initial={defaults} result={economics(defaults)} />
      <details>
        <summary>Manage points and users</summary>
        <h3>New collection point</h3>
        <Form op="addPoint">
          <label>
            Partner name
            <input name="name" required minLength={2} />
          </label>
          <label>
            Capacity (g)
            <input type="number" name="capacity" min="1" required />
          </label>
          <button>Add point</button>
        </Form>
        <h3>New account</h3>
        <Form op="addUser">
          <label>
            Full name
            <input name="name" minLength={2} required />
          </label>
          <label>
            Account phone
            <input required pattern="[0-9]{10}" name="phone" />
          </label>
          <label>
            Role
            <select name="role">
              {["Resident", "Attendant", "Driver", "Sorter", "Buyer"].map(
                (r) => (
                  <option key={r}>{r}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Attendant point
            <select name="point">
              {(await db.collectionPoint.findMany()).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.partnerName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Resident society
            <select name="society">
              <option value="">None</option>
              {(await db.society.findMany()).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <button>Add user</button>
        </Form>
        <h3>Existing points and accounts</h3>
        {(await db.collectionPoint.findMany()).map((p) => (
          <Form key={p.id} op="point" id={p.id}>
            <label>
              Partner
              <input name="name" defaultValue={p.partnerName} />
            </label>
            <label>
              Capacity (g)
              <input
                type="number"
                min="1"
                name="capacity"
                defaultValue={p.capacityGrams}
              />
            </label>
            <button>Save point</button>
          </Form>
        ))}
        {(await db.user.findMany({ where: { role: { not: "Admin" } } })).map(
          (u) => (
            <Form key={u.id} op="user" id={u.id}>
              {u.name} · {u.role} · {u.phone}
              <button name="active" value={String(!u.active)}>
                {u.active ? "Disable" : "Enable"}
              </button>
            </Form>
          ),
        )}
      </details>
      {demo() && (
        <details>
          <summary>Reset demo data</summary>
          <Form op="reset">
            <label>
              Type RESET to replace all demo records
              <input required pattern="RESET" name="verify" />
            </label>
            <button>Reset demo data</button>
          </Form>
        </details>
      )}
    </>
  );
}
