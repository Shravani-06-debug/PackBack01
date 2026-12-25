import { translate } from "@/lib/i18n";
import { Workspace } from "./Workspace";
import { current } from "@/lib/session";
import { price, money } from "@/lib/prices";
import { demo, db } from "@/lib/db";
import { roles } from "@/lib/seed";
import Form from "./Form";
export const dynamic = "force-dynamic";
export default async function Home() {
  const user = await current();
  const tr = await translate(!user || user.role === "Resident");
  return (
    <>
      {demo() && (!user || user.role === "Resident") && (
        <Form op="language">
          {[
            ["en", "English"],
            ["hi", "हिन्दी"],
            ["mr", "मराठी"],
          ].map(([value, name]) => (
            <button name="language" key={value} value={value}>
              {name}
            </button>
          ))}
        </Form>
      )}
      <section className="hero">
        <p>{user ? user.name : tr("NEIGHBOURHOOD COLLECTION")}</p>
        <h1>{tr(user ? user.role : "Reuse first. Recycle second.")}</h1>
        {!user && (
          <p>
            {tr(
              "Get paid for sorted waste and follow each batch to its buyer.",
            )}
          </p>
        )}
      </section>
      {demo() ? (
        <details open={!user}>
          <summary>{tr("Demo only · Switch role")}</summary>
          <Form op="switch">
            {roles.map((role) => (
              <button key={role} name="role" value={role}>
                {tr(role)}
              </button>
            ))}
          </Form>
          <Form key={user?.id} op="account">
            <label>
              {tr("Demo account")}
              <select name="account" defaultValue={user?.id}>
                {(
                  await db.user.findMany({
                    where: { active: true },
                    orderBy: { phone: "asc" },
                  })
                ).map((u) => (
                  <option key={u.id} value={u.id}>
                    {tr(u.role)} · {u.name} · …{u.phone.slice(-4)}
                  </option>
                ))}
              </select>
            </label>
            <button>{tr("Switch account")}</button>
          </Form>
        </details>
      ) : (
        <p>Demo login disabled</p>
      )}
      {!user && demo() && (
        <section>
          <h2>{tr("Demo sign in")}</h2>
          <Form op="login">
            <label>
              {tr("Phone")}
              <input name="phone" defaultValue="9000000001" />
            </label>
            <label>
              {tr("Demo OTP · 123456")}
              <input name="otp" required />
            </label>
            <button>{tr("Sign in")}</button>
          </Form>
        </section>
      )}
      {user && <Workspace key={user.id} user={user} />}
      {user && (
        <Form op="logout">
          <button>{tr("Sign out")}</button>
        </Form>
      )}
      <section>
        <h2>{tr("Today’s rates")}</h2>
        <p>{tr("What we accept · Resident payout")}</p>
        <div className="grid sm:grid-cols-2 gap-x-4">
          {await Promise.all(
            (await db.material.findMany()).map(async (m) => {
              const p = await price(db, m.id);
              return (
                <article key={m.id}>
                  <h3>
                    {m.icon} {tr(m.name)}
                  </h3>
                  <strong>
                    {money(p.buyRate)} / {tr(m.unit)}
                  </strong>
                  <p>{tr(m.acceptanceRules)}</p>
                  {m.stream === "sponsored" && (
                    <p>
                      {p.sponsor
                        ? tr("Sponsor fee") +
                          " · " +
                          money(p.sponsor) +
                          " / " +
                          tr("kg")
                        : tr("Currently unavailable")}
                    </p>
                  )}
                  {user?.role === "Admin" && (
                    <details>
                      <summary>New price</summary>
                      {(
                        await db.price.findMany({
                          where: { materialId: m.id },
                          orderBy: { validFrom: "desc" },
                        })
                      ).map((row) => (
                        <p key={row.id}>
                          {row.validFrom.toLocaleDateString("en-IN", {
                            timeZone: "Asia/Kolkata",
                          })}{" "}
                          · {money(row.buyRate)} / {money(row.expectedSellRate)}{" "}
                          {row.validFrom > new Date() ? "(scheduled)" : ""}
                        </p>
                      ))}
                      <Form op="price" id={m.id}>
                        <label>
                          Pay (paise)
                          <input
                            required
                            type="number"
                            name="buy"
                            defaultValue={p.buyRate}
                          />
                        </label>
                        <label>
                          Sale (paise)
                          <input
                            required
                            type="number"
                            name="sell"
                            defaultValue={p.expectedSellRate}
                          />
                        </label>
                        <label>
                          Start date
                          <input required type="date" name="date" />
                        </label>
                        {m.stream === "sponsored" && (
                          <label>
                            Sponsor paise/kg (0 pauses intake)
                            <input
                              type="number"
                              required
                              min="0"
                              name="sponsor"
                              defaultValue={p.sponsor}
                            />
                          </label>
                        )}
                        <button>Add price</button>
                      </Form>
                    </details>
                  )}
                </article>
              );
            }),
          )}
        </div>
      </section>
    </>
  );
}
