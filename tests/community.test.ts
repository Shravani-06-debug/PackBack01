import { expect, it } from "vitest";
import { pickupWeight, rank } from "../src/lib/community";
it("ranks per household and requires more than 10 kg", () => {
  expect(pickupWeight.safeParse(10000).success).toBe(false);
  expect(pickupWeight.parse(10001)).toBe(10001);
  expect(
    rank([
      { society: "Big", user: "1", grams: 6000 },
      { society: "Big", user: "2", grams: 6000 },
      { society: "Small", user: "3", grams: 4000 },
      { society: "Small", user: "3", grams: 4000 },
    ])[0],
  ).toEqual({ society: "Small", kg: 8 });
});
