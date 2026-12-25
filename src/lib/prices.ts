import { Tx } from "./db";
import { z } from "zod";
export const money = (p: number) =>
  "₹" + (p / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const integer = z.coerce.number().int().min(0).max(10000000);
export const positive = integer.min(1);
export async function price(t: Tx, materialId: string, at = new Date()) {
  return t.price.findFirstOrThrow({
    where: { materialId, validFrom: { lte: at } },
    orderBy: [{ validFrom: "desc" }, { id: "desc" }],
  });
}
export async function catalog(t: Tx) {
  for (const [id, name, icon, buyRate, expectedSellRate, acceptanceRules] of [
    ["card", "Cardboard", "📦", 800, 1300, "Flatten it. No oily boxes."],
    ["pet", "PET bottles", "🧴", 1400, 2400, "Rinse and dry. No liquid."],
    ["plastic", "Hard plastic", "🪣", 600, 1200, "Clean tubs. No chemicals."],
    ["iron", "Iron and steel", "🔩", 2200, 3000, "Empty cans. No sharp edges."],
    ["al", "Aluminium", "🥫", 8000, 11000, "Rinsed cans. No food residue."],
    ["glass", "Glass", "🫙", 100, 300, "Clean jars. No shards."],
    ["carton", "Reusable carton", "📦", 400, 900, "Intact and dry. No tears."],
    [
      "bottle",
      "Reusable glass bottle",
      "🍶",
      100,
      300,
      "Rinsed bottles. No chips.",
    ],
    [
      "packet",
      "Multilayer packets",
      "🍬",
      0,
      0,
      "Sponsored only. Empty wrappers. No food.",
    ],
  ] as const) {
    if (await t.material.findUnique({ where: { id } })) continue;
    const piece = id === "carton" || id === "bottle";
    await t.material.create({
      data: {
        id,
        name,
        icon,
        acceptanceRules,
        unit: piece ? "piece" : "kg",
        stream: piece ? "reuse" : id === "packet" ? "sponsored" : "recycle",
      },
    });
    await t.price.create({
      data: {
        materialId: id,
        buyRate,
        expectedSellRate,
        validFrom: new Date(0),
        sponsor: id === "packet" ? 1500 : 0,
      },
    });
  }
}
