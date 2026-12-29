import { expect, test } from "@playwright/test";
import { openMailbox } from "../src/test/mailbox";

test("a student who forgot their password can choose a new one", async ({ page }) => {
  const mailbox = await openMailbox(2526);
  const email = `${crypto.randomUUID()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Asha");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("the old password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Saved to your account.")).toBeVisible();
  await page.context().clearCookies();

  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  const link = await mailbox.linkFor(email);
  await mailbox.close();

  await page.goto(link);
  await page.getByLabel("New password").fill("short");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Use at least 8 characters")).toBeVisible();
  await page.getByLabel("New password").fill("the new password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("heading", { name: "Your password is changed" })).toBeVisible();
  await page.getByRole("link", { name: "Sign in" }).last().click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("the new password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Saved to your account.")).toBeVisible();

  await page.goto("/");
  await page.goto(link);
  await page.getByLabel("New password").fill("one more password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("has already been used")).toBeVisible();
  await page.getByRole("link", { name: "Get a new link" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
});
