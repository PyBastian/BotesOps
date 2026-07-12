import { describe, expect, it } from "vitest";
import { hexToRgb, hslToHex, normalizeHex, rgbToHsl } from "./ColorPicker";

describe("workshop color parsing", () => {
  it("accepts only normalized three- or six-digit hex colors", () => {
    expect(normalizeHex("abc")).toBe("#aabbcc");
    expect(normalizeHex("#0A71F2")).toBe("#0a71f2");
    expect(normalizeHex("red")).toBeUndefined();
    expect(normalizeHex("#12345678")).toBeUndefined();
    expect(normalizeHex("url(javascript:alert(1))")).toBeUndefined();
  });

  it("converts RGB and HSL without losing representative colors", () => {
    const rgb = hexToRgb("#7B2636")!;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    expect(hslToHex(hsl.h, hsl.s, hsl.l)).toBe("#7b2636");
    expect(hslToHex(120, 100, 50)).toBe("#00ff00");
  });
});
