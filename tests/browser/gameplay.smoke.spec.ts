import { expect, test, type Page } from "@playwright/test";

async function measureFrames(page: Page, durationMs: number, warmupMs = 0) {
  return page.evaluate(
    ({ durationMs, warmupMs }) =>
      new Promise<{
        fps: number;
        averageFrameTimeMs: number;
        p95FrameTimeMs: number;
        frameCount: number;
      }>((resolve) => {
        window.setTimeout(() => {
          const samples: number[] = [];
          const startedAt = performance.now();
          let previous = startedAt;

          const sample = (now: number) => {
            samples.push(now - previous);
            previous = now;
            if (now - startedAt >= durationMs) {
              const sorted = [...samples].sort((a, b) => a - b);
              const total = samples.reduce((sum, value) => sum + value, 0);
              resolve({
                fps: (samples.length * 1000) / total,
                averageFrameTimeMs: total / samples.length,
                p95FrameTimeMs:
                  sorted[
                    Math.min(
                      sorted.length - 1,
                      Math.floor(sorted.length * 0.95),
                    )
                  ] ?? 0,
                frameCount: samples.length,
              });
              return;
            }
            requestAnimationFrame(sample);
          };

          requestAnimationFrame(sample);
        }, warmupMs);
      }),
    { durationMs, warmupMs },
  );
}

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
    await expect(canvas).toHaveAttribute("data-first-frame-ms", /\d+/);
    const loadTimeMs = Number(await canvas.getAttribute("data-load-time-ms"));
    expect(loadTimeMs).toBeGreaterThan(0);
    expect(loadTimeMs).toBeLessThan(5_000);
    await expect(page.locator(".performance-overlay")).toHaveAttribute(
      "data-player-count",
      "1",
    );
    return canvas;
  };

  const canvas = await enterArena("BrowserSmoke");
  console.info("Gameplay load", {
    firstFrameMs: await canvas.getAttribute("data-first-frame-ms"),
    loadTimeMs: await canvas.getAttribute("data-load-time-ms"),
  });
  const frameMetrics = await measureFrames(
    page,
    Number(process.env.PERFORMANCE_SAMPLE_MS ?? 2000),
    Number(process.env.PERFORMANCE_WARMUP_MS ?? 0),
  );
  const minimumFps = Number(process.env.PERFORMANCE_MIN_FPS ?? 5);
  const maximumP95FrameTimeMs = Number(
    process.env.PERFORMANCE_MAX_P95_FRAME_MS ?? 300,
  );
  console.info("Gameplay performance", {
    ...frameMetrics,
    minimumFps,
    maximumP95FrameTimeMs,
  });
  await page.keyboard.press("F3");
  console.info(
    "Gameplay renderer",
    (await page.locator(".debug").textContent()) ?? "",
  );
  // Headless CI may use software WebGL; set PERFORMANCE_MIN_FPS=30 on a GPU runner.
  expect(frameMetrics.frameCount).toBeGreaterThan(10);
  expect(frameMetrics.fps).toBeGreaterThanOrEqual(minimumFps);
  expect(frameMetrics.p95FrameTimeMs).toBeLessThan(maximumP95FrameTimeMs);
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
