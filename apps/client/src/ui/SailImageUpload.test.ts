import { describe, expect, it } from "vitest";
import { sanitizeSettings } from "./SailImageUpload";

describe("custom sail transform sanitization", () => {
  it("clamps transform values and normalizes tint", () => {
    expect(
      sanitizeSettings({
        assetId: "a".repeat(64),
        fit: "COVER",
        scale: 99,
        offsetX: -4,
        offsetY: 3,
        rotation: 999,
        mirrorX: true,
        mirrorY: false,
        opacity: -1,
        tint: "7b2636",
        preserveColors: false,
      }),
    ).toEqual({
      assetId: "a".repeat(64),
      fit: "COVER",
      scale: 4,
      offsetX: -1,
      offsetY: 1,
      rotation: 180,
      mirrorX: true,
      mirrorY: false,
      opacity: 0,
      tint: "#7b2636",
      preserveColors: false,
    });
  });

  it("rejects unsafe asset identifiers", () => {
    expect(
      sanitizeSettings({
        assetId: "https://example.com/sail.png",
        fit: "CONTAIN",
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        mirrorX: false,
        mirrorY: false,
        opacity: 1,
        preserveColors: true,
      }),
    ).toBeUndefined();
  });
});
