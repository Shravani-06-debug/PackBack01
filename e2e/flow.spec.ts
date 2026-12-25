import { test, expect } from "@playwright/test";
test("handover through public proof", async ({ page }) => {
  test.setTimeout(45000);
  page.setDefaultTimeout(5000);
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).first();
  async function role(name: string) {
    if (!(await button(name).isVisible()))
      await page.locator("summary").first().click();
    await button(name).click();
    await expect(page.locator("h1")).toHaveText(name);
  }
  async function submit(name: string) {
    await button(name).click();
    await expect(button(name)).toHaveCount(0);
  }
  await role("Attendant");
  await button("Find or register").click();
  await page.getByRole("combobox", { name: "Material" }).selectOption("pet");
  await page.getByLabel("Grams", { exact: true }).fill("5000");
  await button("Add line").click();
  await expect(page.getByText("Total ₹70")).toBeVisible();
  await page.getByRole("combobox", { name: "Material" }).selectOption("carton");
  await page.getByLabel("Grams", { exact: true }).fill("1000");
  await page.getByLabel("Pieces").fill("4");
  await button("Add line").click();
  await expect(page.getByText("Total ₹86")).toBeVisible();
  await submit("Send OTP");
  await role("Resident");
  await page.getByLabel("Demo OTP").fill("123456");
  await submit("Confirm deposit");
  await role("Attendant");
  await button("Seal bag").click();
  await expect(page.getByAltText("Bag QR label")).toHaveCount(1);
  await submit("Seal bag");
  await expect(page.getByAltText("Bag QR label")).toHaveCount(2);
  const label = await page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: /PET bottles/ }) })
    .filter({ has: page.getByAltText("Bag QR label") })
    .last()
    .getByAltText("Bag QR label")
    .first()
    .getAttribute("src");
  await role("Admin");
  await submit("Assign pickup");
  await role("Driver");
  await submit("Collect bags");
  await role("Sorter");
  const pet = page
    .locator("article")
    .filter({ hasText: "PET bottles" })
    .filter({ hasText: "declared" });
  await pet
    .locator("input[type=file]")
    .setInputFiles({
      name: "bag.png",
      mimeType: "image/png",
      buffer: Buffer.from(label!.split(",")[1], "base64"),
    });
  await expect(pet.getByText(/Label verified/)).toBeVisible();
  await pet.getByLabel("Received grams").fill("4800");
  await pet.getByRole("button", { name: "Receive bag" }).click();
  await submit("Create lot");
  await submit("Receive bag");
  await submit("Create lot");
  await role("Buyer");
  await page.getByLabel("Pieces (up to 4)").fill("4");
  await submit("Reserve");
  await role("Admin");
  await expect(page.getByText("Intake mismatch")).toBeVisible();
  await expect(page.getByText(/Break-even volume · 60 t/)).toBeVisible();
  await expect(page.getByText(/Reusable carton · reuse/)).toBeVisible();
  await button("Dispatch sale").click();
  await expect(page.getByRole("button", { name: "Dispatch sale" })).toHaveCount(
    1,
  );
  await submit("Dispatch sale");
  await role("Buyer");
  await button("Confirm receipt").click();
  await expect(
    page.getByRole("button", { name: "Confirm receipt" }),
  ).toHaveCount(1);
  await submit("Confirm receipt");
  await role("Resident");
  await expect(page.getByText("₹86", { exact: true })).toBeVisible();
  await page.getByText("Proof of Recovery").first().click();
  await expect(page.getByText("Received by buyer")).toHaveCount(2);
  await expect(page.getByText("Valid hash chain")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Asha Rao");
  await expect(page.locator("body")).not.toContainText("9000000001");
});
