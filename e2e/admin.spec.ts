import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type Page } from "@playwright/test";

const PASSWORD = "correct horse battery";
const makeAdmin = (email: string) =>
  execFileSync("node", ["scripts/admin.mjs", email], { env: { ...process.env, MONGODB_URI: "mongodb://127.0.0.1:27117/e2e" } });

async function signUp(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  const email = `${crypto.randomUUID()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: `Welcome, ${name}` })).toBeVisible();
  return { page, email };
}
const attemptSignIn = async (page: Page, email: string, password = PASSWORD) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

test("students and guests cannot open the admin pages", async ({ browser, page: guest }) => {
  await guest.goto("/admin/accounts");
  await expect(guest).toHaveURL(/\/sign-in$/);
  const { page } = await signUp(browser, "Asha");
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);
  for (const path of ["", "/accounts", "/assignments", "/announcements", "/questions", "/reports", "/log"]) {
    expect((await page.goto(`/admin${path}`))!.status(), path).toBe(404);
  }
});

test("an administrator sets work, follows a student and manages the account", async ({ browser }) => {
  const [{ page: student, email }, { page: admin, email: adminEmail }] = await Promise.all([signUp(browser, "Mina"), signUp(browser, "Dr Rahman")]);
  makeAdmin(adminEmail);
  await admin.reload();
  await admin.getByRole("link", { name: "Admin", exact: true }).click();
  await expect(admin.getByRole("heading", { name: "Overview" })).toBeVisible();

  const title = `Notice ${crypto.randomUUID().slice(0, 8)}`;
  await admin.getByRole("link", { name: "Announcements" }).click();
  await admin.getByRole("button", { name: "Post announcement" }).click();
  await expect(admin.getByText("Enter a title.")).toBeVisible();
  await admin.getByLabel("Title").fill(title);
  await admin.getByLabel("Message").fill("Room 204 this week.");
  await admin.getByRole("button", { name: "Post announcement" }).click();
  await expect(admin.getByRole("heading", { name: title })).toBeVisible();

  const instructions = `Task ${crypto.randomUUID().slice(0, 8)}`;
  await admin.getByRole("link", { name: "Assignments" }).click();
  await admin.getByLabel("Work to complete").selectOption({ label: "Bubble sort" });
  await admin.getByLabel("Due", { exact: true }).fill("2099-01-31T17:00");
  await admin.getByLabel("Instructions (optional)").fill(instructions);
  await admin.getByRole("button", { name: "Set assignment" }).click();
  const item = admin.getByRole("listitem").filter({ hasText: instructions });
  await expect(item).toBeVisible();

  await student.goto("/dashboard");
  await expect(student.getByRole("heading", { name: title })).toBeVisible();
  await expect(student.getByRole("row").filter({ hasText: instructions })).toContainText("To do");
  await student.goto("/subjects/dsa/sorting?variant=bubble&stage=practice");
  await student.getByLabel("The first half is sorted").check();
  await student.getByRole("button", { name: "Check answer" }).click();
  await expect(student.getByTestId("result")).not.toBeEmpty();

  await item.getByRole("link", { name: "Bubble sort" }).click();
  const row = admin.getByRole("row").filter({ hasText: email });
  await expect(row).toContainText("To do");
  const [download] = await Promise.all([admin.waitForEvent("download"), admin.getByRole("link", { name: "Export results as CSV" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^assignment-results-.*\.csv$/);

  await admin.getByRole("link", { name: "Accounts" }).click();
  await admin.getByLabel("Name or email").fill(email);
  await admin.getByRole("button", { name: "Search" }).click();
  await expect(admin.getByText("1 account", { exact: true })).toBeVisible();
  await admin.getByRole("link", { name: "Mina" }).click();
  await expect(admin.getByRole("list", { name: "Attempts" }).getByRole("listitem")).toHaveCount(1);

  await admin.getByRole("button", { name: "Suspend account" }).click();
  await admin.getByRole("button", { name: "Suspend account" }).click();
  await expect(admin.getByText("The account is suspended.")).toBeVisible();
  await attemptSignIn(student, email);
  await expect(student.getByText("This account is suspended.")).toBeVisible();
  await admin.getByRole("button", { name: "Restore account" }).click();
  await admin.getByRole("button", { name: "Restore account" }).click();
  await expect(admin.getByText("The account is restored.")).toBeVisible();
  await attemptSignIn(student, email);
  await expect(student.getByRole("heading", { name: "Welcome, Mina" })).toBeVisible();

  await admin.getByRole("button", { name: "Delete account" }).click();
  await expect(admin.getByRole("button", { name: "Delete permanently" })).toBeDisabled();
  await admin.getByLabel(/^Type .* to confirm$/).fill(email);
  await admin.getByRole("button", { name: "Delete permanently" }).click();
  await expect(admin).toHaveURL(/\/admin\/accounts$/);
  await admin.getByRole("link", { name: "Admin log" }).click();
  await expect(admin.getByRole("row").filter({ hasText: email }).first()).toContainText("Deleted account");

  await admin.setViewportSize({ width: 360, height: 740 });
  for (const path of ["", "/accounts", "/assignments", "/announcements", "/questions", "/reports", "/log"]) {
    await admin.goto(`/admin${path}`);
    await expect(admin.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test("a student can change their name and password", async ({ browser }) => {
  const { page, email } = await signUp(browser, "Asha");
  await page.goto("/account");
  await page.getByLabel("Name").fill("Asha Roy");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Your name is changed.")).toBeVisible();
  await page.getByLabel("Current password").fill("not the password");
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("The current password is not right.")).toBeVisible();
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your password is changed.")).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await attemptSignIn(other, email, "a brand new password");
  await expect(other.getByRole("heading", { name: "Welcome, Asha Roy" })).toBeVisible();
});

test("a problem reported by a guest reaches an administrator", async ({ browser, page: guest }) => {
  const message = `Typo ${crypto.randomUUID().slice(0, 8)}`;
  const response = await guest.goto("/subjects/dsa/graphs");
  expect(response!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await guest.getByRole("button", { name: "Report a problem" }).click();
  await guest.getByLabel("What is wrong on this page?").fill(message);
  await guest.getByRole("button", { name: "Send report" }).click();
  await expect(guest.getByText("Your report was sent.")).toBeVisible();

  const { page: admin, email } = await signUp(browser, "Dr Rahman");
  makeAdmin(email);
  await admin.goto("/admin/reports");
  const item = admin.getByRole("listitem").filter({ hasText: message });
  await expect(item).toContainText("/subjects/dsa/graphs");
  await item.getByRole("button", { name: "Mark as resolved" }).click();
  await expect(item.getByRole("button", { name: "Reopen" })).toBeVisible();
});
