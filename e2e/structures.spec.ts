import { expect, test } from "@playwright/test";
import { LESSONS } from "../src/content/catalogue";

const lessons = LESSONS.filter((l) => l.visualization === "structure");

for (const lesson of lessons) {
  test(`every part of ${lesson.title} can be read, run to the end and practised`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    for (const v of lesson.variants) {
      await page.goto(`/subjects/${lesson.subjectId}/${lesson.topicId}?variant=${v.id}&stage=learn`);
      await expect(page.getByText(v.idea)).toBeVisible();
      await page.getByRole("button", { name: /I’ve read this/ }).click();
      await page.getByRole("button", { name: "Random" }).click();
      await page.getByRole("button", { name: "Next step" }).click();
      await page.getByLabel("Step", { exact: true }).press("End");
      await expect(page.getByRole("button", { name: "Replay" })).toBeVisible();
      await page.getByRole("button", { name: "Practice" }).click();
      await page.getByRole("button", { name: "New practice exercise" }).click();
      await page.getByLabel("Your answer").fill("0");
      await page.getByRole("button", { name: "Check answer" }).click();
      await expect(page.getByTestId("result")).toContainText(/correct/i);
    }
    await page.goto("/progress");
    for (const v of lesson.variants) await expect(page.getByRole("row", { name: v.title }).first()).toContainText("YesYes");
    expect(errors).toEqual([]);
  });
}

test("a linked list insertion shows each link as it changes", async ({ page }) => {
  await page.goto("/subjects/dsa/linked-list?variant=list-insert&stage=explore");
  await page.getByLabel("Your list").fill("1, 2, 3");
  await page.getByLabel("Position").fill("4");
  await page.getByRole("button", { name: "Run this" }).click();
  await expect(page.getByText("Enter one whole number from 0 to 3.")).toBeVisible();
  await page.getByLabel("Position").fill("1");
  await page.getByRole("button", { name: "Run this" }).click();
  const picture = page.getByRole("img");
  await expect(picture).toHaveAttribute("aria-label", "Linked list: 1 to 2 to 3 to null.");
  await page.getByLabel("Ask me to predict").check();
  const next = page.getByRole("button", { name: "Next step" });
  await next.click();
  await next.click();
  await page.getByRole("button", { name: "new.next = prev.next" }).click();
  await expect(page.getByText("1 of 1 predictions right")).toBeVisible();
  await next.click();
  await next.click();
  await expect(picture).toHaveAttribute("aria-label", "Linked list: 1 to 50 to 2 to 3 to null.");
});
