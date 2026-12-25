import type { User } from "@prisma/client";
import { jobs } from "@/lib/door";
import { translate } from "@/lib/i18n";
import { db } from "@/lib/db";
import { leaderboard } from "@/lib/community";
import Form from "./Form";
export default async function Community({ user }: { user: User }) {
  const resident = user.role === "Resident" ? user.id : undefined;
  const tr = await translate(!!resident);
  const admin = user.role === "Admin",
    driver = user.role === "Driver";
  const requests = (await jobs(db)).filter(
    (j) =>
      admin ||
      (resident
        ? j.resident === resident
        : driver
          ? j.driver === user.id && ["ASSIGNED", "PICKED_UP"].includes(j.status)
          : j.point === user.pointId && j.status === "DELIVERED"),
  );
  const points = await db.collectionPoint.findMany();
  const drivers = await db.user.findMany({
    where: { role: "Driver", active: true },
  });
  const labels: Record<string, string> = {
    REQUESTED: "Requested",
    ASSIGNED: "Driver assigned",
    PICKED_UP: "Picked up",
    DELIVERED: "Delivered to point",
    WEIGHING: "Awaiting deposit confirmation",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  return (
    <details open={!resident && !admin && requests.length > 0}>
      <summary>
        {resident
          ? tr("Doorstep pickup & society leaderboard")
          : "Doorstep pickup requests"}
      </summary>
      {resident && (
        <Form op="door">
          <input type="hidden" name="key" value={crypto.randomUUID()} />
          <label>
            {tr("Grams (above 10 kg)")}
            <input required name="grams" type="number" min="10001" />
          </label>
          <label>
            {tr("Demo address")}
            <input required name="address" minLength={3} maxLength={150} />
          </label>
          <button>{tr("Request pickup")}</button>
        </Form>
      )}
      {!requests.length && tr("No requests yet.")}
      {await Promise.all(
        requests.map(async (j) => (
          <article key={j.id}>
            <h3>
              {tr(labels[j.status])} · {j.grams / 1000} {tr("kg")}
            </h3>
            <p>
              {j.address}{" "}
              {!resident &&
                (await db.user.findUnique({ where: { id: j.resident } }))
                  ?.phone}
            </p>
            {j.point && (
              <p>
                {points.find((p) => p.id === j.point)?.partnerName} ·{" "}
                {drivers.find((d) => d.id === j.driver)?.name}
              </p>
            )}
            {admin && ["REQUESTED", "ASSIGNED"].includes(j.status) && (
              <Form op="doorAssign" id={j.id}>
                <label>
                  Pickup driver
                  <select required name="driver" defaultValue={j.driver}>
                    {drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Drop-off point
                  <select required name="point" defaultValue={j.point}>
                    {points.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.partnerName}
                      </option>
                    ))}
                  </select>
                </label>
                <button>
                  {j.driver ? "Reassign driver" : "Assign doorstep pickup"}
                </button>
              </Form>
            )}
            {driver && (
              <Form
                op={j.status === "ASSIGNED" ? "doorCollect" : "doorDeliver"}
                id={j.id}
              >
                <button>
                  {j.status === "ASSIGNED"
                    ? "Collect from household"
                    : "Deliver to point"}
                </button>
              </Form>
            )}
            {user.role === "Attendant" && (
              <Form op="doorWeigh" id={j.id}>
                <button>Start weighing</button>
              </Form>
            )}
            {resident && j.status === "REQUESTED" && (
              <Form op="doorCancel" id={j.id}>
                <button>{tr("Cancel pickup")}</button>
              </Form>
            )}
            {resident && j.status === "COMPLETED" && (
              <a href={"/proof/" + j.deposit}>{tr("Proof of Recovery")}</a>
            )}
          </article>
        )),
      )}
      {resident && (
        <>
          <h3>{tr("Accepted kg per participating household")}</h3>
          <ol>
            {(await leaderboard()).map((row, i) => (
              <li key={row.society}>
                {i + 1}. {row.society} · {row.kg.toFixed(2)} {tr("kg")}
              </li>
            ))}
          </ol>
        </>
      )}
    </details>
  );
}
