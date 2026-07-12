import { expect, test } from "@playwright/test";

test("enters, renders, resizes, leaves, and re-enters gameplay", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const enterArena = async (name: string) => {
    await page.goto("/");
    await page.getByRole("textbox", { name: "Captain name" }).fill(name);
    await page.getByRole("button", { name: "Create Private Arena" }).click();
    await page.getByRole("button", { name: "Enter Arena" }).click();
    const canvas = page.locator(".game-canvas");
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute("data-first-frame", "true");
    await expect(canvas).toHaveAttribute("data-game-loop", "running");
    await expect(page.locator(".loading-overlay")).toHaveCount(0);
    await expect(page.locator(".performance-overlay")).toContainText("FPS");
    await expect(page.locator(".performance-overlay")).toContainText("FRAME");
    return canvas;
  };

  const canvas = await enterArena("BrowserSmoke");
  await page.setViewportSize({ width: 900, height: 600 });
  await expect
    .poll(() =>
      canvas.evaluate((element) => ({
        width: element.getBoundingClientRect().width,
        height: element.getBoundingClientRect().height,
      })),
    )
    .toEqual({ width: 900, height: 600 });

  await page.getByRole("button", { name: "Leave" }).click();
  await expect(
    page.getByRole("button", { name: "Create Private Arena" }),
  ).toBeVisible();
  await enterArena("BrowserReentry");
  await expect(
    page.locator(".game-canvas[data-game-loop=running]"),
  ).toHaveCount(1);
  expect(errors).toEqual([]);
});
