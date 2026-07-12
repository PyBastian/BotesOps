import { describe, expect, it } from "vitest";
import { chargeIndicatorState } from "./ChargeIndicator";

describe("world charge indicator", () => {
  it("prioritizes reload and hides outside an active living connection", () => {
    expect(
      chargeIndicatorState({
        alive: true,
        connected: true,
        charging: true,
        reloading: false,
      }),
    ).toBe("CHARGING");
    expect(
      chargeIndicatorState({
        alive: true,
        connected: true,
        charging: true,
        reloading: true,
      }),
    ).toBe("RELOADING");
    expect(
      chargeIndicatorState({
        alive: false,
        connected: true,
        charging: true,
        reloading: false,
      }),
    ).toBe("HIDDEN");
  });
});
