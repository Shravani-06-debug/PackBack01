import { db } from "./db";
import { positive } from "./prices";
export const pickupWeight = positive.min(10001);
type Contribution = { society: string; user: string; grams: number };
export function rank(rows: Contribution[]) {
  const groups = new Map<string, { users: Set<string>; grams: number }>();
  for (const row of rows) {
    const group = groups.get(row.society) ?? {
      users: new Set<string>(),
      grams: 0,
    };
    group.users.add(row.user);
    group.grams += row.grams;
    groups.set(row.society, group);
  }
  return Array.from(groups, ([society, g]) => ({
    society,
    kg: g.grams / 1000 / g.users.size,
  })).sort((a, b) => b.kg - a.kg);
}
export async function leaderboard() {
  const [users, deposits, links, lines, bags, sources, sales] =
    await Promise.all([
      db.user.findMany(),
      db.deposit.findMany({ where: { status: "CONFIRMED" } }),
      db.depositBag.findMany(),
      db.depositLine.findMany(),
      db.bag.findMany(),
      db.lotSource.findMany(),
      db.sale.findMany(),
    ]);
  const rows: Contribution[] = [];
  for (const line of lines) {
    const user = users.find(
      (u) => u.id === deposits.find((d) => d.id === line.depositId)?.residentId,
    );
    if (!user?.societyId || line.grade === "Reject") continue;
    const bag = bags.find(
      (b) => b.id === links.find((l) => l.lineId === line.id)?.bagId,
    );
    if (!bag) continue;
    const ids = new Set(
      sources.filter((s) => s.bagId === bag.id).map((s) => s.lotId),
    );
    const accepted = sales.reduce(
      (sum, s) => sum + (ids.has(s.lotId) ? s.acceptedGrams : 0),
      0,
    );
    rows.push({
      society: user.societyId,
      user: user.id,
      grams: (line.grams * accepted) / bag.grams,
    });
  }
  return rank(rows);
}
