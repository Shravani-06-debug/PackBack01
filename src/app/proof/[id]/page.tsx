import { translate } from "@/lib/i18n";
import { db } from "@/lib/db";
import { verify } from "@/lib/log";
import QR from "qrcode";
import { notFound } from "next/navigation";
import { z } from "zod";
export default async function Proof({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const tr = await translate(true);
  const id = z
    .string()
    .regex(/^[a-zA-Z0-9-]{10,64}$/)
    .safeParse((await params).id);
  if (!id.success) notFound();
  const d = await db.deposit.findFirst({
    where: { id: id.data, status: "CONFIRMED" },
  });
  if (!d) notFound();
  const events = await db.event.findMany({ orderBy: { id: "asc" } });
  const lines = await db.depositLine.findMany({ where: { depositId: d.id } });
  return (
    <>
      <section className="hero">
        <p>{tr("BATCH RECORD")}</p>
        <h1>{tr("Proof of Recovery")}</h1>
        <strong>
          {tr(
            verify(events)
              ? "Valid hash chain"
              : "Event history failed verification",
          )}
        </strong>
      </section>
      <p>
        {tr(
          "Once materials are mixed, we compare the weight entering and leaving each batch and cannot track individual items.",
        )}
      </p>
      {await Promise.all(
        lines.map(async (l) => {
          const m = await db.material.findUniqueOrThrow({
            where: { id: l.materialId },
          });
          const link = await db.depositBag.findUnique({
            where: { lineId: l.id },
          });
          if (!link)
            return (
              <article key={l.id}>
                {m.icon} {tr(m.name)} · {tr("Rejected at deposit")}
              </article>
            );
          const b = await db.bag.findUniqueOrThrow({
            where: { id: link.bagId },
          });
          const intake = await db.intake.findUnique({ where: { bagId: b.id } });
          const sources = await db.lotSource.findMany({
            where: { bagId: b.id },
          });
          const portions = sources.length ? sources : [null];
          return Promise.all(
            portions.map(async (source) => {
              const lot =
                source &&
                (await db.lot.findUnique({ where: { id: source.lotId } }));
              const sale =
                lot && (await db.sale.findUnique({ where: { lotId: lot.id } }));
              const status =
                b.status === "SORTED" && !lot
                  ? "Rejected at sorting centre"
                  : sale?.processed
                    ? "Processed"
                    : sale?.status === "REJECTED"
                      ? "Rejected by buyer"
                      : sale?.status === "PARTLY_ACCEPTED"
                        ? "Partly accepted by buyer"
                        : sale?.acceptedGrams
                          ? "Received by buyer"
                          : sale
                            ? "Sent to buyer"
                            : intake
                              ? "At sorting centre"
                              : "Collected";
              const steps = [
                ["Deposit", d.id, "CONFIRMED", l.grams + " g"],
                ["Bag", b.id, "OPEN", b.code],
                ["Pickup", b.id, "PICKED_UP", b.grams + " g"],
                [
                  "Intake",
                  b.id,
                  "RECEIVED",
                  intake?.receivedGrams +
                    " g · " +
                    intake?.rejectGrams +
                    " g " +
                    tr("rejected"),
                ],
                [
                  "Lot",
                  lot?.id,
                  "LISTED",
                  tr(lot?.route || "") + " · " + lot?.grams + " g",
                ],
                ["Sale", sale?.id, "DISPATCHED", sale?.sentGrams + " g"],
                [
                  "Buyer confirmation",
                  sale?.id,
                  sale?.status === "DISPATCHED" ? "" : sale?.status,
                  sale?.acceptedGrams + " g " + tr("accepted"),
                ],
                ["Processing", sale?.id, "PROCESSED", tr("Buyer confirmed")],
              ];
              return (
                <article key={l.id + (lot?.id || "")}>
                  <small>{tr(status)}</small>
                  <h2>
                    {m.icon} {tr(m.name)}
                  </h2>
                  {lot && (
                    <p>
                      {tr("Lot")} · {lot.grams} g{" "}
                      {lot.quantity > 0 &&
                        " · " + lot.quantity + " " + tr("piece")}
                    </p>
                  )}
                  {sale?.receipt && <p>{tr("Receipt recorded")}</p>}
                  <ol>
                    {steps.map(([label, key, action, info]) => {
                      const e = events.find(
                        (e) => e.entityId === key && e.action === action,
                      );
                      return e ? (
                        <li
                          key={tr(label!)}
                          className="border-l-4 border-emerald-600 pl-4 py-2"
                        >
                          <strong>{tr(label!)}</strong> · {info}
                          <p className="text-sm">
                            {e.createdAt.toLocaleString("en-IN")}
                          </p>
                        </li>
                      ) : null;
                    })}
                  </ol>
                </article>
              );
            }),
          );
        }),
      )}
      <img
        width={180}
        alt="Public proof QR"
        src={await QR.toDataURL(
          (process.env.APP_URL || "http://127.0.0.1:3000") + "/proof/" + d.id,
        )}
      />
      <a href="/">{tr("Back to PackBack")}</a>
    </>
  );
}
