import { expect, test, type Page } from "@playwright/test";

const landscapeViewports = [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 852, height: 393 },
  { width: 915, height: 412 },
  { width: 932, height: 430 },
  { width: 1024, height: 600 },
];

async function measureMobileFrames(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ fps: number; p95FrameTimeMs: number; frameCount: number }>(
        (resolve) => {
          const frames: number[] = [];
          let previous = performance.now();
          const startedAt = previous;
          const sample = (now: number) => {
            frames.push(now - previous);
            previous = now;
            if (now - startedAt >= 1200) {
              const sorted = [...frames].sort((a, b) => a - b);
              resolve({
                fps:
                  (frames.length * 1000) /
                  frames.reduce((total, frame) => total + frame, 0),
                p95FrameTimeMs:
                  sorted[
                    Math.min(
                      sorted.length - 1,
                      Math.floor(sorted.length * 0.95),
                    )
                  ] ?? 0,
                frameCount: frames.length,
              });
              return;
            }
            requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        },
      ),
  );
}

test("renders the mobile lobby across supported landscape sizes", async ({
  page,
}) => {
  for (const viewport of landscapeViewports) {
    await page.setViewportSize(viewport);
    await page.goto("/?mobile=1");
    await expect(page.locator("#app")).toHaveAttribute("data-mobile", "true");
    await expect(page.locator("[data-rotate-device]")).toBeHidden();
    await expect(
      page.getByRole("textbox", { name: "Captain name" }),
    ).toBeVisible();
    await expect(page.locator(".mobile-control-hint")).toBeVisible();
    await page.screenshot({
      path: `output/playwright/mobile-lobby-${viewport.width}x${viewport.height}.png`,
    });
  }
});

test("blocks portrait play and exposes the compact gameplay command deck", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?mobile=1");
  await expect(page.locator("#app")).toHaveAttribute(
    "data-mobile-portrait",
    "true",
  );
  await expect(page.locator("[data-rotate-device]")).toBeVisible();
  await page.screenshot({
    path: "output/playwright/mobile-portrait-390x844.png",
  });

  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/?mobile=1");
  await page.getByRole("textbox", { name: "Captain name" }).fill("MobileSmoke");
  await page.getByRole("button", { name: "Create Private Arena" }).click();
  await page.getByRole("button", { name: "Enter Arena" }).click();
  await expect(page.locator(".game-canvas")).toHaveAttribute(
    "data-game-loop",
    "running",
  );
  await expect(page.locator("[data-mobile-controls]")).toBeVisible();
  await expect(page.locator('[data-control="movement"]')).toBeVisible();
  await expect(page.locator('[data-control="aim-fire"]')).toBeVisible();
  await expect(page.locator('[data-control="sail-up"]')).toBeVisible();
  await expect(page.locator('[data-control="sail-down"]')).toBeVisible();
  await expect(page.locator('[data-control="ammo-standard"]')).toBeVisible();
  await expect(page.locator('[data-control="ammo-explosive"]')).toBeVisible();
  await expect(page.locator('[data-mobile-menu="open"]')).toBeVisible();
  await expect(page.locator("[data-mobile-hud]")).toBeVisible();
  const mobileFrames = await measureMobileFrames(page);
  console.info("Mobile gameplay performance", mobileFrames);
  expect(mobileFrames.frameCount).toBeGreaterThan(10);
  expect(mobileFrames.fps).toBeGreaterThanOrEqual(
    Number(process.env.PERFORMANCE_MOBILE_MIN_FPS ?? 5),
  );
  expect(mobileFrames.p95FrameTimeMs).toBeLessThan(
    Number(process.env.PERFORMANCE_MOBILE_MAX_P95_FRAME_MS ?? 300),
  );
  const dragAndHold = async (
    selector: string,
    indicator: string,
    dx: number,
    dy: number,
  ) => {
    const control = page.locator(selector);
    const box = await control.boundingBox();
    expect(box).not.toBeNull();
    const x = box!.x + box!.width / 2;
    const y = box!.y + box!.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy);
    await expect(page.locator(indicator)).toHaveAttribute(
      "style",
      /[1-9]\d*px/,
    );
    await page.mouse.up();
  };
  await dragAndHold(
    '[data-control="movement"]',
    ".mobile-joystick-knob",
    28,
    -18,
  );
  await dragAndHold(
    '[data-control="aim-fire"]',
    ".mobile-aim-vector",
    -24,
    -16,
  );
  await page.locator('[data-mobile-menu="open"]').click();
  await expect(page.locator('[data-mobile-menu="true"]')).toBeVisible();
  await expect(page.getByText("Control layout")).toBeVisible();
  await page.screenshot({
    path: "output/playwright/mobile-menu-844x390.png",
  });
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.locator('[data-mobile-menu="true"]')).toBeHidden();
  await page.locator("[data-minimap] canvas").click();
  await expect(page.locator("[data-minimap].expanded")).toBeVisible();
  await page.screenshot({
    path: "output/playwright/mobile-gameplay-844x390.png",
  });
});
