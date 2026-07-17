import { describe, expect, it } from "vitest";
import { audioAssets } from "./audioAssets";

describe("audio asset definitions", () => {
  it("keeps every runtime layer local and CC0", () => {
    for (const [id, definition] of Object.entries(audioAssets)) {
      expect(definition.id).toBe(id);
      expect(definition.license).toBe("CC0");
      expect(definition.url).toMatch(/^\/assets\/audio\/[\w-]+\.ogg$/);
      expect(definition.volume).toBeGreaterThan(0);
      expect(definition.volume).toBeLessThanOrEqual(1);
      for (const layer of definition.layers ?? []) {
        expect(layer.url).toMatch(/^\/assets\/audio\/[\w-]+\.ogg$/);
        expect(layer.volume).toBeGreaterThan(0);
        expect(layer.volume).toBeLessThanOrEqual(1);
      }
    }
  });

  it("builds cannon and explosive feedback from multiple capped layers", () => {
    expect(audioAssets["cannon-support"]?.layers?.length).toBeGreaterThan(1);
    expect(audioAssets["explosive-hit"]?.layers?.length).toBeGreaterThan(1);
    expect(audioAssets["cannon-support"]?.concurrency).toBeGreaterThan(0);
  });

  it("covers the high-frequency gameplay feedback cues", () => {
    expect(audioAssets["cannon-charge"]?.spatial).toBe(false);
    expect(audioAssets["shot-rejected"]?.url).toContain("error");
    expect(audioAssets["sail-deploy"]?.spatial).toBe(true);
    expect(audioAssets["target-hit"]?.layers?.length).toBeGreaterThan(0);
    expect(audioAssets["powerup-collect"]?.layers?.length).toBeGreaterThan(0);
  });
});
