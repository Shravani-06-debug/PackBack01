import { test, expect } from "@playwright/test";
test("resident languages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Resident", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Resident");
  await page.getByText("हिन्दी", { exact: true }).click();
  await expect(page.getByText("वॉलेट शेष")).toBeVisible();
  await page.getByText("मराठी", { exact: true }).click();
  await expect(page.getByText("वॉलेट शिल्लक")).toBeVisible();
  await page.getByText("साहित्य मिळाल्याचा पुरावा").first().click();
  await expect(page.getByText("हॅश साखळी वैध आहे")).toBeVisible();
});
