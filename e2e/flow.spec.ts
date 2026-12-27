import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
async function enter(page: Page) {
  page.on("pageerror", (e) => console.log("Page error", e.name));
  await page.goto("/");
  await expect(page.locator(".food").first()).toBeVisible();
}
test("guest cart, profile, checkout and cancellation", async ({ page }) => {
  await enter(page);
  await page.screenshot({ path: ".tmp/home.png" });
  await page.getByRole("button", { name: "Preferences", exact: true }).click();
  await page.getByLabel("Delivery address").fill("Garden Road");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.locator(".food .add").first().click();
  await expect(
    page.getByRole("button", { name: "Review order" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.getByRole("dialog")).toContainText("Garden Road");
  await page.getByRole("button", { name: /Place order/ }).click();
  await expect(page.getByText("PLACED", { exact: true })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Cancel order", { exact: true }).click();
  await expect(page.getByText("CANCELLED", { exact: true })).toBeVisible();
});
test("new account, sign out, sign back in", async ({ page }) => {
  await enter(page);
  const email = randomUUID() + "@example.com",
    password = randomUUID();
  await page.locator(".account").click();
  await page.getByText("New here?", { exact: false }).click();
  await page.getByLabel("Name", { exact: true }).fill("Tester");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.locator(".account")).toContainText("Tester");
  await page.getByText("Sign out", { exact: true }).click();
  await expect(page.locator(".account")).toContainText("Sign in");
  await expect(page.locator(".food").first()).toBeVisible();
  await page.locator(".account").click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await expect(page.locator(".account")).toContainText("Tester");
});
test("mobile chat and quantity edit", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await page.screenshot({ path: ".tmp/mobile.png" });
  const send = async (text: string) => {
    await page.getByLabel("Message Genie").fill(text);
    await page.getByLabel("Send message").click();
  };
  await send("Order a masala dosa");
  await expect(page.getByRole("button", { name: /Review ₹/ })).toBeVisible();
  await send("Make it two");
  await expect(page.locator(".mobilebag")).toHaveText("2");
  await page.getByRole("button", { name: "Open cart" }).click();
  await expect(page.getByRole("dialog")).toContainText("Masala Dosa");
  await expect(page.getByRole("dialog").locator(".step")).toHaveText("2");
});
