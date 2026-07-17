import { describe, expect, it } from "vitest";
import { remainingPowerupSeconds } from "./PowerupTray";

describe("power-up countdown", () => {
  it("shows whole remaining seconds without reaching zero early", () => {
    expect(remainingPowerupSeconds(12_000, 0)).toBe(12);
    expect(remainingPowerupSeconds(12_000, 11_100)).toBe(1);
    expect(remainingPowerupSeconds(12_000, 12_001)).toBe(0);
  });
});
