import { test, expect } from "@playwright/test";
test("doorstep request to weighed deposit with a simulated payout", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const role = async (name: string) => {
    if (!(await button(name).isVisible()))
      await page.locator("summary").first().click();
    await button(name).click();
    await expect(page.locator("h1")).toHaveText(name);
  };
  await role("Resident");
  await page.getByText("Doorstep pickup & society leaderboard").click();
  await page.getByLabel("Grams (above 10 kg)").fill("12000");
  await page.getByLabel("Demo address").fill("Demo flat 21");
  await button("Request pickup").click();
  await expect(button("Cancel pickup")).toBeVisible();
  await role("Admin");
  await page.getByText("Doorstep pickup requests").click();
  await button("Assign doorstep pickup").click();
  await expect(button("Reassign driver")).toBeVisible();
  await role("Driver");
  await button("Collect from household").click();
  await button("Deliver to point").click();
  await expect(button("Deliver to point")).toHaveCount(0);
  await role("Attendant");
  await button("Start weighing").click();
  await page.getByRole("combobox", { name: "Material" }).selectOption("paper");
  await page.getByLabel("Grams", { exact: true }).fill("11500");
  await button("Add & send OTP").click();
  await expect(page.getByText(/Awaiting OTP/)).toBeVisible();
  await role("Resident");
  await page.getByLabel("Demo OTP").fill("123456");
  await button("Confirm deposit").click();
  await expect(button("Confirm deposit")).toHaveCount(0);
  await page.getByText("Doorstep pickup & society leaderboard").click();
  await expect(page.getByText("Completed · 12 kg")).toBeVisible();
  await page.getByLabel(/UPI · Simulated/).fill("50000");
  await button("Withdraw").click();
  await expect(page.getByText("Insufficient wallet balance.")).toBeVisible();
  await page.getByLabel(/UPI · Simulated/).fill("50");
  await button("Withdraw").click();
  await expect(page.getByText("₹-50", { exact: true })).toBeVisible();
});
test("admin creates a point and assigns a new attendant", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  await page.getByText("Manage points and users").click();
  const point = page.locator("form[data-action=addPoint]");
  await point.getByLabel("Partner name").fill("Demo partner");
  await point.getByLabel("Capacity (g)").fill("55000");
  await point.getByRole("button").click();
  const user = page.locator("form[data-action=addUser]");
  await expect(
    user.locator("option").filter({ hasText: "Demo partner" }),
  ).toHaveCount(1);
  await user.getByLabel("Full name").fill("Demo attendant");
  await user.getByLabel("Account phone").fill("9800000012");
  await user.getByRole("combobox", { name: "Role" }).selectOption("Attendant");
  await user
    .getByRole("combobox", { name: "Attendant point" })
    .selectOption({ label: "Demo partner" });
  await user.getByRole("button").click();
  await expect(
    page.locator("form[data-action=user]").filter({ hasText: "9800000012" }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByLabel("Phone", { exact: true }).fill("9800000012");
  await page.getByLabel("Demo OTP").fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Collection point · Demo partner")).toBeVisible();
});
