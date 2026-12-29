import { expect, test, type Browser, type Page } from "@playwright/test";

const PASSWORD = "correct horse battery";
const newEmail = () => `${crypto.randomUUID()}@example.com`;

const newDevice = async (browser: Browser) => (await browser.newContext()).newPage();

async function signUp(page: Page, email: string) {
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Asha");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Asha" })).toBeVisible();
  await page.goto("/progress");
  await expect(page.getByText("Saved to your account.")).toBeVisible();
}

async function signIn(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Asha" })).toBeVisible();
  await page.goto("/progress");
  await expect(page.getByText("Saved to your account.")).toBeVisible();
}

async function answerFirstQuestion(page: Page, option = "The largest value is at the last index") {
  await page.goto("/subjects/dsa/sorting?variant=bubble&stage=practice");
  await page.getByLabel(option).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByTestId("result")).not.toBeEmpty();
}

const attempts = (page: Page) => page.getByRole("list", { name: "Attempts" }).getByRole("listitem");

test("progress follows a student to another device, both ways", async ({ browser }) => {
  const email = newEmail();
  const laptop = await newDevice(browser);
  await signUp(laptop, email);
  await answerFirstQuestion(laptop);
  await laptop.goto("/progress");
  await expect(attempts(laptop)).toHaveCount(1);

  const phone = await newDevice(browser);
  await signIn(phone, email);
  await expect(attempts(phone)).toHaveCount(1);
  await answerFirstQuestion(phone, "The first half is sorted");
  await phone.goto("/progress");
  await expect(attempts(phone)).toHaveCount(2);

  await laptop.reload();
  await expect(attempts(laptop)).toHaveCount(2);
  await expect(attempts(laptop).first()).toContainText("attempt 2");
});

test("guest progress joins an account only when the student says so", async ({ page }) => {
  await answerFirstQuestion(page);
  await signUp(page, newEmail());
  await expect(page.getByText("Your answers will be listed here")).toBeVisible();
  await page.getByRole("button", { name: "Add it to my account" }).click();
  await expect(attempts(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Add it to my account" })).toBeHidden();
  await page.reload();
  await expect(attempts(page)).toHaveCount(1);
});

test("signing out leaves nothing behind for the next student", async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await answerFirstQuestion(page);
  await page.goto("/account");
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("/progress")))).toEqual([]);
  await signUp(page, newEmail());
  await expect(page.getByText("Your answers will be listed here")).toBeVisible();
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await signIn(page, email);
  await expect(attempts(page)).toHaveCount(1);
});

test("answers given offline are uploaded later, and sign-out warns before losing them", async ({ page, context, browser }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.goto("/subjects/dsa/sorting?variant=bubble&stage=practice");
  await page.getByLabel("The first half is sorted").check();
  // Next.js preloads linked pages; without that, opening Account offline would leave the app.
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("Your account is out of reach.")).toBeVisible();
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("has not been uploaded")).toBeVisible();
  await page.getByRole("button", { name: "Stay signed in" }).click();

  await context.setOffline(false);
  await expect(page.getByText("Your account is out of reach.")).toBeHidden();
  const other = await newDevice(browser);
  await signIn(other, email);
  await expect(attempts(other)).toHaveCount(1);
});

test("sign-in problems are explained", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(newEmail());
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("do not match an account")).toBeVisible();
});
