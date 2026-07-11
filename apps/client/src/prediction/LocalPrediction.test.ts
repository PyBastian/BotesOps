import { describe, expect, it } from "vitest";
import { LocalPrediction } from "./LocalPrediction";
const input = (sequence: number) => ({
  sequence,
  moveX: 1 as const,
  moveZ: 0 as const,
  aimX: 0,
  aimZ: 0,
});
describe("local prediction", () => {
  it("reapplies unacknowledged inputs", () => {
    const value = new LocalPrediction();
    value.reset({ x: 0, z: 0 });
    value.apply(input(1), 0.05);
    value.apply(input(2), 0.05);
    value.reconcile({ x: 0.3, z: 0 }, 1);
    expect(value.pendingCount).toBe(1);
    expect(value.predicted.x).toBeCloseTo(0.6);
  });
  it("snaps large corrections", () => {
    const value = new LocalPrediction();
    value.reset({ x: 0, z: 0 });
    value.reconcile({ x: 10, z: 0 }, 0);
    expect(value.rendered.x).toBe(10);
  });
});
