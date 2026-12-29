import { expect, test } from "@playwright/test";

const ROOM = "/subjects/dsa/searching";

test("a student can learn, run and practise binary search", async ({ page }) => {
  await page.goto("/subjects/dsa");
  await page.getByRole("link", { name: "Binary search", exact: true }).click();
  await page.getByLabel("Lesson").selectOption("Binary search");
  await expect(page.getByText("throw away the half")).toBeVisible();
  await page.getByRole("button", { name: /I’ve read this/ }).click();

  await page.getByLabel("Your array").fill("3, 8, 12, 17, 23, 31, 40");
  await page.getByRole("button", { name: "Use this array" }).click();
  await page.getByLabel("Look for").fill("23");
  const text = page.getByTestId("step-text");
  const next = page.getByRole("button", { name: "Next step" });
  await next.click();
  await expect(text).toHaveText("The middle is floor((0 + 6) / 2) = 3.");
  await next.click();
  await next.click();
  await expect(text).toContainText("Set lo to 4.");
  await expect(page.locator('[data-testid="cell"][data-state="out"]')).toHaveCount(4);
  await page.getByLabel("Step", { exact: true }).press("End");
  await expect(text).toHaveText("Found 23. Return index 4.");
  await expect(page.getByTestId("Values checked")).toHaveText("3");
  await expect(page.locator('[data-testid="cell"][data-state="found"]')).toHaveText("23");

  await page.getByLabel("Look for").fill("2x");
  await expect(page.getByText("Still looking for 23.")).toBeVisible();

  await page.getByRole("button", { name: "Practice" }).click();
  await page.getByRole("button", { name: "Question 3" }).click();
  await page.getByLabel("Your answer").fill("17, 31");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByTestId("result")).toContainText("asks for their indices");
  await page.getByLabel("Your answer").fill("3, 5");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByTestId("result")).toContainText("which holds 31");

  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("row", { name: /^Binary search/ })).toContainText("1 of 5");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("link", { name: "Read about linear search" })).toBeVisible();
});

test("unsorted values are blocked for binary search but not for linear search", async ({ page }) => {
  await page.goto(`${ROOM}?variant=binary&stage=explore`);
  await page.getByRole("button", { name: "Not sorted" }).click();
  await expect(page.getByText("halving would not work")).toBeVisible();
  await page.getByLabel("Lesson").selectOption("Linear search");
  await expect(page.getByRole("img")).toHaveAttribute("aria-label", /^Array: 18, 4, 27/);
  await page.getByLabel("Lesson").selectOption("Binary search");
  await page.getByRole("button", { name: "Sort the values" }).click();
  await expect(page.getByRole("img")).toHaveAttribute("aria-label", /^Array: 4, 9, 12/);
});

test("prediction mode offers three choices for binary search", async ({ page }) => {
  await page.goto(`${ROOM}?variant=binary&stage=explore`);
  await page.getByLabel("Ask me to predict").check();
  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Search the right part" }).click();
  await expect(page.getByText("1 of 1 predictions right")).toBeVisible();
});
