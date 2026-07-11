import { describe, expect, it } from "vitest";
import { assetBundles, assetCatalog, fallbackForAsset } from "./AssetCatalog";

describe("asset catalog", () => {
  it("contains valid local CC0 model metadata", () => {
    for (const [id, asset] of Object.entries(assetCatalog)) {
      expect(asset.id).toBe(id);
      expect(asset.url).toMatch(/^\/assets\//);
      expect(asset.license).toBe("CC0");
      expect(asset.scale).toBeGreaterThan(0);
    }
  });

  it("keeps every bundle reference in the catalog", () => {
    for (const bundle of Object.values(assetBundles)) {
      for (const id of bundle) expect(assetCatalog[id]).toBeDefined();
    }
  });

  it("selects procedural fallbacks only for required models", () => {
    expect(fallbackForAsset("boat-speed-a")).toBe("procedural-boat");
    expect(fallbackForAsset("cannon")).toBe("procedural-cannon");
    expect(fallbackForAsset("island-rock")).toBeNull();
  });
});
