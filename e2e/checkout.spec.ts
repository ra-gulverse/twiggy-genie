import { test, expect } from "@playwright/test";
test("filtered menu and high-value order need two separate approvals", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".food").first()).toBeVisible();
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  await page.getByLabel("Budget per order", { exact: false }).fill("3000");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Explore", exact: true }).click();
  await page.getByLabel("Search menu").fill("R001");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.locator(".places button")).toHaveCount(1);
  await page.locator(".places button").first().click();
  await expect(page.getByPlaceholder("Search dishes")).toBeVisible();
  await page.getByLabel("Search menu").fill("D0001");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.locator(".food")).toHaveCount(1);
  await page.locator(".food .add").click();
  const bag = page.locator("aside.right");
  for (let i = 2; i <= 6; i++) {
    await bag.getByRole("button", { name: /Increase/ }).click();
    await expect(bag.locator(".step")).toHaveText(String(i));
  }
  await bag.getByRole("button", { name: "Review order" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Approve amount/ }).click();
  await expect(dialog.getByText("Confirm high-value order")).toBeVisible();
  await expect(bag.locator(".step")).toHaveText("6");
  await dialog.getByRole("button", { name: /Approve again/ }).click();
  await expect(page.getByText("PLACED", { exact: true })).toBeVisible();
  await expect(page.locator(".orderList")).toContainText("₹2058");
  page.once("dialog", (d) => d.accept());
  await page.getByText("Cancel order", { exact: true }).click();
  await expect(page.getByText("CANCELLED", { exact: true })).toBeVisible();
});
