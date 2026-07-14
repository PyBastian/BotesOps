import { describe, expect, it } from "vitest";
import { PerformanceMonitor } from "./PerformanceMonitor";

describe("PerformanceMonitor", () => {
  it("smooths FPS and frame time instead of reporting one frame", () => {
    const monitor = new PerformanceMonitor(0.5);
    monitor.sample(1 / 60);
    monitor.sample(1 / 30);
    const snapshot = monitor.snapshot();
    expect(snapshot.fps).toBeGreaterThan(30);
    expect(snapshot.fps).toBeLessThan(60);
    expect(snapshot.frameTimeMs).toBeGreaterThan(16);
    expect(snapshot.frameTimeMs).toBeLessThan(34);
    expect(snapshot.sampleCount).toBe(2);
    expect(snapshot.worstFrameTimeMs).toBeCloseTo(33.333, 2);
  });

  it("handles invalid and very large deltas safely", () => {
    const monitor = new PerformanceMonitor();
    monitor.sample(Number.NaN);
    monitor.sample(10);
    const snapshot = monitor.snapshot();
    expect(Number.isFinite(snapshot.fps)).toBe(true);
    expect(snapshot.frameTimeMs).toBeLessThanOrEqual(1000);
  });
});
