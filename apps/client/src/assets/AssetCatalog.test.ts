import { describe, expect, it } from "vitest";
import { assetCatalog } from "./AssetCatalog";

describe("asset catalog", () => {
  it("contains valid local CC0 model metadata", () => {
    for (const [id, asset] of Object.entries(assetCatalog)) {
      expect(asset.id).toBe(id);
      expect(asset.url).toMatch(/^\/assets\//);
      expect(asset.license).toBe("CC0");
      expect(asset.scale).toBeGreaterThan(0);
    }
  });
});
