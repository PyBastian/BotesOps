import { describe, expect, it } from "vitest";
import { triggerActions } from "./WeaponTriggerController";
const edges = (pressed = false, released = false) => ({
  primaryJustPressed: pressed,
  primaryJustReleased: released,
});
describe("weapon trigger interpretation", () => {
  it("charge-release starts once and releases once", () => {
    expect(triggerActions("CHARGE_RELEASE", edges(true), false, 2)).toEqual([
      { type: "START", sequence: 3 },
    ]);
    expect(triggerActions("CHARGE_RELEASE", edges(true), true, 3)).toEqual([]);
    expect(
      triggerActions("CHARGE_RELEASE", edges(false, true), true, 3),
    ).toEqual([{ type: "RELEASE", sequence: 3 }]);
  });
  it("preserves a fast click", () =>
    expect(
      triggerActions("CHARGE_RELEASE", edges(true, true), false, 0),
    ).toEqual([
      { type: "START", sequence: 1 },
      { type: "RELEASE", sequence: 1 },
    ]));
  it("semi automatic emits one pair per press", () =>
    expect(triggerActions("SEMI_AUTOMATIC", edges(true), false, 5)).toEqual([
      { type: "START", sequence: 6 },
      { type: "RELEASE", sequence: 6 },
    ]));
});
