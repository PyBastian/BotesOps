import { describe, expect, it } from "vitest";
import {
  DEFAULT_MENU_PREVIEW_CONFIG,
  parseMenuPreviewConfig,
} from "./menuPreviewConfig";

describe("menu preview configuration", () => {
  it("falls back safely for malformed public values", () => {
    const config = parseMenuPreviewConfig({
      renderScale: -1,
      boat: { maximumRollDegrees: "wide" },
      effects: { maximumParticles: Number.NaN },
    });
    expect(config.renderScale).toBe(DEFAULT_MENU_PREVIEW_CONFIG.renderScale);
    expect(config.boat.maximumRollDegrees).toBe(
      DEFAULT_MENU_PREVIEW_CONFIG.boat.maximumRollDegrees,
    );
    expect(config.effects.maximumParticles).toBe(
      DEFAULT_MENU_PREVIEW_CONFIG.effects.maximumParticles,
    );
  });
});
