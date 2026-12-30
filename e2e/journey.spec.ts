import { expect, test, type Page } from "@playwright/test";

const ROOM = "/subjects/dsa/sorting";

async function useArray(page: Page, text: string) {
  await page.getByLabel("Your array").fill(text);
  await page.getByRole("button", { name: "Use this array" }).click();
}

test("a student can complete the whole learning journey", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Subjects", exact: true }).click();
  await page.getByRole("link", { name: "Data Structures and Algorithms" }).click();
  await page.getByRole("link", { name: "Sorting algorithms" }).click();
  await expect(page.getByText("Compare neighbours and swap")).toBeVisible();
  await page.getByRole("button", { name: /I’ve read this/ }).click();

  await useArray(page, "3, 1, 2");
  const stage = page.getByRole("img");
  await expect(stage).toHaveAttribute("aria-label", "Array: 3, 1, 2.");
  const next = page.getByRole("button", { name: "Next step" });
  await next.click();
  await expect(page.getByTestId("step-text")).toHaveText("Compare 3 at index 0 with 1 at index 1.");
  await next.click();
  await expect(page.getByTestId("step-text")).toHaveText("Swap, because 3 is greater than 1.");
  await expect(stage).toHaveAttribute("aria-label", "Array: 1, 3, 2.");
  await expect(page.getByTestId("Swaps")).toHaveText("1");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(stage).toHaveAttribute("aria-label", "Array: 3, 1, 2.");

  await page.getByLabel("Speed").selectOption("4");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  const paused = await page.getByTestId("step-count").textContent();
  await page.waitForTimeout(600);
  await expect(page.getByTestId("step-count")).toHaveText(paused!);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByTestId("step-text")).toHaveText("Done. The array is sorted.", { timeout: 15_000 });
  await expect(stage).toHaveAttribute("aria-label", "Array: 1, 2, 3.");
  await expect(page.locator('[data-testid="bar"][data-state="sorted"]')).toHaveCount(3);

  await page.getByRole("button", { name: "Practice" }).click();
  const result = page.getByTestId("result");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("Not marked yet");
  await page.getByLabel("The smallest value is at index 0").check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("at most one place per pass");
  await page.getByRole("button", { name: "Give me a hint" }).click();
  await expect(page.getByText("Hint 1.")).toBeVisible();
  await page.getByLabel("The largest value is at the last index").check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(result).toContainText("wins every comparison");

  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("heading", { name: "Your progress" })).toBeVisible();
  await page.reload();
  const row = page.getByRole("row", { name: /Bubble sort/ });
  await expect(row).toContainText("1 of 5");
  await expect(row).toContainText("50%");
  await expect(page.getByRole("list", { name: "Attempts" }).getByRole("listitem")).toHaveCount(2);
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("link", { name: "Practise bubble sort" })).toBeVisible();
  await expect(page.getByText("2 answers in all")).toBeVisible();
});

test("prediction mode waits for an answer", async ({ page }) => {
  await page.goto(`${ROOM}?variant=merge&stage=explore`);
  await useArray(page, "2, 1");
  await page.getByLabel("Ask me to predict").check();
  await page.getByLabel("Speed").selectOption("4");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByText("Which value goes into the buffer next?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next step" })).toBeDisabled();
  await page.getByRole("button", { name: "2 from the left" }).click();
  await expect(page.getByText("0 of 1 predictions right in this run.")).toBeVisible();
  await expect(page.getByTestId("step-text")).toHaveText("Done. The array is sorted.");
});

test("typing in the array box does not stall playback", async ({ page }) => {
  await page.goto(`${ROOM}?variant=bubble&stage=explore`);
  await page.getByLabel("Speed").selectOption("2");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  // Keys arrive faster than the 550 ms step delay for about three seconds.
  await page.getByLabel("Your array").pressSequentially(", 1, 2, 3, 4, 5, 6, 7", { delay: 150 });
  await expect(page.getByTestId("step-count")).not.toHaveText(/^Step [01] /, { timeout: 100 });
});

test("bad and edge-case input is handled", async ({ page }) => {
  await page.goto(`${ROOM}?variant=insertion&stage=explore`);
  await useArray(page, "3, x");
  await expect(page.locator("#array-error")).toContainText('"x" is not a whole number');
  await useArray(page, "");
  await expect(page.getByText("The array is empty. Enter")).toBeVisible();
  await useArray(page, "-5, 0, -9");
  await page.getByLabel("Step", { exact: true }).press("End");
  await expect(page.getByRole("img")).toHaveAttribute("aria-label", "Array: -9, -5, 0.");
});

test("damaged saved progress does not break the page", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cse-learning-room/progress", "{broken"));
  await page.goto("/progress");
  await expect(page.getByText("0 of 4 complete").first()).toBeVisible();
});

test("no page scrolls sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/", "/subjects/dsa", "/subjects/os", "/subjects/db", "/dashboard", "/progress", "/sign-up", "/forgot-password", ...["learn", "explore", "practice", "review"].flatMap((s) => [`${ROOM}?variant=merge&stage=${s}`, `/subjects/dsa/searching?variant=lower&stage=${s}`, `/subjects/dsa/linked-list?variant=list-insert&stage=${s}`, `/subjects/dsa/graphs?variant=bfs&stage=${s}`, `/subjects/os/cpu-scheduling?variant=rr&stage=${s}`, `/subjects/os/deadlock?variant=bankers&stage=${s}`, `/subjects/db/indexing?variant=btree-insert&stage=${s}`])]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
