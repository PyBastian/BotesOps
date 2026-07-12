import { describe, expect, it } from "vitest";
import { imagePlacement } from "./sailTextureTransform";

describe("sail image placement", () => {
  it("crops cover and letterboxes contain without stretching", () => {
    expect(imagePlacement(1200, 600, 512, 512, "COVER")).toEqual({
      x: -256,
      y: 0,
      width: 1024,
      height: 512,
    });
    expect(imagePlacement(1200, 600, 512, 512, "CONTAIN")).toEqual({
      x: 0,
      y: 128,
      width: 512,
      height: 256,
    });
  });

  it("stretches only when explicitly selected", () => {
    expect(imagePlacement(1200, 600, 512, 512, "STRETCH")).toEqual({
      x: 0,
      y: 0,
      width: 512,
      height: 512,
    });
  });
});
