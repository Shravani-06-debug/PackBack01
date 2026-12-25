import { expect, it } from "vitest";
import { defaults, economics } from "../src/lib/admin";
it("gives the expected margin and volume", () => {
  expect(economics(defaults)).toMatchObject({ margin: "₹2", target: "60 t" });
  expect(economics({ ...defaults, sale: 16.4 }).target).toBe("No break-even");
  expect(economics({ ...defaults, bulk: 30 }).profit).toBe("₹0");
  expect(economics({ ...defaults, sponsor: 20000 }).target).toBe("50 t");
});
