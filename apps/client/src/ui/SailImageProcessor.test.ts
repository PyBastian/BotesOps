import { describe, expect, it } from "vitest";
import {
  SailImageValidationError,
  detectImageMime,
  fitWithin,
  validateSailImageHeader,
} from "./SailImageProcessor";

describe("custom sail image validation", () => {
  it("recognizes only supported magic bytes", () => {
    expect(
      detectImageMime(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10)),
    ).toBe("image/png");
    expect(detectImageMime(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0))).toBe(
      "image/jpeg",
    );
    expect(
      detectImageMime(
        Uint8Array.of(82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80),
      ),
    ).toBe("image/webp");
    expect(detectImageMime(Uint8Array.of(60, 115, 118, 103))).toBeUndefined();
  });

  it("rejects MIME and signature mismatches", () => {
    expect(() =>
      validateSailImageHeader(
        "image/png",
        Uint8Array.of(0xff, 0xd8, 0xff, 0xe0),
      ),
    ).toThrow(SailImageValidationError);
    expect(() =>
      validateSailImageHeader(
        "image/gif",
        Uint8Array.of(71, 73, 70, 56, 57, 97),
      ),
    ).toThrow("Choose a PNG, JPEG, or WebP image");
  });

  it("resizes within the configured edge without upscaling", () => {
    expect(fitWithin(4000, 2000, 1024)).toEqual({
      width: 1024,
      height: 512,
    });
    expect(fitWithin(320, 200, 512)).toEqual({ width: 320, height: 200 });
    expect(fitWithin(0, 200, 512)).toEqual({ width: 0, height: 0 });
  });
});
