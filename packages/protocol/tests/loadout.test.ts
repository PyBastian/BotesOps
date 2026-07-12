import { describe, expect, it } from "vitest";
import {
  DEFAULT_PLAYER_LOADOUT,
  isValidPlayerLoadout,
  sanitizeCustomSailSettings,
  sanitizeHexColor,
  sanitizePlayerLoadout,
} from "../src/index";

describe("player loadouts", () => {
  it("keeps supported selections intact", () => {
    const result = sanitizePlayerLoadout(DEFAULT_PLAYER_LOADOUT);
    expect(result.changed).toBe(false);
    expect(result.loadout).toEqual(DEFAULT_PLAYER_LOADOUT);
    expect(isValidPlayerLoadout(DEFAULT_PLAYER_LOADOUT)).toBe(true);
  });

  it("falls back safely for untrusted room options", () => {
    const result = sanitizePlayerLoadout({
      boatDefinitionId: "UNSUPPORTED_BOAT",
      weaponDefinitionId: "UNSUPPORTED_WEAPON",
      ammunitionDefinitionId: "NUKE",
      cosmeticProfile: {
        hullColorId: "NOT_A_COLOR",
        secondaryColorId: "WHITE",
        trimColorId: "BRASS",
        hullPatternId: "SOLID",
        emblemId: "NONE",
        weaponFinishId: "DARK_IRON",
      },
    });
    expect(result.changed).toBe(true);
    expect(result.loadout).toMatchObject({
      boatDefinitionId: DEFAULT_PLAYER_LOADOUT.boatDefinitionId,
      weaponDefinitionId: DEFAULT_PLAYER_LOADOUT.weaponDefinitionId,
      ammunitionDefinitionId: DEFAULT_PLAYER_LOADOUT.ammunitionDefinitionId,
      cosmeticProfile: {
        ...DEFAULT_PLAYER_LOADOUT.cosmeticProfile,
        hullPatternId: "SOLID",
        emblemId: "NONE",
      },
    });
    expect(isValidPlayerLoadout(result.loadout)).toBe(true);
    expect(isValidPlayerLoadout({})).toBe(false);
  });

  it("normalizes custom colors and clamps custom sail transforms", () => {
    const assetId = "A".repeat(64);
    const result = sanitizePlayerLoadout({
      ...DEFAULT_PLAYER_LOADOUT,
      cosmeticProfile: {
        ...DEFAULT_PLAYER_LOADOUT.cosmeticProfile,
        hullColor: "#AABBCC",
        deckColor: "red",
      },
      sailCosmeticProfile: {
        ...DEFAULT_PLAYER_LOADOUT.sailCosmeticProfile,
        sailColor: "#010203",
        customSail: {
          assetId,
          fit: "CONTAIN",
          scale: 99,
          offsetX: -3,
          offsetY: 3,
          rotation: 360,
          mirrorX: true,
          mirrorY: false,
          opacity: -2,
          tint: "#FEDCBA",
          preserveColors: false,
        },
      },
    });
    expect(result.loadout.cosmeticProfile).toMatchObject({
      hullColor: "#aabbcc",
    });
    expect(result.loadout.cosmeticProfile.deckColor).toBeUndefined();
    expect(result.loadout.sailCosmeticProfile.customSail).toEqual({
      assetId: assetId.toLowerCase(),
      fit: "CONTAIN",
      scale: 4,
      offsetX: -1,
      offsetY: 1,
      rotation: 180,
      mirrorX: true,
      mirrorY: false,
      opacity: 0,
      tint: "#fedcba",
      preserveColors: false,
    });
  });

  it("rejects malformed colors and sail asset identifiers", () => {
    expect(sanitizeHexColor("#123abc")).toBe("#123abc");
    expect(sanitizeHexColor("rgb(1 2 3)")).toBeUndefined();
    expect(
      sanitizeCustomSailSettings({ assetId: "../asset", fit: "COVER" }),
    ).toBeUndefined();
  });
});
